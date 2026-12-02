// Draws a card from state.
// drawCardArt(ctx, state, x, y, scale, now) draws the CARD_W x CARD_H card with its top left at
// x,y (CSS px) at a whole-number scale. Pure drawing: no input, no state changes. Every part of
// state.card may still be null: a blank card first, then whatever has been chosen so far.
// The card is composed once at 1:1 on an offscreen canvas, cached by cardKey(), then blitted.
import * as ART from '../data/art.js';
import { CARD } from '../data/card.js';
import { gridCanvas } from './render.js';
import {
  linesFor,
  CARD_W, CARD_H, readCard, cardKey, signoffText, signoffParts, signoffLead, legalText, layoutCard, textColours, hexToRgb, safeBox,
} from './logic-card.js';

// ---- pixel fonts -------------------------------------------------------------------
// main: the line. 7 rows to the baseline plus 2 for descenders, proportional.
// tiny: 5-row capitals, for the sign-off and the fine print.
// Each glyph is rows of '#' and '.'; its width is the row length. Missing rows are blank.
const G = (s) => s.split(' ');
const MAIN = {
  A: G('.##. #..# #..# #### #..# #..# #..#'), B: G('###. #..# #..# ###. #..# #..# ###.'),
  C: G('.##. #..# #... #... #... #..# .##.'), D: G('###. #..# #..# #..# #..# #..# ###.'),
  E: G('#### #... #... ###. #... #... ####'), F: G('#### #... #... ###. #... #... #...'),
  G: G('.##. #..# #... #.## #..# #..# .###'), H: G('#..# #..# #..# #### #..# #..# #..#'),
  I: G('### .#. .#. .#. .#. .#. ###'), J: G('..## ...# ...# ...# #..# #..# .##.'),
  K: G('#..# #..# #.#. ##.. #.#. #..# #..#'), L: G('#... #... #... #... #... #... ####'),
  M: G('#...# ##.## #.#.# #.#.# #...# #...# #...#'), N: G('#..# ##.# ##.# #.## #.## #..# #..#'),
  O: G('.##. #..# #..# #..# #..# #..# .##.'), P: G('###. #..# #..# ###. #... #... #...'),
  Q: G('.##. #..# #..# #..# #..# #.#. .#.#'), R: G('###. #..# #..# ###. #.#. #..# #..#'),
  S: G('.##. #..# #... .##. ...# #..# .##.'), T: G('##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..'),
  U: G('#..# #..# #..# #..# #..# #..# .##.'), V: G('#...# #...# #...# .#.#. .#.#. .#.#. ..#..'),
  W: G('#...# #...# #...# #.#.# #.#.# ##.## #...#'), X: G('#...# #...# .#.#. ..#.. .#.#. #...# #...#'),
  Y: G('#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..'), Z: G('#### ...# ..#. .##. .#.. #... ####'),
  a: G('.... .... .##. ...# .### #..# .###'), b: G('#... #... ###. #..# #..# #..# ###.'),
  c: G('.... .... .##. #..# #... #..# .##.'), d: G('...# ...# .### #..# #..# #..# .###'),
  e: G('.... .... .##. #..# #### #... .###'), f: G('.## #.. ### #.. #.. #.. #..'),
  g: G('.... .... .### #..# #..# #..# .### ...# .##.'), h: G('#... #... ###. #..# #..# #..# #..#'),
  i: G('# . # # # # #'), j: G('..# ... ..# ..# ..# ..# ..# ..# ##.'),
  k: G('#... #... #..# #.#. ##.. #.#. #..#'), l: G('#. #. #. #. #. #. .#'),
  m: G('..... ..... ####. #.#.# #.#.# #.#.# #.#.#'), n: G('.... .... ###. #..# #..# #..# #..#'),
  o: G('.... .... .##. #..# #..# #..# .##.'), p: G('.... .... ###. #..# #..# #..# ###. #... #...'),
  q: G('.... .... .### #..# #..# #..# .### ...# ...#'), r: G('.... .... #.## ##.. #... #... #...'),
  s: G('.... .... .### #... .##. ...# ###.'), t: G('.#. .#. ### .#. .#. .#. ..#'),
  u: G('.... .... #..# #..# #..# #..# .###'), v: G('..... ..... #...# #...# .#.#. .#.#. ..#..'),
  w: G('..... ..... #...# #...# #.#.# #.#.# .#.#.'), x: G('.... .... #..# #..# .##. #..# #..#'),
  y: G('.... .... #..# #..# #..# #..# .### ...# .##.'), z: G('.... .... #### ...# .##. #... ####'),
  0: G('.##. #..# #.## #..# ##.# #..# .##.'), 1: G('.#. ##. .#. .#. .#. .#. ###'),
  2: G('.##. #..# ...# ..#. .#.. #... ####'), 3: G('###. ...# ...# .##. ...# ...# ###.'),
  4: G('#..# #..# #..# #### ...# ...# ...#'), 5: G('#### #... ###. ...# ...# #..# .##.'),
  6: G('.##. #... #... ###. #..# #..# .##.'), 7: G('#### ...# ..#. ..#. .#.. .#.. .#..'),
  8: G('.##. #..# #..# .##. #..# #..# .##.'), 9: G('.##. #..# #..# .### ...# ...# .##.'),
  '.': G('. . . . . . #'), ',': G('.. .. .. .. .. .. .# #.'), "'": G('# # . . . . .'),
  '’': G('# # . . . . .'), '!': G('# # # # # . #'), '?': G('.##. #..# ...# ..#. .#.. .... .#..'),
  '-': G('... ... ... ### ... ... ...'), '*': G('#.# .#. #.# ... ... ... ...'), ':': G('. . . # . . #'),
  '&': G('.#.. #.#. #.#. .#.. #.## #..# .##.'), '"': G('#.# #.# ... ... ... ... ...'),
  '/': G('...# ...# ..#. .##. .#.. #... #...'), '(': G('.# #. #. #. #. #. .#'), ')': G('#. .# .# .# .# .# #.'),
  '+': G('... ... .#. ### .#. ... ...'), ';': G('.. .. .. .# .. .# .# #.'), '@': G('.###. #...# #.### #.#.# #.##. #.... .###.'),
  '#': G('..... .#.#. ##### .#.#. ##### .#.#. .....'), '$': G('.#.. .### #... .##. ...# ###. ..#.'),
  '%': G('##..# ##.#. ..#.. .#... #.##. ..##. .....'), '_': G('.... .... .... .... .... .... ####'),
  '=': G('... ... ### ... ### ... ...'),
};
const TINY = {
  A: G('.#. #.# ### #.# #.#'), B: G('##. #.# ##. #.# ##.'), C: G('.## #.. #.. #.. .##'), D: G('##. #.# #.# #.# ##.'),
  E: G('### #.. ##. #.. ###'), F: G('### #.. ##. #.. #..'), G: G('.## #.. #.# #.# .##'), H: G('#.# #.# ### #.# #.#'),
  I: G('### .#. .#. .#. ###'), J: G('..# ..# ..# #.# .#.'), K: G('#.# #.# ##. #.# #.#'), L: G('#.. #.. #.. #.. ###'),
  M: G('#...# ##.## #.#.# #...# #...#'), N: G('#..# ##.# #.## #..# #..#'), O: G('.#. #.# #.# #.# .#.'),
  P: G('##. #.# ##. #.. #..'), Q: G('.#. #.# #.# ##. .##'), R: G('##. #.# ##. #.# #.#'), S: G('.## #.. .#. ..# ##.'),
  T: G('### .#. .#. .#. .#.'), U: G('#.# #.# #.# #.# ###'), V: G('#.# #.# #.# #.# .#.'),
  W: G('#...# #...# #.#.# ##.## #...#'), X: G('#.# #.# .#. #.# #.#'), Y: G('#.# #.# .#. .#. .#.'), Z: G('### ..# .#. #.. ###'),
  0: G('### #.# #.# #.# ###'), 1: G('.#. ##. .#. .#. ###'), 2: G('##. ..# .#. #.. ###'), 3: G('##. ..# .#. ..# ##.'),
  4: G('#.# #.# ### ..# ..#'), 5: G('### #.. ##. ..# ##.'), 6: G('.## #.. ### #.# ###'), 7: G('### ..# .#. .#. .#.'),
  8: G('### #.# ### #.# ###'), 9: G('### #.# ### ..# ##.'),
  '.': G('. . . . #'), ',': G('.. .. .. .# #.'), "'": G('# # . . .'), '’': G('# # . . .'), '!': G('# # # . #'),
  '?': G('##. ..# .#. ... .#.'), '-': G('... ... ### ... ...'), '*': G('#.# .#. #.# ... ...'), ':': G('. # . # .'),
  '&': G('.#.. #.#. .#.. #.#. .#.#'), '/': G('..# ..# .#. #.. #..'), '(': G('.# #. #. #. .#'), ')': G('#. .# .# .# #.'),
  '"': G('#.# #.# ... ... ...'), '+': G('... .#. ### .#. ...'), ';': G('.. .# .. .# #.'), '@': G('.##. #.## #.## #... .##.'),
  '#': G('#.#. #### .#.# #### #.#.'), '$': G('.## ##. .#. .## ##.'), '%': G('#.. ..# .#. #.. ..#'), '_': G('... ... ... ... ###'),
  '=': G('... ### ... ### ...'),
};

export const FONTS = {
  main: { name: 'main', glyphs: MAIN, h: 9, lh: 10, space: 3, upper: false },
  tiny: { name: 'tiny', glyphs: TINY, h: 5, lh: 7, space: 2, upper: true },
};

// A character the font doesn't have: drop accents first (É -> E); then try the other case;
// then draw it with the system font into a small canvas and keep the solid pixels, so names
// in any script still come out crisp. Without a DOM (node tests) it is a hollow box.
const fallbackCache = new Map();
function glyph(font, ch) {
  const g = font.glyphs;
  if (g[ch]) return g[ch];
  const plain = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (plain && plain.length === 1 && g[plain]) return g[plain];
  const flip = font.upper ? ch.toUpperCase() : (g[ch.toLowerCase()] ? ch.toLowerCase() : ch.toUpperCase());
  if (flip.length === 1 && g[flip]) return g[flip];
  if (plain.length === 1 && g[plain.toUpperCase()]) return g[plain.toUpperCase()];
  if (/\s/.test(ch)) return null;
  const k = font.name + ':' + ch;
  if (fallbackCache.has(k)) return fallbackCache.get(k);
  const rows = rasterize(ch, font);
  fallbackCache.set(k, rows);
  return rows;
}
function rasterize(ch, font) {
  const H = font.name === 'tiny' ? 6 : 10; // height to aim for
  const box = () => { const w = font.name === 'tiny' ? 3 : 4; return Array.from({ length: H - (font.name === 'tiny' ? 1 : 1) }, (_, y) => (y === 0 || y === H - 2 ? '#'.repeat(w) : '#' + '.'.repeat(w - 2) + '#')); };
  if (typeof document === 'undefined') return box();
  try {
    const cv = document.createElement('canvas');
    const px = H + 1;
    cv.width = px * 2; cv.height = px + 4;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.font = `${px}px sans-serif`;
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#000';
    g.fillText(ch, 0, px);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let minX = cv.width, maxX = -1;
    const rows = [];
    for (let y = px - H; y < px; y++) {
      let r = '';
      for (let x = 0; x < cv.width; x++) {
        const on = d[(y * cv.width + x) * 4 + 3] > 110;
        r += on ? '#' : '.';
        if (on) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
      }
      rows.push(r);
    }
    if (maxX < 0) return box();
    // sit on the font's baseline: the last row is the baseline row
    const out = rows.map((r) => r.slice(minX, maxX + 1));
    // tiny: the last 5 rows. main: 9 rows, the bottom one in the descender space
    const keep = font.name === 'tiny' ? 5 : 9;
    return out.slice(Math.max(0, out.length - keep));
  } catch {
    return box();
  }
}

// True when every character has a real glyph in the font (no system-font fallback).
export function covers(font, s) {
  for (const ch of prep(font, s)) {
    if (/\s/.test(ch)) continue;
    const g = font.glyphs;
    const plain = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!(g[ch] || g[plain] || g[plain.toUpperCase()] || g[ch.toUpperCase()] || g[ch.toLowerCase()])) return false;
  }
  return true;
}
const prep = (font, s) => (font.upper ? String(s).toUpperCase() : String(s));
export function measure(font, s) {
  let w = 0;
  for (const ch of prep(font, s)) {
    const g = glyph(font, ch);
    w += g ? g[0].length + 1 : font.space;
  }
  return Math.max(0, w - 1);
}
const measured = new Map();
const fontFor = (font) => ({
  measure: (s) => { const k = font.name + '\u0000' + s; let w = measured.get(k); if (w === undefined) { w = measure(font, s); if (measured.size > 20000) measured.clear(); measured.set(k, w); } return w; },
  h: font.h, lh: font.lh,
});

// Draw a string with fillRect, on one level baseline.
function drawText(g, font, s, x, y, scale, color, shadow, record = null) {
  const str = prep(font, s);
  const words = [];
  let cx = 0, cur = null;
  for (const ch of str) {
    const gl = glyph(font, ch);
    if (!gl) { cur = null; cx += font.space; continue; }
    if (!cur) { cur = { x0: cx, glyphs: [] }; words.push(cur); }
    cur.glyphs.push({ gl, x: cx });
    cx += gl[0].length + 1;
  }
  const pass = (col, ox, oy, rec) => {
    g.fillStyle = col;
    for (const w of words) {
      for (const { gl, x: gx } of w.glyphs) {
        for (let r = 0; r < gl.length; r++) {
          const row = gl[r];
          for (let c = 0; c < row.length; c++) {
            if (row[c] !== '#') continue;
            g.fillRect(x + (gx + c) * scale + ox, y + r * scale + oy, scale, scale);
            if (rec) for (let a = 0; a < scale; a++) for (let b2 = 0; b2 < scale; b2++) rec.push([x + (gx + c) * scale + ox + a, y + r * scale + oy + b2]);
          }
        }
      }
    }
  };
  if (shadow) for (const [ox, oy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, 1]]) pass(shadow, ox, oy);
  pass(color, 0, 0, record);
}

// ---- pieces ----------------------------------------------------------------------
const P = (k, fb) => (ART.PALETTE && ART.PALETTE[k]) || fb;
const pal = () => ({
  ink: P('k', '#14121f'), paper: P('w', '#f4efe6'), gold: P('y', '#f2c14e'), red: P('R', '#8f2130'),
  ice: P('c', '#7fd0e0'), navy: P('n', '#1f2a56'), light: P('l', '#c9cbd6'), mid: P('m', '#8a8fa3'),
});

// Every picture but the team is one drawing: a room tile, a boss, or art made just for the card (ART.PICS).
// max is the biggest whole-number scale it may be drawn at.
const BIG_PICS = { storm: 'brainstorm', deadline: 'deadline', committee: 'committee' };
export function picArt(id) {
  if (id === 'tree') return ART.TILES.tree ? { key: 't:tree', rows: ART.TILES.tree, w: ART.TILE, h: ART.TILE, max: 3 } : null;
  if (BIG_PICS[id]) { const b = ART.BIG[BIG_PICS[id]]; return b ? { key: `b:${BIG_PICS[id]}:0`, rows: b.frames[0], w: b.w, h: b.h, max: 2 } : null; }
  const p = ART.PICS && ART.PICS[id];
  return p ? { key: 'pic:' + id, rows: p.rows, w: p.w, h: p.h, max: 2 } : null;
}

// The team stands shoulder to shoulder: sprites overlap by their soft outer edge.
const TEAM_STEP = ART.SPRITE_W - 2;
function picSize(r) {
  if (r.pic === 'team') {
    const n = r.party.length;
    if (!n) return null;
    return { w: ART.SPRITE_W + (n - 1) * TEAM_STEP, h: ART.SPRITE_H, min: 1, max: 2 };
  }
  const a = picArt(r.pic);
  if (a) return { w: a.w, h: a.h, min: 1, max: a.max };
  return null;
}

// The picture at its scale on its own canvas, plus the x of each "part" (a sprite) for crooked.
function picCanvas(r, scale) {
  const sz = picSize(r);
  const cv = document.createElement('canvas');
  cv.width = sz.w * scale; cv.height = sz.h * scale;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const parts = [];
  if (r.pic === 'team') {
    r.party.forEach((job, i) => {
      const s = gridCanvas(`s:${job}:down:0`, ART.sprite(job, 'down', 0));
      const x = i * TEAM_STEP * scale;
      g.drawImage(s, x, cv.height - s.height * scale, s.width * scale, s.height * scale);
      parts.push({ x, w: (i === r.party.length - 1 ? ART.SPRITE_W : TEAM_STEP) * scale });
    });
  } else {
    const art = picArt(r.pic), src = gridCanvas(art.key, art.rows);
    g.drawImage(src, 0, 0, cv.width, cv.height);
    // three strips on whole art pixels
    const cols = sz.w, a = Math.round(cols / 3), b = Math.round((cols * 2) / 3);
    parts.push({ x: 0, w: a * scale }, { x: a * scale, w: (b - a) * scale }, { x: b * scale, w: (cols - b) * scale });
  }
  return { cv, parts };
}

// Crooked: knocked 2px right, and 1-2px lower on the right, in steps (no rotation: pixels stay square).
function drawPic(g, r, box, crooked) {
  const { cv, parts } = picCanvas(r, box.scale);
  if (!crooked) { g.drawImage(cv, box.x, box.y); return; }
  const n = parts.length;
  parts.forEach((p, i) => {
    const dy = n > 1 ? Math.round((i * 2) / (n - 1)) : 1;
    g.drawImage(cv, p.x, 0, p.w, cv.height, box.x + p.x + 2, box.y + dy, p.w, cv.height);
  });
}

// A hand-drawn starburst behind the "pop" icon.
function starburst(g, cx, cy, R, fill, ink) {
  const pts = (rad) => {
    const out = [];
    for (let y = -rad - 1; y <= rad + 1; y++) for (let x = -rad - 1; x <= rad + 1; x++) {
      const a = Math.atan2(y, x), d = Math.hypot(x + 0.5, y + 0.5);
      const spike = rad * (0.62 + 0.38 * Math.abs(Math.cos(a * 4.5)));
      if (d <= spike) out.push([x, y]);
    }
    return out;
  };
  g.fillStyle = ink; for (const [x, y] of pts(R + 1)) g.fillRect(cx + x, cy + y, 1, 1);
  g.fillStyle = fill; for (const [x, y] of pts(R)) g.fillRect(cx + x, cy + y, 1, 1);
}

// A die-cut sticker: the icon with a paper outline and a soft shadow; each one is stuck on a
// little differently (a pixel off, the top leaning, a corner lifting).
function sticker(g, iconId, x, y, i, colors, scale = 1) {
  const rows = ART.ICONS[iconId];
  if (!rows) return;
  const src = gridCanvas('i:' + iconId, rows);
  const n = rows.length, w = rows[0].length;
  const on = (cx, cy) => cy >= 0 && cy < n && cx >= 0 && cx < w && rows[cy][cx] !== '.';
  const lean = [0, 1, -1, 1][i % 4];           // top rows shifted a pixel
  const lift = ['tr', 'bl', 'tl', 'br'][i % 4];  // the corner that's peeling
  const dx = [0, 1, 0, -1][i % 4], dy = [1, 0, -1, 0][i % 4];
  x += dx; y += dy;
  const shiftAt = (row) => (lean && row < n / 2 ? lean : 0);
  const S = scale;
  // shadow, then paper outline, then the icon (a row at a time, so the lean applies)
  g.fillStyle = 'rgba(20,18,31,0.35)';
  for (let cy = -1; cy <= n; cy++) for (let cx = -1; cx <= w; cx++) {
    if (on(cx, cy) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => on(cx + a, cy + b))) g.fillRect(x + (cx + 1 + shiftAt(cy)) * S, y + (cy + 1) * S, S, S);
  }
  g.fillStyle = colors.paper;
  for (let cy = -1; cy <= n; cy++) for (let cx = -1; cx <= w; cx++) {
    if (!on(cx, cy) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => on(cx + a, cy + b))) g.fillRect(x + (cx + shiftAt(cy)) * S, y + cy * S, S, S);
  }
  for (let cy = 0; cy < n; cy++) g.drawImage(src, 0, cy, w, 1, x + shiftAt(cy) * S, y + cy * S, w * S, S);
  // peeling corner: the first solid pixel nearest that corner turns to the paper back
  const cxs = lift[1] === 'l' ? [...Array(w).keys()] : [...Array(w).keys()].reverse();
  const cys = lift[0] === 't' ? [...Array(n).keys()] : [...Array(n).keys()].reverse();
  outer: for (const cy of cys) for (const cx of cxs) if (on(cx, cy)) {
    g.fillStyle = colors.light; g.fillRect(x + (cx + shiftAt(cy)) * S, y + cy * S, S, S);
    break outer;
  }
}

// Masking tape over one corner, stair-stepped on the diagonal, torn ends.
function tape(g, t) {
  if (t.corner === 'top') {
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
      if ((x === 0 || x === t.w - 1) && y % 2) continue; // torn ends
      g.fillStyle = y === t.h - 1 ? 'rgba(150,128,82,0.95)' : (y === 1 ? 'rgba(250,244,220,0.95)' : 'rgba(222,203,150,0.92)');
      g.fillRect(t.x + x, t.y + y, 1, 1);
    }
    return;
  }
  const T = t.w;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const d = x + y; // distance along the diagonal from the corner
    if (d < 9 || d > 16) continue;
    const torn = (x === T - 1 || y === T - 1) && (d % 2);
    if (torn) continue;
    const px = t.corner[1] === 'l' ? x : CARD_W - 1 - x;
    const py = t.corner[0] === 't' ? y : CARD_H - 1 - y;
    g.fillStyle = d === 9 || d === 16 ? 'rgba(150,128,82,0.95)' : (d === 10 ? 'rgba(250,244,220,0.95)' : 'rgba(222,203,150,0.92)');
    g.fillRect(px, py, 1, 1);
  }
}

// A four-point sparkle (taste: loud).
function sparkle(g, x, y, c) {
  g.fillStyle = c;
  g.fillRect(x, y - 2, 1, 5); g.fillRect(x - 2, y, 5, 1);
}

function blankCard(g, p) {
  g.fillStyle = p.paper; g.fillRect(0, 0, CARD_W, CARD_H);
  g.fillStyle = p.light;
  for (let x = 4; x < CARD_W - 4; x++) if ((x >> 2) % 2 === 0) { g.fillRect(x, 4, 1, 1); g.fillRect(x, CARD_H - 5, 1, 1); }
  for (let y = 4; y < CARD_H - 4; y++) if ((y >> 2) % 2 === 0) { g.fillRect(4, y, 1, 1); g.fillRect(CARD_W - 5, y, 1, 1); }
}

// Average colour of a region of the composed card so far.
function avgRgb(g, x, y, w, h) {
  x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y));
  w = Math.max(1, Math.min(CARD_W - x, Math.ceil(w))); h = Math.max(1, Math.min(CARD_H - y, Math.ceil(h)));
  const d = g.getImageData(x, y, w, h).data;
  let r = 0, gg = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
  return n ? [r / n, gg / n, b / n] : hexToRgb(pal().paper);
}

// Where the "pop" starburst goes: beside the picture's top corner, or above it, never over a
// face (the team's faces are the top 14 rows of each sprite) or on the words or a sticker.
// A burst is a 24x24 square around its centre.
export function popSpot(lay, r) {
  const b = lay.pic;
  const faces = r.pic === 'team' ? { x: b.x, y: b.y, w: b.w, h: 14 * b.scale } : null;
  const textTop = lay.line ? lay.line.top : (lay.sign ? lay.sign.top : CARD_H);
  let best = null;
  // full size first; a tighter burst (just round the icon) when the room is small
  for (const R of [12, 10]) {
    const hits = (cx, cy) => {
      const q = { x: cx - R, y: cy - R, w: 2 * R, h: 2 * R };
      const ov = (o) => o && q.x < o.x + o.w && q.x + q.w > o.x && q.y < o.y + o.h && q.y + q.h > o.y;
      if (q.x < 1 || q.y < 1 || q.x + q.w > CARD_W - 1 || q.y + q.h > textTop - 1) return 99;
      let n = 0;
      if (ov(faces)) n += 50;
      for (const st of lay.stuck.stickers) if (ov(st)) n += 10;
      if (ov(lay.stuck.dog)) n += 10;
      if (ov(b)) n += 1; // over the picture (not a face) is allowed, but beside is better
      return n;
    };
    const tries = [
      [b.x + b.w + R - 4, b.y + R - 2], [b.x - R + 4, b.y + R - 2],
      [b.x + b.w + R - 4, b.y + b.h / 2], [b.x - R + 4, b.y + b.h / 2],
      [b.x + b.w - 6, b.y - R + 6], [b.x + 6, b.y - R + 6],
      [b.x + b.w - 6, b.y + 14 * b.scale + R], [b.x + 6, b.y + 14 * b.scale + R],
      [b.x + b.w + R, textTop - R - 1], [b.x - R, textTop - R - 1],
    ].map(([x, y]) => [Math.round(x), Math.round(y)]);
    for (const [x, y] of tries) {
      const sc = hits(x, y);
      if (!best || sc < best.score) best = { x, y, R, score: sc };
      if (sc === 0) return best;
    }
    if (best.score < 10) return best;
  }
  return best;
}

// ---- the card ----------------------------------------------------------------------
// The safe box for a bg + finish, read from the art rows (no canvas needed).
const boxCache = new Map();
const rgbOf = new Map();
function colourAt(ch) {
  if (rgbOf.has(ch)) return rgbOf.get(ch);
  const col = ART.PALETTE[ch];
  let v = null;
  if (col) {
    const m = /^rgba?\(([^)]+)\)$/.exec(col.trim());
    v = m ? m[1].split(',').slice(0, 3).map(Number) : hexToRgb(col);
  }
  rgbOf.set(ch, v);
  return v;
}
function artBox(r) {
  const blue = r.tweaks.includes('blue');
  const k = [r.bg, r.finish, r.crooked.includes('finish'), blue].join('|');
  if (boxCache.has(k)) return boxCache.get(k);
  const bgRows = r.bg && ART.cardBg ? ART.cardBg(r.bg) : null;
  const finRows = r.finish && ART.cardFinish ? ART.cardFinish(r.finish, blue) : null;
  const shift = r.crooked.includes('finish') ? 2 : 0;
  const box = safeBox(
    bgRows ? (x, y) => colourAt(bgRows[y] && bgRows[y][x]) : null,
    finRows ? (x, y) => !!(finRows[y] && finRows[y][x] && finRows[y][x] !== '.') : null,
    { finDx: shift, finDy: shift },
  );
  // Ornaments in the bottom corners of the box (holly, bows): text keeps clear of them.
  box.corners = [];
  if (bgRows) {
    const at = (x, y) => colourAt(bgRows[y] && bgRows[y][x]);
    let n = 0; const ref = [0, 0, 0];
    for (let y = 40; y < 72; y++) for (let x = 50; x < 110; x++) { const c = at(x, y); if (c) { ref[0] += c[0]; ref[1] += c[1]; ref[2] += c[2]; n++; } }
    if (n) for (let i = 0; i < 3; i++) ref[i] /= n;
    for (const right of [false, true]) {
      const x0 = right ? box.r - 22 : box.l - 3, y0 = box.b - 22;
      let cnt = 0, minX = 999, maxX = -1, minY = 999, maxY = -1;
      for (let y = y0; y < box.b + 3; y++) for (let x = x0; x < x0 + 25; x++) {
        const c = at(x, y);
        if (!c || Math.hypot(c[0] - ref[0], c[1] - ref[1], c[2] - ref[2]) < 90) continue;
        cnt++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      if (cnt >= 12) box.corners.push({ kind: 'corner', x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 });
    }
  }
  // the top edge from the background alone (the picture may go under a ribbon if it must)
  box.looseTop = bgRows ? safeBox((x, y) => colourAt(bgRows[y] && bgRows[y][x]), null).t : box.t;
  // The fine print may drop below a horizon in the art (night's snow), but never into a frame.
  const bgOnly = bgRows ? safeBox((x, y) => colourAt(bgRows[y] && bgRows[y][x]), null) : null;
  const framed = bgOnly && (bgOnly.t > 12 || bgOnly.l > 12 || bgOnly.r < CARD_W - 12);
  box.looseBottom = framed ? box.b : finRows ? safeBox(null, (x, y) => !!(finRows[y - (shift)] && finRows[y - shift][x - shift] && finRows[y - shift][x - shift] !== '.')).b : CARD_H - 6;
  boxCache.set(k, box);
  return box;
}

export function cardLayout(state) {
  const r = readCard(state, ART.ICONS);
  const has = (t) => r.tweaks.includes(t);
  // Anything on the card at all: it gets its sign-off. (Never hangs on the bg id being known.)
  const started = !!(r.bg || r.pic || r.finish || r.line !== null);
  const box = artBox(r);
  return {
    r,
    lay: layoutCard({
      box,
      looseTop: box.looseTop,
      looseBottom: box.looseBottom,
      pic: picSize(r),
      line: r.lineText,
      lineRoom: started ? linesFor(r.lineKey, r.pic) : [],
      signoff: started ? signoffText(r.agency) : null,
      // the words around the blank: the card is laid out around them, then the name lands
      signoffBase: started ? signoffLead() : undefined,
      signRoom: 2,
      signLead: signoffParts(r.agency).lead,
      signName: signoffParts(r.agency).name,
      // a name the capitals can't spell (other scripts) gets the bigger font, so it's legible
      signFont: covers(FONTS.tiny, signoffText(r.agency)) ? 'tiny' : 'main',
      legal: has('legal') ? legalText() : null,
      logo: has('logo'),
      dog: has('dog') && !!ART.ICONS.dog,
      loot: r.loot.length,
      tape: r.crooked.includes('bg') && !!r.bg,
      fonts: { main: fontFor(FONTS.main), tiny: fontFor(FONTS.tiny) },
    }),
  };
}

function compose(state, opts = {}) {
  const cv = document.createElement('canvas');
  cv.width = CARD_W; cv.height = CARD_H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  const p = pal();
  const { r, lay } = cardLayout(state);
  const crooked = (k) => r.crooked.includes(k);

  // background
  if (r.bg && ART.cardBg) g.drawImage(gridCanvas('cardbg:' + r.bg, ART.cardBg(r.bg)), 0, 0);
  else blankCard(g, p);

  // text colours, sampled from the background behind each block
  const colours = (b) => {
    if (!b) return null;
    const x0 = Math.min(...b.lines.map((l) => l.x)), x1 = Math.max(...b.lines.map((l) => l.x + l.w));
    return textColours(avgRgb(g, x0 - 1, b.top - 1, x1 - x0 + 2, b.h + 2), r.era, p);
  };
  const cLine = colours(lay.line), cSign = colours(lay.sign), cLegal = colours(lay.legal);

  // picture
  if (lay.pic && r.pic) {
    // the 'nudge' tweak: it moved two pixels left
    drawPic(g, r, r.tweaks.includes('nudge') ? { ...lay.pic, x: lay.pic.x - 2 } : lay.pic, crooked('pic'));
    const b = lay.pic;
    if (r.volume === 'loud') {
      const c = p.gold;
      const spots = [[b.x - 6, b.y + 4], [b.x + b.w + 5, b.y + b.h - 6], [b.x - 4, b.y + b.h - 3]];
      for (const [sx, sy] of spots) if (sx > 9 && sx < CARD_W - 10 && sy > 9 && sy < (lay.line ? lay.line.top - 3 : CARD_H - 12)) sparkle(g, sx, sy, c);
    }
  }

  // the line and the sign-off: always straight, even when the line was placed off the beat
  // (state.card.crooked can still say 'line'; only the picture, finish and tape look crooked)
  if (lay.line) {
    const b = lay.line, c = cLine;
    const font = b.font.h === FONTS.tiny.h ? FONTS.tiny : FONTS.main;
    for (const l of b.lines) drawText(g, font, l.text, l.x, l.y, 1, c.main, c.shadow);
  }
  if (lay.sign && !opts.noSign) {
    const b = lay.sign, c = cSign;
    const font = b.font.h === FONTS.tiny.h ? FONTS.tiny : FONTS.main;
    for (const l of b.lines) drawText(g, l.font ? FONTS[l.font] : font, l.text, l.x, l.y, l.scale || b.scale, c.accent, c.shadow, opts.record);
  }

  // finish, on top; crooked: 2px off so it doesn't meet the edge
  if (r.finish && ART.cardFinish) {
    const blue = r.tweaks.includes('blue');
    const f = gridCanvas('cardfin:' + r.finish + (blue ? '+blue' : ''), ART.cardFinish(r.finish, blue));
    if (crooked('finish')) g.drawImage(f, 2, 2); else g.drawImage(f, 0, 0);
  }

  // what the Committee added
  if (lay.legal) for (const l of lay.legal.lines) drawText(g, FONTS.tiny, l.text, l.x, l.y, 1, cLegal.main, cLegal.shadow);
  if (lay.pic && r.tweaks.includes('pop') && ART.ICONS.pop) {
    const at = popSpot(lay, r);
    starburst(g, at.x, at.y, at.R - 1, p.gold, p.ink);
    g.drawImage(gridCanvas('i:pop', ART.ICONS.pop), at.x - 8, at.y - 8);
  }
  if (lay.stuck.dog) {
    const d = lay.stuck.dog;
    sticker(g, 'dog', d.x, d.y, 1, p, 2);
  }
  lay.stuck.stickers.forEach((s, i) => sticker(g, r.loot[i], s.x, s.y, i, p, 1));
  if (lay.stuck.tape) tape(g, lay.stuck.tape);
  return cv;
}

const cache = new Map();
const CACHE_MAX = 80;
// The offscreen CARD_W x CARD_H canvas for a state (cached). For thumbnails.
export function cardCanvas(state) {
  const key = cardKey(state, ART.ICONS);
  let cv = cache.get(key);
  if (cv) { cache.delete(key); cache.set(key, cv); return cv; }
  cv = compose(state);
  cache.set(key, cv);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return cv;
}

// For tests: where the sign-off's letters are, and the card with and without them.
export function signoffCheck(state) {
  const record = [];
  const full = compose(state, { record });
  const bare = compose(state, { noSign: true });
  return { pixels: record, full, bare };
}

// Where the sign-off sits on the card, in card pixels ({ x, y, w, h }), or null when there is none.
// The card scene puts a link over it when the card is signed with the default.
export function signoffBox(state) {
  const { lay } = cardLayout(state);
  const b = lay.sign;
  if (!b || !b.lines.length) return null;
  const font = b.font && b.font.h ? b.font : FONTS.tiny;
  const hOf = (l) => (l.font === 'tiny' ? FONTS.tiny.h : l.font === 'main' ? FONTS.main.h : font.h) * (l.scale || b.scale || 1);
  const x0 = Math.min(...b.lines.map((l) => l.x)), x1 = Math.max(...b.lines.map((l) => l.x + l.w));
  const y0 = Math.min(...b.lines.map((l) => l.y)), y1 = Math.max(...b.lines.map((l) => l.y + hOf(l)));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function drawCardArt(ctx, state, x, y, scale = 1, now = 0) { // eslint-disable-line no-unused-vars
  const s = Math.max(1, Math.round(scale));
  const cv = cardCanvas(state);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, Math.round(x), Math.round(y), CARD_W * s, CARD_H * s);
}
