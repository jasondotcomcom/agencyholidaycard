// The panel under the room: the Three Cons are the headline, the card and loot sit beside them.
// Empty slot (before the Strategist names the Cons): a dim frame with a dim crystal, no word.
// Named, not yet won: the same dim frame and crystal with the Con's name in grey; it pops in when named.
// Won: gold, the crystal, the Con's name. A newly won Con arrives with a little moment the first time
// the room is shown after the win.
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { CONS } from './state.js';
import { C, text, iconCv, blit, whiteOf, fitText, reducedMotion } from './render.js';
import { drawCardArt } from './cardview.js';

const ARRIVE = 1.4;         // seconds for the arrival moment
const POP = 0.4;            // seconds for a name popping into its slot
const arrived = new Set();  // Cons whose arrival has been shown
const arriving = {};        // con -> start time
let cardCv = null;

// How tall the panel block is, for a given width (the room lays out around it).
export function consBlockHeight(h) { return Math.min(180, Math.max(120, h)); }

// The card, small: drawn once at full size offscreen, then scaled down.
function drawCardSmall(ctx, state, x, y, w, h, now) {
  if (!state.card || !state.card.bg) {
    ctx.strokeStyle = C.mid; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    ctx.strokeRect(x + 0.5, y + 0.5, w, h); ctx.setLineDash([]);
    return;
  }
  if (!cardCv) { cardCv = document.createElement('canvas'); cardCv.width = 160; cardCv.height = 112; }
  const g = cardCv.getContext('2d');
  g.clearRect(0, 0, 160, 112);
  drawCardArt(g, state, 0, 0, 1, now);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(cardCv, x, y, w, h);
  ctx.imageSmoothingEnabled = false;
}

// x, y, w, h: the block. opts.current: the Con of the room you're in. opts.ready: the room is on
// screen (not mid-transition), so a new arrival can play.
// opts.named: the Cons whose names are shown (a Set; null: all). opts.pops: con -> when its name popped in.
let lastSlots = [];
export function drawCard(ctx, x, y, w, h, state, now, { current = null, ready = true, named = null, pops = {} } = {}) {
  const side = 92;                    // card + loot column on the right
  const cw = w - side - 8;            // the Cons column
  const gap = 6, rowH = Math.floor((h - gap * (CONS.length - 1)) / CONS.length);
  const still = reducedMotion();
  const slots = [];
  CONS.forEach((con, i) => {
    const ry = y + i * (rowH + gap);
    const won = !!state.cons[con];
    if (won && !arrived.has(con) && ready) { arrived.add(con); arriving[con] = now; }
    const shownWon = won && arrived.has(con);
    const t = arriving[con] !== undefined ? now - arriving[con] : ARRIVE;
    const isNamed = !named || named.has(con);
    const popT = pops && pops[con] !== undefined ? now - pops[con] : POP;
    drawSlot(ctx, x, ry, cw, rowH, con, shownWon, t, !shownWon && con === current, now, still, isNamed, popT);
    slots.push({ id: con, state: shownWon ? 'earned' : isNamed ? 'named' : 'empty' });
  });
  lastSlots = slots;
  // The card, smaller, with the loot under it.
  const tw = 84, th = 59, tx = x + w - side + (side - tw) / 2;
  drawCardSmall(ctx, state, tx, y, tw, th, now);
  const loot = state.loot.filter((id) => ART.ICONS[id]);
  loot.slice(0, 4).forEach((id, i) => {
    blit(ctx, iconCv(id), tx + (i % 2) * 44 + 4, y + th + 8 + Math.floor(i / 2) * 36, 2);
  });
}

function drawSlot(ctx, x, y, w, h, con, won, t, pulse, now, still, named, popT) {
  const crystal = iconCv('crystal');
  const icx = x + 10, icy = y + Math.round((h - 32) / 2);
  const name = (COPY.cons && COPY.cons[con]) || con.toUpperCase();
  if (!won) {
    ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, h);
    const a = pulse && !still ? 0.45 + 0.35 * Math.sin(now * 3) : 0.45;
    ctx.globalAlpha = a; ctx.strokeStyle = pulse ? C.light : C.slate; ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.globalAlpha = 0.14;
    if (crystal) ctx.drawImage(whiteOf('i:crystal', crystal), icx, icy, 32, 32);
    ctx.globalAlpha = 1;
    if (!named) return;
    // Named, not yet yours: the name in grey. Just named: a flash, and the name pops in a size up.
    const k = still ? 1 : Math.min(1, Math.max(0, popT) / POP);
    if (k < 1) { ctx.globalAlpha = (1 - k) * 0.5; ctx.fillStyle = C.light; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; }
    const f = fitText(ctx, name, w - 64, h - 8, 20, 16, 1.1, 1);
    text(ctx, name, x + 52, y + h / 2, { px: f.px + Math.round((1 - k) * 4), color: C.mid, base: 'middle' });
    return;
  }
  const p = Math.min(1, t / ARRIVE);
  // Lit gold.
  ctx.fillStyle = C.navy; ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 0.22; ctx.fillStyle = C.yellow; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
  ctx.strokeStyle = C.yellow; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  // The crystal drops into the slot.
  const drop = still ? 0 : Math.round((1 - easeOut(Math.min(1, t / 0.45))) * -36);
  if (crystal) blit(ctx, crystal, icx, icy + drop, 2);
  // A flash as it lands.
  if (!still && t > 0.35 && t < 0.8) {
    ctx.globalAlpha = (0.8 - t) / 0.45 * 0.7; ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
  }
  // The name types on.
  const chars = still || p >= 1 ? name.length : Math.max(0, Math.floor((t - 0.45) * 24));
  const f = fitText(ctx, name, w - 64, h - 8, 20, 16, 1.1, 1);
  text(ctx, name.slice(0, chars), x + 52, y + h / 2, { px: f.px, color: C.yellow, base: 'middle' });
}

const easeOut = (k) => 1 - (1 - k) * (1 - k);

// For tests.
export const consShown = () => [...arrived];
export const consSlots = () => lastSlots.map((q) => ({ ...q }));
