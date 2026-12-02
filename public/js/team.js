// The team screen: an old-school party select, straight after the title.
// Four slots in a row; each flips through the jobs (one of each at most). Slot one is you.
// A detail box under the row shows the selected slot's face, name, line and two moves. One button starts the game.
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { MOVES } from '../data/battles.js';
import { audio } from './audio.js';
import { screen, C, text, fitText, font, windowBox, blit, iconCv, spriteCv, face, button, reducedMotion } from './render.js';
import { DEFAULT_TEAM, flipSlot, teamFromSlots, vSwipe, flourish, FLOURISH } from './logic-team.js';

const FLIP = 0.2;      // seconds for a flip's slide
const GAP = 5;         // between slots

// The biggest px (max..min) at which one line fits maxW; below min it squeezes sideways instead (sx < 1).
function fitLine(ctx, str, maxW, max, min, weight = 700) {
  for (let px = max; px >= min; px--) {
    ctx.font = font(px, weight);
    const w = ctx.measureText(str).width;
    if (w <= maxW) return { px, sx: 1, w };
  }
  ctx.font = font(min, weight);
  const w = ctx.measureText(str).width;
  return { px: min, sx: Math.max(0.7, maxW / w), w: Math.min(maxW, w) };
}
function squeezed(ctx, str, cx, y, f, opts) {
  if (f.sx >= 1) { text(ctx, str, cx, y, { ...opts, px: f.px, align: 'center' }); return; }
  ctx.save(); ctx.translate(Math.round(cx), Math.round(y)); ctx.scale(f.sx, 1);
  text(ctx, str, 0, 0, { ...opts, px: f.px, align: 'center' });
  ctx.restore();
}

export class TeamScene {
  // locked: slot one was chosen on the title (THAT'S ME) and can't be flipped here; this screen is then
  // only about the other three, and opens on the first of them.
  constructor(game, { slots = DEFAULT_TEAM, locked = false } = {}) {
    this.game = game;
    this.name = 'team';
    this.slots = slots.slice();
    this.locked = !!locked;
    this.selected = this.locked ? 1 : 0;
    this.anim = [];     // per slot: { t, dir } of the last flip
    this.fx = [];       // per slot: when its job's flourish started (a small version of one of their moves)
    this.press = null;  // { i, zone, t }: an arrow just pressed, for its flash
    this.gone = false;
    this.rects = null;
  }
  enter() { this.fx[0] = audio.now() + 0.35; }   // you go first, just after the screen arrives
  update() {}

  // ---- rules ----------------------------------------------------------------
  flip(i, step) {
    if (this.gone || i < 0 || i >= this.slots.length) return false;
    if (this.locked && i === 0) { this.select(0); return false; }   // you already said who you are
    const next = flipSlot(this.slots, i, step, ART.JOBS);
    this.selected = i;
    if (next[i] === this.slots[i]) return false;
    this.slots = next;
    this.anim[i] = { t: audio.now(), dir: step };
    this.fx[i] = audio.now() + FLIP;   // the newcomer shows what they do, once they've slid in
    audio.stinger('good');
    return true;
  }
  select(i) {
    if (i < 0 || i >= this.slots.length) return;
    if (i !== this.selected) { audio.stinger('good'); this.fx[i] = audio.now(); }
    this.selected = i;
  }
  go() {
    if (this.gone) return;
    this.gone = true;
    const { party, bench } = teamFromSlots(this.slots, ART.JOBS);
    this.game.state.party = party;
    this.game.state.bench = bench;
    this.game.goRoom('bullpen');
  }

  // ---- layout ---------------------------------------------------------------
  layout() {
    const { ctx, L } = screen;
    const X = L.colX + 6, W = L.colW - 12;
    const titleY = 14, titleH = 32;
    const btnH = 72, btnY = L.cssH - 14 - btnH;
    const sw = Math.floor((W - GAP * 3) / 4);
    const rowW = sw * 4 + GAP * 3, rowX = Math.round(X + (W - rowW) / 2);
    // The detail box: portrait at 3x if the screen is tall enough, else 2x.
    const tall = L.cssH >= 700;
    const ps = tall ? 3 : 2, pad = 12;
    const job = this.slots[this.selected];
    const info = COPY.jobs[job] || {};
    const colX = pad + 32 * ps + 12, colW = W - colX - pad;
    const nameF = fitLine(ctx, info.name || '', colW, 22, 16);
    const lineF = fitText(ctx, info.line || '', colW, 999, tall ? 18 : 16, 14, 1.3, 3);
    // The box is as tall as the longest job needs, so it (and the row above it) never moves when you flip.
    const textH = Math.max(...ART.JOBS.map((id) => {
      const o = COPY.jobs[id] || {};
      const nf = fitLine(ctx, o.name || '', colW, 22, 16);
      const lf = fitText(ctx, o.line || '', colW, 999, tall ? 18 : 16, 14, 1.3, 3);
      return nf.px * 1.25 + 6 + lf.lines.length * lf.px * 1.3;
    }));
    const chipH = 40;
    const dh = Math.round(pad + Math.max(32 * ps, textH) + 10 + chipH + pad);
    const dY = btnY - 14 - dh;
    // The slots fill what's left between the title (and the YOU tab) and the detail box, up to a cap.
    const tabH = 24, pointer = 10;
    const avail = dY - pointer - 4 - (titleY + titleH + 12 + tabH);
    const sh = Math.max(200, Math.min(300, avail));
    const sY = dY - pointer - 4 - sh;
    // Sprite scale: 3x if a whole sprite and its name fit the middle third, else 2x.
    const sc = sh / 3 >= 24 * 3 + 22 ? 3 : 2;
    const slots = this.slots.map((_, i) => {
      const x = rowX + i * (sw + GAP), th = Math.round(sh / 3);
      return { x, y: sY, w: sw, h: sh, up: { x, y: sY, w: sw, h: th }, mid: { x, y: sY + th, w: sw, h: sh - th * 2 }, down: { x, y: sY + sh - th, w: sw, h: th } };
    });
    // The title sits in the middle of the space above the row (never under the speaker button's 44px).
    const tY = Math.max(titleY, Math.round((sY - tabH - titleH) / 2));
    return {
      X, W, title: { y: tY, h: titleH }, tab: { x: slots[0].x, y: sY - tabH, w: sw, h: tabH },
      slots, sc, sw, sh, detail: { x: X, y: dY, w: W, h: dh, ps, pad, colX, colW, nameF, lineF, chipH },
      btn: { x: X, y: btnY, w: W, h: btnH },
    };
  }

  // ---- drawing --------------------------------------------------------------
  draw(now) {
    const { ctx, L } = screen;
    const R = this.layout();
    this.rects = R;
    const still = reducedMotion();
    const at = audio.now();
    // A quiet backdrop: the office floor under the row.
    ctx.fillStyle = C.ink; ctx.fillRect(0, 0, L.cssW, L.cssH);
    // Title, clear of the speaker button in the top-right corner.
    const tf = fitLine(ctx, COPY.team.title, R.W - 104, 28, 20);
    squeezed(ctx, COPY.team.title, R.X + R.W / 2, R.title.y, tf, { color: C.yellow });
    R.title = { ...R.title, px: tf.px, text: COPY.team.title };

    const beat = audio.beatIndex(at);
    R.slots.forEach((s, i) => this.drawSlot(ctx, s, i, R, beat, at, still));

    // YOU: a gold tab on top of slot one.
    const tb = R.tab;
    ctx.fillStyle = C.yellow; ctx.fillRect(tb.x, tb.y, tb.w, tb.h + 3);
    const yf = fitLine(ctx, COPY.team.you, tb.w - 8, 16, 14);
    squeezed(ctx, COPY.team.you, tb.x + tb.w / 2, tb.y + 4, yf, { color: C.ink, shadow: false });

    this.drawDetail(ctx, R);
    button(ctx, 'go', R.btn.x, R.btn.y, R.btn.w, R.btn.h, COPY.team.go, { px: 24 });
  }

  drawSlot(ctx, s, i, R, beat, at, still) {
    const sel = i === this.selected, you = i === 0;
    const job = this.slots[i];
    // Frame: slot one gold; the selected slot lit; the rest quiet.
    ctx.fillStyle = C.ink; ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = you ? C.yellow : sel ? C.white : C.slate;
    const b = you || sel ? 3 : 2;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = sel ? C.navy : '#15162b';
    ctx.fillRect(s.x + b, s.y + b, s.w - b * 2, s.h - b * 2);
    if (sel && you) { ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.strokeRect(s.x - 3, s.y - 3, s.w + 6, s.h + 6); }
    // The selected slot points down at the detail box.
    if (sel) {
      const cx = Math.round(s.x + s.w / 2), y = s.y + s.h + 3;
      ctx.fillStyle = you ? C.yellow : C.white;
      ctx.beginPath(); ctx.moveTo(cx - 9, y); ctx.lineTo(cx + 9, y); ctx.lineTo(cx, y + 9); ctx.fill();
    }
    // The arrows, in the middle of the top and bottom thirds. A pressed arrow flashes.
    const as = s.w >= 80 ? 3 : 2;
    for (const [zone, id] of [['up', 'flipUp'], ['down', 'flipDown']]) {
      const z = s[zone], cv = iconCv(id);
      if (!cv || (this.locked && you)) continue;   // no arrows on a slot that can't be flipped
      const x = Math.round(s.x + s.w / 2 - 8 * as), y = Math.round(z.y + z.h / 2 - 8 * as + (zone === 'up' ? 6 : -6));
      const pr = this.press && this.press.i === i && this.press.zone === zone && at - this.press.t < 0.15;
      blit(ctx, cv, x, y + (pr ? (zone === 'up' ? -2 : 2) : 0), as);
    }
    // The job: walking in place on the beat, sliding in from the side it was flipped from.
    const a = this.anim[i];
    const k = a && !still ? Math.min(1, (at - a.t) / FLIP) : 1;
    const slide = Math.round((1 - (1 - (1 - k) * (1 - k))) * 22 * (a ? a.dir : 0));
    // Their flourish, if one is playing (never with reduced motion).
    const f = !still && this.fx[i] != null ? flourish(job, (at - this.fx[i]) / FLOURISH) : null;
    const frame = f && f.hold ? 0 : f && (f.run || f.nod) ? Math.floor(at * 8) % 2 : beat % 2;
    const sc = R.sc, cv = spriteCv(job, (f && f.dir) || 'down', frame);
    const nameH = 20, blockH = 24 * sc + 4 + nameH;
    const top = Math.round(s.mid.y + (s.mid.h - blockH) / 2) + slide;
    const sx = Math.round(s.x + s.w / 2 - 8 * sc);
    ctx.save(); ctx.beginPath(); ctx.rect(s.x + b, s.y + b, s.w - b * 2, s.h - b * 2); ctx.clip();
    ctx.globalAlpha = 0.35 + 0.65 * k;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(sx + 2 * sc, top + 22 * sc, 12 * sc, 2 * sc);  // a shadow under the feet
    const fdx = f ? Math.round((f.dx || 0) * sc) : 0, fdy = f ? Math.round((f.dy || 0) * sc) : 0;
    blit(ctx, cv, sx + fdx, top + fdy - (frame % 2 && !still ? sc : 0), sc);
    if (f && f.icon) { ctx.globalAlpha = Math.max(0, Math.min(1, f.alpha == null ? 1 : f.alpha)); blit(ctx, iconCv(f.icon), sx + Math.round(f.ix * sc), top + Math.round(f.iy * sc), sc); ctx.globalAlpha = 0.35 + 0.65 * k; }
    s.fx = f ? (f.icon || (f.run ? 'run' : 'pose')) : null;
    const name = (COPY.jobs[job] || {}).name || job;
    const nf = fitLine(ctx, name, s.w - 8, 15, 14);
    squeezed(ctx, name, s.x + s.w / 2, top + 24 * sc + 4, nf, { color: sel || you ? C.white : C.light });
    if (k < 1) { ctx.globalAlpha = (1 - k) * 0.5; ctx.fillStyle = '#ffffff'; ctx.fillRect(s.mid.x, s.mid.y, s.mid.w, s.mid.h); }
    ctx.restore(); ctx.globalAlpha = 1;
    s.nameFit = { px: nf.px, sx: nf.sx };
  }

  drawDetail(ctx, R) {
    const d = R.detail, job = this.slots[this.selected];
    const info = COPY.jobs[job] || {};
    windowBox(ctx, d.x, d.y, d.w, d.h);
    const px0 = d.x + d.pad, py0 = d.y + d.pad;
    ctx.fillStyle = '#1f2754'; ctx.fillRect(px0 - 2, py0 - 2, 32 * d.ps + 4, 32 * d.ps + 4);
    face(ctx, job, px0, py0, 32 * d.ps);
    const tx = d.x + d.colX;
    squeezedLeft(ctx, info.name || '', tx, py0, d.nameF, C.yellow);
    let y = py0 + d.nameF.px * 1.25 + 6;
    d.lineF.lines.forEach((ln) => { text(ctx, ln, tx, y, { px: d.lineF.px, color: C.white, weight: 400 }); y += d.lineF.px * 1.3; });
    // The two moves, by name, as chips.
    const moves = (MOVES[job] || []).slice(0, 2);
    const cy = d.y + d.h - d.pad - d.chipH, cw = Math.floor((d.w - d.pad * 2 - 8) / 2);
    d.chips = moves.map((m, i) => {
      const x = d.x + d.pad + i * (cw + 8);
      ctx.fillStyle = C.ink; ctx.fillRect(x, cy, cw, d.chipH);
      ctx.fillStyle = C.slate; ctx.fillRect(x + 2, cy + 2, cw - 4, d.chipH - 4);
      ctx.fillStyle = '#262d5c'; ctx.fillRect(x + 4, cy + 4, cw - 8, d.chipH - 8);
      const f = fitLine(ctx, m.name, cw - 16, 16, 14);
      squeezed(ctx, m.name, x + cw / 2, cy + d.chipH / 2 - f.px / 2 - 1, f, { color: C.cyan });
      return { x, y: cy, w: cw, h: d.chipH, text: m.name, px: f.px, sx: f.sx };
    });
    d.job = job; d.name = info.name; d.line = info.line;
  }

  // ---- input ------------------------------------------------------------------
  slotAt(p) {
    const R = this.rects; if (!R) return null;
    for (let i = 0; i < R.slots.length; i++) {
      const s = R.slots[i];
      if (p.x >= s.x - GAP / 2 && p.x < s.x + s.w + GAP / 2 && p.y >= s.y && p.y < s.y + s.h) {
        const zone = p.y < s.up.y + s.up.h ? 'up' : p.y >= s.down.y ? 'down' : 'mid';
        return { i, zone };
      }
    }
    return null;
  }
  onTap(p) {
    const hit = this.slotAt(p);
    if (!hit) return;
    if (hit.zone === 'mid' || (this.locked && hit.i === 0)) { this.select(hit.i); return; }
    this.press = { i: hit.i, zone: hit.zone, t: audio.now() };
    this.flip(hit.i, hit.zone === 'up' ? -1 : 1);
  }
  onUp(p, t, start) {
    const dir = vSwipe(p.x - start.x, p.y - start.y);
    if (!dir) return;
    const hit = this.slotAt(start);
    if (hit) this.flip(hit.i, dir === 'up' ? -1 : 1);
  }
  onButton(id) { if (id === 'go') this.go(); }
  onKey(k) {
    if (k === 'left') this.select(Math.max(0, this.selected - 1));
    else if (k === 'right') this.select(Math.min(this.slots.length - 1, this.selected + 1));
    else if (k === 'up') this.flip(this.selected, -1);
    else if (k === 'down') this.flip(this.selected, 1);
    else if (k === 'use') this.go();
  }

  // For tests.
  debugInfo() {
    const R = this.rects;
    return {
      slots: this.slots.slice(), selected: this.selected, gone: this.gone, locked: this.locked,
      rects: R ? { title: R.title, tab: R.tab, slots: R.slots.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, up: s.up, mid: s.mid, down: s.down, nameFit: s.nameFit, fx: s.fx || null })),
        detail: { x: R.detail.x, y: R.detail.y, w: R.detail.w, h: R.detail.h, job: R.detail.job, name: R.detail.name, line: R.detail.line, chips: R.detail.chips,
          linePx: R.detail.lineF.px, lines: R.detail.lineF.lines.length, portrait: 32 * R.detail.ps }, btn: R.btn, sc: R.sc } : null,
    };
  }
}

function squeezedLeft(ctx, str, x, y, f, color) {
  if (f.sx >= 1) { text(ctx, str, x, y, { px: f.px, color }); return; }
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(f.sx, 1);
  text(ctx, str, 0, 0, { px: f.px, color }); ctx.restore();
}
