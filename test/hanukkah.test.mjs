// Run: node test/hanukkah.test.mjs
// HUNGRY HUNGRY HANUKKAH's rules (public/js/logic-hanukkah.js) against the numbers in public/data/hanukkah.js.
import {
  createGame, advance, setSpot, trip, legBeats, flightAt, schedule, fairness, cleanWin, makeMenu, inPan, inAir,
  flick, flickStart, play, perfectBot, missBot, idleBot, flickBot, mouthOf, SPOTS,
} from '../public/js/logic-hanukkah.js';
import { HHH } from '../public/data/hanukkah.js';
import { COPY } from '../public/data/copy.js';
import * as ART from '../public/data/art.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const H = HHH, BD = 60 / 112, SEEDS = 200;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- a trip ----
{
  const L = trip(H, 'latke', [0, 2, 4], 10);
  ok(same(L.lands.map((l) => l.beat), [11, 13, 15]) && L.eat === 16, 'a latke skipping 1-3-5: a beat to the first spot, two beats for each two-spot skip, one to the mouth');
  const S = trip(H, 'sufganiyah', [1, 2, 1, 3, 4], 0);
  ok(same(S.lands.map((l) => l.beat), [2, 4, 6, 8, 10]) && S.eat === 12, 'a sufganiyah wandering 2-3-2-4-5: two beats a hop, back or skipping');
  ok(H.routes.latke.every((r) => r.every((s, k) => k === 0 || Math.abs(s - r[k - 1]) >= 1)) && legBeats(H, 'latke', 1, 4) === 3, 'a longer latke skip takes longer');
  const top = (food, route) => { const m = { food, route, at: 0, ...trip(H, food, route, 0) }; let y = 999; for (let b = 0; b < m.eat; b += 1 / 32) y = Math.min(y, flightAt(H, m, 0, b).y); return y; };
  ok(top('sufganiyah', [0, 1, 2, 3, 4]) < top('latke', [0, 2, 4]) - 15, 'the sufganiyah flies high, the latke low');
  const m = { food: 'latke', route: [1, 3], at: 0, ...trip(H, 'latke', [1, 3], 0) };
  ok(flightAt(H, m, 0, 0).x === H.launch.x && flightAt(H, m, 0, 1).x === H.hops[1] && flightAt(H, m, 0, 1).y === H.hopY, 'off the pan, then on its first spot on its beat');
  ok(flightAt(H, m, 0, 1.5).to === 3 && flightAt(H, m, 0, 3.5).to === 'mouth', 'it knows the spot it is coming down to');
  ok(flightAt(H, m, 0, -0.1) === null && flightAt(H, m, 0, m.eat) === null, 'not there before it goes up or after it is eaten');
  for (const food of ['latke', 'sufganiyah']) ok(H.routes[food].every((r) => r.length >= 2 && r.length <= 5 && r[0] <= 2 && r[r.length - 1] >= 2 && r.every((x) => x >= 0 && x < SPOTS)), `every ${food} route starts on spot 1 to 3 and ends on 3 to 5`);
  ok(H.routes.sufganiyah.some((r) => r.some((x, k) => k > 0 && x < r[k - 1])), 'some sufganiyot bounce back a spot');
  ok(H.routes.latke.every((r) => r.some((x, k) => k > 0 && x - r[k - 1] >= 2)), 'every latke skips');
}

// ---- the flick ----
{
  const T = H.flick, go = (xs) => { const F = flickStart(xs[0]); const out = []; for (const x of xs.slice(1)) out.push(...flick(F, x, T)); return out; };
  ok(same(go([100, 110, 100 + T.first - 1]), []), 'a small wobble moves nothing');
  ok(same(go([100, 100 + T.first]), [1]) && same(go([100, 100 - T.first]), [-1]), 'one step right or left as soon as the finger has gone the threshold');
  const long = go([20, 60, 120, 180, 240, 300, 360]);
  ok(same(long, [1]), `one long swipe is still one step (${long.length})`);
  ok(same(go([100, 100 + T.first, 100 + T.first + 10, 40, 0]), [1]), 'turning back in the same swipe does nothing: lift and flick again');
  ok(same(go([100, 100 + T.first]).concat(go([200, 200 + T.first])), [1, 1]), 'two flicks, two steps');
  const g = createGame(H, makeMenu(H, 1));
  setSpot(g, 9); ok(g.spot === SPOTS - 1, 'at the ends it just stops'); setSpot(g, -4); ok(g.spot === 0, 'at both ends');
}

// ---- the menu: new every game, always fair ----
const menus = [];
{
  const t0 = Date.now();
  for (let seed = 1; seed <= SEEDS; seed++) menus.push(makeMenu(H, seed));
  const ms = (Date.now() - t0) / SEEDS;
  ok(menus.every(Boolean), `every seed makes a menu (${SEEDS} seeds)`);
  ok(ms < 150, `quickly (${ms.toFixed(0)} ms a menu)`);
  ok(same(makeMenu(H, 7), menus[6]), 'the same seed makes the same menu');
  ok(new Set(menus.map((m) => JSON.stringify(m.map((q) => [q.at, q.food, q.route])))).size > SEEDS * 0.95, 'different seeds make different games');
  const unfair = menus.map((m, k) => [k + 1, fairness(H, m)]).filter(([, b]) => b.length);
  ok(unfair.length === 0, 'every menu is fair: never two landings on a beat, every move flickable in time, no overlaps, no mouth twice in a beat ' + JSON.stringify(unfair.slice(0, 2)));
  const routeOk = (q) => H.routes[q.food].some((r) => same(r, q.route)) || same(q.route, H.gen.first.route);
  ok(menus.every((m) => m.every(routeOk)), 'every route is one of the designer\'s');
  ok(menus.every((m) => m[0].food === H.gen.first.food && same(m[0].route, H.gen.first.route) && m[0].at === H.gen.first.at), 'the first piece is the teaching trip: every spot in order');
  ok(menus.every((m) => m[1].food === H.gen.second.food && H.gen.second.routes.some((r) => same(r, m[1].route))), 'the second is a gentle skipping latke');
  ok(menus.every((m) => m[1].at >= m[0].eat && m[2].at >= m[1].eat), 'the first two each travel alone');
  ok(menus.every((m) => inPan(H, m, 0) === 0 && m[0].route[0] === H.startSpot), 'the first is frying in the pan at EAT and lands first where the leader starts');
  const wins = menus.map((m) => cleanWin(H, m));
  ok(wins.every((w) => w * BD >= 21 && w * BD <= 51.5), `a clean win is 21 to 51 seconds from EAT (${(Math.min(...wins) * BD).toFixed(1)} to ${(Math.max(...wins) * BD).toFixed(1)} s)`);
  ok(menus.every((m) => m.filter((q) => q.spare).length === H.gen.spares && m.filter((q) => !q.spare).length === H.gen.pieces), 'every menu has its pieces and its spares');
  // never a long wait: once the first two have gone, the air is never empty for more than 3 beats in a clean game
  const waits = menus.map((m) => { const w = cleanWin(H, m); let cur = 0, mx = 0; for (let b = m[2].at; b < w; b++) { if (m.some((q) => !q.spare && b >= q.at + H.panBeats && b < q.eat)) cur = 0; else mx = Math.max(mx, ++cur); } return mx; });
  ok(Math.max(...waits) <= 3, `never a long wait between foods (longest empty air ${Math.max(...waits)} beats)`);
  const kinds = new Set(menus.flatMap((m) => m.slice(2).map((q) => q.food + q.route.join(''))));
  ok(kinds.size > 12, `routes vary from game to game (${kinds.size} kinds after the first two)`);
  ok(menus.some((m) => m.slice(2).some((q) => q.route.some((x, k) => k > 0 && x < q.route[k - 1]))), 'some games have a sufganiyah bouncing back');
}

// ---- playing ----
{
  let clean = 0, spare = 0, idleFirst = 0, idleOver = 0, oneDrop = 0;
  menus.slice(0, 60).forEach((m) => {
    const g = play(H, m, perfectBot);
    if (g.result === 'win' && g.misses === 0 && !g.pieces.some((p) => m[p.i].spare)) clean++;
    const gi = play(H, m, idleBot);
    if (gi.bounces.some((x) => x.i === 0)) idleFirst++;
    if (gi.result === 'over' && gi.misses === 3) idleOver++;
    const g1 = play(H, m, missBot([3]));
    if (g1.result === 'win' && g1.misses === 1) oneDrop++;
    const g2 = play(H, m, missBot([6, 7]));
    if (g2.result === 'win' && g2.pieces.some((p) => m[p.i].spare)) spare++;
  });
  ok(clean === 60, `perfect play wins clean with no spare (${clean}/60)`);
  ok(idleFirst === 60 && idleOver === 60, `never moving: the first piece still bounces where the leader began, then three on the carpet (${idleFirst}, ${idleOver}/60)`);
  ok(oneDrop === 60, `one drop is made up and still wins (${oneDrop}/60)`);
  ok(spare > 0, `two drops late on bring a spare out (${spare}/60)`);
  const g = play(H, menus[0], idleBot);
  ok(g.drops.every((d) => d.spot === menus[0][d.i].route[g.bounces.filter((x) => x.i === d.i).length]), 'a drop says which spot it fell at');
}

// ---- people who flick ----
const rates = {};
{
  for (const react of [0.25, 0.35, 0.45, 0.55, 0.7]) {
    let w = 0;
    menus.forEach((m, k) => { if (play(H, m, flickBot({ react, step: 0.22, seed: k + 1 })).result === 'win') w++; });
    rates[react] = w / SEEDS;
  }
  console.log('flick players, wins over', SEEDS, 'games:', JSON.stringify(rates));
  ok(rates[0.25] >= 0.8, `reacting in 0.25 s with a separate flick every 0.22 s usually wins (${rates[0.25]})`);
  ok(rates[0.45] >= 0.25 && rates[0.45] <= 0.9, `0.45 s: wins more than it loses (${rates[0.45]})`);
  ok(rates[0.7] <= 0.35, `0.7 s: usually loses (${rates[0.7]})`);
}

// ---- timing at a landing ----
{
  const m = menus[0], second = m[0].lands[1];   // the teaching trip's second landing (spot 1)
  const g = createGame(H, m);
  advance(g, second.beat - 0.5); setSpot(g, second.spot, second.beat - 0.5); advance(g, second.beat);
  ok(g.bounces.filter((x) => x.i === 0).length === 2 && g.bounces[1].late === 0, 'already there: it bounces on the beat');
  const g2 = createGame(H, m);
  advance(g2, second.beat + H.grace * 0.8);
  ok(g2.misses === 0, 'inside the grace it is still waiting');
  const ev = setSpot(g2, second.spot, second.beat + H.grace * 0.8);
  ok(ev.some((e) => e.kind === 'bounce'), 'a move is instant: getting there inside the grace saves it');
  const g3 = createGame(H, m);
  advance(g3, second.beat + H.grace + 0.01);
  ok(g3.misses === 1 && g3.drops[0].spot === second.spot, 'past the grace it is on the carpet');
  const g5 = createGame(H, m);
  ok(setSpot(g5, H.startSpot).length === 0, 'moving to the spot you are on does nothing');
  advance(g5, 0.5);
  ok(inAir(g5, 0.5).length === 0 && inPan(H, m, 0.5) === 0, 'half a beat in, the first piece is still in the pan');
  ok(mouthOf(4) === 1, 'the three take turns');
}

// ---- the data the scene draws ----
{
  const G = ART.GBC;
  const grid = (r) => Array.isArray(r) && r.length && r.every((row) => typeof row === 'string' && row.length === r[0].length);
  const inPal = (r) => r.every((row) => [...row].every((ch) => ch in G.pal));
  for (const k of ['room', 'table', 'latke', 'sufganiyah', 'latkeBite', 'sufganiyahBite', 'plate', 'ringLit']) ok(grid(G[k]) && inPal(G[k]), 'ART.GBC.' + k + ' is a grid in its own palette');
  ok(G.room.length === H.screen.h && G.room[0].length === H.screen.w, 'the room is the whole 160 x 144 screen');
  ok(G.latke[0].length === 8 && G.sufganiyah[0].length === 8, 'the food is 8 pixels across');
  ok(G.room[140][H.hops[2] - 6] === 'M' && G.room[139][H.hops[2]] === 'M', 'a ring on the carpet under each spot');
  ok(G.ringLit.length === 3 && G.ringLit[1][0] === 'w', 'and a lit ring');
  for (const k of ['flame', 'burner', 'steam', 'shadows']) ok(G[k].every((r) => grid(r) && inPal(r)), 'ART.GBC.' + k + ' frames are grids');
  for (const k of ['rest', 'flip']) ok(grid(G.pan[k]) && inPal(G.pan[k]), 'ART.GBC.pan.' + k);
  for (const k of ['latke', 'sufganiyah']) ok(grid(G.splat[k]) && inPal(G.splat[k]), 'ART.GBC.splat.' + k);
  ok(G.flames.length === 9, 'nine flames');
  ok(G.shadows.every((s, i) => i === 0 || s[0].length < G.shadows[i - 1][0].length), 'the shadows get smaller');
  ok(H.screen.x * 2 + H.screen.w === 192 && H.screen.y * 2 + H.screen.h === 160, 'the screen is centred in the view');
  ok(!('LCD' in ART), 'the LCD art is gone');
  ok(ART.ICONS.sufganiyah && ART.ICONS.sufganiyah.length === 16, 'the sticker icon is 16x16');
  ok(COPY.loot.sufganiyah === 'SUFGANIYAH', 'the loot name');
  ok(ART.ICONS.goldsufganiyah && ART.ICONS.goldsufganiyah.length === 16 && COPY.loot.goldsufganiyah === 'GOLDEN SUFGANIYAH', 'the golden one: a sticker icon and its name');
  const c = COPY.hanukkah;
  ok(c.name === 'HUNGRY HUNGRY HANUKKAH' && c.how === "The holiday party needs latkes and donuts! Don't let them drop." && c.count.join(',') === '3,2,1,EAT', 'the approved words');
  ok(c.win === "All eight lit. Nobody's hungry." && c.lose === "Three on the carpet. The carpet's full.", 'the approved ending lines');
  ok(Object.keys(c).sort().join(',') === 'count,how,lose,name,win', 'no other words');
  for (const b of ['tick', 'count', 'eat', 'bounce', 'splat', 'candle', 'over']) ok(H.beeps[b] && H.beeps[b].notes.length, 'beep ' + b);
  ok(H.beeps.candleSteps.length === 8, 'a step for every candle');
  ok(H.markers.h > 0 && H.flick.first > 0 && H.flick.next === undefined, 'the markers and the flick');
  ok(H.dashSecs > 0 && H.dashSecs < 0.1, 'the dash is well under a tenth of a second');
  {
    const KINDS = ['kick', 'snare', 'hat', 'clap', 'tom', 'bell', 'boom', 'crack', 'crash', 'bigtom'];
    const fine = (v) => (v.notes ? v.notes.reduce((a, [, l]) => a + l, 0) === 256 && v.notes.every(([m, l]) => (m === null || (m >= 28 && m <= 96)) && l >= 1) && typeof v.wave === 'string'
      : v.drums ? Object.entries(v.drums).every(([k, st]) => KINDS.includes(k) && st.every((x) => x >= 0 && x < 16))
        : ['lead', 'bass', 'arp'].includes(v.track)) && v.vol > 0 && v.vol <= 0.5 && (!v.bars || (v.bars[0] > 0 && v.bars[1] < v.bars[0]));
    ok(Array.isArray(H.tune) && H.tune.length >= 4 && H.tune.every(fine), 'the tune: every voice is a full 256-step line, a drum pattern or one of the song\'s tracks');
    const at = (lit) => H.tune.filter((v) => (v.lit || 0) <= lit && (v.until === undefined || lit < v.until));
    ok(at(0).some((v) => v.notes) && at(0).some((v) => v.drums && v.drums.boom && v.drums.crack), 'it rocks from the first beat: a lead and a kick before any candle');
    ok(at(8).length > at(0).length, 'and the band grows as the candles light');
    const sig = (lit) => at(lit).map((v) => H.tune.indexOf(v)).join(',') + '/' + H.lift[lit];
    ok([1, 2, 3, 4, 5, 6, 7].every((n) => sig(n) !== sig(n - 1)), 'every candle from the first to the seventh changes the music');
    ok(H.lift.length === 9 && H.lift.every((x, i) => i === 0 || x >= H.lift[i - 1]) && H.lift[8] === 2, 'the key only ever goes up: two semitones by the end');
    const F = H.fanfare, steps = (tr) => tr.notes.reduce((a, [, l]) => a + l, 0);
    ok(F && F.tracks.length >= 4 && F.tracks.every((tr) => steps(tr) === steps(F.tracks[0])) && F.gold.every((tr) => steps(tr) === steps(F.tracks[0])), 'the win fanfare: four voices and the golden glitter, all the same length');
    ok(Math.abs(steps(F.tracks[0]) / 4 - H.winBeats) < 0.01 && F.bpm === 112, 'the flames blink for exactly as long as the fanfare plays');
    ok(F.drums.length >= 30 && F.drums.every(([st, k]) => st >= 0 && st < steps(F.tracks[0]) && KINDS.includes(k)), 'and it has drums all the way through');
    ok(H.beeps.win === undefined, 'the little win beep is gone');
    const FREYGISH = [2, 3, 6, 7, 9, 10, 0];
    ok(H.tune.filter((v) => v.notes).every((v) => v.notes.every(([m]) => m === null || FREYGISH.includes(m % 12))), 'no voice ever leaves D freygish');
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
