// HUNGRY HUNGRY HANUKKAH: the rules, pure (node-testable). The numbers are in public/data/hanukkah.js (HHH).
// Time is counted in beats from EAT (beat 0). The scene turns the song's clock into beats and calls
// `advance(g, b)` every frame and `setSpot(g, s)` when a flick or a key moves the plate; both return what happened.
//
// The plate is always at exactly one of the five spots (0..4, left to right, under the five rings); a move is
// instant. Each game has its own menu, made by `makeMenu(H, seed)`: every piece has a ROUTE, the spots it must
// come down on in order between the pan and a mouth (a latke skips, a sufganiyah wanders). A piece fries in the pan
// for `panBeats`, goes up on its beat, and flies leg by leg (H.legs says how many beats each leg takes). On the beat
// it lands on a spot it is `due`: if the plate is there it bounces on; if the plate gets there within `grace` beats
// it still bounces; if not it hits the carpet. After its last spot it flies into a teammate's mouth.
// Eight eaten: won. Three on the carpet: over.

export const SPOTS = 5;
export const mouthOf = (i) => i % 3;

// ---- a piece's trip ----
// How many beats a leg takes. from: 'pan' or a spot; to: a spot or 'mouth'.
export function legBeats(H, food, from, to) {
  const L = H.legs[food];
  if (from === 'pan') return L.pan[to];
  if (to === 'mouth') return L.mouth[from];
  return L.hop * (L.perSpot ? Math.abs(to - from) : 1);
}
// Every leg of a piece going up at `at`: [{ from, to, t0, t1 }], and its landings [{ beat, spot }] and eat beat.
export function trip(H, food, route, at) {
  const legs = [], lands = [];
  let t = at, from = 'pan';
  for (const s of route) { const d = legBeats(H, food, from, s); legs.push({ from, to: s, t0: t, t1: t + d }); t += d; lands.push({ beat: t, spot: s }); from = s; }
  const d = legBeats(H, food, from, 'mouth');
  legs.push({ from, to: 'mouth', t0: t, t1: t + d });
  return { legs, lands, eat: t + d };
}
const pointOf = (H, p, i) => (p === 'pan' ? H.launch : p === 'mouth' ? H.mouths[mouthOf(i)] : { x: H.hops[p], y: H.hopY });
// How high a leg arcs: a latke's longer skip flies a little higher; a sufganiyah always goes high.
export const arcOf = (H, food, leg) => H.arc[food] * (1 + H.arc.grow[food] * Math.max(0, leg.t1 - leg.t0 - 1));

// Where menu entry i is at beat b if every bounce is made: { x, y, leg, to, u } or null before it goes up and
// after it is eaten. x is the centre, y the bottom of the food; to is the spot it is coming down to ('mouth' on
// the last leg).
export function flightAt(H, m, i, b) {
  if (b < m.at || b >= m.eat) return null;
  const k = m.legs.findIndex((l) => b >= l.t0 && b < l.t1), l = m.legs[k];
  const u = (b - l.t0) / (l.t1 - l.t0);
  const A = pointOf(H, l.from, i), B = pointOf(H, l.to, i);
  const up = 4 * arcOf(H, m.food, l) * u * (1 - u);
  return { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u - up, leg: k, to: l.to, u, t1: l.t1 };
}
// The menu entry frying in the pan at beat b (the earliest due to go up within panBeats), or -1.
export const inPan = (H, menu, b) => menu.findIndex((m) => b >= m.at - H.panBeats && b < m.at);

// ---- the menu: a new one every game, from a seed ----
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
const BD = 60 / 112;
// Where a piece is every eighth of a beat of its flight (kept on the entry, by its mouth).
function track(H, m, i) {
  const key = '_t' + mouthOf(i);
  if (!m[key]) { const out = []; for (let k = 0; m.at + k / 8 < m.eat; k++) out.push(flightAt(H, m, i, m.at + k / 8)); Object.defineProperty(m, key, { value: out, enumerable: false }); }
  return m[key];
}
// Every landing the menu asks for, in order: [{ beat, spot, i }]. Spares are left out unless `withSpares`.
export function schedule(menu, withSpares = true) {
  const out = [];
  menu.forEach((m, i) => { if (withSpares || !m.spare) m.lands.forEach((l) => out.push({ ...l, i })); });
  return out.sort((a, b) => a.beat - b.beat || a.i - b.i);
}
// The most spots a flicking player can move between two landings `gap` beats apart (after a reaction).
export const stepsIn = (H, gap) => Math.max(0, Math.floor((gap * BD - H.fair.react) / (H.fair.beatsPerStep * BD) + 1e-9));
// Is the menu fair? Never two landings on one beat; every move between landings can be flicked in time (from the
// leader's start); no two pieces ever overlap in the air; no two pieces reach one mouth within a beat of each other.
export function fairness(H, menu, only = null, quick = false) {
  const bad = [];
  const sch = schedule(menu);
  let prev = { beat: 0, spot: H.startSpot };
  for (const n of sch) {
    if (n.beat === prev.beat && prev.i !== undefined) bad.push(`two landings on beat ${n.beat}`);
    else if (Math.abs(n.spot - prev.spot) > stepsIn(H, n.beat - prev.beat)) bad.push(`spot ${prev.spot} on ${prev.beat} to ${n.spot} on ${n.beat}`);
    prev = n;
  }
  if (quick && bad.length) return bad;
  // `only`: check just that entry against the rest (quicker, while a menu is being made)
  const who = only === null ? menu.map((_, i) => i) : [only];
  for (const i of who) {
    const m = menu[i];
    const P = track(H, m, i);
    for (let j = 0; j < menu.length; j++) {
      if (j === i || (only === null && j < i)) continue;
      const o = menu[j];
      if (o.eat <= m.at || o.at >= m.eat) continue;
      const Q = track(H, o, j);
      for (let k = 0; k < P.length; k++) {
        const q = Q[k + (m.at - o.at) * 8];
        if (q && Math.abs(P[k].x - q.x) < H.fair.apart && Math.abs(P[k].y - q.y) < H.fair.apart) { bad.push(`${i} and ${j} overlap on beat ${m.at + k / 8}`); break; }
      }
    }
    menu.forEach((o, j) => { if (j !== i && (only !== null || j > i) && mouthOf(i) === mouthOf(j) && Math.abs(m.eat - o.eat) <= H.biteBeats) bad.push(`mouth ${mouthOf(i)} twice at ${m.eat}`); });
  }
  return bad;
}
// The beat a clean game is won: the eighth piece (spares aside) to reach a mouth.
export const cleanWin = (H, menu) => menu.filter((m) => !m.spare).map((m) => m.eat).sort((a, b) => a - b)[H.need - 1];

function tryMenu(H, r) {
  const fail = () => null;   // this try didn't come out fair: makeMenu tries again
  const G = H.gen, menu = [];
  const fits = (m) => fairness(H, [...menu, m], menu.length, true).length === 0;
  const add = (food, route, from, to, spare) => {
    for (let at = from; at <= to; at++) {
      const t = trip(H, food, route, at), m = { at, food, route, ...t, ...(spare ? { spare: true } : {}) };
      if (fits(m)) { menu.push(m); return m; }
    }
    return null;
  };
  // 1. the teaching trip and 2. a gentle skip, each alone
  let m = add(G.first.food, G.first.route, G.first.at, G.first.at);
  if (!m) return fail('first');
  m = add(G.second.food, pick(r, G.second.routes), m.eat + G.alone, m.eat + G.alone + 2);
  if (!m) return fail('second');
  // 3. the rest: each goes up a few beats after the one before, sooner as the game goes on. Every food, route and
  // beat in the window that keeps the menu fair is a candidate; late on, the ones that put the most in the air win.
  for (let k = 2; k < G.pieces; k++) {
    const [lo, hi] = G.gaps[Math.min(k, G.gaps.length - 1)];
    const prev = menu[menu.length - 1];
    const from = k === 2 ? Math.max(prev.at + lo, menu[1].eat) : prev.at + lo;   // the second travels alone too
    const cands = [];
    // never a long wait: the next piece is in the pan no later than `wait` beats after the air has emptied
    const last = Math.max(...menu.map((q) => q.eat)) + (k === 2 ? Math.max(G.wait, 0) : G.wait);   // (the first two travel alone)
    const start = Math.min(from, last);
    for (let at = start; at <= Math.min(start + (hi - lo) + G.slack, last); at++) for (const food of ['latke', 'sufganiyah']) for (const route of H.routes[food]) {
      const m = { at, food, route, ...trip(H, food, route, at) };
      if (!fits(m)) continue;
      const crowd = menu.reduce((t, q) => t + Math.max(0, Math.min(q.eat, m.eat) - Math.max(q.at, m.at)), 0);   // beats shared in the air
      cands.push({ m, crowd, w: food === 'latke' ? G.latke : 1 - G.latke });
    }
    if (!cands.length) return fail('piece' + k);
    let pool = cands;
    if (k >= G.busyFrom && r() < G.crowd) { const top = Math.max(...cands.map((c) => c.crowd)); pool = cands.filter((c) => c.crowd >= top - 2); }
    // pick, a latke `latke` of the time
    let total = pool.reduce((t, c) => t + c.w, 0), x = r() * total, got = pool[pool.length - 1];
    for (const c of pool) { x -= c.w; if (x <= 0) { got = c; break; } }
    menu.push(got.m);
  }
  // 4. spares, only for a game with drops in it
  for (let k = 0; k < G.spares; k++) {
    const prev = menu[menu.length - 1], food = r() < 0.5 ? 'latke' : 'sufganiyah';
    const lastEat = Math.max(...menu.map((q) => q.eat));   // no long wait before a spare either
    if (!add(food, pick(r, H.routes[food]), Math.max(prev.at + 1, lastEat - 2), lastEat + Math.max(G.wait, 0) + 2, true)) return fail('spare');
  }
  const win = cleanWin(H, menu);
  if (win < G.win[0] || win > G.win[1]) return fail(win < G.win[0] ? 'early' : 'late');
  // busy late on: at least `busy` in the air at once before the win
  let most = 0;
  for (let b = 0; b < win; b += 1 / 4) most = Math.max(most, menu.filter((q) => !q.spare && b >= q.at && b < q.eat).length);
  if (most < G.busy) return fail('calm');
  return menu;
}
// A fair menu for this seed (the same seed always gives the same menu).
export function makeMenu(H, seed) {
  const r = rng(seed);
  for (let attempt = 0; attempt < 400; attempt++) { const m = tryMenu(H, r); if (m) return m; }
  return null;
}

// ---- playing it ----
export function createGame(H, menu) {
  return {
    H, menu,
    spot: H.startSpot,      // where the plate is: 0..4
    beat: -1,               // the last whole beat processed
    pieces: [],             // { i, food, at, k (the next landing, 0..route.length; = length: on its way to a mouth), due, gone, dropped }
    next: 0,
    lit: 0,
    misses: 0,
    eaten: [],              // { i, food, mouth, beat, candle }
    drops: [],              // { i, food, spot, beat, n } n: how many had already fallen at that spot
    bounces: [],            // { i, spot, beat, late }
    result: null,           // 'win' | 'over'
    resultBeat: null,
  };
}
const live = (g) => g.pieces.filter((p) => !p.gone);

function settle(g, b, late, ev) {
  for (const p of live(g)) {
    if (p.due === null) continue;
    const spot = g.menu[p.i].route[p.k];
    if (g.spot === spot) {
      const lateBy = Math.max(0, b - p.due);
      g.bounces.push({ i: p.i, spot, beat: p.due, late: lateBy });
      ev.push({ kind: 'bounce', i: p.i, spot, food: p.food, late: lateBy });
      p.due = null; p.k++;
    } else if (late(p)) {
      const n = g.drops.filter((d) => d.spot === spot).length;
      p.dropped = { beat: p.due, spot };
      p.due = null; p.gone = true;
      g.misses++;
      g.drops.push({ i: p.i, food: p.food, spot, beat: p.dropped.beat, n });
      ev.push({ kind: 'drop', i: p.i, spot, food: p.food, misses: g.misses, n });
      if (g.misses >= g.H.drops && !g.result) { g.result = 'over'; g.resultBeat = b; ev.push({ kind: 'over' }); }
    }
  }
}
function beatOnce(g, b, ev) {
  const H = g.H;
  settle(g, b, () => true, ev);
  if (g.result) return;
  for (const p of live(g)) {
    const m = g.menu[p.i];
    if (p.k < m.route.length) { if (m.lands[p.k].beat === b) p.due = b; }
    else if (m.eat === b) {
      p.gone = true;
      g.lit++;
      const e = { i: p.i, food: p.food, mouth: mouthOf(p.i), beat: b, candle: g.lit };
      g.eaten.push(e);
      ev.push({ kind: 'eat', ...e });
      if (g.lit >= H.need && !g.result) { g.result = 'win'; g.resultBeat = b; ev.push({ kind: 'win' }); }
    }
  }
  if (g.result) return;
  while (g.next < g.menu.length && g.menu[g.next].at <= b) {
    const m = g.menu[g.next], i = g.next++;
    if (m.at < b) continue;
    if (m.spare && g.lit + live(g).length >= H.need) { ev.push({ kind: 'skip', i }); continue; }
    g.pieces.push({ i, food: m.food, at: m.at, k: 0, due: null, gone: false, dropped: null });
    ev.push({ kind: 'launch', i, food: m.food });
  }
  settle(g, b, () => false, ev);
}
// Bring the game up to beat b (a fraction). Returns the events.
export function advance(g, b) {
  const ev = [];
  if (g.result) return ev;
  while (g.beat + 1 <= Math.floor(b + 1e-9) && !g.result) { g.beat++; beatOnce(g, g.beat, ev); }
  if (!g.result) settle(g, b, (p) => b - p.due >= g.H.grace, ev);
  return ev;
}
// The plate goes to spot s (clamped), at once. A piece waiting on that spot bounces now.
export function setSpot(g, s, b = g.beat) {
  const ev = [];
  if (g.result) return ev;
  s = Math.max(0, Math.min(SPOTS - 1, s));
  if (s === g.spot) return ev;
  ev.push({ kind: 'move', from: g.spot, spot: s });
  g.spot = s;
  settle(g, b, () => false, ev);
  return ev;
}
// What's in the air at beat b, to draw: { i, food, x, y, to, land, due, wait } (to: the spot it is coming down to,
// or 'mouth'; land: the beat it lands).
export function inAir(g, b) {
  const H = g.H, out = [];
  for (const p of live(g)) {
    const m = g.menu[p.i];
    if (p.due !== null) { const s = m.route[p.k]; out.push({ i: p.i, food: p.food, x: H.hops[s], y: H.hopY, to: s, land: p.due, due: true, wait: b - p.due }); continue; }
    const f = flightAt(H, m, p.i, b);
    if (f) out.push({ i: p.i, food: p.food, x: f.x, y: f.y, to: f.to, land: f.t1, due: false });
  }
  return out;
}

// ---- the flick ----
// One finger's swipe, sideways only: ONE step, once it has travelled `first` CSS px, and then that swipe is spent.
// Going further, or turning back, does nothing until the finger lifts: one flick, one plate (Jason, 7 Dec).
// flick(F, x, T) takes the finger's new x and returns the step it makes, if any: [+1] right, [-1] left, or [].
export const flickStart = (x) => ({ anchor: x, done: false });
export function flick(F, x, T) {
  if (F.done) return [];
  const d = x - F.anchor;
  if (Math.abs(d) < T.first) return [];
  F.done = true;
  return [Math.sign(d)];
}

// ---- bots, for tests and tuning ----
export function play(H, menu, bot, { maxBeats = 260, dt = 1 / 32 } = {}) {
  const g = createGame(H, menu);
  for (let b = 0; b <= maxBeats && !g.result; b += dt) {
    advance(g, b);
    const s = bot(g, b);
    if (s !== null && s !== undefined) setSpot(g, s, b);
  }
  return g;
}
// The next landing still wanted: { beat, spot, i } or null.
export function nextNeed(g, skip = []) {
  let best = null;
  for (const p of live(g)) {
    const m = g.menu[p.i];
    if (skip.includes(p.i) || p.k >= m.route.length) continue;
    const beat = p.due !== null ? p.due : m.lands[p.k].beat;
    if (!best || beat < best.beat) best = { beat, spot: m.route[p.k], i: p.i };
  }
  return best;
}
export const perfectBot = (g) => { const n = nextNeed(g); return n ? n.spot : null; };
export const missBot = (skip) => (g) => { const n = nextNeed(g); if (!n) return null; return skip.includes(n.i) ? (n.spot + 2) % SPOTS : n.spot; };
export const idleBot = () => null;
// A flicking person: sees where the plate is needed next `react` seconds (give or take `jitter` of it) after it
// changes, then flicks one spot at a time, `step` seconds a flick. Seeded.
export function flickBot({ react = 0.25, jitter = 0.4, step = 0.14, seed = 1, bd = BD } = {}) {
  const r = rng(seed * 2654435761);
  let seen = null, since = 0, wait = react, last = -9;
  return (g, b) => {
    const n = nextNeed(g);
    const key = n ? n.i + ':' + n.spot + ':' + n.beat : null;
    if (key !== seen) { seen = key; since = b; wait = react * (1 + (r() * 2 - 1) * jitter); }
    if (!n || (b - since) * bd < wait || (b - last) * bd < step || n.spot === g.spot) return null;
    last = b;
    return g.spot + Math.sign(n.spot - g.spot);
  };
}
