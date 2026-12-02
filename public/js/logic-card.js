// The card's pure pieces: reading the card out of a state, wrapping text for the pixel fonts,
// laying the card out, the cache key, the share link, and which song layers a card has earned.
// No DOM, no canvas: node can import this (test/card.test.mjs).
import { CARD, CARD_W, CARD_H, lineKey } from '../data/card.js';
import { COPY } from '../data/copy.js';
import { toQuery } from './state.js';

export const MAX_AGENCY = 28;
export { CARD_W, CARD_H };

const ids = (list) => list.map((o) => o.id);
const has = (list, id) => typeof id === 'string' && ids(list).includes(id);
const arr = (a) => (Array.isArray(a) ? a : []);

// What the person typed -> the signature kept in state.agency (trimmed, spaces collapsed, at most
// MAX_AGENCY characters counted as code points so emoji and CJK are not cut in half). '' -> null.
export function cleanAgency(s) {
  const t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  return [...t].slice(0, MAX_AGENCY).join('').trim() || null;
}

// Which side of a taste axis won. Ties go to the first-listed side, like lineKey().
export function tasteSide(taste, axis, a, b) {
  const t = taste && taste[axis];
  return t && (Number(t[b]) || 0) > (Number(t[a]) || 0) ? b : a;
}

// Which three of a list of card pieces a game offers: the two that best fit the taste (a piece
// scores one for each of its tags on the winning side), then one wildcard from the rest. Ties are
// broken by chance, so two games with the same taste still differ. Returned in the list's own order.
export function offerFor(list, taste, rng = Math.random, n = 3) {
  const all = arr(list).filter((o) => !(o && o.retired));   // a retired piece still draws on old cards but is never offered
  if (all.length <= n) return all.slice();
  const fits = (o) => Object.entries(o.tags || {}).filter(([axis, side]) => {
    const t = taste && taste[axis];
    if (!t) return false;
    const mine = Number(t[side]) || 0, other = Math.max(0, ...Object.entries(t).filter(([k]) => k !== side).map(([, v]) => Number(v) || 0));
    return mine > other;
  }).length;
  const ranked = all.map((o) => ({ o, s: fits(o), r: rng() })).sort((a, b) => b.s - a.s || a.r - b.r);
  const best = ranked.slice(0, n - 1), rest = ranked.slice(n - 1);
  const wild = rest[Math.floor(rng() * rest.length) % rest.length];
  const picked = new Set([...best, wild].map((x) => x.o));
  return all.filter((o) => picked.has(o));
}

// The lines a card can carry: the taste's three, each opened by the picture's own words if it has any
// (the Got-a-sec guy: "Got a sec? ..."). Everything that shows or measures a line goes through here.
export function linesFor(key, picId) {
  const p = arr(CARD.pic).find((o) => o && o.id === picId);
  const opens = p && typeof p.opens === 'string' ? p.opens.trim() : '';
  return (CARD.lines[key] || []).map((t) => (opens ? opens + ' ' + t : t));
}

// The 'exclaim' tweak: the line's last full stop becomes an exclamation mark (one is added if it had none).
export const exclaimed = (line) => { const t = String(line || '').replace(/[.!\s]+$/, ''); return t ? t + '!' : ''; };

// A state -> the plain facts the card is drawn from. Anything unknown or malformed is dropped,
// so a hand-edited or old link still draws something sensible.
export function readCard(state, icons = null) {
  const s = state && typeof state === 'object' ? state : {};
  const c = s.card && typeof s.card === 'object' ? s.card : {};
  const key = lineKey(s.taste);
  const pic = has(CARD.pic, c.pic) ? c.pic : null;
  const lines = linesFor(key, pic);
  const li = Number.isInteger(c.line) && c.line >= 0 && c.line < lines.length ? c.line : null;
  const steps = CARD.steps;
  const tweaks = Object.keys(CARD.tweaks).filter((t) => arr(c.tweaks).includes(t));
  const crooked = steps.filter((t) => arr(c.crooked).includes(t));
  const seen = new Set();
  const loot = arr(s.loot).filter((id) => typeof id === 'string' && !seen.has(id) && seen.add(id) && (!icons || icons[id])).slice(0, MAX_LOOT);
  const party = arr(s.party).filter((j) => typeof j === 'string').slice(0, 4);
  const agency = typeof s.agency === 'string' ? cleanAgency(s.agency) : null;
  return {
    bg: has(CARD.bg, c.bg) ? c.bg : null,
    pic,
    finish: has(CARD.finish, c.finish) ? c.finish : null,
    lineKey: key,
    line: li,
    lineText: li === null ? null : (tweaks.includes('exclaim') ? exclaimed(lines[li]) : lines[li]),
    // The longest line on offer: room is kept for it while the line is still to come, so the
    // picture doesn't jump when the line lands.
    longestLine: lines.reduce((a, b) => (b.length > a.length ? b : a), ''),
    crooked, tweaks, loot, party, agency,
    era: tasteSide(s.taste, 'era', 'nostalgic', 'modern'),
    volume: tasteSide(s.taste, 'volume', 'loud', 'quiet'),
  };
}

// The signature. state.agency null (or missing) means NOT SIGNED YET: the card reads
// CARD.signoffNoName, as it does all through Construction and the boardroom. Sealing with the
// blank left empty signs it COPY.card.fromDefault, which from then on is just a name.
export const fromDefault = () => (COPY.card && COPY.card.fromDefault) || '';
// The cleaned name, or null when unsigned.
export function signature(agency) {
  return (typeof agency === 'string' && cleanAgency(agency)) || null;
}
// Signed with the default (the blank was left empty): the sign-off links to fromDefaultUrl.
export function signedByDefault(agency) {
  const s = signature(agency), d = fromDefault();
  return !!(s && d && s.toLowerCase() === d.toLowerCase());
}

export function signoffText(agency) {
  const s = signature(agency);
  return s ? CARD.signoff.replace(/\{agency\}/g, s.toUpperCase()) : CARD.signoffNoName;
}
// The sign-off split around the name: { lead: 'Happy holidays from', name: 'ACME' } (unsigned: name null).
export function signoffParts(agency) {
  const s = signature(agency);
  if (!s) return { lead: CARD.signoffNoName, name: null };
  const [a, b = ''] = CARD.signoff.split('{agency}');
  return { lead: (a + b).trim(), name: s.toUpperCase() };
}
// What the sign-off reads before the card is signed; the card is laid out around it.
export const signoffLead = () => CARD.signoffNoName;
// On the envelope, and the title of a shared link: "Happy holidays from ACME". An old link with no
// name falls back to the default name, so the envelope never ends on "from".
const envName = (agency) => (signature(agency) || fromDefault()).toUpperCase();
export function envelopeText(agency) {
  return String((COPY.card && COPY.card.envelope) || '').replace(/\{from\}/g, envName(agency));
}
// The envelope sentence split around the name, for drawing the name on its own line(s).
export function envelopeParts(agency) {
  const t = String((COPY.card && COPY.card.envelope) || '{from}');
  const i = t.indexOf('{from}');
  const name = envName(agency);
  if (i < 0) return { lead: t.trim(), name: '' };
  return { lead: t.slice(0, i).trim(), name: (name + t.slice(i + 6).replace(/\{from\}/g, name)).trim() };
}
export const legalText = () => (CARD.tweaks.legal && CARD.tweaks.legal.text) || '';

// One string that changes whenever anything drawn on the card changes.
export function cardKey(state, icons = null) {
  const r = readCard(state, icons);
  return JSON.stringify([r.bg, r.pic, r.finish, r.lineKey, r.line, r.crooked, r.tweaks, r.loot,
    r.pic === 'team' ? r.party : 0, r.agency, r.era, r.volume]);
}

// ---- links ----------------------------------------------------------------------
// '/test' for /test and /test/<anything>, otherwise '/'. (Only used when game.basePath is missing.)
export function basePathFrom(pathname) {
  const p = String(pathname || '/');
  return p === '/test' || p.startsWith('/test/') ? '/test' : '/';
}
// The part of a link that says who it's from: accents folded (é -> e), lowercased, every run of
// anything that isn't a-z or 0-9 one '-', no '-' at either end, at most 40 characters. Unsigned,
// signed with the default, or nothing left (other scripts): 'jasondotcom'.
export const SLUG_MAX = 40;
export const SLUG_DEFAULT = 'jasondotcom';
export function slugFor(agency) {
  const name = signature(agency);
  if (!name || signedByDefault(name)) return SLUG_DEFAULT;
  const s = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, SLUG_MAX).replace(/-+$/, '');
  return s || SLUG_DEFAULT;
}
// origin + basePath, never with a doubled slash: 'https://x.com/' or 'https://x.com/test'.
export function homeUrl(origin, basePath = '/') {
  const base = String(basePath || '/');
  return String(origin || '').replace(/\/+$/, '') + (base.startsWith('/') ? base : '/' + base);
}
// The link someone is sent: origin + basePath + '/' + slug + '?c=...'. The code is in the query
// (not after a #) so the server sees it and the link previews as this card. See api/card-page.js.
export function shareUrl(origin, basePath, state) {
  const root = homeUrl(origin, basePath).replace(/\/+$/, '');
  return root + '/' + slugFor(state && state.agency) + toQuery(state);
}

// ---- how you played ----------------------------------------------------------------
// game.run -> the strip under the maker's card, from COPY.card.run. A sentence is left out when
// its number is zero or its list is empty; '' when there is nothing to say.
export function runSentences(run, words = COPY.card && COPY.card.run) {
  const w = words || {};
  const r = run && typeof run === 'object' ? run : {};
  const n = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);
  const perfects = n(r.perfects), kept = n(r.kept), killed = n(r.killed);
  const names = w.blockedNames || {};
  const seen = new Set();
  const blocked = arr(r.blocked).filter((id) => typeof id === 'string' && names[id] && !seen.has(id) && seen.add(id)).map((id) => names[id]);
  const out = [];
  if (perfects && w.perfects) out.push(perfects === 1 ? w.perfects.one : String(w.perfects.many).replace(/\{n\}/g, perfects));
  if ((kept || killed) && w.ideas) out.push(String(w.ideas).replace(/\{kept\}/g, kept).replace(/\{killed\}/g, killed));
  if (blocked.length && w.blocked) out.push(String(w.blocked).replace(/\{list\}/g, blocked.join(', ')));
  return out;
}
export const runText = (run, words) => runSentences(run, words).join(' ');
// The counter under every card: "1,204 holiday cards made". '' for anything that isn't a count of at least one.
export function countText(n, words = COPY.card) {
  const v = Math.floor(Number(n));
  if (!Number.isFinite(v) || v < 1 || !words || !words.made) return '';
  if (v === 1 && words.madeOne) return words.madeOne;
  return String(words.made).replace(/\{n\}/g, String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
}

// The score under the maker's card: how many of the Committee's changes are NOT on the card.
// Shown under a finished card, the maker's and a received one alike (the card shipped whether the clock ran
// out or not). null when there is no card. total counts every tweak in CARD.tweaks.
export function committeeScore(state) {
  if (!state || !state.card) return null;
  const total = Object.keys(CARD.tweaks).length;
  return { n: total - readCard(state).tweaks.length, total };
}
export function scoreText(score, words = COPY.card && COPY.card.run) {
  const w = words || {};
  if (!score || !w.survived) return '';
  const line = String(w.survived).replace(/\{n\}/g, score.n).replace(/\{total\}/g, score.total);
  const extra = score.n >= score.total ? w.survivedAll : score.n <= 0 ? w.survivedNone : '';
  return extra ? line + '. ' + extra : line;
}
// Test seeding only: '?run=4,5,3,dog.logo' -> { perfects: 4, kept: 5, killed: 3, blocked: ['dog', 'logo'] }.
export function parseRunParam(s) {
  if (typeof s !== 'string' || !s) return null;
  const [p, k, x, b = ''] = s.split(',');
  const n = (v) => Math.max(0, Math.floor(Number(v)) || 0);
  return { perfects: n(p), kept: n(k), killed: n(x), blocked: b.split('.').filter(Boolean) };
}

// Layers a received card has earned: every layer in order, except a Con's layer when the
// sender's state says that Con wasn't won. Layers that aren't Cons (the bells) always play.
export function earnedLayers(state, layerOrder) {
  const cons = state && state.cons && typeof state.cons === 'object' ? state.cons : {};
  return arr(layerOrder).filter((name) => !(name in cons) || !!cons[name]);
}

// ---- text ------------------------------------------------------------------------
// Greedy word wrap. measure(str) -> width in pixels. A word wider than the line is broken
// between characters (long agency names with no spaces).
export function wrapText(text, maxW, measure) {
  const out = [];
  const words = String(text || '').split(/\s+/).filter(Boolean);
  let line = '';
  const pushWord = (w) => {
    if (measure(w) <= maxW) return w;
    // break the word: as many characters as fit per line
    let chunk = '';
    for (const ch of [...w]) {
      if (chunk && measure(chunk + ch) > maxW) { out.push(chunk); chunk = ch; } else chunk += ch;
    }
    return chunk;
  };
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (measure(t) <= maxW) { line = t; continue; }
    if (line) out.push(line);
    line = pushWord(w);
  }
  if (line) out.push(line);
  return out;
}

// Same number of lines as the greedy wrap, but as even as possible (no orphan word): of all the
// ways to split the words into that many lines that fit, the one with the smallest sum of
// squared line widths.
export function wrapBalanced(text, maxW, measure) {
  const lines = wrapText(text, maxW, measure);
  if (lines.length < 2) return lines;
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (lines.join(' ') !== words.join(' ')) return lines; // a word had to be broken: keep greedy
  const n = words.length, k = lines.length;
  const width = (i, j) => measure(words.slice(i, j).join(' '));
  // cost[j][i]: best cost of the first i words in j lines
  const INF = Infinity;
  const cost = Array.from({ length: k + 1 }, () => Array(n + 1).fill(INF));
  const from = Array.from({ length: k + 1 }, () => Array(n + 1).fill(-1));
  cost[0][0] = 0;
  for (let j = 1; j <= k; j++) for (let i = 1; i <= n; i++) for (let h = j - 1; h < i; h++) {
    if (cost[j - 1][h] === INF) continue;
    const w = width(h, i);
    if (w > maxW) continue;
    const c = cost[j - 1][h] + w * w;
    if (c < cost[j][i]) { cost[j][i] = c; from[j][i] = h; }
  }
  if (cost[k][n] === INF) return lines;
  const out = [];
  for (let j = k, i = n; j > 0; j--) { const h = from[j][i]; out.unshift(words.slice(h, i).join(' ')); i = h; }
  return out;
}

// ---- colour ----------------------------------------------------------------------
export function hexToRgb(hex) {
  const h = String(hex).replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
}
export function luminance([r, g, b]) {
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
// Text colours for a background colour. pal: { ink, paper, gold, red, ice, navy } as hex.
// Light text (with an ink drop shadow) on dark or saturated backgrounds, ink on light ones.
// The accent (sign-off) follows era: nostalgic is warm, modern is cool. It falls back to
// the main text colour if it doesn't stand out enough.
export function textColours(bgRgb, era, pal) {
  const light = luminance(bgRgb) < 0.3;
  const main = light ? pal.paper : pal.ink;
  // a 1px halo in the other tone, so stars and speckle in the art never touch the letters
  const shadow = light ? pal.ink : pal.paper;
  let accent = light ? (era === 'modern' ? pal.ice : pal.gold) : (era === 'modern' ? pal.navy : pal.red);
  if (contrast(hexToRgb(accent), bgRgb) < (light ? 2.2 : 3)) accent = main;
  return { main, shadow, accent, light };
}

// ---- layout ----------------------------------------------------------------------
// Everything is in card pixels (160 x 112).
export const M = { side: 8, top: 8, bottom: 6, gapPic: 4, gapText: 4, gapLegal: 2 };
export const STICKER = 16, DOG = 32;
// A run can collect six loot (four chests, the derby's cup, the Hanukkah game's sufganiyah); every one gets a sticker.
export const MAX_LOOT = 6;

const overlapsY = (o, y0, y1) => o.y < y1 && o.y + o.h > y0;
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// The horizontal room at a vertical span, given things stuck on the card. Stickers and tape
// pinch both sides equally, so text stays centred on the card; the dog only pinches its side.
export const FULL_BOX = { l: M.side, t: M.top, r: CARD_W - M.side, b: CARD_H - M.bottom };
export function rowRange(obstacles, y0, y1, box = FULL_BOX) {
  let L = box.l, R = box.r;
  for (const o of obstacles) {
    if (!overlapsY(o, y0, y1)) continue;
    const pinch = o.x + o.w / 2 < CARD_W / 2 ? o.x + o.w + 2 : CARD_W - (o.x - 2);
    if (o.kind === 'dog') { if (o.x + o.w / 2 >= CARD_W / 2) R = Math.min(R, o.x - 2); else L = Math.max(L, o.x + o.w + 2); }
    else { L = Math.max(L, pinch); R = Math.min(R, CARD_W - pinch); }
  }
  return { L, R };
}

// The part of the card it's safe to write on, found from the art itself so the designer can
// redraw it freely. bg(x, y) -> [r, g, b] (or null); fin(x, y) -> true where the finish is solid.
// Background: walking out from the middle, the first sharp change in the average colour of a
// row (or column) is a frame edge, a horizon or a border. Finish: rows/columns with any solid
// pixel across the middle are its border, string or ribbon.
export function safeBox(bg, fin, { w = CARD_W, h = CARD_H, finDx = 0, finDy = 0, sharp = 30 } = {}) {
  const box = { l: 0, t: 0, r: w, b: h };
  if (bg) {
    const avg = (pts) => { const s = [0, 0, 0]; let n = 0; for (const [x, y] of pts) { const c = bg(x, y); if (!c) continue; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; n++; } return n ? s.map((v) => v / n) : null; };
    const dist = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 0);
    const xs = []; for (let x = Math.round(w * 0.3); x < Math.round(w * 0.7); x++) xs.push(x);
    const ys = []; for (let y = Math.round(h * 0.32); y < Math.round(h * 0.68); y++) ys.push(y);
    const row = (y) => avg(xs.map((x) => [x, y])), col = (x) => avg(ys.map((y) => [x, y]));
    const cy = Math.floor(h / 2), cx = Math.floor(w / 2);
    for (let y = cy, prev = row(cy); y < h; y++) { const a = row(y); if (dist(a, prev) > sharp) { box.b = y; break; } prev = a; }
    for (let y = cy, prev = row(cy); y >= 0; y--) { const a = row(y); if (dist(a, prev) > sharp) { box.t = y + 1; break; } prev = a; }
    for (let x = cx, prev = col(cx); x < w; x++) { const a = col(x); if (dist(a, prev) > sharp) { box.r = x; break; } prev = a; }
    for (let x = cx, prev = col(cx); x >= 0; x--) { const a = col(x); if (dist(a, prev) > sharp) { box.l = x + 1; break; } prev = a; }
  }
  if (fin) {
    const solid = (x, y) => { const fx = x - finDx, fy = y - finDy; return fx >= 0 && fy >= 0 && fx < w && fy < h && fin(fx, fy); };
    const rowHit = (y) => { for (let x = Math.round(w * 0.25); x < Math.round(w * 0.75); x++) if (solid(x, y)) return true; return false; };
    const colHit = (x) => { for (let y = Math.round(h * 0.27); y < Math.round(h * 0.73); y++) if (solid(x, y)) return true; return false; };
    for (let y = 0; y < Math.round(h * 0.36); y++) if (rowHit(y)) box.t = Math.max(box.t, y + 1);
    for (let y = h - 1; y > Math.round(h * 0.64); y--) if (rowHit(y)) box.b = Math.min(box.b, y);
    for (let x = 0; x < Math.round(w * 0.31); x++) if (colHit(x)) box.l = Math.max(box.l, x + 1);
    for (let x = w - 1; x > Math.round(w * 0.69); x--) if (colHit(x)) box.r = Math.min(box.r, x);
  }
  // Breathing room inside whatever was found, and never closer to the edge than the margins.
  return {
    l: Math.max(M.side, box.l + 3), t: Math.max(M.top, box.t + 3),
    r: Math.min(CARD_W - M.side, box.r - 3), b: Math.min(CARD_H - M.bottom, box.b - 3),
  };
}

// Where the stuck-on things go: the dog, the loot stickers, the masking tape. Corners first.
export function placeStickers({ loot = 0, dog = false, tape = false, bottom = CARD_H - 3, dogUp = null } = {}) {
  // bottom: the row below the lowest pixel stuck-on things may reach
  const out = { dog: null, stickers: [], tape: null };
  // dogUp: a row to put the dog at instead (it climbs up beside the picture when space is short)
  if (dog) out.dog = { kind: 'dog', x: CARD_W - DOG - 4, y: dogUp !== null ? dogUp : bottom - DOG, w: DOG, h: DOG };
  const corners = {
    tl: { x: 3, y: 3 }, tr: { x: CARD_W - STICKER - 3, y: 3 },
    bl: { x: 3, y: bottom - STICKER }, br: { x: CARD_W - STICKER - 3, y: bottom - STICKER },
    // with the dog in the bottom right: the right edge above it
    r: dogUp !== null ? { x: CARD_W - STICKER - 3, y: bottom - STICKER } : { x: CARD_W - STICKER - 2, y: bottom - DOG - STICKER - 2 },
  };
  corners.tm = { x: 44, y: 2 }; // top edge, left of centre (when the dog has the top right)
  // a fifth: the left edge, halfway between the top and bottom left corners
  corners.l = { x: 2, y: Math.round((3 + bottom - STICKER) / 2) };
  // a sixth (2 Dec, the sufganiyah): the right edge facing the fifth; with the dog, along the top
  corners.rm = { x: CARD_W - STICKER - 2, y: corners.l.y };
  corners.tm2 = { x: CARD_W - 44 - STICKER, y: 2 };
  corners.tl2 = { x: 3 + STICKER + 2, y: 3 };   // with the dog low: beside the top-left one (the middle of the card is full)
  const order = !dog ? ['tl', 'tr', 'bl', 'br', 'l', 'rm'] : dogUp === null ? ['tl', 'tr', 'bl', 'r', 'l', 'tl2'] : ['tl', 'bl', 'br', 'tm', 'l', 'tm2'];
  for (let i = 0; i < Math.min(loot, order.length); i++) {
    const c = corners[order[i]];
    out.stickers.push({ kind: 'sticker', slot: order[i], x: c.x, y: c.y, w: STICKER, h: STICKER });
  }
  if (tape) {
    // The first free corner (the bg can't be crooked, so it was taped down).
    const used = new Set(out.stickers.map((s) => s.slot));
    if (dog) used.add(dogUp === null ? 'br' : 'tr');
    const free = ['tl', 'tr', 'bl', 'br'].find((k) => !used.has(k));
    const T = 20;
    if (free) {
      const x = free[1] === 'l' ? 0 : CARD_W - T, y = free[0] === 't' ? 0 : CARD_H - T;
      out.tape = { kind: 'tape', corner: free, x, y, w: T, h: T };
    } else {
      // every corner has a sticker: a strip across the top edge instead, between them
      out.tape = { kind: 'tape', corner: 'top', x: CARD_W / 2 - 12, y: 0, w: 24, h: 7 };
    }
  }
  return out;
}

// Lay out one text block whose bottom sits at `bottom`. font: { measure(str), h, lh } at 1x.
function textBlock(str, font, scale, bottom, obstacles, box) {
  const lh = font.lh * scale, gh = font.h * scale;
  const height = (n) => (n ? (n - 1) * lh + gh : 0);
  const m = (s) => font.measure(s) * scale;
  let lines = [str], range = rowRange(obstacles, bottom - gh, bottom, box);
  // Wrap, see how tall that is, re-measure the room at that height (stickers and the dog
  // pinch some rows), and wrap again, evenly, until it settles.
  for (let i = 0; i < 6; i++) {
    range = rowRange(obstacles, bottom - height(lines.length), bottom, box);
    const next = wrapBalanced(str, range.R - range.L, m);
    const same = next.length === lines.length && i > 0;
    lines = next;
    if (same) break;
  }
  const h = height(lines.length);
  const top = bottom - h;
  const placed = lines.map((t, i) => {
    const w = font.measure(t) * scale;
    const y = top + i * lh;
    // the whole block centres on one axis (the room at its tightest row)
    return { text: t, x: Math.round(range.L + (range.R - range.L - w) / 2), y, w };
  });
  const tooWide = placed.some((l) => l.w > range.R - range.L);
  // a word had to be split across lines (fine at 1x as a last resort, ugly at 2x)
  const broke = lines.join(' ') !== String(str).split(/\s+/).filter(Boolean).join(' ');
  return { lines: placed, top, h, scale, font, tooWide, broke };
}

// Fit the picture into [top, bottom]: the largest scale up to cap that fits between whatever
// is stuck on the card, nearer the top than the bottom.
// tuck: how far above `top` the picture may go (under a ribbon), as a share of its height,
// but never above `limit`.
function fitPic(pic, top0, bottom, obstacles, box, tuck = 0, limit = top0) {
  if (!pic) return { ok: true, box: null };
  for (let s = pic.max; s >= pic.min; s--) {
    const w = pic.w * s, h = pic.h * s;
    const top = Math.max(limit, top0 - Math.floor(h * tuck));
    if (h > bottom - top) continue;
    const ideal = top + Math.floor((bottom - top - h) * 0.45);
    const tries = [];
    for (let y = ideal; y <= bottom - h; y++) tries.push(y);
    for (let y = ideal - 1; y >= top; y--) tries.push(y);
    for (const y of tries) {
      const r = rowRange(obstacles, y, y + h, box);
      if (r.R - r.L >= w) return { ok: true, box: { x: Math.round(r.L + (r.R - r.L - w) / 2), y, w, h, scale: s } };
    }
  }
  return { ok: false, box: null };
}

// The whole card. spec:
//   pic: { w, h, min, max } native size at 1x and allowed scales, or null
//   line: string or null; ghostLine: string to keep room for when line is null
//   signoff: string or null; legal: string or null; logo, dog: booleans; loot: count; tape: boolean
//   fonts: { main, tiny }, each { measure(str), h, lh } at 1x (tiny is drawn uppercase)
// Tries the preferred look first, then gives the picture more room until everything fits.
function layoutCore(spec) {
  const { fonts } = spec;
  const box = spec.box || FULL_BOX;
  const corners = (box.corners || []).map((c) => ({ ...c }));
  const signFont = fonts[spec.signFont || 'tiny'];
  // The fine print goes along the very bottom, inside the safe box (it was added last).
  const legalAt = (b) => {
    if (!spec.legal) return null;
    const t = textBlock(spec.legal, fonts.tiny, 1, b, corners, { ...box, b });
    return { ...t, h: b - t.top };
  };
  // In the last-resort layouts the fine print may drop to the very bottom (past a horizon in
  // the art, inside the finish's border).
  const looseB = spec.looseBottom !== undefined && spec.looseBottom > box.b ? spec.looseBottom : box.b;
  const stick = (legal, dogUp = null) => {
    const st = placeStickers({ loot: spec.loot || 0, dog: !!spec.dog, tape: !!spec.tape, bottom: legal ? legal.top - 4 : CARD_H - 3, dogUp });
    const obs = [...st.stickers, ...(st.dog ? [st.dog] : []), ...(st.tape ? [st.tape] : [])];
    return { stuck: st, obstacles: obs, textObstacles: [...obs, ...corners], legal, bottom0: legal ? legal.top - M.gapLegal - 1 : box.b };
    // (the dog and bottom stickers sit at least 2px above the fine print: see placeStickers' bottom)
  };
  const legal0 = legalAt(box.b), legalLow = legalAt(looseB); // last resort: below a horizon, inside the border
  const low = stick(legal0), lowLoose = stick(legalLow);
  const high = spec.dog ? stick(legalLow, Math.max(3, (spec.looseTop ?? box.t) - 6)) : null;
  // The room kept for the line is the tallest of every line the player could have picked, so
  // the picture is placed once and doesn't move or resize when the line lands.
  const room = (spec.lineRoom && spec.lineRoom.length ? spec.lineRoom : [spec.line]).filter(Boolean);
  if (spec.line && !room.includes(spec.line)) room.push(spec.line);

  // Preferred first. With the logo tweak the sign-off is double size and the line gives way.
  const configs = spec.logo
    ? [{ line: 'main', sign: 2 }, { line: 'tiny', sign: 2 }, { line: 'main', sign: 'name' }, { line: 'tiny', sign: 'name' }, { line: 'main', sign: 'mid' }, { line: 'tiny', sign: 'mid' }, { line: 'main', sign: 'row' }, { line: 'tiny', sign: 'row' }]
    : [{ line: 'main', sign: 1 }, { line: 'tiny', sign: 1 }];
  // Last resort: the picture may tuck up under the finish (a ribbon across the top is drawn
  // over it, like a wrapped present), keeping only the background's own edge.
  if ((spec.looseTop !== undefined && spec.looseTop < box.t) || looseB > box.b) {
    for (const c of configs.slice()) configs.push({ ...c, loose: true });
  }
  if (high) configs.push(...(spec.logo ? [{ line: 'tiny', sign: 'name', loose: true, dogUp: true }, { line: 'tiny', sign: 'mid', loose: true, dogUp: true }, { line: 'tiny', sign: 'row', loose: true, dogUp: true }] : []), { line: 'tiny', sign: 1, loose: true, dogUp: true });
  // the very last: tighter gaps, and only the chosen line's own height kept for it
  for (const c of [...(spec.logo ? [{ line: 'tiny', sign: 'name' }, { line: 'tiny', sign: 'mid' }, { line: 'tiny', sign: 'row' }] : []), { line: 'tiny', sign: 1 }]) {
    configs.push({ ...c, loose: true, tight: true });
    if (high) configs.push({ ...c, loose: true, tight: true, dogUp: true });
  }
  // Make The Holidays Feel Bigger: the holidays only stay their usual size once every bigger way
  // (loose, dog up and tight ones included) has failed.
  if (spec.logo) {
    configs.push({ line: 'tiny', sign: 1 }, { line: 'tiny', sign: 1, loose: true });
    configs.sort((a, b) => (a.sign === 1) - (b.sign === 1));
  }
  let best = null;
  for (const cfg of configs) {
    const { stuck, obstacles, textObstacles, legal, bottom0 } = cfg.dogUp ? high : cfg.loose ? lowLoose : low;
    // the very last layouts: two clear rows above the fine print instead of three
    let bottom = cfg.tight && legal ? legal.top - 2 : bottom0;
    let sign = null;
    if (spec.signoff && (cfg.sign === 'name' || cfg.sign === 'mid')) {
      // Make The Holidays Feel Bigger (2 Dec): HAPPY HOLIDAYS at double size, "from NAME" under it
      // at 1x. Narrower than the whole sign-off doubled, so it fits where that can't. The big words
      // are the same before and after the name arrives, so nothing jumps when the card is signed.
      const lead = spec.signLead || spec.signoff;
      const split = /^(.*\S)\s+(\S+)$/.exec(lead);   // "Happy holidays" + "from"
      const bigStr = spec.signName && split ? split[1] : lead;
      const smallStr = spec.signName ? (split ? split[2] + ' ' : '') + spec.signName : null;
      const smallFont = spec.signFont === 'main' ? 'main' : 'tiny';
      const small = smallStr ? textBlock(smallStr, fonts[smallFont], 1, bottom, textObstacles, box) : null;
      // 'mid', for the fullest cards: HAPPY HOLIDAYS in the card's larger letters at 1x instead of double size
      const [bf, bs] = cfg.sign === 'mid' ? ['main', 1] : ['tiny', 2];
      const big = textBlock(bf === 'main' ? bigStr.toUpperCase() : bigStr, fonts[bf], bs, small ? small.top - 2 : bottom, textObstacles, box);
      const lines = [...big.lines.map((l) => ({ ...l, scale: bs, font: bf })), ...(small ? small.lines.map((l) => ({ ...l, scale: 1, font: smallFont })) : [])];
      sign = { lines, top: big.top, h: bottom - big.top, scale: bs, font: signFont, tooWide: big.tooWide || !!(small && small.tooWide), broke: big.broke };
    } else if (spec.signoff && signFont !== fonts.tiny && spec.signName && spec.signLead) {
      // A name the capitals can't spell: the lead stays in small capitals, only the name is bigger.
      const sc = cfg.sign === 1 ? 1 : 2;
      const name = textBlock(spec.signName, signFont, 1, bottom, textObstacles, box);
      const lead = textBlock(spec.signLead, fonts.tiny, sc, name.top - 2, textObstacles, box);
      const lines = [...lead.lines.map((l) => ({ ...l, scale: sc, font: 'tiny' })), ...name.lines.map((l) => ({ ...l, scale: 1, font: 'main' }))];
      sign = { lines, top: lead.top, h: bottom - lead.top, scale: 1, font: signFont, tooWide: name.tooWide || lead.tooWide, broke: false };
    } else if (spec.signoff && cfg.sign === 'row') {
      // The last step of Make The Holidays Feel Bigger, for a card with no room left: the sign-off on its
      // usual row, in the card's larger letters (two pixels taller than the small capitals).
      const f = spec.signFont === 'main' ? signFont : fonts.main;
      const b = textBlock(spec.signFont === 'main' ? spec.signoff : String(spec.signoff).toUpperCase(), f, 1, bottom, textObstacles, box);
      sign = { ...b, lines: b.lines.map((l) => ({ ...l, scale: 1, font: 'main' })), font: signFont };
    } else if (spec.signoff) sign = textBlock(spec.signoff, signFont, cfg.sign, bottom, textObstacles, box);
    const gapText = cfg.tight || spec.tightGaps ? 2 : M.gapText, gapPic = cfg.tight || spec.tightGaps ? 2 : M.gapPic;
    // Room for a two-line sign-off is kept from the start, so a name that wraps doesn't push
    // the card around when it arrives (the last-resort layouts don't keep it).
    if (sign && spec.signRoom && !cfg.tight && !cfg.loose) {
      const sc = cfg.sign === 1 ? 1 : 2;
      const f = signFont === fonts.tiny ? fonts.tiny : signFont;
      const reserve = (spec.signRoom - 1) * f.lh * sc + f.h * sc;
      if (sign.h < reserve) { sign.reserveTop = sign.top + sign.h - reserve; }
    }
    if (sign) bottom = (sign.reserveTop !== undefined ? Math.min(sign.top, sign.reserveTop) : sign.top) - gapText;
    let roomBlock = null;
    for (const str of (cfg.tight && spec.line ? [spec.line] : room)) {
      const b = textBlock(str, fonts[cfg.line], 1, bottom, textObstacles, box);
      if (!roomBlock || b.top < roomBlock.top || b.tooWide) roomBlock = b.tooWide ? { ...b, tooWide: true } : b;
    }
    const lineBottom = bottom;
    const line = spec.line ? textBlock(spec.line, fonts[cfg.line], 1, bottom, textObstacles, box) : null;
    if (roomBlock) bottom = roomBlock.top - gapPic;
    const pic = spec.pinPic
      ? { ok: spec.pinPic.y + spec.pinPic.h <= bottom + gapPic - 2 && !obstacles.some((o) => overlaps(o, spec.pinPic)), box: spec.pinPic }
      : fitPic(spec.pic, box.t, bottom, obstacles, box, cfg.tight ? 0.4 : cfg.loose ? 0.3 : 0, cfg.loose ? spec.looseTop : box.t);
    const out = { cfg, sign, line, lineBottom, roomTop: roomBlock ? roomBlock.top : null, legal, pic: pic.box, ghost: false, picTop: box.t, picBottom: bottom, stuck, box, signFont, textObstacles,
      ok: pic.ok && !(sign && sign.tooWide) && !(roomBlock && roomBlock.tooWide) && !(sign && sign.broke && cfg.sign !== 1) };
    if (out.ok) return out;
    best = best || out;
  }
  // Nothing fits (shouldn't happen with the data as it is): smallest picture at the top.
  const last = best;
  if (spec.pic && !last.pic) last.pic = { x: Math.round((box.l + box.r - spec.pic.w) / 2), y: box.t, w: spec.pic.w, h: spec.pic.h, scale: 1 };
  return last;
}


// The whole card, kept steady as it's made: first laid out with the sign-off as it reads with no
// name yet; when the name arrives, the sign-off (the smaller thing) finds room below, and only if
// it can't does the card lay itself out again.
export function layoutCard(spec) {
  const noName = spec.signoffBase !== undefined;
  const baseSpec = noName ? { ...spec, signoff: spec.signoffBase, signLead: spec.signoffBase, signName: null, signFont: 'tiny' } : spec;
  // Keep room for a two-line name only if that doesn't cost the picture its size.
  let base = layoutCore(baseSpec);
  if (spec.signRoom) {
    const open = layoutCore({ ...baseSpec, signRoom: 0 });
    if (open.ok && (!base.ok || (open.pic && base.pic && open.pic.scale > base.pic.scale))) base = open;
  }
  if (!spec.signoff || spec.signoffBase === undefined || spec.signoff === spec.signoffBase || !base.ok || !base.sign) {
    return spec.signoffBase !== undefined && spec.signoff !== spec.signoffBase ? layoutCore(spec) : base;
  }
  const { fonts } = spec;
  const font = fonts[spec.signFont || 'tiny'];
  const scale = base.cfg.sign === 'name' || base.cfg.sign === 2 ? 2 : 1;   // ('mid' re-lays out below)
  const box = base.box;
  const limit = base.legal ? base.legal.top - M.gapLegal - 1 : Math.max(box.b, spec.looseBottom || 0);
  const ceiling = (base.roomTop !== null ? base.lineBottom : (base.pic ? base.pic.y + base.pic.h : box.t)) + 2;
  const fits = (sign) => sign && sign.top >= ceiling && !sign.tooWide && !(scale === 2 && sign.broke)
    && !base.stuck.stickers.concat(base.stuck.dog ? [base.stuck.dog] : []).some((o) => sign.lines.some((l) => l.x < o.x + o.w && l.x + l.w > o.x && l.y < o.y + o.h && l.y + font.h * scale > o.y));
  // 1) same scale, below the base sign-off's top, down into the spare rows
  const roomTop = base.sign.reserveTop !== undefined ? Math.min(base.sign.top, base.sign.reserveTop) : base.sign.top;
  if (base.cfg.sign !== 'name' && base.cfg.sign !== 'mid' && base.cfg.sign !== 'row') {
    for (let b = base.sign.top + base.sign.h; b <= limit; b++) {
      const sign = textBlock(spec.signoff, font, scale, b, base.textObstacles, { ...box, b: Math.max(box.b, b) });
      if (sign.top >= roomTop - 2 && fits(sign)) return { ...base, sign };
    }
  }
  // 2) the picture stays; the line and sign-off are laid out again under it
  const again = layoutCore(spec);
  const samePic = (o) => o.ok && base.pic && o.pic && o.pic.scale === base.pic.scale && o.pic.y === base.pic.y && o.pic.x === base.pic.x;
  if (samePic(again) && again.cfg.line === base.cfg.line) return again;
  if (base.pic) {
    // the picture stays exactly where it was; the words close up under it
    for (const [tightGaps, grow] of [[false, 0], [true, 0], [true, 2]]) {
      // grow: the sign-off may use 2 of the 3 spare pixels above a frame (never the frame itself)
      const pinned = layoutCore({ ...spec, signRoom: 0, pinPic: base.pic, tightGaps, box: { ...spec.box, b: (spec.box || FULL_BOX).b + (spec.legal ? 0 : grow) } });
      if (pinned.ok && pinned.cfg.line === base.cfg.line) return pinned;
    }
    // still no room: the line goes to the small font before the picture would shrink
    const small = layoutCore({ ...spec, signRoom: 0, pinPic: base.pic, tightGaps: true });
    if (small.ok) return small;
  }
  if (samePic(again)) return again;
  return again;
}

// Boxes that must not overlap each other on a finished card (for tests and the gallery).
export function layoutBoxes(lay) {
  const out = [];
  if (lay.pic) out.push({ what: 'pic', ...lay.pic });
  for (const [what, b] of [['line', lay.line], ['sign', lay.sign], ['legal', lay.legal]]) {
    if (!b || (what === 'line' && lay.ghost)) continue;
    for (const l of b.lines) out.push({ what, x: l.x, y: l.y, w: l.w, h: (l.font === 'tiny' ? 5 : l.font === 'main' ? 9 : b.font.h) * (l.scale || b.scale) });
  }
  for (const s of lay.stuck.stickers) out.push({ what: 'sticker', ...s });
  if (lay.stuck.dog) out.push({ what: 'dog', ...lay.stuck.dog });
  return out;
}
export function layoutProblems(lay) {
  const boxes = layoutBoxes(lay);
  const bad = [];
  for (const b of boxes) if (b.x < 0 || b.y < 0 || b.x + b.w > CARD_W || b.y + b.h > CARD_H) bad.push(`${b.what} off the card`);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.what === b.what && a.what !== 'sticker') continue;
    if (overlaps(a, b)) bad.push(`${a.what} overlaps ${b.what}`);
  }
  return bad;
}

// ---- motion ----------------------------------------------------------------------
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const easeOutCubic = (t) => 1 - (1 - clamp01(t)) ** 3;
// Rises with a small settle at the end: overshoots by a pixel or two and comes back.
export function riseY(from, to, t) {
  const k = clamp01(t);
  const e = 1 - (1 - k) ** 3;
  const settle = k > 0.75 ? Math.sin((k - 0.75) / 0.25 * Math.PI) * 2 : 0;
  return Math.round(from + (to - from) * e - Math.sign(from - to) * settle);
}
