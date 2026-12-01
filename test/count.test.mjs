// The card counter: the words under the card and the rules of api/count.js (the store is faked).
import { countText } from '../public/js/logic-card.js';
import { COPY } from '../public/data/copy.js';
import handler, { count } from '../api/count.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// ---- words ----
ok(COPY.card.made === '{n} holiday cards made' && COPY.card.madeOne === '1 holiday card made', "Jason's words, as written");
ok(countText(1204) === '1,204 holiday cards made', '1,204');
ok(countText(12) === '12 holiday cards made' && countText(999) === '999 holiday cards made' && countText(1000) === '1,000 holiday cards made', 'commas only from a thousand');
ok(countText(1234567) === '1,234,567 holiday cards made', 'millions');
ok(countText(1) === '1 holiday card made', 'the first card is singular');
ok(countText('37') === '37 holiday cards made' && countText(37.9) === '37 holiday cards made', 'a number in a string, a fraction');
for (const bad of [0, -3, null, undefined, NaN, 'x', {}, Infinity]) ok(countText(bad) === '', 'no count shown for ' + String(bad));

// ---- rules ----
const store = () => {
  const db = new Map();
  const run = async (cmds) => cmds.map(([op, k, v, ...rest]) => {
    if (op === 'GET') return db.has(k) ? db.get(k) : null;
    if (op === 'INCR') { db.set(k, (Number(db.get(k)) || 0) + 1); return db.get(k); }
    if (op === 'SET') { if (rest.includes('NX') && db.has(k)) return null; db.set(k, v); return 'OK'; }
    throw new Error('unexpected ' + op);
  });
  return { db, run };
};
{
  const s = store();
  ok((await count('GET', 'a', s.run)).n === 0, 'nothing made yet reads as 0');
  const one = await count('POST', 'a', s.run);
  ok(one.n === 1 && one.counted, 'a finished card adds one');
  const again = await count('POST', 'a', s.run);
  ok(again.n === 1 && !again.counted, 'the same address straight away is not counted twice');
  const other = await count('POST', 'b', s.run);
  ok(other.n === 2 && other.counted, 'someone else is');
  ok((await count('GET', 'c', s.run)).n === 2, 'reading never adds');
  s.db.delete('hhf:wait:a');
  ok((await count('POST', 'a', s.run)).n === 3, 'after the wait the same address can make another');
  ok([...s.db.keys()].filter((k) => !k.startsWith('hhf:wait:')).join() === 'hhf:cards', 'one number is kept, and nothing about any card');
}

// ---- the function with no store behind it: 503, and the game shows nothing ----
{
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  await handler({ method: 'GET', headers: {} }, res);
  ok(res.statusCode === 503 && JSON.parse(res.body).error, 'no store: 503');
  const res2 = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  await handler({ method: 'DELETE', headers: {} }, res2);
  ok(res2.statusCode === 405, 'only GET and POST');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
