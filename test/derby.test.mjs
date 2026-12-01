// Run: node test/derby.test.mjs
// The Office Chair Derby's race logic (public/js/logic-derby.js) against the numbers in public/data/derby.js.
import {
  createRace, kick, changeLane, step, internPace, touches, laneY, stopped, finishX, simulate, rng, jitter, dodger, chaser, BODY,
} from '../public/js/logic-derby.js';
import { PERFECT_WINDOW } from '../public/js/logic.js';
import { DERBY } from '../public/data/derby.js';
import * as ART from '../public/data/art.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

const D = DERBY, SIZES = ART.PROPS, FRONT = ART.RIDER_W - 1;
const BD = 60 / 148;              // the battle tune's beat (DERBY.song)
const beatsAt = (t) => { const i = Math.floor(t / BD + 1e-9); return { prev: { i, t: i * BD }, next: { i: i + 1, t: (i + 1) * BD } }; };
const fresh = () => createRace(D, SIZES, 0, FRONT);

// ---- the start ----
{
  const r = fresh();
  ok(r.x === D.startX + FRONT && r.ix === r.x && r.v === 0 && r.lane === D.startLane, 'both chairs start level, still, you in the start lane');
  ok(finishX(D) === D.length, 'the line is at DERBY.length');
  ok(!kick(r, -0.5, beatsAt(-0.5), BD).ok, 'no kick before GO');
  ok(kick(r, -PERFECT_WINDOW / 2, beatsAt(-PERFECT_WINDOW / 2), BD).ok, 'a kick just before GO, on the GO beat, counts');
}

// ---- perfect vs good ----
{
  const r = fresh();
  const j = kick(r, 2 * BD + 0.02, beatsAt(2 * BD + 0.02), BD);
  ok(j.ok && j.perfect && near(r.v, D.kick.perfect), 'on the beat: PERFECT, the big push');
  const r2 = fresh();
  const j2 = kick(r2, 2 * BD + 0.15, beatsAt(2 * BD + 0.15), BD);
  ok(j2.ok && !j2.perfect && near(r2.v, D.kick.good), 'off the beat: the small push');
  ok(D.kick.perfect > D.kick.good * 2, 'a perfect kick is more than twice a good one');
  const r3 = fresh(); r3.v = D.maxSpeed - 1;
  kick(r3, 4 * BD, beatsAt(4 * BD), BD);
  ok(r3.v === D.maxSpeed, 'speed never goes past maxSpeed');
}

// ---- no mashing ----
{
  const r = fresh();
  ok(kick(r, 4 * BD, beatsAt(4 * BD), BD).ok, 'first kick counts');
  const soon = 4 * BD + (D.minGap - 0.05) * BD;
  const j = kick(r, soon, beatsAt(soon), BD);
  ok(!j.ok && j.reason === 'soon' && near(r.v, D.kick.perfect), `a kick sooner than ${D.minGap} beats after the last does nothing`);
  // one kick per beat: a second one judged against the same beat does nothing either
  const r2 = fresh();
  kick(r2, 4 * BD - 0.4 * BD, beatsAt(4 * BD - 0.4 * BD), BD);
  const same = 4 * BD + 0.3 * BD;
  ok(!kick(r2, same, beatsAt(same), BD).ok, 'only one kick per beat');
  ok(kick(r2, 5 * BD, beatsAt(5 * BD), BD).ok, 'the next beat is free again');
  // mashing: tapping every 0.12s for 10 beats gets about one kick a beat, nearly all of them early (small)
  const r3 = fresh(); let n = 0, perfect = 0;
  for (let t = 0.001; t < 10 * BD; t += 0.12) { const k = kick(r3, t, beatsAt(t), BD); if (k.ok) { n++; if (k.perfect) perfect++; } }
  ok(n <= 11 && n >= 8, `mashing gets about one kick a beat (${n} in 10 beats)`);
  ok(perfect <= n / 2, `mashing lands mostly small kicks (${perfect} of ${n} perfect)`);
}

// ---- drag ----
{
  const r = fresh(); r.v = 60; r.t = 0;
  step(r, 1);
  ok(near(r.v, 60 * Math.exp(-D.drag), 1e-6), 'the chair slows by itself: e^(-drag) a second');
  ok(r.x > D.startX + FRONT + 30 && r.x < D.startX + FRONT + 60, 'and covers the ground in between');
  const r2 = fresh(); r2.v = 60;
  for (let t = 1 / 60; t <= 1 + 1e-9; t += 1 / 60) step(r2, t);
  ok(near(r2.v, r.v, 0.5), 'same slowdown in small steps as in one');
}

// ---- lanes ----
{
  const r = fresh();
  ok(r.lane === 1 && changeLane(r, -1, 0) && r.lane === 0, 'swipe up: the far lane');
  ok(!changeLane(r, -1, 0) && r.lane === 0, 'no lane past the far one');
  ok(changeLane(r, 1, 0) && r.lane === 1 && !changeLane(r, 1, 0), 'swipe down: back to the near lane, and no further');
  ok(near(laneY(r, 0), D.laneFeetY[0]) && near(laneY(r, 1), D.laneFeetY[1]), 'the chair glides from one lane to the other');
  ok(D.laneFeetY[1] > D.laneFeetY[0] && D.laneFeetY[0] > D.internFeetY, 'near lane in front of the far lane, both in front of the Intern');
}

// ---- crash ----
{
  const o = D.obstacles[0];
  const r = fresh(); r.lane = o.lane; r.x = o.x - 2; r.v = 80; r.t = 0;
  const ev = step(r, 0.1);
  ok(ev.some((e) => e.kind === 'crash'), 'running into a thing in your lane: a crash');
  ok(r.spin > 0 && near(r.v, 80 * Math.exp(-D.drag * 0.1) * D.crash.keep, 1e-6), 'it spins and keeps only part of its speed');
  ok(!kick(r, 0.15, beatsAt(0.15), BD).ok, 'no kicking while spinning');
  step(r, 0.1 + D.crash.spin + 0.01);
  ok(r.spin === 0 && kick(r, 2 * BD, beatsAt(2 * BD), BD).ok, 'after one spin you can kick again');
  ok(r.crashes.length === 1 && r.obstacles[0].hit, 'each thing can only be hit once');
  const r2 = fresh(); r2.lane = o.lane === 0 ? 1 : 0; r2.x = o.x - 2; r2.v = 80; r2.t = 0;
  ok(!step(r2, 0.5).some((e) => e.kind === 'crash'), 'the other lane is clear');
  ok(touches(o.x + 5, o.lane, { ...o, w: 16 }) && !touches(o.x + 16 + BODY + 1, o.lane, { ...o, w: 16 }), 'touching: from the toe back to the chair');
}

// ---- the Intern's pace ----
{
  const I = D.intern;
  ok(internPace(D, 0) === I.speed, 'level: his base speed');
  ok(internPace(D, I.band) === I.behind && internPace(D, I.band * 3) === I.behind, 'a band or more behind you: his fastest');
  ok(internPace(D, -I.band) === I.ahead && internPace(D, -I.band * 3) === I.ahead, 'a band or more ahead of you: his slowest');
  ok(internPace(D, I.band / 2) > I.speed && internPace(D, -I.band / 2) < I.speed, 'in between, in proportion');
  // He's never in anyone's way, and nothing is in his.
  const r = fresh(); r.t0 = 0; r.t = 0;
  for (let t = 0; t < 4; t += 1 / 30) step(r, t);
  ok(r.ix > D.startX + FRONT + 100 && r.crashes.length === 0, 'he rolls on his own, along the wall');
}

// ---- the obstacles, as placed ----
{
  let last = -Infinity, okGap = true;
  for (const o of D.obstacles) { if (o.x - last < 150) okGap = false; last = o.x; }
  ok(okGap, 'at least 150 px between one thing and the next');
  ok(D.obstacles.every((o) => o.x >= 200 && o.x <= D.length - 120), 'none in the first 200 or the last 120');
}

// ---- whole races ----
const bots = {
  // kicking on every other beat, on the beat (as a person does: a little early or late), dodging
  steady: (s) => { const R = rng(s); return { taps: (k) => (k % 2 === 0 ? [k * BD + jitter(R, 0.03)] : []), steer: dodger(46) }; },
  // the same, but one thing in the middle isn't dodged ("dodging most things")
  steadyOneHit: (s) => { const R = rng(s); const d = dodger(46); return { taps: (k) => (k % 2 === 0 ? [k * BD + jitter(R, 0.03)] : []), steer: (r) => { const o = r.obstacles.find((q) => !q.hit && q.x + q.w > r.x - BODY); return o && o.i === 4 ? 0 : d(r); } }; },
  // kicking on every beat, but always off it (late), dodging: mashing off the beat
  offBeat: (s) => { const R = rng(s); return { taps: (k) => [(k + 0.38) * BD + jitter(R, 0.03)], steer: dodger(46) }; },
  // on the beat, but never changing lane: hits everything in its way
  hitsAll: (s) => { const R = rng(s); return { taps: (k) => (k % 2 === 0 ? [k * BD + jitter(R, 0.03)] : []) }; },
  // kicking on every beat, on it: the best you can do
  everyBeat: (s) => { const R = rng(s); return { taps: (k) => [k * BD + jitter(R, 0.03)], steer: dodger(46) }; },
  // tapping as fast as possible, any old time
  masher: (s) => { const R = rng(s); let next = 0; return { taps: (k) => { const out = []; while (next < (k + 1) * BD) { out.push(next); next += 0.11 + R() * 0.07; } return out; }, steer: dodger(46) }; },
  // steering into everything
  chaser: (s) => { const R = rng(s); return { taps: (k) => (k % 2 === 0 ? [k * BD + jitter(R, 0.03)] : []), steer: chaser() }; },
};
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const races = {};
for (const [name, mk] of Object.entries(bots)) races[name] = SEEDS.map((s) => simulate(D, SIZES, mk(s), { bd: BD, front: FRONT }));
const signed = (r) => (r.winner === 'you' ? 1 : -1) * r.margin;
const show = (name) => races[name].map((r) => `${Math.round(signed(r))}px/${r.time.toFixed(1)}s`).join(' ');
const CHAIR = ART.RIDER_W;
const BLOWOUT = 3 * CHAIR;   // more than three chair lengths is a blowout
for (const name of ['steady', 'steadyOneHit']) {
  ok(races[name].every((r) => r.winner === 'you'), `${name}: wins every time (${show(name)})`);
  ok(races[name].every((r) => r.margin >= 4 && r.margin <= BLOWOUT), `${name}: by a chair length or so, never a blowout (${show(name)})`);
}
ok(races.steady.some((r) => r.margin >= CHAIR * 0.6), `steady: wins by most of a chair length (${show('steady')})`);
for (const name of ['offBeat', 'hitsAll']) {
  ok(races[name].every((r) => r.winner === 'intern'), `${name}: loses every time (${show(name)})`);
  ok(races[name].every((r) => r.margin >= 4 && r.margin <= BLOWOUT), `${name}: by about a chair length, never a blowout (${show(name)})`);
}
ok(races.hitsAll.every((r) => r.crashes >= 4), 'hitsAll really does hit (nearly) everything in its lane');
ok(races.steady.every((r) => r.crashes === 0) && races.steadyOneHit.every((r) => r.crashes === 1), 'the dodgers dodge');
for (const name of ['steady', 'steadyOneHit', 'offBeat', 'hitsAll']) {
  ok(races[name].every((r) => r.time >= 26 && r.time <= 36), `${name}: GO to the line takes 26 to 36 seconds (${show(name)})`);
}
ok(races.everyBeat.every((r) => r.winner === 'you' && r.margin > races.steady[0].margin), `kicking on every beat wins by more (${show('everyBeat')})`);
ok(races.everyBeat.every((r) => r.margin <= 4 * CHAIR), `even then, not by a mile (${show('everyBeat')})`);
for (const n of ['steady', 'steadyOneHit', 'offBeat', 'hitsAll', 'everyBeat']) console.log(`  ${n}: ${show(n)}`);
// Reported, not required: where mashing and steering into everything end up.
console.log(`  masher: ${show('masher')}`);
console.log(`  chaser: ${show('chaser')}`);
ok(races.masher.every((r) => Math.abs(signed(r)) <= BLOWOUT), `mashing is never a blowout either way (${show('masher')})`);
// After the line both chairs roll to a stop.
ok(races.steady.every((r) => stopped(r.race)), 'after the line both chairs roll to a stop');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
