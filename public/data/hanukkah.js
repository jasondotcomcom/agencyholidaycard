// HUNGRY HUNGRY HANUKKAH: the hidden game behind the bullpen menorah. Owned by the designer. The engine reads, never edits.
// Rules, words and the three designer's calls were approved by Jason on 1 Dec (docs/handoff.md, "Launch"). This file
// is the look, the layout, the beeps and the numbers. Words are in COPY.hanukkah; art is ART.LCD and ICONS.sufganiyah.
//
// Finding it: use the bullpen menorah once and the flames leap, as they always have. Use it again and this opens.
// No sign, no goal line, no skip button. Once it has been won the menorah only flares. Until Jason says go, it only
// opens at all when the address carries ?hhh=1.
//
// How it plays:
// 1. The room is swapped for an old handheld LCD screen: pale grey-green glass, everything on it a dark segment,
//    and every place a segment can ever be faintly ghosted in (LCD.ghost) from the first frame.
// 2. COPY.hanukkah.name comes up the way a fight's name does, with COPY.hanukkah.how under it, then
//    COPY.hanukkah.count shows one entry per beat (3, 2, 1, EAT), and on the last one the first latke is on the shelf.
// 3. Food appears on the right end of the menorah's shelf, drops off it, bounces three times across the room and is
//    eaten. Every piece of food is in one of the eight places in `path`, and moves to the next on a beat: latkes on
//    every beat, sufganiyot on every other beat. Places 2, 4 and 6 are the bounces, one over each plate spot.
// 4. The leader (state.party[0]) holds the plate and stands at one of three spots. TAP THE SPOT to put them there:
//    the screen is three columns (`spots[i].tap`), and a tap anywhere in a column, at any height, room or panel,
//    counts. Keys: left / right step one spot, 1 2 3 go straight there. The move is instant; nothing is judged on
//    the beat. The only question, asked on the beat a piece of food arrives at a bounce, is whether the plate is there.
//    - It is: `bounce` beep, the plate dips a pixel for that beat, and the food carries on.
//    - It isn't: the food is gone, a splat shows on the carpet under that spot for `splatBeats`, the next of the three
//      marks along the top comes on, `splat` beep.
// 5. Food that reaches place 7 is at a teammate's mouth (the three take turns, top to bottom, `mouths`). For that one
//    beat the half-eaten shape shows there and the teammate hops `eatHop` pixels; the next candle's flame comes on,
//    from the right, with the `candle` run (one note higher for each candle already lit).
// 6. Eight candles: won. Every flame blinks together for `winBeats` while `win` plays, then COPY.hanukkah.win,
//    'sufganiyah' is added to state.loot, and the usual loot line (COPY.chest with COPY.loot.sufganiyah).
//    Three on the carpet: over. `over` plays, COPY.hanukkah.lose, and you are back in the bullpen. Use the menorah
//    to try again, as many times as you like. Always eight to win, whatever night it is, all year.
//
// Feel: a toy from 1982 that somebody left in a desk drawer. Calm for four candles, then two things in the air and
// it gets busy. A first-timer should lose once and win the second or third go; a win takes about 45 seconds from EAT.
// Tune the numbers below by playing, and say what you changed.

export const HHH = {
  flag: 'hhh',               // ?hhh=1 on the address. Without it the second poke only flares, as now.
  song: 'walk',              // the tick is the walking tune's beat (112 a minute, one every 0.54 s)

  // ---- the look -------------------------------------------------------------------------------------------
  lcd: {
    px: 2,                                   // one LCD pixel is this many view pixels (the view is 192 x 160)
    glass: ['#c8d1b2', '#bdc7a5'],           // the glass, top to bottom
    on: 'rgba(27,36,29,0.93)',               // a segment that is on
    ghost: 'rgba(27,36,29,0.065)',           // a segment that is off: every place anything can be, always drawn
    drop: { dx: 1, dy: 1, color: 'rgba(27,36,29,0.16)' },   // the shadow an on segment throws on the back of the glass
    // The frame: the glass sits behind a bezel. Drawn over everything, inside the view.
    bezel: { color: '#2a2d2b', width: 3, radius: 5, inner: 'rgba(20,26,20,0.28)', innerWidth: 2, shine: 'rgba(255,255,255,0.10)' },
    // The team is not redrawn. Each sprite is darkened in code: every painted pixel becomes a segment, except
    // pixels lighter than `cut` (skin, whites, pale cloth), which are cut out. The black outline always stays, so
    // each of them comes out as the line drawing the old games used, and you can still tell who is who.
    cut: 0.45,
  },

  // ---- where everything is, in view pixels ------------------------------------------------------------------
  // Sprites and ART.LCD pieces are drawn at lcd.px. x, y are the top-left unless it says otherwise.
  shelf: { x: 4, y: 46 },
  menorah: { x: 4, y: 14 },                  // its foot stands on the shelf
  floor: { x0: 4, x1: 154, y: 154 },         // ART.LCD.floor repeated: the carpet line the leader stands on
  // The plate's three spots. cx: the centre of the leader and the plate. tap: the column of the screen that picks it.
  spots: [
    { cx: 76, tap: [0, 89] },
    { cx: 102, tap: [89, 115] },
    { cx: 128, tap: [115, 192] },
  ],
  leader: { feetY: 154, dir: 'down' },       // ART.sprite(job, 'down', 0), darkened
  plate: { y: 102 },                         // top of ART.LCD.plate; it sits on the leader's head
  startSpot: 1,
  // The eight places a piece of food can be: x is the centre of its shape, y its bottom edge (the two foods are
  // different heights and both must sit on the shelf and the plate). kind 'bounce' needs the plate at `spot`.
  path: [
    { x: 64, y: 46, kind: 'shelf' },
    { x: 80, y: 80, kind: 'air' },
    { x: 76, y: 100, kind: 'bounce', spot: 0 },
    { x: 91, y: 60, kind: 'air' },
    { x: 102, y: 100, kind: 'bounce', spot: 1 },
    { x: 117, y: 60, kind: 'air' },
    { x: 128, y: 100, kind: 'bounce', spot: 2 },
    { kind: 'mouth' },                       // one of `mouths`, drawn with the Bite shape
  ],
  // The three hungry ones: state.party[1..3], ART.sprite(job, 'left', 0), darkened. Each waits behind a desk
  // (ART.LCD.desk) that hides their legs: only the top `teamRows` rows of the sprite are drawn, and the desk goes
  // straight under them. x, y: top-left of the sprite.
  team: [{ x: 158, y: 12 }, { x: 158, y: 60 }, { x: 158, y: 108 }],
  teamRows: 20,
  desk: { x: 156 },
  mouths: [{ x: 151, y: 44 }, { x: 151, y: 92 }, { x: 151, y: 140 }],   // the Bite shape, one per teammate: x centre, y bottom
  eatHop: 2,
  // A missed piece lands here (top-left of ART.LCD.splat), under the spot it missed.
  splats: [{ x: 64, y: 146 }, { x: 90, y: 146 }, { x: 116, y: 146 }],
  splatBeats: 2,
  misses: [{ x: 82, y: 8 }, { x: 107, y: 8 }, { x: 132, y: 8 }],       // the three marks along the top (ART.LCD.splat)

  // ---- the numbers ----------------------------------------------------------------------------------------------
  nameBeats: 4,              // the name and the how-to line stay up this long, then the count (one entry a beat)
  need: 8,                   // candles to win
  drops: 3,                  // on the carpet and it's over
  step: { latke: 1, sufganiyah: 2 },   // beats between moves. A piece moves on its own beats, counted from when it appeared
  grace: 0.3,                // beats after a bounce beat that the plate can still arrive and save it (about 0.16 s)
  winBeats: 4,               // every flame blinks together this long before the win line
  // What comes off the shelf, and when: `at` is the beat it appears on the shelf, counted from EAT (beat 0).
  // It is the same every game, like the old ones, so a second go is a better go. A latke is eaten 7 beats after it
  // appears and bounces at +2, +4, +6; a sufganiyah is eaten at +14 and bounces at +4, +8, +12.
  // Rules this list keeps (the tests should check them): two pieces never need different spots on the same beat,
  // and two pieces are never in the same place, so nothing ever overtakes (a latke behind a sufganiyah would have
  // to pass through it). The piece's place in the list picks the mouth: top, middle, bottom, and round again.
  menu: [
    // one at a time: learn the three bounces, then learn that the round one is slow
    { at: 0, food: 'latke' },
    { at: 8, food: 'latke' },
    { at: 16, food: 'sufganiyah' },
    { at: 31, food: 'latke' },
    // four candles lit. Two in the air, nose to tail: left left, middle middle, right right
    { at: 40, food: 'latke' },
    { at: 41, food: 'latke' },
    // a slow one out in front and a fast one chasing it: the plate goes left, middle, left, right, middle, right
    { at: 50, food: 'sufganiyah' },
    { at: 59, food: 'latke' },
    // only if something hit the carpet: two more, nose to tail, so a drop or two can still be made up
    { at: 68, food: 'latke' },
    { at: 69, food: 'latke' },
  ],
  // A clean game is won on beat 66: about 35 seconds from EAT, about 41 from the second poke.

  // ---- the sound --------------------------------------------------------------------------------------------------
  // A piezo buzzer: one square wave, one note at a time, nothing sustained. While the game is open the song keeps
  // its place and its clock (the beat is still the beat), but all that is heard of it is the tune below. No bass,
  // no drums, none of the layers. Leaving the game brings the song back as it was.
  tune: { track: 'lead', wave: 'pulse50', up: 12, cut: 0.45, vol: 0.2 },   // SONG.base's lead, an octave up, each note cut to under half its length
  // One-shots, in the shape SONG.stingers uses: [midi, steps] at `bpm`, four steps to a beat. They play over the
  // tune and do not duck it (they are short and higher).
  beeps: {
    tick: { bpm: 480, wave: 'pulse50', vol: 0.1, notes: [[96, 1]] },                          // every beat anything moves
    move: { bpm: 480, wave: 'pulse50', vol: 0.12, notes: [[84, 1]] },                         // the plate changes spot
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
