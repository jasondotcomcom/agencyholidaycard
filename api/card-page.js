// A card link, /acme-sons?c=CODE (or the old /test/acme-sons?c=CODE): the game page, with that card's own preview tags.
// vercel.json sends a link here only when it carries ?c=; everything else is served as a plain file.
// The page a browser gets is the same page: only the preview title and picture differ.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cardPage, originOf } from '../server/preview.js';

let page = null;
function indexHtml() {
  if (page) return page;
  const here = path.dirname(fileURLToPath(import.meta.url));
  for (const p of [path.join(process.cwd(), 'public', 'index.html'), path.join(here, '..', 'public', 'index.html')]) {
    try { page = fs.readFileSync(p, 'utf8'); return page; } catch { /* try the next place */ }
  }
  throw new Error('index.html not found');
}

export default function handler(req, res) {
  const c = req.query && req.query.c;
  const code = Array.isArray(c) ? c[0] : c;
  let html;
  try { html = cardPage(indexHtml(), typeof code === 'string' ? code : '', originOf(req.headers)); } catch { html = indexHtml(); }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
  res.end(html);
}
