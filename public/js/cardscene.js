// The finished card: ask who it is from, the card arrives, send it. And the other end: somebody
// opens a link, taps the envelope, the card comes out.
// Contract: new CardScene(game, { received }). received: true when opened from a link
// (game.state is then the sender's state).
import { COPY } from '../data/copy.js';
import { SONG } from '../data/song.js';
import * as ART from '../data/art.js';
import {
  screen, VIEW_W, VIEW_H, C, text, fitText, button, presentView, gridCanvas, reducedMotion, FONT,
} from './render.js';
import { drawCardArt } from './cardview.js';
import {
  CARD_W, CARD_H, MAX_AGENCY, cleanAgency, shareUrl, homeUrl, earnedLayers, riseY, clamp01, easeOutCubic,
} from './logic-card.js';

const CARD_X = (VIEW_W - CARD_W) / 2; // 16: where the card rests in the view
const CARD_Y = 20;
const RISE = 1.4;          // seconds for the card to arrive
const OPEN = 0.35;         // envelope flap
const BUTTONS_AFTER = 0.5; // after landing
const COPIED_FOR = 2.2;

const P = (k, fb) => (ART.PALETTE && ART.PALETTE[k]) || fb;

// ---- the envelope, drawn in pixels -----------------------------------------------------
const ENV_W = 176, ENV_H = 116, FLAP_UP = 40;
let ENV = null;
function envelope() {
  if (ENV) return ENV;
  const ink = 'k', paper = 'w', light = 'l', mid = 'm';
  const W = ENV_W, H = ENV_H + FLAP_UP, O = FLAP_UP;
  const grid = () => Array.from({ length: H }, () => Array(W).fill('.'));
  const rows = (g) => g.map((r) => r.join(''));
  const half = W / 2;
  const vY = (x) => Math.round(ENV_H * 0.5 * (1 - Math.abs(x + 0.5 - half) / half));
  const tipY = (x) => Math.round(ENV_H * 0.58 * (1 - Math.abs(x + 0.5 - half) / half));
  const upY = (x) => Math.round(FLAP_UP * (1 - Math.abs(x + 0.5 - half) / half));
  const edge = (x, y) => x === 0 || x === W - 1 || y === 0 || y === ENV_H - 1;

  // inside of the envelope
  const back = grid();
  for (let y = 0; y < ENV_H; y++) for (let x = 0; x < W; x++) back[y + O][x] = edge(x, y) ? ink : (y < 6 ? mid : light);
  // the pocket: everything below the V, with seams from the bottom corners
  const front = grid();
  const seamTo = { x: half, y: ENV_H * 0.62 };
  for (let y = 0; y < ENV_H; y++) for (let x = 0; x < W; x++) {
    const v = vY(x);
    if (y < v) continue;
    let c = paper;
    if (y <= v + 1) c = ink;
    else {
      for (const cx of [0, W - 1]) {
        const t = (ENV_H - 1 - y) / (ENV_H - 1 - seamTo.y);
        if (t >= 0 && t <= 1 && Math.abs(x - (cx + (seamTo.x - cx) * t)) < 1) c = light;
      }
    }
    if (edge(x, y)) c = ink;
    front[y + O][x] = c;
  }
  // closed flap with a wax seal
  const closed = grid();
  for (let y = 0; y < ENV_H; y++) for (let x = 0; x < W; x++) {
    const t = tipY(x);
    if (y > t) continue;
    closed[y + O][x] = y >= t - 1 || edge(x, y) ? ink : (y >= t - 3 ? light : paper);
  }
  const sx = half, sy = Math.round(ENV_H * 0.58) - 4 + O;
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
    const d = Math.hypot(x + 0.5, y + 0.5);
    if (d > 7.6) continue;
    let c = d > 6.4 ? ink : (x + y > 4 ? 'R' : 'r');
    if (d < 3.2 && d > 2 && !(x > 0 && y > 0)) c = 'R';
    if (x === -3 && y === -4) c = 'y';
    closed[Math.floor(sy + y)][Math.floor(sx + x)] = c;
  }
  // open flap, standing up behind
  const open = grid();
  for (let x = 0; x < W; x++) {
    const u = upY(x);
    for (let y = O - u; y < O + 1; y++) open[y][x] = y <= O - u + 1 || x === 0 || x === W - 1 ? ink : (y > O - 4 ? mid : light);
  }
  for (const [x, y] of [[-2, 0], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]) open[O - FLAP_UP + 3 + y][half + x] = 'r';
  ENV = {
    back: gridCanvas('env:back', rows(back)), front: gridCanvas('env:front', rows(front)),
    closed: gridCanvas('env:closed', rows(closed)), open: gridCanvas('env:open', rows(open)),
  };
  return ENV;
}

// ---- snow and sparkle ------------------------------------------------------------------
const FLAKES = Array.from({ length: 44 }, (_, i) => {
  const r = (n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
  return { x: r(1) * VIEW_W, y: r(2) * (VIEW_H + 16), v: 6 + r(3) * 10, sway: 1 + r(4) * 3, big: r(5) > 0.8, ph: r(6) * 6.28 };
});
function snow(v, now, alpha = 1, still = false) {
  const t = still ? 0 : now;
  v.fillStyle = P('w', '#f4efe6');
  for (const f of FLAKES) {
    const y = ((f.y + t * f.v) % (VIEW_H + 16)) - 8;
    const x = Math.round(((f.x + Math.sin(t * 0.8 + f.ph) * f.sway) % VIEW_W + VIEW_W) % VIEW_W);
    v.globalAlpha = (f.big ? 0.9 : 0.55) * alpha;
    v.fillRect(x, Math.round(y), f.big ? 2 : 1, f.big ? 2 : 1);
  }
  v.globalAlpha = 1;
}
function backdrop(v) {
  v.fillStyle = P('n', '#1f2a56'); v.fillRect(0, 0, VIEW_W, VIEW_H);
  // a darker band at the top, stepped like an old gradient
  v.fillStyle = P('k', '#14121f');
  for (let i = 0; i < 4; i++) { v.globalAlpha = 0.55 - i * 0.12; v.fillRect(0, i * 6, VIEW_W, 6); }
  v.globalAlpha = 1;
  v.fillStyle = P('H', '#2b3050'); v.fillRect(0, VIEW_H - 10, VIEW_W, 10);
}
function sparkles(v, t) {
  // around the card edge, after it lands: twinkle in, then out
  const pts = [[CARD_X - 4, CARD_Y + 12], [CARD_X + CARD_W + 3, CARD_Y + 20], [CARD_X + 30, CARD_Y - 5], [CARD_X + CARD_W - 24, CARD_Y - 4],
    [CARD_X - 3, CARD_Y + CARD_H - 18], [CARD_X + CARD_W + 4, CARD_Y + CARD_H - 30], [CARD_X + 70, CARD_Y - 6], [CARD_X + 110, CARD_Y + CARD_H + 4]];
  pts.forEach(([x, y], i) => {
    const k = clamp01((t - i * 0.06) / 0.9);
    if (k <= 0 || k >= 1) return;
    const r = Math.round(Math.sin(k * Math.PI) * 3);
    v.fillStyle = i % 3 ? P('y', '#f2c14e') : P('w', '#f4efe6');
    v.fillRect(x, y - r, 1, r * 2 + 1); v.fillRect(x - r, y, r * 2 + 1, 1);
  });
}

export class CardScene {
  constructor(game, { received = false } = {}) {
    this.game = game;
    this.received = !!received;
    this.name = 'card';
    // name -> rise -> shown (in-game);  envelope -> opening -> shown (received)
    this.phase = this.received ? 'envelope' : 'name';
    this.t0 = 0;           // when the current phase started (game clock, s)
    this.now = 0;
    this.landedAt = null;
    this.focus = 0;
    this.copiedAt = -99;
    this.link = '';
    this.armed = null;
    this.rects = {};
    this.dom = [];
  }

  // ---- lifecycle ------------------------------------------------------------------
  enter() {
    const a = this.game.audio;
    if (a && a.start) a.start('walk');
    this.t0 = this.now = performance.now() / 1000;
    this.style = document.createElement('style');
    this.style.textContent = `
      .ahc-card-field { position: fixed; box-sizing: border-box; margin: 0; padding: 0 14px; z-index: 5;
        background: ${P('n', '#1f2a56')}; color: ${P('w', '#f4efe6')}; border: 3px solid ${P('w', '#f4efe6')};
        box-shadow: 0 0 0 3px ${P('k', '#14121f')}; border-radius: 0; outline: none;
        font: 700 20px ${FONT}; letter-spacing: 1px; text-transform: uppercase; text-align: center;
        -webkit-user-select: text; user-select: text; touch-action: manipulation; -webkit-appearance: none; appearance: none; }
      .ahc-card-field::placeholder { color: ${P('m', '#8a8fa3')}; text-transform: none; font-weight: 400; letter-spacing: 0; font-size: 16px; }
      .ahc-card-field:focus { border-color: ${P('y', '#f2c14e')}; }
      .ahc-card-link { position: fixed; box-sizing: border-box; margin: 0; padding: 0 8px; z-index: 5;
        background: ${P('k', '#14121f')}; color: ${P('l', '#c9cbd6')}; border: 1px solid ${P('h', '#3d4466')}; border-radius: 0;
        font: 400 14px ${FONT}; outline: none; -webkit-user-select: text; user-select: text; touch-action: manipulation; }
      .ahc-card-link:focus { border-color: ${P('l', '#c9cbd6')}; }`;
    document.head.appendChild(this.style);

    if (this.phase === 'name') {
      const f = document.createElement('input');
      f.type = 'text';
      f.className = 'ahc-card-field';
      f.maxLength = MAX_AGENCY;
      f.placeholder = COPY.card.agencyHint;
      f.autocomplete = 'off';
      f.spellcheck = false;
      f.setAttribute('autocapitalize', 'characters');
      f.setAttribute('autocorrect', 'off');
      f.setAttribute('enterkeyhint', 'done');
      f.setAttribute('aria-label', COPY.card.agencyPrompt);
      if (this.game.state.agency) f.value = this.game.state.agency;
      f.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); this.seal(); }
        else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); this.moveFocus(e.shiftKey ? -1 : 1); }
      });
      f.addEventListener('focus', () => { this.focus = 0; });
      // A long name shrinks to fit the field rather than scrolling out of sight.
      f.addEventListener('input', () => this.fitField());
      document.body.appendChild(f);
      this.field = f;
      this.dom.push(f);
      // Desktop: ready to type. (Phones ignore this without a tap, which is fine.)
      setTimeout(() => { if (this.field && this.phase === 'name' && !matchMedia('(pointer: coarse)').matches) this.field.focus(); }, 300);
    }

    this.onWinKey = (e) => {
      if (e.key !== 'Tab' || (e.target && e.target === this.field)) return;
      e.preventDefault();
      this.moveFocus(e.shiftKey ? -1 : 1);
    };
    // Sharing has to happen inside a gesture the browser counts as one. On a phone pointerdown
    // isn't one; pointerup is. So the share button arms on down and fires on up.
    this.onWinUp = (e) => {
      const id = this.armed;
      this.armed = null;
      if (!id) return;
      const r = this.rects[id];
      if (!r) return;
      const cr = screen.canvas.getBoundingClientRect();
      const x = e.clientX - cr.left, y = e.clientY - cr.top;
      if (x >= r.x - 8 && x < r.x + r.w + 8 && y >= r.y - 8 && y < r.y + r.h + 8) this.activate(id);
    };
    window.addEventListener('keydown', this.onWinKey, true);
    window.addEventListener('pointerup', this.onWinUp, true);
    this.place();
  }

  exit() {
    window.removeEventListener('keydown', this.onWinKey, true);
    window.removeEventListener('pointerup', this.onWinUp, true);
    for (const el of this.dom) el.remove();
    this.dom = [];
    this.field = null; this.linkEl = null;
    if (this.style) { this.style.remove(); this.style = null; }
  }

  // Lay out the DOM bits over the canvas (also on resize).
  place() {
    const L = screen.L;
    if (!L) return;
    const r = this.nameRects();
    if (this.field) { Object.assign(this.field.style, { left: r.field.x + 'px', top: r.field.y + 'px', width: r.field.w + 'px', height: r.field.h + 'px' }); this.fitField(); }
    if (this.linkEl) {
      const k = this.linkRect();
      Object.assign(this.linkEl.style, { left: k.x + 'px', top: k.y + 'px', width: k.w + 'px', height: k.h + 'px' });
    }
  }

  fitField() {
    const f = this.field;
    if (!f) return;
    const cs = getComputedStyle(f);
    const room = f.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
    const g = (this.measureCtx = this.measureCtx || document.createElement('canvas').getContext('2d'));
    const str = f.value.toUpperCase();
    let px = 20;
    for (; px > 12; px--) {
      g.font = `700 ${px}px ${FONT}`;
      if (g.measureText(str).width + str.length * (px >= 18 ? 1 : 0) <= room) break;
    }
    f.style.fontSize = px + 'px';
    f.style.letterSpacing = px >= 18 ? '1px' : '0';
  }

  // Name screen, all in the top half so it stays usable with a phone keyboard up.
  nameRects() {
    const L = screen.L;
    // the whole screen width (not just the view), so the hint isn't cut on narrow phones
    const w = Math.min(L.cssW - 32, 440);
    const x = Math.round((L.cssW - w) / 2);
    // below the speaker button in the top right (34px)
    const top = L.viewY + 40;
    const prompt = { x: x + 8, y: top, w: w - 16, h: 32 };
    const field = { x, y: top + 42, w, h: 54 };
    const bw = Math.min(w, 280);
    const done = { x: Math.round((L.cssW - bw) / 2), y: field.y + field.h + 16, w: bw, h: 60 };
    return { prompt, field, done };
  }
  panelButtons() {
    const L = screen.L;
    const w = Math.min(L.cssW - 32, 400);
    const x = Math.round((L.cssW - w) / 2);
    const y0 = L.panelY + Math.max(12, Math.min(20, Math.round(L.panelH * 0.04)));
    if (this.received) return { make: { x, y: y0, w, h: 68 } };
    return { share: { x, y: y0, w, h: 64 }, again: { x: x + Math.round(w * 0.15), y: y0 + 64 + 34, w: Math.round(w * 0.7), h: 58 } };
  }
  // The link, always there to copy by hand; the hint sits just above it when copying was refused.
  linkRect() {
    const L = screen.L;
    const b = this.panelButtons();
    const w = Math.min(L.cssW - 32, 400);
    const top = b.again.y + b.again.h + 34;
    return { x: Math.round((L.cssW - w) / 2), y: Math.min(L.cssH - 52, top), w, h: 44 };
  }
  focusables() {
    if (this.phase === 'name') return ['field', 'done'];
    if (this.phase === 'shown' && this.buttonsUp()) return this.received ? ['make'] : ['share', 'again'];
    return [];
  }
  moveFocus(d) {
    const f = this.focusables();
    if (!f.length) return;
    this.focus = (this.focus + d + f.length) % f.length;
    if (this.field) { if (f[this.focus] === 'field') this.field.focus(); else this.field.blur(); }
  }

  // ---- the steps ------------------------------------------------------------------
  seal() {
    if (this.phase !== 'name') return;
    const st = this.game.state;
    st.agency = cleanAgency(this.field ? this.field.value : '');
    if (this.field) { this.field.blur(); this.field.remove(); this.dom = this.dom.filter((e) => e !== this.field); this.field = null; }
    this.go('rise');
  }
  open() {
    if (this.phase !== 'envelope') return;
    const a = this.game.audio;
    if (a) {
      if (a.unlock) a.unlock();
      if (a.start) a.start('walk');
      // The sender earned these. The bells wait for the card.
      for (const name of earnedLayers(this.game.state, SONG.layerOrder)) if (name !== 'card') a.unlockLayer(name);
    }
    this.go('opening');
  }
  go(phase) {
    this.phase = phase;
    this.t0 = this.now;
    this.focus = 0;
    if (reducedMotion() && (phase === 'rise' || phase === 'opening')) this.land();
  }
  land() {
    if (this.landedAt !== null) return;
    this.phase = 'shown';
    this.t0 = this.landedAt = this.now;
    const a = this.game.audio;
    if (a) {
      if (this.received) for (const name of earnedLayers(this.game.state, SONG.layerOrder)) a.unlockLayer(name);
      a.unlockLayer('card');
      if (a.stinger) a.stinger('unlock');
    }
    this.link = shareUrl(location.origin, location.pathname, this.game.state);
    if (this.received) return; // nothing to send on: one button, make your own
    const el = document.createElement('input');
    el.type = 'text'; el.readOnly = true; el.className = 'ahc-card-link'; el.value = this.link;
    el.setAttribute('aria-label', COPY.card.share);
    el.addEventListener('focus', () => el.select());
    el.addEventListener('pointerup', () => el.select());
    el.style.visibility = 'hidden';
    document.body.appendChild(el);
    this.linkEl = el;
    this.dom.push(el);
    this.place();
  }
  buttonsUp() { return this.phase === 'shown' && this.now - this.landedAt >= (reducedMotion() ? 0 : BUTTONS_AFTER); }

  activate(id) {
    if (id === 'done' || id === 'field') { if (id === 'field' && this.field) this.field.focus(); else this.seal(); return; }
    if (id === 'share') { this.share(); return; }
    if (id === 'again' || id === 'make') { location.assign(homeUrl(location.origin, location.pathname)); }
  }

  // Inside the gesture: the share sheet where there is one (and we're not in a frame),
  // otherwise the clipboard; if both are refused, the link is selected for copying by hand.
  share() {
    const url = this.link || shareUrl(location.origin, location.pathname, this.game.state);
    let framed = true;
    try { framed = window.top !== window.self; } catch { framed = true; }
    const copy = () => {
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('no clipboard');
        return navigator.clipboard.writeText(url).then(() => { this.copiedAt = this.now; this.shared = 'clipboard'; }, () => this.selectLink());
      } catch { this.selectLink(); return Promise.resolve(); }
    };
    if (navigator.share && !framed) {
      try {
        return navigator.share({ title: COPY.title, url }).then(() => { this.shared = 'share'; }, (e) => {
          if (e && e.name === 'AbortError') return null;
          return copy();
        });
      } catch { return copy(); }
    }
    return copy();
  }
  selectLink() {
    this.shared = 'manual';
    this.copiedAt = -99;
    if (!this.linkEl) return;
    this.linkEl.focus();
    this.linkEl.select();
    try { this.linkEl.setSelectionRange(0, this.linkEl.value.length); } catch { /* ignore */ }
  }

  // ---- input ----------------------------------------------------------------------
  onButton(id) {
    if (id === 'share') { this.armed = 'share'; this.focus = 0; return; }
    this.activate(id);
  }
  onTap() { if (this.phase === 'envelope') this.open(); }
  onKey(k) {
    if (this.phase === 'envelope') { if (k === 'use') this.open(); return; }
    if (k === 'left' || k === 'up') { this.moveFocus(-1); return; }
    if (k === 'right' || k === 'down') { this.moveFocus(1); return; }
    if (k === 'use') {
      const f = this.focusables();
      if (f.length) this.activate(f[this.focus] || f[0]);
    }
  }

  update(dt, now) {
    this.now = now;
    const t = now - this.t0;
    if (this.phase === 'rise' && t >= RISE) this.land();
    if (this.phase === 'opening' && t >= OPEN + RISE) this.land();
    if (this.linkEl) this.linkEl.style.visibility = this.buttonsUp() ? 'visible' : 'hidden';
  }

  // ---- drawing --------------------------------------------------------------------
  draw(now) {
    this.now = now;
    const { ctx, L } = screen;
    const v = screen.vctx;
    const still = reducedMotion();
    const t = now - this.t0;
    const st = this.game.state;
    backdrop(v);
    snow(v, now, 0.7, still);

    if (this.phase === 'name' || this.phase === 'rise' || this.phase === 'shown') this.drawParty(v, now, still);

    if (this.phase === 'envelope' || this.phase === 'opening') {
      const E = envelope();
      const ex = Math.round((VIEW_W - ENV_W) / 2);
      if (this.phase === 'envelope') {
        const bob = still ? 0 : (this.game.audio && this.game.audio.phase ? (this.game.audio.phase() < 0.2 ? -1 : 0) : 0);
        const ey = 30 + bob;
        v.drawImage(E.back, ex, ey - FLAP_UP); v.drawImage(E.front, ex, ey - FLAP_UP); v.drawImage(E.closed, ex, ey - FLAP_UP);
      } else {
        const k = clamp01((t - OPEN) / RISE);
        const ey = 30 + Math.round(easeInQuad(k) * (VIEW_H + 20));
        const cy = riseY(32, CARD_Y, k);
        if (t < OPEN * 0.5) { v.drawImage(E.back, ex, ey - FLAP_UP); v.drawImage(E.front, ex, ey - FLAP_UP); v.drawImage(E.closed, ex, ey - FLAP_UP); }
        else {
          v.drawImage(E.open, ex, ey - FLAP_UP); v.drawImage(E.back, ex, ey - FLAP_UP);
          this.drawCard(v, CARD_X, cy, st, false);
          v.drawImage(E.front, ex, ey - FLAP_UP);
        }
      }
    } else if (this.phase === 'rise') {
      this.drawCard(v, CARD_X, riseY(VIEW_H + 4, CARD_Y, t / RISE), st, true);
    } else if (this.phase === 'shown') {
      this.drawCard(v, CARD_X, CARD_Y, st, true);
      if (!still) sparkles(v, now - this.landedAt);
    }
    // a little snow in front, once the card is out
    if (this.phase !== 'name' && !still) snow(v, now * 1.3 + 40, 0.5);
    presentView();

    if (this.phase === 'name') this.drawName(ctx, L);
    else if (this.phase === 'envelope') this.drawEnvelopeText(ctx, L, now);
    else if (this.buttonsUp()) this.drawButtons(ctx, L);
  }

  drawCard(v, x, y, st, shadow) {
    if (shadow) { v.fillStyle = 'rgba(10,8,20,0.55)'; v.fillRect(x + 3, y + 3, CARD_W, CARD_H); }
    drawCardArt(v, st, x, y, 1, this.now);
  }

  drawParty(v, now, still) {
    const party = (this.game.state.party || []).filter((j) => typeof j === 'string').slice(0, 4);
    const n = party.length, gap = 26;
    const x0 = Math.round(VIEW_W / 2 - ((n - 1) * gap) / 2 - ART.SPRITE_W / 2);
    party.forEach((job, i) => {
      const f = still ? 0 : Math.floor(now * 1.6 + i * 0.37) % 2;
      const cv = gridCanvas(`s:${job}:down:${f}`, ART.sprite(job, 'down', f));
      v.drawImage(cv, x0 + i * gap, VIEW_H - cv.height);
    });
  }

  drawName(ctx, L) {
    const r = this.nameRects();
    const f = fitText(ctx, COPY.card.agencyPrompt, r.prompt.w, r.prompt.h, 26, 16, 1.2);
    f.lines.forEach((ln, i) => text(ctx, ln, r.prompt.x + r.prompt.w / 2, r.prompt.y + i * f.px * 1.2, { px: f.px, color: C.yellow, align: 'center' }));
    this.rects.done = r.done;
    // the field itself is a DOM input over this spot; hitting the spot focuses it (keyboard users)
    button(ctx, 'done', r.done.x, r.done.y, r.done.w, r.done.h, COPY.card.done, { px: 22, focus: this.focus === 1 });
  }

  drawEnvelopeText(ctx, L, now) {
    const y = L.panelY + Math.min(48, L.panelH * 0.12);
    const f = fitText(ctx, COPY.card.received, L.panelW - 40, 80, 26, 16, 1.2);
    f.lines.forEach((ln, i) => text(ctx, ln, L.panelX + L.panelW / 2, y + i * f.px * 1.2, { px: f.px, color: C.yellow, align: 'center' }));
    if (reducedMotion() || Math.floor(now * 1.6) % 2 === 0) {
      text(ctx, COPY.card.open, L.panelX + L.panelW / 2, y + f.lines.length * f.px * 1.2 + 40, { px: 20, align: 'center' });
    }
  }

  drawButtons(ctx, L) {
    const b = this.panelButtons();
    const ids = this.focusables();
    if (this.received) {
      this.rects.make = b.make;
      button(ctx, 'make', b.make.x, b.make.y, b.make.w, b.make.h, COPY.card.makeYours, { px: 22, focus: ids[this.focus] === 'make' });
      return;
    }
    this.rects.share = b.share; this.rects.again = b.again;
    button(ctx, 'share', b.share.x, b.share.y, b.share.w, b.share.h, COPY.card.share, { px: 22, focus: ids[this.focus] === 'share' });
    if (this.now - this.copiedAt < COPIED_FOR) {
      text(ctx, COPY.card.copied, L.cssW / 2, b.share.y + b.share.h + 12, { px: 16, color: C.yellow, align: 'center' });
    }
    button(ctx, 'again', b.again.x, b.again.y, b.again.w, b.again.h, COPY.card.again, { px: 18, focus: ids[this.focus] === 'again' });
    if (this.shared === 'manual' && COPY.card.copyHint) {
      const k = this.linkRect();
      text(ctx, COPY.card.copyHint, L.cssW / 2, k.y - 24, { px: 15, color: C.yellow, align: 'center' });
    }
  }
}

function easeInQuad(t) { const k = clamp01(t); return k * k; }
