// Link previews: a card link's title and picture, worked out on the server from the link alone.
// Run: node test/preview.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { stateFromCode, previewTitle, cardPng, cardPixels, cardPage, originOf, PREVIEW_W, PREVIEW_H, CARD_SCALE, MAX_CODE, IMAGE_PATH } from '../server/preview.js';
import { SoftCanvas } from '../server/softcanvas.js';
import { encodePng } from '../server/png.js';
import cardPageFn from '../api/card-page.js';
import cardImageFn from '../api/card-image.js';
import { createState, linkCode, cardCode, toLink, toQuery, fromLink } from '../public/js/state.js';
import { shareUrl, CARD_W, CARD_H } from '../public/js/logic-card.js';
import { AXES } from '../public/data/ideas.js';
import { COPY } from '../public/data/copy.js';
import { CARD } from '../public/data/card.js';
import * as ART from '../public/data/art.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
const DESC = 'The holiday card RPG nobody asked for. Pick your team, survive the Committee, and send the card you played.';   // Jason's line, exactly
const DEF = COPY.card.fromDefault;

const card = (agency, over = {}) => {
  const s = createState({ agency, party: ['copywriter', 'artdirector', 'suit', 'ceo'], axes: AXES });
  s.taste.tone.funny = 2; s.taste.about.them = 1; s.taste.era.nostalgic = 2; s.taste.volume.quiet = 1;
  s.card = { bg: 'night', pic: 'team', line: 0, finish: 'lights', crooked: [], tweaks: ['dog'], ...over };
  s.loot = ['snowflake', 'invite'];
  return s;
};
const meta = (html, attr, name) => { const m = new RegExp(`<meta\\s+${attr}="${name}"\\s+content="([^"]*)"`).exec(html); return m ? m[1] : null; };
const unesc = (s) => String(s).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// A PNG written by png.js -> { width, height, channels, data } (filter 0 only, which is all it writes).
function readPng(buf) {
  ok(buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'png: signature');
  let at = 8, width = 0, height = 0, channels = 3; const idat = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), type = buf.toString('ascii', at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); channels = body[9] === 6 ? 4 : 3; }
    if (type === 'IDAT') idat.push(body);
    at += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = width * channels, data = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) raw.copy(data, y * row, y * (row + 1) + 1, (y + 1) * (row + 1));
  return { width, height, channels, data };
}

// ---- the link's new shape, and the old one --------------------------------------------
{
  const s = card('Acme & Sons');
  const url = shareUrl('https://x.com', '/test', s);
  // The code in a shared link is the short one since 2 Dec (test/shortcode.test.mjs); the long one still opens.
  ok(url === 'https://x.com/test/acme-sons?c=' + cardCode(s) && cardCode(s).length < 40, 'share link: /test/acme-sons?c=CODE, the name still at the front');
  ok(!url.includes('#') && cardPng(stateFromCode(new URL(url).searchParams.get('c'))).equals(cardPng(stateFromCode(linkCode(s)))) && fromLink(url).agency === s.agency, 'share link: nothing after a #, and it reads back to the same card');
  const u = new URL(url);
  ok(u.pathname === '/test/acme-sons' && u.searchParams.get('c') === cardCode(s), 'share link: the server sees the path and the code');
  ok(JSON.stringify(fromLink('https://x.com/test/acme-sons?c=' + linkCode(s))) === JSON.stringify(s), 'a long ?c= link from 1 Dec reads back to the same card');
  ok(JSON.stringify(fromLink('https://x.com/test/acme-sons' + toLink(s))) === JSON.stringify(s), 'an old #c= link reads back to the same card');
  ok(toLink(s).slice(3) === linkCode(s) && toQuery(s).slice(3) === cardCode(s), 'old links carry the long code, new ones the short');
  ok(new URL('https://x.com/test/acme-sons' + toLink(s)).search === '', 'an old #c= link shows the server no code (so it gets the general preview)');
}

// ---- a signed card ---------------------------------------------------------------------
{
  const s = card('Acme'), code = linkCode(s);
  const st = stateFromCode(code);
  ok(st && st.agency === 'Acme' && st.card.bg === 'night', 'signed: the code reads back to the card');
  ok(previewTitle(st) === 'Happy holidays from ACME', `signed: title is the envelope line, name in capitals (${previewTitle(st)})`);
  const html = cardPage(INDEX, code, 'https://agencyholidaycard.vercel.app');
  ok(meta(html, 'property', 'og:title') === 'Happy holidays from ACME' && meta(html, 'name', 'twitter:title') === 'Happy holidays from ACME', 'signed: og:title and twitter:title');
  const img = 'https://agencyholidaycard.vercel.app' + IMAGE_PATH + '?c=' + code;
  ok(meta(html, 'property', 'og:image') === img && meta(html, 'name', 'twitter:image') === img, 'signed: og:image and twitter:image are this card, absolute');
  ok(meta(html, 'property', 'og:description') === DESC && meta(html, 'name', 'twitter:description') === DESC, 'signed: the description is untouched');
  ok(meta(html, 'name', 'twitter:card') === 'summary_large_image' && meta(html, 'property', 'og:type') === 'website', 'signed: large image card');
  ok(html.replace(/<meta[^>]*>/g, '') === INDEX.replace(/<meta[^>]*>/g, ''), 'signed: nothing but the tags differs from the game page');

  // the picture: 1200x630, the card at 5x in the middle, every pixel the card's own
  const png = readPng(cardPng(st));
  ok(png.width === PREVIEW_W && png.height === PREVIEW_H && PREVIEW_W === 1200 && PREVIEW_H === 630, `signed: picture is 1200x630 (${png.width}x${png.height})`);
  const px = cardPixels(st), ox = (PREVIEW_W - CARD_W * CARD_SCALE) / 2, oy = (PREVIEW_H - CARD_H * CARD_SCALE) / 2;
  ok(px.width === CARD_W && px.height === CARD_H && Number.isInteger(ox) && Number.isInteger(oy), 'signed: the card is 160x112, centred on whole pixels');
  let bad = 0, solid = 0;
  for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) {
    const c = (y * CARD_W + x) * 4; if (px.data[c + 3] === 255) solid++;
    for (const [i, j] of [[0, 0], [CARD_SCALE - 1, CARD_SCALE - 1]]) {
      const o = ((oy + y * CARD_SCALE + j) * PREVIEW_W + ox + x * CARD_SCALE + i) * 3;
      if (png.data[o] !== px.data[c] || png.data[o + 1] !== px.data[c + 1] || png.data[o + 2] !== px.data[c + 2]) bad++;
    }
  }
  ok(solid === CARD_W * CARD_H, 'signed: the drawn card is solid, edge to edge');
  ok(bad === 0, `signed: every card pixel is in the picture at 5x (${bad} off)`);
  const ink = [1, 3, 5].map((i) => parseInt(ART.PALETTE.k.slice(i, i + 2), 16));
  ok([0, 1, 2].every((k) => png.data[k] === ink[k]) && [0, 1, 2].every((k) => png.data[png.data.length - 3 + k] === ink[k]), "signed: around the card, the game's dark background");
  // it really is this card: another card draws a different picture; the same card, the same one
  ok(cardPng(stateFromCode(linkCode(card('Acme')))).equals(cardPng(st)), 'signed: the same code always draws the same picture');
  ok(!cardPng(stateFromCode(linkCode(card('Acme', { bg: 'candy' })))).equals(cardPng(st)), 'signed: another background, another picture');
  ok(!cardPng(stateFromCode(linkCode(card('Zenith')))).equals(cardPng(st)), 'signed: another name, another picture');
}

// ---- every background and picture draws ------------------------------------------------
{
  let n = 0;
  for (const bg of CARD.bg) for (const pic of CARD.pic) {
    const st = stateFromCode(linkCode(card('Acme', { bg: bg.id, pic: pic.id, finish: CARD.finish[n % CARD.finish.length].id, crooked: n % 2 ? ['pic', 'finish'] : [], tweaks: n % 3 ? ['dog', 'pop', 'legal'] : [] })));
    let good = false;
    try { const p = cardPixels(st); good = p.data.length === CARD_W * CARD_H * 4 && p.data[3] === 255; } catch (e) { good = false; }
    if (!good) ok(false, `draws: ${bg.id}/${pic.id}`);
    n++;
  }
  ok(n === CARD.bg.length * CARD.pic.length, `draws: all ${n} background and picture pairs`);
  const blank = stateFromCode(linkCode(createState({ axes: AXES })));
  ok(blank && cardPng(blank).length > 100 && previewTitle(blank) === 'Happy holidays from ' + DEF.toUpperCase(), 'draws: an empty card, titled with the default name');
}

// ---- a skipped signature ---------------------------------------------------------------
{
  const s = card(DEF), code = linkCode(s);
  ok(shareUrl('https://x.com', '/test', s) === 'https://x.com/test/jasondotcom?c=' + cardCode(s), 'skipped: the link is /test/jasondotcom?c=CODE');
  const html = cardPage(INDEX, code, 'https://x.com');
  ok(meta(html, 'property', 'og:title') === 'Happy holidays from JASONDOTCOM.COM', `skipped: title reads JASONDOTCOM.COM (${meta(html, 'property', 'og:title')})`);
  ok(meta(html, 'property', 'og:image') === 'https://x.com' + IMAGE_PATH + '?c=' + code, 'skipped: the picture is this card');
  const noName = card(null);
  ok(meta(cardPage(INDEX, linkCode(noName), 'https://x.com'), 'property', 'og:title') === 'Happy holidays from JASONDOTCOM.COM', 'no name at all: the title still never ends on "from"');
}

// ---- an old #c= link, and anything that isn't a card ---------------------------------
{
  ok(cardPage(INDEX, '', 'https://x.com') === INDEX, 'old #c= link (no code reaches the server): the page as it is, general preview');
  ok(meta(INDEX, 'property', 'og:title') === 'Happy Holidays From' && meta(INDEX, 'property', 'og:image').endsWith('/preview.png?v=3') && meta(INDEX, 'property', 'og:description') === DESC, 'general preview: title, picture and description as approved');
  for (const junk of ['zzz', '!!!', 'e30', linkCode(['a']), 'A'.repeat(MAX_CODE + 1), linkCode('hello')]) {
    ok(junk === 'e30' ? cardPage(INDEX, junk, 'https://x.com') !== undefined : cardPage(INDEX, junk, 'https://x.com') === INDEX, `not a card (${junk.slice(0, 12)}): never breaks the page`);
  }
  ok(stateFromCode(undefined) === null && stateFromCode(12) === null && stateFromCode('') === null, 'not a card: no code, no state');
  // a name can't break out of the tag
  const s = card('A "B" <c> & d');
  const t = meta(cardPage(INDEX, linkCode(s), 'https://x.com'), 'property', 'og:title');
  ok(t && !/[<>]/.test(t) && unesc(t) === 'Happy holidays from A "B" <C> & D', `a name with quotes and brackets is escaped (${t})`);
}

// ---- the two functions, called the way the host calls them --------------------------
{
  const call = (fn, query, headers = { host: 'agencyholidaycard.vercel.app', 'x-forwarded-proto': 'https' }) => {
    const res = { statusCode: 0, headers: {}, body: null, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b === undefined ? '' : b; } };
    fn({ query, headers }, res);
    return res;
  };
  const code = linkCode(card('Acme'));
  const page = call(cardPageFn, { c: code, from: 'acme' });
  ok(page.statusCode === 200 && /text\/html/.test(page.headers['content-type']) && meta(page.body, 'property', 'og:title') === 'Happy holidays from ACME', 'card page: 200, html, this card\'s title');
  ok(meta(page.body, 'property', 'og:image') === 'https://agencyholidaycard.vercel.app/api/card-image?c=' + code, 'card page: the picture address is absolute, on the host that was asked');
  ok(call(cardPageFn, { from: 'acme' }).body === INDEX && call(cardPageFn, { c: 'zzz' }).body === INDEX && call(cardPageFn, { c: [code, 'x'] }).statusCode === 200, 'card page: no code or a bad one is still the game page');
  const img = call(cardImageFn, { c: code });
  ok(img.statusCode === 200 && img.headers['content-type'] === 'image/png' && Buffer.isBuffer(img.body) && readPng(img.body).width === 1200, 'card image: 200, a 1200-wide PNG');
  ok(Number(img.headers['content-length']) === img.body.length && /max-age/.test(img.headers['cache-control']), 'card image: length and caching set');
  const none = call(cardImageFn, { c: 'zzz' });
  ok(none.statusCode === 302 && none.headers.location === '/preview.png?v=3', 'card image: not a card -> the general picture');
  ok(originOf({ host: 'localhost:8767' }) === 'http://localhost:8767' && originOf({ 'x-forwarded-host': 'a.com', 'x-forwarded-proto': 'https', host: 'internal' }) === 'https://a.com', 'origin: from the host headers');
}

// ---- the small canvas and the PNG writer ---------------------------------------------
{
  const cv = new SoftCanvas(); cv.width = 4; cv.height = 2;
  const g = cv.getContext('2d');
  g.fillStyle = '#ff0000'; g.fillRect(0, 0, 4, 2);
  g.fillStyle = 'rgba(0,0,255,0.5)'; g.fillRect(1, 0, 1, 1);
  const d = g.getImageData(0, 0, 4, 2).data;
  ok(d[0] === 255 && d[3] === 255 && Math.abs(d[4] - 127.5) < 1 && Math.abs(d[6] - 127.5) < 1 && d[7] === 255, 'canvas: fills, and blends a half-clear colour over a solid one');
  const src = new SoftCanvas(); src.width = 2; src.height = 1;
  const sg = src.getContext('2d'); sg.fillStyle = '#00ff00'; sg.fillRect(0, 0, 1, 1);
  g.drawImage(src, 0, 1, 4, 1);
  const e = g.getImageData(0, 1, 4, 1).data;
  ok(e[1] === 255 && e[5] === 255 && e[8] === 255 && e[9] === 0, 'canvas: drawImage scales with square pixels and leaves clear pixels alone');
  const p = readPng(encodePng(Buffer.from([1, 2, 3, 4, 5, 6]), 2, 1, 3));
  ok(p.width === 2 && p.height === 1 && [...p.data].join() === '1,2,3,4,5,6', 'png: writes what it was given');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
