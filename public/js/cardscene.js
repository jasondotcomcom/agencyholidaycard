// The finished card: the title comes back and the player signs its blank (HAPPY HOLIDAYS FROM ____),
// the card arrives, send it. And the other end: somebody opens a link, taps the envelope, the card
// comes out. Under every card: who made the toy. Under the maker's own: how they played.
// Contract: new CardScene(game, { received }). received: true when opened from a link
// (game.state is then the sender's state).
import { COPY } from '../data/copy.js';
import { SONG } from '../data/song.js';
import * as ART from '../data/art.js';
import {
  screen, VIEW_W, VIEW_H, C, text, fitText, button, presentView, gridCanvas, reducedMotion, FONT, iconCv, blit, ui,
} from './render.js';
import { drawCardArt, signoffBox } from './cardview.js';
import { titleBlankLayout, TITLE_BLANK } from './menus.js';
import {
  CARD_W, CARD_H, MAX_AGENCY, cleanAgency, shareUrl, homeUrl, basePathFrom, earnedLayers, riseY, clamp01, easeOutCubic,
  envelopeText, envelopeParts, signedByDefault, slugFor, runText, parseRunParam, committeeScore, scoreText, countText,
} from './logic-card.js';

const CARD_X = (VIEW_W - CARD_W) / 2; // 16: where the card rests in the view
const CARD_Y = 20;
const RISE = 1.4;          // seconds for the card to arrive
const OPEN = 0.35;         // envelope flap
const BUTTONS_AFTER = 0.5; // after landing
const COPIED_FOR = 2.2;
const TITLE_IN = 0.55;     // the title coming back on the signing screen
const BLINK = 1.6;         // "tap to open", as the title screen's "tap to start"
const ROW = 32;            // tap height of each footer link line
const SAVE_SCALE = 8;      // the saved picture: 160x112 card pixels, each eight across
const COUNT_H = 20;       // the "N holiday cards made" line above the footer, when the count is known
// Where the count lives. Nothing is asked on a local address (the playthroughs have no server behind them)
// unless a test sets window.__countUrl.
const countUrl = () => {
  if (typeof window === 'undefined') return '';
  if (window.__countUrl) return window.__countUrl;
  const h = window.location.hostname;
  return !h || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' ? '' : '/api/count';
};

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
    this.countStr = '';      // "N holiday cards made", once the counter has answered
    this.name = 'card';
    // name -> rise -> shown (in-game);  envelope -> opening -> shown (received)
    this.phase = this.received ? 'envelope' : 'name';
    this.t0 = null;        // when the current phase started (game clock, s); set on the first frame
    this.now = 0;
    this.landedAt = null;
    this.focus = 0;
    this.copiedAt = -99;
    this.link = '';
    this.armed = null;
    this.rects = {};
    this.dom = [];
    this.anchors = {};     // id -> <a> over the screen (footer links, the default signature)
  }

  // The path the game lives under ('/' or '/test'), from main.js when it says so.
  basePath() {
    const b = this.game.basePath;
    return typeof b === 'string' && b ? b : basePathFrom(location.pathname);
  }
  home() { return homeUrl(location.origin, this.basePath()); }
  shareLink() { return shareUrl(location.origin, this.basePath(), this.game.state); }

  // ---- lifecycle ------------------------------------------------------------------
  enter() {
    const a = this.game.audio;
    if (a && a.start) a.start('walk');
    // Tests only: ?run=4,5,3,dog.logo seeds the strip when nothing was recorded.
    if (!this.received && !runText(this.game.run)) {
      let seed = null;
      try { seed = parseRunParam(new URLSearchParams(location.search).get('run')); } catch { seed = null; }
      if (seed) this.game.run = seed;
    }
    const y = P('y', '#f2c14e'), ink = P('k', '#14121f'), light = P('l', '#c9cbd6'), mid = P('m', '#8a8fa3');
    this.style = document.createElement('style');
    this.style.textContent = `
      .ahc-card-field { position: fixed; box-sizing: border-box; margin: 0; padding: 0 4px; z-index: 5;
        background: transparent; color: ${y}; caret-color: ${y}; border: 0; border-radius: 0; outline: none;
        font: 700 30px ${FONT}; letter-spacing: 0; text-transform: uppercase; text-align: center;
        text-shadow: 1px 1px 0 ${ink};
        -webkit-user-select: text; user-select: text; touch-action: manipulation; -webkit-appearance: none; appearance: none; }
      .ahc-card-field::placeholder { color: ${mid}; opacity: 0.75; text-transform: none; font-weight: 400; letter-spacing: 0; text-shadow: none; }
      .ahc-card-field:focus-visible { outline: none; }
      .ahc-card-link { position: fixed; box-sizing: border-box; margin: 0; padding: 0 8px; z-index: 5;
        background: ${ink}; color: ${light}; border: 1px solid ${P('h', '#3d4466')}; border-radius: 0;
        font: 400 14px ${FONT}; outline: none; -webkit-user-select: text; user-select: text; touch-action: manipulation; }
      .ahc-card-link:focus { border-color: ${light}; }
      .ahc-foot { position: fixed; z-index: 5; margin: 0; padding: 0; box-sizing: border-box; text-align: center; white-space: nowrap;
        font-family: ${FONT}; font-weight: 400; color: ${mid}; line-height: ${ROW}px; height: ${ROW}px; overflow: visible;
        text-shadow: 1px 1px 0 ${ink}; touch-action: manipulation; -webkit-touch-callout: default; }
      .ahc-foot a { display: inline-block; height: ${ROW}px; line-height: ${ROW}px; padding: 0; color: inherit;
        text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px;
        text-decoration-color: rgba(201, 203, 214, 0.45); -webkit-tap-highlight-color: rgba(242, 193, 78, 0.25); outline: none; }
      .ahc-foot a:focus-visible, .ahc-foot a.ahc-focus { outline: 2px solid ${y}; outline-offset: -2px; }
      .ahc-made { color: ${light}; }
      .ahc-sig { position: fixed; z-index: 5; display: block; background: transparent; outline: none; -webkit-tap-highlight-color: rgba(242, 193, 78, 0.25); }
      .ahc-sig:focus-visible, .ahc-sig.ahc-focus { outline: 2px solid ${y}; }`;
    document.head.appendChild(this.style);

    if (this.phase === 'name') {
      const f = document.createElement('input');
      f.type = 'text';
      f.className = 'ahc-card-field';
      f.maxLength = MAX_AGENCY;
      f.placeholder = COPY.card.fromHint;
      f.autocomplete = 'off';
      f.spellcheck = false;
      f.setAttribute('autocapitalize', 'characters');
      f.setAttribute('autocorrect', 'off');
      f.setAttribute('enterkeyhint', 'done');
      f.setAttribute('aria-label', COPY.card.fromLabel);
      // prefill a name already signed, but never the default (that's what an empty blank gives)
      if (this.game.state.agency && !signedByDefault(this.game.state.agency)) f.value = this.game.state.agency;
      f.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); this.seal(); }
        else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); this.moveFocus(e.shiftKey ? -1 : 1); }
      });
      f.addEventListener('focus', () => { this.focus = 0; });
      // A long name shrinks to fit the blank rather than scrolling out of sight.
      f.addEventListener('input', () => this.fitField());
      f.style.opacity = reducedMotion() ? '1' : '0';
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
    this.anchors = {};
    this.field = null; this.linkEl = null; this.footEls = null;
    if (this.style) { this.style.remove(); this.style = null; }
  }

  // Lay out the DOM bits over the canvas (also on resize).
  place() {
    const L = screen.L;
    if (!L) return;
    if (this.field) this.fitField();
    if (this.phase !== 'shown') return;
    const lay = this.shownLayout();
    if (this.linkEl && lay.link) {
      const k = lay.link;
      Object.assign(this.linkEl.style, { left: k.x + 'px', top: k.y + 'px', width: k.w + 'px', height: k.h + 'px' });
    }
    if (this.footEls) {
      const [made, credit] = this.footEls;
      for (const [el, r] of [[made, lay.made], [credit, lay.credit]]) {
        Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', fontSize: r.px + 'px' });
      }
    }
    const sig = this.anchors.sig;
    if (sig) {
      const r = this.sigRect();
      if (r) Object.assign(sig.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', display: 'block' });
      else sig.style.display = 'none';
    }
  }

  // ---- the signing screen ---------------------------------------------------------
  // The title and its blank exactly as the title screen lays them out (menus.js titleBlankLayout):
  // same size rule, colour, bar and blink. Here the blank is a real <input> sitting on the bar.
  blankLayout() {
    const L = screen.L;
    const name = this.field ? this.field.value.toUpperCase() : '';
    return titleBlankLayout(screen.ctx, L.viewW - 32, { name });
  }
  // All in the top part of the screen so it stays usable with a phone keyboard up.
  nameRects() {
    const L = screen.L;
    const t = this.blankLayout();
    // under the speaker button in the top right (44px), as on the title screen
    const top = L.viewY + 46;
    const title = { x: L.viewX + 16, y: top, w: L.viewW - 32, h: t.titleH, px: t.px, lines: t.lines };
    const bar = { x: Math.round(L.viewX + L.viewW / 2 - t.barW / 2), y: Math.round(top + t.barY), w: t.barW, h: t.barH };
    // the input: inside the game's own width (on a laptop the window is far wider than the game), its
    // text sitting on the bar where the title screen would draw a name
    const w = Math.min(L.viewW - 24, 440);
    const x = Math.round(L.viewX + (L.viewW - w) / 2);
    const h = Math.max(44, Math.round(t.px * 1.5));
    // It is drawn as a box (2 Dec): the blank has to look like somewhere you type. So it sits clear of the title.
    const field = { x, y: Math.max(Math.round(bar.y - 3 - h / 2 - t.namePx * 0.42), Math.round(top + t.titleH + 10)), w, h, px: t.namePx };
    const bw = Math.min(w, 280);
    const done = { x: Math.round((L.cssW - bw) / 2), y: Math.max(field.y + field.h, bar.y + bar.h) + 22, w: bw, h: 60 };
    return { title, bar, field, done };
  }
  // The bar shows: always once there's a name; empty, it blinks on the game clock like the title's.
  blankOn() {
    if (this.field && this.field.value) return true;
    return reducedMotion() || Math.floor(this.now * TITLE_BLANK.blinkHz * 2) % 2 === 0;
  }
  fitField() {
    const f = this.field;
    if (!f) return;
    const L = screen.L;
    if (!L) return;
    const r = this.nameRects();
    Object.assign(f.style, { left: r.field.x + 'px', top: r.field.y + 'px', width: r.field.w + 'px', height: r.field.h + 'px' });
    if (f.value) { Object.assign(f.style, { fontSize: r.field.px + 'px', textAlign: 'center', padding: '0 4px' }); return; }
    // the ghost text: as big as fits, 16 down to 11
    const g = (this.measureCtx = this.measureCtx || document.createElement('canvas').getContext('2d'));
    const room = r.field.w - 16;
    // measured in the font the browser actually gives the input, so the padding lands on the hint's real start
    const fam = getComputedStyle(f).fontFamily || FONT;
    let px = 16;
    for (; px > 11; px--) { g.font = `400 ${px}px ${fam}`; if (g.measureText(f.placeholder).width <= room) break; }
    g.font = `400 ${px}px ${fam}`;
    const hw = g.measureText(f.placeholder).width;
    // Empty, the text sits left with the hint centred by padding, so the real cursor blinks at the hint's
    // start and the hint stays visible until the first letter (Jason, 1 Dec).
    const pad = Math.max(4, Math.round((r.field.w - hw) / 2));
    Object.assign(f.style, { fontSize: px + 'px', textAlign: 'left', padding: `0 4px 0 ${pad}px` });
    this.hint = { w: hw, px, pad };   // for the cursor drawn at its start
  }
  // 0 -> 1 as the title comes back.
  titleIn() {
    if (reducedMotion() || this.t0 === null) return reducedMotion() ? 1 : 0;
    return easeOutCubic((this.now - this.t0) / TITLE_IN);
  }

  // ---- the shown screen -----------------------------------------------------------
  // Everything under the card, top to bottom: the run strip (maker only), the buttons, the
  // "Link copied" / copy hint slot, the link field, then the two footer lines. Roomy sizes when they
  // fit, tighter ones on short screens; the footer follows the rest and never goes off the bottom.
  shownLayout() {
    const full = this.shownLayoutFor(this.game.run);
    if (full.fits || this.received) return full;
    // A long list of blocked changes on a short phone: the score already says it, so the list gives way.
    const short = this.shownLayoutFor({ ...this.game.run, blocked: [] });
    return short.fits ? short : full;
  }
  shownLayoutFor(runOf) {
    const L = screen.L, ctx = screen.ctx;
    const w = Math.min(L.cssW - 32, 400);
    const x = Math.round((L.cssW - w) / 2);
    const runStr = this.received ? '' : runText(runOf);
    let run = null;
    if (runStr) {
      let f = fitText(ctx, runStr, w, 999, 15, 14, 1.3);
      // Wrapped onto three lines (a long "Blocked:" list on a narrow phone): break between sentences
      // instead, one line each, when that makes two.
      if (f.lines.length > 2) {
        const parts = runStr.split(/(?<=\.)\s+/);
        found: for (let px = 15; px >= 14; px--) for (let k = parts.length - 1; k > 0; k--) {
          const fa = fitText(ctx, parts.slice(0, k).join(' '), w, 999, px, px, 1.3);
          const fb = fitText(ctx, parts.slice(k).join(' '), w, 999, px, px, 1.3);
          if (fa.lines.length === 1 && fb.lines.length === 1) { f = { px, lines: [...fa.lines, ...fb.lines] }; break found; }
        }
      }
      run = { x, w, px: f.px, lines: f.lines, h: Math.round(f.lines.length * f.px * 1.3) };
    }
    // The score, on its own line under the strip, in gold. The person who opens a card sees it too (2 Dec):
    // it tells them what the dog and the legal line are doing there, and dares them to do better.
    const scoreStr = scoreText(committeeScore(this.game.state));
    if (scoreStr) {
      const f = fitText(ctx, scoreStr, w, 999, 15, 14, 1.3);
      // Too long for one line (the "Not a pixel moved." / "It shipped anyway." endings): break between the two sentences.
      const cut = scoreStr.indexOf('. ');
      const lines = f.lines.length > 1 && cut > 0 ? [scoreStr.slice(0, cut + 1), scoreStr.slice(cut + 2)] : f.lines;
      const base = run || { x, w, px: f.px, lines: [], h: 0 };
      run = { ...base, lines: [...base.lines, ...lines], score: lines.length, h: base.h + Math.round(lines.length * base.px * 1.3) };
    }
    const foot = this.footFit(w);
    const sizes = [
      { top: 14, runGap: 12, share: 64, msg: 30, again: 58, gapLink: 14, link: 44, gapFoot: 22, make: 68 },
      { top: 10, runGap: 8, share: 58, msg: 26, again: 52, gapLink: 10, link: 42, gapFoot: 10, make: 64 },
      { top: 8, runGap: 6, share: 56, msg: 24, again: 48, gapLink: 8, link: 40, gapFoot: 4, make: 60 },
      { top: 6, runGap: 4, share: 52, msg: 20, again: 44, gapLink: 6, link: 38, gapFoot: 6, make: 56 },   // the shortest phones, with the count line
    ];
    let out = null;
    for (const z of sizes) {
      let y = L.panelY + z.top;
      const o = { run: null, fits: true };
      if (run) { o.run = { ...run, y }; y += run.h + z.runGap; }
      if (this.received) {
        o.make = { x, y, w, h: z.make }; y += z.make;
      } else {
        o.share = { x, y, w, h: z.share }; y += z.share;
        o.msg = { y: y + Math.round((z.msg - 16) / 2) }; y += z.msg;
        // Two half-width buttons on one row: save the card as a picture, play again.
        // The save button is a square with a floppy disk on it; PLAY AGAIN takes the rest of the row.
        const sq = Math.max(z.again, 56);
        o.save = { x, y, w: sq, h: z.again };
        o.again = { x: x + sq + 10, y, w: w - sq - 10, h: z.again };
        y += z.again + z.gapLink;
        o.link = { x, y, w, h: z.link }; y += z.link;
      }
      const countH = this.countStr ? COUNT_H : 0;
      const footTop = Math.min(y + z.gapFoot, L.cssH - 2 * ROW - 6 - countH);
      o.fits = footTop >= y + 2;
      if (countH) o.count = { y: footTop + 2, px: 14, text: this.countStr };
      o.made = { x: Math.round((L.cssW - foot.w) / 2), y: footTop + countH, w: foot.w, h: ROW, px: foot.madePx };
      o.credit = { x: Math.round((L.cssW - foot.w) / 2), y: footTop + countH + ROW, w: foot.w, h: ROW, px: foot.creditPx };
      out = o;
      if (o.fits) break;
    }
    return out;
  }
  // The footer's font sizes: the made-by line 15px (14 if it must), the credit 14px.
  footFit(w) {
    const g = screen.ctx;
    let madePx = 15;
    for (; madePx > 14; madePx--) { g.font = `400 ${madePx}px ${FONT}`; if (g.measureText(COPY.card.madeBy).width <= w) break; }
    return { w, madePx, creditPx: 14 };
  }
  // Over the sign-off on the shown card, when the card is signed with the default: a link to it.
  sigRect() {
    const L = screen.L;
    const b = signoffBox(this.game.state);
    if (!b) return null;
    const x = L.viewX + (CARD_X + b.x - 2) * L.S, y = L.viewY + (CARD_Y + b.y - 2) * L.S;
    const w = (b.w + 4) * L.S, h0 = (b.h + 4) * L.S;
    const h = Math.max(ROW, h0);
    return { x: Math.round(x), y: Math.round(y - (h - h0) / 2), w: Math.round(w), h: Math.round(h) };
  }

  // The DOM for the shown screen: the footer lines (always), the default signature's link.
  buildShownDom() {
    const mk = (tag, cls) => { const el = document.createElement(tag); if (cls) el.className = cls; return el; };
    const link = (href, text, newTab) => {
      const a = mk('a');
      a.href = href;
      a.textContent = text;
      if (newTab) { a.target = '_blank'; a.rel = 'noopener'; }
      // Enter on a focused link: the browser follows it; the game doesn't also act on it.
      a.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.stopPropagation(); });
      return a;
    };
    const made = mk('div', 'ahc-foot ahc-made');
    const madeA = link(this.home(), COPY.card.madeBy, false);
    made.appendChild(madeA);
    this.anchors.made = madeA;
    const credit = mk('div', 'ahc-foot');
    (COPY.card.credit || []).forEach((part, i) => {
      if (i) credit.appendChild(document.createTextNode(' '));
      if (part && part.url) { const a = link(part.url, part.text, true); credit.appendChild(a); this.anchors['credit' + i] = a; }
      else credit.appendChild(document.createTextNode(part ? part.text : ''));
    });
    for (const el of [made, credit]) { el.style.visibility = 'hidden'; document.body.appendChild(el); this.dom.push(el); }
    this.footEls = [made, credit];
    if (signedByDefault(this.game.state.agency) && COPY.card.fromDefaultUrl) {
      const a = link(COPY.card.fromDefaultUrl, '', true);
      a.className = 'ahc-sig';
      a.setAttribute('aria-label', COPY.card.fromDefault);
      document.body.appendChild(a);
      this.dom.push(a);
      this.anchors.sig = a;
    }
  }

  focusables() {
    if (this.phase === 'name') return ['field', 'done'];
    if (this.phase === 'shown' && this.buttonsUp()) {
      const dom = ['sig', 'made', ...Object.keys(this.anchors).filter((k) => k.startsWith('credit'))].filter((k) => this.anchors[k]);
      return [...(this.received ? ['make'] : ['share', 'save', 'again']), ...dom];
    }
    return [];
  }
  moveFocus(d) {
    const f = this.focusables();
    if (!f.length) return;
    this.focus = (this.focus + d + f.length) % f.length;
    const id = f[this.focus];
    if (this.field) { if (id === 'field') this.field.focus(); else this.field.blur(); }
    for (const [k, a] of Object.entries(this.anchors)) {
      a.classList.toggle('ahc-focus', k === id);
      if (k === id) a.focus({ preventScroll: true });
    }
    if (!this.anchors[id] && document.activeElement && document.activeElement.tagName === 'A') document.activeElement.blur();
  }

  // ---- the steps ------------------------------------------------------------------
  seal() {
    if (this.phase !== 'name') return;
    const st = this.game.state;
    // Left empty: signed with the default name (null would mean not signed yet).
    st.agency = cleanAgency(this.field ? this.field.value : '') || COPY.card.fromDefault;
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
  // The counter: finishing your own card adds one (once per card); opening someone else's only reads it.
  // Any failure just means no count is shown.
  askCount() {
    const url = countUrl();
    if (!url || typeof fetch !== 'function') return;
    const add = !this.received && !this.game.counted;
    if (add) this.game.counted = true;
    fetch(url, { method: add ? 'POST' : 'GET' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { this.countStr = countText(d && d.n); if (this.countStr) this.place(); })
      .catch(() => {});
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
    this.link = this.shareLink();
    this.buildShownDom();
    this.askCount();
    if (!this.received) this.prepareImage();
    if (!this.received) {
      const el = document.createElement('input');
      el.type = 'text'; el.readOnly = true; el.className = 'ahc-card-link'; el.value = this.link;
      el.setAttribute('aria-label', COPY.card.share);
      el.addEventListener('focus', () => el.select());
      el.addEventListener('pointerup', () => el.select());
      el.style.visibility = 'hidden';
      document.body.appendChild(el);
      this.linkEl = el;
      this.dom.push(el);
    }
    this.place();
  }
  buttonsUp() { return this.phase === 'shown' && this.landedAt !== null && this.now - this.landedAt >= (reducedMotion() ? 0 : BUTTONS_AFTER); }

  activate(id) {
    if (id === 'done' || id === 'field') { if (id === 'field' && this.field) this.field.focus(); else this.seal(); return; }
    if (id === 'share') { this.share(); return; }
    if (id === 'save') { this.save(); return; }
    if (id === 'again' || id === 'make') { location.assign(this.home()); return; }
    if (this.anchors[id]) this.anchors[id].click();
  }

  // Inside the gesture: the share sheet where there is one (and we're not in a frame),
  // otherwise the clipboard; if both are refused, the link is selected for copying by hand.
  share() {
    const url = this.link || this.shareLink();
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
        return navigator.share({ title: envelopeText(this.game.state.agency), url }).then(() => { this.shared = 'share'; }, (e) => {
          if (e && e.name === 'AbortError') return null;
          return copy();
        });
      } catch { return copy(); }
    }
    return copy();
  }
  // The card as a picture to post: the card alone, every pixel eight across (1280 by 896), made the
  // moment the card lands so that saving can happen inside the tap.
  prepareImage() {
    try {
      const cv = document.createElement('canvas');
      cv.width = CARD_W * SAVE_SCALE; cv.height = CARD_H * SAVE_SCALE;
      drawCardArt(cv.getContext('2d'), this.game.state, 0, 0, SAVE_SCALE, 0);
      cv.toBlob((b) => { if (b) this.imageBlob = b; }, 'image/png');
    } catch { /* no picture: the button does nothing */ }
  }
  imageName() { return 'happy-holidays-from-' + slugFor(this.game.state.agency) + '.png'; }
  // On a phone: the share sheet with the picture in it (Save Image, Messages, LinkedIn...). Anywhere else, or if the
  // phone refuses: a plain download.
  save() {
    const blob = this.imageBlob;
    if (!blob) return null;
    const name = this.imageName();
    const download = () => {
      const a = document.createElement('a');
      const u = URL.createObjectURL(blob);
      a.href = u; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
      this.saved = 'download';
      return null;
    };
    let framed = true;
    try { framed = window.top !== window.self; } catch { framed = true; }
    try {
      const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
      const file = new File([blob], name, { type: 'image/png' });
      if (touch && !framed && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file] }).then(() => { this.saved = 'share'; }, (e) => (e && e.name === 'AbortError' ? null : download()));
      }
    } catch { /* fall through to the download */ }
    return download();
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
    if (id === 'save') { this.armed = 'save'; this.focus = 1; return; }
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
    if (this.t0 === null) this.t0 = now;
    const t = now - this.t0;
    if (this.phase === 'rise' && t >= RISE) this.land();
    if (this.phase === 'opening' && t >= OPEN + RISE) this.land();
    const up = this.buttonsUp() ? 'visible' : 'hidden';
    if (this.linkEl) this.linkEl.style.visibility = up;
    if (this.footEls) for (const el of this.footEls) el.style.visibility = up;
    if (this.field) {
      const k = this.titleIn();
      this.field.style.opacity = String(k);
    }
  }

  // ---- drawing --------------------------------------------------------------------
  draw(now) {
    this.now = now;
    if (this.t0 === null) this.t0 = now;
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
    else if (this.buttonsUp()) this.drawShown(ctx, L);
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

  // HAPPY HOLIDAYS FROM, coming back, with the blank (the input) under it.
  drawName(ctx, L) {
    const r = this.nameRects();
    const k = this.titleIn();
    const dy = Math.round((1 - k) * -14);
    ctx.save();
    ctx.globalAlpha = k;
    let y = r.title.y + dy;
    for (const ln of r.title.lines) { text(ctx, ln, L.viewX + L.viewW / 2, y, { px: r.title.px, color: C.yellow, align: 'center' }); y += r.title.px * TITLE_BLANK.lh; }
    // The blank, as a box you can see is for typing in (Jason, 1 Dec: the bare blinking line didn't read as an
    // input). The input itself is see-through and sits exactly on this box. Lit gold while it has the keyboard.
    {
      const f = r.field, on = !!this.field && document.activeElement === this.field;
      ctx.fillStyle = 'rgba(20,18,31,0.62)'; ctx.fillRect(f.x, f.y + dy, f.w, f.h);
      ctx.fillStyle = on ? C.yellow : C.light;
      ctx.fillRect(f.x, f.y + dy, f.w, 2); ctx.fillRect(f.x, f.y + dy + f.h - 2, f.w, 2);
      ctx.fillRect(f.x, f.y + dy, 2, f.h); ctx.fillRect(f.x + f.w - 2, f.y + dy, 2, f.h);
      this.boxAt = { x: f.x, y: f.y, w: f.w, h: f.h, lit: on };
      // A blinking cursor at the start of the ghost text, until the real one takes over (the field is tapped) or there is a name.
      const empty = !!this.field && !this.field.value;
      this.cursorAt = null;
      if (empty && !on && this.hint) {
        const ch = Math.round(this.hint.px * 1.25);
        this.cursorAt = { x: Math.round(f.x + this.hint.pad - 3), y: Math.round(f.y + f.h / 2 - ch / 2), w: 2, h: ch };
        if (this.blankOn()) { ctx.fillStyle = C.yellow; ctx.fillRect(this.cursorAt.x, this.cursorAt.y + dy, 2, ch); }
      }
    }
    ctx.restore();
    this.rects.done = r.done;
    // the field itself is a DOM input over this spot; hitting the spot focuses it (keyboard users)
    if (k > 0.6 || reducedMotion()) button(ctx, 'done', r.done.x, r.done.y, r.done.w, r.done.h, COPY.card.done, { px: 22, focus: this.focus === 1 });
  }

  // "Happy holidays from" and the name in capitals on its own line(s), then "tap to open".
  drawEnvelopeText(ctx, L, now) {
    const w = L.panelW - 40;
    const cx = L.panelX + L.panelW / 2;
    let y = L.panelY + Math.min(36, L.panelH * 0.09);
    const parts = envelopeParts(this.game.state.agency);
    if (parts.lead) {
      const f = fitText(ctx, parts.lead, w, 60, 20, 16, 1.25);
      f.lines.forEach((ln) => { text(ctx, ln, cx, y, { px: f.px, color: C.white, align: 'center' }); y += f.px * 1.25; });
      y += 6;
    }
    if (parts.name) {
      const f = fitText(ctx, parts.name, w, 64, 26, 16, 1.2, 2);
      f.lines.forEach((ln) => { text(ctx, ln, cx, y, { px: f.px, color: C.yellow, align: 'center' }); y += f.px * 1.2; });
    }
    if (reducedMotion() || Math.floor(now * BLINK) % 2 === 0) {
      text(ctx, COPY.card.open, cx, y + 34, { px: 20, align: 'center' });
    }
  }

  drawShown(ctx, L) {
    const lay = this.shownLayout();
    const ids = this.focusables();
    if (lay.run) {
      const first = lay.run.lines.length - (lay.run.score || 0);   // the score's lines come last, in gold
      lay.run.lines.forEach((ln, i) => text(ctx, ln, L.cssW / 2, lay.run.y + i * lay.run.px * 1.3, { px: lay.run.px, color: i >= first ? C.yellow : C.light, align: 'center', weight: 400 }));
    }
    if (lay.count) text(ctx, lay.count.text, L.cssW / 2, lay.count.y, { px: lay.count.px, color: C.yellow, align: 'center', weight: 400 });
    if (this.received) {
      this.rects.make = lay.make;
      button(ctx, 'make', lay.make.x, lay.make.y, lay.make.w, lay.make.h, COPY.card.makeYours, { px: 22, focus: ids[this.focus] === 'make' });
      return;
    }
    this.rects.share = lay.share; this.rects.save = lay.save; this.rects.again = lay.again;
    button(ctx, 'share', lay.share.x, lay.share.y, lay.share.w, lay.share.h, COPY.card.share, { px: 22, focus: ids[this.focus] === 'share' });
    // one slot between the buttons: "Link copied", or the hint when the phone wouldn't copy
    if (this.now - this.copiedAt < COPIED_FOR) text(ctx, COPY.card.copied, L.cssW / 2, lay.msg.y, { px: 16, color: C.yellow, align: 'center' });
    else if (this.shared === 'manual' && COPY.card.copyHint) text(ctx, COPY.card.copyHint, L.cssW / 2, lay.msg.y, { px: 15, color: C.yellow, align: 'center' });
    button(ctx, 'save', lay.save.x, lay.save.y, lay.save.w, lay.save.h, '', { focus: ids[this.focus] === 'save' });
    { // the disk, two screen pixels to each of its own, sinking with the button when pressed
      const ic = iconCv('floppy'), down = ui.pressed === 'save' ? 2 : 0;
      if (ic) blit(ctx, ic, Math.round(lay.save.x + lay.save.w / 2 - 16), Math.round(lay.save.y + lay.save.h / 2 - 16) + down, 2);
    }
    button(ctx, 'again', lay.again.x, lay.again.y, lay.again.w, lay.again.h, COPY.card.again, { px: 18, focus: ids[this.focus] === 'again' });
  }
}

function easeInQuad(t) { const k = clamp01(t); return k * k; }
