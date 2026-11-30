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

`game` gives scenes: `state`, `dialogue`, `audio`, `transition(fn)`, `setScene(s)`, `returnToRoom()`, `startFight(id, after)`, `startConstruct(after)`, `startCard({ received })`.

## State (state.js)
```
{ agency, party[4], bench[2], taste{tone,era,volume,about}, loot[], cons{concept,construction,consensus},
  card{ bg, pic, line, finish, crooked[], tweaks[] } }
```
`toLink(state)` / `fromLink(link)` turn it into `#c=...` and back.

## Hand-offs
- **Concept fight** (`fight-concept.js`, B): same class name and static methods as today (`ConceptFight`, `won(state)`, `intro()`), same constructor `(game, after)`. A's code starts it with `game.startFight('concept', after)`.
- **Construction** (`construct.js`, B): `new ConstructScene(game, after)`, static `won(state)`. On finish: fill `state.card` (`bg`, `pic`, `line` index, `finish`, `crooked`), set `state.cons.construction = true`, `audio.unlockLayer('construction')`, show `COPY.construction.win`, then `after()`. A's room code starts it when a boss thing has `scene: 'construct'`.
- **Card drawing** (`cardview.js`, C): `drawCardArt(ctx, state, x, y, scale, now)` draws the 160x112 card at CSS x,y at a whole-number scale. B uses it for the live card during Construction. A uses it on the boardroom screen and in the panel. It must draw sensibly when parts of `state.card` are still null (blank card, then whatever is chosen so far).
- **Card scene** (`cardscene.js`, C): `new CardScene(game, { received })`. A's ending calls `game.startCard()`; A's boot calls `game.startCard({ received: true })` when the page opens with a `#c=` link (after putting the decoded state in `game.state`).
- **Layers**: `audio.unlockLayer(name)`; names are in `SONG.layerOrder`. The `card` layer is unlocked by the card scene.

## Checks everyone runs
`node --check` on your files, `node tools/check-data.mjs`, your own logic tests, and a Playwright run at 390x740 with touch (serve `public/` on your own port: A 8765, B 8766, C 8767). No page or console errors. Look at your screenshots.
