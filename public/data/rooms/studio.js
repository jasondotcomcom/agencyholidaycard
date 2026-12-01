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
  // Every tile here wears this room's skin (ART.ROOM_SKINS): '<tile>@studio'.
  legend: {
    '#': { tile: 'wallTop@studio', solid: true },
    '=': { tile: 'wall@studio', solid: true },
    's': { tile: 'shelfL@studio', solid: true },
    'S': { tile: 'shelfR@studio', solid: true },
    'K': { tile: 'clock@studio', solid: true },
    'b': { tile: 'backdropL@studio', solid: true },
    'B': { tile: 'backdropR@studio', solid: true },
    'E': { tile: 'elevator@studio', solid: true },
    '.': { floor: 'floor@studio' },
    ',': { floor: 'floor2@studio' },
    'a': { floor: 'mat@studio' },
    't': { floor: 'mat@studio', tile: 'tableL@studio', solid: true },
    'm': { floor: 'mat@studio', tile: 'tableM@studio', solid: true },
    'u': { floor: 'mat@studio', tile: 'tableR@studio', solid: true },
    'P': { floor: 'floor@studio', tile: 'plant@studio', solid: true },
    'l': { floor: 'floor@studio', tile: 'lightL@studio', solid: true },
    'L': { floor: 'floor@studio', tile: 'lightR@studio', solid: true },
    'i': { floor: 'floor@studio', tile: 'stool@studio', solid: true },
    'o': { floor: 'floor@studio', tile: 'paperroll@studio', solid: true },
    'p': { floor: 'floor@studio', tile: 'printerL@studio', solid: true },
    'q': { floor: 'floor@studio', tile: 'printerR@studio', solid: true },
    'D': { floor: 'floor@studio', tile: 'deskPC@studio', solid: true },
    'd': { floor: 'floor@studio', tile: 'desk@studio', solid: true },
    'c': { floor: 'floor@studio', tile: 'chair@studio', solid: true },
    'X': { floor: 'floor@studio', tile: 'chest@studio', solid: true },
  },
  start: { x: 10, y: 2, dir: 'down' },

  things: [
    { id: 'shelves', kind: 'read', tiles: [[1, 1], [2, 1]], copy: 'studioShelves' },
    { id: 'backdrop', kind: 'read', tiles: [[7, 1], [8, 1]], copy: 'studioBackdrop' },
    { id: 'lightbox', kind: 'read', tiles: [[2, 3], [3, 3]], copy: 'studioLightbox' },
    { id: 'stools', kind: 'read', tiles: [[2, 4], [3, 4]], copy: 'studioStools' },
    { id: 'paper', kind: 'read', tiles: [[10, 3]], copy: 'studioPaper' },
    { id: 'printer', kind: 'read', tiles: [[8, 5], [9, 5]], copy: 'studioPrinter' },
    { id: 'chest2', kind: 'chest', tiles: [[10, 7]], loot: 'ribbon', openTile: 'chestOpen@studio' },
    // The Deadline is the big work table at the bottom of the room, so you cross the whole floor to reach it.
    // A clock icon (ICONS.clock) bobs over it until Construction is done. Using it starts Construction (a scene, not a turn battle).
    // There is no clock on the wall any more: the alarm clock over the table is the only clock in the room.
    { id: 'deadline', kind: 'boss', tiles: [[4, 7], [5, 7], [6, 7]], scene: 'construct', intro: 'construction.intro', won: 'construction', marker: 'clock' },
    { id: 'elevator', kind: 'exit', tiles: [[10, 1]], openTile: 'elevatorOpen@studio', marker: 'arrow', copy: 'elevator2', needs: 'construction', to: 'derby' },   // the hallway (data/derby.js), which always leads on to the boardroom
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
