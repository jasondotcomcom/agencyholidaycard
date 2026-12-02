// Run: node test/card.test.mjs
import {
  cleanAgency, MAX_AGENCY, readCard, cardKey, signoffText, signoffParts, shareUrl, homeUrl, earnedLayers,
  signature, signedByDefault, signoffLead, envelopeText, envelopeParts, slugFor, basePathFrom, runSentences, runText, parseRunParam, exclaimed, committeeScore, scoreText,
  wrapText, wrapBalanced, textColours, contrast, hexToRgb, layoutCard, layoutProblems, safeBox, placeStickers,
  riseY, CARD_W, CARD_H,
} from '../public/js/logic-card.js';
import { FONTS, measure, covers, cardLayout, popSpot } from '../public/js/cardview.js';
import { createState, toLink, toQuery, fromLink } from '../public/js/state.js';
import { CARD } from '../public/data/card.js';
import { COPY } from '../public/data/copy.js';
import { SONG } from '../public/data/song.js';
import { AXES } from '../public/data/ideas.js';
import * as ART from '../public/data/art.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LOOT4 = ['snowflake', 'invite', 'ribbon', 'star'], LOOT5 = [...LOOT4, 'cup'], LOOT6 = [...LOOT5, 'sufganiyah'];

const fullState = (o = {}) => {
  const s = createState({ axes: AXES });
  s.party = ['copywriter', 'artdirector', 'suit', 'ceo'];
  s.bench = ['strategist', 'technologist'];
  s.taste.tone.sincere = 3; s.taste.about.them = 1; s.taste.era.modern = 2; s.taste.volume.loud = 1;
  s.loot = ['snowflake', 'invite', 'ribbon', 'star'];
  for (const k of Object.keys(s.cons)) s.cons[k] = true;
  s.card = { bg: 'candy', pic: 'team', line: 2, finish: 'ribbon', crooked: ['pic', 'line'], tweaks: ['dog', 'legal', 'logo', 'pop'] };
  return Object.assign(s, o);
};

// ---- agency names ----
ok(cleanAgency('  Acme   Partners ') === 'Acme Partners', 'agency trimmed and spaces collapsed');
ok(cleanAgency('') === null && cleanAgency('   ') === null && cleanAgency(null) === null, 'empty agency is null');
ok(MAX_AGENCY === 28 && [...cleanAgency('x'.repeat(40))].length === MAX_AGENCY, 'agency capped at 28');
ok([...cleanAgency('😀'.repeat(30))].length === MAX_AGENCY, 'cap counts emoji as one character, never halves one');
// ---- the signature: null = not signed yet; an empty blank signs COPY.card.fromDefault ----
const DEF = COPY.card.fromDefault;
ok(typeof DEF === 'string' && DEF.length > 0, 'COPY.card.fromDefault exists');
for (const none of [null, undefined, '', '   ', 7]) {
  ok(signoffText(none) === CARD.signoffNoName, `unsigned (${JSON.stringify(none)}): the card reads signoffNoName`);
  ok(signoffParts(none).name === null && signature(none) === null && !signedByDefault(none), `unsigned (${JSON.stringify(none)}): no name, not the default`);
}
ok(signoffText(DEF) === CARD.signoff.replace('{agency}', DEF.toUpperCase()), `signed with the default: sign-off reads ${DEF.toUpperCase()}`);
ok(signedByDefault(DEF) && signedByDefault(DEF.toUpperCase()) && signedByDefault('  ' + DEF + ' '), 'the default is recognised whatever its case');
ok(!signedByDefault('Acme') && !signedByDefault(DEF + ' inc'), 'other names are not the default');
ok(signature('  Acme ') === 'Acme', 'a real name is the signature');
ok(signoffLead() === CARD.signoffNoName, 'the card is laid out around the unsigned sign-off');
ok(readCard({}).agency === null, 'readCard: unsigned stays null');
ok(envelopeText('acme') === COPY.card.envelope.replace('{from}', 'ACME'), 'envelope: {from} in capitals');
ok(envelopeText(DEF) === COPY.card.envelope.replace('{from}', DEF.toUpperCase()), 'envelope: signed with the default');
ok(envelopeText(null) === envelopeText(DEF) && !envelopeText(null).includes('{from}'), 'envelope: an old link with no name falls back to the default name');
{ const p = envelopeParts('Acme & Sons'); ok(p.name === 'ACME & SONS' && (p.lead + ' ' + p.name).trim() === envelopeText('Acme & Sons'), 'envelope splits around the name, nothing lost'); }
ok(envelopeParts(null).name === DEF.toUpperCase(), 'envelope parts: no name -> the default');

// ---- links ----
ok(slugFor('Acme & Sons') === 'acme-sons', 'slug: "Acme & Sons" -> acme-sons');
ok(slugFor("  O'Brien  &  Sons!! ") === 'o-brien-sons', 'slug: runs of anything else are one dash, none at the ends');
ok(slugFor('ACME') === 'acme' && slugFor('Studio 54') === 'studio-54', 'slug: lowercase, digits kept');
ok(slugFor(null) === 'jasondotcom' && slugFor('') === 'jasondotcom' && slugFor(undefined) === 'jasondotcom', 'slug: unsigned -> jasondotcom');
ok(slugFor(DEF) === 'jasondotcom' && slugFor(DEF.toUpperCase()) === 'jasondotcom', 'slug: signed with the default -> jasondotcom');
ok(slugFor('東京デザイン') === 'jasondotcom' && slugFor('😀 !!') === 'jasondotcom', 'slug: nothing a-z0-9 left -> jasondotcom');
ok(slugFor('Café Müller') === 'cafe-muller' && slugFor('Ağ & Ως') === 'ag', 'slug: accents folded first (Café Müller -> cafe-muller)');
{
  const long = slugFor('abcdefghij abcdefghij abcdefghij abcdefghij abcdefghij');
  ok(long.length <= 40 && !long.endsWith('-') && !long.startsWith('-'), `slug: at most 40, no dash at the end after the cut (${long})`);
  ok(slugFor('Acme Holiday Partners & Co.!') === 'acme-holiday-partners-co', 'slug: trailing punctuation leaves no dash');
  ok(slugFor('x'.repeat(28)) === 'x'.repeat(28), 'slug: a full 28-character signature is kept whole');
  for (const n of ['x', 'The Very Long Name Agcy', 'A Rather Long Agency Name Co', 'a/b?c#d=e%f+g', '---', '😀 Emoji Co']) {
    ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slugFor(n)) && slugFor(n).length <= 40, `slug is url-safe: ${n} -> ${slugFor(n)}`);
  }
}
ok(basePathFrom('/test') === '/test' && basePathFrom('/test/') === '/test' && basePathFrom('/test/acme-sons') === '/test', 'basePath: /test and below');
ok(basePathFrom('/') === '/' && basePathFrom('/acme') === '/' && basePathFrom('/testing') === '/' && basePathFrom('') === '/' && basePathFrom(undefined) === '/', 'basePath: everything else is /');
ok(homeUrl('https://x.com', '/') === 'https://x.com/', 'home: origin + /');
ok(homeUrl('https://x.com', '/test') === 'https://x.com/test', 'home: origin + /test');
ok(homeUrl('https://x.com/', '/') === 'https://x.com/' && homeUrl('https://x.com', undefined) === 'https://x.com/', 'home: no double slash, missing base is /');
{
  const s = fullState({ agency: 'Acme & Sons' });
  ok(shareUrl('https://x.com', '/test', s) === 'https://x.com/test/acme-sons' + toQuery(s), 'share: /test/acme-sons?c=...');
  ok(shareUrl('https://x.com', '/', s) === 'https://x.com/acme-sons' + toQuery(s), 'share: base / gives one slash');
  ok(shareUrl('https://x.com/', '/test/', s) === 'https://x.com/test/acme-sons' + toQuery(s), 'share: trailing slashes never doubled');
  const n = fullState({ agency: DEF });
  ok(shareUrl('https://x.com', '/', n) === 'https://x.com/jasondotcom' + toQuery(n), 'share: signed with the default -> /jasondotcom');
  ok(fromLink(shareUrl('https://x.com', '/', n)).agency === DEF, 'share: the default name travels in the link');
}
for (const name of ['Acme', 'The Very Long Name Agcy', "O'Brien & Sons", 'Café Müller & Co.', '東京デザイン', 'Ağ & Ως', '😀 Emoji Co', 'a/b?c#d=e%f+g']) {
  const s = fullState({ agency: name });
  const link = toLink(s);
  ok(/^#c=[A-Za-z0-9_-]+$/.test(link), `link is url-safe for ${name}`);
  ok(eq(fromLink(link), s), `state round-trips through the link: ${name}`);
  // Shared links carry the short code since 2 Dec: the same card, not every number (see test/shortcode.test.mjs).
  const sameCard = (a, b) => !!a && eq(readCard(a, ART.ICONS), readCard(b, ART.ICONS)) && a.agency === b.agency && eq(a.cons, b.cons);
  ok(/^\?c=[A-Za-z0-9_-]+$/.test(toQuery(s)) && sameCard(fromLink(toQuery(s)), s) && toQuery(s).length < link.length / 4, `the ?c= form carries the short code: ${name}`);
  ok(eq(fromLink('?c=' + link.slice(3)), s), `a long code after ?c= still opens: ${name}`);
  ok(eq(fromLink('https://happyholidaysfrom.com/test/' + slugFor(name) + link), s), `an old #c= link still opens: ${name}`);
  for (const base of ['/', '/test']) {
    const url = shareUrl('https://happyholidaysfrom.com', base, s);
    const prefix = 'https://happyholidaysfrom.com' + (base === '/' ? '' : base) + '/' + slugFor(name) + '?c=';
    ok(url.startsWith(prefix) && sameCard(fromLink(url), s), `share URL round-trips (${base}): ${name}`);
  }
}
ok(eq(fromLink(toLink(createState({ axes: AXES }))), createState({ axes: AXES })), 'empty state round-trips');

// ---- how you played ----
{
  const R = COPY.card.run;
  ok(runText({ perfects: 4, kept: 5, killed: 3, blocked: ['dog', 'logo'] }) === '4 perfects. 5 ideas kept, 3 killed. Blocked: the dog, the bigger holidays.', 'run: the example reads right');
  ok(runText({ perfects: 1 }) === R.perfects.one, 'run: one perfect');
  ok(runText({ perfects: 2 }) === R.perfects.many.replace('{n}', 2), 'run: many perfects');
  ok(runText({ perfects: 0, kept: 0, killed: 2 }) === R.ideas.replace('{kept}', 0).replace('{killed}', 2), 'run: ideas shown when either count is above 0');
  ok(runText({ blocked: ['pop', 'nope', 'pop', 3] }) === R.blocked.replace('{list}', R.blockedNames.pop), 'run: unknown and repeated ids dropped');
  ok(runText(null) === '' && runText(undefined) === '' && runText({}) === '' && runText({ perfects: 0, kept: 0, killed: 0, blocked: [] }) === '', 'run: nothing to say -> empty');
  ok(runText({ perfects: 'x', kept: -2, killed: NaN, blocked: 'dog' }) === '', 'run: junk is zero/empty');
  ok(eq(runSentences({ perfects: 3, blocked: ['legal'] }), [R.perfects.many.replace('{n}', 3), R.blocked.replace('{list}', R.blockedNames.legal)]), 'run: sentences in order, zeros left out');
  // the three petty changes, on the strip and on the card
  ok(runText({ blocked: ['exclaim', 'nudge', 'blue'] }) === 'Blocked: exclamation mark, two pixels left, brand blue.', 'run: One Small Tweak\'s three have names');
  // the Got-a-sec guy opens whichever line is chosen
  {
    const st = (pic, tweaks = []) => { const s = createState({ agency: 'Acme', party: ['copywriter', 'artdirector', 'suit', 'ceo'], axes: AXES }); s.taste.tone.funny = 2; s.taste.about.them = 2; s.card = { bg: 'night', pic, line: 0, finish: 'gold', crooked: [], tweaks }; return s; };
    ok(readCard(st('gotasec')).lineText === 'Got a sec? You\'re worth three boss fights.', 'gotasec: the line opens "Got a sec?"');
    ok(readCard(st('gotasec', ['exclaim'])).lineText === 'Got a sec? You\'re worth three boss fights!', 'gotasec: the exclamation mark still lands on the end');
    ok(readCard(st('snowman')).lineText === 'You\'re worth three boss fights.', 'any other picture: the line as written');
    ok(readCard(st('gotasec')).longestLine.startsWith('Got a sec? '), 'gotasec: room is kept for the opened line');
    ok(CARD.pic.filter((p) => p.opens).length === 1 && !CARD.pic.find((p) => p.id === 'gotasec').retired, 'only the Got-a-sec guy opens the line, and he is on offer');
  }
  ok(exclaimed('You\'re worth three boss fights.') === 'You\'re worth three boss fights!' && exclaimed('This card survived a committee. Barely.') === 'This card survived a committee. Barely!' && exclaimed('No stop') === 'No stop!' && exclaimed('') === '', 'exclaim: the last full stop becomes an exclamation mark');
  for (const key of Object.keys(CARD.lines)) CARD.lines[key].forEach((ln, li) => {
    const [tone, about] = key.split('/');
    const st = { taste: { tone: { funny: tone === 'funny' ? 1 : 0, sincere: tone === 'sincere' ? 1 : 0 }, about: { us: about === 'us' ? 1 : 0, them: about === 'them' ? 1 : 0 } }, card: { bg: 'night', pic: 'team', line: li, finish: 'gold', crooked: [], tweaks: ['exclaim'] } };
    ok(readCard(st).lineText === ln.slice(0, -1) + '!' && readCard({ ...st, card: { ...st.card, tweaks: [] } }).lineText === ln, 'exclaim on the card: ' + ln);
  });
  // the score
  const done = (tweaks, consensus = true) => ({ cons: { consensus }, card: { bg: 'night', pic: 'team', line: 0, finish: 'gold', crooked: [], tweaks } });
  ok(committeeScore(null) === null && committeeScore({}) === null && scoreText(null) === '', 'score: nothing without a card');
  ok(eq(committeeScore(done(['dog'], false)), { n: 6, total: 7 }), 'score: the card shipped even if the clock ran out');
  ok(eq(committeeScore(done(['dog', 'legal', 'blue'])), { n: 4, total: 7 }) && scoreText({ n: 4, total: 7 }) === 'Survived the Committee: 4 of 7', 'score: 4 of 7');
  ok(eq(committeeScore(done(['dog', 'dog', 'nope'])), { n: 6, total: 7 }), 'score: repeats and unknown changes are not counted');
  ok(scoreText(committeeScore(done([]))) === 'Survived the Committee: 7 of 7. Not a pixel moved.', 'score: a clean card');
  ok(scoreText(committeeScore(done(Object.keys(CARD.tweaks)))) === 'Survived the Committee: 0 of 7. It shipped anyway.', 'score: the Committee\'s card');
  ok(eq(parseRunParam('4,5,3,dog.logo'), { perfects: 4, kept: 5, killed: 3, blocked: ['dog', 'logo'] }), 'run param parses');
  ok(parseRunParam(null) === null && eq(parseRunParam('x'), { perfects: 0, kept: 0, killed: 0, blocked: [] }), 'run param: junk is zeros');
}

// ---- layers a received card has earned ----
{
  const all = earnedLayers(fullState(), SONG.layerOrder);
  ok(eq(all, SONG.layerOrder), 'all Cons won: every layer');
  const s = fullState(); s.cons.consensus = false;
  const some = earnedLayers(s, SONG.layerOrder);
  ok(!some.includes('consensus') && some.includes('card') && some.includes('concept'), 'lost Con: its layer is left out, bells stay');
  ok(eq(earnedLayers({}, SONG.layerOrder), SONG.layerOrder), 'no cons info: every layer (nothing says one was lost)');
}

// ---- reading the card defensively ----
{
  const r = readCard({ card: { bg: 'nope', pic: 'team', line: 99, finish: 7, crooked: 'x', tweaks: ['dog', 'hack'] }, loot: ['star', 'star', 1, 'nope'], party: 'x' }, ART.ICONS);
  ok(r.bg === null && r.pic === 'team' && r.line === null && r.finish === null, 'unknown ids and out-of-range line dropped');
  ok(eq(r.tweaks, ['dog']) && eq(r.crooked, []) && eq(r.loot, ['star']) && eq(r.party, []), 'malformed lists cleaned');
  ok(readCard(null).bg === null && readCard(undefined).lineText === null, 'no state at all is a blank card');
  const s = fullState();
  ok(readCard(s).lineText === CARD.lines['sincere/them'][2], 'line text comes from the bank by taste');
}

// ---- cache key ----
{
  const a = fullState(), b = fullState();
  ok(cardKey(a) === cardKey(b), 'same card, same key');
  b.bench = ['ceo']; ok(cardKey(a) === cardKey(b), 'things not on the card do not change the key');
  for (const mut of [(s) => { s.card.bg = 'night'; }, (s) => { s.card.line = 0; }, (s) => { s.agency = 'X'; }, (s) => { s.card.tweaks = []; },
    (s) => { s.card.crooked = []; }, (s) => { s.loot = []; }, (s) => { s.party = ['ceo']; }, (s) => { s.taste.era.modern = 0; }]) {
    const c = fullState(); mut(c); ok(cardKey(c) !== cardKey(a), 'key changes: ' + mut.toString());
  }
}

// ---- pixel font + wrapping ----
{
  const all = Object.values(CARD.lines).flat().join('') + CARD.signoff + COPY.card.fromDefault + CARD.tweaks.legal.text;
  ok(covers(FONTS.main, all.replace(/\{agency\}/g, '')), 'main font has every character in the card bank');
  ok(covers(FONTS.tiny, (CARD.signoff + CARD.tweaks.legal.text).replace(/\{agency\}/g, '')), 'tiny font has every sign-off and legal character');
  ok(covers(FONTS.tiny, signoffText(null)), 'tiny font spells the default signature');
  for (const f of Object.values(FONTS)) for (const [ch, rows] of Object.entries(f.glyphs)) {
    if (rows.some((r) => r.length !== rows[0].length) || rows.length > f.h) ok(false, `glyph ${f.name} '${ch}' ragged or too tall`);
  }
  ok(measure(FONTS.main, 'A') === 4 && measure(FONTS.main, 'AA') === 9, 'advance is glyph width + 1');
  ok(measure(FONTS.tiny, 'abc') === measure(FONTS.tiny, 'ABC'), 'tiny font is capitals');
  ok(measure(FONTS.main, 'é') === measure(FONTS.main, 'e'), 'accents fall back to the plain letter');
  const m = (s) => measure(FONTS.main, s);
  for (const line of Object.values(CARD.lines).flat()) {
    const w = wrapText(line, 120, m);
    ok(w.every((l) => m(l) <= 120) && w.join(' ') === line, `wrap keeps every word, fits: ${line}`);
    const bal = wrapBalanced(line, 120, m);
    ok(bal.length === w.length && bal.join(' ') === line, `balanced wrap, same line count: ${line}`);
  }
  let orphans = 0;
  for (const line of Object.values(CARD.lines).flat()) for (let w = 60; w <= 144; w++) {
    const r = wrapBalanced(line, w, m);
    const last = r[r.length - 1];
    if (r.length > 1 && !last.includes(' ') && m(last) < 0.4 * Math.max(...r.map(m))) orphans++;
  }
  ok(!orphans, 'no line in the bank ends with a lone short word, at any width from 60 to 144');
  const long = wrapText('SUPERCALIFRAGILISTICEXPIALIDOCIOUS', 40, m);
  ok(long.length > 1 && long.every((l) => m(l) <= 40) && long.join('') === 'SUPERCALIFRAGILISTICEXPIALIDOCIOUS', 'a word too long for the line is broken, nothing lost');
}

// ---- colours ----
{
  const pal = { ink: '#14121f', paper: '#f4efe6', gold: '#f2c14e', red: '#8f2130', ice: '#7fd0e0', navy: '#1f2a56' };
  for (const [bg, light] of [['#1f2a56', true], ['#d8383a', true], ['#f4efe6', false], ['#14121f', true], ['#c9cbd6', false]]) {
    const c = textColours(hexToRgb(bg), 'nostalgic', pal);
    ok(c.light === light && contrast(hexToRgb(c.main), hexToRgb(bg)) >= 3, `readable text on ${bg}`);
  }
  ok(textColours(hexToRgb('#1f2a56'), 'modern', pal).accent === pal.ice && textColours(hexToRgb('#1f2a56'), 'nostalgic', pal).accent === pal.gold, 'era picks the accent');
}

// ---- layout ----
{
  // A framed background: the box keeps inside the frame.
  const frame = (x, y) => (x < 14 || y < 12 || x >= 146 || y >= 100 ? [216, 56, 58] : [244, 239, 230]);
  const b = safeBox(frame, null);
  ok(b.l >= 14 && b.t >= 12 && b.r <= 146 && b.b <= 100, 'safe box stays inside a frame in the art');
  const ribbon = (x, y) => (x >= 12 && x < 22) || (y >= 6 && y < 14);
  const rb = safeBox(null, ribbon);
  ok(rb.l >= 22 && rb.t >= 14, 'safe box keeps clear of a ribbon finish');
  ok(safeBox(null, ribbon, { finDx: 2, finDy: 2 }).l >= 24, 'crooked finish moves the box with it');
  for (const dog of [false, true]) for (const dogUp of dog ? [null, 3] : [null]) {
    const five = placeStickers({ loot: 5, dog, tape: true, dogUp });
    const all = [...five.stickers, ...(five.dog ? [five.dog] : [])];
    ok(five.stickers.length === 5, `five stickers placed (dog ${dog}, dogUp ${dogUp})`);
    ok(all.every((a, i) => all.every((b, j) => i === j || !(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y))), `five stickers and the dog never overlap (dog ${dog}, dogUp ${dogUp})`);
    ok(all.every((s) => s.x >= 0 && s.y >= 0 && s.x + s.w <= CARD_W && s.y + s.h <= CARD_H), `five stickers stay on the card (dog ${dog}, dogUp ${dogUp})`);
    // the first four go exactly where they always did (old links draw as before)
    ok(eq(five.stickers.slice(0, 4), placeStickers({ loot: 4, dog, tape: true, dogUp }).stickers), `the first four stickers don't move when a fifth arrives (dog ${dog}, dogUp ${dogUp})`);
    const six = placeStickers({ loot: 6, dog, tape: true, dogUp });
    const all6 = [...six.stickers, ...(six.dog ? [six.dog] : [])];
    ok(six.stickers.length === 6, `six stickers placed (dog ${dog}, dogUp ${dogUp})`);
    ok(all6.every((a, i) => all6.every((b, j) => i === j || !(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y))), `six stickers and the dog never overlap (dog ${dog}, dogUp ${dogUp})`);
    ok(all6.every((s) => s.x >= 0 && s.y >= 0 && s.x + s.w <= CARD_W && s.y + s.h <= CARD_H), `six stickers stay on the card (dog ${dog}, dogUp ${dogUp})`);
    ok(eq(six.stickers.slice(0, 5), five.stickers), `the first five stickers don't move when a sixth arrives (dog ${dog}, dogUp ${dogUp})`);
  }
  ok(readCard({ loot: [...LOOT6, 'snowflake'] }, ART.ICONS).loot.length === 6, 'readCard keeps six loot');
  ok(readCard({ loot: [...LOOT5, 'snowflake'] }, ART.ICONS).loot.length === 5, 'readCard keeps five loot');
  { const s = fullState({ loot: LOOT5.slice() }); ok(eq(fromLink(toLink(s)).loot, LOOT5), 'five loot survive the link'); }
  // An old link with four or fewer loot lays out exactly as it did (same stickers, same everything).
  ok(eq(placeStickers({ loot: 4, dog: false }).stickers.map((s) => s.slot), ['tl', 'tr', 'bl', 'br']), 'four loot: the four corners, as before');
  ok(eq(placeStickers({ loot: 4, dog: true }).stickers.map((s) => s.slot), ['tl', 'tr', 'bl', 'r']), 'four loot + dog: as before');
  ok(eq(placeStickers({ loot: 4, dog: true, dogUp: 3 }).stickers.map((s) => s.slot), ['tl', 'bl', 'br', 'tm']), 'four loot + dog up: as before');
  const st = placeStickers({ loot: 4, dog: true, tape: true });
  ok(st.stickers.length === 4 && st.dog && st.tape, 'stickers, dog and tape all placed');
  ok([...st.stickers, st.dog].every((s) => s.x >= 0 && s.y >= 0 && s.x + s.w <= CARD_W && s.y + s.h <= CARD_H), 'stuck-on things stay on the card');

  // Nine finishes (2 Dec). Each is a whole card of rows; the brand blue change shows on every one of them;
  // and the six new ones leave the card as much room as the gold border does (the top may take ten rows).
  ok(CARD.finish.length === 9 && new Set(CARD.finish.map((f) => f.id)).size === 9 && CARD.finish.every((f) => f.name && f.tags), 'nine finishes, each named and tagged');
  const BRAND = ['#7fa2ff', '#3b6fd6', '#27478f'];
  for (const f of CARD.finish) {
    const plain = ART.cardFinish(f.id), blue = ART.cardFinish(f.id, true);
    ok([plain, blue].every((rows) => rows.length === CARD_H && rows.every((r) => [...r].length === CARD_W)), `finish ${f.id}: ${CARD_W} by ${CARD_H}, plain and blue`);
    ok(plain.some((r) => /[^.]/.test(r)), `finish ${f.id}: something is drawn`);
    let seen = 0;
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) if (BRAND.includes(ART.PALETTE[blue[y][x]]) && !BRAND.includes(ART.PALETTE[plain[y][x]])) seen++;
    ok(seen >= 300, `finish ${f.id}: the brand blue change shows (${seen} pixels turn blue)`);
    const box = (rows) => safeBox(null, (x, y) => rows[y][x] !== '.');
    if (!['gold', 'lights', 'ribbon'].includes(f.id)) for (const rows of [plain, blue]) {
      const b = box(rows);
      ok(b.l <= 10 && b.r >= CARD_W - 10 && b.t <= 13 && b.b >= CARD_H - 10, `finish ${f.id}: leaves the card its room ${JSON.stringify(b)}`);
    }
  }

  // Every combination the data allows, with the worst-case extras, lays out cleanly.
  let n = 0, bad = [];
  const lineKeys = Object.keys(CARD.lines);
  const tweakSets = [[], ['dog'], ['legal'], ['logo'], ['pop'], Object.keys(CARD.tweaks)];
  // Four loot (every chest) and five (every chest and the derby's cup), with and without the dog.
  for (const bg of CARD.bg) for (const pic of CARD.pic) for (const fin of CARD.finish) for (const key of lineKeys) for (let li = 0; li < 3; li++) for (const tw of tweakSets) for (const loot of [LOOT4, LOOT5, LOOT6]) {
    for (const agency of [null, COPY.card.fromDefault, 'SUPERCALIFRAGILISTICEX', 'The Very Long Name Agcy']) {
      const [tone, about] = key.split('/');
      const s = fullState({ agency, loot: loot.slice() });
      s.taste = { tone: { funny: tone === 'funny' ? 1 : 0, sincere: tone === 'sincere' ? 1 : 0 }, about: { us: about === 'us' ? 1 : 0, them: about === 'them' ? 1 : 0 }, era: { nostalgic: 1, modern: 0 }, volume: { loud: 0, quiet: 1 } };
      s.card = { bg: bg.id, pic: pic.id, finish: fin.id, line: li, crooked: tw.length > 3 ? CARD.steps.slice() : [], tweaks: tw };
      const { lay } = cardLayout(s);
      const p = layoutProblems(lay);
      n++;
      if (tw.includes('pop') && lay.pic) {
        const at = popSpot(lay, readCard(s, ART.ICONS));
        if (at.score >= 10) p.push('starburst has nowhere clear to go (score ' + at.score + ')');
      }
      if (lay.legal && lay.stuck.dog && lay.stuck.dog.y + lay.stuck.dog.h > lay.legal.top - 4) p.push('dog within 4px of the fine print');
      if (lay.stuck.stickers.length !== loot.length) p.push(`${lay.stuck.stickers.length} of ${loot.length} stickers placed`);
      if (p.length || !lay.pic) bad.push(`${bg.id}/${pic.id}/${fin.id}/${key}#${li}/${tw.join('+')}/${agency}/loot${loot.length}: ${p.join('; ') || 'no picture'}`);
    }
  }
  if (bad.length) { console.log(bad.join("\n")); console.log(bad.length + " bad"); const by = {}; for (const b of bad) { const k = b.split("/").slice(0, 3).join("/") + " " + b.split("/")[5]; by[k] = (by[k] || 0) + 1; } console.log(by); }
  ok(!bad.length, `${n} card combinations lay out with nothing overlapping, clipped or missing`);
  // The logo tweak makes the sign-off (or at least the name) bigger.
  const s = fullState({ agency: 'Acme' });
  s.card.tweaks = ['logo'];
  const { lay } = cardLayout(s);
  ok(lay.sign.lines.some((l) => (l.scale || lay.sign.scale) === 2), 'logo: the sign-off is drawn at double size');
  // A half-made card: the picture doesn't jump when the line lands.
  ok(eq(CARD.steps, ['bg', 'finish', 'pic', 'line']), 'construction order is bg, finish, pic, line');
  // Built in that order: the picture doesn't change between "pic placed" and "line placed",
  // and when the name arrives at the end nothing else moves.
  let steady = 0, moved = [], nameMoved = [];
  const names = [COPY.card.fromDefault, 'Acme', "O'Brien & Sons", 'The Very Long Name Agcy', 'SUPERCALIFRAGILISTICEXPIALI', 'A Rather Long Agency Name Co', '東京デザイン'];
  for (const bg of CARD.bg) for (const fin of CARD.finish) for (const pic of CARD.pic) for (const key of Object.keys(CARD.lines)) for (let li = 0; li < 3; li++) {
    const [tone, about] = key.split('/');
    const s = fullState({ agency: null, loot: ['snowflake', 'invite'] });
    s.taste = { tone: { funny: +(tone === 'funny'), sincere: +(tone === 'sincere') }, about: { us: +(about === 'us'), them: +(about === 'them') }, era: { nostalgic: 1, modern: 0 }, volume: { loud: 0, quiet: 1 } };
    s.card = { bg: bg.id, finish: fin.id, pic: pic.id, line: null, crooked: [], tweaks: [] };
    const placed = cardLayout(s).lay;
    s.card.line = li;
    const lined = cardLayout(s).lay;
    if (!eq(placed.pic, lined.pic) || !eq(placed.sign.lines, lined.sign.lines)) moved.push(`${bg.id}/${fin.id}/${pic.id}/${key}#${li}`);
    else steady++;
    for (const name of names) {
      s.agency = name;
      const named = cardLayout(s).lay;
      const id = `${bg.id}/${fin.id}/${pic.id}/${key}#${li}/${name}`;
      // the picture never moves; the line (the smaller thing) may close up by a few pixels
      const lineShift = lined.line.lines[0].y - named.line.lines[0].y;
      if (covers(FONTS.tiny, name)) { if (!eq(named.pic, lined.pic) || lineShift < 0 || lineShift > 8) nameMoved.push(id + ' shift ' + lineShift); }
      // a name in another script needs the bigger font; it may nudge things, never shrink the picture
      else if (named.pic.scale < lined.pic.scale) nameMoved.push(id + ' (picture shrank)');
      ok(!layoutProblems(named).length, `named card lays out cleanly: ${bg.id}/${fin.id}/${pic.id}/${key}#${li}/${name}`);
    }
    s.agency = null;
  }
  if (moved.length) console.log('moved when the line landed:', moved.slice(0, 5));
  ok(!moved.length, `picture and sign-off stay put when the line lands (${steady} checked)`);
  if (nameMoved.length) { const by = {}; for (const m of nameMoved) { const k = m.split('/').slice(-1)[0]; by[k] = (by[k] || 0) + 1; } console.log(nameMoved.length + ' moved when the name arrived', by, nameMoved.slice(0, 3)); }
  ok(!nameMoved.length, 'when the name arrives the picture stays put and the line moves 8px at most (other scripts: picture never shrinks)');
  // bg + finish only: the sign-off is there, and the box comes from both
  const early = fullState(); early.card = { bg: 'paper', finish: 'gold', pic: null, line: null, crooked: [], tweaks: [] };
  ok(cardLayout(early).lay.sign, 'bg + finish: the sign-off is already on the card');
  // an id the data doesn't know (old link, test harness) never costs the card its sign-off
  const odd = fullState({ agency: 'Acme' }); odd.card.bg = 'plain'; odd.card.tweaks = [];
  const oddLay = cardLayout(odd).lay;
  ok(oddLay.sign && oddLay.sign.lines.join() && oddLay.line, 'unknown bg id: line and sign-off still laid out');
  const blank = cardLayout(createState({ axes: AXES })).lay;
  ok(!blank.pic && !blank.sign && !blank.line, 'blank card: nothing on it');
}

// ---- motion ----
ok(riseY(160, 20, 0) === 160 && riseY(160, 20, 1) === 20, 'rise starts below, ends in place');
ok(Math.min(...Array.from({ length: 101 }, (_, i) => riseY(160, 20, i / 100))) >= 17, 'rise overshoots by a pixel or two at most');

// ---- a line placed off the beat is still recorded, but the line and sign-off lay out (and draw) straight ----
{
  const s = fullState(); s.card.crooked = ['line', 'pic', 'finish'];
  ok(readCard(s, ART.ICONS).crooked.includes('line'), "crooked 'line' is still read from the state (and old links)");
  const t = fullState(); t.card.crooked = ['pic', 'finish'];
  const a = cardLayout(s).lay, b = cardLayout(t).lay;
  ok(eq(a.line, b.line) && eq(a.sign, b.sign), "crooked 'line': the line and sign-off are placed exactly as a straight one");
  ok(a.line.lines.length && a.line.lines.every((l) => Number.isInteger(l.y)), 'every line of the card line has one baseline');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
