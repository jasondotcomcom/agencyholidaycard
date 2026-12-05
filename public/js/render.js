// Canvas, layout, pixel caches, text and window drawing.
import * as ART from '../data/art.js';

export const VIEW_W = 192, VIEW_H = 160;
export const FONT = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Courier New", monospace';
const MIN_PANEL = 400; // CSS px kept for the panel under the view
export const MIN_TEXT = 14; // nothing of ours is drawn smaller than this

// Palette colour with a fallback, in case the designer renames keys.
export const pal = (k, fb) => (ART.PALETTE && ART.PALETTE[k]) || fb;
export const C = {
  get ink() { return pal('k', '#14121f'); },
  get white() { return pal('w', '#f4efe6'); },
  get light() { return pal('l', '#c9cbd6'); },
  get mid() { return pal('m', '#8a8fa3'); },
  get navy() { return pal('n', '#1f2a56'); },
  get slate() { return pal('h', '#3d4466'); },
  get yellow() { return pal('y', '#f2c14e'); },
  get red() { return pal('r', '#d8383a'); },
  get green() { return pal('g', '#2f9e5b'); },
  get cyan() { return pal('c', '#7fd0e0'); },
  get orange() { return pal('o', '#e07b39'); },
};

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- screen + layout --------------------------------------------------------------
export const screen = {
  canvas: null, ctx: null, dpr: 1,
  view: null, vctx: null,
  L: null,
};

export function initScreen(canvas) {
  screen.canvas = canvas;
  screen.ctx = canvas.getContext('2d');
  screen.view = document.createElement('canvas');
  screen.view.width = VIEW_W; screen.view.height = VIEW_H;
  screen.vctx = screen.view.getContext('2d');
  screen.vctx.imageSmoothingEnabled = false;
  resize();
}

export function resize() {
  // innerHeight, not visualViewport: the iOS keyboard shouldn't rescale the game.
  const cssW = Math.floor(window.innerWidth), cssH = Math.floor(window.innerHeight);
  const dpr = Math.max(1, Math.min(3, Math.round(window.devicePixelRatio || 1)));
  const c = screen.canvas;
  c.width = cssW * dpr; c.height = cssH * dpr;
  c.style.width = cssW + 'px'; c.style.height = cssH + 'px';
  screen.dpr = dpr;
  // Whole-number scale that fits the width and leaves room for the panel.
  // Whole-number scale whenever 2x or more fits. Otherwise (small phones) a fractional scale
  // that fills the width, so the game never drops to a tiny 1x.
  const byW = Math.floor((cssW - 4) / VIEW_W);
  const byH = Math.floor((cssH - MIN_PANEL) / VIEW_H);
  let S = Math.min(byW, byH, 5);
  if (S < 2) S = Math.max(1, Math.min(cssW / VIEW_W, 2));
  const colW = Math.round(VIEW_W * S);
  const colX = Math.floor((cssW - colW) / 2);
  const panelH = cssH - Math.round(VIEW_H * S);
  screen.L = {
    cssW, cssH, S, colX, colW,
    viewX: colX, viewY: 0, viewW: colW, viewH: Math.round(VIEW_H * S),
    panelX: colX, panelY: Math.round(VIEW_H * S), panelW: colW, panelH,
  };
  return screen.L;
}

// View pixel -> CSS px
export const viewToCss = (x, y) => ({ x: screen.L.viewX + x * screen.L.S, y: screen.L.viewY + y * screen.L.S });
export const cssToView = (x, y) => ({ x: (x - screen.L.viewX) / screen.L.S, y: (y - screen.L.viewY) / screen.L.S });
export const inView = (p) => p.x >= screen.L.viewX && p.x < screen.L.viewX + screen.L.viewW && p.y >= screen.L.viewY && p.y < screen.L.viewY + screen.L.viewH;

export function beginFrame() {
  const { ctx, dpr, L } = screen;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, L.cssW, L.cssH);
  const v = screen.vctx;
  v.setTransform(1, 0, 0, 1, 0, 0);
  v.globalAlpha = 1;
  v.clearRect(0, 0, VIEW_W, VIEW_H);
}

// Blit the 192x160 view to the screen at the whole-number scale.
export function presentView() {
  const { ctx, L } = screen;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(screen.view, L.viewX, L.viewY, L.viewW, L.viewH);
}

// ---- grid -> canvas cache ---------------------------------------------------------
const cache = new Map();
// pal: which palette the characters are in (ART.PALETTE unless the art has its own, as ART.GBC does).
export function gridCanvas(key, rows, pal = ART.PALETTE) {
  let cv = cache.get(key);
  if (cv) return cv;
  const h = rows.length, w = rows[0] ? rows[0].length : 0;
  cv = document.createElement('canvas');
  cv.width = Math.max(1, w); cv.height = Math.max(1, h);
  const g = cv.getContext('2d');
  const img = g.createImageData(cv.width, cv.height);
  const rgb = {};
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const col = pal[ch];
      if (!col) continue;
      const c = rgb[ch] || (rgb[ch] = hexRgb(col));
      const i = (y * w + x) * 4;
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = c[3];
    }
  }
  g.putImageData(img, 0, 0);
  cache.set(key, cv);
  return cv;
}
function hexRgb(col) {
  // '#rgb', '#rrggbb' or 'rgba(r,g,b,a)' -> [r, g, b, alpha 0-255]
  const m = /^rgba?\(([^)]+)\)$/.exec(col.trim());
  if (m) { const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], Math.round((p[3] === undefined ? 1 : p[3]) * 255)]; }
  const h = col.replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16), 255];
}
export const tileCv = (id) => (ART.TILES[id] ? gridCanvas('t:' + id, ART.TILES[id]) : null);
export const iconCv = (id) => (ART.ICONS[id] ? gridCanvas('i:' + id, ART.ICONS[id]) : null);
export const spriteCv = (id, dir = 'down', frame = 0) => {
  const key = `s:${id}:${dir}:${frame}`;
  return cache.get(key) || gridCanvas(key, ART.sprite(id, dir, frame));
};
export const bigCv = (id, frame) => {
  const b = ART.BIG[id];
  if (!b) return null;
  const f = frame % b.frames.length;
  return gridCanvas(`b:${id}:${f}`, b.frames[f]);
};
export const bigInfo = (id) => ART.BIG[id];

// White silhouette of any cached canvas (for hit flashes).
export function whiteOf(key, cv) {
  const k = 'white:' + key;
  let w = cache.get(k);
  if (w) return w;
  w = document.createElement('canvas'); w.width = cv.width; w.height = cv.height;
  const g = w.getContext('2d');
  g.drawImage(cv, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, w.width, w.height);
  cache.set(k, w);
  return w;
}

// ---- drawing helpers (CSS px space on screen.ctx) -------------------------------
export function font(px, weight = 700) { return `${weight} ${px}px ${FONT}`; }

export function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW || !line) line = t;
      else { out.push(line); line = w; }
    }
    out.push(line);
  }
  return out;
}

// Largest font size (from max down to min) that fits the text in the box.
// maxLines: never wrap to more lines than this (shrinks the font instead).
export function fitText(ctx, text, maxW, maxH, max, min, lh = 1.3, maxLines = Infinity) {
  for (let px = max; px >= min; px--) {
    ctx.font = font(px);
    const lines = wrap(ctx, text, maxW);
    if (lines.length * px * lh <= maxH && lines.length <= maxLines) return { px, lines };
  }
  ctx.font = font(min);
  return { px: min, lines: wrap(ctx, text, maxW) };
}

export function text(ctx, str, x, y, { px = 18, color = C.white, align = 'left', base = 'top', weight = 700, shadow = true } = {}) {
  ctx.font = font(px, weight);
  ctx.textAlign = align; ctx.textBaseline = base;
  if (shadow) { ctx.fillStyle = C.ink; ctx.fillText(str, Math.round(x) + 1, Math.round(y) + 1); }
  ctx.fillStyle = color;
  ctx.fillText(str, Math.round(x), Math.round(y));
}

// The retro window: navy fill, light double border.
export function windowBox(ctx, x, y, w, h, { fill = C.navy, border = C.white, glow = false } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = C.ink;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = border;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = C.ink;
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 5, y + 5, w - 10, h - 10);
  if (glow) { ctx.strokeStyle = C.yellow; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, w + 2, h + 2); }
}

// Draw a cached pixel canvas at an integer scale into CSS space.
export function blit(ctx, cv, x, y, scale = 1, flip = false) {
  if (!cv) return;
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.save(); ctx.translate(Math.round(x) + cv.width * scale, Math.round(y)); ctx.scale(-1, 1);
    ctx.drawImage(cv, 0, 0, cv.width * scale, cv.height * scale); ctx.restore();
  } else ctx.drawImage(cv, Math.round(x), Math.round(y), cv.width * scale, cv.height * scale);
}

// A job's face: top of the down-facing sprite, cropped and drawn large.
export function face(ctx, id, x, y, size = 64) {
  if (ART.portrait) { // a proper portrait, drawn at double the detail
    const p = gridCanvas('p:' + id, ART.portrait(id));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(p, Math.round(x), Math.round(y), size, size);
    return;
  }
  const cv = spriteCv(id, 'down', 0);
  const rows = cv.height > 16 ? 15 : 11; // the head
  ctx.imageSmoothingEnabled = false;
  const sc = size / 16;
  ctx.drawImage(cv, 0, 0, 16, rows, Math.round(x), Math.round(y), size, Math.round(rows * sc));
}

// ---- buttons --------------------------------------------------------------------
// Scenes draw buttons each frame; the input layer hit-tests the last frame's list.
export const ui = { buttons: [], pressed: null };
export function resetButtons() { ui.buttons = []; }
export function button(ctx, id, x, y, w, h, label, { lit = true, px = 20, sub = null, focus = true, desc = null, descPx = BTN.descMax } = {}) {
  const entry = { id, x, y, w, h, enabled: lit };
  ui.buttons.push(entry);
  const down = ui.pressed === id;
  const dy = down ? 2 : 0;
  windowBox(ctx, x, y + dy, w, h, { fill: lit ? C.navy : C.ink, border: lit ? C.white : C.mid, glow: lit && focus && !down });
  if (desc) {
    // Name on top, the desc under it: smaller, lighter, regular weight, at most two lines.
    const fit = fitButton(ctx, w, h, label, desc, px, descPx);
    const nlh = fit.name.px * BTN.nameLh, dlh = fit.desc.px * BTN.descLh;
    const block = fit.name.lines.length * nlh + BTN.gap + fit.desc.lines.length * dlh;
    const top = Math.round(y + dy + h / 2 - block / 2);
    fit.name.lines.forEach((ln, i) => text(ctx, ln, x + w / 2, top + i * nlh, { px: fit.name.px, color: lit ? C.white : C.mid, align: 'center' }));
    const dTop = top + fit.name.lines.length * nlh + BTN.gap;
    fit.desc.lines.forEach((ln, i) => text(ctx, ln, x + w / 2, dTop + i * dlh, { px: fit.desc.px, color: lit ? C.light : C.mid, align: 'center', weight: 400, shadow: false }));
    // For tests: where the two blocks landed.
    entry.nameBox = { x: x + w / 2 - fit.name.w / 2, y: top, w: fit.name.w, h: fit.name.lines.length * nlh, px: fit.name.px, lines: fit.name.lines.length };
    entry.descBox = { x: x + w / 2 - fit.desc.w / 2, y: dTop, w: fit.desc.w, h: fit.desc.lines.length * dlh, px: fit.desc.px, lines: fit.desc.lines.length };
  } else {
    const fitted = fitText(ctx, label, w - 20, h - 12, px, Math.min(px, MIN_TEXT), 1.15, 2);
    const lh = fitted.px * 1.15;
    const top = y + dy + h / 2 - (fitted.lines.length * lh) / 2;
    fitted.lines.forEach((ln, i) => text(ctx, ln, x + w / 2, top + i * lh, { px: fitted.px, color: lit ? C.white : C.mid, align: 'center' }));
  }
  if (sub) sub(ctx, x, y, w, h);
}

// Two-line buttons (a name and a desc under it).
export const BTN = { pad: 10, descPad: 6, inset: 9, gap: 4, nameLh: 1.1, descLh: 1.2, descMax: 15, descMin: 13, nameMin: 14 };
const widest = (ctx, lines) => Math.max(0, ...lines.map((l) => ctx.measureText(l).width));
// The desc: largest size from descMax down to descMin that wraps to two lines or fewer.
export function fitDesc(ctx, desc, maxW, max = BTN.descMax) {
  for (let px = Math.max(BTN.descMin, max); px >= BTN.descMin; px--) {
    ctx.font = font(px, 400);
    const lines = wrap(ctx, desc, maxW);
    if (lines.length <= 2 || px === BTN.descMin) return { px, lines, w: widest(ctx, lines) };
  }
  return null;
}
// How a name + desc sit in a w x h button. The desc gives first (down to its floor);
// the name keeps px unless the height really can't take it.
export function fitButton(ctx, w, h, label, desc, px = 20, descPx = BTN.descMax) {
  const maxW = w - BTN.pad * 2;
  const d = fitDesc(ctx, desc, w - BTN.descPad * 2, descPx);
  const dH = d.lines.length * d.px * BTN.descLh;
  const n = fitText(ctx, label, maxW, h - BTN.inset * 2 - BTN.gap - dH, px, Math.min(px, BTN.nameMin), BTN.nameLh, 2);
  ctx.font = font(n.px);
  return { name: { ...n, w: widest(ctx, n.lines) }, desc: d };
}
// The height a name + desc button needs to show both without shrinking the name below namePx.
export function buttonNeeds(ctx, w, label, desc, namePx = 20) {
  const maxW = w - BTN.pad * 2;
  const d = fitDesc(ctx, desc, w - BTN.descPad * 2);
  const n = fitText(ctx, label, maxW, Infinity, namePx, Math.min(namePx, BTN.nameMin), BTN.nameLh, 2);
  return Math.ceil(BTN.inset * 2 + n.lines.length * n.px * BTN.nameLh + BTN.gap + d.lines.length * d.px * BTN.descLh);
}
// A tappable area with no drawing of its own.
export function hotspot(id, x, y, w, h, enabled = true) { ui.buttons.push({ id, x, y, w, h, enabled }); }
export function hitButton(p) {
  for (let i = ui.buttons.length - 1; i >= 0; i--) {
    const b = ui.buttons[i];
    if (p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h) return b;
  }
  return null;
}
