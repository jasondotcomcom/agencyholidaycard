// How many holiday cards have been made. One number, kept in Redis (Upstash, over its REST API).
//   GET  /api/count  -> { n }            read it
//   POST /api/count  -> { n }            one more card was finished; returns the new total
// The cards themselves are never stored: a card still lives entirely in its link.
// Until the store's two environment variables exist this answers 503 and the game shows no count.
const KEY = process.env.COUNT_KEY || 'hhf:cards';
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const WAIT = 20;   // seconds before the same address can add another card

export async function redis(commands, fetchImpl = fetch, url = URL_, token = TOKEN) {
  const r = await fetchImpl(url.replace(/\/+$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).map((x) => x.result);
}

// The rules, apart from the plumbing, so they can be tested: who is who is only used to slow a
// single address down, and is never kept beyond WAIT seconds.
export async function count(method, who, run) {
  if (method === 'POST') {
    const [fresh] = await run([['SET', 'hhf:wait:' + who, '1', 'NX', 'EX', String(WAIT)]]);
    const [n] = await run([fresh ? ['INCR', KEY] : ['GET', KEY]]);
    return { n: Number(n) || 0, counted: !!fresh };
  }
  const [n] = await run([['GET', KEY]]);
  return { n: Number(n) || 0 };
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET' && req.method !== 'POST') { res.statusCode = 405; res.setHeader('Allow', 'GET, POST'); return res.end('{"error":"method"}'); }
  if (!URL_ || !TOKEN) { res.statusCode = 503; res.setHeader('Cache-Control', 'no-store'); return res.end('{"error":"no store"}'); }
  try {
    const who = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const out = await count(req.method, who, (c) => redis(c));
    res.statusCode = 200;
    res.setHeader('Cache-Control', req.method === 'GET' ? 'public, s-maxage=10, max-age=0' : 'no-store');
    res.end(JSON.stringify({ n: out.n }));
  } catch (e) {
    res.statusCode = 502; res.setHeader('Cache-Control', 'no-store'); res.end('{"error":"store"}');
  }
}
