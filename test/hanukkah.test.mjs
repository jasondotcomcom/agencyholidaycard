// Run: node test/hanukkah.test.mjs
// HUNGRY HUNGRY HANUKKAH's rules (public/js/logic-hanukkah.js) against the numbers in public/data/hanukkah.js.
import {
  createGame, advance, setSpot, needs, eatBeat, flightAt, schedule, spotForX, inPan,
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

// ---- an easy start ----
{
  ok(H.startSpot === 0, 'the leader starts under the first hop');
  ok(H.menu[0].at >= H.panBeats && inPan(H, 0) === 0, `the first piece is frying in the pan at EAT and goes up on beat ${H.menu[0].at}`);
  const g = play(H, idleBot);
  ok(g.bounces.some((x) => x.i === 0 && x.hop === 0), "never moving, the first piece still bounces at the first hop: where the leader began never drops it");
  const first = H.menu.find((m) => !m.spare);
  ok(H.menu.slice(1).every((m) => m.at >= eatBeat(H, first)), 'the first piece makes its whole trip alone');
}

// ---- the menu keeps its own rules ----
{
  const all = schedule(H, true);
  let twice = 0;
  for (let k = 1; k < all.length; k++) if (all[k].beat === all[k - 1].beat) twice++;
  ok(twice === 0, 'never two bounces on the same beat (spares included)');
  ok(H.menu.every((m, i) => i === 0 || m.at > H.menu[i - 1].at), 'the menu is in order');
  ok(H.menu.every((m) => H.step[m.food]), 'every food on the menu has a step');
  ok(H.menu.filter((m) => !m.spare).length >= H.need + 1, 'enough food to win, and to make up a drop, without a spare');
  ok(H.menu.length >= H.need + H.drops - 1, 'enough food to win with two on the carpet');
  ok(H.menu.slice(4).filter((m) => !m.spare).some((m) => m.food === 'latke') && H.menu.slice(4).some((m) => m.food === 'sufganiyah'), 'latkes and sufganiyot both after the first four');
  ok(H.grace > 0 && H.grace < 1, 'grace is under a beat');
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
  ok(secs >= 45 && secs <= 55, `a clean win is 45 to 55 seconds from EAT (${secs.toFixed(1)} s, beat ${g.resultBeat})`);
  ok(g.eaten.map((e) => e.mouth).join('') === '01201201', 'the three take turns: ' + g.eaten.map((e) => e.mouth).join(''));
  ok(!g.pieces.some((p) => H.menu[p.i].spare), 'no spare comes out in a clean game');
  const most = {};
  const g2 = createGame(H);
  for (let b = 0; b < 150 && !g2.result; b += 1 / 8) { advance(g2, b); const s = perfectBot(g2); if (s !== null) setSpot(g2, s, b); most[g2.lit] = Math.max(most[g2.lit] || 0, live(g2)); }
  ok([0, 1, 2, 3].every((n) => most[n] === 1), 'one at a time until four candles are lit: ' + JSON.stringify(most));
  ok(Math.max(...Object.values(most)) === 3 && most[4] === 3, 'then two and three in the air');
}

// ---- people ----
{
  const rate = (o, N = 30) => { let w = 0; for (let s = 1; s <= N; s++) if (play(H, humanBot({ ...o, seed: s })).result === 'win') w++; return w / N; };
  const quick = rate({ react: 0.25 }), mid = rate({ react: 0.5 }), slow = rate({ react: 0.6 });
  ok(quick === 1, `a player who reacts in a quarter of a second always wins (${quick})`);
  ok(mid > 0 && mid < 0.7, `one who reacts in half a second sometimes wins (${mid})`);
  ok(slow === 0, `one who reacts in 0.6 s loses (${slow})`);
}

// ---- drops ----
{
  const g = play(H, idleBot);
  ok(g.result === 'over' && g.misses === 3, 'never moving: three on the carpet, over');
  ok(g.drops.every((d) => d.hop === 1) && g.drops.map((d) => d.n).join(',') === '0,1,2', 'never moving: each falls at the second hop, and each knows it is another one there');
  const g1 = play(H, missBot([2]));
  ok(g1.result === 'win' && g1.misses === 1 && !g1.pieces.some((p) => H.menu[p.i].spare), 'one drop: still a win, no spare');
  const g2 = play(H, missBot([0, 1]));
  ok(g2.result === 'win' && g2.misses === 2, 'two drops: still a win');
  const g2b = play(H, missBot([6, 7]));
  ok(g2b.result === 'win' && g2b.misses === 2 && g2b.pieces.some((p) => H.menu[p.i].spare), 'two drops late on: the spare comes out, and it is still a win');
  const g3 = play(H, missBot([0, 3, 6]));
  ok(g3.result === 'over' && g3.misses === 3, 'three drops: over');
}

// ---- timing at a bounce, and the spots ----
{
  const first = H.menu[0], t = first.at + 2;   // the first piece needs hop 1 here
  const g = createGame(H);
  advance(g, t - 0.5); setSpot(g, 1, t - 0.5); advance(g, t);
  ok(g.bounces.filter((x) => x.i === 0).length === 2 && g.bounces[1].late === 0, 'already there: it bounces on the beat');
  const g2 = createGame(H);
  advance(g2, t + H.grace * 0.8);
  ok(g2.misses === 0 && g2.pieces[0].due === t, 'inside the grace it is still waiting');
  const ev = setSpot(g2, 1, t + H.grace * 0.8);
  ok(ev.some((e) => e.kind === 'move') && ev.some((e) => e.kind === 'bounce'), 'a move is instant: getting there inside the grace saves it');
  const g3 = createGame(H);
  advance(g3, t + H.grace + 0.01);
  ok(g3.misses === 1 && g3.drops[0].hop === 1, 'past the grace it is on the carpet');
  const g4 = createGame(H);
  advance(g4, t - 0.5); setSpot(g4, 2, t - 0.5); advance(g4, t + 1);
  ok(g4.misses === 1, 'the next spot over is a miss: a catch is yes or no');
  const g5 = createGame(H);
  ok(setSpot(g5, 0).length === 0, 'picking the spot you are on does nothing');
  setSpot(g5, 9); ok(g5.spot === 4, 'spots are clamped to the five'); setSpot(g5, -3); ok(g5.spot === 0, 'at both ends');
  const W = H.screen.w;
  ok([0, 1, 2, 3, 4].every((i) => spotForX(H, (i + 0.5) * W / 5) === i), 'five equal columns across the screen');
  ok(spotForX(H, -40) === 0 && spotForX(H, W + 40) === 4, 'the outer two run on to the page edges');
  const g6 = createGame(H);
  advance(g6, 0.5);
  ok(inAir(g6, 0.5).length === 0 && inPan(H, 0.5) === 0, 'half a beat in, the first latke is still in the pan');
}

// ---- the data the scene draws ----
{
  const G = ART.GBC;
  const grid = (r) => Array.isArray(r) && r.length && r.every((row) => typeof row === 'string' && row.length === r[0].length);
  const inPal = (r) => r.every((row) => [...row].every((ch) => ch in G.pal));
  for (const k of ['room', 'table', 'latke', 'sufganiyah', 'latkeBite', 'sufganiyahBite', 'plate']) ok(grid(G[k]) && inPal(G[k]), 'ART.GBC.' + k + ' is a grid in its own palette');
  ok(G.room.length === H.screen.h && G.room[0].length === H.screen.w, 'the room is the whole 160 x 144 screen');
  ok(G.latke[0].length === 8 && G.sufganiyah[0].length === 8, 'the food is 8 pixels across');
  ok(G.room[140][H.hops[2] - 6] === 'M' && G.room[139][H.hops[2]] === 'M', 'a ring on the carpet under each hop');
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
  ok(Math.max(H.buttons.h, H.buttons.minH) >= 56, 'the plate buttons are at least 56 px tall');
  ok(H.dashSecs > 0 && H.dashSecs < 0.1, 'the dash is well under a tenth of a second');
  ok(Array.isArray(H.tune) && H.tune.map((v) => v.track).join(',') === 'lead,bass', 'the tune is the lead and the bass');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
