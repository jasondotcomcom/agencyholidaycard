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
    '............',
    '...ccccc....',
    '...tmmmu....',
    '...ccccc....',
    '.,..........',
    'X........rK.',
    '....,....rr.',
  ],
  // Every tile here wears this room's skin (ART.ROOM_SKINS): '<tile>@board'.
  legend: {
    '#': { tile: 'wallTop@board', solid: true },
    '=': { tile: 'wall@board', solid: true },
    'w': { tile: 'window@board', solid: true },
    'v': { tile: 'scrL@board', solid: true },
    'V': { tile: 'scrM@board', solid: true },
    'y': { tile: 'scrR@board', solid: true },
    'E': { tile: 'elevator@board', solid: true },
    '.': { floor: 'floor@board' },
    ',': { floor: 'floor2@board' },
    'r': { floor: 'rug@board' },
    'P': { floor: 'floor@board', tile: 'plant@board', solid: true },
    'c': { floor: 'floor@board', tile: 'chair@board', solid: true },
    't': { floor: 'floor@board', tile: 'tableL@board', solid: true },
    'm': { floor: 'floor@board', tile: 'tableM@board', solid: true },
    'u': { floor: 'floor@board', tile: 'tableR@board', solid: true },
    'X': { floor: 'floor@board', tile: 'chest@board', solid: true },
    'K': { floor: 'rug@board', tile: 'cart@board', solid: true },
  },
  start: { x: 10, y: 2, dir: 'down' },
  // Everything is dark and lit by holiday lights by now.
  lightsOut: true,

  things: [
    // The big screen shows the card so far (draw the live card on it if you can; the tiles are a blank screen).
    { id: 'screen', kind: 'read', tiles: [[3, 1], [4, 1], [5, 1], [6, 1]], copy: 'boardScreen', showsCard: true },
    { id: 'cart', kind: 'read', tiles: [[10, 8]], copy: 'boardCart' },
    { id: 'chest3', kind: 'chest', tiles: [[0, 8]], loot: 'star', openTile: 'chestOpen@board' },
    // The only ways in to the Committee are the floor tiles at the two ends of its table: 2,5 and 8,5.
    { id: 'committee', kind: 'boss', tiles: [[3, 5], [4, 5], [5, 5], [6, 5], [7, 5]], fight: 'committee', intro: 'consensus.intro', won: 'consensus', marker: 'eyes' },
    // Once Consensus is won the elevator leads to the ending.
    { id: 'elevator', kind: 'exit', tiles: [[10, 1]], openTile: 'elevatorOpen@board', marker: 'arrow', copy: 'elevator3', needs: 'consensus', to: 'ending' },
  ],
  // People who stand in one place (same rules as the studio's).
  people: [
    { id: 'it', x: 1, y: 2, dir: 'right' },        // by the big screen, clear of the door and of the Hold's path
    { id: 'catering', x: 9, y: 8, dir: 'down' },   // guarding the cart
  ],
  npcs: [
    // The Calendar Hold: a floating calendar page that circles the table past both ways in to the Committee.
    // ART.sprite('hold') is hand-drawn (the same from every side, frame 1 bobs a pixel). ENEMIES.hold is its fight.
    // If the Hold's clock runs out, the Committee fight starts with ENEMIES.hold.penalty.minutes less. Win, or dodge it, and nothing is lost.
    // It starts at the far corner from the elevator so you see it coming.
    // `after: 'leave'`: once fought, win or lose, it is gone.
    // `until: 'consensus'`: it is also gone the moment that Con is earned, so it can't jump you on the way out, when its penalty means nothing.
    { id: 'hold', kind: 'wander', sprite: 'hold', loop: [[2, 7], [2, 3], [8, 3], [8, 7]], encounter: 'hold', after: 'leave', until: 'consensus' },
  ],
};
