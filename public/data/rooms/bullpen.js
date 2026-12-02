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
    '=w=LR=ww==EY',
    'P....,MN.C.T',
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
    // The tree is two tiles tall: its top is painted on the wall tile above it.
    'T': { floor: 'floor', tile: 'treeTall', solid: true },
    'Y': { tile: 'treeTop', solid: true },
    // The office menorah on its side table, under the windows. room.js draws tonight's number of candles.
    'M': { floor: 'floor', tile: 'menorahL', solid: true },
    'N': { floor: 'floor', tile: 'menorahR', solid: true },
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
    // The menorah has no words yet: using it makes the flames leap (kind 'menorah'). A hidden game may open from it later.
    { id: 'menorah', kind: 'menorah', tiles: [[6, 2], [7, 2]] },
    { id: 'elevator', kind: 'exit', tiles: [[10, 1]], openTile: 'elevatorOpen', marker: 'arrow', copy: 'elevator', needs: 'concept', to: 'studio' },
    { id: 'chest1', kind: 'chest', tiles: [[0, 8]], loot: 'snowflake', openTile: 'chestOpen' },
    // The Brainstorm hovers over the meeting table. Draw ICONS.storm bobbing above these tiles until beaten.
    { id: 'brainstorm', kind: 'boss', tiles: [[8, 4], [9, 4]], fight: 'concept', marker: 'storm' },
  ],

  // The team is chosen on the team screen before this room (1 Dec; nobody is gathered in the room any more).
  // The four arrive at `start`. The two who weren't picked stand at the `bench` spots, in the order
  // state.bench lists them, and say COPY.bench[job] when used. Both spots are well away from the Brainstorm's
  // table and the elevator, so nobody left behind can catch a tap meant for either.
  // EXCEPT: if the Strategist is one of the two, he takes the first spot (it is by his whiteboard).
  start: { x: 6, y: 7, dir: 'up' },
  bench: [
    { x: 2, y: 2, dir: 'down' },   // beside the whiteboard, not in front of it
    { x: 5, y: 2, dir: 'down' },   // the other side of it (not on Got-a-sec's loop)
  ],
  partySize: 4,
  // On arrival, before the player can move: COPY.whiteboard (the Three Cons bit) then COPY.guide, as one dialogue.
  // 'you' is the leader. The Strategist speaks his lines wherever he is, on the team or on the bench.
  arrive: ['whiteboard', 'guide'],

  npcs: [
    // Walks this loop of tile corners, slower than the player. Only starts once there is a player.
    // Catches you if he reaches a tile next to you while facing you. After one encounter he sits out.
    { id: 'gotasec', kind: 'wander', sprite: 'gotasec', loop: [[1, 5], [9, 5], [9, 8], [1, 8]], encounter: 'gotasec' },
  ],
};
