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
  bg: [{ id: 'night', name: 'Snowy night' }, { id: 'candy', name: 'Red and gold' }, { id: 'paper', name: 'Plain paper' }],
  pic: [{ id: 'team', name: 'The team' }, { id: 'tree', name: 'The office tree' }, { id: 'storm', name: 'The brainstorm' }],
  finish: [{ id: 'gold', name: 'Gold border' }, { id: 'lights', name: 'String lights' }, { id: 'ribbon', name: 'A ribbon' }],

  // Three lines offered in Construction, chosen by taste: tone (funny|sincere) and about (us|them).
  lines: {
    'funny/us': ['We made a card. It took nine meetings.', 'Six weeks, four rounds, one card.', 'Our best work this year was getting this approved.'],
    'funny/them': ['You survived another year of our emails.', 'Everyone approved this card. Enjoy it anyway.', 'No brief. No deadline. No notes.'],
    'sincere/us': ['From all of us, with all we\'ve got.', 'We love what we do. Mostly who we do it with.', 'Same team, another year. Lucky us.'],
    'sincere/them': ['Thank you for a year we\'d do again.', 'The best part of our year was you.', 'Wishing you a quiet inbox and a loud table.'],
  },
  signoff: 'Happy holidays from {agency}',
  signoffNoName: 'Happy holidays',

  // What the Committee can do to it.
  tweaks: {
    dog: { icon: 'dog', note: 'The CEO\'s dog is on it.' },
    legal: { text: '*Holiday cheer subject to approval.', note: 'Legal added a line.' },
    logo: { note: 'The logo is bigger.' },   // the sign-off is drawn at double size
    pop: { icon: 'pop', note: 'It pops.' },
  },

  // How the look follows taste (era and volume). The renderer may use these to pick fonts/colours.
  // nostalgic: serif-ish, warm.  modern: clean, cool.  loud: more stickers and sparkle.  quiet: more space.
};

// 'funny/us' etc. Ties go to the first-listed side of each axis.
export function lineKey(taste) {
  const pick = (axis, a, b) => ((taste && taste[axis] && (taste[axis][b] || 0) > (taste[axis][a] || 0)) ? b : a);
  return pick('tone', 'funny', 'sincere') + '/' + pick('about', 'us', 'them');
}
