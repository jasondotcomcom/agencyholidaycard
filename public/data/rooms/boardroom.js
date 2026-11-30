// The big conference room: room three, home of Consensus. Owned by the designer.
export const ROOM = {
  id: 'boardroom',
  con: 'consensus',
  w: 12,
  h: 10,
  map: [
    '############',
    '=w=vVVy=w=E=',
    'P....,.....P',
    '...ccccc....',
    '...tmmmu....',
    '...ccccc....',
    '.,..........',
    '........rr..',
    'X.......rr..',
    '....,.......',
  ],
  legend: {
    '#': { tile: 'wallTop', solid: true },
    '=': { tile: 'wall', solid: true },
    'w': { tile: 'window', solid: true },
    'v': { tile: 'scrL', solid: true },
    'V': { tile: 'scrM', solid: true },
    'y': { tile: 'scrR', solid: true },
    'E': { tile: 'elevator', solid: true },
    '.': { floor: 'floor' },
    ',': { floor: 'floor2' },
    'r': { floor: 'rug' },
    'P': { floor: 'floor', tile: 'plant', solid: true },
    'c': { floor: 'floor', tile: 'chair', solid: true },
    't': { floor: 'floor', tile: 'tableL', solid: true },
    'm': { floor: 'floor', tile: 'tableM', solid: true },
    'u': { floor: 'floor', tile: 'tableR', solid: true },
    'X': { floor: 'floor', tile: 'chest', solid: true },
  },
  start: { x: 10, y: 2, dir: 'down' },
  // Everything is dark and lit by holiday lights by now.
  lightsOut: true,

  things: [
    // The big screen shows the card so far (draw the live card on it if you can; the tiles are a blank screen).
    { id: 'screen', kind: 'read', tiles: [[3, 1], [4, 1], [5, 1], [6, 1]], copy: 'boardScreen', showsCard: true },
    { id: 'chest3', kind: 'chest', tiles: [[0, 8]], loot: 'star', openTile: 'chestOpen' },
    { id: 'committee', kind: 'boss', tiles: [[3, 4], [4, 4], [5, 4], [6, 4], [7, 4]], fight: 'committee', intro: 'consensus.intro', won: 'consensus', marker: 'eyes' },
    // Once Consensus is won the elevator leads to the ending.
    { id: 'elevator', kind: 'exit', tiles: [[10, 1]], openTile: 'elevatorOpen', marker: 'arrow', copy: 'elevator3', needs: 'consensus', to: 'ending' },
  ],
  npcs: [],
};
