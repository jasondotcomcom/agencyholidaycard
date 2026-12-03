// The card: what it can be made of. Owned by the designer. ALL WORDS ARE DRAFT until Jason approves.
// The art for each piece comes from art.js: cardBg(id), cardFinish(id) (CARD_W x CARD_H rows),
// sprites for the picture, ICONS for stickers and tweaks.
//
// state.card = { bg, pic, line, finish, crooked: [stepIds placed off the beat], tweaks: [ids] }
// `line` is an index into the list CARD.lines[lineKey(state.taste)].

export const CARD_W = 160;
export const CARD_H = 112;

export const CARD = {
  steps: ['bg', 'finish', 'pic', 'line'], // the order they are placed in Construction: the frame first, the words last
  stepNames: { bg: 'BACKGROUND', pic: 'PICTURE', line: 'LINE', finish: 'FINISH' },
  // Nine backgrounds and nine pictures (plus the retired committee picture); each game offers three of each, picked by the brainstorm
  // (offerFor() in js/logic-card.js): the two that best fit your taste, and one wildcard.
  // tags: which side of a taste axis a piece fits. All names approved by Jason, 1 Dec.
  bg: [
    { id: 'night', name: 'Snowy night', tags: { era: 'nostalgic', volume: 'quiet' } },
    { id: 'candy', name: 'Red and gold', tags: { era: 'nostalgic', volume: 'loud' } },
    { id: 'paper', name: 'Plain paper', tags: { era: 'modern', volume: 'quiet' } },
    { id: 'wrap', name: 'Wrapping paper', tags: { era: 'nostalgic', volume: 'loud' } },
    { id: 'sweater', name: 'Ugly sweater', tags: { era: 'nostalgic', volume: 'loud' } },
    { id: 'fire', name: 'Fire\'s going', tags: { era: 'nostalgic', volume: 'quiet' } },
    { id: 'frost', name: 'Blue frost', tags: { era: 'modern', volume: 'quiet' } },
    { id: 'city', name: 'City lights', tags: { era: 'modern', volume: 'loud' } },
    { id: 'tinsel', name: 'Tinsel', tags: { era: 'modern', volume: 'loud' } },
  ],
  pic: [
    { id: 'team', name: 'The team', tags: { tone: 'sincere', about: 'us' } },
    { id: 'tree', name: 'Festive tree', tags: { tone: 'sincere', about: 'them' } },   // was "The office tree"; Jason's word, 1 Dec
    { id: 'storm', name: 'The brainstorm', tags: { tone: 'funny', about: 'us' } },
    { id: 'snowman', name: 'A snowman', tags: { tone: 'funny', about: 'them' } },
    { id: 'menorah', name: 'A menorah', tags: { tone: 'sincere', about: 'them' } },   // took the mug of cocoa's place; Jason's call and name, 1 Dec
    { id: 'deadline', name: 'The deadline', tags: { tone: 'funny', about: 'us' } },
    { id: 'globe', name: 'A snow globe', tags: { tone: 'sincere', about: 'us' } },
    { id: 'ginger', name: 'A gingerbread person', tags: { tone: 'funny', about: 'them' } },
    // Retired 1 Dec (Jason: you haven't met the Committee when you make the card). Never offered; kept so a card already sent with it still draws.
    { id: 'committee', name: 'The committee', tags: { tone: 'funny', about: 'us' }, retired: true },
    // Jason, 1 Dec: "I kinda wish we had a got a sec card". `opens` goes in front of whichever line is chosen
    // ("Got a sec? You're worth three boss fights."). Name and opener approved 1 Dec.
    { id: 'gotasec', name: 'The Got-a-sec guy', tags: { tone: 'funny', about: 'us' }, opens: 'Got a sec?' },
  ],
  // Nine finishes since 2 Dec, offered three a game like the backgrounds and pictures. The six new names and their tags are Jason's.
  finish: [
    { id: 'gold', name: 'Gold border', tags: { era: 'modern', volume: 'quiet' } },
    { id: 'lights', name: 'String lights', tags: { era: 'nostalgic', volume: 'loud' } },
    { id: 'ribbon', name: 'A ribbon', tags: { tone: 'sincere', era: 'modern' } },
    { id: 'cane', name: 'Candy cane stripes', tags: { volume: 'loud', era: 'nostalgic' } },
    { id: 'dreidels', name: 'Dreidels', tags: { tone: 'sincere', era: 'nostalgic' } },
    { id: 'stamp', name: 'Postage stamp edge', tags: { volume: 'quiet', era: 'nostalgic' } },
    { id: 'neon', name: 'Neon glow', tags: { volume: 'loud', era: 'modern' } },
    { id: 'snow', name: 'Pixel snow drift', tags: { volume: 'quiet', tone: 'sincere' } },
    { id: 'confetti', name: 'Confetti', tags: { tone: 'funny', volume: 'loud' } },
  ],

  // Three lines offered in Construction, chosen by taste: tone (funny|sincere) and about (us|them).
  // The card is the player's own work, from anyone (a person, a company, a family): maker's voice, always "I".
  // All twelve approved by Jason, 30 Nov. Do not add or reword a line he hasn't approved.
  lines: {
    'funny/us': ['I beat a brainstorm, a deadline and a committee for this.', 'This card survived a committee. Barely.', 'I made this instead of answering email.'],
    'funny/them': ['You\'re worth three boss fights.', 'Everyone had notes. I kept the part about you.', 'No meeting could stop this from reaching you.'],
    'sincere/us': ['Made this one myself. Thinking of you.', 'It\'s a little crooked. I meant every pixel.', 'Took my time on this one. Happy holidays.'],
    'sincere/them': ['The best part of my year was you.', 'Thank you for a year I\'d do again.', 'Wishing you a quiet inbox and a loud table.'],
  },
  signoff: 'Happy holidays from {agency}',   // {agency} is the signature (state.agency keeps its old name so old links still open)
  signoffNoName: 'Happy holidays',   // no longer shown: a skipped signature signs as COPY.card.fromDefault

  // What the Committee can do to it.
  tweaks: {
    dog: { icon: 'dog', note: 'The Chairman\'s dog is on it.' },   // Jason, 2 Dec: the CEO can be on your team, so the dog is the Chairman's
    legal: { text: '*Holiday cheer subject to approval.', note: 'Legal added a line.' },
    logo: { note: 'The holidays feel bigger.' },   // the sign-off is drawn at double size. Jason's words, 2 Dec
    pop: { icon: 'pop', note: 'It pops.' },
    // One Small Tweak's three. Notes approved 1 Dec.
    exclaim: { note: 'Now it has an exclamation mark.' },   // the line's last full stop becomes "!"
    nudge: { note: 'It moved two pixels left.' },           // the picture is drawn two pixels left
    blue: { note: 'The border is brand blue now.' },        // ART.cardFinish(id, true)
  },

  // How the look follows taste (era and volume). The renderer may use these to pick fonts/colours.
  // nostalgic: serif-ish, warm.  modern: clean, cool.  loud: more stickers and sparkle.  quiet: more space.
};

// 'funny/us' etc. Ties go to the first-listed side of each axis.
export function lineKey(taste) {
  const pick = (axis, a, b) => ((taste && taste[axis] && (taste[axis][b] || 0) > (taste[axis][a] || 0)) ? b : a);
  return pick('tone', 'funny', 'sincere') + '/' + pick('about', 'us', 'them');
}
