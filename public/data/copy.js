// Every word a player sees. Owned by the designer. The engine reads, never edits.
// DRAFT until Jason approves it, except lines marked approved. Do not reword in engine code.
// Dialogue is an array of lines. A line is a string, or { who: <job id | 'gotasec' | null>, text }.
// The game is HAPPY HOLIDAYS FROM ____. The blank is the player's signature (state.agency): a person, a company, a family.

export const COPY = {
  title: 'HAPPY HOLIDAYS FROM',   // approved. Drawn with a blinking blank after it; at the end the signature is typed into the blank.
  start: 'Which one\'s you?',   // the blinking line on the title (2 Dec; the line itself approved 30 Nov). Tap one of the six to be them. Was 'Choose your team', still the team screen's title.
  sound: 'Turn your sound on for full holiday experience', // approved by Jason
  namePrompt: 'Name your agency',
  nameDefault: 'THE AGENCY',
  // ---- the team screen (1 Dec): an old-school party select, straight after the title. All approved by Jason. ----
  team: {
    title: 'Choose your team',   // Jason's line
    you: 'YOU',                  // the label on slot one
    go: 'To the bullpen',        // the button
  },
  partyPrompt: 'Choose four',    // no longer shown
  partyGo: 'To the bullpen',     // no longer shown (see team.go)

  // name and line are shown on the team screen. All six lines approved 1 Dec.
  jobs: {
    copywriter:   { name: 'Copywriter',   line: 'Casts words. Kills darlings.' },
    artdirector:  { name: 'Art Director', line: 'Sees everything. Likes nothing yet.' },
    suit:         { name: 'Suit',         line: 'Heals the relationship.' },
    strategist:   { name: 'Strategist',   line: 'Has a framework for this.' },
    technologist: { name: 'Technologist', line: 'Could build it by Friday.' },
    ceo:          { name: 'CEO',          line: 'Has a thought. Brace.' },
  },

  // Shown small on the title screen, under the title.
  opening: ['It\'s December.', 'You need a holiday card.'],   // Jason's lines, 1 Dec (the second was 'You still owe everyone a card.')

  // Gathering the team in the room. No menus.
  pickYou: 'Which one\'s you?',   // approved 30 Nov
  gather: 'Gather your team',
  needFour: ['It\'ll take four of you to rein in this brainstorm.'],   // Jason's line, tightened; 30 Nov
  // Tapping a person shows their name and line, then a two-way choice. DRAFT words.
  choose: {
    me: 'THAT\'S ME', notMe: 'NOT ME',        // me: the button on the title that chooses who you are (approved 1 Dec). notMe is no longer shown.
    join: 'JOIN US', notNow: 'NOT NOW',       // while gathering the team
  },

  // What each job says when left on the bench in the bullpen.
  bench: {
    copywriter:   'Hey, you should check out my freestyle rap improv show.',   // Jason's line, 30 Nov
    artdirector:  'Whatever we make, the snow should be real.',
    suit:         'This client is mysterious, even I don\'t know their name.',   // Jason's line, 30 Nov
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
  // The guide. When the team walks into the bullpen the Strategist does the Three Cons bit above by himself,
  // then this closing line. Approved 1 Dec.
  guide: [{ who: 'strategist', text: 'Concept first. Go end that brainstorm.' }],
  // The goal line: one short line at the bottom of the screen saying what to do now. Approved 1 Dec.
  goals: {
    concept: 'BRAVE THE BRAINSTORM',   // Jason's, 1 Dec: END read as if you were already in the fight
    construction: 'BEAT THE DEADLINE',
    consensus: 'FACE THE COMMITTEE',
    exit: 'TAKE THE ELEVATOR',
  },

  coffee: ['Coffee.', 'The party feels better.'],
  tree: ['The office tree. Facilities put it up in October.'],
  elevator: ['The elevator. It needs a Concept to go anywhere.'],
  elevator2: ['The elevator. It won\'t leave without a card.'],
  elevator3: ['The elevator. Nobody leaves until everyone agrees.'],
  chest: 'Obtained: {loot}.',
  chestEmpty: 'Empty. Did you write a thank you note yet?',   // a present you already opened (Jason's line, 2 Dec)
  loot: { snowflake: 'CLIP ART SNOWFLAKE', invite: 'CALENDAR INVITE', ribbon: 'LEFTOVER RIBBON', star: 'GOLD STAR', cup: 'HALLWAY CUP', sufganiyah: 'SUFGANIYAH', goldsufganiyah: 'GOLDEN SUFGANIYAH' },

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

  // ---- the people who stand in the studio and the boardroom. All approved 30 Nov. ----
  people: {
    producer: { name: 'Producer', line: ['We\'re fine on time. Don\'t look at the clock.'] },
    intern:   { name: 'Intern',   line: ['I was told to watch the printer. Nobody said for how long.'] },
    it:       { name: 'IT',       line: ['Try HDMI 2. No, the other HDMI 2.'] },
    catering: { name: 'Catering', line: ['These are for the two o\'clock.'] },
  },

  // Got-a-sec's second go, in the studio. Approved 30 Nov. No `after` line: when it's over he leaves.
  followup: {
    open: 'Just following up.',
    win: 'Good catch-up. Same time tomorrow?',
    timeout: 'That\'s time. He\'s put a hold on your calendar.',
  },
  // The Calendar Hold, in the boardroom. Approved 30 Nov.
  hold: {
    open: 'HOLD: 30 MIN.',
    win: 'Declined.',
    timeout: 'It ran over. Of course it did.',
  },

  // ---- the Office Chair Derby, in the hallway between the studio and the boardroom. All approved 30 Nov. ----
  derby: {
    name: 'OFFICE CHAIR DERBY',
    ask: [{ who: 'intern', text: 'Nobody\'s watching the printer. Race you to the boardroom.' }],
    yes: 'RACE', no: 'NOT NOW',
    count: ['3', '2', '1', 'GO'],
    win: [{ who: 'intern', text: 'You win. Say I let you.' }],        // you won
    lose: [{ who: 'intern', text: 'I win. This goes on my resume.' }],   // he won
  },

  // HUNGRY HUNGRY HANUKKAH, the hidden game behind the bullpen menorah (data/hanukkah.js). All approved by Jason, 1 Dec.
  // The title is his. The loot line is the usual COPY.chest with the loot name SUFGANIYAH.
  // `how` is Jason's own line, 7 Dec; it wraps to two lines under the name.
  hanukkah: {
    name: 'HUNGRY HUNGRY HANUKKAH',
    how: 'The holiday party needs latkes and donuts! Don\'t let them drop.',   // Jason's words, 7 Dec (was "Don't let the food drop!")
    count: ['3', '2', '1', 'EAT'],
    win: 'All eight lit. Nobody\'s hungry.',
    lose: 'Three on the carpet. The carpet\'s full.',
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
    // Said just before the lead line when the brainstorm went all one way. Approved 30 Nov.
    killedAll: 'You killed every idea. So, the opposite of all that.',
    keptAll: 'You kept all of them. Bold.',
    lead: 'Your card will be',
    tone:   { funny: 'funny',     sincere: 'sincere' },
    era:    { nostalgic: 'nostalgic', modern: 'modern' },
    volume: { loud: 'loud',       quiet: 'quiet' },
    about:  { us: 'about you',    them: 'about whoever opens it' },   // approved 30 Nov. us = the sender, them = the person who gets the card
  },


  // ---- the studio: Construction ----
  studioShelves: ['Paper in every weight. Somebody labelled them all "nice".'],
  studioBackdrop: ['The photo backdrop. Last used for the 2019 card.'],
  studioLightbox: ['The lightbox is still warm.'],
  studioPaper: ['Seamless paper. There\'s a seam.'],   // approved 30 Nov
  studioStools: ['The stool is adjustable. It has chosen a height.'],   // approved 30 Nov
  studioPrinter: ['The printer. PC LOAD LETTER.', 'Nobody knows what that means.'],
  construction: {
    name: 'THE DEADLINE',
    intro: ['The deadline countdown is getting noisy.', 'Time to make the thing.'],   // first line is Jason's, 30 Nov (the Deadline is the alarm clock on the work table now)
    prompt: 'Drag one onto the card',   // shown once, small, under the tray
    perfect: 'PERFECT',
    crooked: 'A LITTLE CROOKED',
    win: ['The card exists.', 'Obtained: CONSTRUCTION.', 'The lights go down.'],
  },

  // ---- the boardroom: Consensus ----
  boardCart: ['One sandwich left. Egg salad.'],   // approved 30 Nov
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
  // The card is done, the Suit asks who it's from, the title comes back and the player signs the blank.
  ending: ['It\'s done.', { who: 'suit', text: 'Who\'s it from?' }],   // approved 30 Nov

  // ---- the card ----
  card: {
    // The signature. No form-style prompt on screen: the title "HAPPY HOLIDAYS FROM" and the blank.
    fromLabel: 'Who\'s it from?',                              // screen readers only
    fromHint: 'your name, your company, your family',          // approved. Ghost text in the blank.
    fromDefault: 'jasondotcom.com',                            // what a skipped signature signs as
    fromDefaultUrl: 'https://jasondotcom.com',
    done: 'SEAL IT',
    share: 'SEND YOUR CARD',
    copied: 'Link copied',
    copyHint: 'Copy this link to send it',   // shown when the phone won't copy for us
    // (The save button beside PLAY AGAIN has no words: it is a drawing of a floppy disk, ART.ICONS.floppy.)
    again: 'PLAY AGAIN',
    // For someone opening a card they were sent:
    envelope: 'Happy holidays from {from}',   // approved. On the envelope before it's opened; {from} in capitals.
    open: 'tap to open',
    makeYours: 'MAKE YOUR OWN',
    // Under every card, never on it. Approved 30 Nov.
    madeBy: 'made by playing happyholidaysfrom.com',
    // The counter above the made-by line, under every card. Jason, 10 Dec: no "made" here and a lower-case "made" below, so the two read as one sentence. {n} is written with commas (1,204).
    made: '{n} holiday cards',
    madeOne: '1 holiday card',   // only ever true for the very first card
    credit: [   // small, one line: "another toy by jasondotcom.com", each linked word its own link
      { text: 'another', url: 'https://agencyrpg.com' },
      { text: 'toy', url: 'https://adlib.live' },
      { text: 'by' },
      { text: 'jasondotcom.com', url: 'https://jasondotcom.com' },
    ],
    // How you played: a short strip under the maker's own card (not on it, not on a received card).
    // A sentence is left out when its number is zero / its list is empty.
    run: {
      perfects: { one: '1 perfect.', many: '{n} perfects.' },
      ideas: '{kept} ideas kept, {killed} killed.',
      blocked: 'Blocked: {list}.',                // list joined with ', '
      blockedNames: {   // approved (the last three on 1 Dec, as EXCLAMATION MARK / TWO PIXELS LEFT / BRAND BLUE; lower case here to sit in the list)
        dog: 'the dog', logo: 'the bigger holidays', legal: 'the legal line', pop: '"make it pop"',
        exclaim: 'exclamation mark', nudge: 'two pixels left', blue: 'brand blue',
      },
      // The score: how many of the Committee's seven changes did NOT end up on the card. Its own line, last. Approved 1 Dec.
      survived: 'Survived the Committee: {n} of {total}',
      survivedAll: 'Not a pixel moved.',     // added at {total} of {total}
      survivedNone: 'It shipped anyway.',    // added at 0
    },
  },
  cardPanel: 'YOUR CARD',
  // The Three Cons, as the inventory under the room. A name shows once you have it.
  cons: { concept: 'CONCEPT', construction: 'CONSTRUCTION', consensus: 'CONSENSUS' },
};
