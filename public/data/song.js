// The song. Owned by the designer. The engine reads, never edits.
// One original tune in C major, 16 bars, 16 steps (16th notes) per bar, loops.
// Every tone track is an array of [midi | null, lengthInSteps] that adds up to 256 steps.
// A track's notes are either one array, or { walk, battle } when the two versions differ.
// Drum tracks give step numbers (0-15) inside one bar, repeated every bar.
// Rule: the base is a complete song on its own. Layers only ever add.

const NAMES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (name) => {
  if (name === 'R') return null;
  const m = /^([A-G]#?)(\d)$/.exec(name);
  return 12 * (Number(m[2]) + 1) + NAMES[m[1]];
};
// "E5:2 G5:2 R:4" -> [[76,2],[79,2],[null,4]]   ("|" is ignored, it just marks bars)
const line = (s) => s.split(/\s+/).filter((t) => t && t !== '|').map((t) => {
  const [n, l] = t.split(':');
  return [midi(n), Number(l)];
});

// ---- the tune -------------------------------------------------------------
const LEAD = line(`
  E5:2 G5:2 C6:4 B5:2 G5:2 E5:4 |
  A5:2 C6:2 E6:4 D6:2 C6:2 A5:4 |
  F5:2 A5:2 C6:2 A5:2 F5:2 A5:2 C6:4 |
  D6:4 B5:2 G5:2 A5:2 B5:2 D6:4 |
  E6:2 D6:2 C6:4 G5:2 E5:2 G5:4 |
  A5:2 B5:2 C6:4 E6:2 C6:2 A5:4 |
  F5:2 A5:2 C6:2 F6:2 G5:2 B5:2 D6:2 G6:2 |
  E6:4 G5:2 C6:6 R:4 |
  A5:6 C6:2 F6:4 E6:2 D6:2 |
  B5:6 D6:2 G6:4 F6:2 E6:2 |
  G5:4 B5:4 E6:4 D6:2 B5:2 |
  C6:6 B5:2 A5:8 |
  A5:2 A5:2 C6:2 A5:2 F6:4 E6:2 D6:2 |
  B5:2 B5:2 D6:2 B5:2 G6:4 F6:2 D6:2 |
  E6:4 D6:2 C6:2 G5:4 C6:4 |
  D6:2 E6:2 D6:2 B5:2 G5:4 B5:2 D6:2
`).map(([m, l]) => [m === null ? null : m - 12, l]);

// One chord per half bar (32 of them).
const CHORDS = [
  'C', 'C', 'Am', 'Am', 'F', 'F', 'G', 'G',
  'C', 'C', 'Am', 'Am', 'F', 'G', 'C', 'C',
  'F', 'F', 'G', 'G', 'Em', 'Em', 'Am', 'Am',
  'F', 'F', 'G', 'G', 'C', 'C', 'G', 'G',
];
// root, third, fifth as semitones above C
const TONES = { C: [0, 4, 7], Am: [9, 12, 16], F: [5, 9, 12], G: [7, 11, 14], Em: [4, 7, 11] };

const perChord = (fn) => CHORDS.flatMap((c) => fn(TONES[c]));
const C2 = 36, C3 = 48, C4 = 60;

const BASS_WALK = perChord(([r, , f]) => [[C2 + r, 4], [C2 + f, 2], [C3 + r, 2]]);
const BASS_BATTLE = perChord(([r]) => [[C2 + r, 2], [C3 + r, 2], [C2 + r, 2], [C3 + r, 2]]);
const ARP_WALK = perChord(([r, t, f]) => [[C4 + r, 2], [C4 + t, 2], [C4 + f, 2], [C4 + t, 2]]);
const ARP_BATTLE = perChord(([r, t, f]) => [r, t, f, r + 12, f, t, r, t].map((n) => [C4 + n, 1]));

// ---- layers ---------------------------------------------------------------
// Concept: the lead gets a partner underneath. Each note is the nearest note of the bar's chord
// at least a third below the lead, so the pair always agrees with the bass.
const chordAt = (step) => TONES[CHORDS[Math.floor(step / 8)]].map((n) => n % 12);
const HARMONY = (() => {
  let step = 0;
  return LEAD.map(([m, l]) => {
    const tones = chordAt(step);
    step += l;
    if (m === null) return [null, l];
    let h = m - 3;
    while (!tones.includes(h % 12)) h--;
    return [h, l];
  });
})();

// The card: a chime on every chord, two octaves up, and sleigh bells.
const CHIME = perChord(([r]) => [[C4 + 24 + r, 2], [null, 6]]);

// Construction: a slow answering line underneath.
const COUNTER = line(`
  G4:8 C5:8 | E4:8 A4:8 | F4:8 A4:4 C5:4 | G4:8 B4:4 D5:4 |
  G4:8 C5:8 | A4:8 E5:8 | A4:8 B4:8 | C5:12 R:4 |
  C5:8 A4:8 | D5:8 B4:8 | B4:8 G4:8 | A4:12 R:4 |
  C5:8 A4:8 | D5:8 B4:8 | C5:8 E5:8 | D5:8 B4:8
`).map(([m, l]) => [m === null ? null : m - 12, l]);

export const SONG = {
  stepsPerBar: 16,
  bars: 16,
  modes: { walk: { bpm: 112 }, battle: { bpm: 148 } },

  // Four voices, like the old cartridges. Always playing.
  base: [
    { id: 'lead', kind: 'tone', wave: 'pulse25', vol: 0.5, notes: LEAD },
    { id: 'arp', kind: 'tone', wave: 'pulse12', vol: 0.16, notes: { walk: ARP_WALK, battle: ARP_BATTLE } },
    { id: 'bass', kind: 'tone', wave: 'triangle', vol: 0.6, notes: { walk: BASS_WALK, battle: BASS_BATTLE } },
    {
      id: 'drums', kind: 'drums', vol: 0.5,
      pattern: {
        walk: { kick: [0, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
        battle: { kick: [0, 6, 8, 14], snare: [4, 12], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
      },
    },
  ],

  // Three unlock during play, one per Con, in this order. The fourth, 'card', only plays on the finished card.
  // Each is a list of extra tracks.
  layers: {
    concept: { label: 'harmony', tracks: [{ id: 'harmony', kind: 'tone', wave: 'pulse50', vol: 0.28, notes: HARMONY }] },
    construction: { label: 'countermelody', tracks: [{ id: 'counter', kind: 'tone', wave: 'saw', vol: 0.22, notes: COUNTER }] },
    consensus: { label: 'big drums', tracks: [{ id: 'bigdrums', kind: 'drums', vol: 0.6, pattern: { walk: { clap: [4, 12], tom: [14, 15] }, battle: { clap: [4, 12], tom: [10, 11, 14, 15] } } }] },
    card: {
      label: 'bells',
      tracks: [
        { id: 'chime', kind: 'tone', wave: 'sine', vol: 0.3, notes: CHIME },
        { id: 'sleigh', kind: 'drums', vol: 0.3, pattern: { walk: { bell: [0, 4, 8, 12] }, battle: { bell: [0, 2, 4, 6, 8, 10, 12, 14] } } },
      ],
    },
  },
  layerOrder: ['concept', 'construction', 'consensus', 'card'],

  // Short one-shots. Play over the song (duck the lead a little), except victory, which replaces it until done.
  stingers: {
    victory: { bpm: 150, tracks: [
      { wave: 'pulse25', vol: 0.5, notes: line('C5:2 E5:2 G5:2 C6:4 D6:2 B5:2 C6:8') },
      { wave: 'triangle', vol: 0.6, notes: line('C3:10 G3:4 C3:8') },
    ] },
    chest: { bpm: 150, tracks: [{ wave: 'pulse25', vol: 0.4, notes: line('G5:1 C6:1 E6:1 G6:3') }] },
    encounter: { bpm: 150, tracks: [{ wave: 'pulse50', vol: 0.4, notes: line('C5:1 R:1 C5:1 R:1 F#5:4') }] },
    perfect: { bpm: 150, tracks: [{ wave: 'pulse12', vol: 0.3, notes: line('C6:1 G6:2') }] },
    good: { bpm: 150, tracks: [{ wave: 'pulse12', vol: 0.25, notes: line('C6:2') }] },
    unlock: { bpm: 120, tracks: [{ wave: 'pulse50', vol: 0.4, notes: line('C5:2 G5:2 E6:4') }] },
  },
};

// The step a track should be at, for checks and tests.
export const TOTAL_STEPS = SONG.stepsPerBar * SONG.bars;
