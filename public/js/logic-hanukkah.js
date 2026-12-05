// HUNGRY HUNGRY HANUKKAH: the rules, pure (node-testable). The numbers are in public/data/hanukkah.js (HHH).
// Time is counted in beats from EAT (beat 0). The scene turns the song's clock into beats and calls
// `advance(g, b)` every frame and `setSpot(g, s)` when a finger or a key picks a spot; both return what happened.
//
// The plate is always at exactly one of the five hops (spots 0..4, left to right); a move is instant.
// A piece of food sits in the pan for `panBeats`, goes up on its menu beat, must come down on the plate at the
// five hops one after another, and then flies into a teammate's mouth. Hop j is reached `step` * (j + 1) beats
// after it went up, the mouth `step` * 6 beats after. On the beat it reaches a hop it is `due`: if the plate is
// at that spot it bounces; if the plate gets there within `grace` beats it still bounces; if not it hits the
// carpet. Eight eaten: won. Three on the carpet: over.

export const HOPS = 5;
export const stepOf = (H, food) => H.step[food];
// The mouth a menu entry goes to: the three take turns, nearest first.
export const mouthOf = (i) => i % 3;
// The beat a menu entry needs the plate at hop j, and the beat it is eaten.
export const hopBeat = (H, m, j) => m.at + stepOf(H, m.food) * (j + 1);
export const eatBeat = (H, m) => m.at + stepOf(H, m.food) * (HOPS + 1);
// Every bounce a menu entry needs: [{ beat, hop }] (hop is also the spot).
export const needs = (H, m) => Array.from({ length: HOPS }, (_, j) => ({ beat: hopBeat(H, m, j), hop: j }));
// Where a flight segment starts and ends: { x, y }, x the centre and y the bottom of the food.
const from = (H, seg) => (seg === 0 ? { x: H.launch.x, y: H.launch.y } : { x: H.hops[seg - 1], y: H.hopY });
const to = (H, seg, i) => (seg === HOPS ? H.mouths[mouthOf(i)] : { x: H.hops[seg], y: H.hopY });

// Where menu entry i is at beat b if every bounce is made: { x, y, seg, u, up } or null before it goes up and
// after it is eaten. seg 0 is pan to first hop, 1..4 hop to hop, 5 the last hop to the mouth; u is how far along
// (0..1); up is how high it is over the straight line (the arc). x is the centre, y the bottom, both fractional.
export function flightAt(H, m, i, b) {
  const st = stepOf(H, m.food), rel = b - m.at;
  if (rel < 0 || rel >= st * (HOPS + 1)) return null;
  const seg = Math.min(HOPS, Math.floor(rel / st)), u = rel / st - seg;
  const A = from(H, seg), Bp = to(H, seg, i);
  const up = 4 * H.arc[m.food] * u * (1 - u);
  return { x: A.x + (Bp.x - A.x) * u, y: A.y + (Bp.y - A.y) * u - up, seg, u, up };
}
// The menu entry frying in the pan at beat b (the earliest due to go up within panBeats), or -1.
export const inPan = (H, b) => H.menu.findIndex((m) => b >= m.at - H.panBeats && b < m.at);

export function createGame(H) {
  return {
    H,
    spot: H.startSpot,      // where the plate is: 0..4
    beat: -1,               // the last whole beat processed
    pieces: [],             // { i, food, at, hop (the next hop it needs, 0..5; 5 = on its way to the mouth), due, gone, dropped }
    next: 0,                // the next menu entry to look at
    lit: 0,
    misses: 0,
    eaten: [],              // { i, food, mouth, beat, candle }
    drops: [],              // { i, food, hop, beat, n } n: how many had already fallen at that hop
    bounces: [],            // { i, hop, beat, late }
    result: null,           // 'win' | 'over'
    resultBeat: null,
  };
}

const live = (g) => g.pieces.filter((p) => !p.gone);

// Pieces waiting on the plate: bounce if it's there; drop if `late` and it isn't.
function settle(g, b, late, ev) {
  const H = g.H;
  for (const p of live(g)) {
    if (p.due === null) continue;
    if (g.spot === p.hop) {
      const lateBy = Math.max(0, b - p.due);
      g.bounces.push({ i: p.i, hop: p.hop, beat: p.due, late: lateBy });
      ev.push({ kind: 'bounce', i: p.i, hop: p.hop, food: p.food, late: lateBy });
      p.due = null; p.hop++;
    } else if (late(p)) {
      const n = g.drops.filter((d) => d.hop === p.hop).length;
      p.dropped = { beat: p.due, hop: p.hop };
      p.due = null; p.gone = true;
      g.misses++;
      g.drops.push({ i: p.i, food: p.food, hop: p.hop, beat: p.dropped.beat, n });
      ev.push({ kind: 'drop', i: p.i, hop: p.hop, food: p.food, misses: g.misses, n });
      if (g.misses >= H.drops && !g.result) { g.result = 'over'; g.resultBeat = b; ev.push({ kind: 'over' }); }
    }
  }
}

// One whole beat: food reaches hops and mouths, and new food goes up.
function beatOnce(g, b, ev) {
  const H = g.H;
  // 1. anything still due from before and not saved by now is down (grace is under a beat)
  settle(g, b, () => true, ev);
  if (g.result) return;
  // 2. what's in the air arrives
  for (const p of live(g)) {
    const st = stepOf(H, p.food), rel = b - p.at;
    if (rel <= 0 || rel % st !== 0) continue;
    if (p.hop >= HOPS) {
      p.gone = true;
      g.lit++;
      const e = { i: p.i, food: p.food, mouth: mouthOf(p.i), beat: b, candle: g.lit };
      g.eaten.push(e);
      ev.push({ kind: 'eat', ...e });
      if (g.lit >= H.need && !g.result) { g.result = 'win'; g.resultBeat = b; ev.push({ kind: 'win' }); }
    } else p.due = b;
  }
  if (g.result) return;
  // 3. new food goes up. A spare only comes out if the candles still need it (a clean game never sees one).
  while (g.next < H.menu.length && H.menu[g.next].at <= b) {
    const m = H.menu[g.next], i = g.next++;
    if (m.at < b) continue;
    if (m.spare && g.lit + live(g).length >= H.need) { ev.push({ kind: 'skip', i }); continue; }
    g.pieces.push({ i, food: m.food, at: m.at, hop: 0, due: null, gone: false, dropped: null });
    ev.push({ kind: 'launch', i, food: m.food });
  }
  // 4. a piece that came down this beat with the plate already under it bounces now
  settle(g, b, () => false, ev);
}

// Bring the game up to beat b (a fraction: 3.4 is just after beat 3). Returns the events.
export function advance(g, b) {
  const ev = [];
  if (g.result) return ev;
  while (g.beat + 1 <= Math.floor(b + 1e-9) && !g.result) { g.beat++; beatOnce(g, g.beat, ev); }
  if (!g.result) settle(g, b, (p) => b - p.due >= g.H.grace, ev);
  return ev;
}

// The plate goes to spot s (clamped to 0..4), at once. A piece waiting on that spot bounces now.
export function setSpot(g, s, b = g.beat) {
  const ev = [];
  if (g.result) return ev;
  s = Math.max(0, Math.min(HOPS - 1, s));
  if (s === g.spot) return ev;
  ev.push({ kind: 'move', from: g.spot, spot: s });
  g.spot = s;
  settle(g, b, () => false, ev);
  return ev;
}

// Which spot a finger at x picks, x in game-screen pixels (0 at the screen's left edge, `screen.w` at its right):
// five equal columns, the outer two running on to the page edges.
export const spotForX = (H, x) => Math.max(0, Math.min(HOPS - 1, Math.floor((x / H.screen.w) * HOPS)));

// What's in the air at beat b, to draw: { i, food, x, y, hop, due, wait }. hop: the hop it is coming down to
// (5: on its way to a mouth).
export function inAir(g, b) {
  const H = g.H, out = [];
  for (const p of live(g)) {
    if (p.due !== null) { out.push({ i: p.i, food: p.food, x: H.hops[p.hop], y: H.hopY, hop: p.hop, due: true, wait: b - p.due }); continue; }
    const f = flightAt(H, H.menu[p.i], p.i, b);
    if (f) out.push({ i: p.i, food: p.food, x: f.x, y: f.y, hop: f.seg, up: f.up, due: false, mouth: mouthOf(p.i) });
  }
  return out;
}

// ---- the menu, checked (tests and tuning) ----
// Every bounce the menu asks for, in order: [{ beat, hop, i }]. Spares are left out unless `withSpares`.
export function schedule(H, withSpares = false) {
  const out = [];
  H.menu.forEach((m, i) => { if (withSpares || !m.spare) needs(H, m).forEach((n) => out.push({ ...n, i })); });
  return out.sort((a, b) => a.beat - b.beat || a.i - b.i);
}

// ---- bots, for tests and tuning ----
// play(H, bot): runs a whole game in small steps. bot(g, b) returns a spot (or null to stay).
export function play(H, bot, { maxBeats = 240, dt = 1 / 32 } = {}) {
  const g = createGame(H);
  for (let b = 0; b <= maxBeats && !g.result; b += dt) {
    advance(g, b);
    const s = bot(g, b);
    if (s !== null && s !== undefined) setSpot(g, s, b);
  }
  return g;
}
// The next bounce still wanted from now on: { beat, hop, i } or null.
export function nextNeed(g, b, skip = []) {
  let best = null;
  for (const p of live(g)) {
    if (skip.includes(p.i) || p.hop >= HOPS) continue;
    const beat = p.due !== null ? p.due : hopBeat(g.H, g.H.menu[p.i], p.hop);
    if (!best || beat < best.beat) best = { beat, hop: p.hop, i: p.i };
  }
  return best;
}
// Always right: the plate goes where it's needed next as soon as the last one is done.
export const perfectBot = (g) => { const n = nextNeed(g); return n ? n.hop : null; };
// Perfect, except that it lets the pieces in `skip` (menu indices) fall.
export const missBot = (skip) => (g) => { const n = nextNeed(g); if (!n) return null; return skip.includes(n.i) ? (n.hop + 2) % HOPS : n.hop; };
// Never moves.
export const idleBot = () => null;
// A person: sees where the plate is needed next only some time after it changes (`react` seconds give or take
// `jitter` of it, each time). Seeded, so a run can be repeated.
export function humanBot({ react = 0.25, jitter = 0.4, seed = 1, bd = 60 / 112 } = {}) {
  let s = seed >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let seen = null, since = 0, goal = null, wait = react;
  return (g, b) => {
    const n = nextNeed(g);
    const key = n ? n.i + ':' + n.hop : null;
    if (key !== seen) { seen = key; since = b; wait = react * (1 + (rnd() * 2 - 1) * jitter); goal = n ? n.hop : null; }
    if (goal === null || (b - since) * bd < wait) return null;
    return goal;
  };
}
