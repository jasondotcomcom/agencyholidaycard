// The team screen and the guide, as pure rules (node-testable: no DOM, no data imports).
// Team: four slots, one of each job at most. Guide: what to do now in a room, and where the arrow goes.

// The team the screen opens with, so one tap on the button starts the game.
export const DEFAULT_TEAM = ['copywriter', 'artdirector', 'strategist', 'technologist'];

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
// key: a COPY.goals key. thing: the id of the thing the arrow points at (null if the room has none).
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

// The guide arrow (an icon drawn at double size, `size` view px square): over the thing, above its marker
// if it has one. If that would leave the top of the view, it goes under the thing instead, pointing up.
export const ARROW_SIZE = 32;
export function arrowRect(thing, { T = 16, hasMarker = !!thing.marker, size = ARROW_SIZE, gap = 0 } = {}) {
  const b = thingBox(thing, T);
  const top = hasMarker ? markerRect(thing, T).y : b.y;
  let y = top - size - gap, flip = false;
  // The icon has two blank rows (at double size, 4 px) above its shaft: those may leave the view.
  if (y < -4) { y = b.y + b.h + 2; flip = true; }
  return { x: Math.round(b.cx - size / 2), y: Math.round(y), w: size, h: size, flip };
}

// The parts of the screen that mean "the goal": its tiles, its marker and the arrow, in view px.
export function goalRects(thing, { T = 16, marker = !!thing.marker, arrow = null } = {}) {
  const rs = thing.tiles.map(([x, y]) => ({ x: x * T, y: y * T, w: T, h: T }));
  if (marker) rs.push(markerRect(thing, T));
  if (arrow) rs.push(arrow);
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
