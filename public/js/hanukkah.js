// HUNGRY HUNGRY HANUKKAH: the hidden game behind the bullpen menorah (public/data/hanukkah.js, words in COPY.hanukkah).
// The room becomes an old handheld LCD screen. The name, the count on the beat, then tap a column to move the plate.
// The rules are in logic-hanukkah.js; this scene runs the steps, turns the song's beat into game beats, and draws.
// Contract: new HanukkahScene(game, after). after(how) runs when it's over: 'win' | 'over'.
import { COPY } from '../data/copy.js';
import { HHH } from '../data/hanukkah.js';
import * as ART from '../data/art.js';
import { audio } from './audio.js';
import * as R from './logic-hanukkah.js';
import { screen, VIEW_W, VIEW_H, C, text, fitText, presentView, cssToView, windowBox, reducedMotion } from './render.js';

const HOLD_READ = 0.8;   // the result line waits for a tap this long after it has typed out (a thumb still playing can't skip it)
const OVER_BEATS = 3;    // after the third splat, this long before the line
const BITE_BEATS = 1;    // the half-eaten one shows at the mouth this long
const DIP_BEATS = 0.5;   // the plate dips this long after a bounce

const H = HHH, L = H.lcd, P = L.px, A = ART.LCD;
const lum = (col) => { const m = /^#(..)(..)(..)$/.exec(col || ''); if (!m) return 0; const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// A sprite as LCD segments: every painted pixel darker than HHH.lcd.cut is on, the rest is glass.
const darkCache = new Map();
export function darken(rows) {
  const k = rows.join('|');
  if (!darkCache.has(k)) darkCache.set(k, rows.map((r) => [...r].map((ch) => { const c = ART.PALETTE[ch]; return !c || lum(c) > L.cut ? '.' : 'k'; }).join('')));
  return darkCache.get(k);
}
const layer = () => { const c = document.createElement('canvas'); c.width = VIEW_W; c.height = VIEW_H; const g = c.getContext('2d'); g.fillStyle = '#000'; return g; };
function put(g, rows, x, y) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') g.fillRect(x + i * P, y + j * P, P, P); }); }
const wOf = (rows) => rows[0].length * P, hOf = (rows) => rows.length * P;
// x centre, y bottom (food sits on things)
const putFood = (g, rows, cx, bottom) => put(g, rows, Math.round(cx - wOf(rows) / 2), bottom - hOf(rows));
const floorRows = (x) => A.floor.map((r) => r.slice(0, Math.max(0, Math.floor((H.floor.x1 - x) / P))));
// Is candle n lit (0..8 left to right; 4 is the shamash) with `lit` candles? They light from the right.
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
    this.fx = { bites: [], splats: [], dipAt: -9, hopAt: [-9, -9, -9] };
    this.readKey = null; this.readAt = null;
    this.result = null;
  }

  // ---- steps -------------------------------------------------------------------------
  enter() {
    this.go('name');
    this.nameAt = audio.now();
    audio.setMode(H.song);
    audio.setLcd(H.tune);
    if (!this.ghost) this.ghost = this.buildGhost();
  }
  exit() { audio.setLcd(null); }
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
  // Game beats since EAT (a fraction).
  beatNow(t = audio.now()) { return (t - this.eatAt) / this.bd(); }

  finish(kind) {
    this.result = kind;
    this.endAt = audio.now();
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
    audio.setLcd(null);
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
        if (now >= this.eatAt - 0.02) this.go('play');
        if (this.phase !== 'play') break;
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
        case 'tick': audio.beep(H.beeps.tick); break;
        case 'move': audio.beep(H.beeps.move); break;
        case 'bounce': audio.beep(H.beeps.bounce); this.fx.dipAt = now; break;
        case 'drop': audio.beep(H.beeps.splat); this.fx.splats.push({ spot: e.spot, at: now }); break;
        case 'eat':
          audio.beep(H.beeps.candle, H.beeps.candleSteps[Math.min(7, e.candle - 1)] || 0);
          this.fx.bites.push({ mouth: e.mouth, food: e.food, at: now });
          this.fx.hopAt[e.mouth] = now;
          break;
        case 'win': this.finish('win'); break;
        case 'over': this.finish('over'); break;
        default: break;
      }
    }
  }

  // ---- input ------------------------------------------------------------------------------
  playing() { return this.phase === 'play' || this.phase === 'count'; }
  moveTo(s) {
    if (!this.playing()) return false;
    // During the count the plate can already be moved (nothing to judge yet).
    if (this.phase === 'count') { if (s !== this.g.spot) { this.g.spot = s; audio.beep(H.beeps.move); } return true; }
    this.handle(R.setSpot(this.g, s));
    return true;
  }
  onDown(p) {
    if (!this.playing()) return;
    this.moveTo(R.spotForX(H, cssToView(p.x, p.y).x));
  }
  advance() {
    const dl = this.game.dialogue;
    if (!dl.active) return false;
    if (this.readAt === null || audio.now() - this.readAt < HOLD_READ) { this.log.push({ held: dl.current.text, t: audio.now() }); return false; }
    return dl.advance();
  }
  onTap() { if (!this.playing()) this.advance(); }
  onKey(k) {
    if (this.playing()) {
      if (k === 'left') this.moveTo(Math.max(0, this.g.spot - 1));
      else if (k === 'right') this.moveTo(Math.min(H.spots.length - 1, this.g.spot + 1));
      else if (k === 'n1' || k === 'n2' || k === 'n3') this.moveTo(Number(k[1]) - 1);
      return;
    }
    if (k === 'use') this.advance();
  }

  // ---- drawing: the LCD ------------------------------------------------------------------
  // Every place a segment can ever be, drawn once.
  buildGhost() {
    const off = layer();
    const lead = darken(ART.sprite(this.leader, H.leader.dir, 0));
    H.spots.forEach((sp) => { put(off, lead, sp.cx - wOf(lead) / 2, H.leader.feetY - hOf(lead)); put(off, A.plate, sp.cx - wOf(A.plate) / 2, H.plate.y); put(off, A.plate, sp.cx - wOf(A.plate) / 2, H.plate.y + P); });
    A.flames.forEach(([fx, fy]) => put(off, A.flame, H.menorah.x + fx * P, H.menorah.y + fy * P));
    H.path.forEach((p) => { if (p.kind !== 'mouth') for (const k of ['latke', 'sufganiyah']) putFood(off, A[k], p.x, p.y); });
    H.mouths.forEach((m) => { for (const k of ['latkeBite', 'sufganiyahBite']) putFood(off, A[k], m.x, m.y); });
    H.team.forEach((t, i) => put(off, darken(ART.sprite(this.hungry[i], 'left', 0)).slice(0, H.teamRows), t.x, t.y - H.eatHop));
    H.splats.forEach((p) => put(off, A.splat, p.x, p.y));
    H.misses.forEach((p) => put(off, A.splat, p.x, p.y));
    return off.canvas;
  }
  drawView(v, now) {
    const at = audio.now(), bd = this.bd(), g = this.g, still = reducedMotion();
    const on = this.onLayer || (this.onLayer = layer());
    on.clearRect(0, 0, VIEW_W, VIEW_H);
    // what never moves
    put(on, A.shelf, H.shelf.x, H.shelf.y);
    put(on, A.menorah, H.menorah.x, H.menorah.y);
    for (let x = H.floor.x0; x < H.floor.x1; x += A.floor[0].length * P) put(on, floorRows(x), x, H.floor.y);
    // the candles: in the win, every flame blinks together
    const blinkOff = this.phase === 'end' && this.result === 'win' && !still && Math.floor((at - this.endAt) / (bd / 2)) % 2 === 1;
    const lit = this.phase === 'done' || (this.phase === 'result' && this.result === 'win') ? 8 : g.lit;
    // a candle that has just lit flickers for a beat, so you see which one it was
    const lastEat = g.eaten.length ? this.fx.hopAt[g.eaten[g.eaten.length - 1].mouth] : -9;
    const fresh = !still && at - lastEat < bd && Math.floor((at - lastEat) / (bd / 6)) % 2 === 1;
    if (!blinkOff) A.flames.forEach(([fx, fy], i) => {
      if (!flameLit(i, lit)) return;
      if (fresh && i !== 4 && !flameLit(i, lit - 1)) return;
      put(on, A.flame, H.menorah.x + fx * P, H.menorah.y + fy * P);
    });
    // the hungry three, each behind a desk; whoever just ate hops
    H.team.forEach((t, i) => {
      const rows = darken(ART.sprite(this.hungry[i], 'left', 0)).slice(0, H.teamRows);
      const hop = !still && at - this.fx.hopAt[i] < bd * BITE_BEATS ? H.eatHop : 0;
      put(on, rows, t.x, t.y - hop);
      put(on, A.desk, H.desk.x, t.y + rows.length * P);
    });
    for (const b of this.fx.bites) if (at - b.at < bd * BITE_BEATS) { const m = H.mouths[b.mouth]; putFood(on, A[b.food + 'Bite'], m.x, m.y); }
    this.fx.bites = this.fx.bites.filter((b) => at - b.at < bd * BITE_BEATS);
    // the leader and the plate
    const lead = darken(ART.sprite(this.leader, H.leader.dir, 0));
    const sp = H.spots[g.spot];
    const dip = at - this.fx.dipAt < bd * DIP_BEATS ? P : 0;
    put(on, lead, sp.cx - wOf(lead) / 2, H.leader.feetY - hOf(lead));
    put(on, A.plate, sp.cx - wOf(A.plate) / 2, H.plate.y + dip);
    // the food in the air (one waiting on the plate rides the dip)
    for (const f of R.inAir(g)) {
      const p = H.path[f.k];
      putFood(on, A[f.food], p.x, p.y + (p.kind === 'bounce' && !f.due ? dip : 0));
    }
    // on the carpet, and the count of misses along the top
    for (const s of this.fx.splats) if (at - s.at < bd * H.splatBeats) put(on, A.splat, H.splats[s.spot].x, H.splats[s.spot].y);
    // the marks along the top: the newest one blinks for its first two beats, so you see it go on
    const lastDrop = this.fx.splats.length ? this.fx.splats[this.fx.splats.length - 1].at : -9;
    H.misses.forEach((p, i) => {
      if (i >= g.misses) return;
      if (i === g.misses - 1 && !still && at - lastDrop < bd * 2 && Math.floor((at - lastDrop) / (bd / 3)) % 2 === 1) return;
      put(on, A.splat, p.x, p.y);
    });

    // the glass, the ghosts, the shadow the segments throw, the segments, the bezel
    const gr = v.createLinearGradient(0, 0, 0, VIEW_H); gr.addColorStop(0, L.glass[0]); gr.addColorStop(1, L.glass[1]);
    v.fillStyle = gr; v.fillRect(0, 0, VIEW_W, VIEW_H);
    const tint = this.tintCv || (this.tintCv = layer());
    const ink = (src, color, dx = 0, dy = 0) => {
      tint.globalCompositeOperation = 'source-over'; tint.clearRect(0, 0, VIEW_W, VIEW_H); tint.drawImage(src, 0, 0);
      tint.globalCompositeOperation = 'source-in'; tint.fillStyle = color; tint.fillRect(0, 0, VIEW_W, VIEW_H);
      tint.globalCompositeOperation = 'source-over';
      v.drawImage(tint.canvas, dx, dy);
    };
    ink(this.ghost, L.ghost);
    ink(on.canvas, L.drop.color, L.drop.dx, L.drop.dy);
    ink(on.canvas, L.on);
    const B = L.bezel;
    v.fillStyle = B.inner; v.fillRect(B.width, B.width, VIEW_W - 2 * B.width, B.innerWidth); v.fillRect(B.width, B.width, B.innerWidth, VIEW_H - 2 * B.width);
    v.fillStyle = B.shine; v.fillRect(B.width, VIEW_H - B.width - 1, VIEW_W - 2 * B.width, 1); v.fillRect(VIEW_W - B.width - 1, B.width, 1, VIEW_H - 2 * B.width);
    v.fillStyle = B.color;
    v.beginPath(); v.rect(0, 0, VIEW_W, VIEW_H);
    if (v.roundRect) v.roundRect(B.width, B.width, VIEW_W - 2 * B.width, VIEW_H - 2 * B.width, B.radius); else v.rect(B.width, B.width, VIEW_W - 2 * B.width, VIEW_H - 2 * B.width);
    v.fill('evenodd');
  }

  // ---- drawing: the panel ------------------------------------------------------------------
  draw(now) {
    const { ctx, L: S } = screen;
    this.drawView(screen.vctx, now);
    presentView();
    const g = this.game, pad = 8, X = S.panelX + pad, W = S.panelW - pad * 2, P0 = S.panelY, PH = S.panelH;
    const at = audio.now();
    this.panel = { name: null, how: null, count: null, plates: null, dialogue: null };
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
        // On the glass, in the middle of the room, in the LCD's own ink: where the eyes already are.
        const word = c.count[i];
        const kk = (at - (this.countAt + i * this.bd())) / this.bd();
        const px = Math.round(36 * S.S / 2 * (reducedMotion() ? 1 : 1 + 0.25 * Math.max(0, 1 - kk * 3)));
        const cx = S.viewX + 96 * S.S, cy = S.viewY + 84 * S.S;
        text(ctx, word, cx, cy, { px, color: L.on, align: 'center', base: 'middle', shadow: false });
        this.panel.count = { text: word, i, x: cx, y: cy };
      }
    }
    if (this.playing() || this.phase === 'name') this.drawPlates(ctx, at);
  }
  // Three plates under the three columns: where a tap goes. The one in use is lit. No words.
  drawPlates(ctx, at) {
    const S = screen.L, y = S.panelY + S.panelH - 64, out = [];
    H.spots.forEach((sp, i) => {
      const x0 = S.viewX + sp.tap[0] * S.S, x1 = S.viewX + sp.tap[1] * S.S;
      const cx = S.viewX + sp.cx * S.S, w = Math.min(x1 - x0 - 28, 64), lit = i === this.g.spot;
      ctx.fillStyle = lit ? C.yellow : 'rgba(201,203,214,0.28)';
      ctx.fillRect(Math.round(cx - w / 2), y, Math.round(w), 6);
      ctx.fillRect(Math.round(cx - w / 2 + 6), y + 6, Math.round(w - 12), 4);
      out.push({ x0, x1, cx, y, lit });
    });
    this.panel.plates = out;
  }

  // ---- tests ---------------------------------------------------------------------------------
  debugInfo() {
    const g = this.g;
    return {
      phase: this.phase, result: this.result, spot: g.spot, lit: g.lit, misses: g.misses, beat: g.beat,
      beatNow: this.eatAt !== undefined ? this.beatNow() : null, eatAt: this.eatAt ?? null, countAt: this.countAt ?? null,
      leader: this.leader, hungry: this.hungry.slice(), air: R.inAir(g),
      eaten: g.eaten.slice(), drops: g.drops.slice(), bounces: g.bounces.slice(),
      panel: this.panel ? JSON.parse(JSON.stringify(this.panel)) : null, log: this.log.slice(-60),
      needs: H.menu.map((m, i) => ({ i, at: m.at, needs: R.needs(H, m) })),
    };
  }
}
