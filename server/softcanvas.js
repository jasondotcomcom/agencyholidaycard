// A very small canvas, for drawing a card on the server.
//
// public/js/cardview.js draws a card with a handful of 2D canvas calls: fillRect, drawImage with
// square pixels, and reading pixels back. Link previews need that same card as a PNG, and a
// server has no canvas. This is just enough of one for cardview.js to run unchanged, so the
// preview is drawn by the same code, from the same rules, as the card on the page.
//
// Pixels are plain RGBA, 8 bits each. Only what cardview.js uses is here: no paths, no text,
// no transforms. Anything else throws, and cardview.js falls back the way it does without a DOM.

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

function parseColour(c) {
  const s = String(c || '').trim();
  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) return [...m[1]].map((h) => parseInt(h + h, 16)).concat(255);
  m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).concat(255);
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const [r, g, b, a = 1] = m[1].split(',').map((v) => Number(v));
    return [clamp(Math.round(r)), clamp(Math.round(g)), clamp(Math.round(b)), clamp(Math.round(a * 255))];
  }
  return [0, 0, 0, 255];
}

class Context {
  constructor(canvas) {
    this.canvas = canvas;
    this.fillStyle = '#000000';
    this.globalAlpha = 1;
    this.imageSmoothingEnabled = false;
  }

  // One source pixel over the pixel at x,y (source-over), the way a canvas composites.
  _over(x, y, r, g, b, a) {
    const cv = this.canvas;
    if (x < 0 || y < 0 || x >= cv.width || y >= cv.height || a <= 0) return;
    const d = cv._data, i = (y * cv.width + x) * 4;
    if (a >= 255 || d[i + 3] === 0) {
      if (a >= 255) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; return; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; return;
    }
    const sa = a / 255, da = d[i + 3] / 255, oa = sa + da * (1 - sa);
    d[i] = Math.round((r * sa + d[i] * da * (1 - sa)) / oa);
    d[i + 1] = Math.round((g * sa + d[i + 1] * da * (1 - sa)) / oa);
    d[i + 2] = Math.round((b * sa + d[i + 2] * da * (1 - sa)) / oa);
    d[i + 3] = Math.round(oa * 255);
  }

  fillRect(x, y, w, h) {
    const [r, g, b, a0] = parseColour(this.fillStyle), a = Math.round(a0 * this.globalAlpha);
    const x0 = Math.round(x), y0 = Math.round(y), x1 = Math.round(x + w), y1 = Math.round(y + h);
    for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) this._over(px, py, r, g, b, a);
  }

  clearRect(x, y, w, h) {
    const cv = this.canvas, x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(cv.width, Math.round(x + w)), y1 = Math.min(cv.height, Math.round(y + h));
    for (let py = y0; py < y1; py++) cv._data.fill(0, (py * cv.width + x0) * 4, (py * cv.width + x1) * 4);
  }

  // drawImage(src, dx, dy) | (src, dx, dy, dw, dh) | (src, sx, sy, sw, sh, dx, dy, dw, dh).
  // Nearest pixel, never smoothed: every scale in the game is a whole number.
  drawImage(src, ...n) {
    let sx = 0, sy = 0, sw = src.width, sh = src.height, dx, dy, dw, dh;
    if (n.length === 2) [dx, dy, dw, dh] = [n[0], n[1], sw, sh];
    else if (n.length === 4) [dx, dy, dw, dh] = n;
    else if (n.length === 8) [sx, sy, sw, sh, dx, dy, dw, dh] = n;
    else throw new Error('drawImage: unsupported arguments');
    dx = Math.round(dx); dy = Math.round(dy); dw = Math.round(dw); dh = Math.round(dh);
    if (dw <= 0 || dh <= 0 || sw <= 0 || sh <= 0) return;
    const s = src._data, W = src.width, H = src.height;
    for (let y = 0; y < dh; y++) {
      const py = Math.floor(sy + ((y + 0.5) * sh) / dh);
      if (py < 0 || py >= H) continue;
      for (let x = 0; x < dw; x++) {
        const px = Math.floor(sx + ((x + 0.5) * sw) / dw);
        if (px < 0 || px >= W) continue;
        const i = (py * W + px) * 4;
        if (s[i + 3]) this._over(dx + x, dy + y, s[i], s[i + 1], s[i + 2], Math.round(s[i + 3] * this.globalAlpha));
      }
    }
  }

  createImageData(w, h) {
    return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  }

  getImageData(x, y, w, h) {
    const cv = this.canvas, out = this.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = x + i, py = y + j;
      if (px < 0 || py < 0 || px >= cv.width || py >= cv.height) continue;
      const a = (py * cv.width + px) * 4, b = (j * w + i) * 4;
      out.data[b] = cv._data[a]; out.data[b + 1] = cv._data[a + 1]; out.data[b + 2] = cv._data[a + 2]; out.data[b + 3] = cv._data[a + 3];
    }
    return out;
  }

  putImageData(img, x, y) {
    const cv = this.canvas;
    for (let j = 0; j < img.height; j++) for (let i = 0; i < img.width; i++) {
      const px = x + i, py = y + j;
      if (px < 0 || py < 0 || px >= cv.width || py >= cv.height) continue;
      const a = (py * cv.width + px) * 4, b = (j * img.width + i) * 4;
      cv._data[a] = img.data[b]; cv._data[a + 1] = img.data[b + 1]; cv._data[a + 2] = img.data[b + 2]; cv._data[a + 3] = img.data[b + 3];
    }
  }
}

export class SoftCanvas {
  constructor(w = 300, h = 150) { this._w = w; this._h = h; this._data = new Uint8ClampedArray(w * h * 4); this._ctx = null; }
  get width() { return this._w; }
  set width(v) { this._w = Math.max(0, Math.floor(v)); this._data = new Uint8ClampedArray(this._w * this._h * 4); }
  get height() { return this._h; }
  set height(v) { this._h = Math.max(0, Math.floor(v)); this._data = new Uint8ClampedArray(this._w * this._h * 4); }
  getContext(kind) {
    if (kind !== '2d') return null;
    return this._ctx || (this._ctx = new Context(this));
  }
  // The pixels, RGBA, row by row.
  pixels() { return this._data; }
}

// Give code written for a browser the one thing it asks the page for: a canvas.
// Only where there is no real document (a server, node). Returns true when it installed one.
export function installCanvas() {
  if (typeof globalThis.document !== 'undefined') return false;
  globalThis.document = {
    softCanvas: true,
    createElement(tag) {
      if (String(tag).toLowerCase() !== 'canvas') throw new Error('softcanvas: only <canvas> can be made here');
      return new SoftCanvas();
    },
  };
  return true;
}
