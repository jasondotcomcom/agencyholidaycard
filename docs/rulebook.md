# Happy Holidays From: the rulebook

Written by Fable (game designer, in charge). First version 18 Nov 2026, rewritten 30 Nov 2026 after Jason's playtests, and renamed the same day (it was Agency Holiday Card). Every agent builds to this. If something here is wrong, say so and change it here first.

## The point
Fun and shareable. People play a short game, then walk away with a holiday card that feels like theirs and send it around. Anyone can send one: a person, a company, a family. The card is the player's own work; no line may suggest a team made it for them. It will live at happyholidaysfrom.com (not bought yet). It is a plain happy-holidays card: no charity, no give button, no money anywhere.

## The game in one breath
It's December and nobody has started the holiday card. One tap and you're in the office. You choose a team of four, and collect the Three Cons: Concept, Construction, Consensus. Each is a room you explore with something to beat in it. What you do along the way quietly makes your card. At the end the Suit asks who it's from, the title comes back as HAPPY HOLIDAYS FROM and a blank, you sign the blank, and the card arrives finished, playing the song your run built.

About four minutes for someone who heads straight for each goal. The extras in each room and the chair race are optional.

## Where it comes from
- **PostRPG** (postrpg.com): you picked teammates and the pairing was the personalization. Nobody filled out a form.
- **AgencyRPG / PostAgencyRPG**: the satire of agency life is the fun. Sprawl was the cost.
- **adlib** (adlib.live): toy rules, music made live in the browser, taps that land on the beat, things you make travel in a link.
- **Final Fantasy and the 16-bit RPGs**: a love letter in structure only. Party, jobs, rooms to walk, menus with timed hits, a victory jingle, loot, a final boss with forms, one sincere scene. Our own names, art and music. None of their characters, names or melodies, ever.

## The Three Cons
| Con | Room | What you do | What it decides |
|---|---|---|---|
| Concept | The bullpen | A brainstorm throws ideas at you. Drag each one to the pinboard to keep it or to the shredder to kill it. Let go on the beat for a perfect. | Your taste: funny or sincere, nostalgic or modern, loud or quiet, about us or about them. |
| Construction | The studio | Beat the Deadline by building the card: drag a background, a picture, a line and a finish into place. On the beat it lands straight; off the beat it lands a little crooked, and stays that way. | The look and the line. |
| Consensus | The big conference room | Final boss in three forms: the Committee, the Committee Aligned, One Small Tweak. Its moves try to change your card: four from the Committee (the CEO's dog, a legal line, bigger holidays, "make it pop", which the Committee asks for as "Add a starburst!") and three petty ones from One Small Tweak (an exclamation mark, the picture two pixels left, a brand blue border). Block on the beat to protect it. The card ships at 5:00 no matter what. | What survives onto the card. |

"The Three Cons" is a joke inside the game (the Strategist's slide). It never appears on a card.

## The party
Six jobs, choose four, one of each at most. The title asks "Which one's you?": tap one of the six lined up under it to look at them (they step forward and say their line), and THAT'S ME to be them. Once chosen you are locked into slot one; a tap past the title without choosing takes the team offered, slot one still open. Then comes one screen, "Choose your team": four slots in a row like an old party select, each with arrows to flip through the jobs, showing the sprite, the name, a line and their two moves. Slot one is you. It opens with a team already in place, so one tap on the button starts the game. The two not chosen stand in the bullpen and talk.
Copywriter (drawn as Jason), Art Director, Suit, Strategist, Technologist, CEO.

(Until 1 Dec the team was gathered by walking up to people in the bullpen. Jason and a non-gamer both found it slow and unclear, so it was replaced.)

## The guide
The game says what to do. When the team walks into the bullpen the Strategist does the Three Cons bit and sends you at the brainstorm. From then on one short goal line sits under the room (BRAVE THE BRAINSTORM, TAKE THE ELEVATOR, BEAT THE DEADLINE, FACE THE COMMITTEE). Each goal keeps its own small marker (the cloud, the alarm clock, the eyes, the elevator's arrow). A big gold arrow over the goal was tried and removed on 1 Dec: Jason found the goal line clear enough without it. Nobody left standing in a room may be near enough to a goal to catch a tap meant for it.

## Battles
- **Turn-based, like a proper RPG.** Each party member has two moves of their own (`public/data/battles.js`). Pick a move, then land it on the beat for extra.
- **Nobody can lose.** Enemy moves drain a clock, never the party. When the clock runs out the fight just ends, with less to show for it.
- **The card is what's at stake** (1 Dec, after Jason: "feels like no actual stakes"). There is still no game over, because a fail screen at minute three kills the share. But every change the Committee lands stays on the card that ships, you watch it land (the card is on screen through the fight and takes the hit in red), and the maker's strip ends with a score: "Survived the Committee: 4 of 7", with "Not a pixel moved." at seven and "It shipped anyway." at none. Never block and you ship the Committee's card; block everything and you ship your own. To make that true, the Committee and One Small Tweak answer every party turn (`every: 1`); everyone else still waits for two. Side fights stay light: they cost loot and clock.
- **Timed defence.** When an enemy move lands, a tap on the beat blocks it.
- The Got-a-sec guy is the short side fight, twice: "Got a sec?" in the bullpen and "Following up" in the studio. The Calendar Hold is the boardroom's: lose to it and the Committee starts fifteen minutes down. The Committee is the long one.
- Every room has people to talk to, things to poke and one thing that comes after you. All of it can be skipped.
- Around that traditional base, the rooms' main events are more modern and hands-on: dragging, dropping, placing.

## Rules of feel
1. One clear thing to do on every screen, and the game says what it is (the guide and the goal line). This replaced "no instructions" on 1 Dec: that rule only worked for people who already play games.
2. No wrong moves. Any choice moves you forward and shapes the card. Only indecision costs you.
3. Everything lands on the beat. The game keeps its own clock that never stops, and audio is scheduled against it, so beats work even when a phone has sound asleep.
4. Encounters are visible and dodgeable. No random battles.
5. The song is complete from the first second. Wins add layers on top of a song that already works.
6. Judge by thumbs on a real phone, not by the spec.
7. Playing as quickly as possible: four minutes is the target, since most people won't give it more. The only thing asked up front is the team, and one tap accepts the one offered. The signature is asked once, at the very end. The name of the game is played three times only: the title's blank, the Suit's bench line, the signing. Nobody knows it's a game.
8. The game can roast the process. The card lands warm, and the ending scene has no jokes in it.

## Look
- **16-bit, hand-drawn.** Black outlines, three or four tones per colour, eyes with whites and pupils. Jason's reference is the classic 16-bit RPG character sheets; his approved bar is the Copywriter sprite and portrait.
- Walking sprites are 16 wide by 24 tall and stand on a 16x16 tile grid, anchored by the feet. Everyone who speaks has a separate 32x32 portrait.
- A room is one screen, 12 tiles wide by 10 tall (192 by 160), no scrolling.
- Phone first, portrait, 390 wide. The room sits at the top at a whole-number scale with crisp pixels. Everything below it is the panel: dialogue, battle commands, the card taking shape.
- All art is rows of palette characters in `public/data/art.js`. No image files.
- Every floor has its own colours, so you know you've gone somewhere: the bullpen is blue-grey carpet and cream walls, the studio sand and mint, the boardroom plum and walnut.
- After Construction the office lights go down and the holiday lights come on. That is the mid-game moment.
- The bullpen has the office tree and, under the windows, a menorah showing tonight's number of candles (all eight outside Hanukkah). It is never the butt of a joke and the Committee never touches it.

## Sound
- All synthesized in the browser with Web Audio. No audio files.
- One song, in `public/data/song.js`: a walking version and a battle version of the same tune.
- Three layers unlock during play, one per Con. A fourth layer, the bells, plays only when the finished card arrives.
- The title screen says: "Turn your sound on for full holiday experience".

## Controls
- Phone: drag anywhere to walk (four directions). Tap a person or thing to walk over and use it. In fights, big buttons in the panel within thumb reach. In Concept and Construction, pick things up and drag them.
- Desktop: arrows or WASD, space or enter to use. Every drag has a keyboard way to do the same thing.
- Any touch wakes the audio.

## The card
- 160 by 112 pixels of pixel art, scaled up crisp. Made of: a background, a picture, a line, a finish, any loot you found as stickers, and whatever the Committee managed to change.
- Nine backgrounds, nine pictures and nine finishes. Each game offers three of each: the two that best fit the brainstorm's taste and one wildcard, so two games rarely build from the same shelf.
- One picture changes the words: with the Got-a-sec guy on the card, the line opens "Got a sec?" (Jason's idea, 1 Dec).
- Card lines come from a bank written by Fable and approved by Jason, chosen by taste, in the maker's own voice (always "I"), with the signature in the sign-off. A skipped signature signs as jasondotcom.com. Nothing is written live by a model.
- The whole card is stored in its link. No accounts, no database. The link says who it's from (`/acme?c=...`; links made before 1 Dec have `#c=` and still open). A card link previews as itself in Slack, iMessage and email: its title is the envelope line and its picture is the card, drawn on the server by the same card code. Opening one shows an envelope reading "Happy holidays from ACME", then the card, then offers "make your own". Under every card: "made by playing happyholidaysfrom.com" and "another toy by jasondotcom.com". Under the maker's own card, a short strip says how they played.
- Under every card, above the made-by line: "N holiday cards" (Jason, 10 Dec: reads straight into "made by playing…" below). One number on a small server (`api/count.js`); a finished, signed card adds one. The cards themselves are still never stored.

## Words
Jason approves every word a player sees. Everything in `public/data/copy.js`, `ideas.js`, `battles.js` and `card.js` is a draft until he says so, except lines marked approved. Never swap in a word he didn't approve. No em dashes for drama, no explaining the joke.

## How it's built
- Static site served from `public/`. No build step. ES modules, one canvas, plain JS.
- `public/data/` belongs to the designer: art, song, rooms, battles, card, words. The engine reads it and never edits it. Rooms are data so new rooms don't touch engine code.
- `public/js/` is the engine. `docs/interfaces.md` says which agent owns which file.
- The card state is one plain object that can be turned into a link (`public/js/state.js`).
- Nothing goes live on the front page until Jason says "push it." Work in progress goes on a test page he can open on his phone.

## Who does what
- **Fable**: this rulebook, all art, the song, the card's look, every word, briefs, review.
- **Opus**: the engine: rooms, battles, drag scenes, audio, the card page.
- **Sonnet / Haiku**: tests, link and sprite checks.
- **A fresh agent** that hasn't seen the build plays it at phone size before Jason does.

## Open, for Jason
- The remaining draft words: move names for the Art Director, Suit and Strategist, the first Got-a-sec's and the Committee's lines, the names of the card pieces.
- Buying happyholidaysfrom.com, once he has tested the game.
