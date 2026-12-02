// Shared battle frame: layout, beat ring, timed-hit judging, party column, flashes.
// Each fight (fight-*.js) extends Battle and adds its own enemy, panel and rules.
import * as ART from '../data/art.js';
import { audio } from './audio.js';
import { judgeTap } from './logic.js';
import { screen, VIEW_W, VIEW_H, C, spriteCv, whiteOf, text, reducedMotion, viewToCss, tileCv } from './render.js';
import { wallRow, isLightsOut, drawLightsOut } from './room.js';

const T = ART.TILE || 16;
// Where the party stands in a fight (view px): nothing is left standing on the floor there.
const PARTY_COLS = [8, 9, 10];
const stages = new Map();

// The room you're in, cleared for a fight: its walls and everything hung on them, its own carpet, and what
// stands along the back wall (clear of the party's column). The rest of the furniture is pushed out of the way.
// What stays: a cell's tile if it is wall, or on the back row and clear of the party.
function stagePlan(room) {
  const back = wallRow(room) + 1;
  const plain = Object.values(room.legend).find((L) => L.floor && !L.tile) || { floor: 'floor' };
  const base = (id) => id.split('@')[0];
  const cell = (x, y) => {
    const L = room.legend[room.map[y][x]];
    if (!L) return null;
    if (y < back) return { floor: L.floor, tile: L.tile, moved: null };
    const carpet = L.floor && !L.tile && !L.solid && base(L.floor).startsWith(base(plain.floor));
    const stays = y === back && L.tile && !PARTY_COLS.includes(x);
    // moved: what is pushed out of the way (a rug, a piece of furniture), drawn only while it slides off.
    return { floor: carpet ? L.floor : plain.floor, tile: stays ? L.tile : null, moved: stays ? null : { floor: carpet ? null : L.floor, tile: L.tile } };
  };
  return { cell };
}
const put = (g, id, x, y) => { const t = id && tileCv(id); if (t) g.drawImage(t, x, y); };

export function stageCanvas(room) {
  if (stages.has(room.id)) return stages.get(room.id);
  const cv = document.createElement('canvas');
  cv.width = room.w * T; cv.height = room.h * T;
  const g = cv.getContext('2d');
  const { cell } = stagePlan(room);
  for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) {
    const c = cell(x, y);
    if (c) { put(g, c.floor, x * T, y * T); put(g, c.tile, x * T, y * T); }
  }
  stages.set(room.id, cv);
  return cv;
}

// Everything the stage leaves out, as pieces: each run of furniture (or rug) along a row is one piece, and
// slides off the side its middle is nearer. `swap(x, y, tile)` is the room's (an opened chest stays open).
export function stagePieces(room, swap = null) {
  const { cell } = stagePlan(room);
  const pieces = [];
  for (let y = 0; y < room.h; y++) {
    let run = null;
    for (let x = 0; x <= room.w; x++) {
      const c = x < room.w ? cell(x, y) : null;
      const m = c && c.moved && (c.moved.floor || c.moved.tile) ? c.moved : null;
      if (m) { (run = run || { x, cells: [] }).cells.push(m); continue; }
      if (!run) continue;
      const cv = document.createElement('canvas');
      cv.width = run.cells.length * T; cv.height = T;
      const g = cv.getContext('2d');
      run.cells.forEach((q, i) => { put(g, q.floor, i * T, 0); put(g, swap ? swap(run.x + i, y, q.tile) : q.tile, i * T, 0); });
      pieces.push({ cv, x: run.x * T, y: y * T, side: run.x * T + cv.width / 2 < (room.w * T) / 2 ? -1 : 1 });
      run = null;
    }
  }
  return pieces;
}
const ease = (k) => k * k * (3 - 2 * k);   // slow out, slow in: the first frames still read as the room
const lerp = (a, b, k) => a + (b - a) * k;

export const PARTY_X = 156;
export const partyY = (i) => 24 + i * 32;

export class Battle {
  constructor(game, id) {
    this.game = game;
    this.id = id;
    this.name = 'battle:' + id;
    this.party = game.state.party.slice();
    this.turn = 0;
    this.hops = this.party.map(() => 0);
    this.flash = 0;
    this.flashMax = 1;
    this.popups = [];
    this.usedBeats = new Set();
    this.phase = 'fight';
    this.hits = []; // for tests: every judged hit
    this.t = 0;
  }

  enter() { audio.setMode('battle'); }

  // Judge a tap against the audio clock. One hit per beat. Returns null if this beat was used.
  judge(t) {
    const { prev, next } = audio.beats(t);
    const j = judgeTap(t, prev.t, next.t);
    j.index = j.useNext ? next.i : prev.i;
    if (this.usedBeats.has(j.index)) return null;
    this.usedBeats.add(j.index);
    this.hits.push({ t, delta: j.delta, perfect: j.perfect });
    return j;
  }

  // Shared feedback for a landed hit. Returns the acting party member's index.
  landHit(j, label) {
    const who = this.turn++ % this.party.length;
    if (j.perfect) this.hops[who] = 1;
    this.doFlash(j.perfect ? 0.7 : 0.3);
    audio.stinger(j.perfect ? 'perfect' : 'good');
    this.popups.push({ text: label, life: 0.8, max: 0.8, big: j.perfect });
    return who;
  }

  doFlash(a) { if (!reducedMotion()) { this.flash = a; this.flashMax = a; } }

  updateShared(dt) {
    this.t += dt;
    this.game.dialogue.update(dt);
    this.flash = Math.max(0, this.flash - dt * 3);
    this.hops = this.hops.map((h) => Math.max(0, h - dt * 3.5));
    for (const p of this.popups) p.life -= dt;
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  // ---- drawing -------------------------------------------------------------
  // ---- the way in: the room turns into the battlefield ---------------------------
  // main.js sets `this.arrival` (what the room looked like: see RoomScene.fightFrom) and runs a morph
  // transition instead of the closing bars. k goes 0 -> 1 over it; with no arrival it is always 1.
  arriveK() {
    const tr = this.game.trans;
    if (!this.arrival || !tr || !tr.morph || tr.scene !== this) return 1;
    return ease(Math.min(1, tr.t / tr.dur));
  }
  // Where to draw a party member whose place in the fight is (x, y): they walk there from where they stood.
  arriveParty(id, x, y) {
    const k = this.arriveK(), from = k < 1 && this.arrival.party[id];
    return from ? { x: Math.round(lerp(from.x, x, k)), y: Math.round(lerp(from.y, y, k)), walking: true } : { x, y, walking: false };
  }
  // The enemy grows into place from where it was in the room.
  arriveEnemy(x, y, w, h) {
    const k = this.arriveK(), o = k < 1 && this.arrival.origin;
    if (!o) return { x, y, w, h };
    return { x: lerp(o.x, x, k), y: lerp(o.y, y, k), w: Math.max(1, Math.round(lerp(o.w, w, k))), h: Math.max(1, Math.round(lerp(o.h, h, k))) };
  }
  drawArrival(v, room, k) {
    const a = this.arrival;
    if (!a.pieces) a.pieces = stagePieces(room, a.swap);
    const off = Math.round(k * (VIEW_W / 2 + 96));
    for (const p of a.pieces) v.drawImage(p.cv, p.x + p.side * off, p.y);
    // Whoever else was in the room steps out with the furniture.
    for (const e of a.others) {
      const cv = spriteCv(e.id, e.x + 8 < VIEW_W / 2 ? 'left' : 'right', Math.floor(k * 6) % 2);
      v.drawImage(cv, Math.round(e.x) + (e.x + 8 < VIEW_W / 2 ? -off : off), Math.round(e.y) - (cv.height - T));
    }
  }

  // The fight happens where you were standing: the room, cleared. `plain: true` (or no room, as in some
  // test skips) gives the old flat backdrop.
  drawBackdrop(v, { plain = false } = {}) {
    const rs = this.game.room, room = rs && rs.room;
    if (plain || !room || this.id === 'construct') return this.drawPlainBackdrop(v);   // Construction is a work table, not a fight
    v.drawImage(stageCanvas(room), 0, 0);
    const k = this.arriveK();
    if (k < 1) this.drawArrival(v, room, k);
    if (isLightsOut(room, this.game.state)) drawLightsOut(v, room, audio.now());
    this.staged = room.id;
  }
  drawPlainBackdrop(v) {
    v.fillStyle = C.navy; v.fillRect(0, 0, VIEW_W, VIEW_H);
    v.fillStyle = C.slate; v.fillRect(0, 118, VIEW_W, VIEW_H - 118);
    v.fillStyle = C.ink; v.fillRect(0, 117, VIEW_W, 1);
    // A few floor lines for depth.
    v.fillStyle = C.navy;
    for (const y of [126, 138, 152]) v.fillRect(0, y, VIEW_W, 1);
  }

  drawParty(v, now, actorIdx = -1) {
    this.party.forEach((id, i) => {
      const hop = this.hops[i];
      const x = PARTY_X - Math.round(Math.sin(hop * Math.PI) * 14);
      const y = partyY(i) - Math.round(Math.sin(hop * Math.PI) * 4);
      const at = this.arriveParty(id, x, y);
      const frame = (actorIdx === i || hop > 0 || at.walking) ? Math.floor(now * 6) % 2 : 0;
      { const cv = spriteCv(id, 'left', frame); v.drawImage(cv, at.x, at.y - (cv.height - 16)); }
    });
  }

  drawHp(v, x, y, w, hp, max) {
    v.fillStyle = C.ink; v.fillRect(x - 1, y - 1, w + 2, 6);
    v.fillStyle = C.slate; v.fillRect(x, y, w, 4);
    const f = Math.max(0, hp) / max;
    v.fillStyle = f > 0.5 ? C.green : f > 0.25 ? C.yellow : C.red;
    v.fillRect(x, y, Math.round(w * f), 4);
  }

  drawFlash(v) {
    if (this.flash <= 0) return;
    v.fillStyle = `rgba(255,255,255,${(this.flash * 0.6).toFixed(3)})`;
    v.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // The beat ring, drawn from the audio clock. Closes onto the target on every beat.
  // gold: always drawn in its PERFECT colours (the target lit and filled), e.g. while a hit can't miss.
  drawRing(ctx, cx, cy, r0 = 22, r1 = 48, { gold = false } = {}) {
    const now = audio.now();
    const ph = audio.phase(now);
    const r = r0 + (r1 - r0) * (1 - ph);
    const near = gold || Math.abs(audio.offsetFromBeat(now)) < 0.09;
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.ink;
    ctx.beginPath(); ctx.arc(cx, cy, r0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = near ? C.yellow : C.white;
    ctx.beginPath(); ctx.arc(cx, cy, r0, 0, Math.PI * 2); ctx.stroke();
    if (near) { ctx.fillStyle = gold ? 'rgba(242,193,78,0.85)' : 'rgba(242,193,78,0.35)'; ctx.beginPath(); ctx.arc(cx, cy, r0 - 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = C.yellow; ctx.lineWidth = 3;
    ctx.globalAlpha = 0.35 + 0.65 * ph;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawPopups(ctx, cx, cy) {
    for (const p of this.popups) {
      const a = Math.min(1, p.life / p.max * 2);
      const rise = (1 - p.life / p.max) * 18;
      ctx.globalAlpha = a;
      const px = p.big ? 24 : 18;
      text(ctx, p.text, cx, cy - rise, { px, color: p.big ? C.yellow : C.white, align: 'center', base: 'middle' });
      if (p.tag) { // a small tag after the word, e.g. '+1' next to PERFECT
        const w = ctx.measureText(p.text).width;
        text(ctx, p.tag, cx + w / 2 + 4, cy - rise - 4, { px: 16, color: C.yellow, base: 'middle' });
      }
      ctx.globalAlpha = 1;
    }
  }

  // A sprite with an optional white hit flash, in view pixels.
  drawHurt(v, key, cv, x, y, w, h, hurt) {
    v.drawImage(hurt > 0 ? whiteOf(key, cv) : cv, Math.round(x), Math.round(y), w, h);
  }

  partyCss(i) { return viewToCss(PARTY_X + 8, partyY(i) + 8); }

  // Leave the fight: back to walk mode and the room.
  leave() { audio.setMode('walk'); this.game.returnToRoom(); }

  // Dialogue tap / use in end phases
  onTap() { if (this.game.dialogue.active) this.game.dialogue.advance(); }
  onKey(k) { if (k === 'use' && this.game.dialogue.active) this.game.dialogue.advance(); }

  // The big-sprite helpers for subclasses
  static big(id) { return ART.BIG[id]; }
}
