// Run: node test/hanukkah.test.mjs
// HUNGRY HUNGRY HANUKKAH's rules (public/js/logic-hanukkah.js) against the numbers in public/data/hanukkah.js.
import { createGame, advance, setSpot, needs, eatBeat, placeAt, spotForX, play, perfectBot, missBot, idleBot, mouthOf } from '../public/js/logic-hanukkah.js';
import { HHH } from '../public/data/hanukkah.js';
import { COPY } from '../public/data/copy.js';
import * as ART from '../public/data/art.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const H = HHH, BD = 60 / 112;

// ---- the menu keeps its own rules ----
{
  const want = new Map(); let clash = 0;
  H.menu.forEach((m) => needs(H, m).forEach((n) => { if (want.has(n.beat) && want.get(n.beat) !== n.spot) clash++; want.set(n.beat, n.spot); }));
  ok(clash === 0, 'two pieces never need different spots on the same beat');
  let shared = 0;
  for (let b = 0; b < 120; b++) {
    const seen = new Set();
    H.menu.forEach((m) => { const k = placeAt(H, m, b); if (k !== null && k < 7) { if (seen.has(k)) shared++; seen.add(k); } });
  }
  ok(shared === 0, 'two pieces are never in the same place');
  const eats = H.menu.map((m, i) => eatBeat(H, m) + ':' + mouthOf(i));
  ok(new Set(eats).size === eats.length, 'no two pieces reach the same mouth on the same beat');
  ok(H.menu.every((m, i) => i === 0 || m.at > H.menu[i - 1].at), 'the menu is in order');
  ok(H.menu.length >= H.need + H.drops - 1, 'enough food to win with two on the carpet');
  ok(H.menu.every((m) => H.step[m.food]), 'every food on the menu has a step');
  ok(H.grace > 0 && H.grace < 1, 'grace is under a beat');
}

// ---- a clean game ----
{
  const g = play(H, perfectBot);
  ok(g.result === 'win' && g.lit === 8 && g.misses === 0, 'perfect play wins with nothing on the carpet');
  ok(g.resultBeat >= 60 && g.resultBeat <= 75, `a clean win takes 60 to 75 beats (${g.resultBeat})`);
  const secs = g.resultBeat * BD + H.nameBeats * BD + 4 * BD;
  ok(secs >= 35 && secs <= 50, `about 45 seconds from the second poke (${secs.toFixed(1)} s)`);
  ok(g.eaten.map((e) => e.mouth).join('') === '01201201', 'the three take turns, top to bottom: ' + g.eaten.map((e) => e.mouth).join(''));
  ok(!g.pieces.some((p) => p.i >= 8), 'the two spares never come out in a clean game');
  // after four candles, two are in the air at once
  let two = false;
  const g2 = createGame(H);
  for (let b = 0; b < 80 && !g2.result; b += 0.25) { advance(g2, b); setSpot(g2, perfectBot(g2, b) ?? g2.spot); if (g2.lit >= 4 && g2.pieces.filter((p) => !p.gone).length >= 2) two = true; if (g2.lit < 4 && g2.pieces.filter((p) => !p.gone).length >= 2) ok(false, 'two in the air before four candles (beat ' + b + ')'); }
  ok(two, 'after four candles, two are in the air at once');
}

// ---- drops ----
{
  const g = play(H, idleBot);
  ok(g.result === 'over' && g.misses === 3, 'never moving: three on the carpet, over');
  ok(g.lit <= 2, 'never moving still feeds whoever sits over the middle spot now and then (' + g.lit + ')');
  const g1 = play(H, missBot([2]));
  ok(g1.result === 'win' && g1.misses === 1 && g1.pieces.some((p) => p.i === 8) && !g1.pieces.some((p) => p.i === 9), 'one drop: the first spare comes out, and it is still a win');
  const g2 = play(H, missBot([0, 1]));
  ok(g2.result === 'win' && g2.misses === 2 && g2.pieces.some((p) => p.i === 9), 'two drops: both spares come out, and it is still a win');
  const g3 = play(H, missBot([0, 3, 6]));
  ok(g3.result === 'over' && g3.misses === 3, 'three drops: over');
  ok(g3.drops.every((d) => [0, 1, 2].includes(d.spot)), 'a drop says which spot it missed');
}

// ---- timing at a bounce ----
{
  // The first latke is due at the left spot on beat 2.
  const g = createGame(H);
  advance(g, 2);
  ok(g.pieces[0].k === 2 && g.pieces[0].due !== null, 'on beat 2 the first latke is at the left bounce, waiting');
  advance(g, 2 + H.grace * 0.8);
  ok(g.misses === 0, 'inside the grace it is still waiting');
  const ev = setSpot(g, 0);
  ok(ev.some((e) => e.kind === 'bounce'), 'the plate arriving inside the grace saves it');
  const g2 = createGame(H);
  advance(g2, 2 + H.grace + 0.01);
  ok(g2.misses === 1 && g2.drops[0].spot === 0, 'past the grace it is on the carpet');
  const g3 = createGame(H);
  setSpot(g3, 0); advance(g3, 2);
  ok(g3.bounces.length === 1 && g3.bounces[0].beat === 2, 'already there: it bounces on the beat');
  ok(setSpot(g3, 0).length === 0, 'tapping the spot you are on does nothing');
  ok(setSpot(g3, 7) && g3.spot === 2 && setSpot(g3, -3) && g3.spot === 0, 'spots are clamped to the three');
}

// ---- the plate's columns ----
{
  ok(spotForX(H, 0) === 0 && spotForX(H, 191) === 2, 'the edges of the screen pick the outer spots');
  H.spots.forEach((sp, i) => ok(spotForX(H, sp.cx) === i, 'a tap on spot ' + i + "'s plate picks it"));
  ok(H.spots.every((sp, i) => i === 0 || sp.tap[0] === H.spots[i - 1].tap[1]), 'the columns meet with no gap');
}

// ---- the data the scene draws ----
{
  for (const k of ['latke', 'sufganiyah', 'latkeBite', 'sufganiyahBite', 'plate', 'splat', 'shelf', 'menorah', 'flame', 'floor', 'desk']) ok(Array.isArray(ART.LCD[k]) && ART.LCD[k].every((r) => r.length === ART.LCD[k][0].length), 'ART.LCD.' + k + ' is a grid');
  ok(ART.LCD.flames.length === 9, 'nine flames');
  ok(ART.ICONS.sufganiyah && ART.ICONS.sufganiyah.length === 16, 'the sticker icon is 16x16');
  ok(COPY.loot.sufganiyah === 'SUFGANIYAH', 'the loot name');
  const c = COPY.hanukkah;
  ok(c.name === 'HUNGRY HUNGRY HANUKKAH' && c.how === 'Tap where the plate goes.' && c.count.join(',') === '3,2,1,EAT', 'the approved words');
  ok(c.win === "All eight lit. Nobody's hungry." && c.lose === "Three on the carpet. The carpet's full.", 'the approved ending lines');
  for (const b of ['tick', 'move', 'count', 'eat', 'bounce', 'splat', 'candle', 'win', 'over']) ok(H.beeps[b] && H.beeps[b].notes.length, 'beep ' + b);
  ok(H.beeps.candleSteps.length === 8, 'a step for every candle');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
