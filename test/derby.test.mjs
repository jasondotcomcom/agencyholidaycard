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
const BD = 60 / 112;              // the walking tune's beat (DERBY.song)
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

// ---- a late kick that carries you over the line still wins ----
{
  const r = fresh(); r.t0 = 0; r.t = 0;
  r.x = D.length - 3; r.v = 2; r.ix = D.length - 30; r.iv = 40;
  step(r, 0.02);                       // the frame before
  const t = 0;                          // a kick on the GO beat, judged a moment before the race had stepped past it
  step(r, t + 0.08);
  kick(r, t, beatsAt(t), BD);
  step(r, t + 0.1);
  ok(r.winner === 'you', 'crossing the line on a kick counts as crossing it (' + r.winner + ')');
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
// Skill shows: careful play wins by 2 to 4 chair lengths, steady every-other-beat play with a crash
// or two wins by about one, mashing without dodging loses by 2 to 4, steering into everything loses
// by more but the Intern is never more than about 6 lengths off. GO to the line in 26 to 36 s.
const miss = (d, set) => (r) => { const o = r.obstacles.find((q) => !q.hit && q.x + q.w > r.x - BODY); return o && set.includes(o.i) ? 0 : d(r); };
const bots = {
  // kicks near the beat on most beats (not all), dodges all but one thing
  careful: (s) => { const R = rng(s); return { taps: (k) => (R() < 0.85 ? [k * BD + jitter(R, 0.04)] : []), steer: miss(dodger(46), [6]) }; },
  // every other beat, on it, one crash
  steady1: (s) => { const R = rng(s); return { taps: (k) => (k % 2 === 0 ? [k * BD + jitter(R, 0.04)] : []), steer: miss(dodger(46), [4]) }; },
  // the same with two crashes
  steady2: (s) => { const R = rng(s); return { taps: (k) => (k % 2 === 0 ? [k * BD + jitter(R, 0.04)] : []), steer: miss(dodger(46), [2, 6]) }; },
  // tapping as fast as a thumb goes, any old time, never changing lane
  masher: (s) => { const R = rng(s); let next = 0; return { taps: (k) => { const out = []; while (next < (k + 1) * BD) { out.push(next); next += 0.11 + R() * 0.07; } return out; } }; },
  // on the beat every other beat, but steering into everything
  chaser: (s) => { const R = rng(s); return { taps: (k) => (k % 2 === 0 ? [k * BD + jitter(R, 0.04)] : []), steer: chaser() }; },
  // kicking on every beat, always late, dodging: off the beat
  offBeat: (s) => { const R = rng(s); return { taps: (k) => [(k + 0.38) * BD + jitter(R, 0.03)], steer: dodger(46) }; },
  // every beat, on it, dodging everything: the best you can do
  everyBeat: (s) => { const R = rng(s); return { taps: (k) => [k * BD + jitter(R, 0.02)], steer: dodger(46) }; },
};
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const races = {};
for (const [name, mk] of Object.entries(bots)) races[name] = SEEDS.map((s) => simulate(D, SIZES, mk(s), { bd: BD, front: FRONT }));
const signed = (r) => (r.winner === 'you' ? 1 : -1) * r.margin;
const show = (name) => races[name].map((r) => `${Math.round(signed(r))}px/${r.time.toFixed(1)}s`).join(' ');
const avg = (name) => races[name].reduce((a, r) => a + signed(r), 0) / races[name].length;
const CHAIR = ART.RIDER_W;
for (const n of Object.keys(bots)) console.log(`  ${n}: ${show(n)}  (mean ${Math.round(avg(n))})`);
ok(races.careful.every((r) => r.winner === 'you' && r.margin >= 2 * CHAIR), `careful: wins by 2 chair lengths or more every time (${show('careful')})`);
ok(avg('careful') >= 2 * CHAIR && avg('careful') <= 4.5 * CHAIR, `careful: by 2 to 4 lengths on average (${Math.round(avg('careful'))})`);
ok(races.steady1.every((r) => r.winner === 'you' && r.margin >= CHAIR / 3 && r.margin <= 2.5 * CHAIR), `steady, one crash: wins by about a length (${show('steady1')})`);
ok(races.steady2.filter((r) => r.winner === 'you').length >= 6 && Math.abs(avg('steady2')) <= 1.5 * CHAIR, `steady, two crashes: usually wins, by about a length at most (${show('steady2')})`);
ok(races.masher.every((r) => r.winner === 'intern'), `mashing without dodging: loses every time (${show('masher')})`);
ok(avg('masher') <= -2 * CHAIR && avg('masher') >= -4.5 * CHAIR, `mashing: by 2 to 4 lengths on average (${Math.round(avg('masher'))})`);
ok(races.chaser.every((r) => r.winner === 'intern' && r.margin > avg('masher') * -1 - CHAIR && r.margin <= 6.5 * CHAIR), `steering into everything: loses by more, never more than about 6 lengths (${show('chaser')})`);
ok(races.offBeat.every((r) => r.winner === 'intern'), `off the beat: loses (${show('offBeat')})`);
ok(races.everyBeat.every((r) => r.winner === 'you' && r.margin > avg('careful')), `kicking on every beat wins by the most (${show('everyBeat')})`);
for (const name of ['careful', 'steady1', 'steady2']) {
  ok(races[name].every((r) => r.time >= 26 && r.time <= 36), `${name}: GO to the line takes 26 to 36 seconds (${show(name)})`);
}
for (const name of Object.keys(bots)) {
  ok(races[name].every((r) => r.time <= 42), `${name}: never longer than 42 seconds (${show(name)})`);
}
// A player who barely moves: he stops waiting and is over the line in time.
{ const r = simulate(D, SIZES, { taps: (k) => (k % 6 === 0 ? [(k + 0.4) * BD] : []) }, { bd: BD, front: FRONT });
  ok(r.winner === 'intern' && r.time <= 42, `even barely kicking, the race is over by 42 s (${r.time.toFixed(1)} s)`); }
// The race's own PERFECT window
{ const r = fresh(); const t = 2 * BD + 0.12; const j = kick(r, t, beatsAt(t), BD);
  ok(D.perfectWindow === 0.13 && j.perfect, '0.12 s off the beat is still PERFECT in the race (DERBY.perfectWindow)');
  const r2 = fresh(); ok(kick(r2, -0.12, beatsAt(-0.12), BD).ok, 'the GO beat can be kicked up to perfectWindow early'); }
ok(races.steady1.every((r) => r.crashes === 1) && races.masher.every((r) => r.crashes >= 4) && races.chaser.every((r) => r.crashes >= 8), 'the bots hit what they mean to');
ok(races.careful.every((r) => stopped(r.race)), 'after the line both chairs roll to a stop');
// The leash: far ahead, he goes no faster than you.
ok(internPace(D, -2 * D.intern.band, 20) === 20 && internPace(D, -1.5 * D.intern.band, 20) < D.intern.ahead, 'two bands ahead, he waits for you');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
