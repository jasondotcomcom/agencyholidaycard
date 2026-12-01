# Who owns what, and how the pieces meet

Three engine agents are building at once in this folder. Stay inside your files. If you need something from a file you don't own, use what it already exports; if that isn't enough, write down what you need in your report instead of editing it.

Nobody but the designer edits `public/data/` or `docs/rulebook.md`.

## Files

**Agent A, core** owns: `main.js`, `room.js`, `battle.js` (keep its exports working as they are), `audio.js`, `input.js`, `render.js`, `dialogue.js`, `menus.js`, `logic.js`, `state.js`, `card.js` (the small panel under the room), `index.html`, `tools/e2e.py`, `test/logic.test.mjs`, and new files `turnbattle.js`, `fight-gotasec.js` (rewrite), `fight-committee.js`, `ending.js`, `test/battle.test.mjs`.

**Agent B, drag scenes** owns: `fight-concept.js` (rewrite), `construct.js` (replace the stub), new `logic-drag.js`, `test/drag.test.mjs`, `tools/e2e-drag.py`.

**Agent C, the card** owns: `cardview.js` and `cardscene.js` (replace the stubs), new `logic-card.js`, `test/card.test.mjs`, `tools/e2e-card.py`.

## Scene contract (already in main.js)
A scene is an object with `name`, and any of: `enter()`, `exit()`, `update(dt, now)`, `draw(now)`, `place()` (on resize), `onButton(id, t, p)`, `onDown(p, t)`, `onMove(p, t, start)`, `onUp(p, t, start)`, `onTap(p, t)`, `onSwipe(dir, t, start)`, `onKey(k, t)`.
`p` is in CSS pixels on the canvas. `t` is the game clock at the moment of the event, already latency-adjusted (`audio.tapTime()`); judge it with the helpers in `logic.js` / `battle.js`. `onMove` and `onUp` are new: they fire for any pointer drag that didn't start on a button.

`game` gives scenes: `state`, `run`, `sides`, `dialogue`, `audio`, `transition(fn)`, `setScene(s)`, `returnToRoom()`, `startFight(id, after)`, `startConstruct(after)`, `startCard({ received })`.

## State (state.js)
```
{ agency, party[4], bench[2], taste{tone,era,volume,about}, loot[], cons{concept,construction,consensus},
  card{ bg, pic, line, finish, crooked[], tweaks[] } }
```
`toLink(state)` / `fromLink(link)` turn it into `#c=...` and back.

## Room and enemy data the engine reads (30 Nov)
- `people: [{ id, x, y, dir }]` in a room: someone standing on that tile, drawn with `ART.sprite(id, dir)`, solid. Tap (or use from next to them) to talk: `ART.portrait(id)`, `COPY.people[id].name`, `COPY.people[id].line` (a list). They turn to you while talking, then back.
- A `kind: 'wander'` npc walks its `loop` (open floor, clear of people) and starts a side fight `ENEMIES[encounter]` when it catches you. `sprite` may be any sprite id, including `'hold'`. Without `after` it parks when its fight is over and says `COPY[encounter].after`; with `after: 'leave'` it is gone for good, win or timeout, even if the room is built again.
- `until: <con>` on a wanderer: it is removed the moment `state.cons[con]` is true (and absent if the room is built after), fought or not. Nothing is recorded in `game.sides` for that, so no penalty.
- Side fights (`fight-gotasec.js`, `SideFight`) work for any single-form ENEMIES entry with a `sprite`; `loot` is given on a win. Which are over lives in `game.sides` (`{ id: 'win' | 'timeout' }`), never in the card state or link.
- `penalty: { fight, minutes }` on an enemy: if its side fight times out, the named fight starts with that many minutes less (a fight with `shipsAt` then opens later in the day).
- A thing's `marker` is an `ART.ICONS` id that bobs over the middle of its tiles until it is beaten (or, for an exit, once it opens).

## Hand-offs
- **Concept fight** (`fight-concept.js`, B): same class name and static methods as today (`ConceptFight`, `won(state)`, `intro()`), same constructor `(game, after)`. A's code starts it with `game.startFight('concept', after)`.
- **Construction** (`construct.js`, B): `new ConstructScene(game, after)`, static `won(state)`. On finish: fill `state.card` (`bg`, `pic`, `line` index, `finish`, `crooked`), set `state.cons.construction = true`, `audio.unlockLayer('construction')`, show `COPY.construction.win`, then `after()`. A's room code starts it when a boss thing has `scene: 'construct'`.
- **Card drawing** (`cardview.js`, C): `drawCardArt(ctx, state, x, y, scale, now)` draws the 160x112 card at CSS x,y at a whole-number scale. B uses it for the live card during Construction. A uses it on the boardroom screen and in the panel. It must draw sensibly when parts of `state.card` are still null (blank card, then whatever is chosen so far).
- **Card scene** (`cardscene.js`, C): `new CardScene(game, { received })`. A's ending calls `game.startCard()`; A's boot calls `game.startCard({ received: true })` when the page opens with a `#c=` link (after putting the decoded state in `game.state`).
- **Layers**: `audio.unlockLayer(name)`; names are in `SONG.layerOrder`. The `card` layer is unlocked by the card scene.

## Checks everyone runs
`node --check` on your files, `node tools/check-data.mjs`, your own logic tests, and a Playwright run at 390x740 with touch (serve `public/` on your own port: A 8765, B 8766, C 8767). No page or console errors. Look at your screenshots.

## The Office Chair Derby (1 Dec)
- Data: `public/data/derby.js` (`DERBY`), words in `COPY.derby`, art `ART.rider()`, `ART.emptyChair()`, `ART.PROPS`, hallway tiles. The studio's elevator has `to: 'derby'`.
- Scene: `public/js/derby.js`, `new DerbyScene(game, after)`, name `'derby'`. Steps: `arrive` -> `ask` (dialogue with NOT NOW / RACE) -> `sit` -> `name` -> `count` (one `COPY.derby.count` entry per beat, GO on the last) -> `race` -> `finish` -> `result` -> `done`. `after(how)` runs with `'declined' | 'win' | 'lose'`.
- Rules: `public/js/logic-derby.js`, pure (node-testable): `createRace`, `kick` (judged like a fight's timed hit, against the nearest beat with the race's own `DERBY.perfectWindow`, one kick per beat, nothing within `minGap` beats of the last kick; a kick recognised late still counts from its touch-down time), `changeLane`, `step`, `internPace` (with a leash: two bands ahead he waits for you, but he is over the line by `FINISH_BY` = 40 s after GO whatever happens), `simulate` (bots for tests and tuning). Positions are hallway px at the toe of each chair. Tests: `test/derby.test.mjs`.
- main.js: `game.ride('derby')` -> `game.startDerby()`: once per run (`game.derbyDone`); always goes on to `goRoom('boardroom')`. The race plays `DERBY.song`; the scene sets the song back to `'walk'` before the boardroom. `?skip=derby`: party gathered, Concept and Construction done, in the hallway.
- Input: tap anywhere = kick (judged at touch-down; a touch counts once it lifts or has stayed still 90 ms, so a swipe never kicks), vertical swipe anywhere = lane, space/enter = kick, up/down (W/S) = lane.
- Win: `'cup'` goes into `state.loot` (the link carries it like any loot). The card places up to five stickers (`MAX_LOOT` in logic-card.js); the fifth goes on the left edge. Four or fewer draw exactly as before.
- Test hooks: `__game.derby` (phase, `you`/`intern` positions and speeds, lane, obstacles, kicks, crashes, winner, margin, chevron, panel rects), `__game.derbyDone`, `__game.debug.startDerby()`, `__game.debug.derbyForce('win' | 'lose')` (mid-race). Playwright: `tools/e2e-derby.py`, shared player in `tools/e2e_derby.py`.
