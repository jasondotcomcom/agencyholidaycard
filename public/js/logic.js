// Pure logic. No DOM, no audio, no data imports: everything is passed in.
// Node can import this file directly (see test/logic.test.mjs).

// ---- beat judging -----------------------------------------------------------

// A tap within this many seconds of a beat is PERFECT.
export const PERFECT_WINDOW = 0.09;

// t: tap time on the audio clock (latency already subtracted).
// prev/next: the beat at or before t and the one after it.
export function judgeTap(t, prev, next, window = PERFECT_WINDOW) {
  const useNext = next - t < t - prev;
  const beat = useNext ? next : prev;
  const delta = t - beat;
  const perfect = Math.abs(delta) <= window + 1e-9;
  return { beat, delta, perfect, damage: perfect ? 2 : 1, useNext };
}

// Beats are { i, t } sorted by time. Returns the beat at or before t, and the one after
// (extrapolated with beatDur when the scheduler hasn't reached it yet).
export function beatsAround(beats, t, beatDur) {
  if (!beats.length) return { prev: { i: -1, t: t - beatDur }, next: { i: 0, t: t + beatDur } };
  let k = -1;
  for (let j = beats.length - 1; j >= 0; j--) if (beats[j].t <= t) { k = j; break; }
  if (k === -1) {
    const first = beats[0];
    return { prev: { i: first.i - 1, t: first.t - beatDur }, next: first };
  }
  const prev = beats[k];
  let next = beats[k + 1];
  if (!next) {
    // Not scheduled yet: step forward from the last known beat.
    let i = prev.i + 1, bt = prev.t + beatDur;
    while (bt <= t) { bt += beatDur; i++; }
    next = { i, t: bt };
    // If t is past the scheduled horizon the true prev is the one before `next`.
    return { prev: { i: i - 1, t: bt - beatDur }, next };
  }
  return { prev, next };
}

// ---- the sequencer core ----------------------------------------------------
// Walks the song step by step on a clock it is handed. Knows nothing about sound:
// audio.js calls advance() and turns each step into notes.

export class Sequencer {
  constructor(song, startTime = 0, mode = 'walk') {
    this.song = song;
    this.spb = song.stepsPerBar;
    this.total = song.stepsPerBar * song.bars;
    this.pos = 0;
    this.mode = mode;
    this.pending = null;
    this.next = startTime;
    this.beatIndex = 0;
    this.beats = [];
    this.switches = [];
    this.steps = 0;
  }
  stepDur(mode = this.mode) { return 60 / this.song.modes[mode].bpm / 4; }
  beatDur() { return this.stepDur() * 4; }
  setMode(m) {
    if (!this.song.modes[m]) return;
    this.pending = m === this.mode ? null : m;
  }
  // Schedule every step whose time is before `until`.
  advance(until, onStep) {
    while (this.next < until) {
      if (this.pending && this.pos % this.spb === 0) {
        this.mode = this.pending;
        this.pending = null;
        this.switches.push({ pos: this.pos, time: this.next, mode: this.mode });
      }
      if (this.pos % 4 === 0) {
        this.beats.push({ i: this.beatIndex++, t: this.next, bar: this.pos % this.spb === 0 });
        if (this.beats.length > 64) this.beats.shift();
      }
      if (onStep) onStep(this.pos, this.next, this.mode);
      this.steps++;
      this.next += this.stepDur();
      this.pos = (this.pos + 1) % this.total;
    }
  }
  around(t) { return beatsAround(this.beats, t, this.beatDur()); }
  // After a pause: never schedule in the past, and forget beats that never sounded.
  resync(now) {
    if (this.next < now + 0.02) {
      this.next = now + 0.05;
      this.beats = this.beats.filter((b) => b.t <= now);
    }
  }
}

// [midi|null, len][] -> array indexed by step: [midi, len] where a note starts.
export function buildNoteMap(notes, total) {
  const map = new Array(total);
  let s = 0;
  for (const [m, l] of notes) {
    if (m !== null && s < total) map[s] = [m, l];
    s += l;
  }
  return map;
}

export const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---- taste ------------------------------------------------------------------

export function emptyTaste(axes) {
  const t = {};
  for (const [axis, sides] of Object.entries(axes)) t[axis] = Object.fromEntries(sides.map((s) => [s, 0]));
  return t;
}

// LOVE adds 1 to each tag's side; KILL adds 1 to the opposite side.
// The side just voted for also holds a quarter point (TIE_EDGE), and only that side: so an even
// split goes to the player's most recent call, not to a fixed default. The counts stay whole
// numbers underneath (Math.floor), and every reader that compares the two sides (tasteWinners,
// lineKey, tasteSide, a shared card link) agrees without knowing about it.
export const TIE_EDGE = 0.25;
export function recordTaste(taste, tags, love, axes) {
  for (const [axis, side] of Object.entries(tags || {})) {
    const sides = axes[axis];
    if (!sides) continue;
    const target = love ? side : sides.find((s) => s !== side);
    for (const s of sides) taste[axis][s] = Math.floor(taste[axis][s] || 0);
    taste[axis][target] += 1 + TIE_EDGE;
  }
  return taste;
}

// Winning side per axis. An even split goes to the last call (see recordTaste); an axis nobody
// voted on goes to the first-listed side.
export function tasteWinners(taste, axes) {
  const out = {};
  for (const [axis, [a, b]] of Object.entries(axes)) {
    const sa = (taste[axis] && taste[axis][a]) || 0, sb = (taste[axis] && taste[axis][b]) || 0;
    out[axis] = sb > sa ? b : a;
  }
  return out;
}

// "Your card will be funny, modern, loud and about them."
export function tasteLine(tasteCopy, taste, axes) {
  const w = tasteWinners(taste, axes);
  const words = Object.keys(axes).map((axis) => tasteCopy[axis][w[axis]]);
  const list = words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1] : words[0];
  return `${tasteCopy.lead} ${list}.`;
}

// Said just before the taste line when the brainstorm went all one way: every idea judged in
// this fight killed (none kept) -> killedAll; every one kept (none killed) -> keptAll. Mixed, or
// nothing judged (all timed out, or the fight was skipped): null, nothing extra.
export function sweepLine(tasteCopy, kept, killed) {
  if (killed > 0 && kept === 0) return tasteCopy.killedAll || null;
  if (kept > 0 && killed === 0) return tasteCopy.keptAll || null;
  return null;
}

// ---- ideas deck --------------------------------------------------------------

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Shuffled deck with every always:true idea within the first six.
export function dealIdeas(ideas, rng = Math.random) {
  const deck = shuffle(ideas, rng);
  let slot = 0;
  deck.forEach((idea, i) => {
    if (!idea.always) return;
    if (i >= 6) {
      const j = Math.min(5, slot + Math.floor(rng() * Math.max(1, 6 - slot)));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    slot++;
  });
  return deck;
}

// ---- grid ---------------------------------------------------------------------

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const dirFrom = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));

// Shortest path on a grid from start to any goal tile. blocked(x,y) -> bool.
// Returns the list of tiles after start up to and including the goal, or null.
export function bfs(w, h, blocked, start, goals) {
  const key = (x, y) => y * w + x;
  const goalSet = new Set(goals.map(([x, y]) => key(x, y)));
  const sk = key(start[0], start[1]);
  if (goalSet.has(sk)) return [];
  const prev = new Map([[sk, -1]]);
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const [x, y] = q[qi];
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy, nk = key(nx, ny);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || prev.has(nk) || blocked(nx, ny)) continue;
      prev.set(nk, key(x, y));
      if (goalSet.has(nk)) {
        const path = [];
        for (let k = nk; k !== sk; k = prev.get(k)) path.unshift([k % w, Math.floor(k / w)]);
        return path;
      }
      q.push([nx, ny]);
    }
  }
  return null;
}

// Walk to the nearest free tile next to any of `targets`, then face it.
// Returns { path, face, goal, target } or null when it can't be reached.
export function approach(w, h, blocked, start, targets) {
  const goals = [];
  const faceAt = new Map();
  for (const [tx, ty] of targets) {
    for (const [dir, [dx, dy]] of Object.entries(DIRS)) {
      const gx = tx - dx, gy = ty - dy; // stand here, facing `dir`
      if (gx < 0 || gy < 0 || gx >= w || gy >= h || blocked(gx, gy)) continue;
      const k = gx + ',' + gy;
      if (!faceAt.has(k)) { faceAt.set(k, { dir, target: [tx, ty] }); goals.push([gx, gy]); }
    }
  }
  if (!goals.length) return null;
  const path = bfs(w, h, blocked, start, goals);
  if (!path) return null;
  const goal = path.length ? path[path.length - 1] : start;
  const f = faceAt.get(goal[0] + ',' + goal[1]);
  return { path, face: f.dir, goal, target: f.target };
}

// ---- movement -----------------------------------------------------------------
// Sprites are 16x16 at pixel position (x, y). The hit box is a little smaller than a tile,
// and blocked moves get nudged round corners so you slide along walls instead of sticking.

export const BOX = { l: 2, r: 14, t: 3, b: 15 };
export const CORNER = 9; // how far off-line (px) we'll nudge you round a corner

export function boxHits(x, y, blocked, tile = 16) {
  const x0 = Math.floor((x + BOX.l) / tile), x1 = Math.floor((x + BOX.r - 0.001) / tile);
  const y0 = Math.floor((y + BOX.t) / tile), y1 = Math.floor((y + BOX.b - 0.001) / tile);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (blocked(tx, ty)) return true;
  return false;
}

// Move along one axis by d pixels (dir is a DIRS key). Returns { x, y, moved }.
export function moveStep(x, y, dir, d, blocked, tile = 16) {
  const [dx, dy] = DIRS[dir];
  if (!boxHits(x + dx * d, y + dy * d, blocked, tile)) return { x: x + dx * d, y: y + dy * d, moved: true };
  // Go as far as we can.
  let best = 0;
  for (let s = 0.5; s < d; s += 0.5) { if (boxHits(x + dx * s, y + dy * s, blocked, tile)) break; best = s; }
  if (best > 0) return { x: x + dx * best, y: y + dy * best, moved: true };
  // Blocked: slide toward the nearest lane that is open in this direction.
  const along = dx !== 0 ? y : x;
  const base = Math.floor(along / tile) * tile;
  const lanes = [base, base + tile].sort((a, b) => Math.abs(a - along) - Math.abs(b - along));
  for (const lane of lanes) {
    const off = lane - along;
    if (Math.abs(off) > CORNER || off === 0) continue;
    const lx = dx !== 0 ? x : lane, ly = dx !== 0 ? lane : y;
    if (boxHits(lx, ly, blocked, tile) || boxHits(lx + dx * 1, ly + dy * 1, blocked, tile)) continue;
    const s = Math.sign(off) * Math.min(Math.abs(off), d);
    const nx = dx !== 0 ? x : x + s, ny = dx !== 0 ? y + s : y;
    if (!boxHits(nx, ny, blocked, tile)) return { x: nx, y: ny, moved: true, slid: true };
  }
  return { x, y, moved: false };
}

export const tileOf = (px, tile = 16) => Math.floor((px + tile / 2) / tile);

// ---- follower trail -------------------------------------------------------------
// The leader's positions, by distance walked. Followers stand `back` pixels behind.

export class Trail {
  constructor(x, y, dir, keep = 160) {
    this.pts = [{ x, y, dir, d: 0 }];
    this.keep = keep;
  }
  push(x, y, dir) {
    const last = this.pts[this.pts.length - 1];
    const dd = Math.abs(x - last.x) + Math.abs(y - last.y);
    if (dd === 0) { last.dir = dir; return; }
    this.pts.push({ x, y, dir, d: last.d + dd });
    const cut = last.d + dd - this.keep;
    while (this.pts.length > 2 && this.pts[1].d < cut) this.pts.shift();
  }
  reset(x, y, dir) { this.pts = [{ x, y, dir, d: 0 }]; }
  get length() { return this.pts[this.pts.length - 1].d; }
  // Position `back` px behind the head of the trail.
  at(back) {
    const pts = this.pts;
    const target = pts[pts.length - 1].d - back;
    if (target <= pts[0].d) return { x: pts[0].x, y: pts[0].y, dir: pts[0].dir, d: pts[0].d };
    for (let i = pts.length - 1; i > 0; i--) {
      const a = pts[i - 1], b = pts[i];
      if (a.d <= target) {
        const f = (target - a.d) / (b.d - a.d);
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dir: b.dir, d: target };
      }
    }
    return { ...pts[0] };
  }
}

// ---- party gathering ------------------------------------------------------------

// A short walkable chain of tiles leading away from `start`, for followers to stand on
// so they never start stacked. Prefers going opposite the facing direction.
// Returns up to n tiles, nearest first (not including start).
export function seedPath(w, h, blocked, start, dir, n = 3) {
  const order = { up: ['down', 'left', 'right', 'up'], down: ['up', 'left', 'right', 'down'],
    left: ['right', 'up', 'down', 'left'], right: ['left', 'up', 'down', 'right'] }[dir] || ['down', 'left', 'right', 'up'];
  // Depth-first so we find the longest chain up to n, preferring the order above.
  const seen = new Set([start[0] + ',' + start[1]]);
  let best = [];
  const walk = (x, y, path) => {
    if (path.length > best.length) best = path.slice();
    if (best.length >= n) return true;
    for (const d of order) {
      const [dx, dy] = DIRS[d];
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen.has(k) || blocked(nx, ny)) continue;
      seen.add(k); path.push([nx, ny]);
      if (walk(nx, ny, path)) return true;
      path.pop(); seen.delete(k);
    }
    return false;
  };
  walk(start[0], start[1], []);
  return best;
}

// Next index when stepping a highlight through a list (wraps).
export const cycle = (i, step, n) => ((i + step) % n + n) % n;

// ---- turn-based battle core -------------------------------------------------------
// Pure rules for data/battles.js. The scene (turnbattle.js) only animates what these return.
// An enemy is either a single form ({ hp, moves, ... }) or has `forms: [...]`.

export const ENEMY_EVERY = 2; // the enemy acts after every two party turns

export function createBattle(enemy, party) {
  const forms = enemy.forms || [enemy];
  const b = {
    forms, form: 0,
    hp: forms[0].hp, maxHp: forms[0].hp,
    clock: enemy.clock, maxClock: enemy.clock,
    every: enemy.every || 0,
    members: party.map((id) => ({ id, left: false })),
    next: 0,          // index into members of who acts next
    partyTurns: 0,    // since the enemy last acted
    enemyMove: 0,     // index into the form's moves
    tries: 0,         // attempts against a perfectOnly form
    // focus: PERFECT charges left from a 'focus' move (0..2); focusBy: the member who set them (for the mark).
    // Charges belong to this fight only: a new fight starts at 0.
    mods: { cut: false, weaken: 0, skip: false, block: false, focus: 0, focusBy: null },
    done: null,       // null | 'win' | 'timeout'
  };
  return b;
}

export const formOf = (b) => b.forms[b.form];
export const activeMembers = (b) => b.members.filter((m) => !m.left);

// Who acts now (skipping anyone who left), or null if nobody is left.
export function currentActor(b) {
  const n = b.members.length;
  for (let k = 0; k < n; k++) {
    const i = (b.next + k) % n;
    if (!b.members[i].left) { b.next = i; return b.members[i]; }
  }
  return null;
}

// Is it the enemy's turn? After every two party turns, or always if nobody is left.
// A form (or a whole enemy) may set `every` to act more often: the Committee's card-changing forms answer every party turn.
export const enemyEvery = (b) => formOf(b).every || b.every || ENEMY_EVERY;
export const enemyDue = (b) => !b.done && (b.partyTurns >= enemyEvery(b) || !activeMembers(b).length);

// Charges a 'focus' move gives: the party's next this-many hits count as PERFECT.
export const FOCUS_HITS = 2;

// A party member uses a move. perfect: landed on the beat. rng: () => [0,1) for gambles.
// opts.tapped: false when nobody tapped (the ring ran out); default true.
// Focus: while b.mods.focus > 0, a tapped move is judged PERFECT however it was timed (the bonus,
// a perfectOnly form, the run strip and the sounds all see r.perfect) and uses one charge; r.focused says so.
//   - A move with no tap is judged as before (never PERFECT) and keeps the charges for a real tap.
//   - A tapped move that does no damage (a gamble that backfires) still uses its charge: the charge is
//     spent on the hit being judged, not on the damage. (A focused hit never misses a perfectOnly form.)
//   - A 'focus' move used while charges remain is itself focused (uses one), then resets to FOCUS_HITS:
//     they never stack past FOCUS_HITS. Its own hit is judged before the charges are set.
//   - Charges carry over a form change; DEFEND taps never use them; they end with the fight.
// Returns what happened, for the scene to show.
export function partyMove(b, move, perfect, rng = Math.random, { tapped = true } = {}) {
  const actor = currentActor(b);
  const f = formOf(b);
  let focused = false;
  if (tapped && b.mods.focus > 0) { b.mods.focus--; perfect = true; focused = true; }
  const r = { actor: actor && actor.id, move, perfect, damage: 0, effect: move.effect || null, focused, missed: false, gamble: null, healed: 0, formDown: false, win: false };
  let power = move.power + (perfect ? 1 : 0);
  if (b.mods.weaken > 0) { power += 1; b.mods.weaken--; r.weakened = true; }
  // A perfectOnly form: only a PERFECT lands, until the mercyAfter-th try, when anything does.
  if (f.perfectOnly) {
    b.tries++;
    if (!perfect && b.tries < (f.mercyAfter || Infinity)) { r.missed = true; power = 0; }
  }
  if (move.effect === 'gamble' && !r.missed) {
    if (rng() < 0.5) r.gamble = 'win';
    else { r.gamble = 'lose'; power = 0; r.healed = Math.min(move.heal || 0, b.maxHp - b.hp); b.hp += r.healed; }
  }
  r.damage = Math.min(power, b.hp);
  b.hp -= r.damage;
  switch (move.effect) {
    case 'cut': b.mods.cut = true; break;
    case 'weaken': b.mods.weaken = 2; break;
    case 'time': r.minutes = Math.min(move.minutes || 0, b.maxClock - b.clock); b.clock += r.minutes; r.minutesShown = move.minutes || 0; break;
    case 'skip': b.mods.skip = true; break;
    case 'block': b.mods.block = true; break;   // no move uses it now; kept working
    case 'focus': b.mods.focus = FOCUS_HITS; b.mods.focusBy = actor && actor.id; r.focus = FOCUS_HITS; break;
    case 'leave': if (actor) actor.left = true; break;
    default: break;
  }
  if (b.hp <= 0) {
    r.formDown = true;
    if (b.form + 1 < b.forms.length) {
      b.form++;
      const nf = formOf(b);
      b.hp = nf.hp; b.maxHp = nf.hp; b.enemyMove = 0; b.tries = 0;
      r.nextForm = nf;
    } else { b.done = 'win'; r.win = true; }
  }
  if (actor) b.next = (b.members.indexOf(actor) + 1) % b.members.length;
  b.partyTurns++;
  return r;
}

// The enemy starts its turn. Returns { skipped } or { move } (which the party may then defend).
export function enemyTurn(b) {
  b.partyTurns = 0;
  if (b.mods.skip) { b.mods.skip = false; return { skipped: true }; }
  const moves = formOf(b).moves;
  const move = moves[b.enemyMove % moves.length];
  b.enemyMove++;
  return { move };
}

// The enemy move lands. defended: the party tapped DEFEND on the beat.
// tweaks: the list of tweaks already on the card (changed in place when one lands).
export function enemyLands(b, move, defended, tweaks = []) {
  const r = { move, blocked: false, auto: false, drain: 0, healed: 0, tweak: null, saved: null, timeout: false };
  const half = b.mods.cut; b.mods.cut = false;
  if (b.mods.block) { b.mods.block = false; r.blocked = true; r.auto = true; }
  if (defended) r.blocked = true;
  const freshTweak = move.tweak && !tweaks.includes(move.tweak) ? move.tweak : null;
  if (r.blocked) {
    if (freshTweak) r.saved = freshTweak;
    return r;
  }
  r.drain = half ? Math.ceil((move.drain || 0) / 2) : (move.drain || 0);
  b.clock = Math.max(0, b.clock - r.drain);
  if (move.heal) { r.healed = Math.min(move.heal, b.maxHp - b.hp); b.hp += r.healed; }
  if (freshTweak) { tweaks.push(freshTweak); r.tweak = freshTweak; }
  if (b.clock <= 0) { b.done = 'timeout'; r.timeout = true; }
  return r;
}

// "{who}: {move}!" etc.
export const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));

// Minutes -> "1:05"
export const clockText = (min) => `${Math.floor(Math.max(0, min) / 60)}:${String(Math.max(0, Math.round(min)) % 60).padStart(2, '0')}`;

// The numbers that pop off a landed move (party or enemy result). Digits and signs only.
// at: 'enemy' (off the enemy) or 'clock' (off the clock). tone: 'hit' | 'perfect' | 'heal' | 'drain'.
export function battleNumbers(r) {
  const out = [];
  if (!r) return out;
  if (r.damage > 0) out.push({ at: 'enemy', text: '-' + r.damage, tone: r.perfect ? 'perfect' : 'hit' });
  if (r.healed > 0) out.push({ at: 'enemy', text: '+' + r.healed, tone: 'heal' });
  if (r.minutes > 0) out.push({ at: 'clock', text: '+' + clockText(r.minutes), tone: 'heal' });
  if (r.drain > 0) out.push({ at: 'clock', text: '-' + clockText(r.drain), tone: 'drain' });
  return out;
}
// Did the PERFECT bonus actually add to this hit's damage? (Not when it missed, backfired, or the
// enemy had less HP left than the move would do anyway.)
export function perfectCounted(r) {
  if (!r || !r.perfect || !r.move || !(r.damage > 0)) return false;
  return r.damage > (r.move.power || 0) + (r.weakened ? 1 : 0);
}

// 'gotasec.win' -> COPY.gotasec.win (a string or a list of lines). Missing paths give [].
export function copyAt(copy, path) {
  const v = String(path).split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), copy);
  return v === undefined ? [] : v;
}
// A list of COPY paths -> one flat list of lines.
export const copyLines = (copy, paths) => (paths || []).flatMap((p) => { const v = copyAt(copy, p); return Array.isArray(v) ? v : [v]; });

// The Three Cons named so far by a dialogue that is typing out: a Con counts once its name
// (names: COPY.cons, { con: NAME }; case-insensitive, a whole word) has been typed in full in any
// line. lines: strings or { text }; i: the line on screen; shown: characters typed of it (a tap
// to finish the line makes that its length). done (or i past the last line): every Con, named or not.
// Returns Con ids in the order of `names`.
export function consNamed(lines, i, shown, names, { done = false } = {}) {
  const ids = Object.keys(names || {});
  const list = lines || [];
  if (done || i >= list.length) return ids;
  const texts = list.slice(0, Math.max(0, i) + 1).map((l, k) => {
    const t = String(l && typeof l === 'object' ? l.text : l ?? '');
    return k < i ? t : t.slice(0, Math.max(0, Math.floor(shown)));
  });
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return ids.filter((con) => {
    const name = String(names[con] || '').trim();
    if (!name) return false;
    const re = new RegExp('(?:^|[^\\p{L}\\p{N}])' + esc(name) + '(?![\\p{L}\\p{N}])', 'iu');
    return texts.some((t) => re.test(t));
  });
}

// ---- lenient use ------------------------------------------------------------------
// The tiles in front of a leader at pixel x,y facing dir. A column (or row) counts if the
// leader overlaps it by at least half a tile; nearer (bigger overlap) first.
export function facingCandidates(x, y, dir, tile = 16) {
  const [dx, dy] = DIRS[dir];
  const out = [];
  const across = dx !== 0 ? y : x;          // the axis we may be off-line on
  const base = Math.floor(across / tile);
  for (const c of [base, base + 1]) {
    const overlap = tile - Math.abs(across - c * tile);
    if (overlap >= tile / 2) out.push({ c, overlap });
  }
  out.sort((a, b) => b.overlap - a.overlap);
  if (dx !== 0) { const tx = tileOf(x, tile) + dx; return out.map(({ c }) => [tx, c]); }
  const ty = tileOf(y, tile) + dy;
  return out.map(({ c }) => [c, ty]);
}

// ---- how you played -------------------------------------------------------------
// game.run: counted while playing, shown under the finished card. Never part of state or the link.
export const newRun = () => ({ perfects: 0, kept: 0, killed: 0, blocked: [] });
// Add n to a count (perfects, kept, killed). A missing run is ignored.
export function runAdd(run, key, n = 1) {
  if (run && typeof run[key] === 'number') run[key] += n;
  return run;
}
// After enemyLands: r.saved is a tweak the player stopped, r.tweak one that got through.
// Each id once, in the order blocked; one that later gets through comes back off the list.
export function runBlock(run, r) {
  if (!run || !r) return run;
  if (!Array.isArray(run.blocked)) run.blocked = [];
  if (r.saved && !run.blocked.includes(r.saved)) run.blocked.push(r.saved);
  if (r.tweak) run.blocked = run.blocked.filter((id) => id !== r.tweak);
  return run;
}

// The path the game is served under: '/test' for /test and /test/<anything>, otherwise '/'.
// Whatever follows the base (/test/acme) is only a human-readable "who it's from"; the code ignores it.
export function basePathOf(pathname) {
  const p = String(pathname || '/');
  return p === '/test' || p.startsWith('/test/') ? '/test' : '/';
}

// ---- side fights ------------------------------------------------------------------
// game.sides: { [enemyId]: 'win' | 'timeout' } for every side fight that is over. Like the run,
// never part of the card state or the link.
export function recordSide(sides, id, result) {
  if (sides && id && (result === 'win' || result === 'timeout')) sides[id] = result;
  return sides;
}
export const sideOver = (sides, id) => !!(sides && id && sides[id]);
// A wanderer with `after: 'leave'` is gone for good once its fight is over (win or timeout).
export const wandererGone = (npc, sides) => !!(npc && npc.after === 'leave' && sideOver(sides, npc.encounter));
// Minutes a fight starts down: the sum of every `penalty` aimed at it from a side fight that timed out.
export function penaltyFor(sides, enemies, fight) {
  let m = 0;
  for (const [id, result] of Object.entries(sides || {})) {
    const p = enemies && enemies[id] && enemies[id].penalty;
    if (result === 'timeout' && p && p.fight === fight) m += Number(p.minutes) || 0;
  }
  return m;
}
// The clock a fight opens with after its penalty (never below one minute).
export const clockAfterPenalty = (clock, minutes) => Math.max(1, clock - Math.max(0, minutes || 0));
// A wanderer with `until: <con>` leaves the room once that Con is won, fought or not (no side-fight result).
export const wandererDone = (npc, cons) => !!(npc && npc.until && cons && cons[npc.until]);
