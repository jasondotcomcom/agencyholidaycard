// Dialogue box: queued lines, typewriter, faces, tap to advance.
// A line is a string or { who, text }. who: anyone art.js draws a portrait for (a job, 'gotasec',
// one of ART.PEOPLE, 'hold') shows that face; a job or a person also shows their name
// (COPY.jobs / COPY.people). who: null is an unnamed voice.
// A line may carry choices: [{ id, text }, { id, text }] (decline left, affirmative right).
// It then waits for a pick; onDone is called with the picked id (or null if no choice was asked).
// who: 'you' is said by the player's character (state.party[0]); if they already speak in the same
// dialogue as themselves (the Strategist at the whiteboard), the next party member says it; with
// nobody else yet, it's an unnamed voice.
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { C, windowBox, text, wrap, font, face, iconCv, blit, fitText, button } from './render.js';

const CPS = 70; // characters per second

// Who has a face to show, and the name over their words (if they have one).
export const hasFace = (who) => !!who && (ART.JOBS.includes(who) || who === 'gotasec' || who === 'hold' || (ART.PEOPLE || []).includes(who));
export const nameOf = (who) => (COPY.jobs[who] && COPY.jobs[who].name) || (COPY.people && COPY.people[who] && COPY.people[who].name) || null;

export class Dialogue {
  constructor(getAgency, getParty = () => []) {
    this.getAgency = getAgency;
    this.getParty = getParty;
    this.lines = [];
    this.i = 0;
    this.shown = 0;
    this.onDone = null;
    this.icon = null;
    this.history = []; // every line shown (for tests)
    this.picked = null;
    this.focus = 0;
  }
  // A choice is up: the current line has choices.
  get choosing() { return this.active && !!this.current.choices; }
  get active() { return this.i < this.lines.length; }
  get current() { return this.lines[this.i]; }

  open(lines, { onDone = null, icon = null } = {}) {
    const list = Array.isArray(lines) ? lines : [lines];
    const agency = this.getAgency() || '';
    const speakers = new Set(list.map((l) => l && l.who).filter((w) => w && w !== 'you'));
    const you = (this.getParty() || []).find((id) => !speakers.has(id)) || null;
    this.lines = list.map((l) => {
      const o = typeof l === 'string' ? { who: null, text: l } : { who: l.who ?? null, text: l.text, choices: l.choices || null };
      if (o.who === 'you') o.who = you;
      o.text = String(o.text).replace(/\{agency\}/g, agency);
      return o;
    });
    this.i = 0; this.shown = 0;
    this.onDone = onDone; this.icon = icon;
    this.picked = null;
    if (this.lines.length) { this.history.push(this.lines[0].text); this.resetFocus(); }
    else this.finish();
  }
  resetFocus() { const c = this.current && this.current.choices; this.focus = c ? c.length - 1 : 0; }

  // Pick a choice by id (buttons) and move on.
  choose(id) {
    if (!this.choosing || !this.current.choices.some((c) => c.id === id)) return false;
    this.picked = id;
    this.shown = this.current.text.length;
    this.next();
    return true;
  }
  // Keys while a choice is up: left/right move focus, use confirms. Returns true if handled.
  key(k) {
    if (!this.choosing) return false;
    const n = this.current.choices.length;
    if (k === 'left' || k === 'up') this.focus = Math.max(0, this.focus - 1);
    else if (k === 'right' || k === 'down') this.focus = Math.min(n - 1, this.focus + 1);
    else if (k === 'use') this.choose(this.current.choices[this.focus].id);
    return true;
  }

  update(dt) {
    if (!this.active) return;
    this.shown = Math.min(this.current.text.length, this.shown + dt * CPS);
  }

  // Tap: finish typing, else next line, else close.
  // A choice line only moves on through choose().
  advance() {
    if (!this.active) return false;
    if (this.shown < this.current.text.length) { this.shown = this.current.text.length; return true; }
    if (this.choosing) return false;
    this.next();
    return true;
  }
  next() {
    this.i++; this.shown = 0;
    if (this.active) { this.history.push(this.current.text); this.resetFocus(); }
    else this.finish();
  }
  finish() {
    const f = this.onDone, id = this.picked;
    this.lines = []; this.i = 0; this.onDone = null; this.icon = null; this.picked = null;
    if (f) f(id);
  }

  // Lay out the current line in a box of width w, at most maxH tall.
  layout(ctx, w, maxH) {
    const line = this.current;
    const pad = 16, who = line.who;
    const isFace = hasFace(who);
    const name = isFace ? nameOf(who) : null;
    const iconOnly = !isFace && !!this.icon;
    const tx = isFace ? pad + 112 : iconOnly ? pad + 80 : pad;
    const ty = pad + (name ? 28 : 0);
    const maxW = w - pad - tx;
    const fitted = fitText(ctx, line.text, maxW, Math.max(40, maxH - pad - 20 - ty), 19, 15, 1.35);
    ctx.font = font(fitted.px);
    const lines = wrap(ctx, line.text, maxW);
    const textH = ty + lines.length * fitted.px * 1.35 + pad + 14;
    const minH = isFace ? 96 + pad * 2 : iconOnly ? 64 + pad * 2 : 0;
    const h = Math.min(maxH, Math.max(minH, Math.ceil(textH), 64));
    return { pad, isFace, name, tx, ty, maxW, fitted, lines, h };
  }
  // The height the box will take for the current line (at most maxH).
  measure(ctx, w, maxH) { return this.active ? this.layout(ctx, w, maxH).h : 0; }

  // Draw in CSS px: a box at x,y, w wide, sized to its text (at most h). Returns the height used.
  draw(ctx, x, y, w, maxH, now) {
    if (!this.active) return 0;
    const line = this.current;
    const lay = this.layout(ctx, w, maxH);
    const { pad, h } = lay;
    // What was drawn, for tests: whose face, and the name over the words.
    this.drawnLine = { face: lay.isFace ? line.who : null, name: lay.name, box: { x, y, w, h },
      fit: { px: lay.fitted.px, lines: lay.lines.length, textBottom: Math.ceil(lay.ty + lay.lines.length * lay.fitted.px * 1.35), maxH } };
    windowBox(ctx, x, y, w, h);
    if (lay.isFace) {
      ctx.fillStyle = '#1f2754'; ctx.fillRect(x + pad - 2, y + pad - 2, 100, 100);
      face(ctx, line.who, x + pad, y + pad, 96);
      // The speaker's name, as a header above their words.
      if (lay.name) text(ctx, lay.name, x + lay.tx, y + pad, { px: 18, color: C.yellow });
    } else if (this.icon) {
      const bob = Math.round(Math.sin(now * 4) * 2);
      blit(ctx, iconCv(this.icon), x + pad, y + pad + bob, 4);
    }
    // Wrap the full line so words don't jump while typing.
    let left = Math.floor(this.shown);
    lay.lines.forEach((ln, k) => {
      if (left <= 0) return;
      const part = ln.slice(0, left);
      left -= ln.length + 1;
      text(ctx, part, x + lay.tx, y + lay.ty + k * lay.fitted.px * 1.35, { px: lay.fitted.px });
    });
    // Next marker (not on a choice line: the buttons are the way on)
    if (!line.choices && this.shown >= line.text.length && Math.floor(now * 2.5) % 2 === 0) {
      ctx.fillStyle = C.white;
      const ax = x + w - 26, ay = y + h - 20;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 12, ay); ctx.lineTo(ax + 6, ay + 7); ctx.fill();
    }
    return h;
  }

  // The choice buttons, side by side under the box. Decline left, affirmative right.
  drawChoices(ctx, x, y, w, h = 72) {
    if (!this.choosing) return;
    const cs = this.current.choices, gap = 8, bw = (w - gap * (cs.length - 1)) / cs.length;
    cs.forEach((c, i) => button(ctx, 'choice:' + c.id, x + i * (bw + gap), y, bw, h, c.text, { px: 22, focus: i === this.focus }));
  }
}
