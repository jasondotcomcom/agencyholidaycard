// The office menorah: which night of Hanukkah it is, and that its art has the right candles for each night.
import { hanukkahNight, candlesTonight, FIRST_EVENING } from '../public/js/logic-holiday.js';
import * as ART from '../public/data/art.js';
import { ROOM as BULLPEN } from '../public/data/rooms/bullpen.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const at = (y, mo, d, h = 12, mi = 0) => new Date(y, mo - 1, d, h, mi);

// ---- 2026: the first candle on the evening of Friday 4 December, the eighth on Friday 11 December ----
ok(hanukkahNight(at(2026, 12, 1, 21)) === 0 && hanukkahNight(at(2026, 12, 4, 10)) === 0, 'before the first evening: not Hanukkah yet');
ok(hanukkahNight(at(2026, 12, 4, 15, 59)) === 0 && hanukkahNight(at(2026, 12, 4, 16)) === 1, 'the first night begins late on Friday 4 December');
ok(hanukkahNight(at(2026, 12, 5, 9)) === 1 && hanukkahNight(at(2026, 12, 5, 18)) === 2, "the next morning still shows last night's candles; that evening, two");
ok(hanukkahNight(at(2026, 12, 7, 20)) === 4, 'launch night, Monday 7 December: the fourth');
[4, 5, 6, 7, 8, 9, 10, 11].forEach((day, i) => ok(hanukkahNight(at(2026, 12, day, 19)) === i + 1, `the evening of ${day} December is night ${i + 1}`));
ok(hanukkahNight(at(2026, 12, 12, 12)) === 8 && hanukkahNight(at(2026, 12, 12, 16)) === 0, 'the eighth day runs to late on Saturday 12 December, then it is over');
ok(hanukkahNight(at(2026, 12, 25)) === 0 && hanukkahNight(at(2026, 7, 4)) === 0, 'not Hanukkah the rest of the year');
// ---- other years, including one that runs into January ----
ok(hanukkahNight(at(2027, 12, 24, 18)) === 1 && hanukkahNight(at(2027, 12, 31, 23)) === 8 && hanukkahNight(at(2028, 1, 1, 10)) === 8 && hanukkahNight(at(2028, 1, 1, 17)) === 0, '2027 starts on 24 December and ends on New Year\'s Day');
ok(hanukkahNight(at(2028, 12, 12, 17)) === 1 && hanukkahNight(at(2029, 12, 1, 17)) === 1 && hanukkahNight(at(2030, 12, 20, 17)) === 1, '2028, 2029 and 2030 start on the right evenings');
ok(hanukkahNight(at(2040, 12, 10)) === 0 && hanukkahNight(new Date(NaN)) === 0 && hanukkahNight('x') === 0, 'a year not on the list, or not a date: 0');
for (const [y, [m, d]] of Object.entries(FIRST_EVENING)) ok((m === 12 || m === 11) && d >= 1 && d <= 31 && Number(y) >= 2026, 'first evening of ' + y + ' is a real date');
// ---- the candles shown ----
ok(candlesTonight(at(2026, 12, 7, 20)) === 4 && candlesTonight(at(2026, 12, 11, 20)) === 8, 'during Hanukkah: tonight\'s number');
ok(candlesTonight(at(2026, 12, 1)) === 8 && candlesTonight(at(2026, 12, 20)) === 8 && candlesTonight(at(2027, 3, 1)) === 8, 'any other day: all eight, so it never looks forgotten');

// ---- the art: a two-tile menorah for every night ----
for (const n of ART.MENORAH.nights) {
  const L = ART.TILES['menorahL' + n], R = ART.TILES['menorahR' + n];
  ok(L && R && L.length === 16 && R.length === 16 && [...L, ...R].every((r) => r.length === 16 && [...r].every((ch) => ch in ART.PALETTE)), `night ${n}: two 16x16 tiles in the palette`);
  const fl = ART.MENORAH.flames(n);
  ok(fl.length === n + 1 && fl[0][0] === 15 && fl[0][1] < fl[1][1], `night ${n}: ${n} candles and the shamash, which stands taller`);
  const xs = fl.slice(1).map(([x]) => x);
  ok(xs.every((x, i) => i === 0 || x > xs[i - 1]) && xs[xs.length - 1] === 29 && new Set(xs).size === n, `night ${n}: the candles fill in from the right`);
  const rows = L.map((r, i) => r + R[i]);
  ok(fl.every(([x, y]) => rows[y][x] !== '.' && rows[y + 2][x] !== '.'), `night ${n}: every flame sits on a candle`);
  if (n < 8) { const next = ART.TILES['menorahL' + (n + 1)].join('') + ART.TILES['menorahR' + (n + 1)].join(''); ok(next !== L.join('') + R.join(''), `night ${n + 1} looks different from night ${n}`); }
}
ok(ART.TILES.menorahL.join() === ART.TILES.menorahL8.join() && ART.TILES.menorahR.join() === ART.TILES.menorahR8.join(), 'the plain tiles are all eight candles');
ok(ART.TILES['menorahL@studio'] && ART.TILES['menorahR4@board'], 'the other floors have their own colours of it too');
// ---- in the bullpen: under the windows, and you can use it ----
{
  const t = BULLPEN.things.find((x) => x.id === 'menorah');
  ok(t && t.kind === 'menorah' && JSON.stringify(t.tiles) === '[[6,2],[7,2]]', 'the bullpen has a menorah you can use');
  ok(t.tiles.every(([x, y], i) => BULLPEN.legend[BULLPEN.map[y][x]].tile === (i ? 'menorahR' : 'menorahL') && BULLPEN.legend[BULLPEN.map[y][x]].solid), 'its tiles are the two halves, and solid');
  ok(t.tiles.every(([x, y]) => BULLPEN.legend[BULLPEN.map[y - 1][x]].tile === 'window'), 'it stands under the windows');
  const walk = (x, y) => { const L = BULLPEN.legend[(BULLPEN.map[y] || '')[x]]; return !!L && !L.solid; };
  ok(walk(6, 3) && walk(7, 3) && walk(8, 2), 'there is floor to stand on beside it');
  ok(!t.copy, 'it has no words yet');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
