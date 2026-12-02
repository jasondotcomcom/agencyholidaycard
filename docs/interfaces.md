# Who owns what, and how the pieces meet

Three engine agents are building at once in this folder. Stay inside your files. If you need something from a file you don't own, use what it already exports; if that isn't enough, write down what you need in your report instead of editing it.

Nobody but the designer edits `public/data/` or `docs/rulebook.md`.

## Files

**Agent A, core** owns: `main.js`, `team.js`, `logic-team.js`, `test/team.test.mjs`, `room.js`, `battle.js` (keep its exports working as they are), `audio.js`, `input.js`, `render.js`, `dialogue.js`, `menus.js`, `logic.js`, `state.js`, `card.js` (the small panel under the room), `index.html`, `tools/e2e.py`, `test/logic.test.mjs`, and new files `turnbattle.js`, `fight-gotasec.js` (rewrite), `fight-committee.js`, `ending.js`, `test/battle.test.mjs`.

**Agent B, drag scenes** owns: `fight-concept.js` (rewrite), `construct.js` (replace the stub), new `logic-drag.js`, `test/drag.test.mjs`, `tools/e2e-drag.py`.

**Agent C, the card** owns: `cardview.js` and `cardscene.js` (replace the stubs), new `logic-card.js`, `test/card.test.mjs`, `tools/e2e-card.py`.

## Scene contract (already in main.js)
A scene is an object with `name`, and any of: `enter()`, `exit()`, `update(dt, now)`, `draw(now)`, `place()` (on resize), `onButton(id, t, p)`, `onDown(p, t)`, `onMove(p, t, start)`, `onUp(p, t, start)`, `onTap(p, t)`, `onSwipe(dir, t, start)`, `onKey(k, t)`.
`p` is in CSS pixels on the canvas. `t` is the game clock at the moment of the event, already latency-adjusted (`audio.tapTime()`); judge it with the helpers in `logic.js` / `battle.js`. `onMove` and `onUp` are new: they fire for any pointer drag that didn't start on a button.

`game` gives scenes: `state`, `run`, `sides`, `dialogue`, `audio`, `transition(fn)`, `setScene(s)`, `startTeam()`, `goRoom(id)`, `returnToRoom()`, `startFight(id, after)`, `startConstruct(after)`, `startCard({ received })`.

## State (state.js)
```
{ agency, party[4], bench[2], taste{tone,era,volume,about}, loot[], cons{concept,construction,consensus},
  card{ bg, pic, line, finish, crooked[], tweaks[] } }
```
`linkCode(state)` is the card's code (base64url JSON). `toQuery(state)` is `?c=CODE`, the shape every new link has; `toLink(state)` is the old `#c=CODE`. `fromLink(link)` reads either, `fromCode(code)` reads a bare code.

## Link previews (1 Dec)
- `server/preview.js`: a code -> the state, the preview title (`envelopeText`), and the 1200x630 PNG. It runs `public/js/cardview.js` unchanged on `server/softcanvas.js` (a tiny canvas: fillRect, drawImage, pixel reads), so the picture is the card. `server/png.js` writes the PNG.
- `api/card-page.js`: the game page with that card's `og:title` / `og:image`. `vercel.json` sends `/test/:from` here only when the link carries `?c=`; everything else is a plain file. `api/card-image.js`: `/api/card-image?c=CODE` -> the PNG (a bad code redirects to `/preview.png`).
- `public/preview.png` is the general preview, drawn by `node tools/preview-image.mjs`. The `og:image` address in `index.html` is absolute and names the test domain: change it with the domain.
- `tools/dev-server.mjs [port]` serves the site as the host does (rewrites and both functions). `tools/e2e-card.py` starts it. `node test/preview.test.mjs` checks titles, tags and pixels.

## Room and enemy data the engine reads (30 Nov)
- `people: [{ id, x, y, dir }]` in a room: someone standing on that tile, drawn with `ART.sprite(id, dir)`, solid. Tap (or use from next to them) to talk: `ART.portrait(id)`, `COPY.people[id].name`, `COPY.people[id].line` (a list). They turn to you while talking, then back.
- A `kind: 'wander'` npc walks its `loop` (open floor, clear of people) and starts a side fight `ENEMIES[encounter]` when it catches you. `sprite` may be any sprite id, including `'hold'`. Without `after` it parks when its fight is over and says `COPY[encounter].after`; with `after: 'leave'` it is gone for good, win or timeout, even if the room is built again.
- `until: <con>` on a wanderer: it is removed the moment `state.cons[con]` is true (and absent if the room is built after), fought or not. Nothing is recorded in `game.sides` for that, so no penalty.
- Side fights (`fight-gotasec.js`, `SideFight`) work for any single-form ENEMIES entry with a `sprite`; `loot` is given on a win. Which are over lives in `game.sides` (`{ id: 'win' | 'timeout' }`), never in the card state or link.
- `penalty: { fight, minutes }` on an enemy: if its side fight times out, the named fight starts with that many minutes less (a fight with `shipsAt` then opens later in the day).
- A thing's `marker` is an `ART.ICONS` id that bobs over the middle of its tiles until it is beaten (or, for an exit, once it opens).
- Move `effect: 'focus'` (1 Dec, Headphones On): `partyMove` sets `b.mods.focus = 2` (and `focusBy`) after the move's own hit; each later tapped party hit uses one charge and is `r.perfect` (`r.focused`) whatever its timing, perfectOnly forms included; no tap (ring ran out, `partyMove(..., { tapped: false })`) keeps the charges; using it again resets to 2, never more; form changes keep them, a new fight starts at 0. The scene shows `BATTLE_COPY.focus`, a gold headphones mark with one pip per charge on that member, and the aim ring filled gold (`drawRing(..., { gold })`); hooks `sceneObj.focusMark`, `sceneObj.ringGold`, log `onBeat`/`focused`. `'block'` still works but no move uses it.

## Hand-offs
- **Concept fight** (`fight-concept.js`, B): same class name and static methods as today (`ConceptFight`, `won(state)`, `intro()`), same constructor `(game, after)`. A's code starts it with `game.startFight('concept', after)`.
  Besides dragging (and the arrow keys), a tap on the shredder or the pinboard (down and up on the target, `D.tapSend` / `D.tapTarget`, margin `TAP_MARGIN`) sends the ready note there: it flies `TOSS_TIME` (0.2 s) on an arc, then lands exactly like a drop, judged at the tap's time (touch-down for a quick tap, lift for a long press). With no note ready a tap on a target does nothing. The first-note hint (`D.hintDue`) plays unless that note was moved or sent; none with reduced motion.
- **Construction** (`construct.js`, B): `new ConstructScene(game, after)`, static `won(state)`. On finish: fill `state.card` (`bg`, `pic`, `line` index, `finish`, `crooked`), set `state.cons.construction = true`, `audio.unlockLayer('construction')`, show `COPY.construction.win`, then `after()`. A's room code starts it when a boss thing has `scene: 'construct'`.
- **Card drawing** (`cardview.js`, C): `drawCardArt(ctx, state, x, y, scale, now)` draws the 160x112 card at CSS x,y at a whole-number scale. B uses it for the live card during Construction. A uses it on the boardroom screen and in the panel. It must draw sensibly when parts of `state.card` are still null (blank card, then whatever is chosen so far).
- **Card scene** (`cardscene.js`, C): `new CardScene(game, { received })`. A's ending calls `game.startCard()`; A's boot calls `game.startCard({ received: true })` when the page opens with a card link (`?c=`, or an old `#c=`) (after putting the decoded state in `game.state`).
- **Layers**: `audio.unlockLayer(name)`; names are in `SONG.layerOrder`. The `card` layer is unlocked by the card scene.

## Checks everyone runs
`node --check` on your files, `node tools/check-data.mjs`, your own logic tests, and a Playwright run at 390x740 with touch (serve `public/` on your own port: A 8765, B 8766, C 8767). No page or console errors. Look at your screenshots.

## The Office Chair Derby (1 Dec)
- Data: `public/data/derby.js` (`DERBY`), words in `COPY.derby`, art `ART.rider()`, `ART.emptyChair()`, `ART.PROPS`, hallway tiles (with `DERBY.skin` set, every hallway tile is drawn as `'<tile>@<skin>'`, plain if that one is missing; `skinned(id)` in derby.js, hook `sceneObj.hall.ids`). The studio's elevator has `to: 'derby'`.
- Scene: `public/js/derby.js`, `new DerbyScene(game, after)`, name `'derby'`. Steps: `arrive` -> `ask` (dialogue with NOT NOW / RACE) -> `sit` -> `name` -> `count` (one `COPY.derby.count` entry per beat, GO on the last) -> `race` -> `finish` -> `result` -> `done`. `after(how)` runs with `'declined' | 'win' | 'lose'`.
- Rules: `public/js/logic-derby.js`, pure (node-testable): `createRace`, `kick` (judged like a fight's timed hit, against the nearest beat with the race's own `DERBY.perfectWindow`, one kick per beat, nothing within `minGap` beats of the last kick; a kick recognised late still counts from its touch-down time), `changeLane`, `step`, `internPace` (with a leash: two bands ahead he waits for you, but he is over the line by `FINISH_BY` = 40 s after GO whatever happens), `simulate` (bots for tests and tuning). Positions are hallway px at the toe of each chair. Tests: `test/derby.test.mjs`.
- main.js: `game.ride('derby')` -> `game.startDerby()`: once per run (`game.derbyDone`); always goes on to `goRoom('boardroom')`. The race plays `DERBY.song`; the scene sets the song back to `'walk'` before the boardroom. `?skip=derby`: party gathered, Concept and Construction done, in the hallway.
- Input: tap anywhere = kick (judged at touch-down; a touch counts once it lifts or has stayed still 90 ms, so a swipe never kicks), vertical swipe anywhere = lane, space/enter = kick, up/down (W/S) = lane.
- Win: `'cup'` goes into `state.loot` (the link carries it like any loot). The card places up to five stickers (`MAX_LOOT` in logic-card.js); the fifth goes on the left edge. Four or fewer draw exactly as before.
- Test hooks: `__game.derby` (phase, `you`/`intern` positions and speeds, lane, obstacles, kicks, crashes, winner, margin, chevron, panel rects), `__game.derbyDone`, `__game.debug.startDerby()`, `__game.debug.derbyForce('win' | 'lose')` (mid-race). Playwright: `tools/e2e-derby.py`, shared player in `tools/e2e_derby.py`.

## The team screen and the guide (1 Dec)
- Flow: title tap -> `TeamScene` (`public/js/team.js`, name `'team'`) -> the bullpen. The title's music carries on (nothing on the team screen touches audio but the flip tick, `stinger('good')`).
- Team screen: four slots (`COPY.team.title`, `COPY.team.you` on slot one, `COPY.jobs[id].name` under each walking sprite, `ICONS.flipUp`/`flipDown`), a detail box for the selected slot (portrait, `COPY.jobs[id].name` and `.line`, the two `MOVES[id]` names as chips) and one button `COPY.team.go` (button id `'go'`). Opens with `DEFAULT_TEAM` (copywriter, artdirector, strategist, technologist). Top/bottom third of a slot or a vertical swipe on it flips it (previous/next job, skipping jobs held by the other slots); its middle selects it. Keys: left/right select, up/down flip, enter/space go. Go: `state.party` = the slots in order (slot one leads), `state.bench` = the other two in `ART.JOBS` order.
- Pure rules in `public/js/logic-team.js`: `DEFAULT_TEAM`, `flipSlot`, `validTeam`, `teamFromSlots`, `benchSpots` (the Strategist, if benched, takes the first spot), `goalOf(room, cons)`, `markerRect`, `goalRects`, `hitsGoal`, `spriteRect`, `vSwipe`. Tests: `test/team.test.mjs`.
- Room data: `start` (every room, the bullpen too), `bench: [{x, y, dir}]` (where the two not chosen stand, solid; they say `COPY.bench[job]` with face and name), `arrive: [copy keys]` (played as one dialogue the first time the room is entered in a run, before anyone moves; `game.arrived` holds the rooms done). `recruits` and the in-room gathering are gone.
- The goal: `COPY.goals[room.con]` until that Con is won, then `COPY.goals.exit`. Drawn as a gold strip directly under the room (hidden during dialogue). No big arrow in the room (removed 1 Dec at the creative director's call: the goal line is enough); the goal thing (the boss, then the exit) shows only its own small marker (storm, clock, eyes, the small arrow over an open elevator), as every marked thing does.
- Taps in a room: the goal first (its tiles, its marker, or within half a tile of them), then a person or a benched job only on their own sprite (16x24), then the tile.
- A tap below the room (the panel, where a thumb slides to steer) uses what the leader is next to: `useNear()` in room.js, what they face first, then the goal if beside them, then the other three tiles; the leader turns to it. Nothing beside them: nothing. Off for `PAD_REST` (0.35 s) after a dialogue closes, so the tap that ends a line can't reopen it. Sliding there still steers; taps in the room are unchanged. Playthrough: `tools/e2e-pad.py`.
- Skips: `?skip=team` (the team screen), `?skip=room` (the bullpen with the default team, after the guide), `?skip=gather` (the bullpen with the default team, the guide playing). Every other skip uses the default team.
- Test hooks: `__game.team` (slots, selected, rects: title, tab, slots with up/mid/down thirds, detail with chips, btn), `__game.goalText()` (null when no goal line is drawn), `__game.goal()` (key, text, thing id of the current goal), `__game.arrived`, `__game.debug.team(slots)`, room `debugInfo()`: `bench`, `goal`, `markerAt`, `autoTarget`, `panel.goal`. `__game.debug.pick` / `recruit` are gone.
- The Cons slots (`card.js`): empty -> `named` (the Con's `COPY.cons` name in grey, dim crystal and frame) -> `earned` (gold, the existing arrival). A run starts with none named (`game.consNamed`); during a room's arrival dialogue a slot fills, with a pop and `stinger('good')`, once the typewriter has spelled out its name in any line (`consNamed()` in `logic.js`; a tap that finishes the line fills its names at once). When that dialogue ends, or in any room entered without one (every `?skip=`), all three are named. Hook: `__game.consSlots()` -> `[{ id, state: 'empty' | 'named' | 'earned' }]` as last drawn (null when the panel isn't showing them), `__game.consNamed`.

## Fights are staged in the room (1 Dec)
- `battle.js`: `stageCanvas(room)` is the fight backdrop (the room's walls, its carpet, what stands on the back row clear of columns 8-10); `stagePieces(room, swap)` is everything left out, one piece per run along a row. `Battle.drawBackdrop(v)` draws it (plain backdrop for Construction or when there is no room).
- The way in: `game.startFight` from a room sets `fight.arrival = room.fightFrom(id)` (`{ party: { job: {x, y} }, others, origin, swap }`, places as rooms hold them: the 16x16 cell at the feet) and `game.trans = { morph: true, switched: true, dur, scene }`: no bars, input off for `TRANS`. Fights place people through `arriveParty(id, x, y)` and the enemy through `arriveEnemy(x, y, w, h)`; both return the final place once the morph is over.
