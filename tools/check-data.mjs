// Checks the designer's data against the rulebook. Run: node tools/check-data.mjs
import { SONG, TOTAL_STEPS } from '../public/data/song.js';
import { ROOM as BULLPEN } from '../public/data/rooms/bullpen.js';
import { ROOM as STUDIO } from '../public/data/rooms/studio.js';
import { ROOM as BOARD } from '../public/data/rooms/boardroom.js';
import * as ART from '../public/data/art.js';
import { COPY } from '../public/data/copy.js';
import { IDEAS, AXES } from '../public/data/ideas.js';
import { ENEMIES } from '../public/data/battles.js';
const at = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), COPY);
let bad = 0; const fail = (m) => { bad++; console.log('FAIL', m); };
const sum = (n) => n.reduce((a, [, l]) => a + l, 0);
const chk = (t, where) => { if (t.kind === 'drums') return; const sets = Array.isArray(t.notes) ? { all: t.notes } : t.notes;
  for (const [k, n] of Object.entries(sets)) { if (sum(n) !== TOTAL_STEPS) fail(`${where}.${t.id}.${k} is ${sum(n)} steps, want ${TOTAL_STEPS}`);
    for (const [m] of n) if (m !== null && (m < 24 || m > 100)) fail(`${where}.${t.id} note ${m} out of range`); } };
SONG.base.forEach((t) => chk(t, 'base'));
for (const [k, L] of Object.entries(SONG.layers)) L.tracks.forEach((t) => chk(t, k));
let open = 0;
for (const ROOM of [BULLPEN, STUDIO, BOARD]) {
if (ROOM.map.length !== ROOM.h) fail('room height');
ROOM.map.forEach((r, y) => { if (r.length !== ROOM.w) fail(`room row ${y} is ${r.length} wide`);
  for (const ch of r) { const L = ROOM.legend[ch]; if (!L) fail(`no legend for ${ch}`); else for (const id of [L.floor, L.tile]) if (id && !ART.TILES[id]) fail(`no tile ${id}`); } });
const solid = (x, y) => x < 0 || y < 0 || x >= ROOM.w || y >= ROOM.h || !!ROOM.legend[ROOM.map[y][x]].solid;
for (const r of ROOM.recruits || []) if (solid(r.x, r.y)) fail('recruit on solid ' + r.job);
for (const b of ROOM.bench || []) { if (solid(b.x, b.y)) fail(ROOM.id + ' bench spot on solid'); if (b.x === ROOM.start.x && b.y === ROOM.start.y) fail('bench spot on the start');
  for (const t of ROOM.things) if ((t.kind === 'boss' || t.kind === 'exit') && t.tiles.some(([x, y]) => Math.abs(x - b.x) + Math.abs(y - b.y) <= 2)) fail(`${ROOM.id}: a bench spot is too near ${t.id}`); }
for (const k of ROOM.arrive || []) if (!COPY[k]) fail('no copy ' + k);
if (ROOM.start && solid(ROOM.start.x, ROOM.start.y)) fail(ROOM.id + ' start is solid');
for (const t of ROOM.things) { if (t.copy && !COPY[t.copy]) fail(`no copy ${t.copy}`); if (t.loot && !ART.ICONS[t.loot]) fail('no loot icon ' + t.loot); if (t.loot && !COPY.loot[t.loot]) fail('no loot name ' + t.loot); if (t.openTile && !ART.TILES[t.openTile]) fail('no openTile');
  if (!t.tiles.some(([x, y]) => [[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => !solid(x + a, y + b)))) fail(`${t.id} can't be reached`); }
const stand = new Set([...(ROOM.people || []), ...(ROOM.bench || [])].map((q) => q.x + ',' + q.y));
for (const q of ROOM.people || []) { if (solid(q.x, q.y)) fail(`${q.id} stands on solid`); if (!ART.PEOPLE.includes(q.id)) fail('no art for ' + q.id); const c = COPY.people && COPY.people[q.id]; if (!c || !c.name || !Array.isArray(c.line)) fail('no words for ' + q.id);
  if (q.x === ROOM.start.x && q.y === ROOM.start.y) fail(q.id + ' stands on the start'); }
for (const t of ROOM.things) if (t.marker && !ART.ICONS[t.marker]) fail('no marker icon ' + t.marker);
// every wanderer: its fight exists, and its whole loop is open floor that no standing person is on
for (const n of ROOM.npcs) if (n.kind === 'wander') { const E = ENEMIES[n.encounter]; if (!E) fail('no enemy ' + n.encounter); else { for (const pth of [E.open, ...(E.win || []), ...(E.timeout || [])]) if (!at(pth)) fail(`no copy ${pth}`); }
  for (let i = 0; i < n.loop.length; i++) { let [x, y] = n.loop[i]; const [tx, ty] = n.loop[(i + 1) % n.loop.length]; if (x !== tx && y !== ty) fail(`${n.id} loop has a diagonal`);
    do { if (solid(x, y)) fail(`${n.id} loop blocked at ${x},${y}`); if (stand.has(x + ',' + y)) fail(`${n.id} loop walks through someone at ${x},${y}`); if (x === tx && y === ty) break; x += Math.sign(tx - x); y += Math.sign(ty - y); } while (true); } }
for (const n of ROOM.npcs) { if (n.loop) for (const [x, y] of n.loop) if (solid(x, y)) fail(`npc loop corner ${x},${y} solid`); if (n.x !== undefined && solid(n.x, n.y)) fail(`${n.id} stands on solid`); }
// loop edges walkable
const g = ROOM.npcs.find((n) => n.loop); if (g) for (let i = 0; i < g.loop.length; i++) { let [x, y] = g.loop[i]; const [tx, ty] = g.loop[(i + 1) % g.loop.length];
  while (x !== tx || y !== ty) { x += Math.sign(tx - x); y += Math.sign(ty - y); if (solid(x, y)) fail(`loop blocked at ${x},${y}`); } }
// everything walkable is connected to start
const seen = new Set(); const q = [[ROOM.start.x, ROOM.start.y]]; while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || solid(x, y)) continue; seen.add(k); q.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]); }
open = 0; for (let y = 0; y < ROOM.h; y++) for (let x = 0; x < ROOM.w; x++) if (!solid(x, y)) { open++; if (!seen.has(x + ',' + y)) fail(`unreachable floor ${x},${y}`); }
}
const pal = ART.PALETTE; const rowsOk = (rows, w, h, name) => { if (rows.length !== h) fail(`${name} has ${rows.length} rows`); rows.forEach((r, i) => { if (r.length !== w) fail(`${name} row ${i} is ${r.length} wide`); for (const ch of r) if (!(ch in pal)) fail(`${name} uses unknown colour ${ch}`); }); };
for (const [id, rows] of Object.entries(ART.TILES)) rowsOk(rows, 16, 16, 'tile ' + id);
for (const [id, rows] of Object.entries(ART.ICONS)) rowsOk(rows, 16, 16, 'icon ' + id);
for (const id of [...ART.JOBS, 'gotasec', ...ART.PEOPLE, 'hold']) for (const d of ['down', 'up', 'left', 'right']) for (const f of [0, 1]) rowsOk(ART.sprite(id, d, f), 16, 24, `sprite ${id} ${d} ${f}`);
for (const id of [...ART.JOBS, 'gotasec', ...ART.PEOPLE, 'hold']) rowsOk(ART.portrait(id), 32, 32, 'portrait ' + id);
for (const [id, b] of Object.entries(ART.BIG)) b.frames.forEach((f, i) => rowsOk(f, b.w, b.h, `big ${id} ${i}`));
for (const j of ART.JOBS) { if (!COPY.jobs[j]) fail('no job copy ' + j); if (!COPY.bench[j]) fail('no bench copy ' + j); }
for (const i of IDEAS) for (const [a, v] of Object.entries(i.tags)) if (!AXES[a] || !AXES[a].includes(v)) fail('bad tag ' + i.text);
// Nobody left standing in a room may wall off a thing: with every recruit and parked person treated
// as solid (worse than any real bench), each thing still needs a neighbour tile you can walk to.
{
  const rooms = [BULLPEN, STUDIO, BOARD];
  for (const R of rooms) {
    const people = new Set([...(R.recruits || []), ...(R.bench || []), ...(R.people || [])].map((r) => r.x + ',' + r.y));
    const sol = (x, y) => x < 0 || y < 0 || x >= R.w || y >= R.h || !!(R.legend[R.map[y][x]] || {}).solid || people.has(x + ',' + y);
    const comps = new Map(); let id = 0;
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      if (sol(x, y) || comps.has(x + ',' + y)) continue;
      id++; const q = [[x, y]]; comps.set(x + ',' + y, id); let n = 0;
      while (q.length) { const [cx, cy] = q.pop(); n++; for (const [a, b] of [[1,0],[-1,0],[0,1],[0,-1]]) { const k = (cx + a) + ',' + (cy + b); if (!sol(cx + a, cy + b) && !comps.has(k)) { comps.set(k, id); q.push([cx + a, cy + b]); } } }
      comps.set('size' + id, n);
    }
    let main = 1; for (let i = 1; i <= id; i++) if (comps.get('size' + i) > comps.get('size' + main)) main = i;
    for (const t of R.things || []) {
      const ok = t.tiles.some(([x, y]) => [[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => comps.get((x + a) + ',' + (y + b)) === main));
      if (!ok) fail(`${R.id}: ${t.id} is walled off by someone standing in the way`);
    }
  }
}
{ const hold = BOARD.npcs.find((n) => n.id === 'hold'); const on = new Set(); if (hold) for (let i = 0; i < hold.loop.length; i++) { let [x, y] = hold.loop[i]; const [tx, ty] = hold.loop[(i + 1) % hold.loop.length]; while (x !== tx || y !== ty) { on.add(x + ',' + y); x += Math.sign(tx - x); y += Math.sign(ty - y); } }
  for (const k of ['2,5', '8,5']) if (!on.has(k)) fail('the Hold does not pass the way in at ' + k); }
{ const { DERBY } = await import('../public/data/derby.js'); const D = COPY.derby;
  for (const k of ['name', 'ask', 'yes', 'no', 'count', 'win', 'lose']) if (!D || !D[k]) fail('no derby copy ' + k);
  if (!ART.ICONS.cup || !COPY.loot.cup) fail('no cup');
  for (const id of [...ART.JOBS, 'intern']) for (const f of [0, 1]) rowsOk(ART.rider(id, f), ART.RIDER_W, ART.RIDER_H, `rider ${id} ${f}`);
  rowsOk(ART.emptyChair(), ART.RIDER_W, ART.RIDER_H, 'empty chair');
  for (const [id, p] of Object.entries(ART.PROPS)) rowsOk(p.rows, p.w, p.h, 'prop ' + id);
  for (const t of [...DERBY.wall, ...DERBY.floor, ...DERBY.finishWall, DERBY.finishTile, DERBY.startWall.tile]) if (!ART.TILES[t]) fail('derby: no tile ' + t);
  if (DERBY.skin) for (const t of [...DERBY.wall, ...DERBY.floor, ...DERBY.finishWall, DERBY.finishTile, DERBY.startWall.tile, 'wallTop', 'plant']) if (!ART.TILES[t + '@' + DERBY.skin]) fail('derby: no skinned tile ' + t);
  let last = null; for (const o of DERBY.obstacles) { if (!ART.PROPS[o.prop]) fail('derby: no prop ' + o.prop); if (o.lane < 0 || o.lane >= DERBY.lanes) fail('derby: bad lane');
    if (o.x < DERBY.startX + 160 || o.x > DERBY.length - 120) fail('derby: obstacle too near an end at ' + o.x); if (last !== null && o.x - last < 150) fail('derby: obstacles too close at ' + o.x); last = o.x; }
  if (STUDIO.things.find((t) => t.kind === 'exit').to !== 'derby') fail('the studio should lead to the derby'); }
for (const k of ['title', 'you', 'go']) if (!COPY.team || !COPY.team[k]) fail('no team copy ' + k);
for (const k of ['concept', 'construction', 'consensus', 'exit']) if (!COPY.goals || !COPY.goals[k]) fail('no goal ' + k);
for (const k of ['flipUp', 'flipDown', 'arrow']) if (!ART.ICONS[k]) fail('no icon ' + k);
console.log(bad ? `${bad} problems` : `data ok: ${open} walkable tiles, ${IDEAS.length} ideas, ${TOTAL_STEPS} steps`);
process.exit(bad ? 1 : 0);
