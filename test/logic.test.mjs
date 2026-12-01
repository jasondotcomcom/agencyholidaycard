// Run: node test/logic.test.mjs
import {
  judgeTap, beatsAround, Sequencer, buildNoteMap, PERFECT_WINDOW,
  emptyTaste, recordTaste, tasteWinners, tasteLine, sweepLine, dealIdeas, mulberry32,
  bfs, approach, moveStep, boxHits, Trail, dirFrom, seedPath, cycle, facingCandidates,
  newRun, runAdd, runBlock, basePathOf, consNamed, copyLines,
} from '../public/js/logic.js';
import { createState, toLink, fromLink } from '../public/js/state.js';
import { enemyLands as enemyLandsRef } from '../public/js/logic.js';
import { SONG, TOTAL_STEPS } from '../public/data/song.js';
import { IDEAS, AXES } from '../public/data/ideas.js';
import { COPY } from '../public/data/copy.js';
import { ROOM } from '../public/data/rooms/bullpen.js';
import { ROOM as STUDIO } from '../public/data/rooms/studio.js';
import { ROOM as BOARD } from '../public/data/rooms/boardroom.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// ---- beat judging ----
{
  const j1 = judgeTap(10.05, 10, 10.5);
  ok(j1.perfect && j1.damage === 2 && near(j1.delta, 0.05), 'tap 50ms late is perfect');
  const j2 = judgeTap(10.45, 10, 10.5);
  ok(j2.perfect && j2.useNext && near(j2.delta, -0.05), 'tap 50ms early judged against next beat');
  const j3 = judgeTap(10.2, 10, 10.5);
  ok(!j3.perfect && j3.damage === 1, 'tap 200ms off is good');
  ok(judgeTap(10 + PERFECT_WINDOW, 10, 10.5).perfect, 'edge of window is perfect');
  ok(!judgeTap(10 + PERFECT_WINDOW + 0.001, 10, 10.5).perfect, 'just outside window is good');
  ok(judgeTap(10.25, 10, 10.5).beat === 10, 'exact midpoint goes to prev');
}
{
  const beats = [{ i: 0, t: 1 }, { i: 1, t: 1.5 }, { i: 2, t: 2 }];
  let r = beatsAround(beats, 1.6, 0.5);
  ok(r.prev.i === 1 && r.next.i === 2, 'beatsAround inside');
  r = beatsAround(beats, 2.7, 0.5);
  ok(r.prev.i === 3 && near(r.prev.t, 2.5) && r.next.i === 4 && near(r.next.t, 3), 'beatsAround extrapolates past horizon');
  r = beatsAround(beats, 0.8, 0.5);
  ok(r.prev.i === -1 && r.next.i === 0, 'beatsAround before first');
}

// ---- sequencer: steps, beats, bar-line mode switch ----
{
  const seq = new Sequencer(SONG, 0, 'walk');
  const walkStep = 60 / SONG.modes.walk.bpm / 4;
  seq.advance(walkStep * 5 + 1e-6);
  ok(seq.steps === 6 && seq.pos === 6, 'advance schedules steps up to horizon');
  seq.setMode('battle');
  const steps = [];
  seq.advance(10, (pos, time, mode) => steps.push({ pos, time, mode }));
  ok(seq.switches.length === 1 && seq.switches[0].pos % SONG.stepsPerBar === 0, 'mode switch lands on a bar line');
  ok(seq.switches[0].pos === 16, 'switch waits for the next bar (16)');
  const first = steps.find((s) => s.mode === 'battle');
  ok(first.pos === 16, 'first battle step is at the bar line');
  const before = steps.filter((s) => s.pos < 16);
  ok(before.every((s) => s.mode === 'walk'), 'walk continues until the bar line');
  // tempo after switch
  const b0 = steps.findIndex((s) => s.mode === 'battle');
  ok(near(steps[b0 + 1].time - steps[b0].time, 60 / SONG.modes.battle.bpm / 4, 1e-9), 'battle tempo after switch');
  // beats every 4 steps
  const bt = seq.beats;
  ok(bt.length > 4 && bt.every((b, i) => i === 0 || b.i === bt[i - 1].i + 1), 'beats are consecutive');
  // switch back and position is kept (no reset)
  const posBefore = seq.pos;
  seq.setMode('walk');
  seq.advance(12);
  ok(seq.switches.length === 2 && seq.switches[1].pos % 16 === 0, 'switch back lands on a bar line');
  ok(seq.pos !== 0 || posBefore === 0, 'song position kept across switches');
  // setMode to current mode cancels pending
  const s2 = new Sequencer(SONG, 0, 'walk');
  s2.setMode('battle'); s2.setMode('walk'); s2.advance(5);
  ok(s2.switches.length === 0, 'cancelled pending switch never fires');
  // resync after pause never schedules in the past
  const s3 = new Sequencer(SONG, 0, 'walk');
  s3.advance(1); s3.resync(50);
  ok(s3.next >= 50, 'resync jumps forward after a pause');
}
{
  const m = buildNoteMap([[60, 2], [null, 2], [64, 4]], 8);
  ok(m[0][0] === 60 && m[2] === undefined && m[4][0] === 64 && m[4][1] === 4, 'note map');
  for (const t of SONG.base) if (t.kind === 'tone') {
    const sets = Array.isArray(t.notes) ? [t.notes] : Object.values(t.notes);
    for (const n of sets) ok(n.reduce((a, [, l]) => a + l, 0) === TOTAL_STEPS, `track ${t.id} sums to ${TOTAL_STEPS}`);
  }
}

// ---- taste ----
{
  const t = emptyTaste(AXES);
  ok(Object.keys(t).length === 4 && t.tone.funny === 0, 'empty taste');
  recordTaste(t, { tone: 'funny', era: 'modern' }, true, AXES);
  ok(Math.floor(t.tone.funny) === 1 && Math.floor(t.era.modern) === 1, 'love adds to tagged side');
  recordTaste(t, { tone: 'funny', volume: 'loud' }, false, AXES);
  ok(Math.floor(t.tone.sincere) === 1 && Math.floor(t.volume.quiet) === 1 && t.tone.funny === 1, 'kill adds to opposite side; only the last call holds the edge');
  const w = tasteWinners(t, AXES);
  ok(w.tone === 'sincere', 'an even split goes to the most recent call');
  ok(w.era === 'modern' && tasteWinners(emptyTaste(AXES), AXES).tone === 'funny', 'no votes on an axis: first-listed side');
  {
    // Love everything and kill everything are mirror images, whatever the ideas.
    const ideas = [{ tone: 'funny', about: 'us' }, { tone: 'sincere', about: 'them' }, { tone: 'sincere', about: 'us' }, { tone: 'funny', about: 'them' }];
    const a = emptyTaste(AXES), b = emptyTaste(AXES);
    ideas.forEach((tags) => { recordTaste(a, tags, true, AXES); recordTaste(b, tags, false, AXES); });
    const wa = tasteWinners(a, AXES), wb = tasteWinners(b, AXES);
    ok(wa.tone === 'funny' && wb.tone === 'sincere' && wa.about === 'them' && wb.about === 'us', 'love-all and kill-all land on opposite sides of an even deck');
    recordTaste(a, { tone: 'sincere' }, true, AXES); recordTaste(a, { tone: 'sincere' }, true, AXES); recordTaste(a, { tone: 'funny' }, true, AXES);
    ok(tasteWinners(a, AXES).tone === 'sincere', 'the edge never outvotes a real majority');
  }
  ok(w.volume === 'quiet' && w.about === 'us', 'winners');
  const line = tasteLine(COPY.taste, { tone: { funny: 2, sincere: 0 }, era: { nostalgic: 0, modern: 1 }, volume: { loud: 1, quiet: 0 }, about: { us: 0, them: 3 } }, AXES);
  ok(line === 'Your card will be funny, modern, loud and about whoever opens it.', 'taste line: ' + line);
}

// ---- the brainstorm went all one way (said before the taste line) ----
{
  ok(sweepLine(COPY.taste, 0, 7) === COPY.taste.killedAll && !!COPY.taste.killedAll, 'sweep: all killed -> killedAll');
  ok(sweepLine(COPY.taste, 1, 0) === COPY.taste.keptAll && !!COPY.taste.keptAll, 'sweep: all kept -> keptAll');
  ok(sweepLine(COPY.taste, 3, 1) === null && sweepLine(COPY.taste, 1, 5) === null, 'sweep: mixed -> nothing');
  ok(sweepLine(COPY.taste, 0, 0) === null, 'sweep: nothing judged -> nothing');
}

// ---- deck ----
{
  for (let seed = 1; seed < 300; seed++) {
    const d = dealIdeas(IDEAS, mulberry32(seed));
    const k = d.findIndex((i) => i.always);
    if (!(k >= 0 && k < 6)) { ok(false, 'always idea in first six, seed ' + seed); break; }
    if (d.length !== IDEAS.length || new Set(d).size !== IDEAS.length) { ok(false, 'deck is a permutation'); break; }
  }
  ok(true, 'deck checks');
}

// ---- BFS / approach on the real room ----
{
  const solid = (x, y) => x < 0 || y < 0 || x >= ROOM.w || y >= ROOM.h || !!ROOM.legend[ROOM.map[y][x]].solid;
  const path = bfs(ROOM.w, ROOM.h, solid, [10, 2], [[1, 9]]);
  ok(path && path[path.length - 1][0] === 1 && path[path.length - 1][1] === 9, 'bfs reaches far corner');
  ok(path.every(([x, y]) => !solid(x, y)), 'bfs path avoids solid tiles');
  ok(path.every(([x, y], i) => { const [px, py] = i ? path[i - 1] : [10, 2]; return Math.abs(x - px) + Math.abs(y - py) === 1; }), 'bfs path is 4-connected');
  const wb = ROOM.things.find((t) => t.id === 'whiteboard');
  const plan = approach(ROOM.w, ROOM.h, solid, [10, 2], wb.tiles);
  ok(plan && plan.face === 'up' && wb.tiles.some(([x, y]) => x === plan.goal[0] && y === plan.goal[1] - 1), 'approach whiteboard from below, facing up');
  const chest = ROOM.things.find((t) => t.kind === 'chest');
  const p2 = approach(ROOM.w, ROOM.h, solid, [10, 2], chest.tiles);
  ok(p2 && Math.abs(p2.goal[0] - chest.tiles[0][0]) + Math.abs(p2.goal[1] - chest.tiles[0][1]) === 1, 'approach chest');
  ok(bfs(3, 1, (x) => x === 1, [0, 0], [[2, 0]]) === null, 'bfs returns null when walled off');
  ok(bfs(3, 1, () => false, [0, 0], [[0, 0]]).length === 0, 'already there: empty path');
}

// ---- movement / collision ----
{
  const solid = (x, y) => x < 0 || y < 0 || x >= ROOM.w || y >= ROOM.h || !!ROOM.legend[ROOM.map[y][x]].solid;
  // Walk up from (10,2) into the elevator wall: should stop.
  let p = { x: 160, y: 32 };
  for (let i = 0; i < 30; i++) p = moveStep(p.x, p.y, 'up', 1, solid);
  ok(!boxHits(p.x, p.y, solid) && p.y >= 32 - 3 - 0.01 && p.y < 32, 'stops at wall above');
  // Desk at (2,3)/(3,3): walking right along row 3 from x=0 is blocked at the desk.
  p = { x: 0, y: 48 };
  for (let i = 0; i < 40; i++) p = moveStep(p.x, p.y, 'right', 1, solid);
  ok(p.x < 32 && !boxHits(p.x, p.y, solid), "can't walk through desks");
  // Corner slide: slightly misaligned going up past a corner gets nudged into the lane.
  p = { x: 4 * 16 + 5, y: 5 * 16 }; // (4,5)+5px; above is (4,4) open? tile (5,4) is open, (4,4) '.'
  const before = p.x;
  for (let i = 0; i < 40; i++) p = moveStep(p.x, p.y, 'up', 1, solid);
  ok(!boxHits(p.x, p.y, solid), 'slide keeps box clear');
  // A wall-slide case: at (1,5) going up, 6px over toward the chair at (2,4): nudged into the lane.
  p = { x: 16 + 6, y: 5 * 16 };
  let moved = false;
  for (let i = 0; i < 30; i++) { const r = moveStep(p.x, p.y, 'up', 1, solid); moved = moved || r.moved; p = r; }
  ok(moved && p.y < 5 * 16 - 8 && Math.abs(p.x - 16) <= 2, 'nudged round the desk corner instead of sticking: ' + JSON.stringify(p));
  ok(dirFrom(5, -20) === 'up' && dirFrom(-30, 10) === 'left', 'dominant axis wins');
  void before;
}

// ---- trail ----
{
  const tr = new Trail(0, 0, 'right');
  for (let x = 1; x <= 64; x++) tr.push(x, 0, 'right');
  for (let y = 1; y <= 32; y++) tr.push(64, y, 'down');
  const a = tr.at(16), b = tr.at(48);
  ok(a.x === 64 && a.y === 16 && a.dir === 'down', 'follower 1 on the trail');
  ok(b.x === 48 && b.y === 0 && b.dir === 'right', 'follower 3 round the corner');
  const tr2 = new Trail(5, 5, 'down');
  ok(tr2.at(32).x === 5, 'short trail clamps to start');
  // trim keeps followers valid
  const tr3 = new Trail(0, 0, 'right');
  for (let x = 1; x <= 1000; x++) tr3.push(x, 0, 'right');
  ok(tr3.pts.length < 300 && tr3.at(48).x === 952, 'trail trims old points');
}

// ---- arriving: the line seeds behind the leader at each room's start ----
{
  for (const R of [ROOM, STUDIO, BOARD]) {
    const solid = (x, y) => x < 0 || y < 0 || x >= R.w || y >= R.h || !!R.legend[R.map[y][x]].solid;
    const standing = new Set([...(R.bench || []), ...(R.people || [])].map((r) => r.x + ',' + r.y));
    const blocked = (x, y) => solid(x, y) || standing.has(x + ',' + y);
    const r = R.start;
    const p = seedPath(R.w, R.h, blocked, [r.x, r.y], r.dir, 3);
    ok(p.length === 3, `${R.id}: seed path behind the start has 3 tiles`);
    ok(p.every(([x, y]) => !blocked(x, y)), `${R.id}: seed path is walkable, clear of anyone standing`);
    ok(new Set(p.map(([x, y]) => x + ',' + y)).size === 3 && !p.some(([x, y]) => x === r.x && y === r.y), `${R.id}: seed path has no repeats`);
    ok(p.every(([x, y], i) => { const [px, py] = i ? p[i - 1] : [r.x, r.y]; return Math.abs(x - px) + Math.abs(y - py) === 1; }), `${R.id}: seed path is a chain`);
  }
  // Prefers going behind: facing down from open floor, first step is up.
  const open = seedPath(5, 5, () => false, [2, 2], 'down', 3);
  ok(open[0][0] === 2 && open[0][1] === 1, 'seed path prefers behind');
  ok(seedPath(1, 1, () => false, [0, 0], 'down', 3).length === 0, 'seed path in a closet is empty');
  ok(cycle(0, -1, 6) === 5 && cycle(5, 1, 6) === 0 && cycle(2, 1, 6) === 3, 'highlight cycles');
  ok(!('recruits' in ROOM), 'the bullpen has no recruits any more (the team is chosen before it)');
}

// ---- link round trip ----
{
  const s = createState({ agency: 'SNOW & CO ✨', party: ['ceo', 'suit', 'copywriter', 'strategist'], bench: ['artdirector', 'technologist'], axes: AXES });
  s.loot.push('snowflake'); s.cons.concept = true; s.taste.tone.funny = 3;
  const link = toLink(s);
  ok(/^#c=[A-Za-z0-9_-]+$/.test(link), 'link is base64url');
  ok(JSON.stringify(fromLink(link)) === JSON.stringify(s), 'link round-trips');
  ok(JSON.stringify(fromLink('https://agencyholidaycard.com/' + link)) === JSON.stringify(s), 'link parses from full URL');
  ok(fromLink('#c=!!!') === null && fromLink('') === null, 'bad link is null');
  ok(Object.keys(s.cons).join() === 'concept,construction,consensus' && s.card && Array.isArray(s.card.tweaks), 'state cons and card');
}

// ---- lenient use ----
{
  ok(JSON.stringify(facingCandidates(64, 32, 'up')) === '[[4,1]]', 'aligned: one tile in front');
  ok(JSON.stringify(facingCandidates(70, 32, 'up')) === '[[4,1]]', '6px off: still the same column only');
  ok(JSON.stringify(facingCandidates(72, 32, 'up')) === '[[4,1],[5,1]]', 'exactly half: both columns qualify');
  ok(JSON.stringify(facingCandidates(75, 32, 'up')) === '[[5,1]]', 'more than half over: the next column');
  ok(JSON.stringify(facingCandidates(73, 32, 'down')) === '[[5,3]]', 'more over the next column: that one');
  ok(JSON.stringify(facingCandidates(32, 50, 'left')) === '[[1,3]]', 'left: row by overlap');
  ok(JSON.stringify(facingCandidates(32, 56, 'right')) === '[[3,3],[3,4]]', 'right: half over two rows, both');
}

// ---- dialogue: who 'you' ----
{
  const { Dialogue } = await import('../public/js/dialogue.js');
  let party = ['copywriter', 'suit'];
  const d = new Dialogue(() => null, () => party);
  const wb = [{ who: 'strategist', text: 'A' }, { who: 'you', text: 'B' }];
  d.open(wb); d.advance(); d.advance();
  ok(d.current.who === 'copywriter', "'you' is the leader");
  party = ['strategist', 'suit']; d.open(wb); d.advance(); d.advance();
  ok(d.current.who === 'suit', "the strategist leader: 'you' is the next member");
  party = ['strategist']; d.open(wb); d.advance(); d.advance();
  ok(d.current.who === null, "nobody else yet: no speaker");
  party = []; d.open(wb); d.advance(); d.advance();
  ok(d.current.who === null, 'no party: no speaker');
}

// ---- dialogue choices (no DOM needed for the logic) ----
{
  const { Dialogue } = await import('../public/js/dialogue.js');
  const d = new Dialogue(() => null);
  let got = 'unset';
  d.open([{ who: 'ceo', text: 'Hi', choices: [{ id: 'no', text: 'N' }, { id: 'yes', text: 'Y' }] }], { onDone: (id) => { got = id; } });
  ok(d.choosing && d.focus === 1, 'choice line: focus starts on the affirmative (right)');
  d.advance(); d.advance(); d.advance();
  ok(d.active && got === 'unset', 'taps do not move past a choice');
  d.key('left'); ok(d.focus === 0, 'left moves focus'); d.key('left'); ok(d.focus === 0, 'focus clamps');
  d.key('use'); ok(!d.active && got === 'no', 'use confirms the focused choice');
  d.open(['a', { text: 'b', choices: [{ id: 'x', text: 'X' }, { id: 'z', text: 'Z' }] }], { onDone: (id) => { got = id; } });
  ok(!d.choose('z') && d.active, 'cannot choose before the choice line');
  d.advance(); d.advance(); ok(d.choosing, 'reaches the choice line');
  ok(!d.choose('nope'), 'unknown id is ignored');
  d.choose('z'); ok(got === 'z', 'choose by id resolves with it');
  d.open(['plain'], { onDone: (id) => { got = id; } }); d.advance(); d.advance();
  ok(got === null, 'no choice resolves with null');
}

// ---- how you played (game.run) ----
{
  const r = newRun();
  ok(r.perfects === 0 && r.kept === 0 && r.killed === 0 && Array.isArray(r.blocked) && !r.blocked.length, 'newRun starts at zero');
  ok(newRun() !== r && newRun().blocked !== r.blocked, 'newRun gives a fresh object each time');
  runAdd(r, 'perfects'); runAdd(r, 'perfects'); runAdd(r, 'kept'); runAdd(r, 'killed', 3);
  ok(r.perfects === 2 && r.kept === 1 && r.killed === 3, 'runAdd counts');
  runAdd(r, 'blocked'); runAdd(r, 'nope');
  ok(Array.isArray(r.blocked) && !('nope' in r), 'runAdd ignores non-counts');
  ok(runAdd(null, 'perfects') === null && runBlock(undefined, { saved: 'dog' }) === undefined, 'a missing run is ignored');
  const b = newRun();
  runBlock(b, { saved: 'dog', tweak: null });
  runBlock(b, { saved: null, tweak: null });          // a plain drain, nothing to do with tweaks
  runBlock(b, { saved: 'legal', tweak: null });
  runBlock(b, { saved: 'dog', tweak: null });         // blocked twice: still once
  ok(b.blocked.join() === 'dog,legal', 'blocked ids once each, in order');
  runBlock(b, { saved: null, tweak: 'dog' });         // later it got through
  ok(b.blocked.join() === 'legal', 'a tweak that got through comes off the list');
  runBlock(b, { saved: null, tweak: 'pop' });
  ok(b.blocked.join() === 'legal', 'a tweak that got through is never added');
}
{
  // Against the real rules: block the dog, let the logo through, try the dog again and let it through.
  const tweaks = [], run = newRun();
  const b = { mods: { cut: false, block: false }, clock: 100, hp: 5, maxHp: 5 };
  const mvDog = { id: 'dog', drain: 10, tweak: 'dog' }, mvLogo = { id: 'logo', drain: 10, tweak: 'logo' };
  runBlock(run, enemyLandsRef(b, mvDog, true, tweaks));
  runBlock(run, enemyLandsRef(b, mvLogo, false, tweaks));
  ok(run.blocked.join() === 'dog' && tweaks.join() === 'logo', 'blocked dog, logo got through');
  runBlock(run, enemyLandsRef(b, mvLogo, true, tweaks));   // already on the card: not a fresh block
  ok(run.blocked.join() === 'dog', 'blocking a tweak already on the card does not count');
  runBlock(run, enemyLandsRef(b, mvDog, false, tweaks));
  ok(!run.blocked.length && tweaks.join() === 'logo,dog', 'never both blocked and on the card');
}
{
  ok(basePathOf('/') === '/' && basePathOf('/index.html') === '/' && basePathOf('') === '/', 'base path: root');
  ok(basePathOf('/test') === '/test' && basePathOf('/test/') === '/test' && basePathOf('/test/acme-co') === '/test', 'base path: /test and /test/<from>');
  ok(basePathOf('/testing') === '/' && basePathOf('/x/test') === '/', 'base path: only /test itself');
}

// ---- the new layouts: people are solid, the Deadline is the table, the Committee moved down a row ----
{
  const solidIn = (R) => (x, y) => x < 0 || y < 0 || x >= R.w || y >= R.h || !!(R.legend[R.map[y][x]] || {}).solid || (R.people || []).some((q) => q.x === x && q.y === y);
  const dl = STUDIO.things.find((t) => t.id === 'deadline');
  ok(dl.kind === 'boss' && dl.scene === 'construct' && dl.marker === 'clock' && JSON.stringify(dl.tiles) === '[[4,7],[5,7],[6,7]]', 'studio: the Deadline is the work table');
  ok(!STUDIO.things.some((t) => t.tiles.some(([x, y]) => x === 4 && y === 1)), 'studio: the wall tile at (4,1) is not a thing');
  ok(STUDIO.legend[STUDIO.map[1][4]].tile.split('@')[0] === 'wall', 'studio: (4,1) is plain wall, no clock tile');
  const p1 = approach(STUDIO.w, STUDIO.h, solidIn(STUDIO), [STUDIO.start.x, STUDIO.start.y], dl.tiles);
  ok(p1 && dl.tiles.some(([x, y]) => Math.abs(x - p1.goal[0]) + Math.abs(y - p1.goal[1]) === 1), 'studio: the table can be reached from the start');
  const cm = BOARD.things.find((t) => t.id === 'committee');
  ok(cm.tiles.every(([, y]) => y === 5), 'boardroom: the Committee is on row 5');
  const p2 = approach(BOARD.w, BOARD.h, solidIn(BOARD), [BOARD.start.x, BOARD.start.y], cm.tiles);
  ok(p2 && ['2,5', '8,5'].includes(p2.goal.join(',')), 'boardroom: the Committee is reached from an end of its table (' + (p2 && p2.goal) + ')');
  for (const R of [STUDIO, BOARD]) for (const q of R.people) {
    const pq = approach(R.w, R.h, solidIn(R), [R.start.x, R.start.y], [[q.x, q.y]]);
    ok(pq && solidIn(R)(q.x, q.y), `${R.id}: ${q.id} is solid and can be walked up to`);
    ok(COPY.people[q.id] && COPY.people[q.id].name && COPY.people[q.id].line.length, `${R.id}: ${q.id} has a name and a line`);
  }
}

// ---- the Cons' names fill in as the Strategist says them ----
{
  const N = COPY.cons;
  const lines = copyLines(COPY, ROOM.arrive);
  const at = lines.findIndex((l) => /concept\./i.test(l.text) && /consensus\./i.test(l.text));
  ok(at >= 0, 'the arrival dialogue has the line that names the Three Cons');
  const t = lines[at].text, pos = (w) => t.toLowerCase().indexOf(w) + w.length;
  const j = (a) => JSON.stringify(a);
  ok(j(consNamed(lines, 0, 999, N)) === '[]', 'THE THREE CONS. names none of them');
  ok(j(consNamed(lines, at, 0, N)) === '[]', 'nothing typed of the line: none');
  ok(j(consNamed(lines, at, pos('concept') - 1, N)) === '[]', 'Concep: not yet');
  ok(j(consNamed(lines, at, pos('concept'), N)) === '["concept"]', 'Concept typed: concept');
  ok(j(consNamed(lines, at, pos('construction') - 1, N)) === '["concept"]', 'Constructio: still only concept');
  ok(j(consNamed(lines, at, pos('construction'), N)) === '["concept","construction"]', 'Construction typed: two');
  ok(j(consNamed(lines, at, pos('consensus') - 1, N)) === '["concept","construction"]', 'Consensu: still two');
  ok(j(consNamed(lines, at, pos('consensus'), N)) === '["concept","construction","consensus"]', 'Consensus typed: all three');
  ok(j(consNamed(lines, at, t.length, N)) === '["concept","construction","consensus"]', 'tap to finish the line: all its names at once');
  ok(j(consNamed(lines, at + 1, 0, N)) === '["concept","construction","consensus"]', 'later lines keep earlier names');
  ok(j(consNamed(['concept construction consensus'], 0, 999, N)) === '["concept","construction","consensus"]', 'case-insensitive, plain strings');
  ok(j(consNamed(['Conceptual. Consensuses.'], 0, 999, N)) === '[]', 'a whole word only');
  ok(j(consNamed([{ text: 'Consensus, then Concept.' }], 0, 9, N)) === '["consensus"]', 'in typing order, reported in COPY.cons order');
  // No line names a Con (data changed): none while it plays, all three once it is over.
  const plain = [{ text: 'Hello.' }, { text: 'Go.' }];
  ok(j(consNamed(plain, 1, 3, N)) === '[]', 'no names in the dialogue: none while it plays');
  ok(j(consNamed(plain, 2, 0, N)) === '["concept","construction","consensus"]', 'no names: all three once it is past its last line');
  ok(j(consNamed(plain, 0, 0, N, { done: true })) === '["concept","construction","consensus"]', 'done: all three');
  ok(j(consNamed([], 0, 0, N)) === '["concept","construction","consensus"]', 'an empty dialogue: all three');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
