// The generic room scene. Any ROOM data file works: nothing here knows about the bullpen.
// A room with `recruits` starts with no player: tap one to be them, then gather the rest.
// A room without `recruits` spawns the existing party at ROOM.start (or a passed-in spawn).
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { input } from './input.js';
import { DIRS, approach, bfs, moveStep, tileOf, Trail, seedPath, partyStatus, cycle, copyAt, facingCandidates, wandererGone, wandererDone, sideOver } from './logic.js';
import { screen, VIEW_W, C, tileCv, spriteCv, iconCv, cssToView, inView, presentView, text, reducedMotion, fitText, font, face } from './render.js';
import { drawCard, consBlockHeight } from './card.js';
import { drawCardArt } from './cardview.js';
import { audio } from './audio.js';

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
  for (let i = 0, x = 4; x < room.w * T; i++, x += 8) {
    const sag = Math.round(Math.abs(Math.sin((x / 24) * Math.PI)) * 2);
    const col = ART.PALETTE[BULBS[i % BULBS.length]] || '#f2c14e';
    const on = still || (i + beat) % 2 === 0;
    if (on) { v.globalAlpha = 0.28; v.fillStyle = col; v.fillRect(x - 2, y + sag, 5, 5); v.globalAlpha = 1; }
    v.fillStyle = on ? col : '#3a3550';
    v.fillRect(x - 1, y + sag + 1, 3, 3);
    if (on) { v.fillStyle = '#ffffff'; v.fillRect(x - 1, y + sag + 1, 1, 1); }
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
    const tile = swap ? swap(x, y, L.tile) : L.tile;
    if (tile && tileCv(tile)) g.drawImage(tileCv(tile), x * T, y * T);
  }
  return cv;
}

const T = ART.TILE || 16;
const SPEED = 64;          // px per second, the leader
const JOIN_SPEED = 96;     // a new member walking into the line
const WANDER_SPEED = 34;   // the wanderer, visibly slower
const GAP = 16;            // px between party members in the line
const GRACE = 1.2;         // seconds after picking/talking before a wanderer can catch you
const SPRITE_H = ART.SPRITE_H || 24;
const POP = 0.22;          // a slot's pop, starting on the beat after the face drops in
const SHINE = 0.5;         // the done shine across the four slots
const DONE_LEN = 1.1;      // from the beat after the team is full until the slots clear
const SLOT_GAP_Y = 8;
// A party slot at portrait scale sc: frame b, padding p around the 32*sc face, gap between slots.
const slotSize = (sc) => { const b = sc === 2 ? 3 : 2, p = b + (sc === 2 ? 1 : 0), w = 32 * sc + p * 2; return { w, h: w, b, p, gap: sc === 2 ? 12 : 8 }; };

export class RoomScene {
  constructor(game, room, { spawn = null } = {}) {
    this.game = game;
    this.room = room;
    this.name = 'room';
    this.opened = new Set();
    this.partySize = room.partySize || 0;
    this.recruits = (room.recruits || []).map((r, i) => ({ ...r, i, status: 'idle', phase: i * 0.37 }));
    this.pickOrder = this.recruits.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    this.pickIdx = 0;
    this.leader = null;
    this.followers = [];
    this.trail = null;
    this.auto = null;
    this.grace = GRACE;
    this.flourish = null;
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
    // Arriving with a party already (later rooms, or a test skip).
    const st = game.state;
    if (st.party.length) {
      if (this.recruits.length) {
        const lead = this.recruits.find((r) => r.job === st.party[0]) || this.recruits[0];
        for (const r of this.recruits) if (st.party.includes(r.job)) r.status = 'party';
        this.setLeader(st.party[0], lead.x, lead.y, lead.dir || 'down');
        for (const id of st.party.slice(1)) this.followers.push({ id, attached: true, x: 0, y: 0, dir: 'down', d: 0 });
        this.checkFull();
      } else {
        const s = spawn || room.start || { x: 0, y: 0, dir: 'down' };
        this.setLeader(st.party[0], s.x, s.y, s.dir || 'down');
        for (const id of st.party.slice(1)) this.followers.push({ id, attached: true, x: 0, y: 0, dir: 'down', d: 0 });
      }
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
  // Recruits not in the party stand still and are solid; so are parked NPCs.
  recruitAt(x, y) { return this.recruits.find((r) => r.status !== 'party' && r.x === x && r.y === y); }
  npcAt(x, y) {
    return this.npcs.find((n) => (n.kind !== 'wander' || n.done || !this.leader) && n.sprite && tileOf(n.x) === x && tileOf(n.y) === y);
  }
  personAt(x, y) { return this.people.find((q) => q.x === x && q.y === y); }
  blocked = (x, y) => this.solidTile(x, y) || !!this.recruitAt(x, y) || !!this.personAt(x, y) || !!this.npcAt(x, y);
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
  get picking() { return !this.leader && this.recruits.length > 0; }
  get gathering() { return !!this.leader && this.partySize > 0 && this.party.length < this.partySize; }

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

  // "Is this you?" A face, a name, a line, then NOT ME / THAT'S ME.
  askPick(r) {
    if (!this.picking || this.busy) return false;
    const job = COPY.jobs[r.job] || {};
    this.asking = r;
    this.say([{ who: r.job, text: job.line || '', choices: [
      { id: 'notMe', text: COPY.choose.notMe }, { id: 'me', text: COPY.choose.me }] }],
    (id) => { this.asking = null; if (id === 'me') this.pick(r); });
    return true;
  }

  pick(r) {
    if (!this.picking) return false;
    r.status = 'party';
    this.game.state.party = [r.job];
    this.setLeader(r.job, r.x, r.y, r.dir || 'down');
    this.grace = GRACE;
    this.flourish = { x: r.x * T + 8, y: r.y * T + 8, t: 0 };
    this.markFilled(0);
    this.game.audio.stinger('good');
    return true;
  }

  join(r) {
    if (r.status !== 'idle' || !this.gathering) return false;
    r.status = 'party';
    this.party.push(r.job);
    this.followers.push({ id: r.job, attached: false, x: r.x * T, y: r.y * T, dir: r.dir || 'down', d: 0, dist: 0 });
    this.markFilled(this.party.length - 1);
    this.game.audio.stinger('chest');
    this.checkFull();
    if (this.party.length >= this.partySize) { const t = audio.now(); this.fullAt = { t, beat: audio.beats(t).next.t }; }
    return true;
  }
  // A face drops into its slot now; the pop lands on the next beat.
  markFilled(i) {
    const t = audio.now();
    if (!this.slotFill) this.slotFill = [];
    this.slotFill[i] = { t, beat: audio.beats(t).next.t };
  }

  checkFull() {
    const s = partyStatus(this.recruits, this.party, this.partySize);
    if (!s.full) return;
    for (const r of this.recruits) if (r.status === 'idle') r.status = 'bench';
    this.game.state.bench = s.bench.slice(0, 2);
  }

  placeFollowers() {
    this.followers.forEach((f, i) => {
      if (!f.attached) return;
      const p = this.trail.at(GAP * (i + 1));
      f.x = p.x; f.y = p.y; f.dir = p.dir; f.d = p.d;
    });
  }

  updateFollowers(dt) {
    this.followers.forEach((f, i) => {
      const p = this.trail.at(GAP * (i + 1));
      if (f.attached) { f.x = p.x; f.y = p.y; f.dir = p.dir; f.d = p.d; f.moving = this.leader.moving; return; }
      // Walk from where they stood into the line.
      const dx = p.x - f.x, dy = p.y - f.y, dist = Math.hypot(dx, dy);
      const step = JOIN_SPEED * dt;
      if (dist <= step + 0.5) { f.attached = true; f.x = p.x; f.y = p.y; f.dir = p.dir; f.d = p.d; return; }
      f.x += (dx / dist) * step; f.y += (dy / dist) * step;
      f.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      f.dist += step; f.moving = true; f.d = f.dist;
    });
  }

  // ---- lifecycle -----------------------------------------------------------
  enter() {
    this.grace = GRACE;
    this.auto = null;
    input.release();
  }
  get busy() { return this.game.dialogue.active; }

  update(dt) {
    const g = this.game;
    g.dialogue.update(dt);
    // `until: <con>`: the moment that Con is won, the wanderer is gone (nothing recorded for its fight).
    if (this.npcs.some((n) => wandererDone(n, g.state.cons))) this.npcs = this.npcs.filter((n) => !wandererDone(n, g.state.cons));
    this.announceExits(dt);
    if (this.flourish) { this.flourish.t += dt; if (this.flourish.t > 0.6) this.flourish = null; }
    if (!this.leader) return;
    // Talking, or the screen still opening: nobody moves, and the grace period starts again after.
    if (this.busy || g.trans || g.scene !== this) { this.grace = GRACE; this.leader.moving = false; this.updateFollowers(dt); return; }
    this.grace = Math.max(0, this.grace - dt);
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
      const r = this.recruitAt(x, y);
      if (r) return this.useRecruit(r);
      const q = this.personAt(x, y);
      if (q) return this.talkTo(q);
      const n = this.npcAt(x, y);
      if (n) return this.useNpc(n);
      const thing = this.thingAt(x, y);
      if (thing && this.useThing(thing) !== false) return true;
    }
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
  useRecruit(r) {
    this.faceLeader(r, r.x, r.y);
    if (r.status === 'idle' && this.gathering) {
      const job = COPY.jobs[r.job] || {};
      this.asking = r;
      this.say([{ who: r.job, text: job.line || '', choices: [
        { id: 'notNow', text: COPY.choose.notNow }, { id: 'join', text: COPY.choose.join }] }],
      (id) => { this.asking = null; if (id === 'join') this.join(r); });
      return true;
    }
    if (r.status === 'bench' || r.status === 'idle') {
      if (COPY.bench[r.job]) this.say([{ who: r.job, text: COPY.bench[r.job] }]);
      return true;
    }
    return false;
  }
  useThing(t) {
    const g = this.game, st = g.state;
    switch (t.kind) {
      case 'read': this.say(COPY[t.copy]); return true;
      case 'chest': {
        if (this.opened.has(t.id)) return false;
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
        if (this.partySize && this.party.length < this.partySize) { this.say(COPY.needFour); return true; }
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
    if (!inView(p)) return;
    const v = cssToView(p.x, p.y);
    this.tapTile(Math.floor(v.x / T), Math.floor(v.y / T));
  }
  // dry: only return the path a tap would walk (for tests), don't walk it.
  tapTile(tx, ty, dry = false) {
    if (this.picking) {
      if (dry) return null;
      const r = this.recruitAt(tx, ty);
      return r ? this.askPick(r) : false;
    }
    if (!this.leader) return false;
    const start = this.leaderTile();
    const r = this.recruitAt(tx, ty);
    const q = !r && this.personAt(tx, ty);
    const n = !r && !q && this.npcAt(tx, ty);
    const thing = !r && !q && !n && this.thingAt(tx, ty);
    if (r || q || n || thing) {
      const targets = r || q || n ? [[tx, ty]] : thing.tiles;
      const plan = approach(this.room.w, this.room.h, this.blocked, start, targets);
      if (dry) return plan ? plan.path : null;
      if (!plan) return false;
      this.auto = { path: plan.path, face: plan.face, then: () => (r ? this.useRecruit(r) : q ? this.talkTo(q) : n ? this.useNpc(n) : this.useThing(thing)) };
      return true;
    }
    if (this.blocked(tx, ty)) return dry ? null : false;
    const path = bfs(this.room.w, this.room.h, this.blocked, start, [[tx, ty]]);
    if (dry) return path;
    if (path) this.auto = { path, face: null, then: null };
    return !!path;
  }
  onKey(k) {
    if (this.busy) { if (k === 'use') this.game.dialogue.advance(); return; }
    if (this.picking) {
      this.keyed = true;
      const n = this.pickOrder.length;
      if (k === 'left' || k === 'up') this.pickIdx = cycle(this.pickIdx, -1, n);
      else if (k === 'right' || k === 'down') this.pickIdx = cycle(this.pickIdx, 1, n);
      else if (k === 'use') this.askPick(this.pickOrder[this.pickIdx]);
      return;
    }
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
    v.fillStyle = C.ink; v.fillRect(0, 0, VIEW_W, this.room.h * T);
    v.drawImage(this.staticLayer(), 0, 0);
    if (isLightsOut(this.room, this.game.state)) drawLightsOut(v, this.room, now);
    this.drawScreens(v, now);
    this.drawExitLight(v, now);
    const ents = [];
    for (const n of this.npcs) if (n.sprite) ents.push({ id: n.sprite, x: n.x, y: n.y, dir: n.dir, frame: n.kind === 'wander' && !n.done && this.leader ? Math.floor(n.dist / 8) % 2 : 0, z: 0 });
    for (const q of this.people) ents.push({ id: q.id, x: q.x * T, y: q.y * T, dir: q.dir, frame: 0, z: 0 });
    // Recruits not in the party idle in place, out of phase, so they read as tappable.
    for (const r of this.recruits) {
      if (r.status === 'party') continue;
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
      const xs = t.tiles.map(([x]) => x), ys = t.tiles.map(([, y]) => y);
      const cx = ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * T - 8;
      const cy = Math.min(...ys) * T - 10 + Math.round(Math.sin(now * 3) * 2);
      const ic = iconCv(t.marker);
      if (ic) { v.drawImage(ic, Math.round(cx), cy); this.markerAt[t.id] = { icon: t.marker, x: Math.round(cx), y: cy }; }
    }

    // Who can still be picked: a small chevron bobbing on the beat over each head. The one in focus
    // (keyboard pick, or whoever is being asked) gets the bigger chevron instead, never both.
    this.markers = this.drawMarkers(v);
    // Pick flourish: a ring opening out from the new leader.
    if (this.flourish) {
      const f = this.flourish, p = f.t / 0.6;
      v.strokeStyle = C.yellow; v.lineWidth = 2; v.globalAlpha = 1 - p;
      v.beginPath(); v.arc(f.x, f.y, 6 + p * 22, 0, Math.PI * 2); v.stroke();
      if (!reducedMotion() && p < 0.25) { v.fillStyle = '#ffffff'; v.globalAlpha = (0.25 - p) * 1.6; v.fillRect(0, 0, VIEW_W, this.room.h * T); }
      v.globalAlpha = 1;
    }
  }

  // ---- recruit markers -------------------------------------------------------
  // Everyone who can still be chosen: all six while picking, the idle ones while gathering.
  pickable() {
    if (!this.picking && !this.gathering) return [];
    return this.recruits.filter((r) => r.status === 'idle');
  }
  // Returns what it drew, in view px (for tests).
  drawMarkers(v) {
    const focus = this.asking || (this.picking && this.keyed ? this.pickOrder[this.pickIdx] : null);
    const list = this.pickable();
    if (focus && !list.includes(focus)) list.push(focus);
    const still = reducedMotion();
    const bob = still ? 0 : (audio.phase(audio.now()) < 0.45 ? -1 : 0); // hops up on each beat
    const out = [];
    for (const r of list) {
      const cx = r.x * T + 8, head = r.y * T - (SPRITE_H - T);
      const big = r === focus;
      // widths of each row, top to bottom; an ink shadow one pixel under for contrast on any floor
      const rows = big ? [9, 9, 7, 5, 3, 1] : [7, 5, 3, 1];
      const top = head - rows.length - (big ? 4 : 3) + bob;
      v.fillStyle = C.ink;
      rows.forEach((w, k) => v.fillRect(cx - (w >> 1), top + k + 1, w, 1));
      v.fillStyle = C.yellow;
      rows.forEach((w, k) => v.fillRect(cx - (w >> 1), top + k, w, 1));
      out.push({ job: r.job, x: cx - (rows[0] >> 1), y: top, w: rows[0], h: rows.length + 1, big });
    }
    return out;
  }

  // ---- the panel ---------------------------------------------------------------
  draw(now) {
    const { ctx, L } = screen;
    this.drawView(screen.vctx, now);
    presentView();
    const pad = 8, g = this.game;
    const X = L.panelX + pad, W = L.panelW - pad * 2;
    const at = audio.now();
    // The Cons block sits at the bottom of the panel; dialogue and prompts use the space above.
    const blockH = consBlockHeight(Math.floor(L.panelH * 0.42));
    const blockY = L.panelY + L.panelH - pad - blockH;
    const topY = L.panelY + pad, room = blockY - pad - topY, bottom = L.panelY + L.panelH - pad;
    const done = this.doneBeat(at);
    const slots = this.picking || this.gathering || done;
    const small = slotSize(1), big = slotSize(2);
    const R = { prompt: null, slots: [], slotScale: 0, cons: null, dialogue: null, choices: null };
    // Sized to its text. A choice needs its buttons too; if that won't fit above the Cons,
    // the Cons step aside for the moment rather than peek out from under it.
    let need = 0, maxH = 0, showCons = true, slotY = null;
    if (g.dialogue.active) {
      const reserve = slots ? small.h + SLOT_GAP_Y : 0;
      maxH = g.dialogue.choosing ? Math.min(176, Math.max(room - 88, 136)) : Math.max(room - reserve, 136);
      need = g.dialogue.measure(ctx, W, maxH) + (g.dialogue.choosing ? 88 : 0);
      showCons = need <= room;
      if (slots) {
        // The count stays on screen while you choose: small slots just under the dialogue.
        // If they won't fit above the Cons, the Cons step aside (they are still empty while gathering).
        slotY = topY + need + SLOT_GAP_Y;
        if (slotY + small.h > blockY - pad) showCons = false;
        if (slotY + small.h > bottom) slotY = null;
      }
    }
    if (showCons) {
      drawCard(ctx, X, blockY, W, blockH, g.state, now, { current: this.room.con, ready: !g.trans && g.scene === this });
      R.cons = { x: X, y: blockY, w: W, h: blockH };
    }
    if (g.dialogue.active) {
      const h = g.dialogue.draw(ctx, X, topY, W, maxH, now);
      R.dialogue = { x: X, y: topY, w: W, h };
      if (g.dialogue.choosing) {
        g.dialogue.drawChoices(ctx, X, topY + h + 12, W, 76);
        R.choices = { x: X, y: topY + h + 12, w: W, h: 76 };
      }
      if (slotY !== null) { R.slots = this.drawSlots(ctx, L.panelX + L.panelW / 2, slotY, 1, at, done); R.slotScale = 1; }
    } else if (slots) {
      // The prompt is the headline, the four slots under it, the pair centred above the Cons.
      const prompt = this.picking ? COPY.pickYou : this.gathering ? COPY.gather : null;
      const f = fitText(ctx, prompt || '', W, 44, 30, 20, 1.2, 1);
      const pH = prompt ? Math.round(f.px * 1.2) : 0, gapP = prompt ? 14 : 0;
      const sc = pH + gapP + big.h <= room ? 2 : 1, sz = sc === 2 ? big : small;
      const y0 = Math.round(topY + Math.max(0, (room - (pH + gapP + sz.h)) / 2));
      if (prompt) {
        text(ctx, prompt, L.panelX + L.panelW / 2, y0, { px: f.px, align: 'center' });
        ctx.font = font(f.px);
        const tw = ctx.measureText(prompt).width;
        R.prompt = { x: L.panelX + L.panelW / 2 - tw / 2, y: y0, w: tw, h: pH, px: f.px, text: prompt };
      }
      R.slots = this.drawSlots(ctx, L.panelX + L.panelW / 2, y0 + pH + gapP, sc, at, done);
      R.slotScale = sc;
    }
    this.panelRects = R;
  }

  // The full party lands: a shine across the slots on the next beat, then the panel clears.
  doneBeat(at) {
    if (!this.fullAt) return null;
    const end = reducedMotion() ? this.fullAt.t + 1.2 : this.fullAt.beat + DONE_LEN;
    if (at > end) { this.fullAt = null; return null; }
    return this.fullAt;
  }

  // Four framed slots centred on cx, top at y. Portraits at a whole-number scale (32px x sc).
  drawSlots(ctx, cx, y, sc, at, done) {
    const n = this.partySize || 4, sz = slotSize(sc);
    const w = n * sz.w + (n - 1) * sz.gap, x0 = Math.round(cx - w / 2);
    const still = reducedMotion();
    const ph = audio.phase(at);
    const out = [];
    const shineK = done && !still ? (at - done.beat) / SHINE : -1;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (sz.w + sz.gap);
      const job = this.party[i] || null;
      out.push({ x, y, w: sz.w, h: sz.h, job });
      if (!job) {
        const next = i === this.party.length;
        ctx.fillStyle = C.ink; ctx.fillRect(x, y, sz.w, sz.h);
        ctx.setLineDash(sc === 2 ? [6, 4] : [4, 3]); ctx.lineWidth = 2;
        if (next) {
          // the next one to fill breathes on the beat
          const k = still ? 0.8 : 0.4 + 0.6 * (1 - ph) * (1 - ph);
          ctx.globalAlpha = k * 0.18; ctx.fillStyle = C.yellow; ctx.fillRect(x + 2, y + 2, sz.w - 4, sz.h - 4);
          ctx.globalAlpha = k; ctx.strokeStyle = C.yellow;
        } else { ctx.globalAlpha = 0.7; ctx.strokeStyle = C.slate; }
        ctx.strokeRect(x + 1, y + 1, sz.w - 2, sz.h - 2);
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        continue;
      }
      // Filled: the portrait, framed. You (slot 1) in gold; everyone in gold once the team is full.
      const fill = this.slotFill && this.slotFill[i];
      const pk = fill && !still ? (at - fill.beat) / POP : -1;
      const grow = pk >= 0 && pk < 1 ? Math.round(Math.sin(pk * Math.PI) * (sc === 2 ? 4 : 2)) : 0;
      const gold = i === 0 || !!done;
      ctx.fillStyle = C.ink; ctx.fillRect(x - grow, y - grow, sz.w + grow * 2, sz.h + grow * 2);
      ctx.fillStyle = gold ? C.yellow : C.white; ctx.fillRect(x - grow, y - grow, sz.w + grow * 2, sz.h + grow * 2);
      ctx.fillStyle = '#1f2754'; ctx.fillRect(x + sz.b, y + sz.b, sz.w - sz.b * 2, sz.h - sz.b * 2);
      face(ctx, job, x + sz.p, y + sz.p, 32 * sc);
      if (pk >= 0 && pk < 1) { ctx.globalAlpha = (1 - pk) * 0.6; ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, sz.w, sz.h); ctx.globalAlpha = 1; }
    }
    // The done beat: a bright band sweeps left to right across all four.
    if (shineK >= 0 && shineK < 1) {
      ctx.save();
      ctx.beginPath(); for (const s of out) ctx.rect(s.x, s.y, s.w, s.h); ctx.clip();
      const bx = x0 - 40 + shineK * (w + 80);
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + 22, y); ctx.lineTo(bx + 22 - sz.h * 0.5, y + sz.h); ctx.lineTo(bx - sz.h * 0.5, y + sz.h); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    return out;
  }

  // For tests.
  debugInfo() {
    return {
      leader: this.leader ? { ...this.leader, tile: this.leaderTile() } : null,
      followers: this.followers.map((f) => ({ id: f.id, x: f.x, y: f.y, dir: f.dir, attached: f.attached })),
      recruits: this.recruits.map((r) => ({ job: r.job, x: r.x, y: r.y, status: r.status })),
      npcs: this.npcs.map((n) => ({ id: n.id, kind: n.kind, sprite: n.sprite, encounter: n.encounter || null, after: n.after || null, until: n.until || null, x: n.x, y: n.y, dir: n.dir, done: n.done, seg: n.seg, loop: n.loop || null, tile: [Math.round(n.x / T), Math.round(n.y / T)] })),
      people: this.people.map((q) => ({ id: q.id, x: q.x, y: q.y, dir: q.dir })),
      sides: { ...(this.game.sides || {}) },
      markerAt: { ...(this.markerAt || {}) },
      grace: this.grace,
      opened: [...this.opened],
      auto: !!this.auto,
      picking: this.picking, gathering: this.gathering,
      markers: (this.markers || []).map((m) => ({ ...m })),
      panel: this.panelRects || null,
      done: !!this.fullAt, doneBeat: this.fullAt ? this.fullAt.beat : null,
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
