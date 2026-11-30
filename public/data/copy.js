// Every word a player sees. Owned by the designer. The engine reads, never edits.
// ALL OF THIS IS DRAFT until Jason approves it. Do not reword in engine code.
// Dialogue is an array of lines. A line is a string, or { who: <job id | 'gotasec' | null>, text }.
// {agency} is replaced with the player's agency name.

export const COPY = {
  title: 'AGENCY HOLIDAY CARD',
  start: 'tap to start',
  sound: 'Turn your sound on for full holiday experience', // approved by Jason
  namePrompt: 'Name your agency',
  nameDefault: 'THE AGENCY',
  partyPrompt: 'Choose four',
  partyGo: 'To the bullpen',

  jobs: {
    copywriter:   { name: 'Copywriter',   line: 'Casts words. Kills darlings.' },
    artdirector:  { name: 'Art Director', line: 'Sees everything. Likes nothing yet.' },
    suit:         { name: 'Suit',         line: 'Heals the relationship.' },
    strategist:   { name: 'Strategist',   line: 'Has a framework for this.' },
    technologist: { name: 'Technologist', line: 'Could build it by Friday.' },
    ceo:          { name: 'CEO',          line: 'Has a thought. Brace.' },
  },

  // Shown small on the title screen, under the title.
  opening: ['It\'s December.', 'Nobody has started the holiday card.'],

  // Gathering the team in the room. No menus.
  pickYou: 'Who are you?',
  gather: 'Gather your team',
  needFour: ['It will take four of you.'],
  // Tapping a person shows their name and line, then a two-way choice. DRAFT words.
  choose: {
    me: 'THAT\'S ME', notMe: 'NOT ME',        // while picking who you are
    join: 'JOIN US', notNow: 'NOT NOW',       // while gathering the team
  },

  // What each job says when left on the bench in the bullpen.
  bench: {
    copywriter:   'I have forty lines. Thirty-eight are puns.',
    artdirector:  'Whatever we make, the snow should be real.',
    suit:         'The client wants to be on it. I said we\'d see.',
    strategist:   'People don\'t read cards. They feel them. I have a slide.',
    technologist: 'What if the card is a game?',
    ceo:          'Put my dog on it.',
  },

  whiteboard: [
    { who: 'strategist', text: 'THE THREE CONS.' },
    { who: 'strategist', text: 'Concept. Construction. Consensus.' },
    { who: 'you',        text: 'What are the pros?' },   // 'you' = whoever the player chose to be
    { who: 'strategist', text: 'That\'s phase two.' },
  ],

  coffee: ['Coffee.', 'The party feels better.'],
  tree: ['The office tree. Facilities put it up in October.'],
  elevator: ['The elevator. It needs a Concept to go anywhere.'],
  elevator2: ['The elevator. It won\'t leave without a card.'],
  elevator3: ['The elevator. Nobody leaves until everyone agrees.'],
  chest: 'Obtained: {loot}.',
  loot: { snowflake: 'CLIP ART SNOWFLAKE', invite: 'CALENDAR INVITE', ribbon: 'LEFTOVER RIBBON', star: 'GOLD STAR' },

  gotasec: {
    open: 'Got a sec?',
    talk: [
      'So I was thinking about the card.',
      'What if it\'s a video?',
      'What if it\'s a podcast?',
      'What if we do nothing, but loudly?',
    ],
    win: 'Great sync. I\'ll send an invite.',
    loot: 'Obtained: CALENDAR INVITE.',
    timeout: 'That\'s time. He\'ll follow up by email.',
    after: 'Great sync.',   // what he says if you talk to him once it's over
  },

  boss: {
    name: 'THE BRAINSTORM',
    intro: [
      'The brainstorm has been going for six weeks.',
      'It will not end by itself.',
    ],
    love: 'LOVE IT',   // now the label on the pinboard you drag ideas to
    kill: 'KILL IT',   // and on the shredder
    perfect: 'PERFECT',
    good: 'GOOD',
    pin: 'Let\'s put a pin in that.',
    win: ['The brainstorm is over.', 'Obtained: CONCEPT.'],
  },

  // Built from the taste scores. One word from each pair.
  taste: {
    lead: 'Your card will be',
    tone:   { funny: 'funny',     sincere: 'sincere' },
    era:    { nostalgic: 'nostalgic', modern: 'modern' },
    volume: { loud: 'loud',       quiet: 'quiet' },
    about:  { us: 'about us',     them: 'about them' },
  },


  // ---- the studio: Construction ----
  studioShelves: ['Paper in every weight. Somebody labelled them all "nice".'],
  studioBackdrop: ['The photo backdrop. Last used for the 2019 card.'],
  studioLightbox: ['The lightbox is still warm.'],
  studioPrinter: ['The printer. PC LOAD LETTER.', 'Nobody knows what that means.'],
  construction: {
    name: 'THE DEADLINE',
    intro: ['The clock on the wall is very loud.', 'Time to make the thing.'],
    prompt: 'Drag one onto the card',   // shown once, small, under the tray
    perfect: 'PERFECT',
    crooked: 'A LITTLE CROOKED',
    win: ['The card exists.', 'Obtained: CONSTRUCTION.', 'The lights go down.'],
  },

  // ---- the boardroom: Consensus ----
  boardScreen: ['The card, forty feet wide.', 'Everyone has thoughts.'],
  consensus: {
    intro: ['Everyone is in the room.', 'Everyone has to agree.'],
    clock: 'SHIPS AT 5:00',
    form1: ['THE COMMITTEE has notes.'],
    form2: ['THE COMMITTEE is aligned. That\'s worse.'],
    form3: ['Just ONE SMALL TWEAK.'],
    saved: 'You held the line.',
    win: ['Approved.', 'Obtained: CONSENSUS.', 'Nobody changes anything else. It\'s a miracle.'],
    timeout: ['It\'s 5:00.', 'It ships the way it is.', 'Obtained: CONSENSUS, technically.'],
  },

  // ---- the ending: the one sincere scene. No jokes here. ----
  ending: ['It\'s done.', 'The card is out.', 'Nobody will remember the meetings.', 'Happy holidays.'],

  // ---- the card ----
  card: {
    agencyPrompt: 'Who is it from?',     // asked only now, at the very end
    agencyHint: 'your agency\'s name',
    done: 'SEAL IT',
    share: 'SEND YOUR CARD',
    copied: 'Link copied',
    copyHint: 'Copy this link to send it',   // shown when the phone won't copy for us
    again: 'PLAY AGAIN',
    // For someone opening a card they were sent:
    received: 'You got a card.',
    open: 'tap to open',
    makeYours: 'MAKE YOUR OWN',
  },
  cardPanel: 'YOUR CARD',
  // The Three Cons, as the inventory under the room. A name shows once you have it.
  cons: { concept: 'CONCEPT', construction: 'CONSTRUCTION', consensus: 'CONSENSUS' },
};
