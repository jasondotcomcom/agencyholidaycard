# Handoff: where the game stands, 30 Nov 2026

For a fresh Claude session picking this up. Read `docs/rulebook.md` first, then this. Where they disagree, this note wins, and the rulebook should be updated to match as the work is done.

## Where everything is
- Code: GitHub `jasondotcomcom/agencyholidaycard`, branch `main`. Static site in `public/`, no build step.
- Live test: `https://agencyholidaycard.vercel.app/test` (Vercel project `agencyholidaycard`, team `jason-pickars-projects`). Pushing `main` deploys it. The front page `/` redirects to a holding page, `public/soon.html`, until Jason says "push it".
- An older private test page also exists as a Claude artifact; the Vercel address replaces it.
- `docs/interfaces.md`: which engine file does what. `tools/e2e.py`, `tools/e2e-drag.py`, `tools/e2e-card.py`: full playthrough checks (Playwright, phone sizes). `test/*.mjs`: logic tests. `tools/check-data.mjs`: data check. All were passing at the last push.

## What's built
The whole game, first tap to finished card: title, pick who you are and gather a party of four in the bullpen, turn-based Got-a-sec fight, drag-and-drop Brainstorm (Concept), elevator, the studio and the Deadline (Construction, drag pieces onto the card), lights out, the boardroom and the Committee in three forms (Consensus), the ending, sign the card, the card with share link, and the received-card view. 16-bit hand-drawn cast with portraits, three rooms, bosses, card art, one song with four layers.

## The rename: built 30 Nov, on the test address
The game is now "Happy Holidays From". Planned domain `happyholidaysfrom.com`: available, NOT bought, Jason wants to test first. Do not buy it without asking him. (`agencyholidaycard.com` is no longer his.)

Built and passing every check:
- Title screen: "HAPPY HOLIDAYS FROM" and a blinking blank.
- The Suit's bench line: "They haven't told me their name. I said we'd see." (Only seen when he's left behind. Jason is fine with that.)
- Ending: "It's done." then the Suit asks "Who's it from?". The title comes back and the player types the signature into the blank. No "client writes back".
- The signature is a name, a company, a family. Skipped, the card signs as `jasondotcom.com` with a link to his site. Until it's signed the card just says "Happy holidays".
- Links say who it's from: `/test/acme-sons#c=...` on the test address (`/acme-sons` on the real domain later; that needs a `/:from` rewrite in `vercel.json` and the front page opened up).
- The envelope on a received card: "Happy holidays from ACME".
- Under every card: "Made by playing happyholidaysfrom.com" (links to the game's own front for now), then "another toy by jasondotcom.com" with another -> agencyrpg.com, toy -> adlib.live, jasondotcom.com -> jasondotcom.com.
- Under the maker's own card, how they played: "4 perfects. 5 ideas kept, 3 killed. Blocked: the dog, the bigger logo." The run lives in `game.run`, never in the link.
- The card bank is twelve lines in the maker's voice, always "I", for any sender.

Not built yet:
- Link previews in Slack, iMessage and email reading "Happy holidays from Acme". Needs the card's code moved out of the `#` part of the link and a small Vercel function. About half a day.
- The counter, worded "N cards sent". Needs a server.
- `public/soon.html` (the front page) still says Agency Holiday Card. Jason asked for test address only.

## Words
Jason approves every word a player sees, and wants copy settled in chat before it's built. Approved on 30 Nov: the title, the Suit's bench line, the two ending lines, the signature hint, the envelope line, both lines under the card, the run strip wording, and all twelve card lines. Approved earlier: the title-screen sound line, "It's December.", the Copywriter, Technologist and CEO move names. "THAT'S ME / NOT ME / JOIN US / NOT NOW" have been played without objection but never explicitly approved. Still drafts: the Art Director, Suit and Strategist moves, enemy moves and lines, the names of the card pieces.

## Not tested by anyone yet
Sound on a real phone, real thumbs on the drag scenes and the timed hits, the phone keyboard on the signature screen, the phone's share sheet. Jason has only played the first room on his phone so far. Expect two or three rounds of feel notes.

## How Jason works
He directs by feel and gives short, direct notes. Lead with the outcome, keep replies short, bring a recommendation rather than options. He's usually on his phone. Art quality matters a lot to him: the approved bar is the hand-drawn Copywriter sprite and portrait (he is the Copywriter). Fable does design, art, music and words; Opus builds; a fresh agent playtests before he does.

## Launch
Target was Monday 7 December 2026, depending on his test rounds, the copy, and the domain.
