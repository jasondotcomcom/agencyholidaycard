// The picture for a card link's preview: /api/card-image?c=CODE -> a 1200x630 PNG of that card,
// drawn by the game's own card code (see server/preview.js). Anything that isn't a card gets the
// general preview picture instead.
import { stateFromCode, cardPng, GENERAL_IMAGE } from '../server/preview.js';

export default function handler(req, res) {
  const c = req.query && req.query.c;
  const code = Array.isArray(c) ? c[0] : c;
  let png = null;
  try { const state = stateFromCode(typeof code === 'string' ? code : ''); if (state) png = cardPng(state); } catch { png = null; }
  if (!png) { res.statusCode = 302; res.setHeader('Location', GENERAL_IMAGE); res.end(); return; }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Length', String(png.length));
  // The same code always draws the same card; a day is short enough for an art change to show.
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  res.end(png);
}
