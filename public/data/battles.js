// Turn-based battles. Owned by the designer. The engine reads, never edits.
// ALL NAMES AND LINES ARE DRAFT until Jason approves, except where marked approved.
//
// How a battle runs:
// - Party members act in order. The acting member's two moves show as two big buttons.
// - Pick a move, then a beat ring closes: tap on the beat for PERFECT (power + 1), otherwise GOOD.
// - After every two party turns the enemy takes a turn (unless skipped). A form with `every: 1` goes after each one.
// - Enemy moves never hurt the party. They drain the CLOCK (minutes). When an enemy move lands,
//   a DEFEND ring closes: tap on the beat to block it (blocked = no drain and no tweak).
// - Nobody can lose. If the clock runs out the battle ends on its `timeout` lines.
//
// Move effects:
//   cut     enemy's next move drains half
//   weaken  the party's next two hits each do +1
//   time    puts `minutes` back on the clock
//   skip    enemy loses its next turn
//   block   enemy's next move is blocked automatically
//   focus   the party's next two hits count as PERFECT however they are timed (1 Dec: replaced `block` on Headphones On,
//           which came to the same thing as `skip`). It works against every form, the last one included.
//   gamble  half the time it lands for `power`; otherwise it backfires and the enemy heals `heal`
//   leave   lands, then this member leaves the battle for good (shown walking off)
//
// `desc` is the small line under the move's name on its button: what it does. All twelve approved 30 Nov.

export const MOVES = {
  copywriter: [ // approved
    { id: 'redpen', name: 'Red Pen', power: 2, effect: 'cut', desc: 'Hits. Halves their next move.' },
    { id: 'longstory', name: 'Long Story Short', power: 3, desc: 'Hits hard.' },
  ],
  artdirector: [
    { id: 'squint', name: 'Squint', power: 2, effect: 'weaken', desc: 'Hits. Next two hits land harder.' },
    { id: 'stare', name: 'Silent Stare', power: 3, desc: 'Hits hard.' },
  ],
  suit: [
    { id: 'hardstop', name: 'Hard Stop', power: 3, desc: 'Hits hard.' },
    { id: 'loopin', name: 'Loop In Later', power: 1, effect: 'time', minutes: 15, desc: 'Light hit. 15 minutes back.' },
  ],
  strategist: [
    { id: 'reframe', name: 'Reframe', power: 2, effect: 'weaken', desc: 'Hits. Next two hits land harder.' },
    { id: 'offline', name: 'Take It Offline', power: 3, desc: 'Hits hard.' },
  ],
  technologist: [ // approved
    { id: 'mute', name: 'You\'re On Mute', power: 1, effect: 'skip', desc: 'Light hit. They skip a turn.' },
    { id: 'headphones', name: 'Headphones On', power: 1, effect: 'focus', desc: 'Light hit. Next two hits are perfect.' },   // effect and desc approved 1 Dec; Jason cut "Your" the same day so it fits its button at 360 wide
  ],
  ceo: [ // approved
    { id: 'thought', name: 'Has A Thought', power: 6, effect: 'gamble', heal: 3, desc: 'Huge, half the time. Or it backfires.' },
    { id: 'gottarun', name: 'Gotta Run', power: 5, effect: 'leave', desc: 'Huge. Then the CEO leaves.' },
  ],
};

// What a move says when it lands. {who} is the job name, {move} the move name.
// The enemy is always "they": one set of lines for the Got-a-sec guy and the Committee. Approved 30 Nov.
export const BATTLE_COPY = {
  uses: '{who}: {move}!',
  perfect: 'PERFECT',
  good: 'GOOD',
  defend: 'DEFEND',
  blocked: 'BLOCKED',
  cut: 'Cut for length. Their next move is half as long.',
  weaken: 'Now they\'re not so sure. Your next two hits land harder.',
  time: 'You get {minutes} minutes back.',
  skip: 'They can\'t attack if you can\'t hear them.',
  block: 'Sorry bro, gotta focus.',
  focus: 'Sorry bro, gotta focus.',   // Jason's line; said when Headphones On lands
  gambleWin: 'It\'s brilliant.',
  gambleLose: 'It is not. They like it.',
  leave: '{who} has another thing.',
  clock: 'TIME LEFT',
};

export const ENEMIES = {
  // The side encounter. Short: about four party turns.
  gotasec: {
    sprite: 'gotasec', // a walking sprite from art.js, drawn large
    name: 'GOT A SEC?',
    hp: 10,
    clock: 60, // minutes
    open: 'gotasec.open', // COPY path, said as the fight starts
    moves: [
      { id: 'circles', name: 'Circles Back', drain: 15, say: 'So, circling back.' },
      { id: 'question', name: 'Quick Question', drain: 10, say: 'Quick question. It has four parts.' },
      { id: 'screen', name: 'Shares His Screen', drain: 20, say: 'Let me share my screen.' },
    ],
    win: ['gotasec.win', 'gotasec.loot'], // COPY paths
    loot: 'invite',
    timeout: ['gotasec.timeout'],
  },

  // Got-a-sec again, in the studio. Same sprite, new fight. Names and lines approved 30 Nov. No loot.
  followup: {
    sprite: 'gotasec',
    name: 'FOLLOWING UP',
    hp: 10,
    clock: 60,
    open: 'followup.open',
    moves: [
      { id: 'bump', name: 'Bumps The Thread', drain: 10, say: 'Bumping this.' },
      { id: 'lastemail', name: 'Per My Last Email', drain: 15, say: 'Per my last email.' },
      { id: 'call', name: 'Hops On A Call', drain: 20, say: 'Easier if we just hop on a call.' },
    ],
    win: ['followup.win'],
    timeout: ['followup.timeout'],
  },

  // The Calendar Hold, in the boardroom. Short and sharp: thirty minutes on its clock, and its moves eat it fast.
  // Names and lines approved 30 Nov. No loot. `penalty`: if its clock runs out, that fight starts with that many minutes less.
  hold: {
    sprite: 'hold',
    name: 'CALENDAR HOLD',
    hp: 8,
    clock: 30,
    open: 'hold.open',
    moves: [
      { id: 'recurring', name: 'Recurring', drain: 10, say: 'This repeats weekly.' },
      { id: 'optional', name: 'Optional Attendee', drain: 5, say: 'You\'re optional. Come anyway.' },
      { id: 'over', name: 'Runs Over', drain: 15, say: 'We\'re at time. Two more things.' },
    ],
    win: ['hold.win'],
    timeout: ['hold.timeout'],
    penalty: { fight: 'committee', minutes: 15 },
  },

  // The final boss, in three forms. Each form is fought in turn; the clock carries over.
  // A move with `tweak` changes the card if it isn't blocked (each tweak can only happen once;
  // if it already happened, the move just drains). Tweaks are recorded in state.card.tweaks.
  // The card is what's at stake (1 Dec): nobody can lose the fight, but every change that gets through
  // stays on the card that ships. Seven in all: four from the Committee, three from One Small Tweak.
  // `every: 1` on those two forms: they answer every party turn (everyone else waits for two), so a
  // player who never blocks ships the Committee's card and one who always blocks ships their own.
  committee: {
    clock: 120, // it is 3:00. The card ships at 5:00 no matter what.
    shipsAt: 300, // minutes past noon. Show the time of day (shipsAt - minutes left), counting up to 5:00, not the minutes left.
    clockLabel: 'consensus.clock',
    forms: [
      {
        id: 'committee', name: 'THE COMMITTEE', big: 'committee', hp: 14, every: 1,
        intro: 'consensus.form1',
        moves: [
          { id: 'dog', name: 'Add My Dog', drain: 10, tweak: 'dog', say: 'What if my dog was on it?' },
          { id: 'legal', name: 'Redline', drain: 10, tweak: 'legal', say: 'Legal has a small addition.' },
          { id: 'logo', name: 'Make The Holidays Feel Bigger', drain: 10, tweak: 'logo', say: 'Can we make the holidays feel bigger?' },   // Jason's words, 2 Dec (was Make The Logo Bigger)
          { id: 'pop', name: 'Make It Pop', drain: 10, tweak: 'pop', say: 'Add a starburst!' },   // the line is Jason's, 1 Dec (was "It needs to pop."); the move name stays
        ],
      },
      {
        id: 'aligned', name: 'THE COMMITTEE, ALIGNED', big: 'aligned', hp: 10,
        intro: 'consensus.form2',
        moves: [
          { id: 'client', name: 'Loop In The Client', drain: 20, say: 'Let\'s see what the client thinks.' },
          { id: 'round', name: 'One More Round', drain: 10, heal: 3, say: 'One more round of feedback.' },
        ],
      },
      {
        // Tiny. Only a PERFECT hit lands, until the sixth try, when anything does.
        id: 'tweak', name: 'ONE SMALL TWEAK', big: 'tweak', hp: 3, perfectOnly: true, mercyAfter: 6, every: 1,
        intro: 'consensus.form3',
        miss: 'Almost. One more tweak.',
        // Each "Just one thing" that isn't blocked makes one petty change that stays on the card (approved 1 Dec).
        moves: [
          { id: 'thing1', name: 'Just One Thing', drain: 5, tweak: 'exclaim', say: 'Just one thing.' },
          { id: 'thing2', name: 'Just One Thing', drain: 5, tweak: 'nudge', say: 'Just one thing.' },
          { id: 'thing3', name: 'Just One Thing', drain: 5, tweak: 'blue', say: 'Just one thing.' },
        ],
      },
    ],
    win: ['consensus.win'],
    timeout: ['consensus.timeout'], // 5:00. It ships as it is.
  },
};
