// Boot, scene switching, the frame loop, transitions, and the test hook.
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { AXES } from '../data/ideas.js';
import { ROOM as BULLPEN } from '../data/rooms/bullpen.js';
import { ROOM as STUDIO } from '../data/rooms/studio.js';
import { ROOM as BOARDROOM } from '../data/rooms/boardroom.js';
import { audio } from './audio.js';
import { input } from './input.js';
import { createState, toLink, fromLink } from './state.js';
import { newRun, basePathOf, penaltyFor } from './logic.js';
import { initScreen, resize, screen, beginFrame, resetButtons, hotspot, C, reducedMotion, windowBox, ui } from './render.js';
import { Dialogue } from './dialogue.js';
import { RoomScene } from './room.js';
import { TitleScene } from './menus.js';
import { TeamScene } from './team.js';
import { DEFAULT_TEAM, teamFromSlots } from './logic-team.js';
import { ConceptFight } from './fight-concept.js';
import { SideFight } from './fight-gotasec.js';
import { ENEMIES } from '../data/battles.js';
import { CommitteeFight } from './fight-committee.js';
import { EndingScene } from './ending.js';
import { consShown, consSlots } from './card.js';
import { ConstructScene } from './construct.js';
import { CardScene } from './cardscene.js';
import { DerbyScene } from './derby.js';
import { HanukkahScene } from './hanukkah.js';
import { HHH } from '../data/hanukkah.js';

const FIGHTS = { concept: ConceptFight, committee: CommitteeFight };
// Any other ENEMIES id is a side fight (gotasec, followup, hold...).
const isSide = (id) => !FIGHTS[id] && !!ENEMIES[id] && !ENEMIES[id].forms;
const ROOMS = { bullpen: BULLPEN, studio: STUDIO, boardroom: BOARDROOM };
const TRANS = 0.5; // seconds for a full screen transition

const canvas = document.getElementById('game');
initScreen(canvas);
input.attach(canvas);

const game = {
  state: createState({ axes: AXES }),
  // How you played (perfects, ideas kept/killed, tweaks blocked). Not state: never in the link.
  run: newRun(),
  // Side fights that are over: { enemyId: 'win' | 'timeout' }. Not state: never in the link.
  sides: {},
  // Where the game is served: '/test' under /test and /test/<from>, otherwise '/'. No trailing slash.
  basePath: basePathOf(location.pathname),
  dialogue: null,
  audio,
  scene: null,
  room: null,
  trans: null,
  // Rooms whose ROOM.arrive has played this run (it plays once, on first arriving).
  arrived: new Set(),
  // The Three Cons named this run: their slots show the name in grey until won. Empty until a room's
  // arrival dialogue names them (the bullpen's Strategist); a room entered without one names them all.
  consNamed: new Set(),
  // Con -> when (frame clock) its name popped in, during the arrival dialogue.
  consPop: {},
  // While an arrival dialogue may still name Cons: { lines } (that dialogue's own line list).
  consIntro: null,

  setScene(s) {
    if (this.scene && this.scene.exit) this.scene.exit();
    this.scene = s;
    input.release();
    if (s.enter) s.enter();
  },
  // Close the screen, swap, open it again.
  transition(then) {
    input.enabled = false;
    this.trans = { t: 0, then, switched: false };
  },

  // The team screen (after the title tap): choose four, then the bullpen.
  startTeam(slots, opts = {}) { this.transition(() => this.setScene(new TeamScene(this, slots ? { slots, ...opts } : {}))); },
  // Straight into the bullpen with a team (tests and skips): slot one first.
  startRoom(slots = DEFAULT_TEAM) {
    Object.assign(this.state, teamFromSlots(slots.slice(0, BULLPEN.partySize || 4), ART.JOBS));
    this.goRoom('bullpen');
  },
  // Into a room by id: the party arrives at its start, in a line.
  goRoom(id) {
    const R = ROOMS[id];
    if (!R) return;
    this.room = new RoomScene(this, R);
    this.roomId = id;
    this.transition(() => this.setScene(this.room));
  },
  // An exit's `to`: the next room, the hallway (the derby), or the ending.
  ride(to) {
    if (to === 'ending') this.startEnding();
    else if (to === 'derby') this.startDerby();
    else this.goRoom(to);
  },
  // The Office Chair Derby, in the hallway. Once per run; from it you always go on to the boardroom.
  derbyDone: false,
  startDerby() {
    if (this.derbyDone) { this.goRoom('boardroom'); return; }
    this.roomId = 'derby';
    this.transition(() => this.setScene(new DerbyScene(this, () => this.goRoom('boardroom'))));
  },
  // HUNGRY HUNGRY HANUKKAH, behind the bullpen menorah. LIVE for everyone since 7 Dec (Jason: "one tap on the
  // menorah is the current interaction but double or second tap activates this game"). ?hhh=0 switches it off.
  hhhAllowed: new URLSearchParams(location.search).get(HHH.flag) !== '0',
  hhhTried: false,   // played at least once this run: one poke opens it again
  hhhWon: false,     // won at least once this run
  hhhGold: false,    // won with nothing dropped: the golden sufganiyah. Only then does the menorah go back to just flaring
  canHanukkah() { return this.hhhAllowed && !this.hhhGold; },
  startHanukkah() {
    if (!this.canHanukkah()) return false;
    this.transition(() => this.setScene(new HanukkahScene(this, () => this.returnToRoom())));
    return true;
  },
  startEnding() { this.transition(() => this.setScene(new EndingScene(this))); },
  returnToRoom() { this.transition(() => this.setScene(this.room)); },

  fightWon(id) { return FIGHTS[id] ? FIGHTS[id].won(this.state) : isSide(id) ? SideFight.won(this.state, this.sides, id) : false; },
  fightIntro(id) { return FIGHTS[id] && FIGHTS[id].intro ? FIGHTS[id].intro() : []; },
  startFight(id, after) {
    const F = FIGHTS[id];
    if (!F && !isSide(id)) return;
    const make = () => (F ? new F(this, after) : new SideFight(this, id, after));
    // From a room, no closing bars: the room turns into the battlefield (battle.js draws it). The furniture
    // slides off, the party walks to its side and the enemy grows into place, in the same half second.
    if (this.room && this.scene === this.room && this.room.fightFrom && !reducedMotion()) {
      const arrival = this.room.fightFrom(id);
      const fight = make();
      fight.arrival = arrival;
      input.enabled = false;
      this.setScene(fight);
      this.trans = { t: 0, dur: TRANS, then: null, switched: true, morph: true, scene: fight };
      return;
    }
    this.transition(() => this.setScene(make()));
  },
  startEncounter(id, after) {
    audio.stinger('encounter');
    this.startFight(id, after);
  },
  // Construction: a scene of its own (drag pieces onto the card). `after` runs when it is done.
  startConstruct(after) { this.transition(() => this.setScene(new ConstructScene(this, after))); },
  // The finished card. received: true when opened from somebody else's link.
  startCard(opts = {}) { this.transition(() => this.setScene(new CardScene(this, opts))); },
};
game.dialogue = new Dialogue(() => game.state.agency, () => game.state.party);

// Every user gesture: make sure audio is unlocked and the song is playing (iOS only lets a
// suspended context resume inside a gesture). unlock() is cheap when all is well; after an app
// switch it resumes the context, restarts the scheduler, and rebuilds a context that is stuck.
const unlockAudio = () => {
  audio.unlock();
  if (!audio.running) audio.start('walk');
};
input.firstGesture = unlockAudio;
for (const ev of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'keydown']) {
  window.addEventListener(ev, unlockAudio, { passive: true });
}

// Route input: the speaker toggle first, then the scene.
input.handler = {
  onButton(id, t, p) {
    if (id === 'mute') { audio.setMuted(!audio.muted); return; }
    if (id.startsWith('choice:')) { game.dialogue.choose(id.slice(7)); return; }
    game.scene && game.scene.onButton && game.scene.onButton(id, t, p);
  },
  onDown(p, t) { game.scene && game.scene.onDown && game.scene.onDown(p, t); },
  onMove(p, t, start) { game.scene && game.scene.onMove && game.scene.onMove(p, t, start); },
  onUp(p, t, start) { game.scene && game.scene.onUp && game.scene.onUp(p, t, start); },
  onTap(p, t) { game.scene && game.scene.onTap && game.scene.onTap(p, t); },
  onSwipe(d, t, s) { game.scene && game.scene.onSwipe && game.scene.onSwipe(d, t, s); },
  onKey(k, t) {
    if (game.dialogue.choosing && !game.trans) { game.dialogue.key(k); return; }
    game.scene && game.scene.onKey && game.scene.onKey(k, t);
  },
  onKeyRepeat(k, t) { if (!game.trans && !game.dialogue.choosing) game.scene && game.scene.onKeyRepeat && game.scene.onKeyRepeat(k, t); },
};

const onResize = () => { resize(); if (game.scene && game.scene.place) game.scene.place(); };
window.addEventListener('resize', onResize);

// ---- frame loop ---------------------------------------------------------------
let last = performance.now();
function frame(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000);
  last = ms;
  const now = ms / 1000;
  const tr = game.trans;
  if (tr) {
    tr.t += dt;
    if (!tr.switched && tr.t >= TRANS / 2) { tr.switched = true; tr.then(); }
    if (tr.t >= TRANS) { game.trans = null; input.enabled = true; }
  }
  try {
    if (game.scene && (!tr || tr.switched)) game.scene.update(dt, now);
    beginFrame();
    resetButtons();
    if (game.scene) game.scene.draw(now);
    drawSpeaker();
    if (game.trans && game.trans.morph) drawMorphFlash(game.trans.t / TRANS);
    else if (game.trans) drawTransition(game.trans.t / TRANS);
  } catch (e) {
    console.error(e);
  }
  requestAnimationFrame(frame);
}

function drawSpeaker() {
  if (!game.scene) return;
  const { ctx, L } = screen;
  // Small, tucked into the top-right corner of the view, clear of the elevator tile.
  const s = 28, x = L.viewX + L.viewW - s - 2, y = L.viewY + 2;
  hotspot('mute', L.viewX + L.viewW - 44, L.viewY, 44, 44);
  ctx.save();
  ctx.translate(x, y); ctx.scale(s / 40, s / 40); ctx.translate(-x, -y);
  ctx.globalAlpha = 0.85;
  windowBox(ctx, x, y, 40, 40);
  ctx.globalAlpha = 1;
  ctx.fillStyle = audio.muted ? C.mid : C.white;
  ctx.fillRect(x + 11, y + 16, 5, 8);
  ctx.beginPath(); ctx.moveTo(x + 16, y + 16); ctx.lineTo(x + 23, y + 11); ctx.lineTo(x + 23, y + 29); ctx.lineTo(x + 16, y + 24); ctx.fill();
  ctx.strokeStyle = audio.muted ? C.red : C.white; ctx.lineWidth = 2;
  if (audio.muted) { ctx.beginPath(); ctx.moveTo(x + 26, y + 15); ctx.lineTo(x + 32, y + 25); ctx.moveTo(x + 32, y + 15); ctx.lineTo(x + 26, y + 25); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(x + 23, y + 20, 7, -0.8, 0.8); ctx.stroke(); }
  ctx.restore();
}

// The start of a fight in a room: a quick flash over the room as it changes, nothing else.
function drawMorphFlash(p) {
  if (p >= 0.25) return;
  const { ctx, L } = screen;
  ctx.fillStyle = `rgba(255,255,255,${(0.55 * (1 - p / 0.25)).toFixed(3)})`;
  ctx.fillRect(L.viewX, L.viewY, L.viewW, L.viewH);
}

// Bars close in from both sides, then open. Reduced motion: a plain fade.
function drawTransition(p) {
  const { ctx, L } = screen;
  const k = p < 0.5 ? p * 2 : (1 - p) * 2; // 0 -> 1 -> 0
  if (reducedMotion()) {
    ctx.fillStyle = `rgba(20,18,31,${k.toFixed(3)})`;
    ctx.fillRect(0, 0, L.cssW, L.cssH);
    return;
  }
  const bars = 10, bh = Math.ceil(L.cssH / bars);
  ctx.fillStyle = C.ink;
  for (let i = 0; i < bars; i++) {
    const w = Math.ceil(L.cssW * Math.min(1, k * 1.15));
    ctx.fillRect(i % 2 ? L.cssW - w : 0, i * bh, w, bh);
  }
}

// ---- boot ---------------------------------------------------------------------
// Test skips: a full default party, earlier Cons won, a default card where needed.
const DEFAULT_CARD = { bg: 'night', pic: 'team', line: 0, finish: 'gold', crooked: [], tweaks: [] };
function preset(level) {
  const st = game.state;
  Object.assign(st, teamFromSlots(DEFAULT_TEAM, ART.JOBS));
  // A skip past the team screen lands after the bullpen's guide, as if it had played.
  if (BULLPEN.arrive) game.arrived.add(BULLPEN.id);
  if (level >= 1) { st.cons.concept = true; audio.unlockLayer('concept'); st.taste.tone.funny = 2; st.taste.about.them = 1; }
  if (level >= 2) { st.cons.construction = true; audio.unlockLayer('construction'); Object.assign(st.card, DEFAULT_CARD, { crooked: [], tweaks: [] }); }
  if (level >= 3) { st.cons.consensus = true; audio.unlockLayer('consensus'); st.card.tweaks = ['dog']; st.loot = ['snowflake', 'invite']; }
}

const params = new URLSearchParams(location.search);
const skip = params.get('skip');
// A card link: the code is in the query (?c=) since 1 Dec; older links carry it after the # and still open.
const linked = fromLink(location.search) || fromLink(location.hash);
if (linked) {
  // Opened from a card link: show that card. The card scene handles its own tap to open.
  game.state = Object.assign(createState({ axes: AXES }), linked);
  game.run = newRun();
  game.sides = {};
  game.startCard({ received: true });
} else if (skip === 'team') {
  game.setScene(new TeamScene(game));
} else if (skip === 'room') {
  preset(0);
  game.startRoom(game.state.party);
} else if (skip === 'gather') {
  // The bullpen as one tap on the team screen gives it: the default team, the guide playing.
  game.startRoom();
} else if (skip === 'studio') {
  preset(1); game.goRoom('studio');
} else if (skip === 'hhh' && game.hhhAllowed) {
  // Straight into the Hanukkah game (?skip=hhh); it goes back to the bullpen when it's over.
  preset(0);
  game.room = new RoomScene(game, BULLPEN); game.roomId = 'bullpen';
  game.setScene(new HanukkahScene(game, () => game.returnToRoom()));
} else if (skip === 'derby') {
  preset(2); game.startDerby();
} else if (skip === 'boardroom') {
  preset(2); game.goRoom('boardroom');
} else if (skip === 'ending') {
  preset(3); game.startEnding();
} else if (skip === 'card') {
  preset(3); game.startCard();
} else {
  game.setScene(new TitleScene(game));
}
requestAnimationFrame(frame);

// ---- test hook ------------------------------------------------------------------
window.__game = {
  get state() { return game.state; },
  get run() { return game.run; },
  // Side fights that are over: { enemyId: 'win' | 'timeout' }.
  get sides() { return game.sides; },
  get basePath() { return game.basePath; },
  get scene() { return game.scene ? game.scene.name : null; },
  get sceneObj() { return game.scene; },
  get room() { return game.room; },
  get dialogue() { return game.dialogue; },
  get transitioning() { return !!game.trans; },
  audio,
  layout: () => screen.L,
  buttons: () => ui.buttons.map((b) => ({ ...b })),
  get roomId() { return game.roomId; },
  // The team screen, while it's on: slots, selected, and where everything is drawn (see TeamScene.debugInfo).
  get team() { return game.scene && game.scene.name === 'team' ? game.scene.debugInfo() : null; },
  // What the goal line says now, and the goal (key, text, thing id; null outside a room).
  goalText: () => (game.scene && game.scene.name === 'room' && !game.dialogue.active && game.room.panelRects && game.room.panelRects.goal ? game.room.panelRects.goal.text : null),
  goal: () => (game.room && game.scene === game.room ? game.room.debugInfo().goal : null),
  get arrived() { return [...game.arrived]; },
  // The derby, while it's on: phase, both riders, lanes, obstacles, result (see DerbyScene.debugInfo).
  get derby() { return game.scene && game.scene.name === 'derby' ? game.scene.debugInfo() : null; },
  get derbyDone() { return game.derbyDone; },
  // The Hanukkah game, while it's on (see HanukkahScene.debugInfo), and whether it can open / has been won.
  get hhh() { return game.scene && game.scene.name === 'hanukkah' ? game.scene.debugInfo() : null; },
  get hhhState() { return { allowed: game.hhhAllowed, tried: game.hhhTried, won: game.hhhWon, gold: game.hhhGold }; },
  consShown,
  // The Cons slots as last drawn in a room's panel: [{ id, state: 'empty' | 'named' | 'earned' }]
  // (null when the panel isn't showing them this frame).
  consSlots: () => (game.scene && game.scene === game.room && game.room.panelRects && game.room.panelRects.cons ? consSlots() : null),
  get consNamed() { return [...game.consNamed]; },
  exitOpen: () => { const r = game.room; const t = r && r.room.things.find((q) => q.kind === 'exit'); return !!(t && r.isOpen(t)); },
  exitAnnounced: () => { const r = game.room; return !!(r && r.announced && r.announced.has('elevator')); },
  toLink: () => toLink(game.state),
  fromLink,
  debug: {
    startFight(id) { game.startFight(id); },
    goRoom(id) { game.goRoom(id); },
    startEnding() { game.startEnding(); },
    startDerby() { game.startDerby(); },
    startHanukkah() { return game.startHanukkah(); },
    // Mid-race: put the riders a moment from the line so 'win' or 'lose' happens now.
    derbyForce(kind = 'win') { const s = game.scene; return !!(s && s.name === 'derby' && s.force(kind)); },
    // Win the Concept fight without playing it (whatever shape fight-concept.js is in).
    winConcept() {
      const st = game.state;
      st.cons.concept = true; audio.unlockLayer('concept');
      game.dialogue.lines = []; game.dialogue.onDone = null;
      audio.setMode('walk');
      if (game.room) game.setScene(game.room);
    },
    // End the current turn battle now: 'win' or 'timeout'.
    endBattle(kind = 'win') {
      const s = game.scene;
      if (s && s.b && s.end) { s.b.done = kind; if (kind === 'win') s.b.hp = 0; else s.b.clock = 0; s.end(kind); }
    },
    // Make the CEO's gamble come out a given way in the current turn battle.
    rng(v) { if (game.scene) game.scene.rng = () => v; },
    warp(x, y, dir) { if (game.room) game.room.warp(x, y, dir); },
    // Start the bullpen now with these four (slot one first), as the team screen's button would.
    team(slots) { game.startRoom(slots); },
    tapTile(x, y) { return game.room ? game.room.tapTile(x, y) : false; },
    // The tiles a tap on x,y would walk, without walking them.
    plan(x, y) { return game.room ? game.room.tapTile(x, y, true) : null; },
    // Answer/tap instantly in the current fight (not judged on the beat).
    winFight() {
      const s = game.scene;
      if (s && s.hp !== undefined) { s.hp = 1; if (s.answer) s.answer(true, audio.nearestBeat().t); else s.hit(audio.nearestBeat().t); }
    },
    // Mark a side fight over without playing it ('win' or 'timeout'); null clears it.
    setSide(id, result) { if (result) game.sides[id] = result; else delete game.sides[id]; },
    // The minutes the Committee (or any fight) would start down, and its opening clock.
    penalty(id = 'committee') { return penaltyFor(game.sides, ENEMIES, id); },
    finishDialogue() { let n = 0; while (game.dialogue.active && n++ < 100) { game.dialogue.advance(); } },
    unlockAudio,
  },
};
