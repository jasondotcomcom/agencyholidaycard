// The generic room scene. Any ROOM data file works: nothing here knows about the bullpen.
// The party (chosen on the team screen) arrives at ROOM.start (or a passed-in spawn). ROOM.bench spots hold
// the two who weren't chosen; ROOM.arrive plays once per run on arrival. Every room says what to do now
// (the goal line in the panel); the goal thing's own marker shows where.
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { input } from './input.js';
import { DIRS, approach, bfs, moveStep, tileOf, Trail, seedPath, copyAt, copyLines, consNamed, facingCandidates, wandererGone, wandererDone, sideOver } from './logic.js';
import { benchSpots, goalOf, goalRects, hitsGoal, nearRect, spriteRect, markerRect } from './logic-team.js';
import { screen, VIEW_W, C, tileCv, spriteCv, iconCv, cssToView, inView, presentView, text, reducedMotion, fitText, blit } from './render.js';
import { drawCard, consBlockHeight } from './card.js';
import { drawCardArt } from './cardview.js';
import { audio } from './audio.js';
import { CONS } from './state.js';
import { candlesTonight } from './logic-holiday.js';

// ---- shared room drawing (the ending uses these too) ----------------------------

// The row the holiday lights hang under: the lowest row that is all wall.
export function wallRow(room) {
  let row = 0;
  for (let y = 0; y < room.h; y++) {
    const all = [...room.map[y]].every((ch) => room.legend[ch] && room.legend[ch].solid && !room.legend[ch].floor);
    if (all) row = y; else break;
  }
  return row;
}

// Is this room lit only by the holiday lights?
export const isLightsOut = (room, state) => !!(room.lightsOut || (room.lightsOutAfter && state.cons[room.lightsOutAfter]));

const BULBS = ['r', 'y', 'g', 'c', 'o', 'p'];
// Darken the room (under the people), then hang a string of lights along the bottom of the wall.
export function drawLightsOut(v, room, now) {
  v.fillStyle = 'rgba(14, 18, 52, 0.58)';
  v.fillRect(0, 0, room.w * T, room.h * T);
  const y = (wallRow(room) + 1) * T - 1;
  const still = reducedMotion();
  const beat = audio.beatIndex(audio.now());
  // The wire, sagging a little between hooks.
  v.fillStyle = '#0b0d1c';
  for (let x = 0; x < room.w * T; x++) v.fillRect(x, y + Math.round(Math.abs(Math.sin((x / 24) * Math.PI)) * 2), 1, 1);
  const menorahs = menorahSpots(room);
  for (let i = 0, x = 4; x < room.w * T; i++, x += 8) {
    if (menorahs.some((m) => x >= m.x - 1 && x <= m.x + 32 && y + 6 >= m.y && y <= m.y + 8)) continue;   // no bulb hangs in front of the candles
    const sag = Math.round(Math.abs(Math.sin((x / 24) * Math.PI)) * 2);
    const col = ART.PALETTE[BULBS[i % BULBS.length]] || '#f2c14e';
    const on = still || (i + beat) % 2 === 0;
    if (on) { v.globalAlpha = 0.28; v.fillStyle = col; v.fillRect(x - 2, y + sag, 5, 5); v.globalAlpha = 1; }
    v.fillStyle = on ? col : '#3a3550';
    v.fillRect(x - 1, y + sag + 1, 3, 3);
    if (on) { v.fillStyle = '#ffffff'; v.fillRect(x - 1, y + sag + 1, 1, 1); }
  }
  drawMenorahGlow(v, room, now, 1);   // a menorah in the room burns on in the dark
}

// ---- the office menorah -------------------------------------------------------------
// How many candles tonight. A test (or ?night=3) can fix the number.
export function menorahNight() {
  try {
    const w = typeof window !== 'undefined' ? window : null;
    const forced = w && (w.__night || Number(new URLSearchParams(w.location.search).get('night')));
    if (forced >= 1 && forced <= 8) return Math.floor(forced);
  } catch { /* fall through to the calendar */ }
  return candlesTonight();
}
const nightTile = (tile) => (tile === 'menorahL' || tile === 'menorahR' ? tile + menorahNight() : tile);
// Where a room's menorahs are: the top-left pixel of each (a menorahL tile with a menorahR to its right).
export function menorahSpots(room) {
  const out = [];
  for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w - 1; x++) {
    const a = room.legend[room.map[y][x]], b = room.legend[room.map[y][x + 1]];
    if (a && b && a.tile === 'menorahL' && b.tile === 'menorahR') out.push({ x: x * T, y: y * T });
  }
  return out;
}
// The flames: each a flickering pixel with a soft halo. k is how strong (about 0.5 in a lit room, 1 in the
// dark, more when someone has just used it). Steady with reduced motion.
export function drawMenorahGlow(v, room, now, k = 1) {
  const spots = menorahSpots(room);
  if (!spots.length) return;
  const flames = ART.MENORAH.flames(menorahNight());
  const still = reducedMotion();
  for (const s of spots) {
    // the warmth round it: two soft ovals, no hard edge
    v.fillStyle = '#ffd98a';
    for (const [rx, ry, a] of [[21, 9, 0.05], [14, 6, 0.06]]) { v.globalAlpha = Math.min(0.16, a * k); v.beginPath(); v.ellipse(s.x + 16, s.y + 3, rx, ry, 0, 0, Math.PI * 2); v.fill(); }
    v.globalAlpha = 1;
    flames.forEach(([fx, fy], i) => {
      const f = still ? 0 : Math.sin(now * 9 + i * 2.3) + Math.sin(now * 5.3 + i);      // -2..2, each flame its own
      const x = s.x + fx, y = s.y + fy;
      v.globalAlpha = Math.min(0.45, (0.14 + 0.04 * f) * k); v.fillStyle = '#ffd98a'; v.fillRect(x - 1, y - 2, 4, 5);
      v.globalAlpha = Math.min(1, 0.5 + 0.5 * k);
      v.fillStyle = '#ffe58a'; v.fillRect(x, y, 2, 1);                                     // the flame itself, relit over the dark
      v.fillStyle = '#fff6c2'; v.fillRect(x + (f > 0 ? 1 : 0), y - 1, 1, 1);               // its tip, leaning as it flickers
      if (f > 1.1 || k > 1.2) v.fillRect(x + (f > 0 ? 0 : 1), y - 2, 1, 1);                // and leaping
      v.globalAlpha = 1;
    });
  }
}

// The floor-and-furniture canvas for a room. `swap(x, y, tile)` may change a tile (open chests).
export function roomCanvas(room, swap = null) {
  const cv = document.createElement('canvas');
  cv.width = room.w * T; cv.height = room.h * T;
  const g = cv.getContext('2d');
  for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) {
    const L = room.legend[room.map[y][x]];
    if (!L) continue;
    if (L.floor && tileCv(L.floor)) g.drawImage(tileCv(L.floor), x * T, y * T);
    const tile = nightTile(swap ? swap(x, y, L.tile) : L.tile);
    if (tile && tileCv(tile)) g.drawImage(tileCv(tile), x * T, y * T);
  }
  return cv;
}

const T = ART.TILE || 16;
const SPEED = 64;          // px per second, the leader
const WANDER_SPEED = 34;   // the wanderer, visibly slower
const GAP = 16;            // px between party members in the line
const GRACE = 1.2;         // seconds after arriving/talking before a wanderer can catch you
const PAD_REST = 0.35;   // seconds after talking before a tap below the room uses things again
const SPRITE_H = ART.SPRITE_H || 24;
const GOAL_H = 46;         // the goal strip under the room
const GOAL_PULSE = 0.7;    // seconds of pulse when the goal changes

export class RoomScene {
  constructor(game, room, { spawn = null } = {}) {
    this.game = game;
    this.room = room;
    this.name = 'room';
    this.opened = new Set();
    this.leader = null;
    this.followers = [];
    this.trail = null;
    this.auto = null;
    this.grace = GRACE;
    this.staticKey = null;
    this.staticCv = null;
    // People who stand in one place and talk (ROOM.people). Solid; they never move.
    this.people = (room.people || []).map((q) => ({ ...q, dir: q.dir || 'down', home: q.dir || 'down' }));
    const sides = game.sides || {};
    // A wanderer whose fight is over: `after: 'leave'` means it is gone for good; otherwise it stays parked.
    this.npcs = (room.npcs || []).filter((n) => !(n.kind === 'wander' && (wandererGone(n, sides) || wandererDone(n, game.state.cons)))).map((n) => {
      const o = { ...n, done: false };
      if (n.kind === 'wander') {
        o.x = n.loop[0][0] * T; o.y = n.loop[0][1] * T; o.seg = 1; o.dir = 'down'; o.dist = 0;
        o.sprite = n.sprite || n.id;
        if (n.encounter && sideOver(sides, n.encounter)) o.done = true;
      } else {
        o.sprite = n.sprite || n.id; o.x = n.x * T; o.y = n.y * T; o.dir = n.dir || 'down';
      }
      return o;
    });
    // The two who weren't chosen stand at the bench spots (if this room has any). Solid; they idle in place.
    this.benched = benchSpots(room.bench, game.state.bench || []).map((q, i) => ({ ...q, home: q.dir, phase: i * 0.37 }));
    // The party arrives at the start, in a line.
    const st = game.state;
    if (st.party.length) {
      const s = spawn || room.start || { x: 0, y: 0, dir: 'down' };
      this.setLeader(st.party[0], s.x, s.y, s.dir || 'down');
      for (const id of st.party.slice(1)) this.followers.push({ id, attached: true, x: 0, y: 0, dir: 'down', d: 0 });
      this.placeFollowers();
    }
  }

  // ---- map queries ---------------------------------------------------------
  solidTile(x, y) {
    const r = this.room;
    if (x < 0 || y < 0 || x >= r.w || y >= r.h) return true;
    const L = r.legend[r.map[y][x]];
    return !L || !!L.solid;
  }
  // The benched stand still and are solid; so are parked NPCs and the room's people.
  benchAt(x, y) { return this.benched.find((q) => q.x === x && q.y === y); }
  npcAt(x, y) {
    return this.npcs.find((n) => (n.kind !== 'wander' || n.done || !this.leader) && n.sprite && tileOf(n.x) === x && tileOf(n.y) === y);
  }
  personAt(x, y) { return this.people.find((q) => q.x === x && q.y === y); }
  blocked = (x, y) => this.solidTile(x, y) || !!this.benchAt(x, y) || !!this.personAt(x, y) || !!this.npcAt(x, y);
  // An exit is open once the Con it needs is won.
  isOpen(t) { return t.kind === 'exit' && (!t.needs || !!this.game.state.cons[t.needs]); }
  thingAt(x, y) { return this.room.things.find((t) => t.tiles.some(([a, b]) => a === x && b === y)); }
  leaderTile() { return [tileOf(this.leader.x), tileOf(this.leader.y)]; }
  // A boss is beaten when its `won` Con is set (or its fight says so).
  beaten(thing) {
    if (thing.kind !== 'boss') return false;
    if (thing.won) return !!this.game.state.cons[thing.won];
    return this.game.fightWon(thing.fight);
  }
  get party() { return this.game.state.party; }

  // ---- the guide ----------------------------------------------------------------
  // What to do now: { key, text, thing } (thing: the thing to go to, or null).
  goal() {
    const g = goalOf(this.room, this.game.state.cons);
    return { ...g, text: (COPY.goals && COPY.goals[g.key]) || '', thing: g.thing ? this.room.things.find((t) => t.id === g.thing) || null : null };
  }
  // Has this thing got a marker showing right now?
  markerShown(t) { return !!t.marker && (t.kind === 'exit' ? this.isOpen(t) : !this.beaten(t)); }
  // Does a tap at view px v mean the goal? Its tiles, its marker, or within half a tile of them.
  goalHit(v) {
    const t = this.goal().thing;
    if (!t) return null;
    return hitsGoal(v, goalRects(t, { T, marker: this.markerShown(t) }), T / 2) ? t : null;
  }

  // ---- the party -----------------------------------------------------------
  setLeader(job, tx, ty, dir) {
    this.leader = { id: job, x: tx * T, y: ty * T, dir, dist: 0, moving: false };
    // Seed a trail behind the leader so followers never start stacked.
    const behind = seedPath(this.room.w, this.room.h, this.blocked, [tx, ty], dir, 3);
    const pts = [...behind].reverse().concat([[tx, ty]]);
    this.trail = new Trail(pts[0][0] * T, pts[0][1] * T, dir);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1], [x, y] = pts[i];
      this.trail.push(x * T, y * T, x !== px ? (x < px ? 'left' : 'right') : (y < py ? 'up' : 'down'));
    }
    this.trail.pts[this.trail.pts.length - 1].dir = dir;
  }

  placeFollowers() {
    this.followers.forEach((f, i) => {
      if (!f.attached) return;
      const p = this.trail.at(GAP * (i + 1));
      f.x = p.x; f.y = p.y; f.dir = p.dir; f.d = p.d;
    });
  }

  updateFollowers() {
    this.followers.forEach((f, i) => {
      const p = this.trail.at(GAP * (i + 1));
      f.x = p.x; f.y = p.y; f.dir = p.dir; f.d = p.d; f.moving = this.leader.moving;
    });
  }

  // ---- lifecycle -----------------------------------------------------------
  enter() {
    this.grace = GRACE;
    this.auto = null;
    input.release();
    // ROOM.arrive: once per run, on first arriving, before anyone can move.
    const g = this.game;
    if (this.room.arrive && g.arrived && !g.arrived.has(this.room.id)) {
      g.arrived.add(this.room.id);
      this.say(copyLines(COPY, this.room.arrive));
      // The Cons' slots fill with their names as this dialogue types them (see updateConsNames).
      if (g.consNamed && g.consNamed.size < CONS.length && g.dialogue.active) g.consIntro = { lines: g.dialogue.lines };
    }
    if (!g.consIntro) this.updateConsNames();
  }
  // The Cons' names in their slots. During an arrival dialogue a Con's name goes in (with a pop and
  // a soft tick) once the typewriter has spelled it out; otherwise, and once that dialogue is over, all of them.
  updateConsNames(now = null) {
    const g = this.game;
    if (!g.consNamed) return;
    const d = g.dialogue, intro = g.consIntro;
    const done = !intro || !d.active || d.lines !== intro.lines;
    const got = consNamed(done ? [] : intro.lines, d.i, d.shown, COPY.cons, { done });
    let tick = false;
    for (const c of got) {
      if (g.consNamed.has(c)) continue;
      g.consNamed.add(c);
      if (!done && now !== null) { g.consPop[c] = now; tick = true; }
    }
    if (tick) g.audio.stinger('good');
    if (done) g.consIntro = null;
  }
  get busy() { return this.game.dialogue.active; }

  update(dt, now = 0) {
    const g = this.game;
    g.dialogue.update(dt);
    if (g.consIntro) this.updateConsNames(now);
    // `until: <con>`: the moment that Con is won, the wanderer is gone (nothing recorded for its fight).
    if (this.npcs.some((n) => wandererDone(n, g.state.cons))) this.npcs = this.npcs.filter((n) => !wandererDone(n, g.state.cons));
    this.announceExits(dt);
    if (!this.leader) return;
    // Talking, or the screen still opening: nobody moves, and the grace period starts again after.
    if (this.busy || g.trans || g.scene !== this) { this.grace = GRACE; this.padRest = PAD_REST; this.leader.moving = false; this.updateFollowers(dt); return; }
    this.grace = Math.max(0, this.grace - dt);
    this.padRest = Math.max(0, (this.padRest || 0) - dt);
    this.updateLeader(dt);
    this.updateFollowers(dt);
    this.updateWanderers(dt);
  }

  updateLeader(dt) {
    const L = this.leader;
    const want = input.moveDir();
    if (want) this.auto = null;
    const step = SPEED * dt;
    let moved = false;
    if (want) {
      L.dir = want;
      const r = moveStep(L.x, L.y, want, step, this.blocked, T);
      moved = r.moved; L.x = r.x; L.y = r.y;
    } else if (this.auto) {
      moved = this.followPath(step);
    }
    L.moving = moved;
    if (moved) {
      L.dist += step;
      this.trail.push(L.x, L.y, L.dir);
    }
  }

  // Walk the BFS path tile by tile; then face and use.
  followPath(step) {
    const L = this.leader, a = this.auto;
    let moved = false;
    while (step > 0.0001 && a.path.length) {
      const [tx, ty] = a.path[0];
      const gx = tx * T, gy = ty * T;
      const [cx, cy] = this.leaderTile();
      let axis;
      if (tx !== cx) axis = Math.abs(L.y - gy) > 0.01 ? 'y' : 'x';
      else if (ty !== cy) axis = Math.abs(L.x - gx) > 0.01 ? 'x' : 'y';
      else axis = Math.abs(L.x - gx) > 0.01 ? 'x' : 'y';
      const diff = axis === 'x' ? gx - L.x : gy - L.y;
      if (Math.abs(diff) < 0.01) { L.x = gx; L.y = gy; a.path.shift(); continue; }
      const d = Math.min(Math.abs(diff), step);
      const dir = axis === 'x' ? (diff < 0 ? 'left' : 'right') : (diff < 0 ? 'up' : 'down');
      L.dir = dir;
      const r = moveStep(L.x, L.y, dir, d, this.blocked, T);
      if (!r.moved) { this.auto = null; return moved; }
      L.x = r.x; L.y = r.y; step -= d; moved = true;
    }
    if (!a.path.length) {
      this.auto = null;
      if (a.face) L.dir = a.face;
      if (a.then) a.then();
    }
    return moved;
  }

  updateWanderers(dt) {
    for (const n of this.npcs) {
      if (n.kind !== 'wander' || n.done) continue;
      let step = WANDER_SPEED * dt;
      while (step > 0) {
        const [tx, ty] = n.loop[n.seg % n.loop.length];
        const gx = tx * T, gy = ty * T;
        const dx = gx - n.x, dy = gy - n.y;
        if (dx === 0 && dy === 0) { n.seg = (n.seg + 1) % n.loop.length; continue; }
        const d = Math.min(step, Math.abs(dx) || Math.abs(dy));
        if (dx) { n.dir = dx < 0 ? 'left' : 'right'; n.x += Math.sign(dx) * d; } else { n.dir = dy < 0 ? 'up' : 'down'; n.y += Math.sign(dy) * d; }
        n.dist += d; step -= d;
        if (Math.abs(gx - n.x) < 1e-6) n.x = gx;
        if (Math.abs(gy - n.y) < 1e-6) n.y = gy;
      }
      // Caught: he's on a tile next to the leader and facing them.
      if (this.grace > 0 || !n.encounter) continue;
      const nx = Math.round(n.x / T), ny = Math.round(n.y / T);
      const [lx, ly] = this.leaderTile();
      const [fx, fy] = DIRS[n.dir];
      if ((nx + fx === lx && ny + fy === ly) || (nx === lx && ny === ly)) this.catch(n);
    }
  }

  catch(n) {
    n.done = true;
    this.auto = null;
    input.release();
    this.game.startEncounter(n.encounter, () => (n.after === 'leave' ? this.removeWanderer(n) : this.parkWanderer(n)));
  }
  // What the room looks like as fight `id` starts, for the fight's way in (battle.js): where the party stands,
  // who else is here, and where the enemy is. Party places are the top-left of a 16x16 cell at the feet.
  fightFrom(id) {
    const party = {};
    if (this.leader) party[this.leader.id] = { x: this.leader.x, y: this.leader.y };
    for (const f of this.followers) party[f.id] = { x: f.x, y: f.y };
    const foe = this.npcs.find((n) => n.encounter === id && n.sprite);
    const others = [
      ...this.npcs.filter((n) => n.sprite && n !== foe).map((n) => ({ id: n.sprite, x: n.x, y: n.y })),
      ...this.people.map((q) => ({ id: q.id, x: q.x * T, y: q.y * T })),
      ...this.benched.map((r) => ({ id: r.job, x: r.x * T, y: r.y * T })),
    ];
    let origin = null;
    if (foe) origin = { x: foe.x, y: foe.y - 8, w: 16, h: 24 };
    else {
      const t = this.room.things.find((q) => q.fight === id);
      if (t) { const m = markerRect(t, T); origin = { x: m.x, y: m.y, w: m.w || 16, h: m.h || 16 }; }
    }
    const swap = (x, y, tile) => {
      const thing = this.thingAt(x, y);
      return thing && thing.openTile && ((thing.kind === 'chest' && this.opened.has(thing.id)) || this.isOpen(thing)) ? thing.openTile : tile;
    };
    return { party, others, origin, swap };
  }
  // `after: 'leave'`: once its fight is over, win or timeout, it walks off for good.
  removeWanderer(n) { this.npcs = this.npcs.filter((q) => q !== n); }
  parkWanderer(n) {
    const [lx, ly] = this.leaderTile();
    const corner = n.loop.find(([x, y]) => !(x === lx && y === ly)) || n.loop[0];
    n.x = corner[0] * T; n.y = corner[1] * T; n.dir = 'down';
  }

  // ---- using things --------------------------------------------------------
  facingTile() {
    const [x, y] = this.leaderTile();
    const [dx, dy] = DIRS[this.leader.dir];
    return [x + dx, y + dy];
  }
  // Lenient: any tile in front that the leader overlaps by half a tile or more; nearer first.
  useFacing() {
    const L = this.leader;
    for (const [x, y] of facingCandidates(L.x, L.y, L.dir, T)) {
      const bq = this.benchAt(x, y);
      if (bq) return this.talkBench(bq);
      const q = this.personAt(x, y);
      if (q) return this.talkTo(q);
      const n = this.npcAt(x, y);
      if (n) return this.useNpc(n);
      const thing = this.thingAt(x, y);
      if (thing && this.useThing(thing) !== false) return true;
    }
    return false;
  }
  // Whatever is at tile x,y, used. False if there is nothing there to use.
  useAt(x, y) {
    const bq = this.benchAt(x, y);
    if (bq) return this.talkBench(bq);
    const q = this.personAt(x, y);
    if (q) return this.talkTo(q);
    const n = this.npcAt(x, y);
    if (n) return this.useNpc(n);
    const thing = this.thingAt(x, y);
    return !!thing && this.useThing(thing) !== false;
  }
  // A tap below the room (where a thumb steers): use what you're next to. What you face first,
  // then the goal if it is beside you, then anything else on the four tiles around you; the
  // leader turns to it. Nothing beside you: nothing happens.
  useNear() {
    // A tap below the room never opens the Hanukkah game (after a go the leader stands by the menorah,
    // and a tap on the panel meant for something else reopened it). Only a poke on the menorah does.
    this.nearUse = true;
    try { return this.useNearInner(); } finally { this.nearUse = false; }
  }
  useNearInner() {
    const L = this.leader;
    if (!L) return false;
    if (this.useFacing()) return true;
    const [lx, ly] = this.leaderTile();
    const goal = this.goal().thing;
    const sides = Object.keys(DIRS).filter((d) => d !== L.dir).map((d) => ({ d, x: lx + DIRS[d][0], y: ly + DIRS[d][1] }));
    const isGoal = (s) => !!goal && this.thingAt(s.x, s.y) === goal;
    sides.sort((a, b) => isGoal(b) - isGoal(a));
    const was = L.dir;
    for (const s of sides) {
      L.dir = s.d;
      if (this.useAt(s.x, s.y)) { this.auto = null; return true; }
    }
    L.dir = was;
    return false;
  }
  // A parked wanderer (the Got-a-sec guy after his fight) says his `after` line.
  useNpc(n) {
    this.faceLeader(n, tileOf(n.x), tileOf(n.y));
    const line = n.encounter && COPY[n.encounter] && COPY[n.encounter].after;
    if (n.done && line) { this.say([{ who: n.sprite, text: line }]); return true; }
    return false;
  }
  // Someone standing in the room: their face, name and line(s). They turn to you while they talk.
  talkTo(q) {
    const words = (COPY.people && COPY.people[q.id]) || {};
    const lines = Array.isArray(words.line) ? words.line : [words.line || ''];
    this.faceLeader(q, q.x, q.y);
    this.say(lines.map((text) => ({ who: q.id, text })), () => { q.dir = q.home; });
    return true;
  }
  faceLeader(o, ox, oy) {
    const [lx, ly] = this.leaderTile();
    o.dir = Math.abs(lx - ox) > Math.abs(ly - oy) ? (lx < ox ? 'left' : 'right') : (ly < oy ? 'up' : 'down');
  }
  // Someone who wasn't chosen: their face, name and bench line. They turn to you while they talk.
  talkBench(q) {
    this.faceLeader(q, q.x, q.y);
    const line = COPY.bench && COPY.bench[q.job];
    if (line) this.say([{ who: q.job, text: line }], () => { q.dir = q.home; });
    else q.dir = q.home;
    return true;
  }
  useThing(t) {
    const g = this.game, st = g.state;
    switch (t.kind) {
      case 'read': this.say(COPY[t.copy]); return true;
      case 'menorah':
        // The second poke opens HUNGRY HUNGRY HANUKKAH (only with ?hhh=1, and only until it's won); after a go, one poke.
        if (!this.nearUse && g.canHanukkah && g.canHanukkah() && (this.menorahPoked || g.hhhTried)) { this.menorahPoked = false; g.startHanukkah(); return true; }
        if (!this.nearUse) this.menorahPoked = true;
        this.flare = this.viewNow || 0; g.audio.stinger('chest'); return true;   // no words: the flames leap
      case 'chest': {
        if (this.opened.has(t.id)) { this.say(COPY.chestEmpty || ''); return true; }   // never a dead tap
        this.opened.add(t.id);
        if (!st.loot.includes(t.loot)) st.loot.push(t.loot);
        g.audio.stinger('chest');
        const name = (COPY.loot && COPY.loot[t.loot]) || t.loot;
        this.say(String(COPY.chest).replace('{loot}', name));
        return true;
      }
      case 'exit': {
        // Shows its copy until the Con it needs is won; then it rides to the next room.
        if (!t.needs || st.cons[t.needs]) { g.ride(t.to); return true; }
        this.say(COPY[t.copy]);
        return true;
      }
      case 'boss': {
        if (this.beaten(t)) return false;
        const intro = t.intro ? copyAt(COPY, t.intro) : g.fightIntro(t.fight);
        const start = () => {
          // The scene may return to the room itself; only do it if it didn't.
          if (t.scene === 'construct') g.startConstruct(() => requestAnimationFrame(() => { if (g.scene && g.scene.name === 'construct' && !g.trans) g.returnToRoom(); }));
          else g.startFight(t.fight);
        };
        const lines = Array.isArray(intro) ? intro : [intro];
        if (lines.length) this.say(lines, start); else start();
        return true;
      }
      default: return false;
    }
  }
  say(lines, onDone) {
    this.game.dialogue.open(lines || [], { onDone });
  }

  // ---- input ---------------------------------------------------------------
  onTap(p) {
    if (this.busy) { this.game.dialogue.advance(); return; }
    // Below the room: the thumb's own patch. A tap there uses whatever you're next to
    // (not for a moment after talking, so the tap that closes a line can't reopen it).
    if (!inView(p)) { if (p.y >= screen.L.viewY + screen.L.viewH && !this.padRest) this.useNear(); return; }
    this.tapAt(cssToView(p.x, p.y));
  }
  // What a tap at view px v means. The goal first: its tiles, its marker, or within half a tile
  // of them. Then a person, only on their own sprite (front-most first). Then whatever is on the tile.
  tapTarget(v) {
    const goal = this.goalHit(v);
    if (goal) return { kind: 'thing', thing: goal, goal: true };
    const ppl = [...this.benched.map((q) => ({ kind: 'bench', q })), ...this.people.map((q) => ({ kind: 'person', q }))]
      .filter((o) => nearRect(v, spriteRect(o.q.x, o.q.y, T, SPRITE_H))).sort((a, b) => b.q.y - a.q.y);
    if (ppl.length) return ppl[0];
    const tx = Math.floor(v.x / T), ty = Math.floor(v.y / T);
    const n = this.npcAt(tx, ty);
    if (n) return { kind: 'npc', n, tx, ty };
    const thing = this.thingAt(tx, ty);
    if (thing) return { kind: 'thing', thing };
    // A person's own tile is inside their sprite, so it was caught above; a tile they merely stand next to is floor.
    return { kind: 'floor', tx, ty };
  }
  // The middle of tile tx,ty (tests and keyboard-free callers).
  tapTile(tx, ty, dry = false) { return this.tapAt({ x: tx * T + T / 2, y: ty * T + T / 2 }, dry); }
  // dry: only return the path a tap would walk (for tests), don't walk it.
  tapAt(v, dry = false) {
    if (!this.leader) return false;
    const start = this.leaderTile();
    const tg = this.tapTarget(v);
    if (tg.kind !== 'floor') {
      const targets = tg.kind === 'thing' ? tg.thing.tiles : tg.kind === 'npc' ? [[tg.tx, tg.ty]] : [[tg.q.x, tg.q.y]];
      const plan = approach(this.room.w, this.room.h, this.blocked, start, targets);
      if (dry) return plan ? plan.path : null;
      if (!plan) return false;
      const use = tg.kind === 'thing' ? () => this.useThing(tg.thing) : tg.kind === 'npc' ? () => this.useNpc(tg.n)
        : tg.kind === 'bench' ? () => this.talkBench(tg.q) : () => this.talkTo(tg.q);
      this.auto = { path: plan.path, face: plan.face, then: use, target: tg.kind === 'thing' ? tg.thing.id : tg.kind };
      return true;
    }
    const { tx, ty } = tg;
    if (this.blocked(tx, ty)) return dry ? null : false;
    const path = bfs(this.room.w, this.room.h, this.blocked, start, [[tx, ty]]);
    if (dry) return path;
    if (path) this.auto = { path, face: null, then: null, target: null };
    return !!path;
  }
  onKey(k) {
    if (this.busy) { if (k === 'use') this.game.dialogue.advance(); return; }
    if (k === 'use' && this.leader) this.useFacing();
  }

  // ---- drawing -------------------------------------------------------------
  staticLayer() {
    const open = this.room.things.filter((t) => this.isOpen(t)).map((t) => t.id);
    const key = [...this.opened].sort().join(',') + '|' + open.join(',');
    if (this.staticCv && this.staticKey === key) return this.staticCv;
    this.staticCv = roomCanvas(this.room, (x, y, tile) => {
      const thing = this.thingAt(x, y);
      if (thing && thing.openTile && ((thing.kind === 'chest' && this.opened.has(thing.id)) || this.isOpen(thing))) return thing.openTile;
      return tile;
    });
    this.staticKey = key;
    return this.staticCv;
  }

  // An open exit: a soft pool of light on the floor in front, and a flash when it first opens.
  drawExitLight(v, now) {
    for (const t of this.room.things) {
      if (!this.isOpen(t)) continue;
      for (const [x, y] of t.tiles) {
        const cx = x * T + 8, cy = (y + 1) * T + 6;
        const g = v.createRadialGradient(cx, cy, 1, cx, cy, 14);
        g.addColorStop(0, 'rgba(255, 236, 170, 0.55)');
        g.addColorStop(1, 'rgba(255, 236, 170, 0)');
        v.fillStyle = g;
        v.fillRect(cx - 16, cy - 10, 32, 20);
        if (this.exitFlash > 0) {
          const k = reducedMotion() ? 0.35 : Math.abs(Math.sin(this.exitFlash * Math.PI * 2)) * 0.8;
          v.globalAlpha = k; v.fillStyle = '#ffffff'; v.fillRect(x * T, y * T, T, T); v.globalAlpha = 1;
        }
      }
    }
  }

  // The way forward announces itself: the first time the room is on screen with an exit newly
  // open (and nothing else going on), a ding and a flash on the doors.
  announceExits(dt) {
    if (!this.announced) this.announced = new Set();
    this.exitFlash = Math.max(0, (this.exitFlash || 0) - dt);
    if (this.busy || this.game.trans || this.game.scene !== this) return;
    for (const t of this.room.things) {
      if (!this.isOpen(t) || this.announced.has(t.id)) continue;
      this.announced.add(t.id);
      this.game.audio.stinger('chest');
      this.exitFlash = 1;
    }
  }

  // A thing with showsCard draws the live card, tiny, inside its tiles.
  drawScreens(v, now) {
    for (const t of this.room.things) {
      if (!t.showsCard || !this.game.state.card.bg) continue;
      const xs = t.tiles.map(([x]) => x), ys = t.tiles.map(([, y]) => y);
      const x0 = Math.min(...xs) * T, y0 = Math.min(...ys) * T;
      const w = (Math.max(...xs) + 1) * T - x0, h = (Math.max(...ys) + 1) * T - y0;
      if (!this.cardCv) { this.cardCv = document.createElement('canvas'); this.cardCv.width = 160; this.cardCv.height = 112; }
      const g = this.cardCv.getContext('2d');
      g.clearRect(0, 0, 160, 112);
      drawCardArt(g, this.game.state, 0, 0, 1, now);
      const th = h - 4, tw = Math.round(th * 160 / 112);
      v.imageSmoothingEnabled = true;
      v.drawImage(this.cardCv, Math.round(x0 + (w - tw) / 2), y0 + 2, tw, th);
      v.imageSmoothingEnabled = false;
    }
  }

  drawView(v, now) {
    this.viewNow = now;
    v.fillStyle = C.ink; v.fillRect(0, 0, VIEW_W, this.room.h * T);
    v.drawImage(this.staticLayer(), 0, 0);
    if (isLightsOut(this.room, this.game.state)) drawLightsOut(v, this.room, now);
    else {
      // In a lit room the menorah's flames flicker quietly; for a moment after it is used, they leap.
      const since = this.flare != null ? now - this.flare : 99;
      drawMenorahGlow(v, this.room, now, since >= 0 && since < 1.4 ? 0.5 + 1.6 * (1 - since / 1.4) : 0.5);
    }
    this.drawScreens(v, now);
    this.drawExitLight(v, now);
    const ents = [];
    for (const n of this.npcs) if (n.sprite) ents.push({ id: n.sprite, x: n.x, y: n.y, dir: n.dir, frame: n.kind === 'wander' && !n.done && this.leader ? Math.floor(n.dist / 8) % 2 : 0, z: 0 });
    for (const q of this.people) ents.push({ id: q.id, x: q.x * T, y: q.y * T, dir: q.dir, frame: 0, z: 0 });
    // The two who weren't chosen idle in place, out of phase.
    for (const r of this.benched) {
      const ph = now * 1.6 + r.phase * 5;
      ents.push({ id: r.job, x: r.x * T, y: r.y * T - (Math.floor(ph) % 2 === 0 ? 1 : 0), dir: r.dir || 'down', frame: Math.floor(ph / 2) % 2, z: 0 });
    }
    this.followers.forEach((f) => ents.push({ id: f.id, x: f.x, y: f.y, dir: f.dir, frame: f.moving ? Math.floor(f.d / 8) % 2 : 0, z: 1 }));
    const L = this.leader;
    if (L) ents.push({ id: L.id, x: L.x, y: L.y, dir: L.dir, frame: L.moving ? Math.floor(L.dist / 8) % 2 : 0, z: 2 });
    ents.sort((a, b) => a.y - b.y || a.z - b.z);
    for (const e of ents) { const cv = spriteCv(e.id, e.dir, e.frame); v.drawImage(cv, Math.round(e.x), Math.round(e.y) - (cv.height - T)); } // anchored by the feet
    // A boss or an open exit: its marker bobs over it, above whoever walks past.
    this.markerAt = {};
    for (const t of this.room.things) {
      if (!t.marker) continue;
      if (t.kind === 'exit' ? !this.isOpen(t) : this.beaten(t)) continue;
      const m = markerRect(t, T);
      const cx = m.x, cy = m.y + Math.round(Math.sin(now * 3) * 2);
      const ic = iconCv(t.marker);
      if (ic) { v.drawImage(ic, Math.round(cx), cy); this.markerAt[t.id] = { icon: t.marker, x: Math.round(cx), y: cy }; }
    }
  }

  // ---- the panel ---------------------------------------------------------------
  draw(now) {
    const { ctx, L } = screen;
    this.drawView(screen.vctx, now);
    presentView();
    const pad = 8, g = this.game;
    const X = L.panelX + pad, W = L.panelW - pad * 2;
    // The Cons block sits at the bottom of the panel; the goal line and dialogue use the space above.
    const blockH = consBlockHeight(Math.floor(L.panelH * 0.42));
    const blockY = L.panelY + L.panelH - pad - blockH;
    const topY = L.panelY + pad, room = blockY - pad - topY;
    const R = { goal: null, cons: null, dialogue: null, choices: null };
    // Sized to its text. A choice needs its buttons too; if that won't fit above the Cons,
    // the Cons step aside for the moment rather than peek out from under it.
    let maxH = 0, showCons = true;
    if (g.dialogue.active) {
      maxH = g.dialogue.choosing ? Math.min(176, Math.max(room - 88, 136)) : Math.max(room, 136);
      const need = g.dialogue.measure(ctx, W, maxH) + (g.dialogue.choosing ? 88 : 0);
      showCons = need <= room;
    }
    if (showCons) {
      if (g.consIntro) this.updateConsNames(now); // a tap may have just finished the line
      drawCard(ctx, X, blockY, W, blockH, g.state, now, { current: this.room.con, ready: !g.trans && g.scene === this, named: g.consNamed, pops: g.consPop });
      R.cons = { x: X, y: blockY, w: W, h: blockH };
    }
    if (g.dialogue.active) {
      const h = g.dialogue.draw(ctx, X, topY, W, maxH, now);
      R.dialogue = { x: X, y: topY, w: W, h };
      if (g.dialogue.choosing) {
        g.dialogue.drawChoices(ctx, X, topY + h + 12, W, 76);
        R.choices = { x: X, y: topY + h + 12, w: W, h: 76 };
      }
    } else {
      R.goal = this.drawGoal(ctx, X, topY, W, now);
    }
    this.panelRects = R;
  }

  // The goal line: one short line in gold caps, in a strip directly under the room. It pulses when it changes.
  drawGoal(ctx, x, y, w, now) {
    const goal = this.goal();
    if (!goal.text) return null;
    const at = audio.now();
    if (!this.goalShown || this.goalShown.text !== goal.text) this.goalShown = { text: goal.text, t: at };
    const k = reducedMotion() ? 1 : Math.min(1, (at - this.goalShown.t) / GOAL_PULSE);
    const grow = k < 1 ? Math.round(Math.sin(k * Math.PI) * 4) : 0;
    const h = GOAL_H, bx = Math.round(x - grow), by = Math.round(y - grow / 2), bw = Math.round(w + grow * 2), bh = h + grow;
    ctx.fillStyle = C.ink; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = C.yellow; ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
    ctx.fillStyle = '#211c12'; ctx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);
    if (k < 1) { ctx.globalAlpha = (1 - k) * 0.55; ctx.fillStyle = C.yellow; ctx.fillRect(bx + 4, by + 4, bw - 8, bh - 8); ctx.globalAlpha = 1; }
    // A small copy of the room's arrow on each side, then the words.
    const ic = iconCv('arrow'), side = 30;
    const f = fitText(ctx, goal.text, w - side * 2 - 8, h - 10, 22, 15, 1.1, 1);
    const ty = Math.round(y + h / 2);
    text(ctx, goal.text, x + w / 2, ty, { px: f.px, color: C.yellow, align: 'center', base: 'middle' });
    if (ic) for (const ax of [x + 9, x + w - 9 - 16]) blit(ctx, ic, ax, Math.round(ty - 8), 1);
    return { x, y, w, h, text: goal.text, px: f.px, lines: f.lines.length, pulse: k < 1, changedAt: this.goalShown.t };
  }

  // For tests.
  debugInfo() {
    return {
      leader: this.leader ? { ...this.leader, tile: this.leaderTile() } : null,
      followers: this.followers.map((f) => ({ id: f.id, x: f.x, y: f.y, dir: f.dir, attached: f.attached })),
      bench: this.benched.map((q) => ({ job: q.job, x: q.x, y: q.y, dir: q.dir })),
      npcs: this.npcs.map((n) => ({ id: n.id, kind: n.kind, sprite: n.sprite, encounter: n.encounter || null, after: n.after || null, until: n.until || null, x: n.x, y: n.y, dir: n.dir, done: n.done, seg: n.seg, loop: n.loop || null, tile: [Math.round(n.x / T), Math.round(n.y / T)] })),
      people: this.people.map((q) => ({ id: q.id, x: q.x, y: q.y, dir: q.dir })),
      sides: { ...(this.game.sides || {}) },
      markerAt: { ...(this.markerAt || {}) },
      grace: this.grace,
      opened: [...this.opened],
      auto: !!this.auto, autoTarget: this.auto ? this.auto.target || null : null,
      goal: (() => { const g = this.goal(); return { key: g.key, text: g.text, thing: g.thing ? g.thing.id : null }; })(),
      panel: this.panelRects || null,
    };
  }
  warp(x, y, dir) {
    if (!this.leader) return;
    this.leader.x = x * T; this.leader.y = y * T;
    if (dir) this.leader.dir = dir;
    this.auto = null;
    // Re-seed the line behind the new spot so nobody stacks.
    const id = this.leader.id;
    this.setLeader(id, x, y, this.leader.dir);
    this.placeFollowers();
  }
}
