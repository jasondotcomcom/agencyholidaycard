// The site as the host serves it, for the playthroughs: public/ as files, the rewrites from
// vercel.json (/test and /test/<slug> are the game page; a link carrying ?c= goes to the card
// page function), and the two functions in api/.
//
//   node tools/dev-server.mjs [port]      (default 8767)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cardPage from '../api/card-page.js';
import cardImage from '../api/card-image.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.argv[2]) || 8767;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function file(res, p) {
  fs.readFile(p, (err, data) => {
    if (err) { res.statusCode = 404; res.end('not found'); return; }
    res.statusCode = 200;
    res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(data);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);
  req.query = Object.fromEntries(url.searchParams);
  if (p === '/api/card-image') return cardImage(req, res);
  if (p === '/api/card-page') return cardPage(req, res);
  const slug = /^\/test\/[^/]+\/?$/.test(p) || (/^\/[A-Za-z0-9-]+\/?$/.test(p) && !fs.existsSync(path.join(PUBLIC, p)));
  if (slug && url.searchParams.has('c')) return cardPage(req, res);
  if (p === '/' || p === '/test' || p === '/test/' || slug) return file(res, path.join(PUBLIC, 'index.html'));
  const target = path.normalize(path.join(PUBLIC, p));
  if (!target.startsWith(PUBLIC)) { res.statusCode = 403; res.end('no'); return; }
  return file(res, target);
}).listen(PORT, '127.0.0.1', () => console.log(`serving on http://localhost:${PORT}/`));
