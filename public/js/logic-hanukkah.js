// HUNGRY HUNGRY HANUKKAH: the rules, pure (node-testable). The numbers are in public/data/hanukkah.js (HHH).
// Time is counted in beats from EAT (beat 0). The scene turns the song's clock into beats and calls
// `advance(g, b)` every frame and `setSpot(g, s)` on every tap; both return what happened, in order.
//
// A piece of food is in place k (0..7 of HHH.path) for `step` beats, then moves to k + 1. On the beat it
// arrives at a bounce place it is `due`: the plate must be at that place's spot. If the plate is already there,
// or gets there within `grace` beats, it bounces. If not, it hits the carpet. At place 7 it is eaten and a
// candle lights. Eight candles: won. Three on the carpet: over.

export function createGame(H) {
  return {
    H,
    spot: H.startSpot,
    beat: -1,               // the last whole beat processed
    pieces: [],             // { i, food, at, k, due, gone }
    next: 0,                // the next menu entry to look at
    lit: 0,
    misses: 0,
    eaten: [],              // { i, food, mouth, beat } in the order eaten
    drops: [],              // { i, food, spot, beat }
    bounces: [],            // { i, spot, beat }
    result: null,           // 'win' | 'over'
    resultBeat: null,
  };
}

export const stepOf = (H, food) => H.step[food];
// The mouth a menu entry goes to: top, middle, bottom, and round again.
export const mouthOf = (i) => i % 3;
// Where a piece is at beat b (whole beats): its place k, or null before it appears / after it is eaten.
export const placeAt = (H, entry, b) => {
  const st = stepOf(H, entry.food);
  if (b < entry.at) return null;
  const k = Math.floor((b - entry.at) / st);
  return k <= 7 ? k : null;
};
// The beats a menu entry needs the plate, and where: [{ beat, spot }].
export function needs(H, entry) {
  const st = stepOf(H, entry.food), out = [];
  H.path.forEach((p, k) => { if (p.kind === 'bounce') out.push({ beat: entry.at + k * st, spot: p.spot }); });
  return out;
}
export const eatBeat = (H, entry) => entry.at + 7 * stepOf(H, entry.food);

const live = (g) => g.pieces.filter((p) => !p.gone);

// Resolve pieces waiting on the plate: bounce if it's there; drop if `late` and it isn't.
function settle(g, b, late, ev) {
  for (const p of live(g)) {
    if (p.due === null || p.due === undefined) continue;
    const need = g.H.path[p.k].spot;
    if (g.spot === need) {
      p.due = null;
      g.bounces.push({ i: p.i, spot: need, beat: p.dueBeat });
      ev.push({ kind: 'bounce', i: p.i, spot: need, food: p.food });
    } else if (late(p)) {
      p.due = null; p.gone = true;
      g.misses++;
      g.drops.push({ i: p.i, food: p.food, spot: need, beat: p.dueBeat });
      ev.push({ kind: 'drop', i: p.i, spot: need, food: p.food, misses: g.misses });
      if (g.misses >= g.H.drops && !g.result) { g.result = 'over'; g.resultBeat = b; ev.push({ kind: 'over' }); }
    }
  }
}

// One whole beat: food appears, moves, arrives at bounces and mouths.
function beatOnce(g, b, ev) {
  const H = g.H;
  let moved = false;
  // 1. anything still due from the last beat and not saved by now is down (grace is under a beat)
  settle(g, b, () => true, ev);
  if (g.result) return;
  // 2. move what's in the air
  for (const p of live(g)) {
    const st = stepOf(H, p.food);
    if ((b - p.at) % st !== 0 || b === p.at) continue;
    p.k++;
    moved = true;
    const place = H.path[p.k];
    if (place.kind === 'bounce') { p.due = b; p.dueBeat = b; }
    else if (place.kind === 'mouth') {
      p.gone = true;
      g.lit++;
      const e = { i: p.i, food: p.food, mouth: mouthOf(p.i), beat: b, candle: g.lit };
      g.eaten.push(e);
      ev.push({ kind: 'eat', ...e });
      if (g.lit >= H.need && !g.result) { g.result = 'win'; g.resultBeat = b; ev.push({ kind: 'win' }); }
    }
  }
  if (g.result) return;
  // 3. new food on the shelf. An entry only comes out if the candles still need it (the last two are spares).
  while (g.next < H.menu.length && H.menu[g.next].at <= b) {
    const m = H.menu[g.next], i = g.next++;
    if (m.at < b) continue;   // a beat that was skipped over (shouldn't happen: beats are processed one by one)
    if (g.lit + live(g).length >= H.need) { ev.push({ kind: 'skip', i }); continue; }
    g.pieces.push({ i, food: m.food, at: m.at, k: 0, due: null, gone: false });
    moved = true;
    ev.push({ kind: 'appear', i, food: m.food });
  }
  // 4. a piece that arrived at a bounce this beat with the plate already there bounces now
  settle(g, b, () => false, ev);
  if (moved) ev.push({ kind: 'tick', beat: b });
}

// Bring the game up to beat b (a fraction: 3.4 is just after beat 3). Returns the events.
export function advance(g, b) {
  const ev = [];
  if (g.result) return ev;
  while (g.beat + 1 <= Math.floor(b + 1e-9) && !g.result) { g.beat++; beatOnce(g, g.beat, ev); }
  if (!g.result) settle(g, b, (p) => b - p.dueBeat >= g.H.grace, ev);
  return ev;
}

// The plate goes to spot s (0..2). A piece waiting on that spot bounces at once.
export function setSpot(g, s) {
  const ev = [];
  if (g.result) return ev;
  s = Math.max(0, Math.min(g.H.spots.length - 1, s));
  if (s === g.spot) return ev;
  g.spot = s;
  ev.push({ kind: 'move', spot: s });
  settle(g, g.beat, () => false, ev);
  return ev;
}

// Which spot a tap at view x picks (the screen is three columns).
export function spotForX(H, x) {
  const i = H.spots.findIndex((sp) => x >= sp.tap[0] && x < sp.tap[1]);
  if (i >= 0) return i;
  return x < H.spots[0].tap[0] ? 0 : H.spots.length - 1;
}

// What's on the screen at beat b: the pieces in the air with their places.
export const inAir = (g) => live(g).map((p) => ({ i: p.i, food: p.food, k: p.k, due: p.due !== null && p.due !== undefined }));

// ---- bots, for tests and tuning ----
// play(H, bot): runs a whole game. bot(g, b) is asked every quarter beat and returns a spot (or null to stay).
export function play(H, bot, { maxBeats = 200 } = {}) {
  const g = createGame(H);
  for (let q = 0; q <= maxBeats * 4 && !g.result; q++) {
    const b = q / 4;
    advance(g, b);
    const s = bot(g, b);
    if (s !== null && s !== undefined) setSpot(g, s);
  }
  return g;
}
// The spot the plate is needed at next, from now on (or null).
export function nextNeed(g, b) {
  let best = null;
  g.H.menu.forEach((m, i) => {
    for (const n of needs(g.H, m)) if (n.beat >= Math.floor(b) && (!best || n.beat < best.beat)) {
      const p = g.pieces.find((q) => q.i === i);
      if (p && p.gone) continue;
      if (!p && m.at > b + 0.01 && g.lit + live(g).length >= g.H.need) continue;
      best = { ...n, i };
    }
  });
  return best;
}
// Always right: the plate goes where it's needed next, a quarter beat before.
export const perfectBot = (g, b) => { const n = nextNeed(g, b); return n ? n.spot : null; };
// Perfect, except that it lets the pieces in `skip` (menu indices) fall.
export const missBot = (skip) => (g, b) => { const n = nextNeed(g, b); if (!n) return null; return skip.includes(n.i) ? (n.spot + 1) % 3 : n.spot; };
// Never moves.
export const idleBot = () => null;
