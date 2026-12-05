// HUNGRY HUNGRY HANUKKAH: the hidden game behind the bullpen menorah. Owned by the designer. The engine reads, never edits.
// Remade on 4 Dec as a Game Boy Color game (Jason: "remade on a Game Boy Color": full colour, smaller food, more
// steps between the stove and the party). Jason approved the look from the still on 4 Dec and the new how-to line
// the same day; he has not played it yet. Words are in COPY.hanukkah; art is ART.GBC (the room, the food, the pan,
// the plate) and the team's own sprites; the prize is ICONS.sufganiyah.
//
// Finding it: use the bullpen menorah once and the flames leap, as they always have. Use it again and this opens.
// No sign, no goal line, no skip button. Once it has been won the menorah only flares. Until Jason says go, it only
// opens at all when the address carries ?hhh=1.
//
// How it plays:
// 1. The room is swapped for a 160 x 144 Game Boy Color screen in the middle of the view, a plain dark bezel round
//    it (`screen`). On it: the office kitchenette at night. Catering frying at the stove on the left, the window
//    with the menorah on the sill (its flames are the score), the party table on the right with the three hungry
//    teammates (state.party[1..3]) behind it, and the leader (state.party[0]) on the blue carpet with a plate on
//    their head. No words and no numbers on the screen.
// 2. COPY.hanukkah.name comes up in the panel the way a fight's name does, with COPY.hanukkah.how under it, then
//    COPY.hanukkah.count, one entry a beat (3, 2, 1, EAT), big in the panel. On EAT the first latke goes up.
// 3. Each piece fries in the pan for `panBeats` first (so the first one is in the pan at EAT), then Catering flips
//    the pan and it goes up. It must come down on the plate at each of the five hops (`hops`,
//    left to right), bouncing on from one to the next in an arc, and then it flies into a teammate's mouth (the three
//    take turns, nearest first). A latke is low and fast: one beat a hop. A sufganiyah is high and slow: two beats a
//    hop. So every bounce lands on a beat of the walking tune: a latke is 6 beats from pan to mouth, a sufganiyah 12.
// 4. Five set places (Jason, 5 Dec: "think of it as still there are set places to be, just more of them"). The
//    plate is always at exactly one of the five hops. Under the screen, at the top of the panel, five big plate
//    buttons, one per hop, left to right (`buttons`); the one in use is lit and a button flashes when its hop is
//    caught. Touching down anywhere in a button's column, from the top of the screen to the bottom of the phone,
//    picks that spot at once, and sliding across the columns keeps picking. The leader dashes there in `dashSecs`,
//    but the rules count the move as made the moment the finger lands. Keys: 1 to 5, left / right one spot a press.
//    On the beat a piece comes down at a hop it bounces if the plate is at that hop, or gets there within `grace`
//    beats. Bounce: `bounce` beep, the plate dips a pixel. Miss: `splat` beep and the splat
//    STAYS on the carpet where it fell. The splats are the only miss count; a second one at the same hop sits a
//    little to one side (`splat.offsets`) so it reads as two.
// 5. A piece that reaches a mouth: that teammate hops `eatHop` pixels with the bitten shape at their mouth for a beat,
//    the next candle on the window menorah lights, from the right, with the `candle` run (one step higher each time).
// 6. Eight candles: won. Every flame blinks together for `winBeats` while `win` plays, then COPY.hanukkah.win,
//    'sufganiyah' is added to state.loot, and the usual loot line (COPY.chest with COPY.loot.sufganiyah).
//    Three on the carpet: over. `over` plays, COPY.hanukkah.lose, and you are back in the bullpen. Use the menorah
//    to try again, as many times as you like. Always eight to win, whatever night it is, all year.
//
// Feel: calm for four candles, then three in the air and the plate jumping back and forth, then a latke dash. A first-timer
// should lose once and win the second or third go; a clean win takes about 45 seconds from EAT. Tuned by simulation
// (test/hanukkah.test.mjs runs the bots); say what you change.

export const HHH = {
  flag: 'hhh',               // ?hhh=1 on the address. Without it the second poke only flares, as now.
  song: 'walk',              // the beat is the walking tune's (112 a minute, one every 0.54 s)

  // ---- the look -------------------------------------------------------------------------------------------
  // The screen sits in the middle of the 192 x 160 view; what's left round it is the bezel.
  screen: { w: 160, h: 144, x: 16, y: 8, bezel: '#1d1b29', lip: '#0c0b14' },
  // Everything below is in screen pixels (0..159, 0..143). ART.GBC.room is drawn whole at 0, 0.
  catering: { x: 0, y: 100, dir: 'right' },               // ART.sprite('catering'), frame 1 for `flipBeats` after a flip
  pan: { x: 18, y: 96 },                                   // ART.GBC.pan.rest top-left; the flip frame shares its bottom row
  burner: { x: 21, y: 99 },
  steam: { x: 19, y: 86 },
  launch: { x: 26, y: 96 },                                // where a piece goes up from: x centre, y bottom (on the pan)
  flipBeats: 0.35,
  // The five hops: x of each, and the height the food's bottom is at when it is on the plate.
  // Each has a mark on the carpet (in ART.GBC.room) and a piece's shadow sits on the mark it is coming down to.
  hops: [48, 64, 80, 96, 112],
  hopY: 110,
  // How high an arc goes over the straight line between two points, at its middle.
  arc: { latke: 18, sufganiyah: 50 },
  // The leader: sprite top at y, under the hop they are at (the plate on their head). Starts under the first hop.
  leader: { y: 114 },
  startSpot: 0,
  dashSecs: 0.07,            // the leader's dash from one hop to another, drawn in a walk frame facing the way they went
  // The five plate buttons, under the screen at the top of the panel. CSS pixels: `gap` below the screen, `h` tall
  // (at least `minH`). Columns are fifths of the screen's width; the outer two run on to the page edges.
  buttons: { gap: 6, h: 64, minH: 56, flashBeats: 0.5 },
  plate: { y: 110, dip: 1, dipBeats: 0.4 },                // ART.GBC.plate top; dips a pixel for a moment after a bounce
  // The three hungry ones, behind the table (ART.sprite(job, 'left'), only the top `rows` rows; the table hides the rest)
  team: [{ x: 119, y: 87 }, { x: 132, y: 87 }, { x: 145, y: 87 }],
  teamRows: 21,
  table: { x: 118, y: 104 },                               // ART.GBC.table top-left, drawn over the team
  mouths: [{ x: 115, y: 96 }, { x: 128, y: 96 }, { x: 141, y: 96 }],   // where a piece is eaten: x centre, y bottom
  eatHop: 2,
  biteBeats: 1,
  // On the carpet. A missed piece falls straight down from its hop for `fallBeats`, then its splat stays.
  splat: { y: 138, fallBeats: 0.3, offsets: [[0, 0], [-11, 1], [11, 0]] },  // top of ART.GBC.splat, centred on the hop; below the leader's feet so they never hide one
  shadow: { y: 139, low: 25, high: 95 },                   // ART.GBC.shadows top row. `low` px up (on the plate) or lower: the biggest; `high` or higher: the smallest

  // ---- the numbers ----------------------------------------------------------------------------------------------
  nameBeats: 4,              // the name and the how-to line stay up this long, then the count (one entry a beat)
  need: 8,                   // candles to win
  drops: 3,                  // on the carpet and it's over
  step: { latke: 1, sufganiyah: 2 },   // beats a hop
  panBeats: 2,               // beats a piece fries in the pan before it goes up
  grace: 0.3,                // beats after the bounce beat that the plate can still arrive and save it (about 0.16 s)
  winBeats: 4,               // every flame blinks together this long before the win line
  // The menu: `at` is the beat the piece goes up, counted from EAT (beat 0); it is in the pan `panBeats` before.
  // The same every game, like the old handhelds, so a second go is a better go. The place in the list picks the
  // mouth (nearest, middle, far, again). Rules the tests hold it to: never two bounces on one beat; a player who
  // reacts in a quarter of a second makes every one; nothing overtakes, and no two pieces ever overlap.
  // `spare: true` only goes up if two have hit the carpet.
  menu: [
    // one at a time. A latke that sits in the pan for two beats and comes down where the leader already is, so the
    // first trip is free; a second latke; then two sufganiyot, to learn the round one is slow
    { at: 2, food: 'latke' },
    { at: 12, food: 'latke' },
    { at: 22, food: 'sufganiyah' },
    { at: 38, food: 'sufganiyah' },
    // four candles lit. Three sufganiyot five beats apart: a bounce nearly every beat, the plate jumping back and
    // forth, three in the air at once when the third goes up
    { at: 52, food: 'sufganiyah' },
    { at: 57, food: 'sufganiyah' },
    { at: 62, food: 'sufganiyah' },
    // a breath, then a latke dash for the last candle: five hops on five beats, with a sufganiyah going up behind it
    { at: 79, food: 'latke' },
    { at: 83, food: 'sufganiyah' },   // in the pan when a clean game is won; it makes up a drop
    // only if two have hit the carpet
    { at: 93, food: 'latke', spare: true },
  ],
  // A clean game is won on beat 85 (the latke at 79 is eaten): 45.5 seconds from EAT. Three in the air is the most:
  // a fourth needs two pieces a beat apart on their last arc, and those overlap on the way into the mouths; and a
  // latke needs five beats in a row to itself, so it can't share the air with two sufganiyot.

  // ---- the sound --------------------------------------------------------------------------------------------------
  // The Game Boy plays the walking tune on two pulse voices: the lead an octave up, the bass as it is. No drums, no
  // layers. While the game is open the song keeps its place and its clock (the beat is still the beat); leaving the
  // game brings the song back as it was.
  tune: [
    { track: 'lead', wave: 'pulse50', up: 12, cut: 0.5, vol: 0.18 },
    { track: 'bass', wave: 'pulse25', up: 0, cut: 0.7, vol: 0.2 },
  ],
  // One-shots, in the shape SONG.stingers uses: [midi, steps] at `bpm`, four steps to a beat. They play over the
  // tune and do not duck it (they are short and higher).
  beeps: {
    tick: { bpm: 480, wave: 'pulse50', vol: 0.1, notes: [[96, 1]] },                          // a piece goes up off the pan
    count: { bpm: 240, wave: 'pulse50', vol: 0.28, notes: [[81, 1]] },                        // 3, 2, 1
    eat: { bpm: 240, wave: 'pulse50', vol: 0.3, notes: [[93, 3]] },                           // EAT
    bounce: { bpm: 480, wave: 'pulse50', vol: 0.3, notes: [[88, 1], [93, 1]] },               // off the plate
    splat: { bpm: 240, wave: 'pulse25', vol: 0.32, notes: [[55, 1], [50, 1], [43, 2]] },      // on the carpet
    // A candle lights: this run, moved up candleSteps[n] semitones, where n is how many were lit before it.
    candle: { bpm: 480, wave: 'pulse50', vol: 0.3, notes: [[84, 1], [88, 1], [91, 1], [96, 2]] },
    candleSteps: [0, 2, 4, 5, 7, 9, 11, 12],
    win: { bpm: 240, wave: 'pulse50', vol: 0.32, notes: [[84, 1], [88, 1], [91, 1], [96, 1], [91, 1], [96, 1], [100, 1], [103, 4]] },
    over: { bpm: 120, wave: 'pulse50', vol: 0.3, notes: [[79, 1], [76, 1], [72, 3]] },
  },
};
