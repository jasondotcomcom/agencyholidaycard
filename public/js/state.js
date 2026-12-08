// The card state: one plain serializable object, and its link form.
// Pure: node can import this (no DOM, no data imports).

export const CONS = ['concept', 'construction', 'consensus'];

export function createState({ agency = null, party = [], bench = [], axes = {} } = {}) {
  const taste = {};
  for (const [axis, sides] of Object.entries(axes)) taste[axis] = Object.fromEntries(sides.map((s) => [s, 0]));
  return {
    agency,
    party: party.slice(0, 4),
    bench: bench.slice(0, 2),
    taste,
    loot: [],
    cons: Object.fromEntries(CONS.map((c) => [c, false])),
    // The card itself. Filled in by Construction, changed by the Committee. See data/card.js.
    card: { bg: null, pic: null, line: null, finish: null, crooked: [], tweaks: [] },
  };
}

const b64urlEncode = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64urlDecode = (s) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

// The long code: the whole state as base64url JSON, exactly. Shared links used it until 1 Dec; they now
// carry the short code further down, and this stays for old links and for anything that needs every number.
export function linkCode(state) {
  return b64urlEncode(JSON.stringify(state));
}
// A code -> state, or null if it isn't one. Reads both kinds: the long code (every link made up to
// 1 Dec, and still what toLink gives) and the short code below.
export function fromCode(code) {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const s = JSON.parse(b64urlDecode(code));
    if (s && typeof s === 'object' && !Array.isArray(s)) return s;
  } catch { /* not a long code */ }
  return fromShortCode(code);
}

// ---- the short code (2 Dec) -----------------------------------------------------------
// A shared link used to carry the whole state as JSON (about 600 characters). A card is really a
// handful of small picks, so they are packed into bits instead: about a dozen characters plus the
// name. Everything still lives in the link; nothing is kept on a server.
//
// THESE LISTS ARE THE FORMAT. A card already sent says "background number 4", so:
//   - never reorder or remove an entry, only add to the END of a list;
//   - a new card piece, job, loot or change must be added here (test/shortcode.test.mjs fails
//     until it is), or cards using it quietly fall back to the long code;
//   - anything that can't be done by adding to the end needs a new version beside this one.
// 1 Dec: 'menorah' took 'cocoa's place in `pic` (same number). Jason's call: nothing was live yet, so no card to keep.
const V1 = {
  jobs: ['copywriter', 'artdirector', 'suit', 'strategist', 'technologist', 'ceo'],
  axes: [['tone', 'funny', 'sincere'], ['era', 'nostalgic', 'modern'], ['volume', 'loud', 'quiet'], ['about', 'us', 'them']],
  bg: ['night', 'candy', 'paper', 'wrap', 'sweater', 'fire', 'frost', 'city', 'tinsel'],
  pic: ['team', 'tree', 'storm', 'snowman', 'menorah', 'deadline', 'globe', 'ginger', 'committee', 'gotasec'],
  finish: ['gold', 'lights', 'ribbon', 'cane', 'dreidels', 'stamp', 'neon', 'snow', 'confetti'],
  steps: ['bg', 'finish', 'pic', 'line'],
  tweaks: ['dog', 'legal', 'logo', 'pop', 'exclaim', 'nudge', 'blue'],
  loot: ['snowflake', 'invite', 'ribbon', 'star', 'cup', 'sufganiyah', 'goldsufganiyah'],   // the golden one (7 Dec) takes the plain one's place: still six at most
  defaultName: 'jasondotcom.com',   // a skipped signature: one flag instead of fifteen letters
};
export const SHORT_TABLES = V1;
const SHORT_VERSION = 1;
// Version 2 (2 Dec, nine finishes): the finish field of version 1 is three bits, which numbers seven. A card
// whose finish is the eighth or later is written as version 2: the same layout with a five-bit finish field.
// Every other card is still written as version 1, so a card keeps the code it always had.
const WIDE_VERSION = 2, WIDE_FINISH = 5;
// Field widths in bits. Wider than today's lists need, so the lists have room to grow.
const W = { ver: 4, count: 3, job: 3, bg: 5, pic: 5, finish: 3, line: 4, steps: 4, tweaks: 8, loot: 4, name: 2 };
const MAX_NAME_BYTES = 160;

const bytesToB64url = (bytes) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64urlToBytes = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const list = (a) => (Array.isArray(a) ? a : []);
const uniq = (a) => a.filter((v, i) => a.indexOf(v) === i);

// State -> its short code, or null when something in it isn't in the lists above (the caller
// then uses the long code, so a card can always be sent).
export function shortCode(state) {
  const s = state && typeof state === 'object' ? state : null;
  if (!s) return null;
  const c = s.card && typeof s.card === 'object' ? s.card : {};
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  const pick = (table, id, n) => {   // 0 = nothing chosen, 1.. = its place in the list
    if (id === null || id === undefined) { put(0, n); return true; }
    const i = table.indexOf(id);
    if (i < 0 || i + 1 >= 1 << n) return false;
    put(i + 1, n); return true;
  };
  const mask = (table, ids, n) => {
    let m = 0;
    for (const id of uniq(list(ids))) { const i = table.indexOf(id); if (i < 0 || i >= n) return false; m |= 1 << i; }
    put(m, n); return true;
  };
  const seq = (table, ids, each) => {   // an ordered list: how many, then each one's place
    const a = uniq(list(ids));
    if (a.length >= 1 << W.count) return false;
    put(a.length, W.count);
    for (const id of a) { const i = table.indexOf(id); if (i < 0 || i >= 1 << each) return false; put(i, each); }
    return true;
  };

  const wide = V1.finish.indexOf(c.finish) + 1 >= 1 << W.finish;
  put(wide ? WIDE_VERSION : SHORT_VERSION, W.ver);
  if (list(s.party).length > 4 || !seq(V1.jobs, s.party, W.job)) return null;
  for (const [axis, a, b] of V1.axes) { const t = s.taste && s.taste[axis]; put(t && (Number(t[b]) || 0) > (Number(t[a]) || 0) ? 1 : 0, 1); }
  for (const con of CONS) put(s.cons && s.cons[con] ? 1 : 0, 1);
  if (!pick(V1.bg, c.bg, W.bg) || !pick(V1.pic, c.pic, W.pic) || !pick(V1.finish, c.finish, wide ? WIDE_FINISH : W.finish)) return null;
  if (c.line === null || c.line === undefined) put(0, W.line);
  else if (Number.isInteger(c.line) && c.line >= 0 && c.line + 1 < 1 << W.line) put(c.line + 1, W.line);
  else return null;
  if (!mask(V1.steps, c.crooked, W.steps) || !mask(V1.tweaks, c.tweaks, W.tweaks)) return null;
  if (!seq(V1.loot, s.loot, W.loot)) return null;
  // The name: 0 not signed, 1 the default, 2 its letters follow (as UTF-8, after the bits).
  let name = null;
  if (s.agency === null || s.agency === undefined) put(0, W.name);
  else if (typeof s.agency !== 'string') return null;
  else if (s.agency === V1.defaultName) put(1, W.name);
  else { name = new TextEncoder().encode(s.agency); if (name.length > MAX_NAME_BYTES) return null; put(2, W.name); }

  while (bits.length % 8) bits.push(0);
  const head = new Uint8Array(bits.length / 8);
  bits.forEach((b, i) => { head[i >> 3] |= b << (7 - (i & 7)); });
  const out = new Uint8Array(head.length + (name ? name.length : 0));
  out.set(head); if (name) out.set(name, head.length);
  return bytesToB64url(out);
}

// A short code -> state (the same shape createState gives), or null if it isn't one.
export function fromShortCode(code) {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  let bytes;
  try { bytes = b64urlToBytes(code); } catch { return null; }
  let at = 0, bad = false;
  const get = (n) => {
    let v = 0;
    for (let i = 0; i < n; i++, at++) { if (at >= bytes.length * 8) { bad = true; return 0; } v = (v << 1) | ((bytes[at >> 3] >> (7 - (at & 7))) & 1); }
    return v;
  };
  const pick = (table, n) => { const v = get(n); if (v === 0) return null; if (v > table.length) { bad = true; return null; } return table[v - 1]; };
  const mask = (table, n) => { const m = get(n); if (m >> table.length) bad = true; return table.filter((_, i) => m & (1 << i)); };
  const seq = (table, each) => { const k = get(W.count), a = []; for (let i = 0; i < k; i++) { const v = get(each); if (v >= table.length) bad = true; a.push(table[v]); } return a; };

  const ver = get(W.ver);
  if (ver !== SHORT_VERSION && ver !== WIDE_VERSION) return null;
  const wide = ver === WIDE_VERSION;
  const party = seq(V1.jobs, W.job);
  const taste = {};
  for (const [axis, a, b] of V1.axes) { const second = get(1); taste[axis] = { [a]: second ? 0 : 1, [b]: second ? 1 : 0 }; }
  const cons = {};
  for (const con of CONS) cons[con] = !!get(1);
  const bg = pick(V1.bg, W.bg), pic = pick(V1.pic, W.pic), finish = pick(V1.finish, wide ? WIDE_FINISH : W.finish);
  if (wide && V1.finish.indexOf(finish) + 1 < 1 << W.finish) bad = true;   // one card, one code: version 2 only where version 1 can't say it
  const ln = get(W.line);
  const crooked = mask(V1.steps, W.steps), tweaks = mask(V1.tweaks, W.tweaks);
  const loot = seq(V1.loot, W.loot);
  const how = get(W.name);
  if (bad || how > 2 || party.length > 4 || uniq(party).length !== party.length || uniq(loot).length !== loot.length) return null;
  const rest = bytes.slice(Math.ceil(at / 8));
  let agency = null;
  if (how === 1) agency = V1.defaultName;
  if (how === 2) { try { agency = new TextDecoder('utf-8', { fatal: true }).decode(rest); } catch { return null; } }
  if (how !== 2 && rest.length) return null;
  return {
    agency,
    party,
    bench: V1.jobs.filter((j) => !party.includes(j)).slice(0, 2),
    taste,
    loot,
    cons,
    card: { bg, pic, line: ln === 0 ? null : ln - 1, finish, crooked, tweaks },
  };
}

// The code a shared link carries: the short one whenever the card fits it, the long one otherwise.
export function cardCode(state) {
  return shortCode(state) || linkCode(state);
}

// State -> "?c=<code>": how a card is shared since 1 Dec (the short code since 2 Dec). It sits in the query so the server can
// read it and give the link its own preview (title and picture) in Slack, iMessage and email.
export function toQuery(state) {
  return '?c=' + cardCode(state);
}

// State -> "#c=<code>": the first link shape. Nothing makes these any more, but every one already
// sent still opens (fromLink reads both).
export function toLink(state) {
  return '#c=' + linkCode(state);
}

// "?c=...", "#c=..." (or a full URL containing either) -> state, or null if it isn't one.
export function fromLink(link) {
  const m = /[#&?]c=([A-Za-z0-9_-]+)/.exec(String(link || ''));
  return m ? fromCode(m[1]) : null;
}
