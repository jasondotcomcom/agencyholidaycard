// Run: node test/hanukkah.test.mjs
// HUNGRY HUNGRY HANUKKAH's rules (public/js/logic-hanukkah.js) against the numbers in public/data/hanukkah.js.
import {
  createGame, advance, setTarget, needs, eatBeat, hopBeat, flightAt, schedule, moveBeats, xForTouch, touchForX,
  play, perfectBot, missBot, idleBot, humanBot, inAir, mouthOf, HOPS,
} from '../public/js/logic-hanukkah.js';
import { HHH } from '../public/data/hanukkah.js';
import { COPY } from '../public/data/copy.js';
import * as ART from '../public/data/art.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const H = HHH, BD = 60 / 112;
const live = (g) => g.pieces.filter((p) => !p.gone).length;

// ---- the trip ----
{
  ok(H.hops.join(',') === '48,64,80,96,112' && HOPS === 5, 'five hops, 48 to 112');
  const L = { at: 0, food: 'latke' }, S = { at: 0, food: 'sufganiyah' };
  ok(eatBeat(H, L) === 6 && eatBeat(H, S) === 12, 'a latke is 6 beats pan to mouth, a sufganiyah 12');
  ok(needs(H, L).map((n) => n.beat).join(',') === '1,2,3,4,5' && needs(H, S).map((n) => n.beat).join(',') === '2,4,6,8,10', 'every bounce is on a beat');
  const top = (m) => { let y = 999; for (let b = 0; b < eatBeat(H, m); b += 1 / 32) y = Math.min(y, flightAt(H, m, 0, b).y); return y; };
  ok(top(S) < top(L) - 20, `the sufganiyah flies high (${top(S).toFixed(0)}), the latke low (${top(L).toFixed(0)})`);
  const f0 = flightAt(H, L, 0, 0), f1 = flightAt(H, L, 0, 1), f6 = flightAt(H, L, 0, 5.999);
  ok(f0.x === H.launch.x && f0.y === H.launch.y, 'it goes up off the pan');
  ok(f1.x === H.hops[0] && f1.y === H.hopY, 'on its first beat it is on the first hop');
  ok(Math.abs(f6.x - H.mouths[0].x) < 0.1 && Math.abs(f6.y - H.mouths[0].y) < 0.1, 'and it ends at the mouth');
  ok(flightAt(H, L, 0, -0.1) === null && flightAt(H, L, 0, 6) === null, 'not there before it goes up or after it is eaten');
}

// ---- the menu keeps its own rules ----
{
  const all = schedule(H, true);
  let twice = 0;
  for (let k = 1; k < all.length; k++) if (all[k].beat === all[k - 1].beat) twice++;
  ok(twice === 0, 'never two bounces on the same beat (spares included)');
  ok(H.menu.every((m, i) => i === 0 || m.at > H.menu[i - 1].at), 'the menu is in order');
  ok(H.menu.every((m) => H.step[m.food]), 'every food on the menu has a step');
  ok(H.menu.filter((m) => !m.spare).length >= H.need, 'enough food to win without a spare');
  ok(H.menu.length >= H.need + H.drops - 1, 'enough food to win with two on the carpet');
  ok(H.grace > 0 && H.grace < 1, 'grace is under a beat');
  // every move from one bounce to the next can be made with time to spare
  for (const [react, aim, most] of [[0, 0, 0.6], [0.2, 4, 0.86]]) {
    for (const withSpares of [false, true]) {
      let prev = { beat: 0, x: H.leader.start }, worst = 0, at = '';
      for (const n of schedule(H, withSpares)) {
        const r = moveBeats(H, n.x - prev.x, { react, aim }) / (n.beat - prev.beat);
        if (r > worst) { worst = r; at = `${prev.x} on ${prev.beat} to ${n.x} on ${n.beat}`; }
        prev = n;
      }
      ok(worst <= most, `setting off ${react * 1000} ms late and stopping ${aim} px off, every move takes at most ${most * 100}% of the time it has (worst ${(worst * 100).toFixed(0)}%, ${at})${withSpares ? ', spares too' : ''}`);
    }
  }
  // nothing overtakes, nothing overlaps
  let over = 0, lap = 0, closest = 99;
  for (let b = 0; b < 140; b += 1 / 16) {
    const f = H.menu.map((m, i) => ({ m, f: flightAt(H, m, i, b) })).filter((q) => q.f);
    for (let a = 0; a < f.length; a++) for (let c = a + 1; c < f.length; c++) {
      const A = f[a], C = f[c];
      if ((b - C.m.at) / eatBeat(H, { ...C.m, at: 0 }) >= (b - A.m.at) / eatBeat(H, { ...A.m, at: 0 })) over++;
      const dx = Math.abs(A.f.x - C.f.x), dy = Math.abs(A.f.y - C.f.y);
      if (dx < 8 && dy < 8) lap++;
      closest = Math.min(closest, Math.max(dx, dy));
    }
  }
  ok(over === 0, 'nothing overtakes');
  ok(lap === 0, `no two pieces in the air ever overlap (closest ${closest.toFixed(0)} px apart)`);
  const eats = H.menu.map((m, i) => eatBeat(H, m) + ':' + mouthOf(i));
  ok(new Set(eats).size === eats.length, 'no two pieces reach the same mouth on the same beat');
}

// ---- a clean game ----
{
  const g = play(H, perfectBot);
  ok(g.result === 'win' && g.lit === 8 && g.misses === 0, 'perfect play wins with nothing on the carpet');
  const secs = g.resultBeat * BD;
  ok(secs >= 44 && secs <= 55, `a clean win is 45 to 55 seconds from EAT (${secs.toFixed(1)} s, beat ${g.resultBeat})`);
  ok(g.eaten.map((e) => e.mouth).join('') === '01201201', 'the three take turns: ' + g.eaten.map((e) => e.mouth).join(''));
  ok(!g.pieces.some((p) => H.menu[p.i].spare), 'no spare comes out in a clean game');
  // calm for four candles, busy after
  const most = {};
  const g2 = createGame(H);
  for (let b = 0; b < 150 && !g2.result; b += 1 / 8) { advance(g2, b); setTarget(g2, perfectBot(g2, b) ?? g2.target); most[g2.lit] = Math.max(most[g2.lit] || 0, live(g2)); }
  ok([0, 1, 2, 3].every((n) => most[n] === 1), 'one at a time until four candles are lit: ' + JSON.stringify(most));
  ok(most[4] === 2 && Math.max(...Object.values(most)) === 3, 'then two in the air, then three');
}

// ---- people ----
{
  const rate = (o, N = 30) => { let w = 0; for (let s = 1; s <= N; s++) if (play(H, humanBot({ ...o, seed: s })).result === 'win') w++; return w / N; };
  const quick = rate({ react: 0.2, aim: 4 }), steady = rate({ react: 0.3, aim: 5 }), slow = rate({ react: 0.42, aim: 6 });
  ok(quick === 1, `a player who reacts in 0.2 s and stops 4 px off always wins (${quick})`);
  ok(steady >= 0.8, `one who reacts in 0.3 s nearly always wins (${steady})`);
  ok(slow <= 0.4, `one who reacts in 0.42 s usually loses (${slow})`);
}

// ---- drops ----
{
  const g = play(H, idleBot);
  ok(g.result === 'over' && g.misses === 3, 'never moving: three on the carpet, over');
  ok(g.drops.every((d) => d.hop === 0) && g.lit === 0, 'never moving: each one falls at the first hop');
  const g1 = play(H, missBot([2]));
  ok(g1.result === 'win' && g1.misses === 1 && !g1.pieces.some((p) => H.menu[p.i].spare), 'one drop: the last sufganiyah makes it up, no spare');
  const g2 = play(H, missBot([0, 1]));
  ok(g2.result === 'win' && g2.misses === 2 && g2.pieces.some((p) => H.menu[p.i].spare), 'two drops: the spare comes out, and it is still a win');
  const g3 = play(H, missBot([0, 3, 6]));
  ok(g3.result === 'over' && g3.misses === 3, 'three drops: over');
  ok(g3.drops.every((d) => d.x === H.hops[d.hop]), 'a drop says which hop it fell at');
  const g4 = play(H, missBot([0, 1]));
  ok(g4.drops[0].hop === g4.drops[1].hop && g4.drops[1].n === 1, 'a second drop at the same hop knows it is the second there');
}

// ---- timing at a bounce, and running ----
{
  // The first latke comes down on the first hop (x 48) on beat 1.
  const g = createGame(H);
  advance(g, 1);
  ok(g.pieces[0].due === 1 && g.x === H.leader.start, 'on beat 1 the first latke is on the first hop, waiting');
  advance(g, 1 + H.grace * 0.8);
  ok(g.misses === 0, 'inside the grace it is still waiting');
  setTarget(g, H.hops[0]);
  const ev = advance(g, 1 + H.grace * 0.8 + (H.leader.start - H.hops[0] - H.catch) / H.leader.speed - 0.01);
  ok(!ev.some((e) => e.kind === 'bounce'), 'running, not there yet');
  const g2 = createGame(H);
  setTarget(g2, H.hops[0]); advance(g2, 0.6); advance(g2, 1);
  ok(g2.bounces.length === 1 && g2.bounces[0].beat === 1 && g2.bounces[0].late === 0, 'already there: it bounces on the beat');
  const g3 = createGame(H);
  advance(g3, 1); setTarget(g3, H.hops[0]);
  const t = 1 + (H.leader.start - H.hops[0] - H.catch) / H.leader.speed + 0.01;
  const e3 = advance(g3, t);
  ok(t - 1 < H.grace && e3.some((e) => e.kind === 'bounce'), 'running in from the middle inside the grace saves it');
  const g4 = createGame(H);
  advance(g4, 1 + H.grace + 0.01);
  ok(g4.misses === 1 && g4.drops[0].hop === 0, 'past the grace it is on the carpet');
  const g5 = createGame(H);
  setTarget(g5, H.hops[0] + H.catch + 1); advance(g5, 0.9); advance(g5, 1.5);
  ok(g5.misses === 1, 'a pixel outside the catch width is a miss');
  const g6 = createGame(H);
  setTarget(g6, 0); ok(g6.target === H.leader.min, 'the target is kept on the floor');
  advance(g6, 0.1);
  ok(Math.abs(g6.x - (H.leader.start - H.leader.speed * 0.1)) < 1e-6, 'the leader runs at top speed, no faster');
  advance(g6, 5); ok(g6.x === H.leader.min, 'and stops at the target');
}

// ---- the finger ----
{
  ok(xForTouch(H, 0) === H.leader.min && xForTouch(H, 1) === H.leader.max, 'the edges of the touch reach the ends of the floor');
  ok(Math.abs(xForTouch(H, 0.5) - (H.leader.min + H.leader.max) / 2) < 1e-9, 'the middle of the touch is the middle of the floor');
  ok(H.hops.every((x) => Math.abs(xForTouch(H, touchForX(H, x)) - x) < 1e-9), 'every hop has a place on the touch');
  ok(H.hops.every((x) => x >= H.leader.min && x <= H.leader.max), 'every hop is on the floor');
}

// ---- what is drawn ----
{
  const g = createGame(H);
  advance(g, 0.5);
  const a = inAir(g, 0.5);
  ok(a.length === 1 && a[0].food === 'latke' && a[0].x > H.launch.x && a[0].x < H.hops[0], 'half a beat in, the latke is between the pan and the first hop');
}

// ---- the data the scene draws ----
{
  const G = ART.GBC;
  const grid = (r) => Array.isArray(r) && r.length && r.every((row) => typeof row === 'string' && row.length === r[0].length);
  const inPal = (r) => r.every((row) => [...row].every((ch) => ch in G.pal));
  for (const k of ['room', 'table', 'latke', 'sufganiyah', 'latkeBite', 'sufganiyahBite', 'plate']) ok(grid(G[k]) && inPal(G[k]), 'ART.GBC.' + k + ' is a grid in its own palette');
  ok(G.room.length === H.screen.h && G.room[0].length === H.screen.w, 'the room is the whole 160 x 144 screen');
  ok(G.latke[0].length === 8 && G.sufganiyah[0].length === 8, 'the food is 8 pixels across');
  for (const k of ['flame', 'burner', 'steam', 'shadows']) ok(G[k].every((r) => grid(r) && inPal(r)), 'ART.GBC.' + k + ' frames are grids');
  for (const k of ['rest', 'flip']) ok(grid(G.pan[k]) && inPal(G.pan[k]), 'ART.GBC.pan.' + k);
  for (const k of ['latke', 'sufganiyah']) ok(grid(G.splat[k]) && inPal(G.splat[k]), 'ART.GBC.splat.' + k);
  ok(G.flames.length === 9, 'nine flames');
  ok(G.shadows.every((s, i) => i === 0 || s[0].length < G.shadows[i - 1][0].length), 'the shadows get smaller');
  ok(H.screen.x * 2 + H.screen.w === 192 && H.screen.y * 2 + H.screen.h === 160, 'the screen is centred in the view');
  ok(!('LCD' in ART), 'the LCD art is gone');
  ok(ART.ICONS.sufganiyah && ART.ICONS.sufganiyah.length === 16, 'the sticker icon is 16x16');
  ok(COPY.loot.sufganiyah === 'SUFGANIYAH', 'the loot name');
  const c = COPY.hanukkah;
  ok(c.name === 'HUNGRY HUNGRY HANUKKAH' && c.how === "Don't let the food drop!" && c.count.join(',') === '3,2,1,EAT', 'the approved words');
  ok(c.win === "All eight lit. Nobody's hungry." && c.lose === "Three on the carpet. The carpet's full.", 'the approved ending lines');
  ok(Object.keys(c).sort().join(',') === 'count,how,lose,name,win', 'no other words');
  for (const b of ['tick', 'count', 'eat', 'bounce', 'splat', 'candle', 'win', 'over']) ok(H.beeps[b] && H.beeps[b].notes.length, 'beep ' + b);
  ok(H.beeps.candleSteps.length === 8, 'a step for every candle');
  ok(Array.isArray(H.tune) && H.tune.map((v) => v.track).join(',') === 'lead,bass', 'the tune is the lead and the bass');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
