// HUNGRY HUNGRY HANUKKAH: the hidden game behind the bullpen menorah (public/data/hanukkah.js, words in COPY.hanukkah).
// The room becomes a Game Boy Color screen. The name, the count on the beat, then the plate goes between five set
// places by FLICKS: anywhere on the page, each swipe left or right moves it one spot, never more. Keys 1 to
// 5, left / right. Each game has its own menu of routes (makeMenu, from a seed; ?seed=N replays one). The rules are
// in logic-hanukkah.js; this scene turns the song's beat into game beats, feeds it the flicks, and draws.
// Contract: new HanukkahScene(game, after). after(how) runs when it's over: 'win' | 'over'.
import { COPY } from '../data/copy.js';
import { HHH } from '../data/hanukkah.js';
import * as ART from '../data/art.js';
import { audio } from './audio.js';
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
    // A new menu every game. ?seed=N on the address replays one.
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('seed') : null;
    this.seed = q !== null && /^\d+$/.test(q) ? Number(q) : Math.floor(Math.random() * 1e9) + 1;
    this.menu = R.makeMenu(H, this.seed) || R.makeMenu(H, 1);
    this.g = R.createGame(H, this.menu);
    this.swipe = null;
    this.phase = 'name';
    this.log = [];
    this.fx = { flipAt: -9, dipAt: -9, bites: [], hopAt: [-9, -9, -9], falls: [], lastEatAt: -9, sparks: [], caught: [-9, -9, -9, -9, -9] };
    this.dash = { from: H.hops[H.startSpot], to: H.hops[H.startSpot], at: -9, dir: 'down' };
    this.readKey = null; this.readAt = null;
    this.result = null;
    this.gb = null;
  }

  // ---- steps -------------------------------------------------------------------------
  enter() {
    this.go('name');
    this.nameAt = audio.now();
    audio.setMode(H.song);
    this.setTune(0);
  }
  // The band grows as the candles light: a voice with `lit` joins at that many candles, one with `until` leaves.
  setTune(lit) {
    const lift = H.lift[Math.min(lit, H.lift.length - 1)] || 0;   // the key steps up twice near the end
    audio.setChip(H.tune.filter((v) => (v.lit || 0) <= lit && (v.until === undefined || lit < v.until)).map((v) => (v.drums ? v : { ...v, up: (v.up || 0) + lift })));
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
      const st = this.game.state;
      // All eight with nothing on the carpet: the golden one, in the plain one's place (and its spot on the card).
      // A win with a drop gives the plain one, and the game can be opened again to go for gold.
      this.prize = this.g.misses === 0 ? 'goldsufganiyah' : 'sufganiyah';
      const had = st.loot.indexOf('sufganiyah'), gold = st.loot.includes('goldsufganiyah');
      if (this.prize === 'goldsufganiyah') { if (had >= 0) st.loot[had] = 'goldsufganiyah'; else if (!gold) st.loot.push('goldsufganiyah'); }
      else if (had < 0 && !gold) st.loot.push('sufganiyah');
      this.game.hhhWon = true;
      if (this.prize === 'goldsufganiyah') this.game.hhhGold = true;
      // The band stops dead and the fanfare takes over, in the key the band had climbed to. The golden win gets
      // its glitter on top. The band comes back, everyone in, under the win line.
      audio.setChip([]);
      const F = H.fanfare, lift = H.lift[H.lift.length - 1] || 0;
      audio.fanfare(this.prize === 'goldsufganiyah' ? { ...F, tracks: [...F.tracks, ...F.gold] } : F, lift);
    } else audio.beep(H.beeps.over);
  }
  speak() {
    this.go('result');
    const c = COPY.hanukkah;
    if (this.result === 'win') {
      this.setTune(8);
      const lines = [c.win, String(COPY.chest).replace('{loot}', COPY.loot[this.prize])];
      this.game.dialogue.open(lines, { onDone: () => this.leave(), icon: this.prize });
    } else this.game.dialogue.open([c.lose], { onDone: () => this.leave() });
  }
  leave() {
    if (this.phase === 'done') return;
    this.go('done');
    audio.setChip(null);
    this.game.hhhTried = this.result !== 'win';   // lost: one poke opens it again. Won without gold: flare first, then it opens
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
        // the plate can already be moved during the count (nothing is in the air yet)
        if (now < this.eatAt - 0.02) break;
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
        case 'bounce': audio.beep(H.beeps.bounce); this.fx.dipAt = now; this.fx.caught[e.spot] = now; break;
        case 'move': {
          // the leader dashes over; the rules already have the plate there
          const from = this.leaderX(now);
          this.dash = { from, to: H.hops[e.spot], at: now, dir: H.hops[e.spot] < from ? 'left' : 'right' };
          break;
        }
        case 'drop': audio.beep(H.beeps.splat); this.fx.falls.push({ i: e.i, at: now }); break;
        case 'eat':
          audio.beep(H.beeps.candle, H.beeps.candleSteps[Math.min(7, e.candle - 1)] || 0);
          this.fx.bites.push({ mouth: e.mouth, food: e.food, at: now });
          this.fx.hopAt[e.mouth] = now;
          this.fx.lastEatAt = now;
          this.fx.sparks.push({ n: e.candle, mouth: e.mouth, at: now });
          this.setTune(e.candle);
          if (H.candleHit) audio.hit(H.candleHit.kind, H.candleHit.vol);   // every candle lands with a crash   // a flame flies from the bite to the next candle
          break;
        case 'win': this.finish('win'); break;
        case 'over': this.finish('over'); break;
        default: break;
      }
    }
  }

  // ---- input ------------------------------------------------------------------------------
  playing() { return this.phase === 'play' || this.phase === 'count'; }
  // A flick, anywhere on the page: each swipe sideways moves the plate one spot as it goes (never on release) and is
  // then spent until the finger lifts. Where the finger starts doesn't matter; a tap does nothing.
  pick(s) {
    if (!this.playing() && this.phase !== 'name') return;   // the plate can be tried out while the name is up
    this.handle(R.setSpot(this.g, s, this.eatAt !== undefined ? Math.max(this.g.beat, this.beatNow()) : this.g.beat));
  }
  onDown(p) { this.swipe = R.flickStart(p.x); }
  onMove(p) {
    if (!this.swipe) return;
    for (const d of R.flick(this.swipe, p.x, H.flick)) { this.log.push({ flick: d, t: audio.now() }); this.pick(this.g.spot + d); }
  }
  onUp() { this.swipe = null; }
  advance() {
    const dl = this.game.dialogue;
    if (!dl.active) return false;
    if (this.readAt === null || audio.now() - this.readAt < HOLD_READ) { this.log.push({ held: dl.current.text, t: audio.now() }); return false; }
    return dl.advance();
  }
  onTap() { if (!this.playing()) this.advance(); }
  onKey(k) {
    if (this.playing()) {
      if (k.length === 2 && k[0] === 'n') { const j = Number(k[1]) - 1; if (H.hops[j] !== undefined) this.pick(j); }
      else if (k === 'left') this.pick(this.g.spot - 1);
      else if (k === 'right') this.pick(this.g.spot + 1);
      return;
    }
    if (k === 'use') this.advance();
  }
  // left / right held: one spot each time the key repeats
  onKeyRepeat(k) { if (k === 'left' || k === 'right') this.onKey(k); }
  // Where the leader is drawn: dashing from the last spot to this one, then standing under it.
  leaderX(at = audio.now()) {
    const d = this.dash, k = reducedMotion() ? 1 : Math.min(1, (at - d.at) / H.dashSecs);
    return d.from + (d.to - d.from) * k;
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
    // The menorah: the flames are the score, and it has to read as one (Jason, 7 Dec: "It wasn't clear to me the
    // menorah was the score"). So: a candle not yet lit is dark, the next one to light pulses, every bite sends a
    // spark flying from the eater to that candle, the candle glows when it catches, and during the count all eight
    // light up and go out once to show what there is to do.
    const SC = H.score, won = this.result === 'win';
    const sparkSecs = still ? 0 : SC.sparkBeats * bd;
    const flying = this.fx.sparks.filter((k) => at - k.at < sparkSecs).length;
    let lit = won && this.phase !== 'end' ? Math.max(g.lit - flying, 0) : g.lit - flying;
    if (won && this.phase === 'end') lit = 8;
    let sweep = false;
    if (!still && (this.phase === 'count' || this.phase === 'name') && this.countAt !== undefined && this.eatAt !== undefined && at >= this.countAt && at < this.eatAt) {
      const k = (at - this.countAt) / (this.eatAt - this.countAt);
      lit = k < SC.sweep[0] ? Math.ceil(k / SC.sweep[0] * 8) : k < SC.sweep[1] ? 8 : 0;
      sweep = true;
    }
    const blinkOff = won && this.phase === 'end' && !still && Math.floor((at - this.endAt) / (bd / 2)) % 2 === 1;
    const candleOf = (n) => (n <= 4 ? 9 - n : 8 - n);   // which flame the nth candle is: they light from the right
    const next = !sweep && !won && lit < 8 ? candleOf(lit + 1) : -1;
    G.flames.forEach(([fx, fy], i) => {
      if (i === 4 || (flameLit(i, lit) && !blinkOff)) return;
      const pulse = i === next && !still && Math.floor(beats * 2) % 2 === 0;
      v.fillStyle = pulse ? SC.next : SC.dark;
      v.fillRect(fx, fy + SC.candle.dy, SC.candle.w, SC.candle.h);
    });
    if (!blinkOff) G.flames.forEach(([fx, fy], i) => {
      if (!flameLit(i, lit)) return;
      const k = this.fx.sparks.find((q) => candleOf(q.n) === i);
      const since = k ? (at - k.at - sparkSecs) / bd : 9;
      if (i !== 4 && !still && since >= 0 && since < SC.glowBeats && Math.floor(since * 8) % 2 === 0) { v.fillStyle = SC.glow; v.fillRect(fx - 2, fy - 2, 6, 8); }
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
    else {
      this.put(G.pan.rest, 'pan', H.pan.x, H.pan.y);
      // the next piece frying in the pan (the first one is in it from the name on), jumping a pixel in the oil
      const before = this.phase === 'name' || this.phase === 'count';
      const fry = before ? 0 : (this.phase === 'play' ? R.inPan(H, this.menu, b) : -1);
      if (fry >= 0) this.food(this.menu[fry].food, H.launch.x, H.launch.y + 1 - (still ? 0 : Math.floor(beats * 4) % 2));
    }
    // the hungry three behind the table; whoever just ate hops, with what's left of it at their mouth
    H.team.forEach((t, i) => {
      const hop = !still && at - this.fx.hopAt[i] < bd * H.biteBeats ? H.eatHop : 0;
      v.drawImage(spriteCv(this.hungry[i], 'left', 0), 0, 0, ART.SPRITE_W, H.teamRows, t.x, t.y - hop, ART.SPRITE_W, H.teamRows);
    });
    this.put(G.table, 'table', H.table.x, H.table.y);
    this.fx.bites = this.fx.bites.filter((e) => at - e.at < bd * H.biteBeats);
    for (const e of this.fx.bites) { const m = H.mouths[e.mouth]; this.food(e.food + 'Bite', m.x, m.y); }
    // the spark on its way from the bite to its candle: a little flame on a high arc, with two dots trailing
    this.fx.sparks = this.fx.sparks.filter((k) => at - k.at < (H.score.sparkBeats + H.score.glowBeats + 1) * bd);
    if (!still) for (const k of this.fx.sparks) {
      const t = (at - k.at) / (H.score.sparkBeats * bd);
      if (t < 0 || t >= 1) continue;
      const m = H.mouths[k.mouth], [tx, ty] = G.flames[k.n <= 4 ? 9 - k.n : 8 - k.n];
      const pos = (u) => [m.x + (tx - m.x) * u, (m.y - 10) + (ty - (m.y - 10)) * u - H.score.arc * 4 * u * (1 - u)];
      for (const [du, c] of [[0.16, H.score.trail[1]], [0.08, H.score.trail[0]]]) { if (t - du > 0) { const [x, y] = pos(t - du); v.fillStyle = c; v.fillRect(Math.round(x), Math.round(y) + 1, 1, 1); } }
      const [x, y] = pos(t);
      this.put(G.flame[Math.floor(t * 8) % 2], 'flame' + (Math.floor(t * 8) % 2), x, y);
    }
    // the carpet keeps the count: every splat stays where it fell
    const falling = [];
    for (const d of g.drops) {
      const fall = this.fx.falls.find((f) => f.i === d.i);
      const k = fall ? (at - fall.at) / (bd * H.splat.fallBeats) : 1;
      const [ox, oy] = H.splat.offsets[Math.min(d.n, H.splat.offsets.length - 1)];
      const rows = G.splat[d.food];
      if (k >= 1 || still) this.put(rows, 'splat' + d.food, H.hops[d.spot] + ox - Math.floor(rows[0].length / 2), H.splat.y + oy);
      else falling.push({ food: d.food, x: H.hops[d.spot] + ox, y: H.hopY + 3 + (H.splat.y + oy + 4 - H.hopY - 3) * k * k });
    }
    // what's in the air, and its shadow on the carpet (bigger nearer the floor)
    const air = [];
    if (this.phase === 'play' || this.result === 'over') {
      for (const p of R.inAir(g, b)) air.push({ food: p.food, x: p.x, y: p.due ? H.hopY + Math.min(3, (p.wait / H.grace) * 3) : p.y, mark: p.to === 'mouth' ? null : p.to, land: p.land });
    } else if (won) {
      // the ones still in the air when the eighth candle lit fly on into their mouths
      for (const p of g.pieces) if (!p.gone) { const f = R.flightAt(H, this.menu[p.i], p.i, b); if (f) air.push({ food: p.food, x: f.x, y: f.y, mark: f.to === 'mouth' ? null : f.to, land: f.t1 }); }
    }
    air.push(...falling);
    // the ring each piece is coming down to blinks as the landing nears, and is lit for the last moment
    for (const p of air) {
      if (p.mark === null || p.mark === undefined || p.land === undefined) continue;
      const left = p.land - b, Rg = H.ring;
      if (left > Rg.soonBeats || left < -H.grace) continue;
      if (left > Rg.litBeats && !still && Math.floor(left * 8) % 2 === 1) continue;
      this.put(G.ringLit, 'ringlit', H.hops[p.mark] - G.ringLit[0].length / 2, H.shadow.y);
    }
    const S = H.shadow;
    for (const p of air) {
      const h = S.y - p.y, n = G.shadows.length;
      const k = Math.max(0, Math.min(n - 1, Math.round(((h - S.low) / (S.high - S.low)) * (n - 1))));
      const rows = G.shadows[k];
      // on the ring it is coming down to (on its way to a mouth: under it)
      const sx = p.mark !== null && p.mark !== undefined ? H.hops[p.mark] : p.x;
      this.put(rows, 'shadow' + k, Math.round(sx) - Math.floor(rows[0].length / 2), S.y);
    }
    // the leader, running, with the plate on their head (it dips a pixel when something bounces)
    const x = Math.round(this.leaderX(at));
    const moving = !still && at - this.dash.at < H.dashSecs;
    const dir = moving ? this.dash.dir : 'down';
    const frame = moving ? 1 : 0;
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
    this.panel = { name: null, how: null, count: null, markers: null, dialogue: null };
    if (g.dialogue.active) {
      const topY = P0 + pad;
      const h = g.dialogue.draw(ctx, X, topY, W, Math.min(190, PH - 16), now);
      this.panel.dialogue = { x: X, y: topY, w: W, h };
      return;
    }
    const below = this.drawMarkers(ctx, at);
    const c = COPY.hanukkah;
    // EAT is beat 0: it stays up through the first beat of play
    const eatUp = this.phase === 'play' && this.eatAt !== undefined && at < this.eatAt + this.bd();
    if (this.phase === 'name' || this.phase === 'count' || eatUp) {
      if (this.shownAt === undefined) this.shownAt = at;
      const k = reducedMotion() ? 1 : Math.min(1, (at - this.shownAt) / 0.25);
      const f = fitText(ctx, c.name, W - 32, 40, 24, 14, 1.2, 1);
      const h = Math.round(f.px * 1.2 + 28), y = below + 14, x = Math.round(X + (1 - k) * -40);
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
  }
  // The five set places, a quiet row right under the screen: a small plate for each, the one in use lit, one flashing
  // when its spot catches. Display only (the flick works anywhere). No words. Returns the y under them.
  drawMarkers(ctx, at) {
    const S = screen.L, Mk = H.markers, sc = H.screen;
    const top = S.panelY + Mk.gap, h = Mk.h;
    const colW = (sc.w / R.SPOTS) * S.S, x0 = S.viewX + sc.x * S.S;
    const plate = gridCanvas('gbc:plate', G.plate, G.pal);
    const k = Math.max(1, Math.floor(Math.min((colW - 24) / G.plate[0].length, (h - 6) / G.plate.length)));
    const out = [];
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < R.SPOTS; i++) {
      const cx = x0 + (i + 0.5) * colW, lit = i === this.g.spot;
      const flash = !reducedMotion() && at - this.fx.caught[i] < this.bd() * Mk.flashBeats;
      const pw = G.plate[0].length * k, ph = G.plate.length * k, x = Math.round(cx - pw / 2), y = Math.round(top + (h - ph) / 2);
      if (flash) { ctx.fillStyle = '#f8f8f8'; ctx.fillRect(x - 4, y - 4, pw + 8, ph + 8); }
      else if (lit) { ctx.fillStyle = C.yellow; ctx.fillRect(x - 3, y + ph + 2, pw + 6, 2); }
      ctx.save(); if (!lit && !flash) ctx.globalAlpha = 0.5;
      ctx.drawImage(plate, x, y, pw, ph);
      ctx.restore();
      out.push({ x0: x, x1: x + pw, y0: y, y1: y + ph, lit, flash });
    }
    this.panel.markers = out;
    return top + h;
  }

  // ---- tests ---------------------------------------------------------------------------------
  debugInfo() {
    const g = this.g, b = this.eatAt !== undefined ? this.beatNow() : null;
    return {
      phase: this.phase, result: this.result, spot: g.spot, x: this.leaderX(), lit: g.lit, misses: g.misses, beat: g.beat,
      beatNow: b, eatAt: this.eatAt ?? null, countAt: this.countAt ?? null,
      leader: this.leader, hungry: this.hungry.slice(), air: b === null ? [] : R.inAir(g, b),
      eaten: g.eaten.slice(), drops: g.drops.slice(), bounces: g.bounces.slice(),
      panel: this.panel ? JSON.parse(JSON.stringify(this.panel)) : null, log: this.log.slice(-60),
      hops: H.hops.slice(), seed: this.seed, swiping: !!this.swipe,
      menu: this.menu.map((m) => ({ at: m.at, food: m.food, route: m.route.slice(), eat: m.eat, spare: !!m.spare })),
      next: R.nextNeed(g),
    };
  }
}
