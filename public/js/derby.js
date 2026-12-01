// The Office Chair Derby: the hallway between the studio and the boardroom (public/data/derby.js).
// Arrive in the dark with the holiday lights up, the Intern asks, and either it's straight on to the
// boardroom or a race: the name, the count on the beat, then tap to kick, swipe to change lane.
// The rules of the race are in logic-derby.js; this scene runs the steps and draws them.
// Contract: new DerbyScene(game, after). after() runs when it's over, whatever happened.
import { COPY } from '../data/copy.js';
import { BATTLE_COPY } from '../data/battles.js';
import { DERBY } from '../data/derby.js';
import * as ART from '../data/art.js';
import { audio } from './audio.js';
import { Battle } from './battle.js';
import { drawLightsOut } from './room.js';
import * as R from './logic-derby.js';
import { screen, VIEW_W, VIEW_H, C, text, fitText, font, face, gridCanvas, tileCv, spriteCv, iconCv, presentView, viewToCss, windowBox, reducedMotion } from './render.js';

const T = ART.TILE || 16;
const RW = ART.RIDER_W || 24, RH = ART.RIDER_H || 29;
const FRONT = RW - 1;          // a rider's position is the toe of the kicking foot: sprite x + this
const CAM_X = 40;              // where your chair's left edge sits on screen while racing (view px)
const END_X = 150;             // the camera stops with the finish line this far across the screen
const NAME_BEATS = 3;          // the name is up for at least this many beats before the count
const KICK_SHOW = 0.16;        // seconds the kick frame shows
const PRESS_WAIT = 0.09;       // a touch that hasn't moved this long is a kick (a swipe moves first)
const LURCH = { perfect: 4, good: 1, time: 0.2 };   // view px the chair jumps forward on a kick, and for how long
const BEAT_HIT = 0.11;         // seconds the beat's hit (target flash, chair bump) lasts
const DEAD = 12;               // CSS px before a touch is a drag, not a tap (as input.js)
const SWIPE = 26;              // CSS px of vertical travel that changes lane
const SIT = 0.7;               // seconds for your leader to walk to the empty chair
const STOP_WAIT = 2.2;         // after the line: at most this long before the Intern speaks
const CHEVRON_LEAD = 1.5;      // seconds before you'd hit something in your lane, a chevron shows the free lane
const HOLD_READ = 0.8;         // after the finish, a line stays until a tap this long after it has fully typed out

// Where the party stands when you arrive (sprite left x, feet y), under the elevator.
const STAND = [[20, 110], [3, 100], [20, 80], [3, 70]];

const riderCv = (id, f) => gridCanvas(`r:${id}:${f}`, ART.rider(id, f));
const chairCv = () => gridCanvas('r:empty', ART.emptyChair());
const propCv = (id) => gridCanvas('prop:' + id, ART.PROPS[id].rows);

// A hallway tile id in the hallway's skin: '<tile>@<skin>' when D.skin is set and that tile exists,
// otherwise the plain tile. Every tile the hallway draws goes through this.
export function skinned(id, skin = DERBY.skin) {
  if (!id || !skin) return id;
  const s = `${id}@${skin}`;
  return ART.TILES && ART.TILES[s] ? s : id;
}
// The whole hallway as one canvas: wall (two tiles), floor, the elevator, plants, the doors, the line.
function hallCanvas(D) {
  const cols = Math.ceil((D.length + VIEW_W) / T) + 2;
  const cv = document.createElement('canvas');
  cv.width = cols * T; cv.height = VIEW_H;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const rows = Math.round(VIEW_H / T);
  const fc = Math.floor(D.length / T);                       // the finish tile's column
  const dc = Math.round(D.length / T) - 1;                   // the doors: two columns over the line
  const ids = new Set();   // the tile ids actually drawn (for tests)
  const put = (id, x, y) => {
    const sid = skinned(id, D.skin);
    let c = tileCv(sid), used = sid;
    if (!c) { c = tileCv(id); used = id; }
    if (c) { g.drawImage(c, x * T, y * T); ids.add(used); }
  };
  for (let x = 0; x < cols; x++) {
    put('wallTop', x, 0);
    let w = D.wall[x % D.wall.length];
    if (x === D.startWall.col) w = D.startWall.tile;
    if (x === dc) w = D.finishWall[0];
    if (x === dc + 1) w = D.finishWall[1];
    put(w, x, 1);
    for (let y = 2; y < rows; y++) put(x === fc ? D.finishTile : D.floor[x % D.floor.length], x, y);
  }
  for (const x of D.plants) if (x < cols) put('plant', x, 2);
  return { cv, cols, fc, dc, ids: [...ids] };
}
// A stand-in room for the lights: two rows of wall, then floor. 16 wide so it can scroll.
// (It draws no tiles itself, only uses the legend to find the wall; skinned anyway so it names what the hallway shows.)
const LIGHTS_ROOM = { w: 16, h: 10, map: ['################', '################', ...Array(8).fill('................')], legend: { '#': { tile: skinned('wall'), solid: true }, '.': { floor: skinned('floor') } } };

export class DerbyScene extends Battle {
  constructor(game, after = null) {
    super(game, 'derby');
    this.name = 'derby';
    this.after = after;
    this.D = DERBY;
    this.leader = game.state.party[0] || ART.JOBS[0];
    this.phase = 'arrive';
    this.phaseAt = 0;
    this.hall = hallCanvas(this.D);
    this.race = R.createRace(this.D, ART.PROPS, Infinity, FRONT);
    this.cam = 0;
    this.press = null;
    this.result = null;
    this.log = [];      // for tests: what happened, in order
    this.readKey = null; this.readAt = null;
  }

  enter() {
    // Not a fight: the song stays as it is until the race (the base class would switch it).
    this.go('arrive');
  }
  go(phase) { this.phase = phase; this.phaseAt = audio.now(); this.log.push({ phase, t: this.phaseAt }); }
  since() { return audio.now() - this.phaseAt; }

  // ---- steps ---------------------------------------------------------------------
  ask() {
    const lines = COPY.derby.ask.map((l) => ({ ...l }));
    lines[lines.length - 1].choices = [{ id: 'no', text: COPY.derby.no }, { id: 'yes', text: COPY.derby.yes }];
    this.go('ask');
    this.game.dialogue.open(lines, { onDone: (id) => (id === 'yes' ? this.sit() : this.leave('declined')) });
  }
  sit() {
    this.go('sit');
    audio.setMode(this.D.song);
  }
  // The name, then the count: one entry per beat, the last one is GO. Waits for the race tune.
  schedule() {
    const now = audio.now();
    const switched = !audio.seq || !audio.seq.pending;
    if (!switched) return false;
    const bd = audio.beatDur();
    let first = audio.beats(now).next;
    const startAt = this.phaseAt + NAME_BEATS * bd;
    let k = 0;
    while (first.t + k * bd < startAt) k++;
    const n = COPY.derby.count.length;
    this.countAt = first.t + k * bd;   // first entry
    this.goAt = this.countAt + (n - 1) * bd;
    this.race.t0 = this.goAt;
    this.race.t = this.goAt;
    return true;
  }
  countIndex(t = audio.now()) {
    if (this.countAt === undefined || t < this.countAt - 0.02) return -1;
    return Math.min(COPY.derby.count.length - 1, Math.floor((t - this.countAt) / audio.beatDur() + 0.05));
  }
  finish() {
    const r = this.race;
    this.result = r.winner === 'you' ? 'win' : 'lose';
    if (this.result === 'win') {
      audio.stinger('victory');
      const st = this.game.state;
      if (!st.loot.includes('cup')) st.loot.push('cup');
    }
    this.go('finish');
  }
  speak() {
    this.go('result');
    const win = this.result === 'win';
    const lines = (win ? COPY.derby.win : COPY.derby.lose).map((l) => ({ ...l }));
    if (win) lines.push(String(COPY.chest).replace('{loot}', (COPY.loot && COPY.loot.cup) || 'cup'));
    this.game.dialogue.open(lines, { onDone: () => this.leave(this.result), icon: win ? 'cup' : null });
  }
  leave(how) {
    if (this.phase === 'done') return;
    this.go('done');
    this.how = how;
    this.game.derbyDone = true;
    if (how !== 'declined') audio.setMode('walk');
    if (this.after) this.after(how);
  }

  // ---- update ----------------------------------------------------------------------
  update(dt) {
    this.updateShared(dt);
    const g = this.game, now = audio.now();
    // Away from the page (an app switch, a locked phone): the race waits for you.
    const gap = this.lastNow === undefined ? 0 : now - this.lastNow - dt;
    this.lastNow = now;
    if (gap > 0.25) this.pause(gap);
    if (g.trans) return;
    switch (this.phase) {
      case 'arrive': if (this.since() > 0.5) this.ask(); break;
      case 'sit': if (this.since() >= SIT) { this.go('name'); this.nameAt = this.phaseAt; } break;
      case 'name':
        if (this.countAt === undefined) this.schedule();
        if (this.countAt !== undefined && now >= this.countAt - 0.02) this.go('count');
        break;
      case 'count':
        this.tickPress(now);
        if (now >= this.goAt) this.go('race');
        break;
      case 'race': {
        this.tickPress(now);
        for (const e of R.step(this.race, now)) {
          if (e.kind === 'crash') { audio.stinger('good'); this.doFlash(0.15); this.log.push({ crash: e.o.i, t: now }); }
          if (e.kind === 'finish') this.finish();
        }
        break;
      }
      case 'finish':
        R.step(this.race, now);
        if (R.stopped(this.race) || this.since() > STOP_WAIT) this.speak();
        break;
      default: break;
    }
    // When the line on screen has fully typed out (the result and loot lines wait for a deliberate tap after it).
    const dl = g.dialogue;
    if (dl.active) {
      const key = dl.i + '|' + dl.current.text;
      if (this.readKey !== key) { this.readKey = key; this.readAt = null; }
      if (this.readAt === null && dl.shown >= dl.current.text.length) this.readAt = now;
    }
    this.updateCam();
  }
  pause(gap) {
    const r = this.race;
    if (this.countAt !== undefined && (this.phase === 'name' || this.phase === 'count')) {
      // the count starts again where it was, still on the beat
      const bd = audio.beatDur(), whole = Math.ceil(gap / bd) * bd;
      this.countAt += whole; this.goAt += whole; r.t0 += whole; r.t += whole;
      return;
    }
    if (this.phase !== 'race' && this.phase !== 'finish') return;
    r.t += gap;
    if (r.lastKick > -Infinity) r.lastKick += gap;
    r.kickAt += gap; r.spinAt += gap; r.laneAt += gap;
    for (const o of r.obstacles) if (o.hit) o.hitAt += gap;
    this.log.push({ paused: gap });
  }
  updateCam() {
    const r = this.race;
    const want = r.x - FRONT - CAM_X;
    const max = this.D.length - END_X;
    this.cam = Math.max(0, Math.min(max, want));
  }
  firstObstacle() { return this.race.obstacles.reduce((a, o) => (!a || o.x < a.x ? o : a), null); }

  // ---- input -----------------------------------------------------------------------
  racing() { return this.phase === 'race' || this.phase === 'count'; }
  kick(t) {
    const j = R.kick(this.race, t, audio.beats(t), audio.beatDur());
    if (!j.ok) return j;
    audio.stinger(j.perfect ? 'perfect' : 'good');
    // Every kick says how it landed: PERFECT big and bright, GOOD small and dim; the chair lurches to match.
    if (j.perfect) {
      this.popups = [{ text: BATTLE_COPY.perfect, life: 0.6, max: 0.6, big: true }];
      this.doFlash(0.12);
    } else this.popups = [{ text: BATTLE_COPY.good, life: 0.45, max: 0.45, big: false, dim: true }];
    this.lurch = { at: audio.now(), px: j.perfect ? LURCH.perfect : LURCH.good };
    this.hits.push({ t, delta: j.delta, perfect: j.perfect });
    return j;
  }
  lane(dir) {
    if (this.phase !== 'race' && this.phase !== 'count') return false;
    const ok = R.changeLane(this.race, dir, audio.now());
    if (ok) this.log.push({ lane: this.race.lane, t: audio.now() });
    return ok;
  }
  // A touch is a kick once it's clearly not a swipe: released without moving, or held still a moment.
  tickPress(now) {
    const p = this.press;
    if (!p || p.done || p.moved) return;
    if ((performance.now() - p.at) / 1000 >= PRESS_WAIT) { p.done = true; this.kick(p.t); }
  }
  onDown(p, t) {
    if (!this.racing()) return;
    this.press = { p, t, at: performance.now(), moved: false, swiped: false, done: false };
  }
  onMove(p, t, start) {
    const q = this.press;
    if (!q || !this.racing()) return;
    const dx = p.x - q.p.x, dy = p.y - q.p.y;
    if (!q.done && Math.hypot(dx, dy) > DEAD) q.moved = true;
    if (!q.swiped && Math.abs(dy) >= SWIPE && Math.abs(dy) > Math.abs(dx)) {
      q.swiped = true; q.moved = true;
      this.lane(dy < 0 ? -1 : 1);
    }
  }
  onUp() {
    const q = this.press;
    this.press = null;
    if (q && !q.done && !q.moved && this.racing()) this.kick(q.t);
  }
  // The ask works like any dialogue; after the finish, taps are ignored until a line has fully typed
  // out and been up HOLD_READ seconds, so a thumb still kicking can't skip the Intern's line.
  advance() {
    const dl = this.game.dialogue;
    if (!dl.active) return false;
    if (this.phase === 'result') {
      if (this.readAt === null || audio.now() - this.readAt < HOLD_READ) { this.log.push({ held: dl.current.text, t: audio.now() }); return false; }
    }
    return dl.advance();
  }
  onTap() { this.advance(); }
  onKey(k, t) {
    if (this.racing()) {
      if (k === 'use') this.kick(t);
      else if (k === 'up') this.lane(-1);
      else if (k === 'down') this.lane(1);
      return;
    }
    if (k === 'use') this.advance();
  }

  // ---- drawing: the hallway ------------------------------------------------------------
  drawView(v, now) {
    const at = audio.now(), D = this.D, r = this.race;
    const cam = Math.round(this.cam);
    v.fillStyle = C.ink; v.fillRect(0, 0, VIEW_W, VIEW_H);
    v.drawImage(this.hall.cv, -cam, 0);
    // The lights are down; the holiday lights hang along the wall and scroll with it.
    v.save(); v.translate(-(cam % 48), 0); drawLightsOut(v, LIGHTS_ROOM, now); v.restore();
    // A warm pool in front of the boardroom doors, like an open exit.
    {
      const cx = (this.hall.dc + 1) * T - cam, cy = 2 * T + 6;
      if (cx > -40 && cx < VIEW_W + 40) {
        const gr = v.createRadialGradient(cx, cy, 2, cx, cy, 26);
        gr.addColorStop(0, 'rgba(255, 236, 170, 0.5)'); gr.addColorStop(1, 'rgba(255, 236, 170, 0)');
        v.fillStyle = gr; v.fillRect(cx - 30, cy - 14, 60, 28);
      }
    }
    const ents = [];
    const scr = (x) => Math.round(x - cam);
    // The party, standing by the elevator (the leader leaves to sit down).
    const party = this.game.state.party.length ? this.game.state.party : [this.leader];
    party.forEach((id, i) => {
      const [x, y] = STAND[i] || STAND[STAND.length - 1];
      if (i === 0 && this.phase !== 'arrive' && this.phase !== 'ask' && !(this.phase === 'done' && this.how === 'declined')) {
        if (this.phase !== 'sit') return;
        // walking over to the chair: down, then across
        const k = Math.min(1, this.since() / SIT);
        const tx = D.startX + 4, ty = D.laneFeetY[D.startLane] - 4;
        const kd = Math.min(1, k * 2), kx = Math.max(0, k * 2 - 1);
        const fx = x + (tx - x) * kx, fy = y + (ty - y) * kd;
        ents.push({ y: fy, z: 1, draw: () => { const cv = spriteCv(id, kd < 1 ? 'down' : 'right', Math.floor(now * 8) % 2); v.drawImage(cv, scr(fx), Math.round(fy) - cv.height); } });
        return;
      }
      const dir = i === 0 ? 'right' : (this.phase === 'race' || this.phase === 'finish' || this.phase === 'result' ? 'right' : 'right');
      ents.push({ y, z: 0, draw: () => { const cv = spriteCv(id, dir, 0); v.drawImage(cv, scr(x), y - cv.height); } });
    });
    // The Intern on his chair, along the wall. He kicks on every other beat while racing.
    {
      const moving = r.iv > 4 && !r.winner;
      const bi = audio.beatIndex(at), ph = (at - audio.beats(at).prev.t);
      const f = moving && bi % 2 === 0 && ph < KICK_SHOW ? 1 : 0;
      const x = r.ix - FRONT;
      ents.push({ y: D.internFeetY, z: 0, draw: () => v.drawImage(riderCv('intern', f), scr(x), D.internFeetY - RH) });
    }
    // Things in the way. A hit one tips over and slides off.
    for (const o of r.obstacles) {
      const p = ART.PROPS[o.prop];
      const sx = scr(o.x);
      if (sx > VIEW_W + 4 || sx + p.w < -40) continue;
      const fy = D.laneFeetY[o.lane];
      if (o.hit) {
        const k = Math.min(1, (at - o.hitAt) / 0.7);
        if (k >= 1) continue;
        ents.push({ y: fy, z: 0, draw: () => {
          v.save(); v.globalAlpha = 1 - k * k;
          v.translate(sx + p.w / 2 + Math.round(k * 26), fy - 2 + Math.round(k * 3));
          v.rotate(k * Math.PI / 2 * 0.9);
          v.drawImage(propCv(o.prop), -Math.round(p.w / 2), -p.h + 2);
          v.restore();
        } });
      } else ents.push({ y: fy, z: 0, draw: () => v.drawImage(propCv(o.prop), sx, fy - p.h) });
    }
    // Your chair: empty and waiting until you sit; then you on it.
    {
      const seated = !['arrive', 'ask', 'sit'].includes(this.phase) && !(this.phase === 'done' && this.how === 'declined');
      const fy = Math.round(R.laneY(r, at));
      const x0 = r.x - FRONT;
      ents.push({ y: fy, z: 2, draw: () => {
        if (!seated) { v.drawImage(chairCv(), scr(x0), fy - RH); return; }
        const f = at - r.kickAt < KICK_SHOW ? 1 : 0;
        const cv = riderCv(this.leader, f);
        const lk = this.lurch ? (at - this.lurch.at) / LURCH.time : 1;
        const lx = lk >= 0 && lk < 1 && !reducedMotion() ? Math.round(this.lurch.px * Math.sin(lk * Math.PI)) : 0;
        const by = this.racing() && this.beatHit(at) > 0 && !reducedMotion() ? 1 : 0;   // the chair bumps on every beat
        const x = x0 + lx, fy2 = fy - by;
        if (r.spin > 0 && !reducedMotion()) {
          // one full turn: the chair shows its back, then faces the other way, then round again
          const k = Math.min(1, (at - r.spinAt) / D.crash.spin);
          const sx = Math.cos(k * Math.PI * 2);
          v.save(); v.translate(scr(x) + RW / 2, 0); v.scale(Math.abs(sx) < 0.15 ? 0.15 * Math.sign(sx || 1) : sx, 1);
          v.drawImage(cv, -RW / 2, fy2 - RH); v.restore();
          // dizzy stars over the head
          v.fillStyle = C.yellow;
          for (let i = 0; i < 3; i++) { const a = at * 9 + i * 2.1; v.fillRect(scr(x) + 12 + Math.round(Math.cos(a) * 7), fy2 - RH - 3 + Math.round(Math.sin(a) * 2), 2, 2); }
        } else v.drawImage(cv, scr(x), fy2 - RH);
      } });
    }
    ents.sort((a, b) => a.y - b.y || a.z - b.z);
    for (const e of ents) e.draw();
    this.drawChevron(v, now);
    this.drawFlash(v);
  }

  // The next thing in your lane, about to be hit: a big double chevron in the free lane, just
  // ahead of you, pointing the way to go. Every time, from about CHEVRON_LEAD seconds out.
  nextInLane() {
    const r = this.race;
    let best = null;
    for (const o of r.obstacles) if (!o.hit && o.lane === r.lane && o.x + o.w > r.x - R.BODY && (!best || o.x < best.x)) best = o;
    return best;
  }
  drawChevron(v, now) {
    this.chevron = null;
    if (this.phase !== 'race' && this.phase !== 'count') return;
    const r = this.race, o = this.nextInLane();
    if (!o) return;
    const ahead = o.x - r.x;
    const eta = ahead / Math.max(r.v, 24);
    if (ahead > 0 && eta > CHEVRON_LEAD) return;
    const free = o.lane === 0 ? 1 : 0;
    const up = free < o.lane;
    const at = audio.now();
    const bob = reducedMotion() ? 0 : (audio.phase(at) < 0.45 ? (up ? -2 : 2) : 0);
    // grows in over a moment, so it reads as arriving, not blinking on
    const grow = Math.max(0.4, Math.min(1, (CHEVRON_LEAD - Math.max(0, eta)) / 0.25));
    const cx = Math.round(Math.min(r.x + 10, o.x - 4) - this.cam);
    const fy = this.D.laneFeetY[free];
    const mid = fy - 14;                               // halfway up a chair in the free lane
    const widths = [17, 15, 13, 11, 9, 7, 5, 3, 1].map((w) => Math.max(1, Math.round(w * grow) | 1));
    const n = widths.length, gap = 6;
    const draw = (col, off) => {
      v.fillStyle = col;
      for (const shift of [0, gap]) widths.forEach((w, k) => {
        // k = 0 is the wide base; the tip points the way to go
        const y = up ? mid + 4 - shift - k + bob : mid - 4 + shift + k + bob;
        v.fillRect(cx - (w >> 1), y + off, w, 2);
      });
    };
    draw(C.ink, 1); draw(C.yellow, 0);
    this.chevron = { x: cx, y: mid, lane: free, up, obstacle: o.i, eta, w: widths[0], h: n + gap + 2 };
    // for tests: when each obstacle's chevron first showed, and how far out it was
    if (!this.chevrons) this.chevrons = {};
    if (!this.chevrons[o.i]) this.chevrons[o.i] = { t: at, eta, ahead, v: r.v, up, lane: r.lane };
  }

  // ---- drawing: the panel ------------------------------------------------------------
  draw(now) {
    const { ctx, L } = screen;
    this.drawView(screen.vctx, now);
    presentView();
    const g = this.game, pad = 8, X = L.panelX + pad, W = L.panelW - pad * 2, P = L.panelY, H = L.panelH;
    const at = audio.now();
    const R0 = this.ringLayout();
    this.panel = { ring: null, track: null, name: null, count: null, dialogue: null };
    if (g.dialogue.active) {
      const topY = P + pad;
      const maxH = g.dialogue.choosing ? Math.min(176, Math.max(H - 110, 136)) : Math.min(190, H - 16);
      const h = g.dialogue.draw(ctx, X, topY, W, maxH, now);
      this.panel.dialogue = { x: X, y: topY, w: W, h };
      if (g.dialogue.choosing) g.dialogue.drawChoices(ctx, X, topY + h + 12, W, 76);
      return;
    }
    if (['name', 'count', 'race', 'finish'].includes(this.phase)) this.drawTrack(ctx, X, P + 12, W, at);
    if (this.phase === 'name' || this.phase === 'count') this.drawName(ctx, X, R0.nameY, W, at);
    if (['count', 'race'].includes(this.phase) || (this.phase === 'name' && this.countAt !== undefined)) {
      // The fights' timed-hit ring, unchanged: it closes onto the circle and meets it on every beat.
      this.drawRing(ctx, R0.cx, R0.cy, R0.r0, R0.r1);
      // On the beat itself, the circle flashes, so the beat shows with the sound off.
      const hit = this.beatHit(at);
      if (hit > 0) {
        ctx.save();
        ctx.globalAlpha = 0.85 * hit; ctx.fillStyle = C.white;
        ctx.beginPath(); ctx.arc(R0.cx, R0.cy, R0.r0 - 2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = hit; ctx.strokeStyle = C.white; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(R0.cx, R0.cy, R0.r0 + 3 + Math.round((1 - hit) * 6), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      const b = audio.beats(at);
      this.panel.ring = { x: R0.cx, y: R0.cy, r: R0.r0, r1: R0.r1, phase: audio.phase(at), hit, beat: b.prev.i, closing: R0.r0 + (R0.r1 - R0.r0) * (1 - audio.phase(at)) };
    }
    if (this.phase === 'count' || (this.phase === 'race' && at < this.goAt + audio.beatDur())) {
      const i = this.countIndex(at);
      if (i >= 0) {
        const word = COPY.derby.count[i];
        const k = (at - (this.countAt + i * audio.beatDur())) / audio.beatDur();
        const px = Math.round(Math.min(R0.r0 * 1.1, 40) * (reducedMotion() ? 1 : 1 + 0.25 * Math.max(0, 1 - k * 3)));
        text(ctx, word, R0.cx, R0.cy, { px, color: i === COPY.derby.count.length - 1 ? C.yellow : C.white, align: 'center', base: 'middle' });
        this.panel.count = { text: word, i };
      }
    }
    this.drawPopups(ctx, R0.cx, R0.cy - R0.r1 - 16);
  }
  // 1 on the beat, falling to 0 over BEAT_HIT seconds.
  beatHit(at) {
    const since = at - audio.beats(at).prev.t;
    return since >= 0 && since < BEAT_HIT ? 1 - since / BEAT_HIT : 0;
  }
  // The fights' popups; a GOOD is drawn dimmer than a PERFECT.
  drawPopups(ctx, cx, cy) {
    for (const p of this.popups) {
      const a = Math.min(1, p.life / p.max * 2) * (p.dim ? 0.6 : 1);
      const rise = (1 - p.life / p.max) * 18;
      ctx.globalAlpha = a;
      text(ctx, p.text, cx, cy - rise, { px: p.big ? 24 : 16, color: p.big ? C.yellow : C.light, align: 'center', base: 'middle' });
      ctx.globalAlpha = 1;
    }
    this.popupShown = this.popups.map((p) => ({ text: p.text, big: !!p.big, dim: !!p.dim }));
  }
  // Can a kick count right now (not too soon after the last one, not spinning)?
  ready(t) {
    const r = this.race;
    return r.spin <= 0 && t - r.lastKick >= this.D.minGap * audio.beatDur() && !r.winner;
  }
  ringLayout() {
    const L = screen.L, P = L.panelY, H = L.panelH;
    const cy = Math.round(P + H * 0.64);
    const r1 = Math.max(44, Math.min(80, Math.round(H * 0.18)));
    return { cx: Math.round(L.panelX + L.panelW / 2), cy, r0: Math.round(r1 * 0.45), r1, nameY: Math.round(P + 12 + 64 + Math.max(10, (cy - r1 - (P + 76)) / 2 - 28)) };
  }
  // The name card, the way a fight's name comes up: in a window, sliding in.
  drawName(ctx, X, y, W, at) {
    const k = reducedMotion() ? 1 : Math.min(1, (at - (this.nameAt ?? at)) / 0.25);
    const f = fitText(ctx, COPY.derby.name, W - 40, 40, 26, 16, 1.2, 1);
    const h = Math.round(f.px * 1.2 + 28);
    const x = Math.round(X + (1 - k) * -40);
    ctx.save(); ctx.globalAlpha = k;
    windowBox(ctx, x, y, W, h);
    text(ctx, COPY.derby.name, x + W / 2, y + h / 2, { px: f.px, color: C.yellow, align: 'center', base: 'middle' });
    ctx.restore();
    this.panel.name = { x, y, w: W, h };
  }
  // The track: his face and yours moving toward the cup. No words, no numbers.
  drawTrack(ctx, X, y, W, at) {
    const r = this.race, D = this.D;
    const fs = 32, cup = 32;
    const x0 = X + 4 + fs / 2, x1 = X + W - cup - fs / 2 - 10;
    const ly = y + fs + 6;
    const f0 = D.startX + FRONT, f1 = D.length;
    const pos = (p) => x0 + (x1 - x0) * Math.max(0, Math.min(1, (p - f0) / (f1 - f0)));
    // the track itself: a dark band with a light centre line and a checkered end
    ctx.fillStyle = C.ink; ctx.fillRect(x0 - 4, ly - 4, x1 - x0 + 8, 8);
    ctx.fillStyle = C.slate; ctx.fillRect(x0 - 2, ly - 2, x1 - x0 + 4, 4);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? C.ink : C.white; ctx.fillRect(x1 - 2 + j * 3, ly - 6 + i * 3, 3, 3); }
    // the cup at the end
    const ic = iconCv('cup');
    const cupX = x1 + fs / 2 + 8;
    if (ic) { ctx.imageSmoothingEnabled = false; ctx.drawImage(ic, cupX, ly - cup / 2, cup, cup); }
    // his face above the line, yours below
    const fx = (p) => Math.round(pos(p) - fs / 2);
    const frame = (fxp, fyp, gold) => { ctx.fillStyle = C.ink; ctx.fillRect(fxp - 3, fyp - 3, fs + 6, fs + 6); ctx.fillStyle = gold ? C.yellow : C.white; ctx.fillRect(fxp - 2, fyp - 2, fs + 4, fs + 4); ctx.fillStyle = '#1f2754'; ctx.fillRect(fxp, fyp, fs, fs); };
    const iy = ly - 6 - fs, yy = ly + 6;
    frame(fx(r.ix), iy, false); face(ctx, 'intern', fx(r.ix), iy, fs);
    // A crash: your face shakes and flashes red while the chair spins (he pulls away on the track).
    const hurt = r.spin > 0 && Number.isFinite(r.spinAt) ? Math.max(0, 1 - (at - r.spinAt) / Math.max(0.3, this.D.crash.spin)) : 0;
    const sh = hurt > 0 && !reducedMotion() ? Math.round(Math.sin(at * 70) * 4 * hurt) : 0;
    frame(fx(r.x) + sh, yy, true); face(ctx, this.leader, fx(r.x) + sh, yy, fs);
    if (hurt > 0) { ctx.globalAlpha = 0.55 * hurt * (Math.floor(at * 12) % 2 ? 1 : 0.5); ctx.fillStyle = C.red; ctx.fillRect(fx(r.x) + sh - 3, yy - 3, fs + 6, fs + 6); ctx.globalAlpha = 1; }
    this.panel.hurt = hurt;
    this.panel.track = { x0, x1, y: ly, you: pos(r.x), intern: pos(r.ix), cupX };
  }

  // ---- tests ---------------------------------------------------------------------------
  debugInfo() {
    const r = this.race;
    return {
      phase: this.phase, result: this.result, how: this.how || null,
      you: { x: r.x, v: r.v, lane: r.lane, spin: r.spin, front: r.x },
      intern: { x: r.ix, v: r.iv },
      winner: r.winner, margin: r.margin, crossed: { ...r.crossed },
      t0: Number.isFinite(r.t0) ? r.t0 : null, goAt: this.goAt ?? null, countAt: this.countAt ?? null,
      finishX: R.finishX(this.D), startFront: this.D.startX + FRONT,
      kicks: r.kicks.map((k) => ({ t: k.t, perfect: k.perfect, delta: k.delta })),
      crashes: r.crashes.map((c) => ({ ...c })),
      obstacles: r.obstacles.map((o) => ({ i: o.i, x: o.x, w: o.w, lane: o.lane, prop: o.prop, hit: o.hit })),
      cam: this.cam, chevron: this.chevron ? { ...this.chevron } : null, panel: this.panel ? JSON.parse(JSON.stringify(this.panel)) : null,
      ready: this.ready(audio.now()), log: this.log.slice(), chevrons: { ...(this.chevrons || {}) }, popups: (this.popupShown || []).slice(),
    };
  }
  // Put the race a moment from the line, so the given side wins.
  force(kind) {
    const r = this.race, fin = R.finishX(this.D);
    if (this.phase !== 'race') return false;
    for (const o of r.obstacles) if (o.x > fin - 200) o.hit = true;   // nothing in the way at the end
    if (kind === 'win') { r.x = fin - 6; r.v = 60; r.ix = fin - 40; r.iv = 40; }
    else { r.ix = fin - 6; r.iv = 60; r.x = fin - 40; r.v = 30; }
    r.spin = 0;
    return true;
  }
}
