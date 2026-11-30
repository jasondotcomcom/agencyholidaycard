// The bullpen: room one, home of Concept. Owned by the designer.
// 12 wide by 10 tall. Each map character is looked up in `legend`.
// floor: tile drawn first. tile: drawn on top (optional). solid: can't be walked on.
// Things are used from a neighbouring walkable tile. Coordinates are tile x,y from top left.

export const ROOM = {
  id: 'bullpen',
  con: 'concept',
  w: 12,
  h: 10,
  map: [
    '############',
    '=w=LR=ww==E=',
    'P....,...C.T',
    '..Dd...,....',
    '..cc....tu..',
    '.,........,.',
    '..Dd..rr....',
    '..cc..rr..dD',
    'X.........cc',
    '....,......P',
  ],
  legend: {
    '#': { tile: 'wallTop', solid: true },
    '=': { tile: 'wall', solid: true },
    'w': { tile: 'window', solid: true },
    'L': { tile: 'boardL', solid: true },
    'R': { tile: 'boardR', solid: true },
    'E': { tile: 'elevator', solid: true },
    '.': { floor: 'floor' },
    ',': { floor: 'floor2' },
    'r': { floor: 'rug' },
    'P': { floor: 'floor', tile: 'plant', solid: true },
    'C': { floor: 'floor', tile: 'coffee', solid: true },
    'T': { floor: 'floor', tile: 'tree', solid: true },
    'D': { floor: 'floor', tile: 'deskPC', solid: true },
    'd': { floor: 'floor', tile: 'desk', solid: true },
    'c': { floor: 'floor', tile: 'chair', solid: true },
    't': { floor: 'floor', tile: 'tableL', solid: true },
    'u': { floor: 'floor', tile: 'tableR', solid: true },
    'X': { floor: 'floor', tile: 'chest', solid: true },
  },

  things: [
    { id: 'whiteboard', kind: 'read', tiles: [[3, 1], [4, 1]], copy: 'whiteboard' },
    { id: 'coffee', kind: 'read', tiles: [[9, 2]], copy: 'coffee' },
    { id: 'tree', kind: 'read', tiles: [[11, 2]], copy: 'tree' },
    { id: 'elevator', kind: 'exit', tiles: [[10, 1]], openTile: 'elevatorOpen', marker: 'arrow', copy: 'elevator', needs: 'concept', to: 'studio' },
    { id: 'chest1', kind: 'chest', tiles: [[0, 8]], loot: 'snowflake', openTile: 'chestOpen' },
    // The Brainstorm hovers over the meeting table. Draw ICONS.storm bobbing above these tiles until beaten.
    { id: 'brainstorm', kind: 'boss', tiles: [[8, 4], [9, 4]], fight: 'concept', marker: 'storm' },
  ],

  // No player at first. All six jobs stand around the room. The first one tapped becomes you;
  // you then walk to others and use them to add them, until the party is four. The two left
  // over stay where they are and say COPY.bench[job].
  recruits: [
    { job: 'strategist', x: 3, y: 2, dir: 'up' },
    { job: 'artdirector', x: 7, y: 2, dir: 'down' },
    { job: 'suit', x: 9, y: 3, dir: 'down' },   // not 10,3: that is the only way to the elevator, and a benched Suit walled it off
    { job: 'copywriter', x: 4, y: 4, dir: 'left' },
    { job: 'ceo', x: 11, y: 5, dir: 'left' },
    { job: 'technologist', x: 4, y: 7, dir: 'left' },
  ],
  partySize: 4,

  npcs: [
    // Walks this loop of tile corners, slower than the player. Only starts once there is a player.
    // Catches you if he reaches a tile next to you while facing you. After one encounter he sits out.
    { id: 'gotasec', kind: 'wander', sprite: 'gotasec', loop: [[1, 5], [9, 5], [9, 8], [1, 8]], encounter: 'gotasec' },
  ],
};
