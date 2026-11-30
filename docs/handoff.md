# Handoff: where the game stands, 30 Nov 2026

For a fresh Claude session picking this up. Read `docs/rulebook.md` first, then this. Where they disagree, this note wins, and the rulebook should be updated to match as the work is done.

## Where everything is
- Code: GitHub `jasondotcomcom/agencyholidaycard`, branch `main`. Static site in `public/`, no build step.
- Live test: `https://agencyholidaycard.vercel.app/test` (Vercel project `agencyholidaycard`, team `jason-pickars-projects`). Pushing `main` deploys it. The front page `/` redirects to a holding page, `public/soon.html`, until Jason says "push it".
- An older private test page also exists as a Claude artifact; the Vercel address replaces it.
- `docs/interfaces.md`: which engine file does what. `tools/e2e.py`, `tools/e2e-drag.py`, `tools/e2e-card.py`: full playthrough checks (Playwright, phone sizes). `test/*.mjs`: logic tests. `tools/check-data.mjs`: data check. All were passing at the last push.

## What's built
The whole game, first tap to finished card: title, pick who you are and gather a party of four in the bullpen, turn-based Got-a-sec fight, drag-and-drop Brainstorm (Concept), elevator, the studio and the Deadline (Construction, drag pieces onto the card), lights out, the boardroom and the Committee in three forms (Consensus), the ending, sign the card, the card with share link, and the received-card view. 16-bit hand-drawn cast with portraits, three rooms, bosses, card art, one song with four layers.

## Decided on 30 Nov, NOT built yet: the rename
Jason's decisions, in his words where quoted.

1. **The name is now "Happy Holidays From".** "Agency Holiday Card drops entirely, it's much bigger." Planned domain: `happyholidaysfrom.com`. It is available but NOT bought: Jason wants to test the game first. Do not buy it without asking him. (`agencyholidaycard.com` is no longer his.)
2. **Anyone can send one.** Not only agencies: a person, a company, a family. The jobs and the office jokes stay as they are.
3. **The card is the player's own work.** "You made it by playing happyholidaysfrom.com. It's from you and your effort, no one else takes credit. The card is the triumphant endgame screen that everyone can share if they want." No line may suggest a team made it for the sender.
4. **How the name is played**: clever, "not overbearing and not confusing or crazily 4th-wall breaking". The agreed shape:
   - Title screen: "HAPPY HOLIDAYS FROM" and a blinking blank.
   - One line in the bullpen from the Suit about not knowing who the card is from. Draft: "They haven't told me their name. I said we'd see." (It replaces his current bench line.)
   - Ending: the card is done, someone asks "Who's it from?", and the player signs it. The title comes back and the name is typed into the blank. No form-style prompt.
   - That's it. Three appearances. No character who knows it's a game, no "Client" character, no repeating the joke.
5. **The name field is a signature**: your name, your company, your family. If skipped, the card signs as `jasondotcom.com`, with a link to Jason's site.
6. **Links say who it's from**: `happyholidaysfrom.com/acme`.
7. **The envelope** on a received card says "Happy holidays from ACME" before it's opened.
8. **Under every card**: "Made by playing happyholidaysfrom.com", plus a small credit to jasondotcom.com like his other toys carry.
9. **The win screen shows how you played**: a short strip under the card (not on it) with the run: perfects landed, ideas kept and killed, what was blocked.
10. **Link previews** in Slack, iMessage and email should read "Happy holidays from Acme". This needs the card's code moved out of the `#` part of the link into a part the server can read, and a small Vercel function to write the preview title. About half a day. Do it after the rest.
11. **The counter** wording becomes "N cards sent". It needs a server and can wait.

Approved by Jason on 30 Nov ("yes to both"):
- The ending is simply signing: someone asks "Who's it from?" and the player signs. The "client finally writes back" device is dropped.
- These card lines, in the maker's own voice, are the right voice and can go in the bank: "I beat a brainstorm, a deadline and a committee for this." / "This card survived a committee. Barely." / "You're worth three boss fights." / "Made this one myself. Thinking of you." The rest of the bank still needs a pass in the same voice, alongside plain warm lines that don't mention the game; settle those with him in chat.

## Words
Jason approves every word a player sees, and wants copy settled in chat before it's built. Approved so far: the title-screen sound line, "It's December.", the Copywriter, Technologist and CEO move names, "THAT'S ME / NOT ME / JOIN US / NOT NOW" have been played without objection but never explicitly approved. Still drafts: the Art Director, Suit and Strategist moves, enemy moves and lines, the card lines (which now need a pass so they work for any sender, in the maker's voice), the ending lines, the names of the card pieces.

## Not tested by anyone yet
Sound on a real phone, real thumbs on the drag scenes and the timed hits, the phone keyboard on the signature screen, the phone's share sheet. Jason has only played the first room on his phone so far. Expect two or three rounds of feel notes.

## How Jason works
He directs by feel and gives short, direct notes. Lead with the outcome, keep replies short, bring a recommendation rather than options. He's usually on his phone. Art quality matters a lot to him: the approved bar is the hand-drawn Copywriter sprite and portrait (he is the Copywriter). Fable does design, art, music and words; Opus builds; a fresh agent playtests before he does.

## Launch
Target was Monday 7 December 2026, depending on his test rounds, the copy, and the domain.
