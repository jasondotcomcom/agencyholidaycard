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
// 3. Catering flips the pan and a piece goes up. It must come down on the plate at each of the five hops (`hops`,
//    left to right), bouncing on from one to the next in an arc, and then it flies into a teammate's mouth (the three
//    take turns, nearest first). A latke is low and fast: one beat a hop. A sufganiyah is high and slow: two beats a
//    hop. So every bounce lands on a beat of the walking tune: a latke is 6 beats from pan to mouth, a sufganiyah 12.
// 4. The leader runs with the plate. Slide a finger anywhere, room or panel: the leader runs toward it (the whole
//    width of the touch is mapped onto the floor, so a thumb under the room steers the full span). A tap sets where
//    to run the same way. Keys: left / right held to run, 1 to 5 run to that hop.
//    On the beat a piece comes down at a hop it bounces if the plate's centre is within `catch` of the hop, or gets
//    there within `grace` beats. Bounce: `bounce` beep, the plate dips a pixel. Miss: `splat` beep and the splat
//    STAYS on the carpet where it fell. The splats are the only miss count; a second one at the same hop sits a
//    little to one side (`splat.offsets`) so it reads as two.
// 5. A piece that reaches a mouth: that teammate hops `eatHop` pixels with the bitten shape at their mouth for a beat,
//    the next candle on the window menorah lights, from the right, with the `candle` run (one step higher each time).
// 6. Eight candles: won. Every flame blinks together for `winBeats` while `win` plays, then COPY.hanukkah.win,
//    'sufganiyah' is added to state.loot, and the usual loot line (COPY.chest with COPY.loot.sufganiyah).
//    Three on the carpet: over. `over` plays, COPY.hanukkah.lose, and you are back in the bullpen. Use the menorah
//    to try again, as many times as you like. Always eight to win, whatever night it is, all year.
//
// Feel: calm for four candles, then two and three in the air and the leader running back and forth. A first-timer
// should lose once and win the second or third go; a clean win takes about 50 seconds from EAT. Tuned by simulation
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
  hops: [48, 64, 80, 96, 112],
  hopY: 110,
  // How high an arc goes over the straight line between two points, at its middle.
  arc: { latke: 18, sufganiyah: 50 },
  // The leader: sprite top at y, x is the centre of the sprite and the plate. Runs between min and max.
  leader: { y: 114, min: 42, max: 118, start: 80, speed: 96, runFrame: 0.25 },   // speed: screen pixels a beat; runFrame: beats a walk frame lasts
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
  touch: { edge: 0.06 },                                   // the outer 6% of the width at each side pins to the ends

  // ---- the numbers ----------------------------------------------------------------------------------------------
  nameBeats: 4,              // the name and the how-to line stay up this long, then the count (one entry a beat)
  need: 8,                   // candles to win
  drops: 3,                  // on the carpet and it's over
  step: { latke: 1, sufganiyah: 2 },   // beats a hop
  catch: 7,                  // the plate's centre within this many pixels of the hop: it bounces
  grace: 0.3,                // beats after the bounce beat that the plate can still arrive and save it (about 0.16 s)
  winBeats: 4,               // every flame blinks together this long before the win line
  // The menu: `at` is the beat the piece goes up, counted from EAT (beat 0). The same every game, like the old
  // handhelds, so a second go is a better go. The place in the list picks the mouth (nearest, middle, far, again).
  // Rules the tests hold it to: never two bounces on one beat; every move from one bounce to the next can be made
  // by a person who sets off 0.2 s late and stops a few pixels off, with time to spare; nothing overtakes, and no
  // two pieces ever overlap. `spare: true` only goes up if something has hit the carpet.
  menu: [
    // one at a time: two latkes to learn the five bounces, then two sufganiyot to learn the round one is slow
    { at: 0, food: 'latke' },
    { at: 10, food: 'latke' },
    { at: 20, food: 'sufganiyah' },
    { at: 36, food: 'sufganiyah' },
    // four candles lit. Two in the air, three beats apart: the plate steps left and right a hop at a time
    { at: 52, food: 'sufganiyah' },
    { at: 55, food: 'sufganiyah' },
    // three in the air, five beats apart: a bounce every beat, the plate swinging two and three hops each way
    { at: 67, food: 'sufganiyah' },
    { at: 72, food: 'sufganiyah' },
    { at: 77, food: 'sufganiyah' },   // still in the air when a clean game is won; it makes up a drop
    // only if two have hit the carpet
    { at: 91, food: 'latke', spare: true },
  ],
  // A clean game is won on beat 84 (S at 72 is eaten): 45 seconds from EAT, about 49 from the second poke.
  // Three in the air is the most there can be: a fourth would need the plate to cross the room in one beat.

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
