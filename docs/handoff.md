# Handoff: where the game stands, 1 Dec 2026

For a fresh Claude session picking this up. Read `docs/rulebook.md` first, then this. Where they disagree, this note wins, and the rulebook should be updated to match as the work is done.

## Where everything is
- Code: GitHub `jasondotcomcom/agencyholidaycard`, branch `main`. Static site in `public/`, no build step.
- Live test: `https://agencyholidaycard.vercel.app/test` (Vercel project `agencyholidaycard`, team `jason-pickars-projects`). Pushing `main` deploys it. The front page `/` redirects to a holding page, `public/soon.html`, until Jason says "push it".
- The game is "Happy Holidays From". Planned domain `happyholidaysfrom.com`: available, NOT bought. Do not buy it without asking him.
- `docs/interfaces.md`: which engine file does what. Checks: `node tools/check-data.mjs`, `node test/{logic,battle,drag,card,preview,shortcode,count,holiday}.test.mjs`, and the Playwright playthroughs `tools/e2e.py`, `e2e-drag.py`, `e2e-card.py`, `e2e-room.py` (phone sizes). `e2e.py` and `e2e-drag.py` need a server that sends `/test` and `/test/*` to `index.html` (`node tools/dev-server.mjs 8765` / `8766` does); `e2e-card.py` and `e2e-room.py` start their own.

## What's built and live
The whole game, first tap to finished card, plus everything from 30 Nov:
- The rename: title with a blinking blank, the Suit asks "Who's it from?" at the end, you sign the blank. Skipped signs as jasondotcom.com. Links read `/test/acme-sons#c=...`, the envelope says "Happy holidays from ACME", the two credit lines sit under every card, and the maker sees a "how you played" strip.
- Twelve card lines in the maker's voice.
- Fights explain themselves: a line under each move name, damage numbers off the enemy, clock numbers off the clock, a +1 beside PERFECT. Battle lines all say "they".
- Gathering reads at a glance: "Which one's you?", four slots that fill with faces, arrows over everyone you can still pick.
- The Suit no longer walls off the elevator. `check-data` now fails if anyone standing in a room blocks a thing.

## Waiting on Jason's phone
**The music stopping after switching apps and coming back (iPhone).** Cause: on return the phone refuses to restart sound outside a tap, and the game never retried on the next tap because it thought the song was still running. Fixed and pushed on 30 Nov (`public/js/audio.js`, `public/js/main.js`, checks in `tools/e2e-audio.py`): coming back, or the next tap, restarts the music, and a stuck sound engine is rebuilt on a tap. It passes every simulated case but has NOT been tried on a real iPhone. Ask him to switch apps and come back.

## THE PLAN: what Jason asked for next
He played all three rooms on his phone on 30 Nov. In his words: the second and third levels "felt empty but otherwise mostly worked", and he wants "one truly fun mini game, like chocobo racing". He said go on all of it. Order of work:

### 1. Fuller studio and boardroom (BUILT 30 Nov, on the test address)
Jason said yes to the name labels (Producer, Intern, IT, Catering) and the fight names (FOLLOWING UP, CALENDAR HOLD). All of it is in and skippable.
- **Studio.** The Deadline is the big work table at the bottom (tiles 4-6,7) with a red alarm clock bobbing over it; the wall clock is decoration. Producer under the wall clock, Intern watching the printer, new lines on the paper roll and stools. Got-a-sec circles the work table; his second fight is `ENEMIES.followup`.
- **Boardroom.** The table moved down a row. IT beside the screen, Catering guarding the new cart. The Calendar Hold circles the table past both ways in (`ENEMIES.hold`, 30 minutes on its clock). If its clock runs out the Committee opens at 3:15 instead of 3:00.
- **Designer's calls Jason can overrule:** both wanderers leave the room once fought (there is no approved line for them to say afterwards); the Hold also vanishes once Consensus is won, so it can't jump you on the way out; people turn to face you when you talk to them.
- **How it's built:** rooms take `people: [{ id, x, y, dir }]` (art in `ART.PEOPLE`, words in `COPY.people`); wanderers take `after: 'leave'` and `until: <con>`; an enemy can carry `penalty: { fight, minutes }`. Side-fight results live in `game.sides`, not in the card link. `tools/check-data.mjs` fails if a wanderer's loop crosses a standing person or the Hold misses a way in. `tools/e2e_dodge.py` times taps around wanderers for the playthroughs.
- Not yet seen by Jason on his phone.

### 2. The card is what's at stake (BUILT 1 Dec, on the test address; not yet played by Jason)
Jason: "Is it possible to lose this game? Feels like no actual stakes." Agreed direction: no game over, the card is the hit points. He approved every word below.
- **One Small Tweak changes the card.** Its move is now three (`thing1..3` in `battles.js`, all "Just One Thing"), each with its own change: `exclaim` (the line's last full stop becomes "!"), `nudge` (the picture is drawn two pixels left), `blue` (`ART.cardFinish(id, true)`: a gold border goes blue, any other finish gets a blue border under it). Notes: "Now it has an exclamation mark." / "It moved two pixels left." / "The border is brand blue now." A blocked one comes round again. The first hits on the Tweak still do nothing; that is unchanged.
- **The Committee throws all seven.** DESIGNER'S CALL, Jason can overrule: the Committee and One Small Tweak now answer every party turn (`every: 1` on those forms; Aligned and the side fights still wait for two). Before, a fight rarely saw more than two or three changes, so the card was never really at risk. Now, by simulation: never blocking lands six or seven, an average player two or three, a sharp one none or one. It adds about ten seconds to a slow player's fight.
- **You watch it land.** The card was already on screen in the fight; a change that lands now shakes it with a red outline, one kept off glows gold.
- **The score.** Under the maker's own card (never a received one), last line of the strip, in gold: "Survived the Committee: 4 of 7". Seven adds "Not a pixel moved.", none adds "It shipped anyway." `committeeScore` / `scoreText` in `logic-card.js`; it counts what is on the card, so it needs no run data. On a short phone a long "Blocked:" list gives way to the score.
- Strip names for the three: approved as EXCLAMATION MARK / TWO PIXELS LEFT / BRAND BLUE, written lower case ("exclamation mark, two pixels left, brand blue") to sit in the existing list. Jason was told; change back if he prefers capitals.

### 2b. Automatic blocks need to read as automatic
Jason let "Redline" and "One More Round" land without tapping and the game said BLOCKED. That was Headphones On doing its job (it blocks the enemy's next move by itself), but nothing told him so. He asked for the move to be cited, so a first patch is live: the line under BLOCKED now reads "Technologist: Headphones On!" when the block was automatic. Still to do: don't show the DEFEND ring at all when the next move is already blocked, and show a small headphones mark on the Technologist while the block is waiting. Confirm with him that it now makes sense.

### 2c. Card lines: he asked "are there only three lines the card could be?"
There are twelve; each run offers the three that match your brainstorm taste. If three feels thin to him, options are more lines per taste or letting him flip through more in Construction. Ask before building.

### 3. The Office Chair Derby (FIRST PLAYABLE on the test address, 30 Nov; not yet played by Jason)
The studio elevator now opens onto a dark hallway (`to: 'derby'`). The Intern asks; NOT NOW goes on to the boardroom, RACE runs the race. Design spec and tuning numbers: `public/data/derby.js`. Scene `public/js/derby.js`, rules `public/js/logic-derby.js`, tests `test/derby.test.mjs`, playthrough `tools/e2e-derby.py`. `?skip=derby` lands in the hallway. A win adds `cup` to the loot (HALLWAY CUP) and the card now holds five stickers.
- Words, all approved 30 Nov: "Nobody's watching the printer. Race you to the boardroom." / RACE / NOT NOW / OFFICE CHAIR DERBY / 3, 2, 1, GO / "You win. Say I let you." / "I win. This goes on my resume." / "Obtained: HALLWAY CUP." Jason agreed to no skip button mid-race and to the Intern being in both the studio and the hallway.
- What a fresh playtester said: it works and reads well for ten seconds, then feels flat. Every race ends in a near tie, so winning doesn't feel earned and mashing feels about as good as careful play; nothing teaches the swipe beyond one small chevron; fast tapping at the finish can skip the Intern's result line.
- Fix round landed 30 Nov: skill now shows in the margin (careful play wins by a few chair lengths, mashing into everything loses by a few), a big chevron before every obstacle, a crash flashes your face on the track, the result and loot lines can't be tapped past for a moment, and GO stays up for a full beat. Someone tapping off the beat the whole way takes about 50 seconds because the Intern waits for them.
- Known and accepted for now: at 148 bpm random mashing lands a lot of PERFECTs. Options if Jason minds: a tighter window for the race, or race to the walking tune.

### 3b. Jason's phone notes, evening of 30 Nov (all live on the test address)
- He killed every idea and didn't understand the taste he got. Killing an idea votes for its opposite; the game now says so. New approved lines: "You killed every idea. So, the opposite of all that." and "You kept all of them. Bold." (`COPY.taste.killedAll` / `keptAll`), said just before the taste line.
- Two clocks in the studio confused him. The wall clock is gone; the alarm clock on the work table is the only one. The line at the table is his: "The deadline countdown is getting noisy."
- He saw the card's words stepping down a word at a time and read it as broken. The line and sign-off are now always drawn straight. Off the beat still says A LITTLE CROOKED and still records it; only the picture, border and tape look crooked.
- `tools/e2e-derby.py` is flaky on its timing checks (the chevron lead time, the steady-play win) and was before these changes. Make those checks tolerant before trusting a red run.

### 3c. Derby timing round (late 30 Nov)
Jason played the Derby on his iPhone and couldn't get the timing right. Now: the race runs to the walking tune (a beat every 0.54 s), PERFECT is 0.13 s either side of the beat in the race only (`DERBY.perfectWindow`), the cue is the fights' own closing ring with a flash on every beat, every kick says PERFECT or GOOD, and the Intern is over the line by 40 s whatever happens. A real bug was fixed: a kick that carried you over the line between frames could go unseen and hand the Intern the win. `tools/e2e-derby.py` is no longer flaky (5 clean runs).
- OPEN, affects fights too: nothing corrects for the phone's audio output delay. Notes are scheduled on the game clock and taps are judged against it with a fixed 0.03 s allowance, so over Bluetooth the beat is heard later than it is judged. Ask Jason whether he plays with Bluetooth headphones. Candidate fix: add the audio context's reported output latency to the tap allowance and delay the rings by the same amount; needs a real phone to confirm.

### 3d. The opening rebuilt for people who don't play games (1 Dec, live on the test address)
Jason's wife tried it: she couldn't follow the gathering, tried to pick Got-a-sec, kept getting the Suit's line when she wanted the brainstorm, and never saw the Three Cons on the wall. Jason: people won't give this more than four minutes, and it should be clearer, "more like a Zelda". He kept the Committee exactly as it is ("don't cut that yet") and shelved combat clarity for now.
- **Team screen** (`public/js/team.js`, rules in `logic-team.js`): "Choose your team", four slots with flip arrows, slot one is YOU, one of each job, a default team already in place, "To the bullpen". Jason wanted the old party-select feel of flipping between classes rather than being handed a team.
- **No gathering in the bullpen.** The four arrive at `start`; the two not chosen stand at `bench` spots either side of the whiteboard.
- **The guide.** `arrive: ['whiteboard', 'guide']` plays on entering the bullpen: the Three Cons bit, then "Concept first. Go end that brainstorm."
- **Goal line** in every room: `COPY.goals`, a gold strip under the room; the goal thing shows its own small marker. The double-size arrow over the goal was removed 1 Dec (Jason: the goal line is clear enough). A tap near the goal (its tiles or marker) always goes to the goal.
- Words approved 1 Dec: "Choose your team" (his), YOU, To the bullpen, all six job lines, the guide line, the four goal lines (the first later changed to BRAVE THE BRAINSTORM).
- Fresh non-gamer playtest of this build: title to the brainstorm in about 35 seconds and 10 taps, every step obvious. NEXT PROBLEM it found: in the brainstorm nothing teaches the drag. Tapping KILL IT or LOVE IT is the natural move and does nothing; the tester lost 85 seconds there. Proposed to Jason: a tap on either also sends the note, and the first note nudges toward the targets. Not built; he chose dragging over buttons earlier, so get his yes.
- 1 Dec, Jason after playing it: "the instructions are clear", remove the big floating arrows. Done; the goal line and each goal's small marker stay.
- 1 Dec, Jason on the brainstorm: first said no ("I like keeping brainstorm dragging"), then yes to tapping as well once it was clear dragging stays. Built and live: a tap on KILL IT or LOVE IT sends the current note there and is judged on the beat like a drop. The first-note lean that already existed now travels twice as far and isn't cancelled by taps elsewhere (it never played for someone who started tapping).
- 1 Dec, Jason: the Three Cons under the room should be written greyed out until earned, filling in as the Strategist names them. Built and live: slots are empty until his line "Concept. Construction. Consensus.", each name writes in grey as its word is typed, and earning one turns it gold.
- 1 Dec, Jason: END THE BRAINSTORM could read as if you were already in the fight. Now BRAVE THE BRAINSTORM (his word; he also offered BATTLE). The Strategist's "Concept first. Go end that brainstorm." is unchanged; he was asked whether to change it too.
- Still open from the non-gamer playtest: tapping the wandering Got-a-sec often misses.
- 1 Dec, Jason: the second floor looked too much like the first. Each floor now has its own colours (`ART.ROOM_SKINS`, tiles named `<tile>@studio` / `<tile>@board` in the room legends): the bullpen keeps blue-grey carpet and cream walls, the studio is sand and mint, the boardroom plum and walnut.
- 1 Dec, Jason: the Technologist's two moves came to the same thing (skip a turn vs block the next move). He agreed the change: Headphones On is now `effect: 'focus'`: a light hit, then the party's next two hits count as PERFECT however they are timed, the last boss form included (flagged to him: it can cut short the One Small Tweak stretch he likes; he hasn't objected). Line under the button, approved: "Light hit. Next two hits are perfect." While charges remain the Technologist wears a small headphones mark with a pip per charge and the ring is gold. `block` still exists in the rules but no move uses it, so the auto-block note in 2b no longer applies. KNOWN: at 360 wide that line wraps to three lines (two `e2e.py` checks fail on it); dropping "Your" would fix it and needs his yes.
- 1 Dec, Jason: the Derby hallway should wear the studio's colours. Done (`DERBY.skin: 'studio'`).

### 3e. More variety from game to game (1 Dec, live on the test address)
Jason loved everything, then killed everything, and got the same three card lines; he also said the three backgrounds and three pictures never change.
- **The start line.** The title's blinking line reads "Choose your team" (his words), not "tap to start". Nothing on the opening claims an agency.
- **Ties.** An even split on a taste axis used to go to funny / about-us every time. It now goes to the player's most recent call (`recordTaste` in `logic.js`: the side just voted for holds a quarter point). Love-all and kill-all are mirror images.
- **Nine backgrounds, nine pictures** (`CARD.bg`, `CARD.pic`, each tagged by taste). Each game offers three of each: the two that best fit the brainstorm, and one wildcard (`offerFor` in `logic-card.js`, held by the Construction scene). Finishes are still the same three.
- New backgrounds: Wrapping paper, Ugly sweater, Fire's going, Blue frost, City lights, Tinsel. New pictures: A snowman, A mug of cocoa, The deadline, A snow globe, A gingerbread person, The committee. "The office tree" is now "Festive tree". All names approved 1 Dec.
- **Drawing a background: what the layout needs.** `safeBox` reads the art. Keep the top decoration above row 12, give the bottom a clear edge around rows 100 to 104, keep the bottom corners close in colour to the middle, and keep any pattern faint and scattered, or `test/card.test.mjs` fails. That test now takes about three minutes (nine times the combinations).
- Not yet seen by Jason on his phone. The 32-pixel pictures draw at 1x on most cards, so they sit smaller than the team does.

### 3f. Link previews (1 Dec, live on the test address)
- **Every link** has a designed preview: `public/preview.png` (title, blank, the six), title "Happy Holidays From", description "The holiday card RPG nobody asked for" (Jason's line, approved exactly, no full stop). Redraw the picture with `node tools/preview-image.mjs`.
- **A card link previews as itself**: title "Happy holidays from ACME" (the envelope line; a skipped signature reads JASONDOTCOM.COM), picture the sender's card at 5x on the dark background. The description stays the same.
- **The link changed shape**: `/test/acme-sons?c=CODE` (was `#c=CODE`). Jason agreed first. Old `#c=` links still open the same card; a bot never sees what follows a `#`, so they get the general preview.
- How it's built and checked: `docs/interfaces.md`, "Link previews". New checks: `node test/preview.test.mjs`, and the preview section at the end of `tools/e2e-card.py`.
- Names in other scripts (e.g. 東京デザイン) draw as hollow boxes in the preview picture only: the server has no system font. The card on the page is unaffected.
- When the game moves to its real domain: change the absolute `og:image` address in `public/index.html`, and add the same `?c=` rewrite for `/:from` beside the one for `/test/:from` in `vercel.json`.

### 3g. From the "jaded journalist" review (1 Dec evening)
Jason asked for a jaded industry journalist's view of the experience. Six weak spots came back: the recipient gets the least; no picture to post; the first interactive thing is a menu; half the Committee jokes are old; the song is lost with sound off; four minutes is long. He asked for thoughts on the third and builds of the first two.
- **1. The score shows on a received card too (BUILT, live on the test address).** "Survived the Committee: 4 of 7" (approved words, unchanged) now sits in gold above MAKE YOUR OWN on a card someone was sent, so the dog and the legal line make sense and there is something to beat. `committeeScore` no longer waits for Consensus to be won: a card that shipped on the clock gets its score as well.
- **2. Save the card as a picture (BUILT, live on the test address).** A square button with a floppy disk on it (`ART.ICONS.floppy`; Jason's idea, so it has no words), on a row with a wider PLAY AGAIN. On a phone it opens the share sheet with a 1280x896 PNG of the card alone (`happy-holidays-from-<slug>.png`); elsewhere, or if the phone refuses, it downloads. The picture is made when the card lands so the save happens inside the tap. Maker's view only for now. NOT yet tried on a real iPhone.
- **3. The opening (BUILT 1 Dec late, live on the test address).** Jason said go on all of it, as long as the HAPPY HOLIDAYS FROM branding stays as big (it does: nothing above the people changed).
  - **The title is the first choice.** The blinking line is "Which one's you?" (`COPY.start`; Jason chose it over "Pick your leader" / "Pick your team lead"). A tap on one of the six only LOOKS: they hop forward, the others stand back, their name and job line show where the prompt was. Tap another to look at them instead. The **THAT'S ME** button under the line (`COPY.choose.me`, approved 1 Dec) is what chooses. Jason's two notes that shaped this: one tap must not both show and commit, and once chosen it must not be changeable on the next screen or the two steps are silly.
  - **Chosen means locked.** After THAT'S ME the team screen opens with them in slot one, no arrows on it, and the first teammate selected (`TeamScene` `locked`; `teamWithLeader` in `logic-team.js`). That screen is then only about the other three. Someone who taps past the title without choosing (a tap anywhere else with nobody forward, or Enter) gets the default team with slot one still flippable. Arrow keys look along the row; Enter is THAT'S ME.
  - **Flourishes on the team screen.** Whoever arrives in a slot, or is selected, does a one-second small version of one of their moves (`flourish(job, e)` in `logic-team.js`, drawn in `team.js`): the Copywriter's red-pen stroke, the Art Director's stare with one blink, the Suit's heart, the Strategist's crystal, the Technologist's headphones (`ART.ICONS.phones`), the CEO's thought cloud and then a run off one side and back from the other. Slot one plays its own as the screen arrives. None with reduced motion. Nothing on the screen moves for them.
  - Checks: `node test/team.test.mjs` and the new `tools/e2e-title.py` (needs `node tools/dev-server.mjs 8765`).

### 3g-2. The signing blank reads as an input (1 Dec late, live on the test address)
Jason: the bare blinking line under HAPPY HOLIDAYS FROM didn't tell everyone it was somewhere to type. On the SIGNING screen the blank is now a box (dark fill, light border, drawn on the canvas exactly under the see-through `<input>`) with the ghost text "your name, your company, your family" inside and a blinking cursor at its start. Tapping it lights the border gold, the real cursor takes over and the ghost text steps aside. The underline bar is no longer drawn there. The TITLE screen keeps its plain blinking bar on purpose: nothing can be typed there, so it must not look like a field.

### 3g-3. A menorah in the office (BUILT 1 Dec late, live on the test address)
Jason asked where a menorah could go in the game itself (another chat put one on the card, `PICS.menorah`; this one was drawn to sit beside it: gold, blue and cream candles turn about, taller shamash).
- **Where:** the bullpen, on a sideboard under the two windows (tiles 6,2 and 7,2; legend `M`/`N`, tiles `menorahL`/`menorahR`). The ending is played in the bullpen with the lights down, so it is there too, burning in the dark; no bulb of the light string hangs in front of it.
- **It knows what night it is.** `public/js/logic-holiday.js`: `hanukkahNight(date)` from a table of first evenings (2026: 4 Dec; a night runs from 4pm local to 4pm the next day), `candlesTonight` gives that number during Hanukkah and all eight the rest of the year. `room.js` swaps in `menorahL<n>`/`menorahR<n>`; candles fill in from the right, the shamash always stands. `?night=3` (or `window.__night`) fixes it for tests. Launch day (Wed 2 Dec) is before Hanukkah, so it shows all eight; Friday 4 Dec is the first night.
- **Flames:** `drawMenorahGlow` in `room.js` flickers them quietly in a lit room and brightly in the dark (steady with reduced motion).
- **Using it** (`kind: 'menorah'`): no words. The flames leap for a moment with a chime. Jason said it should be pokeable and floated a HIDDEN EASTER-EGG MINI GAME opening from it (eating latkes and sufganiyot, in the spirit of the old handheld LCD games). Not designed or built; see chat. Any game must be our own design, art and names.
- Checks: `node test/holiday.test.mjs`. `tools/e2e.py`'s drag-walk check moved from row 2 to row 3 because the sideboard now stands in row 2.

### 3h. Short links (BUILT 1 Dec evening, live on the test address)
Jason pasted a card link into Discord: about 600 characters. A shared link now carries a short code: `/test/jasondotcom?c=GOAjwkR8IIUQ` (about 60 characters in all; a typed name adds about four characters for every three letters). Still no database: the card's picks are packed into bits (`shortCode` / `fromShortCode` / `cardCode` in `public/js/state.js`).
- **Every old link still opens**: `fromCode` reads the long code first, then the short one, after `?c=` or `#c=`. `linkCode` / `toLink` still give the long, exact code (tests use it).
- **THE LISTS IN `SHORT_TABLES` ARE THE FORMAT.** A sent card says "background number 4". Never reorder or remove an entry; add new backgrounds, pictures, finishes, jobs, loot and Committee changes to the END. `node test/shortcode.test.mjs` fails until a new piece is added there (otherwise cards using it quietly fall back to the long code), and it pins two real codes that must decode the same forever.
- What does not travel in a short code: the exact taste numbers (only which side of each axis won, which is all a card uses) and the order of the bench.
- The counter was also decided: it starts when the real site opens, so the store gets added at launch, not before.

### 3i. Two notes from Jason, 1 Dec night (live on the test address)
- **Make It Pop: the Committee now says "Add a starburst!"** (Jason's line, was "It needs to pop."; it is what lands on the card anyway). Only that line changed: the move name Make It Pop, the note "It pops." and the strip name stay.
- **The committee picture is retired.** Jason: you haven't met the Committee when you make the card. It is marked `retired: true` in `CARD.pic`: `offerFor` never offers it, but it still draws, so a card already sent with it opens as it was, and it keeps its place in `SHORT_TABLES`. Nine on offer again with the Got-a-sec guy (next note).

- **The Got-a-sec card (BUILT 1 Dec night, live on the test address; Jason approved the idea, the name and the opener).** A ninth picture, "The Got-a-sec guy" (`CARD.pic`, id `gotasec`, funny / about-us; `ART.PICS.gotasec`, his portrait with a hand up, 40x28). Picking him puts "Got a sec?" in front of whichever line you choose: the picture carries `opens`, and `linesFor(key, pic)` in `logic-card.js` is now the one place lines come from (the card, the room kept for the line, and the three line slips in Construction, which show the opened line). The exclamation-mark change still lands on the end. He is last in `SHORT_TABLES.pic`, after the retired committee. The art is 28 rows, not 32, because the longest line with the opener needs the room on the fullest cards. Not yet seen by Jason on his phone.

### 3f. Playtester notes from Rudger (1 Dec, live on the test address)
- **The team screen's box no longer jumps.** It is as tall as the longest job line needs at that width (`layout()` in `team.js`).
- **Fights happen in the room you're in.** `stageCanvas(room)` in `battle.js`: the room's walls and what hangs on them, its own carpet, and what stands along the back wall (clear of the party's columns 8-10); other furniture and rugs are cleared. Lights-out rooms keep the holiday lights. Construction keeps the plain backdrop. The Brainstorm's health bar sits beside its name, off the whiteboard. Jason approved the bullpen from screenshots and said put it live; not yet played on his phone.
- **The room turns into the battlefield** (built 1 Dec, live). From a room, a fight starts with no closing bars: a short flash, the furniture and anyone else in the room slide off to the nearer side, the party walks from where it stood to its column, and the enemy grows from where it was (the wanderer, or the boss's marker). Half a second, as before. `game.startFight` in `main.js` sets `fight.arrival = room.fightFrom(id)` and a `morph` transition (`game.trans.morph`; `__game.transitioning` is still true during it); `battle.js` draws it (`arriveK`, `arriveParty`, `arriveEnemy`, `stagePieces`). Reduced motion, Construction, and fights not started from a room keep the old bars or fade. Leaving a fight still uses the bars. Not yet seen by Jason on his phone. Offered and unanswered: studio and boardroom landmarks that aren't on the back wall (printer, paper roll, catering cart).
- `tools/e2e-drag.py` fails three `p-taps-kill` checks (one of seven kill taps is counted as kept) since a commit from the other chat late on 1 Dec; it fails the same way without the fight changes. Jason was told.
- `tools/e2e-room.py` has one flaky check ("the follow-up stands still while the screen opens"); it fails now and then without these changes too.

### 3g. A menorah on the card (1 Dec, live on the test address)
Jason: he's Jewish and didn't love that there was no Hanukkah. "A menorah" (his approved name) replaces "A mug of cocoa" outright: same taste slot (sincere, about whoever opens it, so it is offered beside the Festive tree), same number in the short-link table. Cocoa was deleted, not retired, on his word that no real card exists yet; an old test link that had cocoa now shows the menorah. Art: `menorah()` in `art.js`, 40 wide, all nine lit.

### 3j. `tools/e2e-drag.py`: the "kept 1, killed 6" failure was the test (1 Dec night)
Three `p-taps-kill` checks failed on a busy machine: killing everything by taps recorded one idea as kept, so the killedAll line didn't play. Not a regression (no commit near it touches the brainstorm, the input or the test). The test's "taps between notes do nothing" loops asked "is there a note?" and then tapped; under load the next note arrived in between and one tap on LOVE IT sent it. They now tap only while the next note is at least 0.2 s off (`gap_left()`). Run the playthroughs one at a time: with five at once, three other timing checks (the hint lean, the mid-flight shot, the short fast flick) still fail now and then; they pass on an idle machine.
- In the game, unchanged, Jason's call (1 Dec: he isn't worried about it): a press on a target that starts while a note is still popping in (its first 0.12 s) and lifts after that sends the note.

### 3h. The bullpen's tree is two tiles tall (1 Dec, live)
Jason: beside the two-tile menorah the one-tile tree looked slight. `tallTree()` in `art.js`: `treeTop` is painted on the wall tile above (legend `Y`, col 11 row 1), `treeTall` stands on the floor. The card's Festive tree is still the `tree` tile. The menorah's art was left alone.

### 4. After that
- **The counter (BUILT 1 Dec, waiting on a store).** Jason's words: "N holiday cards made" (written "1,204 holiday cards made"; `COPY.card.made`). It sits in gold above the made-by line under every card. Finishing and signing your own card adds one (`POST /api/count`, once per card, one per address every 20 seconds); opening a card someone sent only reads it. `api/count.js` keeps one number in Redis over REST and reads `KV_REST_API_URL` / `KV_REST_API_TOKEN` (or the `UPSTASH_REDIS_REST_*` pair). Until those exist it answers 503 and the game shows no count. No request is made on a local address unless a test sets `window.__countUrl`. Checks: `node test/count.test.mjs`. STILL NEEDED, AT LAUNCH (Jason, 1 Dec: the count starts when the real site opens): a Redis store connected to the Vercel project, which Jason has to add; test it, then set it to zero before the link goes out.
- `public/soon.html` now says HAPPY HOLIDAYS FROM (Jason, 1 Dec).
- Open the real domain: buy it (ask first), add a `/:from` rewrite, take down the holding page when he says "push it".

## Words
Jason approves every word a player sees, and wants copy settled in chat before it's built. Never swap in a word he didn't approve.

Approved on 30 Nov: the title; both ending lines; the signature hint; the envelope line; both lines under the card ("another toy by jasondotcom.com", with another linked to agencyrpg.com, toy to adlib.live, jasondotcom.com to itself); the run strip wording; all twelve card lines; all twelve lines under the move buttons; the battle result lines; the opening ("It's December." / "You still owe everyone a card."; Jason rewrote the second line on 1 Dec to "You need a holiday card."); "about you" / "about whoever opens it"; "Which one's you?"; "It'll take four of you to rein in this brainstorm."; every line in the fuller rooms (people, objects, both new fights, the four name labels and two fight names).

His own lines, in as written: the Suit's bench line "This client is mysterious, even I don't know their name."; the Copywriter's bench line "Hey, you should check out my freestyle rap improv show."; "They can't attack if you can't hear them."; "Sorry bro, gotta focus."

Approved earlier: the title-screen sound line, the Copywriter, Technologist and CEO move names. "THAT'S ME / NOT ME / JOIN US / NOT NOW" have been played without objection but never explicitly approved. Still drafts: the Art Director, Suit and Strategist move names, the first Got-a-sec's lines, the Committee's lines, the names of the card pieces.

## What he's said about feel
- He considered a traditional pick-your-party menu before the office and agreed to try the clearer in-room gathering first. If it still feels slow or fuzzy when he plays it, switch to a menu without a fight.
- In the Committee fight the clock shows time of day counting up to 5:00, but a drain pops "-0:15". He was asked whether that reads backwards and hasn't said.
- He likes battle lines that are a quip which also tells you what happened.

## Not tested by anyone yet
Sound on a real phone beyond his own play, the phone keyboard on the signature screen, the phone's share sheet, the move-button lines on a narrow phone (about 3 pixels to spare at 360 wide).

## How Jason works
He directs by feel and gives short, direct notes, usually from his phone. Lead with the outcome, keep replies short, bring a recommendation rather than options. Art quality matters a lot to him: the approved bar is the hand-drawn Copywriter sprite and portrait (he is the Copywriter). Fable does design, art, music and words; Opus builds the engine; a fresh agent playtests before he does.

## Launch
**Launch is Wednesday 2 December 2026** (Jason, late on 1 Dec: "it was never actually the seventh, it's tomorrow"). The 7 December date in older notes was wrong.
Still needed to open the real site, all waiting on Jason's word: add the `/:from` rewrite (happyholidaysfrom.com is bought, on GoDaddy, and pointed at the project since 1 Dec: `happyholidaysfrom.com/test` serves the game, www redirects to it, and agencyholidaycard.com was removed from the project), take the holding page off the front (`/` still redirects to `public/soon.html`) when he says "push it", and connect a Redis store for the counter, test it, then zero it.
**After launch: the Hanukkah update.** The first night is Friday 4 December. Jason wants the hidden game behind the menorah as a first-night update, not day one: poke the menorah, then bounce latkes and sufganiyot across the bullpen to the party, in the feel of an old handheld LCD game (our own design, art and names). Pitched in chat as "The Latke Run"; nothing designed in detail or built, and its title, result line and any card reward are still to settle with him.
