// The Office Chair Derby, pure race logic. No DOM, no audio, no data imports: the DERBY numbers
// (public/data/derby.js) and the obstacle sizes are passed in. Node can import this file directly
// (see test/derby.test.mjs).
//
// Positions are hallway pixels at 1x, measured at the FRONT of a rider (the toe of the kicking
// foot). Both chairs sit with their left edges on DERBY.startX; the line is at DERBY.length.
// Times are seconds on the game clock. The race clock starts at GO (race.t0).
import { judgeTap, PERFECT_WINDOW } from './logic.js';

// How the chair's front and body overlap a thing in the way (hallway px).
export const BODY = 18;        // from the front back to the chair's back wheel
const HIT_IN = 3;              // the front has to be this far into a thing to touch it
const STOP_DRAG = 2.6;         // after the line: both chairs roll to a stop
const INTERN_EASE = 2.5;       // how quickly the Intern's speed follows his pace (per second)

// sizes: { [prop]: { w } } for the obstacles' widths. front: from a chair's left edge (where it
// sits at D.startX) to its toe, so both fronts start at D.startX + front.
export function createRace(D, sizes = {}, t0 = 0, front = 0) {
  return {
    D, t0, t: t0, front,
    x: D.startX + front, v: 0, vAvg: 0, lane: D.startLane, laneFrom: D.startLane, laneAt: -1,
    spin: 0, spinAt: -1, lastKick: -Infinity, kickAt: -1, lastBeat: null,
    ix: D.startX + front, iv: 0,
    obstacles: D.obstacles.map((o, i) => ({ i, x: o.x, lane: o.lane, prop: o.prop, w: (sizes[o.prop] && sizes[o.prop].w) || 16, hit: false, hitAt: -1 })),
    kicks: [], crashes: [], lanes: [],
    winner: null,                 // 'you' | 'intern'
    crossed: { you: null, intern: null },   // race time (s from GO) each crossed the line
    margin: null,                 // px the loser was short of the line when the winner crossed
  };
}

export const finishX = (D) => D.length;
// The race's own PERFECT window (DERBY.perfectWindow), wider than a fight's.
export const windowOf = (D) => (typeof D.perfectWindow === 'number' ? D.perfectWindow : PERFECT_WINDOW);
export const started = (r, t = r.t) => t >= r.t0 - windowOf(r.D);

// A kick at game time t. beats: { prev: { i, t }, next: { i, t } } around t (audio.beats(t));
// beatDur: seconds per beat. Judged like a fight's timed hit: against the nearest beat, one kick
// per beat. Returns { ok, perfect, add, reason }. Nothing happens for a kick sooner than minGap
// beats after the last one that counted, a second kick on the same beat, one while spinning,
// before GO or after the line. (So mashing lands each beat's kick early: a small push.)
export function kick(r, t, beats, beatDur) {
  if (!started(r, t)) return { ok: false, reason: 'early' };
  if (r.winner) return { ok: false, reason: 'over' };
  if (r.spin > 0) return { ok: false, reason: 'spin' };
  if (t - r.lastKick < r.D.minGap * beatDur - 1e-9) return { ok: false, reason: 'soon' };
  const j = judgeTap(t, beats.prev.t, beats.next.t, windowOf(r.D));
  const beat = j.useNext ? beats.next.i : beats.prev.i;
  if (beat === r.lastBeat) return { ok: false, reason: 'beat' };
  const add = j.perfect ? r.D.kick.perfect : r.D.kick.good;
  // The race may already have run past t (a touch is only known to be a kick when it lifts, or a
  // moment later): the push counts from t, as if applied then, so waiting to be sure costs nothing.
  const late = Math.max(0, Math.min(0.25, r.t - Math.max(t, r.t0)));
  const decay = Math.exp(-r.D.drag * late);
  const push = Math.max(0, Math.min(add, r.D.maxSpeed - r.v));
  r.x += push * (late > 0 ? (1 - decay) / r.D.drag : 0);
  r.v = Math.min(r.D.maxSpeed, r.v + push * decay);
  r.lastKick = t; r.kickAt = t; r.lastBeat = beat;
  const out = { ok: true, perfect: j.perfect, add, delta: j.delta, t, beat };
  r.kicks.push(out);
  return out;
}

// dir: -1 toward the wall (lane 0, far), +1 toward you (near). Returns true if the lane changed.
export function changeLane(r, dir, t = r.t) {
  if (r.winner) return false;
  const to = Math.max(0, Math.min(r.D.lanes - 1, r.lane + Math.sign(dir)));
  if (to === r.lane) return false;
  r.laneFrom = r.lane; r.lane = to; r.laneAt = t;
  r.lanes.push({ t, lane: to });
  return true;
}

// Does the rider at front x in lane `lane` touch obstacle o?
export const touches = (x, lane, o) => o.lane === lane && x > o.x + HIT_IN && x - BODY < o.x + o.w;

// The Intern's pace: his base speed when level with you, `behind` once he is `band` px or more
// behind you, `ahead` once he is that far in front, and in between in proportion. Further ahead
// than that he looks back and eases off: by two bands ahead he goes no faster than you do (your
// speed averaged over about a second), so he never vanishes off the screen for long.
export const LEASH = 2;
// However long you take, he is over the line by this many seconds after GO (the race never drags).
export const FINISH_BY = 40;
export function internPace(D, gap, yours = Infinity) {
  const I = D.intern, k = Math.max(-1, Math.min(1, gap / I.band));
  const base = k >= 0 ? I.speed + (I.behind - I.speed) * k : I.speed + (I.speed - I.ahead) * k;
  if (gap >= -I.band) return base;
  const f = Math.min(1, (-gap - I.band) / ((LEASH - 1) * I.band));
  return base + (Math.min(base, Math.max(0, yours)) - base) * f;
}

// Advance the race to game time t (call every frame). Returns a list of events this step:
// { kind: 'crash', o } | { kind: 'finish', who }.
export function step(r, t) {
  const ev = [];
  if (t < r.t0) { r.t = t; return ev; }
  // Long gaps (a slow frame, a test) go in small steps, so nothing is jumped over.
  const MAX = 1 / 30;
  while (t - Math.max(r.t, r.t0) > MAX) ev.push(...step1(r, Math.max(r.t, r.t0) + MAX));
  ev.push(...step1(r, t));
  return ev;
}
function step1(r, t) {
  const ev = [];
  // Clamp the first step to GO, so a late frame doesn't count time before the start.
  const from = Math.max(r.t, r.t0), h = Math.max(0, t - from);
  r.t = t;
  if (!h) return ev;
  const D = r.D, fin = finishX(D);
  r.spin = Math.max(0, r.spin - h);
  const drag = r.winner ? STOP_DRAG : D.drag;
  // Where you were at the end of the last step: a kick's late push (see kick()) can carry you over the
  // line between steps, and that still counts as crossing it now.
  const x0 = r.lastX ?? r.x, decay = Math.exp(-drag * h);
  r.x += r.v * (1 - decay) / drag;   // exactly how far a chair slowing like this rolls
  r.v *= decay;
  if (r.v < 0.5 && r.winner) r.v = 0;
  if (!r.winner || r.crossed.you === null) {
    for (const o of r.obstacles) {
      if (o.hit || !touches(r.x, r.lane, o)) continue;
      o.hit = true; o.hitAt = t;
      r.v *= D.crash.keep;
      r.spin = D.crash.spin; r.spinAt = t;
      r.crashes.push({ t, i: o.i, x: r.x });
      ev.push({ kind: 'crash', o });
    }
  }
  // The Intern.
  r.vAvg += (r.v - r.vAvg) * Math.min(1, h);   // your speed, averaged over about a second
  let pace = r.winner ? 0 : internPace(D, r.x - r.ix, r.vAvg);
  if (!r.winner) {
    // never slower than it takes to be over the line by FINISH_BY (he stops waiting for you)
    const left = Math.max(0.5, FINISH_BY - 1 - (from - r.t0));
    pace = Math.max(pace, (finishX(D) - r.ix) / left);
  }
  r.iv += (pace - r.iv) * Math.min(1, h * (r.winner ? STOP_DRAG : INTERN_EASE));
  if (r.iv < 0.5 && r.winner) r.iv = 0;
  const i0 = r.ix;
  r.ix += r.iv * h;
  // The line. Whoever crosses first in this step (by when, inside the step) wins.
  const tx = (a, b, v) => (a < fin && b >= fin ? (fin - a) / Math.max(1e-6, b - a) : null);
  const ty = tx(x0, r.x), ti = tx(i0, r.ix);
  if (ty !== null && r.crossed.you === null) r.crossed.you = from + ty * h - r.t0;
  if (ti !== null && r.crossed.intern === null) r.crossed.intern = from + ti * h - r.t0;
  if (!r.winner && (ty !== null || ti !== null)) {
    const you = ty !== null && (ti === null || ty <= ti);
    r.winner = you ? 'you' : 'intern';
    // How far short the loser was at the moment the winner crossed.
    const f = you ? ty : ti;
    r.margin = you ? fin - (i0 + (r.ix - i0) * f) : fin - (x0 + (r.x - x0) * f);
    ev.push({ kind: 'finish', who: r.winner });
  }
  r.lastX = r.x;
  return ev;
}

// Both chairs have stopped (after the line).
export const stopped = (r) => !!r.winner && r.v === 0 && r.iv === 0;

// Lane y of your chair's wheels in room px, gliding between lanes for `glide` seconds.
export function laneY(r, t, glide = 0.14) {
  const D = r.D, a = D.laneFeetY[r.laneFrom], b = D.laneFeetY[r.lane];
  if (r.laneAt < 0 || glide <= 0) return b;
  const k = Math.max(0, Math.min(1, (t - r.laneAt) / glide));
  return a + (b - a) * (1 - (1 - k) * (1 - k));
}

// The next thing in your lane ahead of you (not yet hit), and the free lane to dodge into.
export function nextObstacle(r) {
  let best = null;
  for (const o of r.obstacles) if (!o.hit && o.x + o.w > r.x - BODY && (!best || o.x < best.x)) best = o;
  return best;
}

// ---- simulation (tests and tuning) ----------------------------------------------
// bot: { taps(k, bd) -> tap times (s from GO) wanted in beat k, steer(r) -> -1 | 0 | +1 }
// Beats are every bd seconds from GO (t = 0). Runs until both have crossed or `limit` seconds.
export function simulate(D, sizes, bot, { bd = 60 / 112, dt = 1 / 60, limit = 80, front = 23 } = {}) {
  const r = createRace(D, sizes, 0, front);
  const taps = [];
  let k = 0, t = 0;
  while (t < limit && !stopped(r)) {
    while (k * bd <= t + bd) { for (const x of bot.taps(k, bd)) taps.push(x); k++; }
    taps.sort((a, b) => a - b);
    const t1 = t + dt;
    while (taps.length && taps[0] <= t1) {
      const tt = taps.shift();
      if (tt < t - 1e-9) continue;
      step(r, tt);
      const i = Math.floor(tt / bd + 1e-9);
      kick(r, tt, { prev: { i, t: i * bd }, next: { i: i + 1, t: (i + 1) * bd } }, bd);
    }
    step(r, t1);
    const s = bot.steer ? bot.steer(r) : 0;
    if (s) changeLane(r, s, t1);
    t = t1;
  }
  return {
    winner: r.winner, margin: r.margin, you: r.crossed.you, intern: r.crossed.intern,
    time: r.winner ? (r.winner === 'you' ? r.crossed.you : r.crossed.intern) : null,
    crashes: r.crashes.length, kicks: r.kicks.length, perfects: r.kicks.filter((q) => q.perfect).length, race: r,
  };
}

// A small seeded random source for repeatable bots.
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
// Normal-ish jitter (sum of uniforms), sd seconds.
export const jitter = (R, sd) => (R() + R() + R() - 1.5) * 2 * sd;

// Steering: dodge whatever's next in your lane once it's within `see` px (reacting late
// `miss` of the time); or go looking for trouble.
export function dodger(see = 46, R = null, miss = 0) {
  const decided = new Map();
  return (r) => {
    const o = nextObstacle(r);
    if (!o || o.lane !== r.lane) return 0;
    const ahead = o.x - r.x;
    if (ahead > see || ahead < -BODY) return 0;
    if (!decided.has(o.i)) decided.set(o.i, R && R() < miss ? 'miss' : 'dodge');
    if (decided.get(o.i) === 'miss') return 0;
    return r.lane === 0 ? 1 : -1;
  };
}
export function chaser() {
  return (r) => {
    const o = nextObstacle(r);
    if (!o || o.lane === r.lane || o.x - r.x > 60) return 0;
    return o.lane > r.lane ? 1 : -1;
  };
}
