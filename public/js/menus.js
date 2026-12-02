// The title screen. "Which one's you?": tap one of the six to LOOK at them (they step forward and their name and
// line show); tap another to look at them instead. The THAT'S ME button under the line is what chooses: the team
// screen then opens with them locked in slot one. A tap anywhere else, with nobody stepped forward, goes on with the
// default team. Either way the first tap starts the song.
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { screen, VIEW_W, VIEW_H, C, text, fitText, font, spriteCv, iconCv, presentView, reducedMotion, button } from './render.js';
import { audio } from './audio.js';
import { teamWithLeader, lineupAt, lineupX, LINEUP } from './logic-team.js';


// ---- the title and its blank: HAPPY HOLIDAYS FROM ____ ----------------------------------
// The title in yellow, then on the next line the blank: a short yellow bar where a name would
// sit on its baseline. Empty, the bar blinks on the game clock (steady with reduced motion).
// With a name, the name sits on the bar and the bar stretches under it, steady.
export const TITLE_BLANK = {
  maxPx: 30, minPx: 18,   // title font px (bold monospace), the biggest that fits on one line
  lh: 1.15,               // title line height, in px of its font
  lineGap: 1.0,           // from the title's last line to the bar: this x px (the name's line)
  barW: 5,                // empty bar width: this x px (about five characters' worth)
  barH: 0.14,             // bar thickness: this x px, at least 3 css px
  blinkHz: 1,             // one on/off cycle a second: on for the first half
};

// Measure: where everything goes for a title at the top of a box maxW wide, centred on cx.
export function titleBlankLayout(ctx, maxW, { name = '', maxPx = TITLE_BLANK.maxPx, minPx = TITLE_BLANK.minPx } = {}) {
  const T = TITLE_BLANK;
  const f = fitText(ctx, COPY.title, maxW, maxPx * T.lh * 2.2, maxPx, minPx, T.lh, 1);
  const px = f.px;
  let namePx = px, nameW = 0;
  if (name) {
    for (; namePx > minPx; namePx--) { ctx.font = font(namePx); if (ctx.measureText(name).width <= maxW) break; }
    ctx.font = font(namePx); nameW = Math.min(maxW, ctx.measureText(name).width);
  }
  const barH = Math.max(3, Math.round(px * T.barH));
  const barW = Math.min(maxW, Math.max(Math.round(px * T.barW), Math.round(nameW + px * 0.6)));
  const titleH = f.lines.length * px * T.lh;
  const barY = Math.round(titleH + px * T.lineGap);
  return { px, lines: f.lines, namePx, titleH, barY, barW, barH, height: barY + barH };
}

// Draw it with its top at y, centred on cx. Returns the layout (height: how tall it was).
export function drawTitleBlank(ctx, cx, y, maxW, now, opts = {}) {
  const T = TITLE_BLANK;
  const lay = titleBlankLayout(ctx, maxW, opts);
  lay.lines.forEach((ln, i) => text(ctx, ln, cx, y + i * lay.px * T.lh, { px: lay.px, color: C.yellow, align: 'center' }));
  const name = opts.name || '';
  if (name) text(ctx, name, cx, y + lay.barY - 3, { px: lay.namePx, color: C.yellow, align: 'center', base: 'bottom' });
  const on = name || reducedMotion() || Math.floor(now * T.blinkHz * 2) % 2 === 0;
  if (on) {
    const bx = Math.round(cx - lay.barW / 2), by = Math.round(y + lay.barY);
    ctx.fillStyle = C.ink; ctx.fillRect(bx + 1, by + 1, lay.barW, lay.barH);   // the same 1px shadow as the text
    ctx.fillStyle = C.yellow; ctx.fillRect(bx, by, lay.barW, lay.barH);
  }
  return lay;
}

// A quiet snowy view with the six jobs in a row. picked: { i, t } while someone is being looked at: they hop
// forward and the others stand back. marked: the one the arrow keys are on (a small arrow over them).
function snowView(v, now, picked = null, marked = -1) {
  v.fillStyle = C.navy; v.fillRect(0, 0, VIEW_W, VIEW_H);
  v.fillStyle = C.slate; v.fillRect(0, 124, VIEW_W, VIEW_H - 124);
  const flake = iconCv('snowflake');
  for (let i = 0; i < 9; i++) {
    const x = (i * 53 + Math.sin(now * 0.8 + i) * 10) % VIEW_W;
    const y = ((now * (10 + (i % 3) * 4) + i * 37) % (VIEW_H + 16)) - 16;
    if (flake) { v.globalAlpha = 0.5; v.drawImage(flake, Math.round(x), Math.round(y)); v.globalAlpha = 1; }
  }
  const still = reducedMotion();
  ART.JOBS.forEach((id, i) => {
    const me = picked && picked.i === i;
    const k = me ? Math.min(1, Math.max(0, (now - picked.t) / 0.28)) : 0;          // the step forward
    const hop = me && !still ? Math.round(Math.sin(k * Math.PI) * 5) : 0;          // with a little hop in it
    const cv = spriteCv(id, 'down', me && k >= 1 ? 0 : Math.floor(now * 1.6 + i * 0.37) % 2);
    v.globalAlpha = picked && !me ? 0.45 : 1;
    v.drawImage(cv, lineupX(i), LINEUP.feet - cv.height + Math.round(k * 9) - hop);
    v.globalAlpha = 1;
    if (!picked && marked === i) { const a = iconCv('arrow'); if (a) v.drawImage(a, lineupX(i), LINEUP.feet - cv.height - 17 + (still ? 0 : Math.round(Math.sin(now * 5) * 1.5))); }
  });
}

export class TitleScene {
  constructor(game) {
    this.game = game; this.name = 'title'; this.gone = false;
    this.picked = null;   // { job, i, t }: who is stepped forward being looked at, and since when. Not chosen until THAT'S ME.
    this.marked = -1;     // the one the arrow keys are on (none until an arrow key is pressed)
    this.now = 0;
  }
  enter() {}
  update(dt, now) {
    if (typeof now === 'number') this.now = now;
  }
  draw(now) {
    this.now = now;
    const { ctx, L } = screen;
    snowView(screen.vctx, now, this.picked, this.marked);
    presentView();
    // Title, blank and opening lines share the space above the sprites (their heads are at view y 98),
    // under the speaker button in the top-right corner, centred in that space.
    const top = L.viewY + 46, bottom = L.viewY + 94 * L.S, cx = L.viewX + L.viewW / 2;
    const tl = titleBlankLayout(ctx, L.viewW - 32);
    const gap = Math.round(tl.px * 0.7);
    // The opening lines: the biggest size (16 down to 14) at which everything fits.
    let px = 16, wrapped = [];
    for (; px >= 14; px--) {
      wrapped = COPY.opening.flatMap((ln) => fitText(ctx, ln, L.viewW - 32, 999, px, px, 1.3).lines);
      if (tl.height + gap + wrapped.length * px * 1.3 <= bottom - top) break;
    }
    px = Math.max(14, px);
    const total = tl.height + gap + wrapped.length * px * 1.3;
    let y = Math.round(top + Math.max(0, (bottom - top - total) / 2));
    this.titleAt = { y, ...tl };   // for tests
    drawTitleBlank(ctx, cx, y, L.viewW - 32, now);
    y += tl.height + gap;
    wrapped.forEach((l) => { text(ctx, l, cx, y, { px, color: C.light, align: 'center', weight: 400 }); y += px * 1.3; });
    // "Which one's you?" sits on the floor right under the six it asks about (Jason, 1 Dec: the question belongs
    // with the faces), below where a tap picks anyone. It blinks until someone steps forward.
    this.promptAt = null; this.soundAt = null;
    if (!this.picked) {
      const pf = fitText(ctx, COPY.start, L.viewW - 24, 999, 20, 15, 1.2);
      const ptop = Math.round(L.viewY + 150 * L.S - pf.px / 2);
      this.promptAt = { y: ptop, px: pf.px, text: COPY.start };
      if (reducedMotion() || Math.floor(now * 1.6) % 2 === 0) text(ctx, COPY.start, cx, ptop, { px: pf.px, align: 'center' });
    }
    const cx2 = L.panelX + L.panelW / 2, py = L.panelY + L.panelH * 0.35;
    if (this.picked) {
      // The chosen one's name and line, in the panel.
      const info = COPY.jobs[this.picked.job] || {};
      text(ctx, info.name || '', cx2, py - 6, { px: 22, color: C.yellow, align: 'center' });
      const lf = fitText(ctx, info.line || '', Math.min(340, L.panelW - 32), 999, 18, 14, 1.3, 2);
      lf.lines.forEach((ln, i) => text(ctx, ln, cx2, py + 26 + i * lf.px * 1.3, { px: lf.px, color: C.white, align: 'center', weight: 400 }));
      this.said = { name: info.name, line: info.line, px: lf.px, lines: lf.lines.length };
      // The button that chooses them.
      const bw = Math.min(300, L.panelW - 48), bh = 64, by = Math.round(Math.min(py + 26 + lf.lines.length * lf.px * 1.3 + 18, L.panelY + L.panelH - bh - 14));
      this.meBtn = { x: Math.round(cx2 - bw / 2), y: by, w: bw, h: bh };
      button(ctx, 'me', this.meBtn.x, by, bw, bh, COPY.choose.me, { px: 22 });
    } else if (COPY.sound) {
      // "Turn your sound on...": a tip, so it sits lower down the panel, small and quiet. Once someone has been
      // tapped the sound is already on, and their line takes this space.
      const sf = fitText(ctx, COPY.sound, Math.min(320, L.panelW - 32), 50, 16, 14, 1.3);
      this.soundAt = { y: py, lines: sf.lines.length, px: sf.px };
      sf.lines.forEach((l, i) => text(ctx, l, cx2, py + i * sf.px * 1.3, { px: sf.px, color: C.cyan, align: 'center', weight: 400 }));
    }
  }
  // Which of the six is at this spot on the screen (css px), or -1.
  jobAt(p) {
    const L = screen.L;
    if (!p || !L || !L.S) return -1;
    return lineupAt((p.x - L.viewX) / L.S, (p.y - L.viewY) / L.S, ART.JOBS.length);
  }
  // Look at one of them: they step forward and say who they are. Looking chooses nothing.
  look(i) {
    if (this.gone || i < 0 || i >= ART.JOBS.length) return;
    if (this.picked && this.picked.i === i) return;
    this.picked = { job: ART.JOBS[i], i, t: this.now };
    this.marked = i;
    audio.stinger('good');
  }
  // THAT'S ME: the one stepped forward is you, for good. The team screen opens with them locked in slot one.
  choose() {
    if (this.gone || !this.picked) return;
    this.gone = true;
    this.game.startTeam(teamWithLeader(this.picked.job, ART.JOBS), { locked: true });
  }
  // On with the default team (nobody was chosen, so slot one can still be changed).
  go() {
    if (this.gone) return;
    this.gone = true;
    this.game.startTeam();
  }
  onButton(id) { if (id === 'me') this.choose(); }
  onTap(p) {
    const i = this.jobAt(p);
    if (i >= 0) { this.look(i); return; }
    if (!this.picked) this.go();   // with someone stepped forward, only the button (or another person) does anything
  }
  onKey(k) {
    const n = ART.JOBS.length;
    if (k === 'left') this.look(this.marked < 0 ? 0 : (this.marked + n - 1) % n);
    else if (k === 'right') this.look(this.marked < 0 ? 0 : (this.marked + 1) % n);
    else if (k === 'use') { if (this.picked) this.choose(); else this.go(); }
  }
}
