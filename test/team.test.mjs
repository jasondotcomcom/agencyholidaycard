// Run: node test/team.test.mjs
// The team screen's rules (flipping, party and bench) and the guide's (goal, markers, which taps mean the goal).
import {
  DEFAULT_TEAM, flipSlot, validTeam, teamFromSlots, benchSpots, goalOf, thingBox, markerRect,
  goalRects, hitsGoal, nearRect, spriteRect, vSwipe, teamWithLeader, lineupAt, lineupX, LINEUP, flourish, FLOURISH,
} from '../public/js/logic-team.js';
import { mulberry32 } from '../public/js/logic.js';
import * as ART from '../public/data/art.js';
import { COPY } from '../public/data/copy.js';
import { ROOM as BULLPEN } from '../public/data/rooms/bullpen.js';
import { ROOM as STUDIO } from '../public/data/rooms/studio.js';
import { ROOM as BOARD } from '../public/data/rooms/boardroom.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const JOBS = ART.JOBS;
const T = 16, VIEW_H = 160, VIEW_W = 192;

// ---- the default team ----
ok(eq(DEFAULT_TEAM, ['copywriter', 'artdirector', 'strategist', 'technologist']), 'default team: copywriter, art director, strategist, technologist');
ok(validTeam(DEFAULT_TEAM, JOBS), 'the default team is a legal team');

// ---- flipping ----
{
  // jobs: copywriter, artdirector, suit, strategist, technologist, ceo
  const s = DEFAULT_TEAM;
  ok(eq(flipSlot(s, 0, 1, JOBS), ['suit', 'artdirector', 'strategist', 'technologist']), 'next from copywriter skips the art director (held) to the suit');
  ok(eq(flipSlot(s, 0, -1, JOBS), ['ceo', 'artdirector', 'strategist', 'technologist']), 'previous from copywriter wraps to the CEO');
  ok(eq(flipSlot(s, 3, 1, JOBS), ['copywriter', 'artdirector', 'strategist', 'ceo']), 'next from technologist is the CEO');
  ok(eq(flipSlot(s, 2, -1, JOBS), ['copywriter', 'artdirector', 'suit', 'technologist']), 'previous from strategist is the suit');
  ok(eq(flipSlot(s, 1, -1, JOBS), ['copywriter', 'ceo', 'strategist', 'technologist']), 'previous from the art director skips the copywriter (held), wraps to the CEO');
  // With two free jobs, a slot cycles through its own job and the two free ones only.
  let t = s.slice(); const seen = new Set();
  for (let k = 0; k < 6; k++) { t = flipSlot(t, 0, 1, JOBS); seen.add(t[0]); }
  ok(eq([...seen].sort(), ['ceo', 'copywriter', 'suit']), 'a slot flips through its own job and the two free ones (%s)'.replace('%s', [...seen]));
  ok(eq(flipSlot(flipSlot(s, 2, 1, JOBS), 2, -1, JOBS), s), 'next then previous comes back');
  ok(eq(s, DEFAULT_TEAM), 'flipping does not change the slots it was given');
  // A full set of six in six slots: nowhere to flip.
  ok(eq(flipSlot(JOBS, 0, 1, JOBS), JOBS), 'nowhere free: the slot stays');
  // Random flips never make a duplicate, never lose a slot.
  const rng = mulberry32(7); let u = DEFAULT_TEAM.slice(), dup = 0;
  for (let k = 0; k < 5000; k++) { u = flipSlot(u, Math.floor(rng() * 4), rng() < 0.5 ? -1 : 1, JOBS); if (!validTeam(u, JOBS)) dup++; }
  ok(dup === 0, '5000 random flips: always four different jobs (%d bad)'.replace('%d', dup));
  // Every one of the 360 ordered teams can be reached by flips alone.
  const reach = new Set([DEFAULT_TEAM.join()]), q = [DEFAULT_TEAM];
  while (q.length) { const c = q.pop(); for (let i = 0; i < 4; i++) for (const st of [-1, 1]) { const n = flipSlot(c, i, st, JOBS); if (!reach.has(n.join())) { reach.add(n.join()); q.push(n); } } }
  ok(reach.size === 360, 'every ordered team of four is reachable by flipping (%d of 360)'.replace('%d', reach.size));
}

// ---- party and bench from the slots ----
{
  const r = teamFromSlots(DEFAULT_TEAM, JOBS);
  ok(eq(r.party, DEFAULT_TEAM) && eq(r.bench, ['suit', 'ceo']), 'default: party in slot order, bench the other two in JOBS order');
  const r2 = teamFromSlots(['ceo', 'suit', 'copywriter', 'artdirector'], JOBS);
  ok(eq(r2.party, ['ceo', 'suit', 'copywriter', 'artdirector']) && r2.party[0] === 'ceo', 'slot one first: the leader');
  ok(eq(r2.bench, ['strategist', 'technologist']), 'bench in JOBS order');
  const r3 = teamFromSlots(['technologist', 'strategist', 'ceo', 'suit'], JOBS);
  ok(eq(r3.bench, ['copywriter', 'artdirector']), 'bench in JOBS order whatever the slots');
}

// ---- where the bench stands ----
{
  const sp = BULLPEN.bench;
  ok(Array.isArray(sp) && sp.length === 2, 'the bullpen has two bench spots');
  const a = benchSpots(sp, ['suit', 'ceo']);
  ok(eq(a.map((q) => [q.job, q.x, q.y]), [['suit', sp[0].x, sp[0].y], ['ceo', sp[1].x, sp[1].y]]), 'bench order: first job, first spot');
  const b = benchSpots(sp, ['suit', 'strategist']);
  ok(b[0].job === 'strategist' && b[0].x === sp[0].x && b[0].y === sp[0].y && b[1].job === 'suit', 'the Strategist takes the first spot (by his whiteboard) when benched');
  const c = benchSpots(sp, ['strategist', 'ceo']);
  ok(c[0].job === 'strategist' && c[1].job === 'ceo', 'the Strategist first stays first');
  ok(eq(benchSpots(undefined, ['suit', 'ceo']), []) && eq(benchSpots(STUDIO.bench, ['suit']), []), 'a room without bench spots: nobody stands');
  ok(a.every((q) => q.dir === 'down'), 'bench people face the way the data says');
}

// ---- the goal and its marker ----
const noCons = { concept: false, construction: false, consensus: false };
{
  const cases = [
    [BULLPEN, 'concept', 'brainstorm'], [STUDIO, 'construction', 'deadline'], [BOARD, 'consensus', 'committee'],
  ];
  for (const [R, con, boss] of cases) {
    const before = goalOf(R, noCons);
    ok(before.key === con && before.thing === boss && COPY.goals[before.key], `${R.id}: before ${con}, the goal is ${boss} ("${COPY.goals[con]}")`);
    const after = goalOf(R, { ...noCons, [con]: true });
    ok(after.key === 'exit' && after.thing === 'elevator', `${R.id}: after ${con}, the goal is the elevator ("${COPY.goals.exit}")`);
    // Other Cons don't matter, only the room's own.
    const other = Object.fromEntries(Object.keys(noCons).map((k) => [k, k !== con]));
    ok(goalOf(R, other).thing === boss, `${R.id}: other Cons won, its own not: still ${boss}`);
  }
  ok(COPY.goals.concept === 'BRAVE THE BRAINSTORM' && COPY.goals.exit === 'TAKE THE ELEVATOR', 'goal words come from COPY.goals');
}
{
  // Every goal thing has its own small marker, centred over its tiles, inside the view. No big arrow.
  for (const R of [BULLPEN, STUDIO, BOARD]) {
    for (const g of [goalOf(R, noCons), goalOf(R, { [R.con]: true })]) {
      const t = R.things.find((q) => q.id === g.thing), m = markerRect(t), b = thingBox(t);
      ok(t.marker && m.w === 16 && m.h === 16 && Math.abs(m.x + 8 - b.cx) < 1 && m.y === b.y - 10 && m.x >= 0 && m.x + m.w <= VIEW_W,
        `${R.id}: the ${t.id} has its ${t.marker} marker over its middle`);
    }
  }
  ok(BULLPEN.things.find((t) => t.id === 'elevator').marker === 'arrow', 'the elevator keeps its small arrow marker');
}

// ---- taps near the goal go to the goal; people only on their own sprite ----
{
  const storm = BULLPEN.things.find((t) => t.id === 'brainstorm');
  const rects = goalRects(storm, { marker: true });
  ok(rects.length === storm.tiles.length + 1, 'the goal is its tiles and its marker, nothing else');
  ok(hitsGoal({ x: 8 * T + 8, y: 4 * T + 8 }, rects), 'a tap on the table is the goal');
  ok(hitsGoal({ x: 9 * T + 4, y: 3 * T + 2 }, rects), 'a tap on the storm marker is the goal');
  ok(!hitsGoal({ x: 9 * T, y: 3 * T + 6 - 24 }, rects), 'well above the storm marker (where the old big arrow was) is not the goal');
  ok(eq(goalRects(storm, { marker: false }).length, storm.tiles.length), 'no marker showing: just its tiles');
  ok(hitsGoal({ x: 10 * T + 6, y: 4 * T + 8 }, rects) && hitsGoal({ x: 8 * T + 8, y: 5 * T + 6 }, rects), 'within half a tile of the table is the goal');
  ok(!hitsGoal({ x: 6 * T + 8, y: 6 * T + 8 }, rects), 'two tiles away is not the goal');
  // Nobody on the bench is anywhere near a goal (before or after the Con), so no tap meant for one can reach them.
  for (const R of [BULLPEN, STUDIO, BOARD]) {
    const standing = [...(R.bench || []), ...(R.people || [])];
    for (const g of [goalOf(R, noCons), goalOf(R, { [R.con]: true })]) {
      const t = R.things.find((q) => q.id === g.thing);
      const rs = goalRects(t, { marker: !!t.marker });
      const near = standing.filter((q) => rs.some((r) => { const s = spriteRect(q.x, q.y); return nearRect({ x: s.x + 8, y: s.y + 12 }, r, 8); }));
      ok(!near.length, `${R.id}: nobody standing has the middle of their sprite within half a tile of the ${t.id} (${near.map((q) => q.id || q.x + ',' + q.y)})`);
    }
  }
  const s = spriteRect(3, 2);
  ok(eq(s, { x: 48, y: 24, w: 16, h: 24 }), 'a person on 3,2: sprite from y 24 (head) to 48 (feet)');
}

// ---- vertical swipes ----
ok(vSwipe(2, -40) === 'up' && vSwipe(-3, 50) === 'down', 'vertical swipes');
ok(vSwipe(40, 30) === null && vSwipe(0, 10) === null, 'sideways or short: no swipe');

// ---- the title: "Which one's you?" ----
ok(COPY.start === "Which one's you?" && COPY.pickYou === COPY.start, "the title's blinking line is the approved one");
for (const job of ART.JOBS) {
  const t = teamWithLeader(job, ART.JOBS);
  ok(t[0] === job && validTeam(t, ART.JOBS), job + ' leads a legal team of four: ' + t);
  ok(t.slice(1).every((j) => DEFAULT_TEAM.includes(j)), job + ': the other three come from the default team');
}
ok(teamWithLeader('copywriter', ART.JOBS).join() === DEFAULT_TEAM.join(), 'picking the default leader gives the default team');
ok(teamWithLeader('strategist', ART.JOBS).join() === 'strategist,copywriter,artdirector,technologist', 'someone from the default team moves to the front, the rest keep their order');
ok(teamWithLeader('ceo', ART.JOBS).join() === 'ceo,artdirector,strategist,technologist', 'someone new takes the leader\'s place');
ok(teamWithLeader('intern', ART.JOBS).join() === DEFAULT_TEAM.join(), 'not a job: the default team');
ART.JOBS.forEach((job, i) => {
  const cx = lineupX(i) + LINEUP.w / 2;
  ok(lineupAt(cx, 110) === i && lineupAt(cx - 13, 90) === i && lineupAt(cx + 13, 138) === i, 'a tap on or near ' + job + ' picks them');
});
ok(lineupAt(96, 60) === -1 && lineupAt(96, 150) === -1, 'above the heads (the title) or below the feet: nobody');
ok(lineupAt(2, 110) === -1 && lineupAt(190, 110) === -1 && lineupAt(-40, 110) === -1 && lineupAt(NaN, NaN) === -1, 'off either end of the row: nobody');
{ let n = 0; for (let x = 0; x < 192; x++) if (lineupAt(x, 110) >= 0) n++; ok(n >= 6 * 26, 'nearly the whole row is tappable (' + n + ' of 192 px)'); }
ok(lineupX(5) + LINEUP.w <= 192 - 12, 'the row fits the view');

// ---- the team screen's flourishes ----
for (const job of ART.JOBS) {
  ok(flourish(job, 0) === null && flourish(job, 1) === null && flourish(job, -1) === null && flourish(job, 2) === null && flourish(job, NaN) === null, job + ': nothing before it starts or after it ends');
  let seen = 0, okAll = true;
  for (let e = 0.02; e < 1; e += 0.02) {
    const f = flourish(job, e);
    if (!f) { okAll = false; continue; }
    seen++;
    if (f.icon && !ART.ICONS[f.icon]) okAll = false;
    if (f.alpha != null && !(f.alpha >= 0 && f.alpha <= 1)) okAll = false;
    if (Math.abs(f.dx || 0) > 30 || Math.abs(f.dy || 0) > 4) okAll = false;
    if (f.icon && !(f.iy >= -26 && f.iy <= 16 && Math.abs(f.ix) <= 10)) okAll = false;
  }
  ok(okAll && seen > 40, job + ' has a flourish, drawn with icons that exist, staying near them');
}
ok(flourish('intern', 0.5) === null, 'no flourish for a job that is not one');
ok(new Set(ART.JOBS.map((j) => { const f = flourish(j, 0.2); return f.icon; })).size === 6, 'six different flourishes');
ok(flourish('ceo', 0.5).run && flourish('ceo', 0.69).dx > 25 && flourish('ceo', 0.71).dx < -25 && Math.abs(flourish('ceo', 0.99).dx) < 2, 'the CEO has a thought, runs off one side and comes back from the other');
ok(flourish('artdirector', 0.3).hold && flourish('artdirector', 0.56).icon === null && flourish('artdirector', 0.7).icon === 'eyes', 'the Art Director stares, with one blink');
ok(FLOURISH > 0.5 && FLOURISH <= 1.2, 'a flourish is about a second');
ok(ART.ICONS.floppy && ART.ICONS.floppy.length === 16 && ART.ICONS.floppy.every((r) => r.length === 16 && [...r].every((ch) => ch in ART.PALETTE)), 'the floppy disk is a 16x16 icon in the palette');
ok(ART.ICONS.phones && ART.ICONS.phones.length === 16 && ART.ICONS.phones.every((r) => r.length === 16 && [...r].every((ch) => ch in ART.PALETTE)), 'so are the headphones');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
