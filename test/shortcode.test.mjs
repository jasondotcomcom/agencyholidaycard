// The short card code: the dozen characters a shared link carries instead of the whole state.
// What matters: every card comes back as the same card, the lists that ARE the format still
// cover everything in the game, and codes already sent keep meaning what they meant.
import { createState, shortCode, fromShortCode, fromCode, cardCode, linkCode, toQuery, toLink, fromLink, SHORT_TABLES as T, CONS } from '../public/js/state.js';
import { CARD } from '../public/data/card.js';
import { COPY } from '../public/data/copy.js';
import { AXES } from '../public/data/ideas.js';
import { ENEMIES } from '../public/data/battles.js';
import * as ART from '../public/data/art.js';
import { readCard, shareUrl, slugFor, MAX_AGENCY } from '../public/js/logic-card.js';
import { stateFromCode, cardPng, cardPage } from '../server/preview.js';
import fs from 'node:fs';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ids = (l) => l.map((o) => o.id);
// The same card: everything drawn, said or played from it. (Exact taste numbers and the order of
// the bench are not part of a card and do not travel.)
const same = (a, b) => eq(readCard(a, ART.ICONS), readCard(b, ART.ICONS)) && eq(a.cons, b.cons) && a.agency === b.agency && eq(a.party, b.party) && eq(a.loot, b.loot);

// ---- the lists still cover the game, in the same order ----
const starts = (table, now) => now.every((id, i) => table[i] === id);
ok(starts(T.bg, ids(CARD.bg)) && starts(T.pic, ids(CARD.pic)) && starts(T.finish, ids(CARD.finish)), 'every background, picture and finish is in the format, in its place (add new ones to the END of SHORT_TABLES)');
ok(starts(T.jobs, ART.JOBS), 'every job is in the format');
ok(Object.keys(CARD.tweaks).every((t) => T.tweaks.includes(t)) && T.tweaks.length <= 8, "every one of the Committee's changes is in the format");
ok(ENEMIES.committee.forms.flatMap((f) => f.moves.map((m) => m.tweak).filter(Boolean)).every((t) => T.tweaks.includes(t)), 'every change a fight can make is in the format');
ok(Object.keys(COPY.loot).every((l) => T.loot.includes(l)), 'every loot is in the format');
ok(CARD.steps.every((s) => T.steps.includes(s)) && T.steps.length === 4, 'every card step is in the format');
ok(eq(Object.fromEntries(T.axes.map(([k, a, b]) => [k, [a, b]])), AXES), 'the four taste axes, sides in the same order');
ok(T.defaultName === COPY.card.fromDefault, 'the default name');
ok(Math.max(...Object.values(CARD.lines).map((l) => l.length)) <= 15, 'no taste has more lines than the format can number');
ok(eq(CONS, ['concept', 'construction', 'consensus']), 'the Three Cons');

// ---- codes already sent keep their meaning: these must never change ----
{
  const golden = {
    GOAjwkR8IIUQ: { agency: 'jasondotcom.com', party: ['strategist', 'technologist', 'copywriter', 'artdirector'], tone: 'funny', about: 'them', bg: 'night', pic: 'snowman', line: 2, finish: 'lights', crooked: ['finish', 'pic', 'line'], tweaks: ['exclaim'], loot: ['invite', 'cup'] },
    GOAjwkR8IIUgQWNtZSAmIFNvbnM: { agency: 'Acme & Sons', party: ['strategist', 'technologist', 'copywriter', 'artdirector'], tone: 'funny', about: 'them', bg: 'night', pic: 'snowman', line: 2, finish: 'lights', crooked: ['finish', 'pic', 'line'], tweaks: ['exclaim'], loot: ['invite', 'cup'] },
  };
  for (const [code, w] of Object.entries(golden)) {
    const s = fromCode(code), r = s && readCard(s, ART.ICONS);
    ok(s && s.agency === w.agency && eq(s.party, w.party) && r.lineKey === w.tone + '/' + w.about && r.bg === w.bg && r.pic === w.pic && r.line === w.line && r.finish === w.finish
      && eq([...r.crooked].sort(), [...w.crooked].sort()) && eq(r.tweaks, w.tweaks) && eq(r.loot, w.loot) && s.cons.consensus, 'a code from 2 Dec still opens as the same card: ' + code);
    ok(shortCode(s) === code, 'and the same card still makes the same code: ' + code);
  }
}

// ---- nine finishes (2 Dec): the first seven still fit the first format; the eighth and ninth use the wider one ----
{
  const mk = (finish) => { const s = createState({ agency: 'jasondotcom.com', party: ['strategist', 'technologist', 'copywriter', 'artdirector'], axes: AXES }); s.cons = { concept: true, construction: true, consensus: true }; s.card = { bg: 'night', pic: 'snowman', line: 2, finish, crooked: [], tweaks: ['blue'] }; s.loot = ['invite', 'cup']; return s; };
  const ver = (code) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(code[0]) >> 2;
  ok(eq(T.finish.slice(0, 3), ['gold', 'lights', 'ribbon']) && T.finish.length === 9, 'the first three finishes keep their numbers; nine in all');
  for (const [i, id] of T.finish.entries()) {
    const code = shortCode(mk(id)), back = fromCode(code);
    ok(code && ver(code) === (i < 7 ? 1 : 2), `finish ${id}: written in format ${i < 7 ? 1 : 2}`);
    ok(back && back.card.finish === id && shortCode(back) === code && code.length <= 14, `finish ${id}: comes back as itself, in ${code && code.length} characters`);
  }
  // pinned on the day they shipped: these must never change
  const pinned = { snow: shortCode(mk('snow')), confetti: shortCode(mk('confetti')) };
  ok(pinned.snow === 'KOAhwkQYICFE' && pinned.confetti === 'KOAhwkSYICFE', 'the wider format still writes the same codes: ' + JSON.stringify(pinned));
  ok(fromCode('KOAhwkQYICFE').card.finish === 'snow' && fromCode('KOAhwkSYICFE').card.finish === 'confetti', 'and reads them');
  // one card, one code: the wider format never says what the first one can
  ok(ver(shortCode(mk('gold'))) === 1, 'a gold border is never written in the wider format');
  {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', code = pinned.snow;
    let read = 0, low = 0;
    for (const a of abc) for (const b of abc) { const st = fromShortCode(code.slice(0, 5) + a + b + code.slice(7)); if (!st) continue; read++; if (T.finish.indexOf(st.card.finish) < 7) low++; }
    ok(read > 0 && low === 0, 'and no code in the wider format reads as one of the first seven (' + read + ' tried that read)');
  }
}

// ---- every card comes back as itself ----
const full = (over = {}, card = {}) => {
  const s = createState({ agency: 'Acme & Sons', party: ['copywriter', 'artdirector', 'suit', 'strategist'], bench: ['technologist', 'ceo'], axes: AXES });
  s.cons = { concept: true, construction: true, consensus: true };
  s.card = { bg: 'night', pic: 'team', line: 0, finish: 'gold', crooked: [], tweaks: [], ...card };
  return Object.assign(s, over);
};
let longest = 0, n = 0;
const trip = (s, what) => {
  const code = shortCode(s);
  if (!code) { ok(false, 'no short code for ' + what); return; }
  const back = fromCode(code);
  if (!(back && same(back, s) && eq(Object.keys(back), Object.keys(createState({ axes: AXES }))) && shortCode(back) === code && fromShortCode(code) && eq(fromLink(toQuery(s)), back))) ok(false, 'round trip: ' + what);
  else pass++;
  longest = Math.max(longest, code.length); n++;
};
for (const bg of CARD.bg) for (const pic of CARD.pic) for (const fin of CARD.finish) for (let li = 0; li < 3; li++) trip(full({}, { bg: bg.id, pic: pic.id, finish: fin.id, line: li }), [bg.id, pic.id, fin.id, li].join());
for (let m = 0; m < 128; m++) trip(full({}, { tweaks: Object.keys(CARD.tweaks).filter((_, i) => m & (1 << i)) }), 'tweaks ' + m);
for (let m = 0; m < 16; m++) trip(full({}, { crooked: CARD.steps.filter((_, i) => m & (1 << i)) }), 'crooked ' + m);
for (let m = 0; m < 16; m++) {
  const s = full();
  Object.entries(AXES).forEach(([axis, [a, b]], i) => { s.taste[axis][a] = 2.5; s.taste[axis][b] = m & (1 << i) ? 3.25 : 1; });
  trip(s, 'taste ' + m);
  ok(readCard(fromCode(shortCode(s))).lineKey === readCard(s).lineKey, 'taste ' + m + ': the same lines');
}
{ const s = full(); for (const axis of Object.keys(AXES)) for (const side of AXES[axis]) s.taste[axis][side] = 2; trip(s, 'every taste tied'); ok(readCard(fromCode(shortCode(s))).lineKey === 'funny/us', 'a tie still goes to the first side'); }
for (let m = 0; m < 8; m++) trip(full({ cons: { concept: !!(m & 1), construction: !!(m & 2), consensus: !!(m & 4) } }), 'cons ' + m);
const J = ART.JOBS;
for (const a of J) for (const b of J) for (const c of J) for (const d of J) if (new Set([a, b, c, d]).size === 4) trip(full({ party: [a, b, c, d] }), 'party ' + [a, b, c, d]);
for (const party of [[], ['ceo'], ['ceo', 'suit'], ['suit', 'ceo', 'copywriter']]) trip(full({ party }), 'a short party ' + party);
const L = Object.keys(COPY.loot);
for (const loot of [[], ['cup'], ['star', 'snowflake'], L, [...L].reverse(), ['ribbon', 'cup', 'invite']]) { trip(full({ loot }), 'loot ' + loot); ok(eq(fromCode(shortCode(full({ loot }))).loot, loot), 'loot keeps its order: ' + loot); }
for (const agency of [null, COPY.card.fromDefault, 'Acme', 'ACME', 'acme', 'Acme & Sons', 'O’Neil + Co.', 'Café Olé', '株式会社', '🎄🎄🎄', 'X'.repeat(MAX_AGENCY), '🎄'.repeat(MAX_AGENCY), 'JASONDOTCOM.COM', 'a b', '-', '?c=1&x#y']) {
  trip(full({ agency }), 'name ' + agency);
  ok(fromCode(shortCode(full({ agency }))).agency === agency, 'the name comes back letter for letter: ' + agency);
}
trip(createState({ axes: AXES }), 'an empty state');
trip(full({}, { bg: null, pic: null, line: null, finish: null }), 'nothing chosen yet');
ok(n > 1000, 'tried ' + n + ' cards');

// ---- short is short ----
ok(shortCode(full({ agency: COPY.card.fromDefault })).length <= 14 && shortCode(full({ agency: null })).length <= 14, 'a card with the default name or none: at most 14 characters');
ok(shortCode(full()).length <= 14 + Math.ceil(('Acme & Sons'.length * 4) / 3) + 1, 'a name adds about four characters for every three letters');
ok(longest <= 14 + Math.ceil((MAX_AGENCY * 4 * 4) / 3) + 2, 'the longest possible code is ' + longest + ' characters');
{
  const s = full({ agency: COPY.card.fromDefault, loot: L });
  const url = shareUrl('https://happyholidaysfrom.com', '/', s);
  ok(url.length <= 60 && url.length < ('https://happyholidaysfrom.com/jasondotcom?c=' + linkCode(s)).length / 8, 'a whole link is ' + url.length + ' characters: ' + url);
  ok(/^https:\/\/happyholidaysfrom\.com\/jasondotcom\?c=[A-Za-z0-9_-]+$/.test(url), 'nothing in it needs escaping');
}

// ---- the share link uses it; old links still open ----
{
  const s = full();
  ok(toQuery(s) === '?c=' + shortCode(s) && cardCode(s) === shortCode(s), 'shared links carry the short code');
  ok(shareUrl('https://x.com', '/test', s) === 'https://x.com/test/acme-sons?c=' + shortCode(s), 'the name is still at the front of the link');
  ok(eq(fromLink('https://x.com/test/acme-sons?c=' + linkCode(s)), s), "yesterday's long ?c= link opens, exactly");
  ok(eq(fromLink('https://x.com/test/acme-sons' + toLink(s)), s), 'an older #c= link opens, exactly');
  ok(toLink(s) === '#c=' + linkCode(s), 'toLink still gives the long code');
  ok(same(fromLink('https://x.com/test/acme-sons#c=' + shortCode(s)), s), 'a short code after a # opens too');
}

// ---- what doesn't fit falls back to the long code, so a card can always be sent ----
for (const [what, s] of [
  ['an unknown background', full({}, { bg: 'beach' })], ['an unknown picture', full({}, { pic: 'yeti' })], ['an unknown finish', full({}, { finish: 'glitter' })],
  ['an unknown job', full({ party: ['copywriter', 'intern', 'suit', 'ceo'] })], ['five in the party', full({ party: [...J].slice(0, 5) })], ['unknown loot', full({ loot: ['stapler'] })],
  ['an unknown change', full({}, { tweaks: ['dog', 'hack'] })], ['a line past the last', full({}, { line: 15 })], ['a line that is not a number', full({}, { line: '2' })],
  ['a name that is not text', full({ agency: 7 })], ['a name far too long', full({ agency: 'x'.repeat(400) })],
]) {
  ok(shortCode(s) === null, what + ': no short code');
  ok(cardCode(s) === linkCode(s) && eq(fromLink(toQuery(s)), s), what + ': the long code carries it instead');
}

// ---- not a code ----
for (const junk of ['', 'E', 'zzz', '!!!', 'GOAjwkR8IIU', 'GOAjwkR8IIUQAA', 'GOAjwkR8IIUQQUJD', 'AAAAAAAAAAAA', '_'.repeat(12), 'GOAjwkR8II UQ', 'IOAjwkR8IIUQ', null, 12, {}]) ok(fromShortCode(junk) === null, 'not a short code: ' + JSON.stringify(junk));
{
  // every single-character change to a real code either fails or still gives a whole, drawable state
  const code = shortCode(full()); const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let bad = 0;
  for (let i = 0; i < code.length; i++) for (const ch of abc) {
    const s = fromCode(code.slice(0, i) + ch + code.slice(i + 1));
    if (s === null) continue;
    try { readCard(s, ART.ICONS); if (!eq(Object.keys(s), Object.keys(createState({ axes: AXES })))) bad++; } catch { bad++; }
  }
  ok(bad === 0, 'a mangled code never gives half a state');
}

// ---- the preview (title and picture) reads short codes like any other ----
{
  const INDEX = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const s = full(), short = shortCode(s), long = linkCode(s);
  ok(stateFromCode(short) && same(stateFromCode(short), s), 'the server reads a short code');
  ok(cardPng(stateFromCode(short)).equals(cardPng(stateFromCode(long))), "the preview picture is the same card, pixel for pixel, as the long code's");
  const title = (html) => (/<meta property="og:title" content="([^"]*)"/.exec(html) || [])[1];
  ok(title(cardPage(INDEX, short, 'https://x.com')) === 'Happy holidays from ACME &amp; SONS' || title(cardPage(INDEX, short, 'https://x.com')) === title(cardPage(INDEX, long, 'https://x.com')), 'the preview title is the same as before');
  ok(cardPage(INDEX, short, 'https://x.com').includes('c=' + short), 'the preview picture is asked for with the short code');
  const d = full({ agency: COPY.card.fromDefault });
  ok(title(cardPage(INDEX, shortCode(d), 'https://x.com')) === 'Happy holidays from JASONDOTCOM.COM', 'a skipped signature: JASONDOTCOM.COM');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
