# Handoff: where the game stands, end of 30 Nov 2026

For a fresh Claude session picking this up. Read `docs/rulebook.md` first, then this. Where they disagree, this note wins, and the rulebook should be updated to match as the work is done.

## Where everything is
- Code: GitHub `jasondotcomcom/agencyholidaycard`, branch `main`. Static site in `public/`, no build step.
- Live test: `https://agencyholidaycard.vercel.app/test` (Vercel project `agencyholidaycard`, team `jason-pickars-projects`). Pushing `main` deploys it. The front page `/` redirects to a holding page, `public/soon.html`, until Jason says "push it".
- The game is "Happy Holidays From". Planned domain `happyholidaysfrom.com`: available, NOT bought. Do not buy it without asking him.
- `docs/interfaces.md`: which engine file does what. Checks: `node tools/check-data.mjs`, `node test/{logic,battle,drag,card}.test.mjs`, and the Playwright playthroughs `tools/e2e.py`, `e2e-drag.py`, `e2e-card.py`, `e2e-room.py` (phone sizes). `e2e.py` and `e2e-drag.py` need a server that sends `/test` and `/test/*` to `index.html`; `e2e-card.py` and `e2e-room.py` start their own.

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

### 1. Fuller studio and boardroom (lines approved)
The bullpen has six people, a guy chasing you and a running gag. The other two rooms have furniture and a boss. Each gets two people to talk to, one thing that comes after you, and one or two more things to poke at. All of it skippable, so the game stays inside seven minutes.

**Studio.** Also move the Deadline: Jason doesn't like that the level-two action sits on the back wall exactly where the Three Cons whiteboard was on level one. Put the Deadline at a big work table near the bottom of the room so you cross the whole floor to reach it, with a clock icon bobbing over it. The wall clock stays as decoration.
- Producer, standing under the wall clock: "We're fine on time. Don't look at the clock."
- Intern, beside the printer: "I was told to watch the printer. Nobody said for how long."
- Paper roll: "Seamless paper. There's a seam."
- Stools: "The stool is adjustable. It has chosen a height."
- Got-a-sec comes back as a second wandering encounter. Same sprite, new fight. Opens: "Just following up." Moves: Bumps The Thread ("Bumping this."), Per My Last Email ("Per my last email."), Hops On A Call ("Easier if we just hop on a call."). Win: "Good catch-up. Same time tomorrow?" Time runs out: "That's time. He's put a hold on your calendar."

**Boardroom.**
- IT guy by the big screen: "Try HDMI 2. No, the other HDMI 2."
- Catering guard: "These are for the two o'clock."
- Catering cart: "One sandwich left. Egg salad."
- The Calendar Hold, a floating calendar page that circles the table past both ways in to the Committee. Opens: "HOLD: 30 MIN." Moves: Recurring ("This repeats weekly."), Optional Attendee ("You're optional. Come anyway."), Runs Over ("We're at time. Two more things."). Win: "Declined." Time runs out: "It ran over. Of course it did." If it beats you, the Committee fight starts with 15 minutes less. Dodge it or win and you keep the full two hours.

Words still to settle with Jason for this: the name labels shown when the four new people talk (draft: Producer, Intern, IT, Catering) and the two fight names (draft: FOLLOWING UP, CALENDAR HOLD).

Design notes so you don't start cold:
- Art lives in `public/data/art.js`. People are a `CAST` entry: fifteen head rows for each of down, left and up, a palette, a body type, and a `face` spec that the portrait painter turns into a 32x32 portrait. Four new people can reuse existing head shapes with new colours: Producer on the Suit's side part (swap the grin rows for a plain mouth), Intern on the Strategist's flat top (swap the glasses rows for the plain `FACE` rows), IT guy on the Art Director's bob in dark colours, Catering on the CEO's bun (take the earring pixels out). Each needs a `HAIRS` entry. The Calendar Hold needs `sprite()` to accept a custom-drawn entry: a white page with a red header, two rings, grid dots, one purple blocked-out square with angry eyes, hovering with a floor shadow and bobbing a pixel on frame 1.
- New tiles: a catering cart. New icon: a clock for over the work table. Work table reuses `tableL` / `tableR`.
- Engine needs (Opus): room characters you can talk to (`kind: 'talk'` with a `copy` key and a portrait for any person, not only the six jobs: `dialogue.js` currently only shows faces for `ART.JOBS` and gotasec); more than one side fight (`fight-gotasec.js` is hard-wired to one enemy and tracks "won" by loot; make it a general side fight keyed by enemy id); a wanderer per room; the clock penalty carried from the Hold into the Committee; the studio boss started from table tiles.
- Wanderers ignore solid tiles, so their loops must be drawn on open floor and must not pass through a standing person. In the boardroom the only ways in to the Committee's table are the tiles at its two ends, so the Hold's loop should pass both.

### 2. One Small Tweak should change the card (PROPOSED, not approved)
Jason noticed that not blocking "Just one thing" changes nothing. Today only the Committee's first form can change the card (dog, legal line, bigger logo, make it pop). Proposal sent to him, no answer yet: each unblocked "Just one thing" makes one petty visible change that stays on the card: the line gets an exclamation mark, the picture moves two pixels left, the border turns brand blue. Notes when they land: "Now it has an exclamation mark." / "It moved two pixels left." / "The border is brand blue now." Each also needs a short name for the "Blocked:" strip. Get his yes before building.

He loved that the first hits on One Small Tweak do nothing and it takes a while to land one. Do not change that.

### 2b. Automatic blocks need to read as automatic
Jason let "Redline" and "One More Round" land without tapping and the game said BLOCKED. That was Headphones On doing its job (it blocks the enemy's next move by itself), but nothing told him so. He asked for the move to be cited, so a first patch is live: the line under BLOCKED now reads "Technologist: Headphones On!" when the block was automatic. Still to do: don't show the DEFEND ring at all when the next move is already blocked, and show a small headphones mark on the Technologist while the block is waiting. Confirm with him that it now makes sense.

### 2c. Card lines: he asked "are there only three lines the card could be?"
There are twelve; each run offers the three that match your brainstorm taste. If three feels thin to him, options are more lines per taste or letting him flip through more in Construction. Ask before building.

### 3. The Office Chair Derby (approved: "I want it in")
Our chocobo race. In the hallway between the studio and the boardroom, the Intern challenges you to a rolling-chair race. Tap on the beat to kick off the floor, swipe to dodge the mail cart and the wet floor sign. About thirty seconds, optional, nobody can lose anything. Winning puts a small trophy sticker on the card. It should feel silly and physical and use the beat like everything else in the game.
- Needs: a hallway scene (side-on, scrolling), seated-on-a-chair sprites for the leader and the Intern, obstacles, a trophy icon and sticker, a result beat, and a way to skip.
- Every word in it is new and must be settled with Jason first: the Intern's challenge, the yes/no choice, win and lose lines, the loot line.
- About a day and a half. A fresh agent should play it at phone size before Jason does.

### 4. After that
- Link previews in Slack, iMessage and email reading "Happy holidays from Acme". Needs the card's code moved out of the `#` part of the link and a small Vercel function. About half a day.
- The counter, worded "N cards sent". Needs a server.
- `public/soon.html` still says Agency Holiday Card. Jason asked for test address only so far.
- Open the real domain: buy it (ask first), add a `/:from` rewrite, take down the holding page when he says "push it".

## Words
Jason approves every word a player sees, and wants copy settled in chat before it's built. Never swap in a word he didn't approve.

Approved on 30 Nov: the title; both ending lines; the signature hint; the envelope line; both lines under the card ("another toy by jasondotcom.com", with another linked to agencyrpg.com, toy to adlib.live, jasondotcom.com to itself); the run strip wording; all twelve card lines; all twelve lines under the move buttons; the battle result lines; the opening ("It's December." / "You still owe everyone a card."); "about you" / "about whoever opens it"; "Which one's you?"; "It'll take four of you to rein in this brainstorm."; every line listed under the fuller rooms above.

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
Target is Monday 7 December 2026. With the rooms and the Chair Derby it is tight but doable.
