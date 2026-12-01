// The studio: room two, home of Construction. Owned by the designer. Same format as bullpen.js.
// No recruits here: the party arrives from the elevator at `start`.
export const ROOM = {
  id: 'studio',
  con: 'construction',
  w: 12,
  h: 10,
  map: [
    '############',
    '=sS====bB=E=',
    'P....,......',
    '..lL....,.o.',
    '..ii........',
    '.,......pq..',
    '............',
    'Dd..tmu...X.',
    'cc..aaa....P',
    '....,.......',
  ],
  legend: {
    '#': { tile: 'wallTop', solid: true },
    '=': { tile: 'wall', solid: true },
    's': { tile: 'shelfL', solid: true },
    'S': { tile: 'shelfR', solid: true },
    'K': { tile: 'clock', solid: true },
    'b': { tile: 'backdropL', solid: true },
    'B': { tile: 'backdropR', solid: true },
    'E': { tile: 'elevator', solid: true },
    '.': { floor: 'floor' },
    ',': { floor: 'floor2' },
    'a': { floor: 'mat' },
    't': { floor: 'mat', tile: 'tableL', solid: true },
    'm': { floor: 'mat', tile: 'tableM', solid: true },
    'u': { floor: 'mat', tile: 'tableR', solid: true },
    'P': { floor: 'floor', tile: 'plant', solid: true },
    'l': { floor: 'floor', tile: 'lightL', solid: true },
    'L': { floor: 'floor', tile: 'lightR', solid: true },
    'i': { floor: 'floor', tile: 'stool', solid: true },
    'o': { floor: 'floor', tile: 'paperroll', solid: true },
    'p': { floor: 'floor', tile: 'printerL', solid: true },
    'q': { floor: 'floor', tile: 'printerR', solid: true },
    'D': { floor: 'floor', tile: 'deskPC', solid: true },
    'd': { floor: 'floor', tile: 'desk', solid: true },
    'c': { floor: 'floor', tile: 'chair', solid: true },
    'X': { floor: 'floor', tile: 'chest', solid: true },
  },
  start: { x: 10, y: 2, dir: 'down' },

  things: [
    { id: 'shelves', kind: 'read', tiles: [[1, 1], [2, 1]], copy: 'studioShelves' },
    { id: 'backdrop', kind: 'read', tiles: [[7, 1], [8, 1]], copy: 'studioBackdrop' },
    { id: 'lightbox', kind: 'read', tiles: [[2, 3], [3, 3]], copy: 'studioLightbox' },
    { id: 'stools', kind: 'read', tiles: [[2, 4], [3, 4]], copy: 'studioStools' },
    { id: 'paper', kind: 'read', tiles: [[10, 3]], copy: 'studioPaper' },
    { id: 'printer', kind: 'read', tiles: [[8, 5], [9, 5]], copy: 'studioPrinter' },
    { id: 'chest2', kind: 'chest', tiles: [[10, 7]], loot: 'ribbon', openTile: 'chestOpen' },
    // The Deadline is the big work table at the bottom of the room, so you cross the whole floor to reach it.
    // A clock icon (ICONS.clock) bobs over it until Construction is done. Using it starts Construction (a scene, not a turn battle).
    // There is no clock on the wall any more: the alarm clock over the table is the only clock in the room.
    { id: 'deadline', kind: 'boss', tiles: [[4, 7], [5, 7], [6, 7]], scene: 'construct', intro: 'construction.intro', won: 'construction', marker: 'clock' },
    { id: 'elevator', kind: 'exit', tiles: [[10, 1]], openTile: 'elevatorOpen', marker: 'arrow', copy: 'elevator2', needs: 'construction', to: 'derby' },   // the hallway (data/derby.js), which always leads on to the boardroom
  ],
  // People who stand in one place. Solid. Tap or use one to talk: their portrait (ART.portrait(id)),
  // their name COPY.people[id].name and their lines COPY.people[id].line. They never join and never move.
  people: [
    { id: 'producer', x: 4, y: 2, dir: 'down' },   // by the back wall, across the floor from the Deadline
    { id: 'intern', x: 10, y: 5, dir: 'left' },    // watching the printer
  ],
  npcs: [
    // Got-a-sec again, circling the work table. A new fight (ENEMIES.followup). When it's over he walks off: `after: 'leave'`
    // means he is gone from the room for good (no parked line), unlike the bullpen where he stays and talks.
    { id: 'followup', kind: 'wander', sprite: 'gotasec', loop: [[2, 6], [9, 6], [9, 9], [2, 9]], encounter: 'followup', after: 'leave' },
  ],
  // After Construction is won the office lights go down and the holiday lights come on.
  lightsOutAfter: 'construction',
};
