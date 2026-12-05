// HUNGRY HUNGRY HANUKKAH: the hidden game behind the bullpen menorah (public/data/hanukkah.js, words in COPY.hanukkah).
// The room becomes a Game Boy Color screen. The name, the count on the beat, then the leader runs the plate under the
// food (slide a finger anywhere; keys left / right or 1 to 5). The rules are in logic-hanukkah.js; this scene turns
// the song's beat into game beats, feeds it the finger, and draws.
// Contract: new HanukkahScene(game, after). after(how) runs when it's over: 'win' | 'over'.
import { COPY } from '../data/copy.js';
import { HHH } from '../data/hanukkah.js';
import * as ART from '../data/art.js';
import { audio } from './audio.js';
import { input } from './input.js';
import * as R from './logic-hanukkah.js';
import { screen, VIEW_W, VIEW_H, C, text, fitText, presentView, windowBox, reducedMotion, gridCanvas, spriteCv } from './render.js';

const HOLD_READ = 0.8;   // the result line waits for a tap this long after it has typed out (a thumb still playing can't skip it)
const OVER_BEATS = 3;    // after the third splat, this long before the line

const H = HHH, G = ART.GBC, SW = H.screen.w, SH = H.screen.h;
const gbc = (k, rows) => gridCanvas('gbc:' + k, rows, G.pal);
// Is candle i lit (0..8 left to right; 4 is the shamash) with `lit` candles? They light from the right.
const flameLit = (i, lit) => i === 4 || (i > 4 ? 8 - i : 7 - i) < lit;

export class HanukkahScene {
  constructor(game, after = null) {
    this.name = 'hanukkah';
    this.game = game;
    this.after = after;
    const party = game.state.party || [];
    this.leader = party[0] || ART.JOBS[0];
    this.hungry = [1, 2, 3].map((i) => party[i] || ART.JOBS.filter((j) => !party.includes(j))[i - 1] || ART.JOBS[i]);
    this.g = R.createGame(H);
    this.phase = 'name';
    this.log = [];
    this.fx = { flipAt: -9, dipAt: -9, bites: [], hopAt: [-9, -9, -9], falls: [], lastEatAt: -9 };
    this.run = { dir: 'down', lastX: H.leader.start, movedAt: -9 };
    this.keyRun = false;
    this.readKey = null; this.readAt = null;
    this.result = null;
    this.gb = null;
  }

  // ---- steps -------------------------------------------------------------------------
  enter() {
    this.go('name');
    this.nameAt = audio.now();
    audio.setMode(H.song);
    audio.setChip(H.tune);
  }
  exit() { audio.setChip(null); }
  go(phase) { this.phase = phase; this.phaseAt = audio.now(); this.log.push({ phase, t: this.phaseAt }); }
  since() { return audio.now() - this.phaseAt; }
  bd() { return audio.beatDur(); }

  // The count: one COPY.hanukkah.count entry a beat, after the name has been up nameBeats. EAT is beat 0.
  schedule() {
    const now = audio.now(), bd = this.bd();
    if (audio.seq && audio.seq.pending) return false;   // the walking tune isn't in yet
    let t = audio.beats(now).next.t;
    while (t < this.nameAt + H.nameBeats * bd) t += bd;
    this.countAt = t;
    this.eatAt = t + (COPY.hanukkah.count.length - 1) * bd;
    this.counted = -1;
    return true;
  }
  // Game beats since EAT (a fraction; negative during the count).
  beatNow(t = audio.now()) { return (t - this.eatAt) / this.bd(); }

  finish(kind) {
    this.result = kind;
    this.endAt = audio.now();
    this.endBeat = this.beatNow();
    this.go('end');
    if (kind === 'win') {
      audio.beep(H.beeps.win);
      const st = this.game.state;
      if (!st.loot.includes('sufganiyah')) st.loot.push('sufganiyah');
      this.game.hhhWon = true;
    } else audio.beep(H.beeps.over);
  }
  speak() {
    this.go('result');
    const c = COPY.hanukkah;
    if (this.result === 'win') {
      const lines = [c.win, String(COPY.chest).replace('{loot}', (COPY.loot && COPY.loot.sufganiyah) || 'SUFGANIYAH')];
      this.game.dialogue.open(lines, { onDone: () => this.leave(), icon: 'sufganiyah' });
    } else this.game.dialogue.open([c.lose], { onDone: () => this.leave() });
  }
  leave() {
    if (this.phase === 'done') return;
    this.go('done');
    audio.setChip(null);
    this.game.hhhTried = true;
    if (this.after) this.after(this.result);
  }

  // ---- update --------------------------------------------------------------------------
  update(dt) {
    const g = this.game, now = audio.now();
    g.dialogue.update(dt);
    // Away from the page: the game waits, still on the beat.
    const gap = this.lastNow === undefined ? 0 : now - this.lastNow - dt;
    this.lastNow = now;
    if (gap > 0.25 && this.countAt !== undefined && (this.phase === 'count' || this.phase === 'play' || this.phase === 'name')) {
      const whole = Math.ceil(gap / this.bd()) * this.bd();
      this.countAt += whole; this.eatAt += whole;
      this.log.push({ paused: gap });
    }
    if (g.trans) return;
    this.keys();
    switch (this.phase) {
      case 'name':
        // Opened straight from a link, the sound is still asleep: wait for the first tap.
        if (!audio.running) { this.nameAt = now; break; }
        if (this.countAt === undefined) this.schedule();
        if (this.countAt !== undefined && now >= this.countAt - 0.02) this.go('count');
        break;
      case 'count': {
        const i = this.countIndex(now);
        if (i > this.counted) { this.counted = i; audio.beep(i === COPY.hanukkah.count.length - 1 ? H.beeps.eat : H.beeps.count); }
        // the leader can already run during the count (nothing is in the air yet)
        if (now < this.eatAt - 0.02) { R.advance(this.g, this.beatNow(now)); break; }
        this.go('play');
      }
      // falls through: EAT is beat 0
      case 'play':
        this.handle(R.advance(this.g, this.beatNow(now)));
        break;
      case 'end': {
        const wait = (this.result === 'win' ? H.winBeats : OVER_BEATS) * this.bd();
        if (this.since() >= wait) this.speak();
        break;
      }
      default: break;
    }
    // which way the leader is running, for the sprite
    const x = this.g.x, d = x - this.run.lastX;
    if (Math.abs(d) > 0.01) { this.run.dir = d < 0 ? 'left' : 'right'; this.run.movedAt = now; }
    this.run.lastX = x;
    const dl = g.dialogue;
    if (dl.active) {
      const key = dl.i + '|' + dl.current.text;
      if (this.readKey !== key) { this.readKey = key; this.readAt = null; }
      if (this.readAt === null && dl.shown >= dl.current.text.length) this.readAt = now;
    }
  }
  countIndex(t = audio.now()) {
    if (this.countAt === undefined || t < this.countAt - 0.02) return -1;
    return Math.min(COPY.hanukkah.count.length - 1, Math.floor((t - this.countAt) / this.bd() + 0.05));
  }
  handle(events) {
    const now = audio.now();
    for (const e of events) {
      this.log.push({ ...e, t: now });
      switch (e.kind) {
        case 'launch': audio.beep(H.beeps.tick); this.fx.flipAt = now; break;
        case 'bounce': audio.beep(H.beeps.bounce); this.fx.dipAt = now; break;
        case 'drop': audio.beep(H.beeps.splat); this.fx.falls.push({ i: e.i, at: now }); break;
        case 'eat':
          audio.beep(H.beeps.candle, H.beeps.candleSteps[Math.min(7, e.candle - 1)] || 0);
          this.fx.bites.push({ mouth: e.mouth, food: e.food, at: now });
          this.fx.hopAt[e.mouth] = now;
          this.fx.lastEatAt = now;
          break;
        case 'win': this.finish('win'); break;
        case 'over': this.finish('over'); break;
        default: break;
      }
    }
  }

  // ---- input ------------------------------------------------------------------------------
  playing() { return this.phase === 'play' || this.phase === 'count'; }
  // A finger anywhere, room or panel: the whole width of the page is the floor.
  steer(p) {
    if (!this.playing() || !screen.L) return;
    this.keyRun = false;
    R.setTarget(this.g, R.xForTouch(H, p.x / screen.L.cssW));
  }
  onDown(p) { this.steer(p); }
  onMove(p) { this.steer(p); }
  advance() {
    const dl = this.game.dialogue;
    if (!dl.active) return false;
    if (this.readAt === null || audio.now() - this.readAt < HOLD_READ) { this.log.push({ held: dl.current.text, t: audio.now() }); return false; }
    return dl.advance();
  }
  onTap(p) { if (this.playing()) this.steer(p); else this.advance(); }
  onKey(k) {
    if (this.playing()) {
      if (k.length === 2 && k[0] === 'n') { const j = Number(k[1]) - 1; if (H.hops[j] !== undefined) { this.keyRun = false; R.setTarget(this.g, H.hops[j]); } }
      return;
    }
    if (k === 'use') this.advance();
  }
  // Left / right held: run to that end. Let go: stop where you are.
  keys() {
    if (!this.playing()) return;
    const d = input.held.filter((k) => k === 'left' || k === 'right').pop();
    if (d) { this.keyRun = true; R.setTarget(this.g, d === 'left' ? H.leader.min : H.leader.max); }
    else if (this.keyRun) { this.keyRun = false; R.setTarget(this.g, this.g.x); }
  }

  // ---- drawing: the Game Boy screen ------------------------------------------------------
  put(rows, key, x, y) { this.gx.drawImage(gbc(key, rows), Math.round(x), Math.round(y)); }
  food(kind, cx, bottom) { const rows = G[kind]; this.put(rows, kind, cx - rows[0].length / 2, bottom - rows.length); }
  drawScreen() {
    if (!this.gb) { this.gb = document.createElement('canvas'); this.gb.width = SW; this.gb.height = SH; this.gx = this.gb.getContext('2d'); this.gx.imageSmoothingEnabled = false; }
    const v = this.gx, at = audio.now(), bd = this.bd(), g = this.g, still = reducedMotion();
    const beats = at / bd;
    // The game's clock for what's in the air: frozen at the end of a lost game, running on through a won one.
    let b = this.eatAt !== undefined ? this.beatNow(at) : -9;
    if (this.result === 'over') b = this.endBeat;
    v.clearRect(0, 0, SW, SH);
    this.put(G.room, 'room', 0, 0);
    // the menorah: the flames are the score. In the win every flame blinks together; a candle that has just lit
    // flickers for a beat so you see which one it was.
    const won = this.result === 'win';
    const lit = won && this.phase !== 'end' ? 8 : g.lit;
    const blinkOff = won && this.phase === 'end' && !still && Math.floor((at - this.endAt) / (bd / 2)) % 2 === 1;
    const fresh = !still && at - this.fx.lastEatAt < bd && Math.floor((at - this.fx.lastEatAt) / (bd / 6)) % 2 === 1;
    if (!blinkOff) G.flames.forEach(([fx, fy], i) => {
      if (!flameLit(i, lit)) return;
      if (fresh && i !== 4 && !flameLit(i, lit - 1)) return;
      const f = still ? 0 : Math.floor(beats * 3 + i * 1.7) % 2;
      this.put(G.flame[f], 'flame' + f, fx, fy);
    });
    // the stove: steam, gas, Catering and the pan (flipped for a moment when a piece goes up)
    const sf = still ? 0 : Math.floor(beats * 2) % G.steam.length;
    this.put(G.steam[sf], 'steam' + sf, H.steam.x, H.steam.y);
    const bf = still ? 0 : Math.floor(at * 6) % 2;
    this.put(G.burner[bf], 'burner' + bf, H.burner.x, H.burner.y);
    const flipping = at - this.fx.flipAt < bd * H.flipBeats;
    v.drawImage(spriteCv('catering', H.catering.dir, flipping ? 1 : 0), H.catering.x, H.catering.y);
    if (flipping) this.put(G.pan.flip, 'panflip', H.pan.x, H.pan.y + G.pan.rest.length - G.pan.flip.length);
    else this.put(G.pan.rest, 'pan', H.pan.x, H.pan.y);
    // the hungry three behind the table; whoever just ate hops, with what's left of it at their mouth
    H.team.forEach((t, i) => {
      const hop = !still && at - this.fx.hopAt[i] < bd * H.biteBeats ? H.eatHop : 0;
      v.drawImage(spriteCv(this.hungry[i], 'left', 0), 0, 0, ART.SPRITE_W, H.teamRows, t.x, t.y - hop, ART.SPRITE_W, H.teamRows);
    });
    this.put(G.table, 'table', H.table.x, H.table.y);
    this.fx.bites = this.fx.bites.filter((e) => at - e.at < bd * H.biteBeats);
    for (const e of this.fx.bites) { const m = H.mouths[e.mouth]; this.food(e.food + 'Bite', m.x, m.y); }
    // the carpet keeps the count: every splat stays where it fell
    const falling = [];
    for (const d of g.drops) {
      const fall = this.fx.falls.find((f) => f.i === d.i);
      const k = fall ? (at - fall.at) / (bd * H.splat.fallBeats) : 1;
      const [ox, oy] = H.splat.offsets[Math.min(d.n, H.splat.offsets.length - 1)];
      const rows = G.splat[d.food];
      if (k >= 1 || still) this.put(rows, 'splat' + d.food, d.x + ox - Math.floor(rows[0].length / 2), H.splat.y + oy);
      else falling.push({ food: d.food, x: d.x + ox, y: H.hopY + 3 + (H.splat.y + oy + 4 - H.hopY - 3) * k * k });
    }
    // what's in the air, and its shadow on the carpet (bigger nearer the floor)
    const air = [];
    if (this.phase === 'play' || this.result === 'over') {
      for (const p of R.inAir(g, b)) air.push({ food: p.food, x: p.x, y: p.due ? H.hopY + Math.min(3, (p.wait / H.grace) * 3) : p.y });
    } else if (won) {
      // the ones still in the air when the eighth candle lit fly on into their mouths
      for (const p of g.pieces) if (!p.gone) { const f = R.flightAt(H, H.menu[p.i], p.i, b); if (f) air.push({ food: p.food, x: f.x, y: f.y }); }
    }
    air.push(...falling);
    const S = H.shadow;
    for (const p of air) {
      const h = S.y - p.y, n = G.shadows.length;
      const k = Math.max(0, Math.min(n - 1, Math.round(((h - S.low) / (S.high - S.low)) * (n - 1))));
      const rows = G.shadows[k];
      this.put(rows, 'shadow' + k, Math.round(p.x) - Math.floor(rows[0].length / 2), S.y);
    }
    // the leader, running, with the plate on their head (it dips a pixel when something bounces)
    const x = Math.round(g.x);
    const moving = !still && at - this.run.movedAt < 0.06;
    const dir = moving ? this.run.dir : 'down';
    const frame = moving ? Math.floor(beats / H.leader.runFrame) % 2 : 0;
    v.drawImage(spriteCv(this.leader, dir, frame), x - ART.SPRITE_W / 2, H.leader.y);
    const dip = at - this.fx.dipAt < bd * H.plate.dipBeats ? H.plate.dip : 0;
    this.put(G.plate, 'plate', x - G.plate[0].length / 2, H.plate.y + dip);
    for (const p of air) this.food(p.food, Math.round(p.x), Math.round(p.y) + (Math.abs(p.y - H.hopY) < 0.5 ? dip : 0));
    return this.gb;
  }
  drawView(v) {
    const S = H.screen;
    v.fillStyle = S.bezel; v.fillRect(0, 0, VIEW_W, VIEW_H);
    v.fillStyle = S.lip; v.fillRect(S.x - 1, S.y - 1, S.w + 2, S.h + 2);
    v.imageSmoothingEnabled = false;
    v.drawImage(this.drawScreen(), S.x, S.y);
  }

  // ---- drawing: the panel ------------------------------------------------------------------
  draw(now) {
    const { ctx, L: S } = screen;
    this.drawView(screen.vctx);
    presentView();
    const g = this.game, pad = 8, X = S.panelX + pad, W = S.panelW - pad * 2, P0 = S.panelY, PH = S.panelH;
    const at = audio.now();
    this.panel = { name: null, how: null, count: null, track: null, dialogue: null };
    if (g.dialogue.active) {
      const topY = P0 + pad;
      const h = g.dialogue.draw(ctx, X, topY, W, Math.min(190, PH - 16), now);
      this.panel.dialogue = { x: X, y: topY, w: W, h };
      return;
    }
    const c = COPY.hanukkah;
    // EAT is beat 0: it stays up through the first beat of play
    const eatUp = this.phase === 'play' && this.eatAt !== undefined && at < this.eatAt + this.bd();
    if (this.phase === 'name' || this.phase === 'count' || eatUp) {
      if (this.shownAt === undefined) this.shownAt = at;
      const k = reducedMotion() ? 1 : Math.min(1, (at - this.shownAt) / 0.25);
      const f = fitText(ctx, c.name, W - 32, 40, 24, 14, 1.2, 1);
      const h = Math.round(f.px * 1.2 + 28), y = P0 + 16, x = Math.round(X + (1 - k) * -40);
      ctx.save(); ctx.globalAlpha = k;
      windowBox(ctx, x, y, W, h);
      text(ctx, c.name, x + W / 2, y + h / 2, { px: f.px, color: C.yellow, align: 'center', base: 'middle' });
      ctx.restore();
      this.panel.name = { x, y, w: W, h };
      const hf = fitText(ctx, c.how, W - 16, 48, 20, 14, 1.3, 2);
      // Opened from a link with the sound asleep, nothing moves until a tap: the line pulses to ask for it.
      const waiting = this.phase === 'name' && !audio.running;
      ctx.save(); if (waiting && !reducedMotion()) ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(at * 3));
      hf.lines.forEach((ln, i) => text(ctx, ln, X + W / 2, y + h + 18 + i * hf.px * 1.3, { px: hf.px, color: waiting ? C.yellow : C.white, align: 'center' }));
      ctx.restore();
      this.panel.how = { text: c.how, y: y + h + 18 };
      const i = this.countIndex(at);
      if (i >= 0) {
        // The count, big, in the panel under the words: the screen itself has no words on it.
        const word = c.count[i];
        const kk = (at - (this.countAt + i * this.bd())) / this.bd();
        const px = Math.round(44 * (reducedMotion() ? 1 : 1 + 0.25 * Math.max(0, 1 - kk * 3)));
        const cx = X + W / 2, cy = y + h + 18 + hf.lines.length * hf.px * 1.3 + 44;
        text(ctx, word, cx, cy, { px, color: C.yellow, align: 'center', base: 'middle' });
        this.panel.count = { text: word, i, x: cx, y: cy };
      }
    }
    if (this.playing() || this.phase === 'name') this.drawTrack(ctx);
  }
  // Under the thumb: the floor as the finger sees it. Five faint plates where the hops are, and the plate that's
  // in use, lit, where the leader is. No words.
  drawTrack(ctx) {
    const S = screen.L, y = S.panelY + S.panelH - 56, cw = S.cssW;
    ctx.fillStyle = 'rgba(201,203,214,0.16)';
    ctx.fillRect(Math.round(R.touchForX(H, H.leader.min) * cw), y + 4, Math.round((R.touchForX(H, H.leader.max) - R.touchForX(H, H.leader.min)) * cw), 2);
    const marks = H.hops.map((hx) => {
      const cx = Math.round(R.touchForX(H, hx) * cw);
      ctx.fillStyle = 'rgba(201,203,214,0.28)';
      ctx.fillRect(cx - 9, y, 18, 4); ctx.fillRect(cx - 6, y + 4, 12, 3);
      return cx;
    });
    const px = Math.round(R.touchForX(H, this.g.x) * cw);
    ctx.fillStyle = C.yellow;
    ctx.fillRect(px - 12, y - 1, 24, 5); ctx.fillRect(px - 8, y + 4, 16, 3);
    this.panel.track = { y, marks, plate: px };
  }

  // ---- tests ---------------------------------------------------------------------------------
  debugInfo() {
    const g = this.g, b = this.eatAt !== undefined ? this.beatNow() : null;
    return {
      phase: this.phase, result: this.result, x: g.x, target: g.target, lit: g.lit, misses: g.misses, beat: g.beat,
      beatNow: b, eatAt: this.eatAt ?? null, countAt: this.countAt ?? null,
      leader: this.leader, hungry: this.hungry.slice(), air: b === null ? [] : R.inAir(g, b),
      eaten: g.eaten.slice(), drops: g.drops.slice(), bounces: g.bounces.slice(),
      panel: this.panel ? JSON.parse(JSON.stringify(this.panel)) : null, log: this.log.slice(-60),
      hops: H.hops.slice(), touch: H.hops.map((x) => R.touchForX(H, x)),
      next: b === null ? null : R.nextNeed(g, b),
    };
  }
}
