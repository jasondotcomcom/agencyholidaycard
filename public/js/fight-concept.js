// The Concept fight: THE BRAINSTORM throws ideas as sticky notes. Drag each one to the
// pinboard (keep it) or the shredder (kill it). The release is the timed hit.
import { COPY } from '../data/copy.js';
import { IDEAS, AXES } from '../data/ideas.js';
import * as ART from '../data/art.js';
import { audio } from './audio.js';
import { Battle } from './battle.js';
import { dealIdeas, recordTaste, tasteLine, sweepLine, runAdd } from './logic.js';
import { screen, C, pal, windowBox, text, fitText, iconCv, bigCv, presentView, reducedMotion } from './render.js';
import * as D from './logic-drag.js';

const MAX_HP = 12;
const IDEA_BEATS = 8;
const HINT_BEATS = 2;   // first idea: not moved or sent this long, it leans toward each side once
const HINT_TIME = 1.3;
const BOSS = 'brainstorm';
const REST_ROT = -0.05;
const LIFT = 1.07;
const PIN_NOTE = { w: 30, h: 26 };
const TAP_READY = 0.12; // a note this new (still popping in) can't be sent by a tap yet
const PX = 4; // chunky pixel size for the drawn objects

const nowSec = () => performance.now() / 1000;

export class ConceptFight extends Battle {
  static con = 'concept';
  static won(state) { return !!state.cons.concept; }
  static intro() { return COPY.boss.intro; }

  constructor(game, after) {
    super(game, 'concept');
    this.after = after;
    this.hp = MAX_HP;
    this.max = MAX_HP;
    this.grow = 0;
    this.deck = dealIdeas(IDEAS);
    this.current = null;
    this.nextIdx = null;
    this.pinToast = 0;
    this.hurt = 0;
    this.particles = [];
    this.answers = [];
    this.pins = 0;
    this.shown = [];
    // drag state
    this.note = { x: 0, y: 0, rot: REST_ROT, lift: 0 };
    this.held = null;     // { offX, offY, samples }
    this.spring = null;   // { from, t }
    this.fly = null;      // the answered note on its way in
    this.fade = null;     // the pinned-for-later note leaving
    this.pinned = [];     // small notes on the board
    this.strips = [];     // shredder confetti
    this.tflash = { love: 0, kill: 0 };
    this.wiggle = 0;
    this.ideaCount = 0;
    this.toss = null;     // a tapped note on its way to a target: { id, t, from, to, k }
    this.press = null;    // a press that began on a target, not on the note: { p, t }
  }

  enter() {
    super.enter();
    this.nextIdx = audio.beatIndex() + 2;
  }

  nextIdea() {
    if (!this.deck.length) this.deck = dealIdeas(IDEAS);
    return this.deck.shift();
  }

  lay() { return D.layoutConcept(D.dragPanel(screen.L)); }
  targets(lay) { return [{ id: 'kill', rect: lay.shred }, { id: 'love', rect: lay.board }]; }
  cork(lay) { const b = lay.board; return { x: b.x + 14, y: b.y + 42, w: b.w - 28, h: b.h - 56 }; }
  shredSlot(lay) { const s = lay.shred; return { x: s.x + s.w / 2, y: s.y + 54 }; }

  // Where the note is drawn right now (centre, CSS px).
  notePos(lay = this.lay()) {
    if (this.held) return { x: this.note.x, y: this.note.y };
    if (this.toss) return D.tossPos(this.toss.from, this.toss.to, this.toss.k / D.TOSS_TIME, reducedMotion());
    if (this.spring) return D.springPos(this.spring.from, lay.rest, this.spring.t / D.SPRING_TIME, reducedMotion());
    const c = this.current;
    if (c && c.nudge) {
      const n = D.nudge(c.nudge.t / HINT_TIME);
      if (n.side) {
        const tc = D.rectCenter(n.side === 'left' ? lay.shred : lay.board);
        return D.lerpPt(lay.rest, tc, D.NUDGE_REACH * n.k);
      }
    }
    return { x: lay.rest.x, y: lay.rest.y };
  }

  update(dt) {
    this.updateShared(dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.pinToast = Math.max(0, this.pinToast - dt);
    this.wiggle = Math.max(0, this.wiggle - dt);
    for (const k of ['love', 'kill']) this.tflash[k] = Math.max(0, this.tflash[k] - dt * 2.5);
    const lay = this.lay();
    const now = audio.now();
    const bi = audio.beatIndex(now);

    if (this.spring) { this.spring.t += dt; if (this.spring.t >= D.SPRING_TIME) this.spring = null; }
    if (this.fade) { this.fade.t += dt; if (this.fade.t > 0.35) this.fade = null; }
    if (this.fly) { this.fly.t += dt; if (this.fly.t >= this.fly.dur) this.landFly(lay); }
    for (const s of this.strips) { s.t += dt; if (s.t > 0) { s.y += s.vy * dt; s.x += s.vx * dt; s.vy += 260 * dt; } }
    this.strips = this.strips.filter((s) => s.t < s.life);

    // Lean into the direction of travel; settle back at rest.
    const held = this.held;
    let rotTarget = REST_ROT;
    if (this.toss && !reducedMotion()) {
      rotTarget = REST_ROT + (this.toss.id === 'love' ? 0.18 : -0.18);
    } else if (held && !reducedMotion()) {
      const s = held.samples, last = s[s.length - 1];
      const v = D.velocity([...s, { x: last.x, y: last.y, t: nowSec() }]);
      rotTarget = REST_ROT + D.tiltFor(v.x);
    }
    this.note.rot = D.easeTo(this.note.rot, rotTarget, dt);
    this.note.lift = D.easeTo(this.note.lift, held ? 1 : 0, dt, 20);

    if (this.phase === 'fight') {
      if (!this.current && !this.fly && !this.fade && bi >= this.nextIdx) {
        const idea = this.nextIdea();
        this.current = { idea, startBeat: bi, born: this.t, first: this.ideaCount === 0, nudge: null };
        this.ideaCount++;
        this.shown.push(idea.text);
        this.note.rot = REST_ROT;
      }
      const c = this.current;
      if (c && !c.nudge && D.hintDue({ first: c.first, beat: bi, startBeat: c.startBeat, beats: HINT_BEATS, moved: c.moved,
        sent: !!this.toss, held: !!held || !!this.spring, done: c.nudged, reduced: reducedMotion() })) { c.nudge = { t: 0 }; c.nudged = true; }
      if (c && c.nudge) { c.nudge.t += dt; if (c.nudge.t >= HINT_TIME) c.nudge = null; }
      // A tapped note: fly to the target, then it lands as a drop would, judged at the tap.
      if (this.toss) {
        this.toss.k += dt;
        if (this.toss.k >= D.TOSS_TIME) {
          const s = this.toss;
          this.toss = null;
          this.answer(s.id === 'love', s.t, s.to);
        }
      }
      // Out of time: only while nobody is holding it (or sending it).
      if (this.current && !held && !this.spring && !this.toss && bi >= this.current.startBeat + IDEA_BEATS) this.pin(bi, lay);
    } else if (this.phase === 'break') {
      this.breakT += dt;
      for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; }
      if (this.breakT > 1.4) this.afterBreak();
    }
  }

  // No answer in time: he heals, grows a little, and the idea goes to the back.
  pin(bi, lay = this.lay()) {
    this.pins++;
    this.pinToast = 1.8;
    this.hp = Math.min(this.max, this.hp + 1);
    this.grow++;
    this.deck.push(this.current.idea);
    this.fade = { t: 0, at: this.notePos(lay), text: this.current.idea.text };
    this.current = null;
    this.nextIdx = bi + 1;
  }

  // love: pinboard (true) or shredder (false). t: the release (or key) time. from: where the note was.
  answer(love, t, from = null) {
    if (this.phase !== 'fight' || !this.current || this.fly || this.toss) return false;
    const j = this.judge(t) || { perfect: false, damage: 1, delta: 0, index: audio.beatIndex(t) };
    const idea = this.current.idea;
    const lay = this.lay();
    const start = from || this.notePos(lay);
    recordTaste(this.game.state.taste, idea.tags, love, AXES);
    this.hp = Math.max(0, this.hp - j.damage);
    const who = this.landHit(j, j.perfect ? COPY.boss.perfect : COPY.boss.good);
    this.hurt = 0.15;
    const to = love ? D.pinSlot(this.pinned.length, this.cork(lay), PIN_NOTE) : this.shredSlot(lay);
    this.fly = {
      love, who, perfect: j.perfect, text: idea.text, from: start, to, t: 0,
      dur: love ? (j.perfect ? 0.2 : 0.32) : (j.perfect ? 0.42 : 0.55), rot0: this.note.rot,
    };
    this.answers.push({ love, perfect: j.perfect, delta: j.delta, text: idea.text });
    runAdd(this.game.run, love ? 'kept' : 'killed');
    if (j.perfect) runAdd(this.game.run, 'perfects');
    this.current = null;
    this.held = null;
    this.spring = null;
    this.press = null;
    this.nextIdx = j.index + 2;
    if (this.hp <= 0) this.win();
    return true;
  }

  landFly(lay) {
    const f = this.fly;
    this.fly = null;
    const k = f.love ? 'love' : 'kill';
    if (!reducedMotion()) this.tflash[k] = f.perfect ? 1 : 0.45;
    if (f.love) {
      const s = D.pinSlot(this.pinned.length, this.cork(lay), PIN_NOTE);
      this.pinned.push(s);
      this.wiggle = 0.4;
    } else if (!reducedMotion()) {
      const sh = lay.shred, n = f.perfect ? 14 : 8;
      for (let i = 0; i < n; i++) {
        this.strips.push({
          x: sh.x + sh.w * (0.25 + 0.5 * Math.random()), y: sh.y + sh.h - 46,
          vx: (Math.random() - 0.5) * (f.perfect ? 160 : 80), vy: 20 + Math.random() * 60,
          t: -i * 0.03, life: 0.9, col: i % 3 ? C.yellow : C.white,
        });
      }
    }
  }

  win() {
    this.phase = 'break';
    this.breakT = 0;
    this.current = null;
    this.held = null;
    this.toss = null;
    this.press = null;
    this.game.state.cons[ConceptFight.con] = true;
    audio.stinger('victory');
    audio.setMode('walk');
    this.particles = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return { x: 40, y: 58, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70 - 50 };
    });
  }

  afterBreak() {
    this.phase = 'talk';
    const g = this.game;
    g.dialogue.open(COPY.boss.win, {
      icon: 'crystal',
      onDone: () => {
        audio.unlockLayer(ConceptFight.con);
        audio.stinger('unlock');
        // Counted from this fight's own answers (a fresh fight starts with none), not game.run.
        const kept = this.answers.filter((a) => a.love).length;
        const sweep = sweepLine(COPY.taste, kept, this.answers.length - kept);
        const taste = tasteLine(COPY.taste, g.state.taste, AXES);
        g.dialogue.open(sweep ? [sweep, taste] : taste, {
          onDone: () => {
            if (this.exited) return;
            this.exited = true;
            this.phase = 'done';
            // Fights leave by themselves (callers like the room pass no after, or one that
            // doesn't move scenes, as with gotasec); after() runs first, then one return.
            if (this.after) this.after();
            this.leave();
          },
        });
      },
    });
  }

  // ---- input ---------------------------------------------------------------
  // Ready to be sent by a tap: there, popped in, not already on its way anywhere.
  noteReady() {
    return this.phase === 'fight' && !!this.current && !this.fly && !this.toss && !this.held && this.t - this.current.born >= TAP_READY;
  }
  onDown(p, t) {
    this.press = null;
    // No note ready: a press anywhere (targets included) does nothing at all.
    if (this.phase !== 'fight' || !this.current || this.fly || this.toss) return;
    const lay = this.lay();
    const pos = this.notePos(lay);
    const r = { x: pos.x - lay.note.w / 2, y: pos.y - lay.note.h / 2, w: lay.note.w, h: lay.note.h };
    if (!D.inRect(p, r, D.GRAB_MARGIN)) {
      // Not the note: maybe a tap on a target (sent on the lift, see onUp).
      if (D.tapTarget(p, this.targets(lay))) this.press = { p, t };
      return;
    }
    this.current.nudge = null;
    this.spring = null;
    this.held = { offX: p.x - pos.x, offY: p.y - pos.y, samples: [{ x: p.x, y: p.y, t: nowSec() }] };
    this.note.x = pos.x; this.note.y = pos.y;
  }
  onMove(p) {
    const h = this.held;
    if (!h) return;
    if (this.current && Math.hypot(p.x - h.samples[0].x, p.y - h.samples[0].y) > 2) this.current.moved = true;
    // Straight from the event: the note never lags the finger.
    this.note.x = p.x - h.offX;
    this.note.y = p.y - h.offY;
    h.samples.push({ x: p.x, y: p.y, t: nowSec() });
    D.trimSamples(h.samples, nowSec());
  }
  onUp(p, t) {
    const h = this.held;
    if (!h) { this.tapUp(p, t); return; }
    this.held = null;
    if (this.phase !== 'fight' || !this.current) return;
    this.note.x = p.x - h.offX; this.note.y = p.y - h.offY;
    h.samples.push({ x: p.x, y: p.y, t: nowSec() });
    const lay = this.lay();
    const center = { x: this.note.x, y: this.note.y };
    const hit = D.dropTarget({ point: p, center, vel: D.velocity(h.samples), rest: lay.rest, targets: this.targets(lay) });
    this.lastDrop = hit; // for tests
    if (hit && this.answer(hit.id === 'love', t, center)) return;
    this.spring = { from: center, t: 0 };
  }
  // The lift of a press that began on a target: send the note there, if one is ready.
  tapUp(p, t) {
    const pr = this.press;
    this.press = null;
    if (!pr) return;
    const lay = this.lay();
    const s = D.tapSend({ ready: this.noteReady(), down: pr.p, up: p, tDown: pr.t, tUp: t, targets: this.targets(lay) });
    if (!s) return;
    this.lastDrop = s; // for tests
    this.lastTap = s;
    this.current.moved = true;
    this.current.nudge = null;
    const r = s.id === 'love' ? lay.board : lay.shred;
    const to = s.id === 'love' ? D.rectCenter(r) : { x: r.x + r.w / 2, y: r.y + r.h * 0.42 };
    this.toss = { id: s.id, t: s.t, from: this.notePos(lay), to, k: 0 };
  }
  onKey(k, t) {
    if (this.phase === 'fight') {
      if (this.held || this.toss) return;
      if (k === 'left') this.answer(false, t);
      else if (k === 'right') this.answer(true, t);
    } else super.onKey(k, t);
  }
  onTap(p, t) { if (this.phase !== 'fight') super.onTap(p, t); }

  // ---- drawing -------------------------------------------------------------
  drawView(v, now) {
    this.drawBackdrop(v);
    const big = ART.BIG[BOSS];
    if (this.phase === 'fight' || this.phase === 'break' && this.breakT < 0.12) {
      const sc = 2 * (1 + 0.08 * Math.min(this.grow, 8));
      const w = big.w * sc, h = big.h * sc;
      const bob = reducedMotion() ? 0 : Math.sin(now * 2.2) * 3;
      const frame = Math.floor(now * 2) % big.frames.length;
      const shake = this.hurt > 0 && !reducedMotion() ? (Math.random() - 0.5) * 4 : 0;
      const e = this.arriveEnemy(48 - w / 2 + shake, 66 - h / 2 + bob, w, h);   // it swells up from over the table
      this.drawHurt(v, `b:${BOSS}:${frame}`, bigCv(BOSS, frame), e.x, e.y, e.w, e.h, this.hurt);
    }
    if (this.phase !== 'fight') {
      const note = iconCv('note');
      for (const p of this.particles) if (note) v.drawImage(note, Math.round(p.x), Math.round(p.y));
    }
    this.drawHp(v, 76, 7, 92, this.hp, this.max);   // beside the name, up on the wall's dark top, clear of the whiteboard
    this.drawParty(v, now, this.fly ? this.fly.who : -1);
    this.drawFlash(v);
  }

  draw(now) {
    const { ctx, L } = screen;
    this.drawView(screen.vctx, now);
    presentView();
    text(ctx, COPY.boss.name, L.viewX + (L.S > 1 ? 16 : 8), L.viewY + (L.S > 1 ? 10 : 6), { px: L.S > 1 ? 14 : 10, color: C.white });
    const lay = this.lay();
    const g = this.game;

    // Pin bubble over the bottom of the view.
    if (this.pinToast > 0) {
      const w = Math.min(L.viewW - 24, 300), h = 54;
      const x = L.viewX + 12, y = L.viewY + L.viewH - h - 8;
      windowBox(ctx, x, y, w, h);
      const f = fitText(ctx, COPY.boss.pin, w - 28, h - 16, 17, 12, 1.2);
      f.lines.forEach((ln, i) => text(ctx, ln, x + 14, y + 13 + i * f.px * 1.2, { px: f.px }));
    }

    const held = this.held;
    const pos = (this.current && this.phase === 'fight') ? this.notePos(lay) : lay.rest;
    const moving = held || (this.toss && this.current && this.phase === 'fight');
    const nearKill = moving ? D.nearness(pos, lay.shred) : 0;
    const nearLove = moving ? D.nearness(pos, lay.board) : 0;
    this.drawShredder(ctx, lay.shred, now, nearKill);
    this.drawBoard(ctx, lay.board, lay, now, nearLove);
    this.drawStrips(ctx);

    if (this.phase === 'talk' || this.phase === 'done') {
      const p = D.dragPanel(L);
      g.dialogue.draw(ctx, p.x + 8, p.y + 8, p.w - 16, Math.min(176, lay.shred.y - p.y - 16), now);
      return;
    }

    // Beats left, as pips under the note.
    const c = this.current;
    if (c && !held && !this.toss && this.phase === 'fight') {
      const left = Math.max(0, c.startBeat + IDEA_BEATS - audio.beatIndex());
      for (let i = 0; i < IDEA_BEATS; i++) {
        ctx.fillStyle = i < left ? C.light : C.slate;
        ctx.fillRect(Math.round(lay.rest.x - IDEA_BEATS * 7 + i * 14 + 3), Math.round(lay.pipsY), 8, 6);
      }
    }

    // The fading note (pinned for later).
    if (this.fade) {
      const a = 1 - this.fade.t / 0.35;
      ctx.globalAlpha = Math.max(0, a);
      drawSticky(ctx, this.fade.at.x, this.fade.at.y - (1 - a) * 30, lay.note.w, lay.note.h, REST_ROT, 1 - (1 - a) * 0.2, 0, this.fade.text);
      ctx.globalAlpha = 1;
    }

    // The note.
    if (c && this.phase === 'fight') {
      const age = this.t - c.born;
      const pop = reducedMotion() ? 1 : Math.min(1, 0.85 + age / 0.12 * 0.15);
      ctx.globalAlpha = Math.min(1, age / 0.1);
      // Shrinks as it nears a target, so the target stays in sight and it reads as going in.
      const lift = this.toss ? Math.max(this.note.lift, Math.min(1, this.toss.k / D.TOSS_TIME * 2)) : this.note.lift;
      const sc = (1 + (LIFT - 1) * lift) * pop * (1 - 0.55 * Math.max(nearKill, nearLove));
      if (held) this.drawBeatFrame(ctx, pos, lay.note, sc, this.note.rot);
      drawSticky(ctx, pos.x, pos.y, lay.note.w, lay.note.h, this.note.rot, sc, lift, c.idea.text);
      ctx.globalAlpha = 1;
    }

    if (this.fly) this.drawFly(ctx, lay);
    this.drawPopups(ctx, lay.popup.x, lay.popup.y);
  }

  // The beat ring, as a frame closing onto the held note.
  drawBeatFrame(ctx, pos, size, sc, rot) {
    const now = audio.now();
    const ph = audio.phase(now);
    const near = Math.abs(audio.offsetFromBeat(now)) < 0.09;
    const w = size.w * sc, h = size.h * sc;
    ctx.save();
    ctx.translate(pos.x, pos.y); ctx.rotate(rot);
    const ins = D.frameInset(ph, 30) + 8;
    ctx.globalAlpha = 0.35 + 0.65 * ph;
    ctx.lineWidth = 4; ctx.strokeStyle = C.ink;
    ctx.strokeRect(-w / 2 - ins, -h / 2 - ins, w + ins * 2, h + ins * 2);
    ctx.lineWidth = 3; ctx.strokeStyle = near ? C.yellow : C.white;
    ctx.strokeRect(-w / 2 - ins, -h / 2 - ins, w + ins * 2, h + ins * 2);
    ctx.globalAlpha = 1;
    if (near) { ctx.lineWidth = 4; ctx.strokeStyle = C.yellow; ctx.strokeRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16); }
    ctx.restore();
  }

  drawFly(ctx, lay) {
    const f = this.fly, p = f.t / f.dur;
    const S0 = LIFT;
    if (f.love) {
      const e = reducedMotion() ? D.easeOut(p) : D.easeIn(p);
      const at = D.lerpPt(f.from, f.to, e);
      const sc = S0 + (PIN_NOTE.w / lay.note.w - S0) * e;
      const rot = f.rot0 + (f.to.rot - f.rot0) * e;
      drawSticky(ctx, at.x, at.y, lay.note.w, lay.note.h, rot, sc, 1 - e, f.text, e > 0.7);
    } else {
      // To the slot, then pulled down into it.
      const slot = f.to;
      const a = Math.min(1, p / 0.5), b = Math.max(0, (p - 0.5) / 0.5);
      const e = D.easeOut(a);
      const tw = lay.shred.w - 34;
      const scTo = tw / lay.note.w;
      const sc = S0 + (scTo - S0) * e;
      const hh = lay.note.h * sc;
      const at = D.lerpPt(f.from, { x: slot.x, y: slot.y - hh / 2 }, e);
      at.y += b * (hh + 6);
      const rot = f.rot0 * (1 - e);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, screen.L.cssW, slot.y); ctx.clip();
      drawSticky(ctx, at.x + (reducedMotion() || b === 0 ? 0 : (Math.random() - 0.5) * 3), at.y, lay.note.w, lay.note.h, rot, sc, 0, f.text);
      ctx.restore();
    }
  }

  drawStrips(ctx) {
    for (const s of this.strips) {
      if (s.t < 0) continue;
      ctx.globalAlpha = Math.max(0, 1 - s.t / s.life);
      ctx.fillStyle = C.ink; ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 6, 14);
      ctx.fillStyle = s.col; ctx.fillRect(Math.round(s.x), Math.round(s.y), 4, 12);
    }
    ctx.globalAlpha = 1;
  }

  // A shredder: label, a grey body with a slot, strips hanging out of the bottom.
  drawShredder(ctx, r, now, near) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const flash = this.tflash.kill;
    label(ctx, COPY.boss.kill, x + w / 2, y + 2, near > 0);
    const bx = x + 8, by = y + 34, bw = w - 16, bh = h - 34 - 40;
    // body
    ctx.fillStyle = C.ink; ctx.fillRect(bx - PX, by - PX, bw + PX * 2, bh + PX * 2);
    ctx.fillStyle = C.mid; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = C.light; ctx.fillRect(bx, by, bw, PX * 5);           // lid
    ctx.fillStyle = C.white; ctx.fillRect(bx, by, bw, PX);               // lid highlight
    ctx.fillStyle = C.slate; ctx.fillRect(bx, by + bh - PX * 2, bw, PX * 2); // base shade
    // slot
    const open = near > 0;
    const sh = open ? PX * 3 + Math.round(near * PX) : PX * 2;
    const sw = bw - PX * 4;
    const sy = by + PX * 2 + (PX * 3 - sh) / 2 + 2;
    ctx.fillStyle = C.ink; ctx.fillRect(bx + PX * 2, Math.round(sy), sw, sh);
    if (open) {
      const blink = reducedMotion() ? 1 : 0.6 + 0.4 * Math.sin(now * 20);
      ctx.globalAlpha = Math.min(1, near * 1.4) * blink;
      ctx.fillStyle = C.yellow;
      ctx.fillRect(bx + PX * 2, Math.round(sy) - PX, sw, PX);
      ctx.fillRect(bx + PX * 2, Math.round(sy) + sh, sw, PX);
      ctx.globalAlpha = 1;
      // teeth
      ctx.fillStyle = C.light;
      for (let tx = bx + PX * 3; tx < bx + PX * 2 + sw - PX; tx += PX * 3) ctx.fillRect(tx, Math.round(sy) + sh - PX, PX, PX);
    }
    // a light and a grille
    ctx.fillStyle = C.ink; ctx.fillRect(bx + bw - PX * 4, by + bh - PX * 6, PX * 2 + 2, PX * 2 + 2);
    ctx.fillStyle = open ? C.green : C.red; ctx.fillRect(bx + bw - PX * 4 + 1, by + bh - PX * 6 + 1, PX * 2, PX * 2);
    ctx.fillStyle = C.slate;
    for (let gy = by + PX * 7; gy < by + bh - PX * 7; gy += PX * 2) ctx.fillRect(bx + PX * 2, gy, bw - PX * 8, PX / 2);
    // strips out of the bottom
    const strips = [[0.18, 26, C.white], [0.3, 34, C.yellow], [0.42, 22, C.white], [0.55, 30, C.white], [0.67, 18, C.yellow], [0.8, 28, C.white]];
    for (const [fx, len, col] of strips) {
      const sx = Math.round(bx + bw * fx), syy = by + bh + PX;
      const L = Math.min(len, y + h - syy - 2);
      ctx.fillStyle = C.ink; ctx.fillRect(sx - 2, syy, PX + 4, L + 2);
      ctx.fillStyle = col; ctx.fillRect(sx, syy, PX, L);
    }
    if (flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(flash * 0.6).toFixed(3)})`;
      ctx.fillRect(bx - PX, by - PX, bw + PX * 2, bh + PX * 2);
    }
  }

  // A cork board in a wood frame with a couple of pins, filling up with kept ideas.
  drawBoard(ctx, r, lay, now, near) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const flash = this.tflash.love;
    label(ctx, COPY.boss.love, x + w / 2, y + 2, near > 0);
    const fx = x + 4, fy = y + 30, fw = w - 8, fh = h - 30 - 4;
    if (near > 0) { ctx.fillStyle = C.yellow; ctx.globalAlpha = Math.min(1, near * 1.3); ctx.fillRect(fx - PX * 2, fy - PX * 2, fw + PX * 4, fh + PX * 4); ctx.globalAlpha = 1; }
    ctx.fillStyle = C.ink; ctx.fillRect(fx - PX, fy - PX, fw + PX * 2, fh + PX * 2);
    ctx.fillStyle = pal('d', '#6b4630'); ctx.fillRect(fx, fy, fw, fh);
    ctx.fillStyle = pal('D', '#a9744a'); ctx.fillRect(fx, fy, fw, PX); ctx.fillRect(fx, fy, PX, fh);
    const cork = this.cork(lay);
    ctx.fillStyle = C.ink; ctx.fillRect(cork.x - 2, cork.y - 2, cork.w + 4, cork.h + 4);
    ctx.fillStyle = pal('t', '#c08a62'); ctx.fillRect(cork.x, cork.y, cork.w, cork.h);
    // cork specks (a fixed scatter)
    const cw = Math.max(1, cork.w - PX), ch = Math.max(1, cork.h - PX);
    for (let i = 0; i < 58; i++) {
      ctx.fillStyle = i % 3 ? pal('u', '#7a4f35') : pal('s', '#f0c4a0');
      ctx.fillRect(cork.x + Math.floor(hash(i * 2 + 1) * cw), cork.y + Math.floor(hash(i * 2 + 2) * ch), PX / 2, PX / 2);
    }
    // kept ideas
    for (const s of this.pinned) drawSmallNote(ctx, s.x, s.y, s.rot);
    // two decorative pins; they wiggle when the note comes near
    const wig = reducedMotion() ? 0 : (near > 0.2 || this.wiggle > 0 ? Math.round(Math.sin(now * 30)) * 2 : 0);
    drawPin(ctx, cork.x + 6 + wig, cork.y + cork.h - 14, C.red);
    drawPin(ctx, cork.x + cork.w - 14 - wig, cork.y + cork.h - 16, C.green);
    if (flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(flash * 0.6).toFixed(3)})`;
      ctx.fillRect(fx - PX, fy - PX, fw + PX * 2, fh + PX * 2);
    }
  }
}

const hash = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

// ---- drawing helpers ---------------------------------------------------------------

// A target's label: a little paper tag.
function label(ctx, str, cx, y, lit) {
  text(ctx, str, cx, y + 4, { px: 18, color: lit ? C.yellow : C.white, align: 'center' });
}

// The sticky note, centred at cx,cy. lift 0..1 grows the shadow.
export function drawSticky(ctx, cx, cy, w, h, rot, sc, lift, str, small = false) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.rotate(rot);
  ctx.scale(sc, sc);
  const x = -w / 2, y = -h / 2;
  // shadow
  const sx = 4 + lift * 8, sy = 6 + lift * 12;
  ctx.fillStyle = `rgba(8,6,16,${(0.35 + lift * 0.15).toFixed(2)})`;
  notePath(ctx, x + sx, y + sy, w, h, 5, 4); ctx.fill();
  // paper with an ink outline; the bottom-right corner is folded up, in 4px steps
  const st = 4, n = 5;
  ctx.fillStyle = C.ink; notePath(ctx, x - 3, y - 3, w + 6, h + 6, n, st); ctx.fill();
  ctx.fillStyle = C.yellow; notePath(ctx, x, y, w, h, n, st + 0.6); ctx.fill();
  ctx.fillStyle = 'rgba(224,123,57,0.28)'; ctx.fillRect(x, y, w, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x, y + 14, 4, h - 14);
  // the flap: the back of the paper, above the fold line
  const x0 = x + w - n * st, y0 = y + h - n * st;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const d = i + j;
    if (d > n - 1) continue;
    ctx.fillStyle = d === n - 1 ? C.ink : (d === n - 2 ? '#b8862c' : '#d9a840');
    ctx.fillRect(x0 + i * st, y0 + j * st, st, st);
  }
  if (!small && str) {
    const f = fitText(ctx, str, w - 30, h - 34, 26, 16, 1.2);
    const lh = f.px * 1.2;
    const top = y + 14 + (h - 14 - 6) / 2 - (f.lines.length * lh) / 2;
    f.lines.forEach((ln, i) => text(ctx, ln, 0, top + i * lh, { px: f.px, color: C.ink, align: 'center', shadow: false }));
  } else if (str) {
    // scribbles
    ctx.fillStyle = C.ink;
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 22, y + 34 + i * 30, w - 60 - (i % 2) * 40, 12);
  }
  ctx.restore();
}

// A rect whose bottom-right corner is cut off in n steps of st px.
function notePath(ctx, x, y, w, h, n, st) {
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - n * st);
  for (let k = 0; k < n; k++) { ctx.lineTo(x + w - k * st, y + h - (n - k - 1) * st); ctx.lineTo(x + w - (k + 1) * st, y + h - (n - k - 1) * st); }
  ctx.lineTo(x, y + h); ctx.closePath();
}

function drawSmallNote(ctx, cx, cy, rot) {
  const w = PIN_NOTE.w, h = PIN_NOTE.h;
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy)); ctx.rotate(rot);
  ctx.fillStyle = 'rgba(8,6,16,0.35)'; ctx.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
  ctx.fillStyle = C.ink; ctx.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
  ctx.fillStyle = C.yellow; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = C.ink; ctx.fillRect(-w / 2 + 5, -h / 2 + 9, w - 10, 2); ctx.fillRect(-w / 2 + 5, -h / 2 + 15, w - 14, 2);
  ctx.restore();
  drawPin(ctx, cx - 3, cy - h / 2 - 3, C.red);
}

function drawPin(ctx, x, y, col) {
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = C.ink; ctx.fillRect(x - 2, y - 2, 12, 12);
  ctx.fillStyle = col; ctx.fillRect(x, y, 8, 8);
  ctx.fillStyle = C.white; ctx.fillRect(x + 2, y + 2, 2, 2);
}
