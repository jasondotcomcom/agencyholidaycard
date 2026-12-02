// The link preview image: public/preview.png, 1200x630. What Slack, iMessage and email show
// beside a link to the game. Redraw it whenever the art changes:
//
//   node tools/preview-image.mjs            (writes public/preview.png)
//   node tools/preview-image.mjs out.png    (writes somewhere else)
//
// It is the title screen as a still: HAPPY HOLIDAYS FROM in the title's yellow with the blank
// under it, on the title's navy, the six jobs lined up on the snow below. Everything comes from
// the game's own data (the sprites and palette in public/data/art.js, the title in copy.js, the
// card's pixel font in cardview.js), drawn on a 240x126 grid and scaled up 5x, so every pixel
// is a crisp square. No canvas and no packages: the PNG is written by hand.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as ART from '../public/data/art.js';
import { COPY } from '../public/data/copy.js';
import { FONTS, measure } from '../public/js/cardview.js';

const W = 240, H = 126, SCALE = 5;          // 1200 x 630
const HORIZON = 110;                         // the snow starts here
const P = (k, fb) => ART.PALETTE[k] || fb;
const COL = { ink: P('k', '#14121f'), navy: P('n', '#1f2a56'), slate: P('h', '#3d4466'), yellow: P('y', '#f2c14e'), light: P('l', '#c9cbd6') };
// When this picture changes, bump the ?v= in public/index.html and server/preview.js GENERAL_IMAGE: LinkedIn keeps
// a picture by its address, even after Post Inspector re-reads the page.
// Jason's line, on the picture itself (2 Dec): LinkedIn and iMessage show the picture and title but not the description.
// At double size, on two lines (2 Dec): LinkedIn shrinks the picture to ~520 wide and one-block letters went to mush.
const LINE = ['The holiday card RPG', 'nobody asked for'];

const rgb = (c) => {
  const m = /^rgba?\(([^)]+)\)$/.exec(c);
  if (m) { const [r, g, b, a = 1] = m[1].split(',').map(Number); return [r, g, b, a]; }
  return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(1);
};
const px = Array.from({ length: H }, () => Array.from({ length: W }, () => rgb(COL.navy).slice(0, 3)));
function dot(x, y, c, alpha = 1) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const [r, g, b, a] = rgb(c), k = a * alpha, o = px[y][x];
  px[y][x] = [Math.round(o[0] + (r - o[0]) * k), Math.round(o[1] + (g - o[1]) * k), Math.round(o[2] + (b - o[2]) * k)];
}
const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c); };
// Art rows (palette characters, '.' is empty) at a whole-number scale.
function rows(art, x, y, s = 1, alpha = 1) {
  art.forEach((row, j) => [...row].forEach((ch, i) => {
    const c = ART.PALETTE[ch];
    if (c) for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) dot(x + i * s + a, y + j * s + b, c, alpha);
  }));
}
// Words in the card's pixel font, with the same one-step shadow the title has.
function words(str, cx, y, s, c) {
  const font = FONTS.main;
  let x = Math.round(cx - (measure(font, str) * s) / 2);
  for (const ch of str) {
    const g = font.glyphs[ch];
    if (!g) { x += (font.space + 1) * s; continue; }
    for (const [dx, dy, col] of [[1, 1, COL.ink], [0, 0, c]]) g.forEach((row, j) => [...row].forEach((bit, i) => { if (bit !== '.' && bit !== ' ') rect(x + i * s + dx, y + j * s + dy, s, s, col); }));
    x += (g[0].length + 1) * s;
  }
}

// ---- the picture ----
rect(0, HORIZON, W, H - HORIZON, COL.slate);
// snow, where the title screen has it drifting (fixed here, and kept clear of the words)
const flake = ART.ICONS.snowflake;
for (const [x, y] of [[6, 30], [224, 34], [8, 62], [222, 66], [16, 92], [212, 94], [40, 115], [118, 116], [190, 114]]) rows(flake, x, y, 1, 0.5);
// the title, then the blank a line below it
const TITLE_S = 2, titleY = 9, capH = 7 * TITLE_S;
words(COPY.title, W / 2, titleY, TITLE_S, COL.yellow);
const barW = 46, barH = 3, barY = titleY + capH + 7;
rect(Math.round(W / 2 - barW / 2) + 1, barY + 1, barW, barH, COL.ink);
rect(Math.round(W / 2 - barW / 2), barY, barW, barH, COL.yellow);
// the line, between the blank and the team
LINE.forEach((ln, i) => words(ln, W / 2, barY + barH + 9 + i * 19, 2, COL.light));
// the six, lined up as on the title: the same order, the same spacing, standing on the horizon
const STEP = 28, x0 = Math.round((W - (5 * STEP + ART.SPRITE_W)) / 2);
ART.JOBS.forEach((job, i) => rows(ART.sprite(job, 'down', 0), x0 + i * STEP, HORIZON + 2 - ART.SPRITE_H, 1));

// ---- a PNG, by hand ----
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const OW = W * SCALE, OH = H * SCALE;
const raw = Buffer.alloc(OH * (1 + OW * 3));
for (let y = 0; y < OH; y++) {
  const at = y * (1 + OW * 3);
  raw[at] = 0;
  for (let x = 0; x < OW; x++) { const c = px[Math.floor(y / SCALE)][Math.floor(x / SCALE)]; raw[at + 1 + x * 3] = c[0]; raw[at + 2 + x * 3] = c[1]; raw[at + 3 + x * 3] = c[2]; }
}
const head = Buffer.alloc(13);
head.writeUInt32BE(OW, 0); head.writeUInt32BE(OH, 4); head[8] = 8; head[9] = 2; // 8 bits, RGB
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);

const out = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'preview.png');
fs.writeFileSync(out, png);
console.log(`${out}: ${OW}x${OH}, ${png.length} bytes`);
