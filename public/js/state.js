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

// The card's code: the whole state as base64url JSON. Everything a card is travels in it.
export function linkCode(state) {
  return b64urlEncode(JSON.stringify(state));
}
// A code -> state, or null if it isn't one.
export function fromCode(code) {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const s = JSON.parse(b64urlDecode(code));
    return s && typeof s === 'object' && !Array.isArray(s) ? s : null;
  } catch {
    return null;
  }
}

// State -> "?c=<code>": how a card is shared since 1 Dec. It sits in the query so the server can
// read it and give the link its own preview (title and picture) in Slack, iMessage and email.
export function toQuery(state) {
  return '?c=' + linkCode(state);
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
