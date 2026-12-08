// HUNGRY HUNGRY HANUKKAH: the hidden game behind the bullpen menorah. Owned by the designer. The engine reads, never edits.
// Remade on 4 Dec as a Game Boy Color game (Jason: "remade on a Game Boy Color": full colour, smaller food, more
// steps between the stove and the party). Jason approved the look from the still on 4 Dec and the new how-to line
// the same day; he has not played it yet. Words are in COPY.hanukkah; art is ART.GBC (the room, the food, the pan,
// the plate) and the team's own sprites; the prize is ICONS.sufganiyah.
//
// Finding it: use the bullpen menorah once and the flames leap, as they always have. Use it again and this opens.
// No sign, no goal line, no skip button. Win with a drop and it opens again the same way (flare, then open): all eight with nothing dropped earns the GOLDEN sufganiyah (Jason, 7 Dec), and only then does the menorah go back to only flaring. Before 7 Dec it only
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
// 3. Each piece fries in the pan for `panBeats` first (the first one is in the pan at EAT), then Catering flips the
//    pan and it goes up. It must come down on the plate at each spot of its ROUTE, in order, then flies into a
//    teammate's mouth (the three take turns). Routes differ (Jason, 5 Dec evening: "They shouldn't all go in an
//    expected manner all the way across stopping at each plate spot"): a latke is low and skips (two or three long
//    hops, a longer skip a beat longer and a little higher); a sufganiyah is high and slow, two beats a hop, and
//    wanders (sometimes every spot, sometimes skipping one, now and then one bounce back). Every landing is on a
//    beat. A piece's shadow sits in the ring it is coming down to, and the ring blinks and then lights as it nears.
//    Each game's menu is new, made from a seed (logic-hanukkah.js makeMenu) under the rules in `gen` and `fair`;
//    ?seed=N on the address replays one.
// 4. Five set places. The plate is always at exactly one of the five spots. FLICK to move it (Jason, 5 Dec
//    evening: "I think we can use swiping but just keep the plate spots there" / "I think flick"): anywhere on the
//    page, each swipe left or right moves it ONE spot as soon as the finger has gone `flick.first` px sideways,
//    and that swipe is then spent: lift and flick again for the next spot (Jason, 7 Dec: "more like a one plate
//    at a time flick, the flick physics are too loose"). A tap does nothing.
//    A quiet row of five plate markers under the screen shows where it is (display only), lit, flashing on a
//    catch. The leader dashes in `dashSecs`; the rules count the move as made at once. Keys: 1 to 5, left / right.
//    On the beat a piece lands it bounces if the plate is at that spot, or gets there within `grace` beats.
//    Bounce: `bounce` beep, the plate dips a pixel. Miss: `splat` beep and the splat STAYS on the carpet where it
//    fell. The splats are the only miss count; a second one at the same spot sits a little to one side
//    (`splat.offsets`) so it reads as two.
// 5. A piece that reaches a mouth: that teammate hops `eatHop` pixels with the bitten shape at their mouth for a beat,
//    the next candle on the window menorah lights, from the right, with the `candle` run (one step higher each time).
// 6. Eight candles: won. Every flame blinks together for `winBeats` while the fanfare plays, then COPY.hanukkah.win,
//    'sufganiyah' is added to state.loot, and the usual loot line (COPY.chest with COPY.loot.sufganiyah).
//    Three on the carpet: over. `over` plays, COPY.hanukkah.lose, and you are back in the bullpen. Use the menorah
//    to try again, as many times as you like. Always eight to win, whatever night it is, all year.
//
// Feel: calm for four candles, then three in the air and the plate jumping back and forth, then a latke dash. A first-timer
// should lose once and win the second or third go; a clean win takes about 45 seconds from EAT. Tuned by simulation
// (test/hanukkah.test.mjs runs the bots); say what you change.

// ---- the tune, klezmerized ------------------------------------------------------------------------------------------
// Jason, 7 Dec: "The chanukah song should ROOOOCCCK though. Super exciting boss music style... is there a way to
// chiptuney klezmerize the track?" It is still the game's own tune, on the same clock (the beat is still the beat):
//   - moved from C major into D freygish (D Eb F# G A Bb C), the klezmer mode, degree for degree;
//   - long notes get a quick flick to the note above (a dreydl), the way a clarinet would play it;
//   - the bass drives in sixteenths with the octave on 1, the "and" of 2, and 4 (3 + 3 + 2, the bulgar);
//   - the chords are the mode's own (D, Gm, Cm, the flat-second Eb), not the song's;
//   - oom-pah stabs on the off-beats, kick on the bulgar, snare on the backbeat, sixteenth hats.
// The band grows with every candle (`lit` on a voice, and `lift` for the two key changes): see HHH.tune.
import { SONG } from './song.js';

const FREY = { 0: 2, 2: 1, 4: 2, 5: 2, 7: 2, 9: 1, 11: 1 };            // C major's notes -> D freygish, semitones up
const SCALE = [2, 3, 6, 7, 9, 10, 0];                                    // D Eb F# G A Bb C as pitch classes
const above = (m) => { for (let k = 1; k < 4; k++) if (SCALE.includes((m + k) % 12)) return m + k; return m + 1; };
const songLead = SONG.base.find((t) => t.id === 'lead').notes;
const KLEZ_LEAD = songLead.flatMap(([m, l]) => {
  if (m === null) return [[null, l]];
  const n = m + FREY[m % 12];
  return l >= 4 ? [[n, 1], [above(n), 1], [n, l - 2]] : [[n, l]];     // the dreydl on every long note
});
// One chord per half bar, picked to sit under what the tune is doing there: D is home, Gm and Cm are the minor
// chords of the mode, Eb is the flat second that makes it sound like a wedding, D7 turns it round.
const KLEZ_CHORDS = [
  'D', 'D', 'D+', 'Eb', 'Gm', 'Gm', 'Cm', 'Cm',
  'D', 'D', 'Gm', 'D+', 'Gm', 'D7', 'D', 'D',
  'Gm', 'Cm', 'Cm', 'D7', 'Cm', 'D7', 'D', 'Eb',
  'Gm', 'Cm', 'Cm', 'D7', 'D', 'D', 'Cm', 'D7',
];
// bass note, and the two notes of the stab
const KLEZ = { D: [38, 66, 69], 'D+': [42, 62, 66], Eb: [39, 67, 70], Gm: [43, 67, 70], Cm: [36, 63, 67], D7: [38, 66, 72] };
const KLEZ_BASS = KLEZ_CHORDS.flatMap((c) => { const r = KLEZ[c][0]; return [r + 12, r, r, r + 12, r, r, r + 12, r].map((n) => [n, 1]); });
const stab = (k) => KLEZ_CHORDS.flatMap((c) => [[null, 2], [KLEZ[c][k], 1], [null, 3], [KLEZ[c][k], 1], [null, 1]]);
const KLEZ_STAB_LO = stab(1), KLEZ_STAB_HI = stab(2);
// For the build: a steadier bass to start on (eighths, low then high), a second clarinet a third under the lead
// (two notes down the mode), and a fast run up and down each chord for the last stretch.
const KLEZ_BASS_8 = KLEZ_CHORDS.flatMap((c) => { const r = KLEZ[c][0]; return [r, r + 12, r, r + 12].map((n) => [n, 2]); });
const under = (m) => { let n = m, k = 0; while (k < 2) { n--; if (SCALE.includes(((n % 12) + 12) % 12)) k++; } return n; };
const KLEZ_THIRDS = KLEZ_LEAD.map(([m, l]) => [m === null ? null : under(m), l]);
const KLEZ_RUN = KLEZ_CHORDS.flatMap((c) => { const [r, a, b] = KLEZ[c]; const t = [r + 36, a + 12, b + 12, r + 48]; return [0, 1, 2, 3, 2, 1, 0, 1].map((i) => [t[i], 1]); });

// ---- the win ----------------------------------------------------------------------------------------------------------
// Jason, 8 Dec: "The level completion celebration music isn't big and dramatic enough". So the band stops dead and
// this plays, nine and a half beats of it, four steps to a beat on the game's own tempo:
//   a snare roll under a run up the whole mode  ->  three big chord hits  ->  a long clarinet trill over rolling toms
//   ->  the klezmer ending: the flat-second chord twice, then home. Bom, bom, BOM.
const rep = (n, f) => Array.from({ length: n }, (_, k) => f(k));
const WIN = {
  bpm: 112,
  tracks: [
    { wave: 'pulse25', vol: 0.36, cut: 0.9, notes: [[74, 1], [75, 1], [78, 1], [79, 1], [81, 1], [82, 1], [84, 1], [86, 1], [86, 3], [86, 1], [86, 4], ...rep(12, (k) => [k % 2 ? 87 : 86, 1]), [87, 2], [87, 2], [86, 6]] },
    { wave: 'pulse50', vol: 0.2, cut: 0.9, notes: [[null, 8], [81, 3], [81, 1], [81, 4], [78, 12], [79, 2], [79, 2], [81, 6]] },
    { wave: 'pulse12', vol: 0.16, cut: 0.9, notes: [[62, 1], [63, 1], [66, 1], [67, 1], [69, 1], [70, 1], [72, 1], [74, 1], [78, 3], [78, 1], [78, 4], [81, 12], [82, 2], [82, 2], [78, 6]] },
    { wave: 'triangle', vol: 0.5, cut: 0.85, notes: [[38, 8], [50, 3], [50, 1], [50, 4], ...rep(12, () => [38, 1]), [39, 2], [39, 2], [38, 6]] },
  ],
  // only when nothing was dropped: glitter over the last chord
  gold: [
    { wave: 'pulse12', vol: 0.12, cut: 0.6, notes: [[null, 32], [86, 1], [90, 1], [93, 1], [98, 1], [93, 1], [98, 1]] },
  ],
  drums: [
    [0, 'crash'], [0, 'boom'], ...rep(8, (k) => [k, 'crack']),
    [8, 'boom'], [8, 'crash'], [11, 'crack'], [12, 'boom'], [12, 'crash'],
    ...rep(12, (k) => [16 + k, 'tom']), [16, 'boom'], [20, 'boom'], [24, 'boom'], [26, 'crack'], [27, 'crack'],
    [28, 'boom'], [28, 'crack'], [30, 'boom'], [30, 'crack'],
    [32, 'boom'], [32, 'crack'], [32, 'crash'], [32, 'bigtom'],
  ],
  drumVol: 0.46,
};

export const HHH = {
  flag: 'hhh',               // live for everyone since 7 Dec. ?hhh=0 on the address switches it off (the second poke only flares).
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
  // How high an arc goes over the straight line between two points, at its middle. A latke leg longer than a beat
  // goes `grow` higher for every extra beat.
  arc: { latke: 16, sufganiyah: 46, grow: { latke: 0.5, sufganiyah: 0 } },
  // The leader: sprite top at y, under the hop they are at (the plate on their head). Starts under the first hop.
  leader: { y: 114 },
  startSpot: 0,
  dashSecs: 0.07,            // the leader's dash from one hop to another, drawn in a walk frame facing the way they went
  // The five plate markers under the screen, at the top of the panel (display only). CSS pixels: `gap` below the
  // view, `h` tall, each in a fifth of the screen's width.
  markers: { gap: 6, h: 24, flashBeats: 0.5 },
  // The flick, in CSS pixels of sideways travel before the one step it makes. One swipe, one spot, never more.
  flick: { first: 18 },
  ring: { soonBeats: 1, litBeats: 0.35 },   // a ring blinks when its piece is this close to landing, and stays lit at the end
  plate: { y: 110, dip: 1, dipBeats: 0.4 },                // ART.GBC.plate top; dips a pixel for a moment after a bounce
  // The three hungry ones, behind the table (ART.sprite(job, 'left'), only the top `rows` rows; the table hides the rest)
  team: [{ x: 119, y: 87 }, { x: 132, y: 87 }, { x: 145, y: 87 }],
  teamRows: 21,
  table: { x: 118, y: 104 },                               // ART.GBC.table top-left, drawn over the team
  mouths: [{ x: 115, y: 96 }, { x: 128, y: 96 }, { x: 141, y: 96 }],   // where a piece is eaten: x centre, y bottom
  eatHop: 2,
  biteBeats: 1,
  // The menorah as the score (Jason, 7 Dec: "It wasn't clear to me the menorah was the score"). A candle not yet lit
  // is `dark`; the next to light pulses `next`; every bite sends a spark from the eater to its candle, `sparkBeats`
  // in the air on an arc `arc` px high, and the candle lights when it lands and glows `glow` for `glowBeats`. During
  // the count all eight light up one by one (the first `sweep[0]` of it), hold (to `sweep[1]`), and go out at EAT.
  // `candle` is where a candle's wax is, measured from its flame's top-left.
  score: { dark: '#28305c', next: '#7890d8', glow: '#fff8b0', trail: ['#f8d868', '#f88018'], sparkBeats: 0.75, glowBeats: 1, arc: 16, sweep: [0.55, 0.85], candle: { dy: 4, w: 2, h: 5 } },
  // On the carpet. A missed piece falls straight down from its hop for `fallBeats`, then its splat stays.
  splat: { y: 138, fallBeats: 0.3, offsets: [[0, 0], [-11, 1], [11, 0]] },  // top of ART.GBC.splat, centred on the hop; below the leader's feet so they never hide one
  shadow: { y: 139, low: 25, high: 95 },                   // ART.GBC.shadows top row. `low` px up (on the plate) or lower: the biggest; `high` or higher: the smallest

  // ---- the numbers ----------------------------------------------------------------------------------------------
  nameBeats: 4,              // the name and the how-to line stay up this long, then the count (one entry a beat)
  need: 8,                   // candles to win
  drops: 3,                  // on the carpet and it's over
  // Beats a leg takes. pan[s]: pan to spot s. hop: spot to spot (a latke: per spot crossed). mouth[s]: spot s to a mouth.
  legs: {
    latke: { pan: [1, 1, 2], hop: 1, perSpot: true, mouth: [2, 2, 2, 1, 1] },
    sufganiyah: { pan: [2, 2, 2], hop: 2, perSpot: false, mouth: [2, 2, 2, 2, 2] },
  },
  // The routes a piece can take: the spots (0..4) it lands on, in order. First landing 0..2, last 2..4.
  routes: {
    latke: [[0, 2, 4], [1, 3], [1, 4], [0, 3], [1, 3, 4], [0, 2, 3], [2, 4], [0, 3, 4], [1, 2, 4]],
    sufganiyah: [[0, 1, 2, 3, 4], [1, 2, 3, 4], [0, 1, 3, 4], [1, 2, 1, 3, 4], [0, 2, 3, 4], [1, 3, 2, 4], [2, 3, 2, 4], [0, 1, 2, 1, 3], [1, 2, 4], [0, 2, 1, 3]],
  },
  panBeats: 2,               // beats a piece fries in the pan before it goes up
  grace: 0.3,                // beats after the bounce beat that the plate can still arrive and save it (about 0.16 s)
  winBeats: 9.5,             // every flame blinks together this long, while the fanfare plays, before the win line
  // Making a game's menu (logic-hanukkah.js makeMenu). The first piece is a teaching trip, every spot, alone; the
  // second a gentle skipping latke, alone, in the pan the moment the first is eaten. Then `pieces` in all, food and
  // route picked at random (`latke` is the chance of a latke). NEVER A LONG WAIT (Jason, 7 Dec: "sometimes the wait
  // between foods is too long"): each piece is in the pan no later than `wait` beats after the last one flying is
  // eaten, and no sooner than `gaps[k][0]` beats after the one before it went in. From piece `busyFrom` on, `crowd`
  // of the time the pick is one that shares the most beats in the air with the others. Then `spares` that only go
  // up if the candles still need them. A menu is kept only if it is fair (below) and a clean game is won between
  // beats `win` (about 21 to 51 seconds from EAT; most are 30 to 40).
  gen: {
    first: { food: 'sufganiyah', route: [0, 1, 2, 3, 4], at: 2 },
    second: { food: 'latke', routes: [[0, 2, 4], [1, 3, 4], [0, 3, 4]] },
    alone: 0,
    wait: 0,
    pieces: 8,
    gaps: [[0, 0], [0, 0], [5, 9], [4, 9], [1, 9], [1, 9], [1, 9], [1, 9]],
    latke: 0.45,
    busyFrom: 3,
    crowd: 0.7,
    slack: 3,                  // beats past a gap's range a piece may wait for a fair place
    spares: 2,
    win: [40, 95],
    busy: 1,
  },
  // Fair: never two landings on one beat; between two landings the plate never has to move more than ONE SPOT A
  // BEAT (one flick is one spot: `beatsPerStep`, after `react` seconds); no two pieces in the air ever closer than
  // `apart` px both ways; no mouth gets two within a beat.
  fair: { react: 0.1, beatsPerStep: 0.8, apart: 3 },

  // ---- the sound --------------------------------------------------------------------------------------------------
  // The Game Boy's band (see "the tune, klezmerized" above). A voice is `notes` of its own, or `drums` (steps 0-15 in a
  // bar), or one of the song's own tracks (`track`). `lit`: joins once that many candles are lit; `until`: leaves then.
  // IT INTENSIFIES WITH EVERY CANDLE (Jason, 8 Dec: "Can it intensify as you get more candles?"):
  //   0 lead, steady bass, kick and snare, eighth hats    5 UP A SEMITONE, and a second clarinet a third under
  //   1 + oom-pah stabs                                    6 the kick on every beat, with claps
  //   2 the bass starts driving (sixteenths, the bulgar)   7 UP ANOTHER SEMITONE, and a fast run over each chord
  //   3 sixteenth hats                                     8 (won)
  //   4 + the lead doubled an octave up
  // `lift` is how many semitones every note is raised once that many candles are lit.
  // While the game is open the song keeps its place and its clock; leaving the game brings the song back as it was.
  // THE DRUMS ARE THE BIG KIT (Jason, 8 Dec: "Any way to get way more impactful drums?"): `boom` and `crack` are
  // layered kick and snare (audio.js), there is a crash at the top of every four bars and a tom-and-snare fill at the
  // end of them, and every candle that lights lands with a crash of its own (`candleHit`).
  tune: [
    { notes: KLEZ_LEAD, wave: 'pulse25', up: 0, cut: 0.82, vol: 0.2 },
    { notes: KLEZ_BASS_8, wave: 'triangle', up: 0, cut: 0.8, vol: 0.3, until: 2 },
    { drums: { boom: [0, 8], kick: [6, 14], crack: [4, 12] }, vol: 0.42, until: 6 },
    { drums: { hat: [0, 2, 4, 6, 8, 10, 12, 14] }, vol: 0.3, until: 3 },
    { drums: { crash: [0] }, vol: 0.36, bars: [4, 0] },
    { drums: { bigtom: [8, 10, 11], crack: [13, 14, 15] }, vol: 0.4, bars: [4, 3] },
    { notes: KLEZ_STAB_LO, wave: 'pulse12', up: 0, cut: 0.7, vol: 0.07, lit: 1 },
    { notes: KLEZ_STAB_HI, wave: 'pulse12', up: 0, cut: 0.7, vol: 0.07, lit: 1 },
    { notes: KLEZ_BASS, wave: 'triangle', up: 0, cut: 0.8, vol: 0.3, lit: 2 },
    { drums: { hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] }, vol: 0.3, lit: 3 },
    { notes: KLEZ_LEAD, wave: 'pulse12', up: 12, cut: 0.6, vol: 0.07, lit: 4 },
    { notes: KLEZ_THIRDS, wave: 'pulse50', up: 0, cut: 0.8, vol: 0.09, lit: 5 },
    { drums: { boom: [0, 4, 8, 12], kick: [6, 14], crack: [4, 12], clap: [4, 12] }, vol: 0.44, lit: 6 },
    { notes: KLEZ_RUN, wave: 'pulse12', up: 0, cut: 0.6, vol: 0.05, lit: 7 },
  ],
  candleHit: { kind: 'crash', vol: 0.34 },
  fanfare: WIN,              // the win: see "the win" above. It replaced the little `beeps.win` run.
  lift: [0, 0, 0, 0, 0, 1, 1, 2, 2],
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
    over: { bpm: 120, wave: 'pulse50', vol: 0.3, notes: [[79, 1], [76, 1], [72, 3]] },
  },
};
