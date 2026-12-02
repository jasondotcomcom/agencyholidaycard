// Link previews for a card: its title and its picture, worked out from the card's code alone.
// No accounts, no database: everything still comes from the link.
//
// The card is drawn by the game's own code. public/js/cardview.js runs here unchanged, on the
// small canvas in softcanvas.js, with the same layout rules (logic-card.js) and the same art
// (data/art.js), so the picture in the preview is the card the link opens.
//
// Used by api/card-page.js and api/card-image.js (Vercel functions) and by tools/dev-server.mjs.
import { cardCanvas } from '../public/js/cardview.js';
import { CARD_W, CARD_H, envelopeText } from '../public/js/logic-card.js';
import { createState, fromCode } from '../public/js/state.js';
import { AXES } from '../public/data/ideas.js';
import * as ART from '../public/data/art.js';
import { installCanvas } from './softcanvas.js';
import { encodePng } from './png.js';

installCanvas();

export const PREVIEW_W = 1200, PREVIEW_H = 630;   // what Slack, iMessage and the rest expect
export const CARD_SCALE = 5;                      // the 160x112 card at 800x560, crisp, centred
export const MAX_CODE = 6000;                     // a real card's code is a few hundred characters
export const IMAGE_PATH = '/api/card-image';
export const GENERAL_IMAGE = '/preview.png?v=3';      // the one designed preview (tools/preview-image.mjs)

// A card's code -> the state the game would show for it, or null when it isn't a card.
// The same merge main.js does when a link is opened.
export function stateFromCode(code) {
  if (typeof code !== 'string' || !code || code.length > MAX_CODE) return null;
  const linked = fromCode(code);
  if (!linked) return null;
  try {
    const state = Object.assign(createState({ axes: AXES }), linked);
    envelopeText(state.agency);   // throws on nonsense before anything is drawn
    return state;
  } catch {
    return null;
  }
}

// The preview's title: the envelope line, name in capitals. A skipped signature carries the
// default name in the link; a link with no name at all falls back to it too.
export const previewTitle = (state) => envelopeText(state && state.agency);

const hex = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));

// The card itself, CARD_W x CARD_H, as RGBA pixels: exactly what the page's canvas holds.
export function cardPixels(state) {
  const cv = cardCanvas(state);
  return { width: cv.width, height: cv.height, data: cv.pixels() };
}

// The preview picture: the card at 5x, centred on the game's dark background. A PNG Buffer.
export function cardPng(state) {
  const { data } = cardPixels(state);
  const bg = hex((ART.PALETTE && ART.PALETTE.k) || '#14121f');
  const out = Buffer.alloc(PREVIEW_W * PREVIEW_H * 3);
  for (let i = 0; i < PREVIEW_W * PREVIEW_H; i++) { out[i * 3] = bg[0]; out[i * 3 + 1] = bg[1]; out[i * 3 + 2] = bg[2]; }
  const ox = Math.round((PREVIEW_W - CARD_W * CARD_SCALE) / 2), oy = Math.round((PREVIEW_H - CARD_H * CARD_SCALE) / 2);
  for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) {
    const s = (y * CARD_W + x) * 4, a = data[s + 3] / 255;
    const r = Math.round(data[s] * a + bg[0] * (1 - a)), g = Math.round(data[s + 1] * a + bg[1] * (1 - a)), b = Math.round(data[s + 2] * a + bg[2] * (1 - a));
    for (let j = 0; j < CARD_SCALE; j++) {
      let o = ((oy + y * CARD_SCALE + j) * PREVIEW_W + ox + x * CARD_SCALE) * 3;
      for (let i = 0; i < CARD_SCALE; i++) { out[o++] = r; out[o++] = g; out[o++] = b; }
    }
  }
  return encodePng(out, PREVIEW_W, PREVIEW_H, 3);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The game page with this card's preview tags in place of the general ones. Only the title and
// the picture change; the description and everything a browser runs stay as they are.
// origin: 'https://host', so the picture's address is absolute.
export function cardPage(indexHtml, code, origin) {
  const state = stateFromCode(code);
  if (!state) return indexHtml;
  const title = esc(previewTitle(state));
  const image = esc(String(origin || '').replace(/\/+$/, '') + IMAGE_PATH + '?c=' + code);
  const set = (html, attr, name, value) => html.replace(new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*(")`), (_, a, b) => a + value + b);
  let html = indexHtml;
  html = set(html, 'property', 'og:title', title);
  html = set(html, 'name', 'twitter:title', title);
  html = set(html, 'property', 'og:image', image);
  html = set(html, 'name', 'twitter:image', image);
  return html;
}

// 'https://host' for a request, from the headers the host sets.
export function originOf(headers = {}) {
  const host = String(headers['x-forwarded-host'] || headers.host || '').split(',')[0].trim();
  const proto = String(headers['x-forwarded-proto'] || (/^(localhost|127\.)/.test(host) ? 'http' : 'https')).split(',')[0].trim();
  return host ? `${proto}://${host}` : '';
}
