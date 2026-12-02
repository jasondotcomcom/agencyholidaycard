// Turn-based battles, built on the shared Battle frame. The rules live in logic.js
// (createBattle, partyMove, enemyTurn, enemyLands); this scene runs the steps and draws them.
//
// Steps: intro -> [choose -> aim -> result] x2 -> enemySay -> defend -> enemyResult -> ... -> end
import { COPY } from '../data/copy.js';
import { MOVES, BATTLE_COPY, ENEMIES } from '../data/battles.js';
import * as ART from '../data/art.js';
import { audio } from './audio.js';
import { Battle } from './battle.js';
import {
  judgeTap, createBattle, currentActor, enemyDue, partyMove, enemyTurn, enemyLands, activeMembers,
  formOf, fill, clockText, copyAt, copyLines, runAdd, runBlock, battleNumbers, perfectCounted,
  penaltyFor, clockAfterPenalty,
} from './logic.js';
import { screen, VIEW_W, C, windowBox, text, fitText, button, buttonNeeds, fitDesc, BTN, spriteCv, bigCv, presentView, viewToCss, reducedMotion, font, face } from './render.js';

const BEATS = { intro: 2.5, result: 1.6, say: 1.6, defend: 3, enemyResult: 1.6, form: 2.5, aim: 4, skipped: 1.2 };
const PX = 148;            // party column (view px)
const STEP = 14;           // how far the acting member steps forward
const py = (i) => 32 + i * 30; // feet line of member i
const FLOOR = 122;         // enemy feet line (view px)

const NUM_LIFE = 0.8;     // how long a damage / heal / clock number stays up (seconds, game clock)
const GHOST_HOLD = 0.3;    // the lost HP stays lit this long, then drains
const MOVE_PX = 18;        // move names on their buttons
const CARRY = 0.35;        // a tap this close before a choice opens carries into it (seconds)
const asLine = (v) => (Array.isArray(v) ? v.join(' ') : String(v || ''));

export class TurnBattle extends Battle {
  // enemy: an entry from ENEMIES. opts: { clockLabel, tweaks (array to record tweaks in), savedLine,
  // showCard (fn(ctx, x, y, scale, now)), onEnd(result) }
  constructor(game, id, enemy, opts = {}) {
    super(game, id);
    this.enemy = enemy;
    this.opts = opts;
    this.b = createBattle(enemy, this.party);
    // A side fight that timed out may have left this one short: its `penalty` comes off the clock
    // (the clock shown still counts against the full day, so the Committee opens later in the afternoon).
    this.penalty = penaltyFor(game.sides, ENEMIES, id);
    if (this.penalty) this.b.clock = clockAfterPenalty(this.b.clock, this.penalty);
    this.startClock = this.b.clock;
    this.rng = Math.random;
    this.phase = 'intro';
    this.phaseAt = 0;
    this.sel = 0;
    this.move = null;
    this.msg = ['', ''];
    this.bubble = null;
    this.pending = null;      // the enemy move waiting to land
    this.defended = false;
    this.shownClock = this.b.clock;
    this.leaving = this.party.map(() => -1); // walk-off progress per member
    this.hurt = 0;
    this.cardPulse = 0;
    this.cardHit = false;     // the pulse round the card: red when a change landed, gold when one was kept off
    this.nums = [];           // numbers popping off the enemy or the clock
    this.hpGhost = 0;         // lost HP still shown (fraction of the bar), draining after a hit
    this.hpHold = 0;
    this.hpFlash = 0;
    this.log = [];            // for tests: every step that happened
    this.result = null;
  }

  enter() {
    super.enter();
    const first = this.enemy.open ? copyAt(COPY, this.enemy.open) : (formOf(this.b).intro ? copyAt(COPY, formOf(this.b).intro) : '');
    this.go('intro');
    this.bubble = asLine(first);
    // The open line is said by the enemy, with its face (a sprite enemy only).
    this.bubbleWho = this.enemy.open && this.enemy.sprite ? this.enemy.sprite : null;
  }

  // ---- step machine ---------------------------------------------------------
  go(phase) { this.phase = phase; this.phaseAt = audio.now(); this.lastTap = null; }
  beatsIn() { return (audio.now() - this.phaseAt) / audio.beatDur(); }
  get actor() { return currentActor(this.b); }

  next() {
    this.bubble = null;
    this.bubbleWho = null;
    const b = this.b;
    if (b.done) return this.end(b.done);
    if (enemyDue(b)) return this.startEnemy();
    const a = this.actor;
    if (!a) return this.startEnemy();
    this.sel = 0;
    this.move = null;
    // A tap that landed in the last moment of the previous step carries into the choice.
    // (Measured against that step's end, so a slow frame can't make it miss.)
    const tap = this.lastTap;
    this.go('choose');
    if (tap && tap.left <= CARRY) {
      const i = this.moveAt(tap.p);
      if (i >= 0) this.pick(i);
    }
  }
  // Seconds left in the current timed step (for tests and the carry window).
  stepLeft() {
    const n = { intro: BEATS.intro, result: BEATS.result, form: BEATS.form, skipped: BEATS.skipped, say: BEATS.say, enemyResult: BEATS.enemyResult }[this.phase];
    return n === undefined ? 0 : Math.max(0, (n - this.beatsIn()) * audio.beatDur());
  }
  // Which move button (0/1) a point is over, by layout, whether or not it was drawn yet.
  moveAt(p) {
    if (!p) return -1;
    const r = this.moveRects();
    return r.findIndex((b) => p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h);
  }
  moveRects() {
    const { X, bpad, btnY, btnH, bw } = this.panelLayout();
    return [0, 1].map((i) => ({ x: X + bpad + i * (bw + bpad), y: btnY, w: bw, h: btnH }));
  }
  // Panel layout. The move buttons are as tall as the tallest name + desc of any job needs
  // (so they don't change size from turn to turn), never less than before.
  panelLayout() {
    const L = screen.L, pad = 8, bpad = 6, X = L.panelX, W = L.panelW, P = L.panelY, H = L.panelH;
    const bw = (W - bpad * 3) / 2;   // a little tighter than the panel padding: room for the descs
    const key = `${W}x${H}`;
    if (!this.layoutCache || this.layoutCache.key !== key) {
      let btnH = Math.max(72, Math.min(100, Math.floor(H * 0.22)));
      const ctx = screen.ctx;
      for (const list of Object.values(MOVES)) {
        for (const m of list) if (m.desc) btnH = Math.max(btnH, buttonNeeds(ctx, bw, m.name, m.desc, MOVE_PX));
      }
      this.layoutCache = { key, btnH };
    }
    const btnH = this.layoutCache.btnH;
    return { L, pad, bpad, X, W, P, H, bw, btnH, btnY: P + H - bpad - btnH };
  }

  pick(i) {
    if (this.phase !== 'choose') return;
    const a = this.actor;
    const moves = MOVES[a.id] || [];
    if (!moves[i]) return;
    this.sel = i;
    this.move = moves[i];
    this.go('aim');
  }

  // Land the chosen move. t: tap time on the game clock, or null when the ring ran out.
  land(t) {
    if (this.phase !== 'aim') return;
    const a = this.actor;
    let onBeat = false;
    if (t !== null) {
      const { prev, next } = audio.beats(t);
      onBeat = judgeTap(t, prev.t, next.t).perfect;
    }
    const idx = this.b.members.indexOf(a);
    const name = (COPY.jobs[a.id] && COPY.jobs[a.id].name) || a.id;
    const before = this.hpFrac();
    // The rules have the last word on PERFECT: a focus charge (Headphones On) makes any tapped hit one.
    const r = partyMove(this.b, this.move, onBeat, this.rng, { tapped: t !== null });
    const perfect = r.perfect;
    if (t !== null) {
      this.hits.push({ t, perfect, onBeat, focused: r.focused });
      if (perfect) runAdd(this.game.run, 'perfects');
    }
    this.log.push({ kind: 'party', who: a.id, move: this.move.id, perfect, onBeat, focused: r.focused, damage: r.damage, effect: r.effect, missed: r.missed, gamble: r.gamble });
    audio.stinger(perfect ? 'perfect' : 'good');
    this.popups.push({ text: perfect ? BATTLE_COPY.perfect : BATTLE_COPY.good, life: 0.9, max: 0.9, big: perfect, tag: perfectCounted(r) ? '+1' : null });
    this.hops[idx] = 1;
    if (r.damage > 0) { this.hurt = 0.2; this.doFlash(perfect ? 0.6 : 0.3); }
    this.msg = [fill(BATTLE_COPY.uses, { who: name, move: this.move.name }), this.effectLine(r, name)];
    if (r.effect === 'leave') this.leaving[idx] = 0;
    this.result = r;
    this.showNumbers(r, before);
    this.go('result');
  }

  effectLine(r, name) {
    if (r.missed) return formOf(this.b).miss || this.findMiss();
    if (r.gamble === 'win') return BATTLE_COPY.gambleWin;
    if (r.gamble === 'lose') return BATTLE_COPY.gambleLose;
    switch (r.effect) {
      case 'cut': return BATTLE_COPY.cut;
      case 'weaken': return BATTLE_COPY.weaken;
      case 'time': return fill(BATTLE_COPY.time, { minutes: r.minutesShown });
      case 'skip': return BATTLE_COPY.skip;
      case 'block': return BATTLE_COPY.block;
      case 'focus': return BATTLE_COPY.focus;
      case 'leave': return fill(BATTLE_COPY.leave, { who: name });
      default: return '';
    }
  }
  // (a form that fell during this move has already been swapped out; find the miss line anyway)
  findMiss() { const f = this.b.forms.find((x) => x.miss); return f ? f.miss : ''; }

  // The enemy's HP bar as a fraction. A form that just fell reads empty until the next form steps in.
  hpFrac() {
    if (this.phase === 'result' && this.result && this.result.nextForm) return 0;
    return Math.max(0, this.b.hp) / this.b.maxHp;
  }
  // Pop the numbers for a landed move, and light up the HP bar if it changed.
  showNumbers(r, before) {
    for (const n of battleNumbers(r)) this.nums.push({ ...n, life: NUM_LIFE, max: NUM_LIFE });
    const after = r.formDown ? 0 : this.hpFrac();
    if (after < before) { this.hpGhost = Math.max(this.hpGhost, before); this.hpHold = GHOST_HOLD; }
    if (after !== before) this.hpFlash = 0.35;
  }

  afterResult() {
    const r = this.result;
    if (r && r.nextForm) {
      this.doFlash(0.8);
      this.bubble = asLine(copyAt(COPY, r.nextForm.intro));
      this.log.push({ kind: 'form', form: r.nextForm.id });
      this.go('form');
      return;
    }
    this.next();
  }

  startEnemy() {
    const e = enemyTurn(this.b);
    if (e.skipped) {
      this.log.push({ kind: 'skipped' });
      this.msg = [BATTLE_COPY.skip, ''];
      this.go('skipped');
      return;
    }
    this.pending = e.move;
    this.defended = false;
    this.bubble = e.move.say || e.move.name;
    this.go('say');
  }

  defend(t) {
    if (this.phase !== 'defend') return;
    const { prev, next } = audio.beats(t);
    this.defended = judgeTap(t, prev.t, next.t).perfect;
    this.hits.push({ t, perfect: this.defended, defend: true });
    if (this.defended) runAdd(this.game.run, 'perfects');
    this.landEnemy();
  }

  // Names the move that did an automatic block ("<who>: <move>!"), in the same words as when it was used.
  // No move has the 'block' effect now (Headphones On became 'focus'), so this falls back to BATTLE_COPY.block;
  // kept working in case a move uses 'block' again.
  autoBlockLine() {
    for (const [job, moves] of Object.entries(MOVES)) {
      const m = moves.find((x) => x.effect === 'block');
      if (m) return fill(BATTLE_COPY.uses, { who: (COPY.jobs[job] && COPY.jobs[job].name) || job, move: m.name });
    }
    return BATTLE_COPY.block;
  }

  landEnemy() {
    const m = this.pending;
    const tweaks = this.opts.tweaks || [];
    const before = this.hpFrac();
    const r = enemyLands(this.b, m, this.defended, tweaks);
    this.showNumbers(r, before);
    if (this.opts.tweaks) runBlock(this.game.run, r);   // the Committee: what got stopped, what got through
    this.log.push({ kind: 'enemy', move: m.id, blocked: r.blocked, auto: r.auto, drain: r.drain, tweak: r.tweak, saved: r.saved });
    this.bubble = null;
    if (r.blocked) {
      audio.stinger('perfect');
      this.popups.push({ text: BATTLE_COPY.blocked, life: 0.9, max: 0.9, big: true });
      // An automatic block (a 'block' move) says why, so it doesn't read as a block the player never made.
      this.msg = [BATTLE_COPY.blocked, r.auto && !this.defended ? this.autoBlockLine() : (r.saved ? (this.opts.savedLine || '') : '')];
      if (r.saved) { this.cardPulse = 1; this.cardHit = false; }   // a change kept off the card: it glows gold
    } else {
      this.doFlash(0.25);
      const note = r.tweak && this.opts.tweakNote ? this.opts.tweakNote(r.tweak) : '';
      if (r.tweak) { this.cardPulse = 1; this.cardHit = true; }   // a change got onto the card: it takes the hit, in red
      this.msg = [m.name, note];
    }
    this.go('enemyResult');
  }

  end(kind) {
    this.phase = 'end';
    this.bubble = null;
    if (kind === 'win') audio.stinger('victory');
    audio.setMode('walk');
    const lines = copyLines(COPY, kind === 'win' ? this.enemy.win : this.enemy.timeout);
    if (this.opts.onEnd) this.opts.onEnd(kind);
    this.log.push({ kind: 'end', result: kind });
    this.game.dialogue.open(lines, { onDone: () => this.finish(kind) });
  }
  finish(kind) {
    this.phase = 'done';
    if (this.opts.after) this.opts.after(kind);
    this.leave();
  }

  // ---- update --------------------------------------------------------------
  update(dt) {
    this.updateShared(dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.cardPulse = Math.max(0, this.cardPulse - dt * 1.2);
    for (const n of this.nums) n.life -= dt;
    this.nums = this.nums.filter((n) => n.life > 0);
    this.hpFlash = Math.max(0, this.hpFlash - dt);
    if (this.hpHold > 0) this.hpHold -= dt;
    else if (this.hpGhost > 0) this.hpGhost = Math.max(0, this.hpGhost - dt * 1.5);
    this.shownClock += (this.b.clock - this.shownClock) * Math.min(1, dt * 6);
    this.leaving = this.leaving.map((p) => (p < 0 ? p : p + dt));
    const n = this.beatsIn();
    switch (this.phase) {
      case 'intro': if (n >= BEATS.intro) this.next(); break;
      case 'aim': if (n >= BEATS.aim) this.land(null); break;
      case 'result': if (n >= BEATS.result) this.afterResult(); break;
      case 'form': if (n >= BEATS.form) this.next(); break;
      case 'skipped': if (n >= BEATS.skipped) this.next(); break;
      case 'say':
        if (n >= BEATS.say) {
          // Nobody left to defend: it just lands.
          if (!activeMembers(this.b).length) this.landEnemy(); else this.go('defend');
        }
        break;
      case 'defend': if (n >= BEATS.defend) this.landEnemy(); break;
      case 'enemyResult': if (n >= BEATS.enemyResult) this.next(); break;
      default: break;
    }
  }

  // ---- input ---------------------------------------------------------------
  onButton(id, t, p) {
    if (this.phase === 'choose' && id.startsWith('move')) return this.pick(Number(id.slice(4)));
    if (this.phase === 'aim') return this.land(t);
    if (this.phase === 'defend') return this.defend(t);
    this.lastTap = { p, left: this.stepLeft() };
  }
  onDown(p, t) {
    if (this.phase === 'aim') this.land(t);
    else if (this.phase === 'defend') this.defend(t);
    else if (this.phase === 'choose') { const i = this.moveAt(p); if (i >= 0) this.pick(i); }
    else this.lastTap = { p, left: this.stepLeft() };
  }
  onTap(p, t) { if (this.phase === 'end') super.onTap(p, t); }
  onKey(k, t) {
    if (this.phase === 'end') return super.onKey(k, t);
    if (this.phase === 'choose') {
      if (k === 'left' || k === 'up') this.sel = 0;
      else if (k === 'right' || k === 'down') this.sel = 1;
      else if (k === 'use') this.pick(this.sel);
    } else if (k === 'use') {
      if (this.phase === 'aim') this.land(t);
      else if (this.phase === 'defend') this.defend(t);
    }
  }

  // ---- drawing -------------------------------------------------------------
  enemyArt(now) {
    const f = formOf(this.b);
    const frame = Math.floor(now * 2) % 2;
    if (this.enemy.sprite) {
      const cv = spriteCv(this.enemy.sprite, 'right', this.phase === 'say' ? Math.floor(now * 4) % 2 : 0);
      return { key: `s:${this.enemy.sprite}:right:0`, cv, sc: 2 };
    }
    const id = f.big;
    const big = ART.BIG[id];
    const cv = bigCv(id, frame);
    return { key: `b:${id}:${frame % big.frames.length}`, cv, sc: big.w <= 16 ? 3 : 2 };
  }

  drawView(v, now) {
    this.drawBackdrop(v);
    const { key, cv, sc } = this.enemyArt(now);
    const w = cv.width * sc, h = cv.height * sc;
    const bob = Math.round(Math.sin(now * 2.2) * 2);
    const shake = this.hurt > 0 && !reducedMotion() ? Math.round((Math.random() - 0.5) * 4) : 0;
    const ex = Math.round(48 - w / 2) + shake, ey = FLOOR - h + bob;
    if (this.b.done === 'win') v.globalAlpha = 0.25; // beaten: fades back
    { const e = this.arriveEnemy(ex, ey, w, h); this.drawHurt(v, key, cv, e.x, e.y, e.w, e.h, this.hurt); }
    v.globalAlpha = 1;
    this.enemyBox = { x: ex, y: ey, w, h };
    this.drawEnemyHp(v, 8, 146, 80);
    // Party column, the acting member stepped forward.
    // The acting member: whoever is choosing/aiming, or whoever just acted.
    const actor = ['choose', 'aim'].includes(this.phase) ? this.actor
      : (this.phase === 'result' && this.result ? this.b.members.find((m) => m.id === this.result.actor) : null);
    this.focusMark = null;
    this.b.members.forEach((m, i) => {
      const off = this.leaving[i];
      if (m.left && (off < 0 || off > 2)) return;
      const hop = Math.sin(this.hops[i] * Math.PI);
      const acting = actor === m;
      let x = PX - (acting ? STEP : 0) - Math.round(hop * 10);
      if (off >= 0) x = PX + Math.round(off * 60);
      // On the way in from the room (the first half second) everyone walks to their place.
      const at = this.arriveParty(m.id, x, py(i) - 8 - Math.round(hop * 3));   // the 16x16 cell at the feet, as rooms place people
      const cv2 = spriteCv(m.id, off >= 0 ? 'right' : 'left', off >= 0 || acting || at.walking ? Math.floor(now * 5) % 2 : 0);
      x = at.x;
      const y = at.y - (cv2.height - 16);
      v.drawImage(cv2, x, y);
      if (this.b.mods.focus > 0 && this.b.mods.focusBy === m.id && !m.left) this.drawFocusMark(v, x, y, this.b.mods.focus);
      if (acting) {
        v.fillStyle = C.yellow;
        const marked = this.b.mods.focus > 0 && this.b.mods.focusBy === m.id;   // clear of the headphones mark
        const ax = x + 8, ay = y - 7 - (marked ? 3 : 0) + Math.round(Math.sin(now * 6));
        v.fillRect(ax - 3, ay, 7, 2); v.fillRect(ax - 2, ay + 2, 5, 1); v.fillRect(ax - 1, ay + 3, 3, 1); v.fillRect(ax, ay + 4, 1, 1);
      }
    });
    this.drawFlash(v);
  }

  // Headphones On's charges, without words: a 7x5 gold headphones glyph (band and cups) on the head of the
  // member who used it, and one pip per charge left beside it (on the enemy side). View pixels.
  drawFocusMark(v, x, y, charges) {
    const gx = x + 4, gy = y - 2;   // sits on the top of the head, under the acting arrow
    const glyph = ['.#####.', '#.....#', '#.....#', '##...##', '##...##'];
    v.fillStyle = C.ink;   // a one-pixel ink outline so it reads on any hair
    glyph.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') v.fillRect(gx + i - 1, gy + j - 1, 3, 3); });
    v.fillStyle = C.yellow;
    glyph.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') v.fillRect(gx + i, gy + j, 1, 1); });
    for (let k = 0; k < charges; k++) {
      const px = x - 4, py2 = y + 1 + k * 4;
      v.fillStyle = C.ink; v.fillRect(px - 1, py2 - 1, 4, 4);
      v.fillStyle = C.yellow; v.fillRect(px, py2, 2, 2);
    }
    this.focusMark = { x: gx, y: gy, charges };   // for tests
  }

  // The enemy's HP bar, with the lost part lit up and draining after a hit, and a brief flash.
  drawEnemyHp(v, x, y, w) {
    const f = this.hpFrac();
    this.drawHp(v, x, y, w, f, 1);
    if (this.hpGhost > f) {
      const g0 = Math.round(w * f), g1 = Math.round(w * Math.min(1, this.hpGhost));
      v.fillStyle = this.hpHold > 0 ? C.white : C.red;
      v.fillRect(x + g0, y, g1 - g0, 4);
    }
    if (this.hpFlash > 0) {
      v.fillStyle = C.white;
      v.fillRect(x - 1, y - 2, w + 2, 1); v.fillRect(x - 1, y + 5, w + 2, 1);
      v.fillRect(x - 2, y - 1, 1, 6); v.fillRect(x + w + 1, y - 1, 1, 6);
    }
  }

  // A popping number: big, outlined, rising and fading (still, under reduced motion).
  drawNum(ctx, n, x, y, px) {
    const k = 1 - n.life / n.max;
    const rise = reducedMotion() ? 0 : Math.round(k * 22);
    const a = Math.min(1, (n.life / n.max) * 3);
    const col = n.tone === 'perfect' ? C.yellow : n.tone === 'heal' ? C.green : n.tone === 'drain' ? C.red : C.white;
    ctx.globalAlpha = a;
    ctx.font = font(px);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, Math.round(px / 7));
    ctx.strokeStyle = C.ink;
    const X = Math.round(x), Y = Math.round(y - rise);
    ctx.strokeText(n.text, X, Y);
    ctx.fillStyle = col;
    ctx.fillText(n.text, X, Y);
    ctx.globalAlpha = 1;
    n.drawn = { x: X, y: Y, px };
  }
  drawEnemyNums(ctx, L) {
    const e = this.enemyBox || { x: 24, y: 60, w: 48, h: 48 };
    let k = 0;
    for (const n of this.nums) {
      if (n.at !== 'enemy') continue;
      const px = n.tone === 'perfect' ? 46 : 34;
      // Just off the enemy's shoulder, in the gap before the party (clear of his face).
      const c = viewToCss(Math.min(e.x + e.w + 20, PX - STEP - 22), e.y + 14);
      this.drawNum(ctx, n, c.x, c.y + k * 40, px);
      k++;
    }
  }

  draw(now) {
    const { ctx, L } = screen;
    this.drawView(screen.vctx, now);
    presentView();
    const S = L.S;
    // Enemy name, under the enemy.
    const f = formOf(this.b);
    if (f.name) text(ctx, f.name, L.viewX + 8 * S, L.viewY + 127 * S, { px: 14 });
    // The live card, if this fight shows it.
    if (this.opts.showCard) {
      // Fit it in the space above the enemy and left of the party, clear of the speaker button.
      const eTop = this.enemyBox ? this.enemyBox.y : 60;
      const x0 = L.viewX + 6 * S, x1 = L.viewX + (PX - STEP - 4) * S;
      const y0 = L.viewY + 4 * S, y1 = L.viewY + (eTop - 3) * S;
      const sc = Math.min(1, (x1 - x0) / 160, (y1 - y0) / 112);
      const cw = Math.round(160 * sc), chh = Math.round(112 * sc);
      // A change landing shakes the card for a moment (never under reduced motion).
      const jolt = this.cardHit && this.cardPulse > 0.6 && !reducedMotion() ? Math.round(Math.sin(this.cardPulse * 60) * 3) : 0;
      const cx = Math.round(x0 + (x1 - x0 - cw) / 2) + jolt, cy = Math.round(y0);
      if (sc >= 1) this.opts.showCard(ctx, cx, cy, 1, now);
      else {
        if (!this.cardCv) { this.cardCv = document.createElement('canvas'); this.cardCv.width = 160; this.cardCv.height = 112; }
        const g = this.cardCv.getContext('2d');
        g.clearRect(0, 0, 160, 112);
        this.opts.showCard(g, 0, 0, 1, now);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.cardCv, cx, cy, cw, chh);
        ctx.imageSmoothingEnabled = false;
      }
      this.cardRect = { x: cx, y: cy, w: cw, h: chh };
      if (this.cardPulse > 0) {
        ctx.strokeStyle = this.cardHit ? C.red : C.yellow; ctx.lineWidth = this.cardHit ? 4 : 3; ctx.globalAlpha = this.cardPulse;
        ctx.strokeRect(cx - 3, cy - 3, cw + 6, chh + 6);
        ctx.globalAlpha = 1;
      }
    }
    this.drawEnemyNums(ctx, L);
    this.drawPanel(ctx, L, now);
  }

  drawPanel(ctx, L, now) {
    const pad = 8, X = L.panelX, W = L.panelW, P = L.panelY, H = L.panelH;
    // The clock: label, time, bar.
    const label = this.opts.clockLabel || BATTLE_COPY.clock;
    text(ctx, label, X + pad + 4, P + 8, { px: 14, color: C.light });
    // shipsAt: show the time of day counting up toward it; otherwise the minutes left.
    const ships = this.opts.shipsAt;
    const shown = ships ? ships - this.shownClock : this.shownClock;
    this.clockShown = clockText(shown);   // for tests
    text(ctx, this.clockShown, X + W - pad - 4, P + 6, { px: 18, color: C.yellow, align: 'right' });
    ctx.font = font(18);
    const clockW = ctx.measureText('0:00').width;
    for (const n of this.nums) if (n.at === 'clock') this.drawNum(ctx, n, X + W - pad - 4 - clockW - 40, P + 15, 22);
    const bx = X + pad + 4, barW = W - pad * 2 - 8, by = P + 30;
    ctx.fillStyle = C.ink; ctx.fillRect(bx - 2, by - 2, barW + 4, 12);
    ctx.fillStyle = C.slate; ctx.fillRect(bx, by, barW, 8);
    const left = Math.max(0, this.shownClock / this.b.maxClock);
    const frac = ships ? 1 - left : left;   // the day fills toward the ship time
    ctx.fillStyle = left > 0.5 ? C.cyan : left > 0.25 ? C.yellow : C.red;
    ctx.fillRect(bx, by, Math.round(barW * frac), 8);

    if (this.phase === 'end' || this.phase === 'done') {
      this.game.dialogue.draw(ctx, X + pad, P + 52, W - pad * 2, Math.min(190, H - 60), now);
      return;
    }

    // What's happening: the enemy's speech bubble on its turn, otherwise the last thing that happened.
    const boxY = P + 52, boxH = Math.min(104, Math.floor(H * 0.25));
    if (this.bubble) {
      ctx.fillStyle = C.white;
      const tx = L.viewX + 48 * L.S;
      ctx.beginPath(); ctx.moveTo(tx - 10, boxY + 4); ctx.lineTo(tx, boxY - 12); ctx.lineTo(tx + 12, boxY + 4); ctx.fill();
      windowBox(ctx, X + pad, boxY, W - pad * 2, boxH);
      // With a face: the portrait on the left, the words centred in the space beside it.
      let tx0 = X + pad + 18, tx1 = X + W - pad - 18;
      this.bubbleFace = null;
      if (this.bubbleWho) {
        const fs = Math.max(32, Math.min(72, Math.floor((boxH - 20) / 8) * 8)), fx = X + pad + 12, fy = Math.round(boxY + (boxH - fs) / 2);
        ctx.fillStyle = '#1f2754'; ctx.fillRect(fx - 2, fy - 2, fs + 4, fs + 4);
        face(ctx, this.bubbleWho, fx, fy, fs);
        this.bubbleFace = { who: this.bubbleWho, x: fx, y: fy, w: fs, h: fs };
        tx0 = fx + fs + 12;
      }
      const ft = fitText(ctx, this.bubble, tx1 - tx0, boxH - 26, 20, 14, 1.25);
      const lh = ft.px * 1.25, top = boxY + boxH / 2 - (ft.lines.length * lh) / 2;
      ft.lines.forEach((ln, i) => text(ctx, ln, (tx0 + tx1) / 2, top + i * lh, { px: ft.px, align: 'center' }));
    } else if (this.msg[0]) {
      windowBox(ctx, X + pad, boxY, W - pad * 2, boxH);
      const f1 = fitText(ctx, this.msg[0], W - pad * 2 - 32, 30, 19, 14, 1.2);
      f1.lines.forEach((ln, i) => text(ctx, ln, X + pad + 16, boxY + 14 + i * f1.px * 1.2, { px: f1.px, color: C.yellow }));
      if (this.msg[1]) {
        const y2 = boxY + 18 + f1.lines.length * f1.px * 1.2;
        const f2 = fitText(ctx, this.msg[1], W - pad * 2 - 32, boxY + boxH - 10 - y2, 17, 14, 1.25);
        f2.lines.forEach((ln, i) => text(ctx, ln, X + pad + 16, y2 + i * f2.px * 1.25, { px: f2.px }));
      }
    }

    // Bottom: the acting member's name and two moves, or DEFEND.
    const { btnH, btnY, bw, bpad } = this.panelLayout();
    const nameY = btnY - 34;
    const ringY = Math.round((boxY + boxH + nameY) / 2) + 2;
    const ringR = Math.min(44, (nameY - boxY - boxH) / 2 - 2);

    if (this.phase === 'choose' || this.phase === 'aim') {
      const a = this.actor;
      const moves = MOVES[a.id] || [];
      text(ctx, (COPY.jobs[a.id] && COPY.jobs[a.id].name) || a.id, X + W / 2, nameY, { px: 24, color: C.yellow, align: 'center' });
      // Both descs of a pair at the same size: the largest that keeps each to two lines.
      const descPx = Math.min(BTN.descMax, ...moves.filter((m) => m.desc).map((m) => fitDesc(ctx, m.desc, bw - BTN.descPad * 2).px));
      moves.forEach((m, i) => {
        const lit = this.phase === 'choose' || this.sel === i;
        button(ctx, 'move' + i, X + bpad + i * (bw + bpad), btnY, bw, btnH, m.name, { px: m.desc ? MOVE_PX : 20, lit, focus: this.sel === i, desc: m.desc || null, descPx });
      });
    }
    // While a focus charge waits, the party's ring is drawn as a PERFECT (filled gold): this hit can't miss.
    this.ringGold = this.phase === 'aim' && this.b.mods.focus > 0;
    if (this.phase === 'aim') this.drawRing(ctx, X + W / 2, ringY, 20, ringR, { gold: this.ringGold });
    if (this.phase === 'defend') {
      this.drawRing(ctx, X + W / 2, ringY, 20, ringR);
      button(ctx, 'defend', X + bpad, btnY, W - bpad * 2, btnH, BATTLE_COPY.defend, { px: 26 });
    }
    this.drawPopups(ctx, X + W * 0.19, ringY);
  }
}
