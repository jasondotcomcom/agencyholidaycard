// The team screen and the guide, as pure rules (node-testable: no DOM, no data imports).
// Team: four slots, one of each job at most. Guide: what to do now in a room, and which taps mean the goal.

// The team the screen opens with, so one tap on the button starts the game.
export const DEFAULT_TEAM = ['copywriter', 'artdirector', 'strategist', 'technologist'];

// The team the screen opens with when someone picked who they are on the title: them in slot one, then
// the default team's others in their usual order (the default leader steps aside for a job that wasn't in it).
export function teamWithLeader(job, jobs, base = DEFAULT_TEAM) {
  if (!jobs.includes(job)) return base.slice();
  const rest = base.filter((j) => j !== job);
  return [job, ...(rest.length === base.length ? rest.slice(1) : rest)];
}

// The title's line-up: six people in a row in the 192-wide view, feet at y 122. Which one is a tap at
// view px (vx, vy) on? Generous: the whole column each stands in, from above the head to below the feet.
export const LINEUP = { x0: 18, step: 28, w: 16, feet: 122, top: 84, bottom: 142 };
export const lineupX = (i) => LINEUP.x0 + i * LINEUP.step;
export function lineupAt(vx, vy, n = 6) {
  if (!(vy >= LINEUP.top && vy < LINEUP.bottom)) return -1;
  const i = Math.round((vx - (LINEUP.x0 + LINEUP.w / 2)) / LINEUP.step);
  return i >= 0 && i < n && Math.abs(vx - (lineupX(i) + LINEUP.w / 2)) <= LINEUP.step / 2 ? i : -1;
}

// Each job's little flourish on the team screen, a small version of one of their moves. e runs 0..1 over
// FLOURISH seconds. Everything is in sprite pixels from the sprite's top-left (16 wide, 24 tall):
//   icon/ix/iy/alpha: an icon to draw over or around them;  dx/dy: where they move;
//   dir/run: face that way and run;  hold: stand dead still;  nod: bob twice as fast.
export const FLOURISH = 1.0;
export function flourish(job, e) {
  if (!(e > 0 && e < 1)) return null;
  const fade = Math.min(1, e * 6, (1 - e) * 4), pop = Math.min(1, e * 5);
  switch (job) {
    case 'copywriter':    // Red Pen: a stroke through whatever is in front of him
      return { icon: 'cut', ix: 8 - e * 16, iy: -2 + e * 14, alpha: fade, dx: e < 0.5 ? -1 : 0 };
    case 'artdirector':   // Silent Stare: eyes over her head, one slow blink, not a muscle moved
      return { icon: e > 0.5 && e < 0.62 ? null : 'eyes', ix: 0, iy: -15 - pop, alpha: fade, hold: true };
    case 'suit':          // Heals the relationship
      return { icon: 'heart', ix: 0, iy: -11 - e * 10, alpha: fade, dy: e < 0.25 ? 1 : 0 };
    case 'strategist':    // Reframe: the framework appears
      return { icon: 'crystal', ix: 0, iy: -16 - Math.sin(e * Math.PI * 3) * 1.5, alpha: fade };
    case 'technologist':  // Headphones On
      return { icon: 'phones', ix: 0, iy: -3 + Math.min(0, -(1 - e * 4) * 8), alpha: fade, nod: e > 0.25 };
    case 'ceo':           // Has A Thought... Gotta Run
      if (e < 0.4) return { icon: 'storm', ix: 2, iy: -15 - pop, alpha: Math.min(1, e * 8) };
      if (e < 0.7) return { dir: 'right', run: true, dx: ((e - 0.4) / 0.3) * 30 };
      return { dir: 'right', run: true, dx: -30 + ((e - 0.7) / 0.3) * 30 };
    default: return null;
  }
}

// Flip slot i to the previous (step -1) or next (step +1) job in `jobs`, skipping any job held by
// another slot. Returns a new slots array (unchanged if there is nowhere to flip to).
export function flipSlot(slots, i, step, jobs) {
  const out = slots.slice();
  const n = jobs.length;
  const taken = new Set(slots.filter((_, k) => k !== i));
  let at = jobs.indexOf(slots[i]);
  if (at < 0) at = step > 0 ? -1 : 0;
  for (let k = 1; k <= n; k++) {
    const j = jobs[(((at + step * k) % n) + n) % n];
    if (!taken.has(j)) { out[i] = j; return out; }
  }
  return out;
}

// Are these slots a legal team: the right size, every slot a known job, no job twice?
export const validTeam = (slots, jobs, size = 4) =>
  Array.isArray(slots) && slots.length === size && slots.every((j) => jobs.includes(j)) && new Set(slots).size === slots.length;

// The party is the slots in order (slot one is the leader); the bench is the jobs not chosen, in `jobs` order.
export function teamFromSlots(slots, jobs, benchSize = 2) {
  return { party: slots.slice(), bench: jobs.filter((j) => !slots.includes(j)).slice(0, benchSize) };
}

// Where the benched people stand: ROOM.bench spots in the order the bench lists them, except that the
// Strategist, if benched, takes the first spot (it is by his whiteboard).
export function benchSpots(spots, bench) {
  if (!spots || !spots.length) return [];
  const order = bench.includes('strategist') ? ['strategist', ...bench.filter((j) => j !== 'strategist')] : bench.slice();
  return order.slice(0, spots.length).map((job, i) => ({ job, x: spots[i].x, y: spots[i].y, dir: spots[i].dir || 'down' }));
}

// What to do now in a room: beat its Con (the boss thing), then leave (the exit).
// key: a COPY.goals key. thing: the id of the thing to go to (null if the room has none).
export function goalOf(room, cons) {
  const boss = room.things.find((t) => t.kind === 'boss');
  const exit = room.things.find((t) => t.kind === 'exit');
  if (room.con && !(cons && cons[room.con])) return { key: room.con, thing: boss ? boss.id : null };
  return { key: 'exit', thing: exit ? exit.id : null };
}

// The middle of a thing's tiles, in view px: cx (centre x) and top (y of its top row).
export function thingBox(thing, T = 16) {
  const xs = thing.tiles.map(([x]) => x), ys = thing.tiles.map(([, y]) => y);
  const x0 = Math.min(...xs) * T, x1 = (Math.max(...xs) + 1) * T, y0 = Math.min(...ys) * T, y1 = (Math.max(...ys) + 1) * T;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2 };
}

// Where a thing's marker sits (16x16, over the middle of its tiles), unbobbed. Same as the room draws it.
export function markerRect(thing, T = 16) {
  const b = thingBox(thing, T);
  return { x: b.cx - 8, y: b.y - 10, w: 16, h: 16 };
}

// The parts of the screen that mean "the goal": its tiles and its marker, in view px.
export function goalRects(thing, { T = 16, marker = !!thing.marker } = {}) {
  const rs = thing.tiles.map(([x, y]) => ({ x: x * T, y: y * T, w: T, h: T }));
  if (marker) rs.push(markerRect(thing, T));
  return rs;
}

// A tap at view px p is meant for the goal if it lands on any of its rects or within `margin` of one.
export const nearRect = (p, r, margin = 0) => p.x >= r.x - margin && p.x < r.x + r.w + margin && p.y >= r.y - margin && p.y < r.y + r.h + margin;
export const hitsGoal = (p, rects, margin = 8) => rects.some((r) => nearRect(p, r, margin));

// A person standing on tile x,y is drawn 16 wide by spriteH tall, anchored by the feet: their sprite's rect.
export const spriteRect = (x, y, T = 16, spriteH = 24) => ({ x: x * T, y: y * T - (spriteH - T), w: T, h: spriteH });

// A vertical swipe on the team screen: 'up' | 'down' | null.
export function vSwipe(dx, dy, min = 28) {
  if (Math.abs(dy) < min || Math.abs(dy) < Math.abs(dx) * 1.2) return null;
  return dy < 0 ? 'up' : 'down';
}
