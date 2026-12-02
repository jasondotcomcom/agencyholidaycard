// Construction: beat THE DEADLINE by building the card. Four steps (CARD.steps); each offers
// three pieces in a tray; drag one onto the card. The release is the timed hit: on the beat it
// lands straight, off the beat it lands a little crooked (recorded in state.card.crooked).
// Contract: new ConstructScene(game, after); static won(state). See docs/interfaces.md.
import { COPY } from '../data/copy.js';
import { CARD, lineKey } from '../data/card.js';
import * as ART from '../data/art.js';
import { audio } from './audio.js';
import { Battle } from './battle.js';
import * as CV from './cardview.js';
import { screen, C, text, fitText, gridCanvas, spriteCv, tileCv, bigCv, presentView, reducedMotion, viewToCss } from './render.js';
import * as D from './logic-drag.js';
import { runAdd } from './logic.js';
import { offerFor, linesFor } from './logic-card.js';

const BOSS = 'deadline';
const LATE_BEATS = 8;
const LIFT = 1.08;
const THUMB = { w: 80, h: 56 };

const nowSec = () => performance.now() / 1000;
let cardErrorShown = false;

export class ConstructScene extends Battle {
  static con = 'construction';
  static won(state) { return !!state.cons.construction; }

  constructor(game, after) {
    super(game, 'construct');
    this.name = 'construct';
    this.after = after;
    this.max = CARD.steps.length;
    this.hp = this.max;
    this.step = 0;
    this.stepBeat = 0;
    this.focus = 0;
    this.held = null;   // { i, offX, offY, samples, x, y }
    this.spring = null; // { i, from, t }
    this.fly = null;    // the placed piece settling into its slot
    this.hurt = 0;
    this.sparks = [];
    this.bits = [];
    this.placed = [];   // for tests: { step, choice, perfect }
    this.rot = 0;
    this.lift = 0;
    this.thumbs = new Map();
  }

  enter() {
    super.enter();
    const card = this.game.state.card;
    if (!Array.isArray(card.crooked)) card.crooked = [];
    this.stepBeat = audio.beatIndex();
    this.phase = 'build';
  }

  get stepId() { return CARD.steps[this.step]; }
  options(step = this.stepId) {
    if (step === 'line') return linesFor(lineKey(this.game.state.taste), (this.game.state.card || {}).pic).map((t, i) => ({ id: i, text: t }));
    // Backgrounds and pictures: three of the nine, picked once per game by the brainstorm's taste.
    if (!this.offer) this.offer = {};
    if (!this.offer[step]) this.offer[step] = offerFor(CARD[step] || [], this.game.state.taste);
    return this.offer[step];
  }
  panel() { return D.dragPanel(screen.L); }
  tray() { return D.layoutTray(this.panel(), this.stepId === 'line' ? 'strips' : 'tiles', this.options().length || 3); }
  card() { return D.cardRectFor(screen.L); }
  // Where this step's piece goes: from the card renderer's own layout when it can say,
  // else our approximate rects.
  // Where this step's piece goes: from the card renderer's own layout, asking it "what if this
  // option were placed" (the held one, or all three at rest), else our approximate rects.
  slot(optIndex = this.held ? this.held.i : (this.fly ? this.fly.i : -1)) {
    const card = this.card(), step = this.stepId;
    const r = this.realSlot(step, optIndex);
    return r ? D.cardPxToCss(r, card) : D.slotRect(step, card);
  }
  realSlot(step, optIndex = -1) {
    if (step !== 'pic' && step !== 'line') return null; // bg and finish are the whole card
    if (typeof CV.cardLayout !== 'function') return null;
    const key = step + optIndex + JSON.stringify(this.game.state.card);
    if (this.slotKey === key) return this.slotCache;
    const opts = this.options();
    const ids = optIndex >= 0 && opts[optIndex] ? [opts[optIndex].id] : opts.map((o) => o.id);
    let out = null;
    for (const id of ids) {
      const r = this.layoutBox(step, id);
      if (!r) { out = null; break; }
      out = out ? D.union(out, r) : r;
    }
    this.slotKey = key; this.slotCache = out;
    return out;
  }
  layoutBox(step, id) {
    try {
      const st = this.game.state;
      const lay = CV.cardLayout({ ...st, card: { ...st.card, [step]: id } }).lay;
      let out = null;
      if (step === 'pic' && lay.pic) out = { x: lay.pic.x, y: lay.pic.y, w: lay.pic.w, h: lay.pic.h };
      if (step === 'line' && lay.line && lay.line.lines && lay.line.lines.length) {
        const ls = lay.line.lines, x0 = Math.min(...ls.map((l) => l.x)), x1 = Math.max(...ls.map((l) => l.x + l.w));
        out = { x: x0, y: lay.line.top, w: x1 - x0, h: lay.line.h };
      }
      if (!out || !(out.w > 2 && out.h > 2 && [out.x, out.y, out.w, out.h].every(Number.isFinite))) return null;
      return { x: out.x - 3, y: out.y - 3, w: out.w + 6, h: out.h + 6 };
    } catch { return null; }
  }
  late() { return this.phase === 'build' && audio.beatIndex() - this.stepBeat > LATE_BEATS; }

  piecePos(i, tray = this.tray()) {
    if (this.held && this.held.i === i) return { x: this.held.x, y: this.held.y };
    const rest = D.rectCenter(tray.items[i]);
    if (this.spring && this.spring.i === i) return D.springPos(this.spring.from, rest, this.spring.t / D.SPRING_TIME, reducedMotion());
    return rest;
  }

  update(dt) {
    this.updateShared(dt);
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.spring) { this.spring.t += dt; if (this.spring.t >= D.SPRING_TIME) this.spring = null; }
    for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    let rotTarget = 0;
    if (this.held && !reducedMotion()) {
      const s = this.held.samples, last = s[s.length - 1];
      rotTarget = D.tiltFor(D.velocity([...s, { x: last.x, y: last.y, t: nowSec() }]).x, 0.25);
    }
    this.rot = D.easeTo(this.rot, rotTarget, dt);
    this.lift = D.easeTo(this.lift, this.held ? 1 : 0, dt, 20);
    if (this.fly) {
      this.fly.t += dt;
      if (this.fly.t >= this.fly.dur) {
        this.fly = null;
        this.step++;
        this.focus = 0;
        this.stepBeat = audio.beatIndex();
        if (this.step >= CARD.steps.length) this.win();
      }
    }
    if (this.phase === 'break') {
      this.breakT += dt;
      for (const p of this.bits) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; }
      if (this.breakT > 1.4) this.afterBreak();
    }
  }

  // Put option i of this step on the card. t: release (or key) time; from: where the piece was.
  place(i, t, from = null) {
    if (this.phase !== 'build' || this.fly) return false;
    const opts = this.options();
    const opt = opts[i];
    if (!opt) return false;
    const j = this.judge(t) || { perfect: false, damage: 1, delta: 0 };
    const step = this.stepId;
    const card = this.game.state.card;
    card[step] = opt.id;
    if (!j.perfect && !card.crooked.includes(step)) card.crooked.push(step);
    this.hp = Math.max(0, this.hp - 1);
    this.hurt = 0.2;
    this.doFlash(j.perfect ? 0.7 : 0.3);
    audio.stinger(j.perfect ? 'perfect' : 'good');
    const label = j.perfect ? COPY.construction.perfect : COPY.construction.crooked;
    this.popups.push({ text: label, life: 1.1, max: 1.1, big: j.perfect });
    this.placed.push({ step, choice: opt.id, perfect: j.perfect });
    if (j.perfect) runAdd(this.game.run, 'perfects');
    const tray = this.tray();
    const it = tray.items[i];
    const sl = this.slot();
    this.fly = { i, step, perfect: j.perfect, from: from || D.rectCenter(it), to: D.rectCenter(sl), w: it.w, h: it.h, t: 0, dur: 0.3, rot0: this.rot };
    this.held = null; this.spring = null;
    if (j.perfect && !reducedMotion()) {
      const c = D.rectCenter(sl);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        this.sparks.push({ x: c.x + Math.cos(a) * sl.w * 0.3, y: c.y + Math.sin(a) * sl.h * 0.3, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, t: -0.05, life: 0.6 });
      }
    }
    return true;
  }

  win() {
    this.phase = 'break';
    this.breakT = 0;
    const g = this.game;
    audio.stinger('victory');
    g.state.cons.construction = true;
    g.audio.unlockLayer('construction');
    audio.setMode('walk');
    const cols = [C.white, C.light, C.yellow, C.mid];
    this.bits = Array.from({ length: 14 }, (_, k) => {
      const a = (k / 14) * Math.PI * 2;
      return { x: 20, y: 20, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 40, col: cols[k % cols.length] };
    });
  }

  afterBreak() {
    this.phase = 'talk';
    this.game.dialogue.open(COPY.construction.win, {
      icon: 'crystal',
      onDone: () => {
        if (this.exited) return;
        this.exited = true;
        this.phase = 'done';
        if (this.after) this.after(); else this.leave(); // the caller owns the way out
      },
    });
  }

  // ---- input ---------------------------------------------------------------
  onDown(p) {
    if (this.phase !== 'build' || this.fly) return;
    const tray = this.tray();
    const i = tray.items.findIndex((r) => D.inRect(p, r, 6));
    if (i < 0) return;
    const pos = this.piecePos(i, tray);
    if (this.spring && this.spring.i !== i) this.spring = null;
    if (this.spring) this.spring = null;
    this.focus = i;
    this.held = { i, offX: p.x - pos.x, offY: p.y - pos.y, x: pos.x, y: pos.y, samples: [{ x: p.x, y: p.y, t: nowSec() }] };
  }
  onMove(p) {
    const h = this.held;
    if (!h) return;
    h.x = p.x - h.offX; h.y = p.y - h.offY;
    h.samples.push({ x: p.x, y: p.y, t: nowSec() });
    D.trimSamples(h.samples, nowSec());
  }
  onUp(p, t) {
    const h = this.held;
    if (!h) return;
    this.held = null;
    h.x = p.x - h.offX; h.y = p.y - h.offY;
    const center = { x: h.x, y: h.y };
    const onCard = D.cardDrop(p, center, this.card());
    this.lastDrop = onCard; // for tests
    if (onCard && this.place(h.i, t, center)) return;
    this.spring = { i: h.i, from: center, t: 0 };
  }
  onKey(k, t) {
    if (this.phase === 'build') {
      if (this.held || this.fly) return;
      this.keyed = true;
      const n = this.options().length;
      if (k === 'left' || k === 'up') this.focus = D.stepFocus(this.focus, -1, n);
      else if (k === 'right' || k === 'down') this.focus = D.stepFocus(this.focus, 1, n);
      else if (k === 'use') this.place(this.focus, t);
    } else super.onKey(k, t);
  }
  onTap(p, t) { if (this.phase !== 'build') super.onTap(p, t); }

  // ---- drawing -------------------------------------------------------------
  drawView(v, now) {
    this.drawBackdrop(v);
    const big = ART.BIG[BOSS];
    const late = this.late();
    if (this.phase === 'build' || (this.phase === 'break' && this.breakT < 0.12)) {
      // Small, in the corner: the card gets the room. When you dawdle it jumps on every beat.
      const ph = audio.phase();
      const jump = late && !reducedMotion() && ph < 0.18 ? -3 : 0;
      const sc = late && ph < 0.18 ? 1.12 : 1;
      const w = big.w * sc, h = big.h * sc;
      const shake = this.hurt > 0 && !reducedMotion() ? (Math.random() - 0.5) * 4 : 0;
      const frame = late ? (Math.floor(now * 8) % big.frames.length) : (Math.floor(now * 2) % big.frames.length);
      this.drawHurt(v, `b:${BOSS}:${frame}`, bigCv(BOSS, frame), 6 + 16 - w / 2 + shake, 4 + 16 - h / 2 + jump, w, h, this.hurt);
    }
    for (const p of this.bits) { v.fillStyle = C.ink; v.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 5, 5); v.fillStyle = p.col; v.fillRect(Math.round(p.x), Math.round(p.y), 3, 3); }
    if (this.phase === 'build') this.drawHp(v, 44, 26, 92, this.hp, this.max);
    this.drawFlash(v);
  }

  draw(now) {
    const { ctx, L } = screen;
    this.drawView(screen.vctx, now);
    presentView();
    const nameAt = viewToCss(44, 8);
    if (this.phase === 'build') text(ctx, COPY.construction.name, nameAt.x, nameAt.y, { px: L.S > 1 ? 14 : 12, color: C.white });

    const card = this.card();
    const u = card.scale;
    ctx.fillStyle = 'rgba(8,6,16,0.5)'; ctx.fillRect(card.x + 3 * u, card.y + 4 * u, card.w, card.h);
    ctx.fillStyle = C.ink; ctx.fillRect(card.x - u, card.y - u, card.w + 2 * u, card.h + 2 * u);
    try { CV.drawCardArt(ctx, this.game.state, card.x, card.y, card.scale, now); } catch (e) {
      if (!cardErrorShown) { cardErrorShown = true; console.error(e); }
      ctx.fillStyle = C.white; ctx.fillRect(card.x, card.y, card.w, card.h);
    }

    if (this.phase === 'talk' || this.phase === 'done') {
      const p = this.panel();
      this.game.dialogue.draw(ctx, p.x + 8, p.y + 8, p.w - 16, Math.min(176, p.h - 16), now);
      return;
    }
    if (this.phase !== 'build') { this.drawSparks(ctx); return; }

    // The slot on the card for this step glows; brighter as a piece comes near.
    const held = this.held;
    const near = held ? D.nearness({ x: held.x, y: held.y }, D.grow(card, D.CARD_MARGIN), 90) : 0;
    if (!this.fly) this.drawSlot(ctx, this.slot(), now, near, held && D.cardDrop({ x: held.x, y: held.y }, { x: held.x, y: held.y }, card));

    const tray = this.tray();
    const opts = this.options();
    const late = this.late();
    const pulse = late ? audio.phase() : 0;
    text(ctx, CARD.stepNames[this.stepId] || this.stepId, tray.heading.x, tray.heading.y, { px: 16, color: C.yellow, align: 'center' });
    opts.forEach((opt, i) => {
      const r = tray.items[i];
      if ((held && held.i === i) || (this.fly && this.fly.i === i)) { this.drawGhost(ctx, r); return; }
      if (this.spring && this.spring.i === i) return; // drawn on top below
      this.drawPiece(ctx, opt, D.rectCenter(r), r, 0, 1, 0, { focus: this.keyed && i === this.focus, pulse });
    });
    if (this.step === 0 && !this.fly && !this.keyed) {
      text(ctx, COPY.construction.prompt, tray.heading.x, tray.promptY, { px: 14, color: C.mid, align: 'center', shadow: false });
    }
    if (this.spring) {
      const i = this.spring.i, r = tray.items[i];
      this.drawPiece(ctx, opts[i], this.piecePos(i, tray), r, this.rot, 1, this.lift, {});
    }
    if (held) {
      const r = tray.items[held.i];
      const over = D.nearness({ x: held.x, y: held.y }, card, 120);
      const sc = (1 + (LIFT - 1) * this.lift) * (1 - 0.4 * over);
      this.drawBeatFrame(ctx, { x: held.x, y: held.y }, r, sc, this.rot);
      this.drawPiece(ctx, opts[held.i], { x: held.x, y: held.y }, r, this.rot, sc, this.lift, {});
    }
    if (this.fly) this.drawFly(ctx, opts, tray);
    this.drawSparks(ctx);
    const sl = this.slot();
    this.drawPopups(ctx, card.x + card.w / 2, Math.min(sl.y + sl.h / 2, card.y + card.h - 20));
  }

  drawSlot(ctx, r, now, near, over) {
    const blink = reducedMotion() ? 0.8 : 0.55 + 0.45 * Math.abs(Math.sin(now * 4));
    const a = Math.min(1, 0.6 + near * 0.4) * (over ? 1 : blink);
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    ctx.globalAlpha = a;
    if (!r.frame) { ctx.fillStyle = over ? 'rgba(242,193,78,0.35)' : 'rgba(242,193,78,0.16)'; ctx.fillRect(x, y, w, h); }
    ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    ctx.strokeStyle = C.yellow; ctx.lineWidth = over ? 4 : 3; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    ctx.globalAlpha = 1;
  }

  drawGhost(ctx, r) {
    ctx.strokeStyle = C.slate; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.strokeRect(Math.round(r.x) + 1, Math.round(r.y) + 1, Math.round(r.w) - 2, Math.round(r.h) - 2);
    ctx.setLineDash([]);
  }

  drawBeatFrame(ctx, pos, size, sc, rot) {
    const now = audio.now();
    const ph = audio.phase(now);
    const near = Math.abs(audio.offsetFromBeat(now)) < 0.09;
    const w = size.w * sc, h = size.h * sc;
    const ins = D.frameInset(ph, 26) + 7;
    ctx.save();
    ctx.translate(pos.x, pos.y); ctx.rotate(rot);
    ctx.globalAlpha = 0.35 + 0.65 * ph;
    ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.strokeRect(-w / 2 - ins, -h / 2 - ins, w + ins * 2, h + ins * 2);
    ctx.lineWidth = 3; ctx.strokeStyle = near ? C.yellow : C.white; ctx.strokeRect(-w / 2 - ins, -h / 2 - ins, w + ins * 2, h + ins * 2);
    ctx.globalAlpha = 1;
    if (near) { ctx.lineWidth = 4; ctx.strokeStyle = C.yellow; ctx.strokeRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14); }
    ctx.restore();
  }

  drawFly(ctx, opts, tray) {
    const f = this.fly, p = f.t / f.dur;
    const e = D.easeOut(p);
    const at = D.lerpPt(f.from, f.to, e);
    const sc = LIFT + (0.35 - LIFT) * e;
    const rot = f.perfect ? f.rot0 * (1 - e) : f.rot0 * (1 - e) + 0.12 * e;
    ctx.globalAlpha = 1 - e * 0.85;
    this.drawPiece(ctx, opts[f.i], at, tray.items[f.i], rot, sc, 1 - e, {});
    ctx.globalAlpha = 1;
  }

  drawSparks(ctx) {
    for (const s of this.sparks) {
      if (s.t < 0) continue;
      const a = 1 - s.t / s.life;
      ctx.globalAlpha = Math.max(0, a);
      const x = Math.round(s.x), y = Math.round(s.y);
      ctx.fillStyle = C.ink; ctx.fillRect(x - 5, y - 2, 10, 4); ctx.fillRect(x - 2, y - 5, 4, 10);
      ctx.fillStyle = C.yellow; ctx.fillRect(x - 4, y - 1, 8, 2); ctx.fillRect(x - 1, y - 4, 2, 8);
      ctx.fillStyle = C.white; ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // A piece: a paper tile (thumbnail + name) or, for the line, a paper strip with the words.
  drawPiece(ctx, opt, c, r, rot, sc, lift, { focus = false, pulse = 0 } = {}) {
    if (!opt) return;
    const w = r.w, h = r.h;
    ctx.save();
    ctx.translate(Math.round(c.x), Math.round(c.y));
    ctx.rotate(rot); ctx.scale(sc, sc);
    const x = -Math.round(w / 2), y = -Math.round(h / 2);
    ctx.fillStyle = `rgba(8,6,16,${(0.35 + lift * 0.15).toFixed(2)})`;
    ctx.fillRect(x + 4 + lift * 7, y + 5 + lift * 10, w, h);
    if (focus || pulse > 0) {
      ctx.globalAlpha = focus ? 1 : 0.3 + 0.7 * (1 - pulse);
      ctx.fillStyle = C.yellow; ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = C.ink; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = C.white; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = C.light; ctx.fillRect(x, y + h - 4, w, 4); ctx.fillRect(x + w - 4, y, 4, h);
    if (this.stepId === 'line' || typeof opt.id === 'number') {
      // torn ends
      ctx.fillStyle = C.ink;
      for (let k = 0; k < h; k += 8) { ctx.fillRect(x, y + k, 3, 4); ctx.fillRect(x + w - 3, y + k + 4, 3, 4); }
      const f = fitText(ctx, opt.text, w - 28, h - 12, 18, 16, 1.2);
      const lh = f.px * 1.2;
      const top = y + h / 2 - (f.lines.length * lh) / 2 + 1;
      f.lines.forEach((ln, i) => text(ctx, ln, 0, top + i * lh, { px: f.px, color: C.ink, align: 'center', shadow: false }));
    } else {
      const thumbH = 64;
      this.drawThumb(ctx, opt.id, 0, y + 8 + thumbH / 2);
      const f = fitText(ctx, opt.name, w - 12, h - thumbH - 22, 16, 13, 1.15);
      const lh = f.px * 1.15;
      const top = y + thumbH + 16 + (h - thumbH - 20) / 2 - (f.lines.length * lh) / 2;
      f.lines.forEach((ln, i) => text(ctx, ln, 0, top + i * lh, { px: f.px, color: C.ink, align: 'center', shadow: false }));
    }
    ctx.restore();
  }

  // The picture on a tile, centred at cx,cy (in the piece's own transform).
  drawThumb(ctx, id, cx, cy) {
    ctx.imageSmoothingEnabled = false;
    const step = this.stepId;
    if (step === 'bg' || step === 'finish') {
      const cv = this.thumb(step, id);
      const x = Math.round(cx - THUMB.w / 2), y = Math.round(cy - THUMB.h / 2);
      ctx.fillStyle = C.ink; ctx.fillRect(x - 2, y - 2, THUMB.w + 4, THUMB.h + 4);
      ctx.drawImage(cv, x, y);
      return;
    }
    if (id === 'team') {
      const party = this.game.state.party.length ? this.game.state.party : ART.JOBS.slice(0, 4);
      const n = party.length, sw = 32, step2 = Math.min(26, Math.floor(96 / Math.max(1, n)));
      const total = step2 * (n - 1) + sw;
      party.forEach((job, i) => {
        const cv = spriteCv(job, 'down', 0);
        ctx.drawImage(cv, Math.round(cx - total / 2 + i * step2), Math.round(cy - cv.height), cv.width * 2, cv.height * 2);
      });
    } else {
      // Any other picture: its drawing, about 60px across (the wide committee a little more).
      const a = CV.picArt(id);
      if (!a) return;
      const dw = a.w <= 16 ? 48 : a.w <= 32 ? 60 : 72, dh = Math.round((dw * a.h) / a.w);
      ctx.drawImage(gridCanvas(a.key, a.rows), Math.round(cx - dw / 2), Math.round(cy - dh / 2 - (a.w <= 16 ? 2 : 0)), dw, dh);
    }
  }

  // A small swatch of the card art: the 160x112 rows scaled down on an offscreen canvas.
  thumb(step, id) {
    const base = step === 'finish' ? (this.game.state.card.bg || 'paper') : '';
    const key = step + ':' + id + ':' + base;
    let cv = this.thumbs.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = THUMB.w; cv.height = THUMB.h;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (step === 'bg') g.drawImage(gridCanvas('ahcB:bg:' + id, ART.cardBg(id)), 0, 0, THUMB.w, THUMB.h);
    else {
      g.drawImage(gridCanvas('ahcB:bg:' + base, ART.cardBg(base)), 0, 0, THUMB.w, THUMB.h);
      g.drawImage(gridCanvas('ahcB:fin:' + id, ART.cardFinish(id)), 0, 0, THUMB.w, THUMB.h);
    }
    this.thumbs.set(key, cv);
    return cv;
  }
}
