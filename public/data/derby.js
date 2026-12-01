// The Office Chair Derby: the one pure mini game. Owned by the designer. The engine reads, never edits.
// Where: the hallway between the studio and the boardroom. The studio's elevator leads here (`to: 'derby'`),
// and from here you always go on to the boardroom, whatever happens.
//
// How it plays:
// 1. You arrive. The lights are already down (Construction is done), the holiday lights are up. Your party stands by
//    the elevator. The Intern sits on a rolling chair (ART.rider('intern', 0)) beside an empty one (ART.emptyChair()).
// 2. He asks (COPY.derby.ask, his portrait, his name). Two choices, decline on the left as everywhere else:
//    COPY.derby.no / COPY.derby.yes. NOT NOW goes straight on to the boardroom. Nothing is lost.
// 3. RACE: your leader (state.party[0]) is on the empty chair. The name COPY.derby.name comes up the way a fight's name
//    does, then COPY.derby.count shows one entry per beat, and on the last one you're off.
// 4. The race. Side-on, the hallway scrolls right to left, both riders face right.
//    - Tap anywhere (or space/enter) to kick off the floor. Each kick is judged against the nearest beat with the
//      game's usual windows: a PERFECT (BATTLE_COPY.perfect pops, the usual perfect sound) is a big push, otherwise a
//      small one. Show rider frame 1 for a moment on each kick, frame 0 while coasting. The chair slows by itself.
//    - A beat ring, the same one fights use, pulses in the panel where the thumb is, and smaller at the chair's foot.
//    - You have two lanes, near and far. Swipe up or down anywhere (or the up/down keys) to change lane.
//    - Things in your lanes: ART.PROPS.mailcart and ART.PROPS.wetfloor. Hit one and the chair spins once and loses
//      most of its speed. That is all that can happen to you.
//    - The Intern rides his own lane along the wall, above yours. Nothing is ever in his way.
//    - The panel shows a track: your face and his face moving toward a small ICONS.cup at the end. No words.
// 5. The first across the finish line (the checkered TILES.finish strip, by the boardroom's double doors) wins.
//    Both chairs roll to a stop. The Intern says COPY.derby.win if you won, COPY.derby.lose if he did.
//    If you won: the victory sound, 'cup' is added to state.loot, and the usual loot line (COPY.chest with COPY.loot.cup).
//    Then on to the boardroom. Nobody can lose anything. It runs once; it can't be replayed in a run.
//
// Feel: silly and physical. About thirty seconds from GO to the line, and skill shows (changed after the first playtest,
// where every race ended in a near tie and winning didn't feel earned):
// - Careful play (kicks near the beat on most beats, dodging most things) wins by 2 to 4 chair lengths.
// - Steady every-other-beat play with a crash or two wins by about two.
// - Mashing without dodging loses by 2 to 4.
// - Steering into everything loses by more, but the Intern eases off when he's far ahead, so he is rarely more than about six lengths away.
// - Whatever happens, the Intern is over the line by 40 seconds after GO, so a very slow race still ends.
// - A crash costs about a chair length.
// Tune the numbers below by playing, and say what you changed.

export const DERBY = {
  // Jason couldn't find the timing on his phone at the battle tempo (a beat every 0.4 s). So the race runs to the
  // walking tune (a beat every 0.54 s), the window for a PERFECT is wider here than in fights, and the cue is the
  // same closing ring fights use: a ring shrinks onto the circle and touches it exactly on each beat.
  song: 'walk',              // which version of the tune plays during the race
  perfectWindow: 0.13,       // seconds either side of the beat that count as PERFECT in the race (fights use their own)
  length: 1700,              // hallway pixels (at 1x) from the start line to the finish line
  startX: 40,                // where the chairs sit at the start, in hallway pixels
  lanes: 2,                  // yours. Lane 0 is the far one (nearer the wall), lane 1 the near one.
  laneFeetY: [116, 146],     // where your chair's wheels sit, in room pixels (the room is 192 x 160)
  internFeetY: 84,           // his lane, along the wall
  startLane: 1,
  kick: { perfect: 49, good: 13 },   // speed added by a kick, pixels a second
  minGap: 0.6,               // a kick sooner than this many beats after the last one does nothing (no mashing)
  maxSpeed: 80,
  drag: 0.7,                 // speed falls by e^(-drag) each second
  crash: { keep: 0.3, spin: 0.7 },   // hit something: keep this share of your speed, spin for this many seconds
  intern: { speed: 47.5, behind: 60, ahead: 41, band: 74 },   // his pace; faster when you're ahead (up to `behind` at `band` px), slower when he's ahead (`ahead` at `band` px); past two bands ahead he goes no faster than you
  // Things in the way: hallway x of the thing's left edge, which of your lanes, and what it is.
  // Always at least 150 px between one and the next, never both lanes at once, and none in the first 200 or last 120.
  obstacles: [
    { x: 230, lane: 1, prop: 'wetfloor' },
    { x: 400, lane: 0, prop: 'mailcart' },
    { x: 570, lane: 1, prop: 'mailcart' },
    { x: 730, lane: 0, prop: 'wetfloor' },
    { x: 890, lane: 1, prop: 'wetfloor' },
    { x: 1050, lane: 1, prop: 'mailcart' },
    { x: 1220, lane: 0, prop: 'mailcart' },
    { x: 1380, lane: 1, prop: 'wetfloor' },
    { x: 1540, lane: 0, prop: 'wetfloor' },
  ],
  // The hallway is on the studio's floor, so it wears the studio's colours: every tile the hallway draws
  // (the ones named below, and the wall top and plants) is drawn as '<tile>@<skin>' (ART.ROOM_SKINS).
  skin: 'studio',
  // The hallway, as columns of 16 px. The wall is two tiles tall like a room's (TILES.wallTop over one of these),
  // then floor to the bottom. `wall` repeats along the hallway. Plants (TILES.plant) stand against the wall at the
  // columns in `plants`, behind every lane.
  wall: ['wall', 'window', 'wall', 'poster', 'wall', 'door', 'wall', 'window', 'wall', 'wall', 'poster', 'wall'],
  floor: ['floor', 'floor', 'floor2', 'floor'],   // repeats along the hallway, every row the same
  plants: [6, 19, 31, 44, 58, 71, 85, 98],
  startWall: { col: 1, tile: 'elevatorOpen' },    // the elevator you came out of
  finishWall: ['doorL', 'doorR'],                 // the boardroom's doors, on the wall above the finish line
  finishTile: 'finish',                           // the floor tile of the line itself, one column, every floor row
};
