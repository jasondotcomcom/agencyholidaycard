// Run: node test/drag.test.mjs
import * as D from '../public/js/logic-drag.js';
import { CARD, lineKey } from '../public/data/card.js';
import { COPY } from '../public/data/copy.js';
import { offerFor } from '../public/js/logic-card.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// A fake layout like the game's at a given screen size (render.js resize()).
function L(cssW, cssH) {
  const byW = Math.floor((cssW - 4) / 192), byH = Math.floor((cssH - 400) / 160);
  const S = Math.max(1, Math.min(byW, Math.max(1, byH), 5));
  const colW = 192 * S, colX = Math.floor((cssW - colW) / 2);
  return { cssW, cssH, S, colX, colW, viewX: colX, viewY: 0, viewW: colW, viewH: 160 * S, panelX: colX, panelY: 160 * S, panelW: colW, panelH: cssH - 160 * S };
}
const inside = (r, outer) => r.x >= outer.x - 1e-9 && r.y >= outer.y - 1e-9 && r.x + r.w <= outer.x + outer.w + 1e-9 && r.y + r.h <= outer.y + outer.h + 1e-9;
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// ---- rects ----
{
  const r = { x: 10, y: 10, w: 100, h: 50 };
  ok(D.inRect({ x: 10, y: 10 }, r) && !D.inRect({ x: 110, y: 30 }, r), 'inRect edges');
  ok(D.inRect({ x: 115, y: 30 }, r, 6), 'inRect with margin');
  ok(D.distToRect({ x: 50, y: 30 }, r) === 0 && D.distToRect({ x: 120, y: 30 }, r) === 10, 'distToRect');
  ok(D.nearness({ x: 50, y: 30 }, r) === 1 && D.nearness({ x: 500, y: 30 }, r) === 0, 'nearness 1 inside, 0 far');
  ok(near(D.nearness({ x: 150, y: 30 }, r, 80), 0.5), 'nearness halfway');
}

// ---- velocity ----
{
  const s = [{ x: 0, y: 0, t: 0 }, { x: 10, y: 0, t: 0.016 }, { x: 20, y: 0, t: 0.032 }, { x: 30, y: 0, t: 0.048 }];
  const v = D.velocity(s);
  ok(near(v.x, 625, 1) && near(v.y, 0), 'steady drag velocity');
  ok(D.velocity([{ x: 0, y: 0, t: 0 }]).x === 0, 'one sample: no velocity');
  // Finger stopped 300ms before letting go: release sample at the same place reads ~0.
  const stopped = [...s, { x: 30, y: 0, t: 0.35 }];
  ok(Math.abs(D.velocity(stopped).x) < 1, 'stopped finger: velocity ~0');
  // Only the last 90ms count.
  const late = [{ x: 0, y: 0, t: 0 }, { x: 0, y: 0, t: 0.5 }, { x: 50, y: 0, t: 0.55 }, { x: 100, y: 0, t: 0.6 }];
  ok(near(D.velocity(late).x, 1000, 1), 'only recent samples count');
  const tr = [{ t: 0 }, { t: 0.1 }, { t: 0.9 }, { t: 1 }];
  D.trimSamples(tr, 1, 0.4);
  ok(tr.length === 2, 'trimSamples drops old ones');
}

// ---- tilt / spring / nudge / frame ----
{
  ok(D.tiltFor(0) === 0 && D.tiltFor(1200) > 0 && D.tiltFor(-1200) < 0, 'tilt follows direction');
  ok(D.tiltFor(1e6) === 0.3 && D.tiltFor(-1e6) === -0.3, 'tilt is clamped');
  ok(near(D.springEase(0), 0) && near(D.springEase(1), 1), 'spring ends at rest');
  let over = false; for (let p = 0; p <= 1; p += 0.01) if (D.springEase(p) > 1.001) over = true;
  ok(over, 'spring overshoots a touch');
  let overR = false; for (let p = 0; p <= 1; p += 0.01) if (D.springEase(p, true) > 1) overR = true;
  ok(!overR && near(D.springEase(1, true), 1), 'reduced motion: no overshoot');
  const sp = D.springPos({ x: 0, y: 0 }, { x: 100, y: 50 }, 1);
  ok(near(sp.x, 100) && near(sp.y, 50), 'springPos lands on rest');
  ok(D.nudge(0.25).side === 'left' && near(D.nudge(0.25).k, 1), 'nudge goes left first');
  ok(D.nudge(0.75).side === 'right' && near(D.nudge(0.75).k, 1), 'then right');
  ok(D.nudge(0).side === null && D.nudge(1).side === null, 'nudge is still at the ends');
  ok(D.frameInset(0, 30) === 30 && D.frameInset(1, 30) === 0, 'beat frame closes onto the beat');
  ok(D.stepFocus(0, -1, 3) === 0 && D.stepFocus(2, 1, 3) === 2 && D.stepFocus(1, 1, 3) === 2, 'focus clamps');
}

// ---- where a release lands ----
{
  const shred = { x: 10, y: 300, w: 160, h: 180 }, board = { x: 220, y: 300, w: 160, h: 180 };
  const targets = [{ id: 'kill', rect: shred }, { id: 'love', rect: board }];
  const rest = { x: 195, y: 120 };
  const at = (point, extra = {}) => D.dropTarget({ point, targets, rest, ...extra });
  ok(at({ x: 300, y: 400 }).id === 'love', 'drop over pinboard');
  ok(at({ x: 60, y: 400 }).id === 'kill', 'drop over shredder');
  ok(at({ x: 300, y: 400 }).how === 'drop', 'a drop is a drop');
  ok(at({ x: 215, y: 400 }).id === 'love', 'just outside the board (within margin) still counts');
  ok(at({ x: 195, y: 150 }) === null, 'middle: nothing (springs back)');
  ok(at({ x: 195, y: 150 }, { center: { x: 230, y: 310 } }).id === 'love', 'note centre over the board counts');
  // Flicks
  const flickR = at({ x: 240, y: 160 }, { center: { x: 240, y: 160 }, vel: { x: 1200, y: 300 } });
  ok(flickR && flickR.id === 'love' && flickR.how === 'flick', 'fast flick right = pinboard');
  const flickL = at({ x: 150, y: 160 }, { center: { x: 150, y: 160 }, vel: { x: -900, y: 500 } });
  ok(flickL && flickL.id === 'kill', 'fast flick left = shredder');
  ok(at({ x: 240, y: 160 }, { center: { x: 240, y: 160 }, vel: { x: 300, y: 0 } }) === null, 'slow move: no flick');
  ok(at({ x: 195, y: 200 }, { center: { x: 195, y: 200 }, vel: { x: 50, y: 1500 } }) === null, 'straight down: no flick');
  ok(at({ x: 200, y: 122 }, { center: { x: 200, y: 122 }, vel: { x: 2000, y: 0 } }) === null, 'barely moved: no flick');
  ok(at({ x: 240, y: 100 }, { center: { x: 240, y: 100 }, vel: { x: 1000, y: -600 } }).id === 'love', 'up-right flick still goes right');
}

// ---- the card drop zone ----
{
  const card = { x: 32, y: 88, w: 320, h: 224 };
  ok(D.cardDrop({ x: 100, y: 100 }, { x: 0, y: 500 }, card), 'finger on the card');
  ok(D.cardDrop({ x: 20, y: 320 }, { x: 0, y: 500 }, card), 'just off the card (margin) counts');
  ok(D.cardDrop({ x: 200, y: 500 }, { x: 200, y: 330 }, card), 'piece centre near the card counts');
  ok(!D.cardDrop({ x: 200, y: 500 }, { x: 200, y: 480 }, card), 'in the tray: not on the card');
  for (const step of CARD.steps) {
    const s = D.slotRect(step, card);
    ok(inside(s, card), `slot ${step} is on the card`);
  }
  ok(D.slotRect('finish', card).frame === true, 'finish slot is the border');
}

// A fractional view scale (narrow phones): the card still gets a whole-number scale and fits.
function Lf(cssW, cssH) {
  const S = Math.min((cssW - 4) / 192, 5);
  const colW = Math.floor(192 * S), colX = Math.floor((cssW - colW) / 2), vh = Math.floor(160 * S);
  return { cssW, cssH, S, colX, colW, viewX: colX, viewY: 0, viewW: colW, viewH: vh, panelX: colX, panelY: vh, panelW: colW, panelH: cssH - vh };
}
for (const [w, h] of [[360, 640], [375, 667], [390, 740]]) {
  const l = Lf(w, h), c = D.cardRectFor(l);
  ok(Number.isInteger(c.scale) && c.scale >= 1, `${w}x${h} fractional: whole-number card scale (${c.scale})`);
  ok(c.x >= l.viewX && c.x + c.w <= l.viewX + l.viewW && c.y + c.h <= l.viewY + l.viewH, `${w}x${h} fractional: card inside the view`);
  ok(c.y >= l.viewY + D.BOSS_ROW * l.S - 1e-9, `${w}x${h} fractional: card clear of the boss row`);
  const p = D.layoutConcept(D.dragPanel(l));
  ok(p.shred.w >= 96 && p.shred.h >= 96 && p.board.w >= 96 && p.board.h >= 96, `${w}x${h} fractional: targets at least 96`);
}
{
  const card = { x: 10, y: 20, w: 320, h: 224 };
  const r = D.cardPxToCss({ x: 40, y: 12, w: 80, h: 60 }, card);
  ok(r.x === 90 && r.y === 44 && r.w === 160 && r.h === 120, 'card px -> css');
}

{
  const u = D.union({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 20, w: 10, h: 5 });
  ok(u.x === 0 && u.y === 0 && u.w === 15 && u.h === 25, 'union of rects');
}

// ---- layouts fit the phone ----
for (const [w, h] of [[390, 740], [360, 640], [414, 896], [375, 667], [1280, 800]]) {
  const l = L(w, h);
  const panel = D.dragPanel(l);
  ok(panel.x >= 0 && panel.x + panel.w <= w && panel.y + panel.h <= h, `${w}x${h}: panel on screen`);
  const c = D.layoutConcept(panel);
  const noteR = { x: c.rest.x - c.note.w / 2, y: c.rest.y - c.note.h / 2, w: c.note.w, h: c.note.h };
  for (const [name, r] of [['shredder', c.shred], ['pinboard', c.board]]) {
    ok(r.w >= 96 && r.h >= 96, `${w}x${h}: ${name} is at least 96x96 (${r.w}x${r.h})`);
    ok(inside(r, panel), `${w}x${h}: ${name} inside the panel`);
    ok(!overlap(r, noteR), `${w}x${h}: ${name} clear of the note`);
  }
  ok(!overlap(c.shred, c.board), `${w}x${h}: targets apart`);
  ok(c.board.x - (c.shred.x + c.shred.w) >= 0, `${w}x${h}: shredder left, board right`);
  ok(inside(noteR, panel), `${w}x${h}: note inside the panel`);
  ok(c.note.w >= 180 && c.note.h >= 110, `${w}x${h}: note is big (${c.note.w}x${c.note.h})`);
  const cork = { x: c.board.x + 14, y: c.board.y + 42, w: c.board.w - 28, h: c.board.h - 56 };
  for (let i = 0; i < 12; i++) {
    const s = D.pinSlot(i, cork);
    ok(s.x > cork.x && s.x < cork.x + cork.w && s.y > cork.y && s.y < cork.y + cork.h, `${w}x${h}: pinned note ${i} on the cork`);
  }
  for (const kind of ['tiles', 'strips']) {
    const t = D.layoutTray(panel, kind, 3);
    t.items.forEach((r, i) => ok(inside(r, panel), `${w}x${h}: ${kind} item ${i} inside the panel`));
    ok(t.promptY + 16 <= panel.y + panel.h, `${w}x${h}: ${kind} prompt fits`);
    for (let i = 1; i < 3; i++) ok(!overlap(t.items[i - 1], t.items[i]), `${w}x${h}: ${kind} items apart`);
  }
  const card = D.cardRectFor(l);
  ok(card.x >= l.viewX && card.x + card.w <= l.viewX + l.viewW && card.y + card.h <= l.viewY + l.viewH, `${w}x${h}: card inside the view`);
}

// ---- data the scenes need ----
{
  ok(CARD.steps.length === 4 && ['bg', 'pic', 'line', 'finish'].every((k) => CARD.steps.includes(k)), 'four steps, each once');
  ok(CARD.finish.length === 3, 'three finish options');
  for (const s of ['bg', 'pic']) {
    ok(CARD[s].filter((o) => !o.retired).length === 9 && new Set(CARD[s].map((o) => o.id)).size === CARD[s].length && CARD[s].every((o) => o.name && o.tags), `nine ${s} options on offer, each named and tagged`);
    // every taste is offered three, the best two fit it, and over many games every piece turns up
    const seen = new Set();
    for (const era of ['nostalgic', 'modern']) for (const volume of ['loud', 'quiet']) for (const tone of ['funny', 'sincere']) for (const about of ['us', 'them']) {
      const taste = { era: { nostalgic: 0, modern: 0, [era]: 2 }, volume: { loud: 0, quiet: 0, [volume]: 2 }, tone: { funny: 0, sincere: 0, [tone]: 2 }, about: { us: 0, them: 0, [about]: 2 } };
      const want = { era, volume, tone, about };
      const fit = (o) => Object.entries(o.tags).filter(([a, v]) => want[a] === v).length;
      const live = CARD[s].filter((o) => !o.retired);
      const top = Math.max(...live.map(fit));
      for (let i = 0; i < 40; i++) {
        const got = offerFor(CARD[s], taste);
        got.forEach((o) => seen.add(o.id));
        if (got.length !== 3 || new Set(got).size !== 3 || got.some((o) => o.retired) || got.filter((o) => fit(o) === top).length < Math.min(2, live.filter((o) => fit(o) === top).length)) { ok(false, `${s} offer for ${era}/${volume}/${tone}/${about}: ${got.map((o) => o.id)}`); break; }
      }
    }
    const liveN = CARD[s].filter((o) => !o.retired).length;
    ok(seen.size === liveN, `${s}: every piece still on offer is offered to someone, a retired one never (${seen.size}/${liveN})`);
    ok(offerFor(CARD[s], {}).length === 3 && offerFor(CARD[s], null).length === 3, `${s}: three offered with no taste at all`);
  }
  ok(offerFor(CARD.finish, {}).length === 3, 'a list of three is offered whole');
  for (const k of ['funny/us', 'funny/them', 'sincere/us', 'sincere/them']) ok(CARD.lines[k] && CARD.lines[k].length === 3, `three lines for ${k}`);
  ok(CARD.lines[lineKey({})], 'lineKey works on empty taste');
  for (const k of ['love', 'kill', 'perfect', 'good', 'pin', 'win']) ok(COPY.boss[k], `COPY.boss.${k}`);
  for (const k of ['name', 'prompt', 'perfect', 'crooked', 'win']) ok(COPY.construction[k], `COPY.construction.${k}`);
}

// ---- tapping a target (the Brainstorm) ----
{
  const { judgeTap } = await import('../public/js/logic.js');
  for (const [w, h] of [[390, 740], [375, 667], [360, 640], [1280, 800]]) {
    const lay = D.layoutConcept(D.dragPanel(L(w, h)));
    const targets = [{ id: 'kill', rect: lay.shred }, { id: 'love', rect: lay.board }];
    const ctr = (r) => D.rectCenter(r);
    const label = (r) => ({ x: r.x + r.w / 2, y: r.y + 6 });        // the label sits at the top of the rect
    // just outside the outer side / the bottom / the top (above the label), within the margin
    const edges = (t) => [{ x: t.id === 'kill' ? t.rect.x - D.TAP_MARGIN + 2 : t.rect.x + t.rect.w + D.TAP_MARGIN - 2, y: t.rect.y + t.rect.h - 4 },
      { x: t.rect.x + t.rect.w / 2, y: t.rect.y + t.rect.h + D.TAP_MARGIN - 2 }, { x: t.rect.x + t.rect.w / 2, y: t.rect.y - D.TAP_MARGIN + 2 }];
    for (const t of targets) {
      for (const pt of [ctr(t.rect), label(t.rect), ...edges(t)]) ok(D.tapTarget(pt, targets)?.id === t.id, `${w}x${h}: tap ${t.id} at ${JSON.stringify(pt)}`);
    }
    ok(D.tapTarget(lay.rest, targets) === null, `${w}x${h}: the note's home is not a target`);
    // The tap zones stay clear of the note's grab zone at rest.
    const note = { x: lay.rest.x - lay.note.w / 2, y: lay.rest.y - lay.note.h / 2, w: lay.note.w, h: lay.note.h };
    ok(!targets.some((t) => overlap(D.grow(t.rect, D.TAP_MARGIN), D.grow(note, D.GRAB_MARGIN))), `${w}x${h}: tap zones clear of the note`);
    // A point in the gap between the two goes to the nearer.
    const gapX = (lay.shred.x + lay.shred.w + lay.board.x) / 2;
    const g = D.tapTarget({ x: gapX - 1, y: ctr(lay.shred).y }, targets);
    ok(g && g.id === 'kill', `${w}x${h}: the gap goes to the nearer target`);

    // Tap on a target at time t -> the same result a drop at that time gets.
    const prev = 10, next = 10.5;
    for (const t of [10.0, 10.02, 10.2, 10.49]) {
      for (const tg of targets) {
        const drop = D.dropTarget({ point: ctr(tg.rect), center: ctr(tg.rect), targets });
        const tap = D.tapSend({ ready: true, down: ctr(tg.rect), up: ctr(tg.rect), tDown: t, tUp: t + 0.06, targets });
        ok(tap && drop && tap.id === drop.id && tap.t === t, `${w}x${h}: tap ${tg.id} at ${t} sends like a drop`);
        ok(JSON.stringify(judgeTap(tap.t, prev, next)) === JSON.stringify(judgeTap(t, prev, next)), `${w}x${h}: tap judged as a drop released at ${t}`);
      }
    }
    ok(judgeTap(D.tapSend({ ready: true, down: ctr(lay.board), up: ctr(lay.board), tDown: 10.5, tUp: 10.58, targets }).t, prev, next).perfect, 'a tap on the beat is PERFECT');
    // A long press is judged at the lift.
    const lp = D.tapSend({ ready: true, down: ctr(lay.board), up: ctr(lay.board), tDown: 10, tUp: 11, targets });
    ok(lp && lp.t === 11, 'long press: judged at the lift');
    // No note ready, a note in hand, or a slide off / to the other target: nothing.
    ok(D.tapSend({ ready: false, down: ctr(lay.board), up: ctr(lay.board), tDown: 1, tUp: 1.05, targets }) === null, 'no note ready: no effect');
    ok(D.tapSend({ ready: true, held: true, down: ctr(lay.board), up: ctr(lay.board), tDown: 1, tUp: 1.05, targets }) === null, 'note in hand: no tap');
    ok(D.tapSend({ ready: true, down: ctr(lay.board), up: ctr(lay.shred), tDown: 1, tUp: 1.05, targets }) === null, 'down on one, up on the other: nothing');
    ok(D.tapSend({ ready: true, down: ctr(lay.board), up: lay.rest, tDown: 1, tUp: 1.05, targets }) === null, 'slid off the target: nothing');
    ok(D.tapSend({ ready: true, down: lay.rest, up: lay.rest, tDown: 1, tUp: 1.05, targets }) === null, 'not on a target: nothing');
  }
  // The flight: starts at the note, ends on the target, rises in between (not when reduced).
  const a = { x: 100, y: 100 }, b = { x: 40, y: 300 };
  ok(near(D.tossPos(a, b, 0).x, 100) && near(D.tossPos(a, b, 0).y, 100), 'toss starts at the note');
  ok(near(D.tossPos(a, b, 1).x, 40) && near(D.tossPos(a, b, 1).y, 300), 'toss ends on the target');
  ok(D.tossPos(a, b, 0.5).y < D.lerpPt(a, b, 0.5 * 1.5).y - 20, 'toss arcs');
  ok(near(D.tossPos(a, b, 1, true).y, 300) && D.tossPos(a, b, 0.5, true).y > 100, 'reduced: straight there');
  ok(near(D.TOSS_TIME, 0.2), 'toss takes about 0.2 s');
}

// ---- the first-note hint ----
{
  const base = { first: true, startBeat: 10, beats: 2 };
  ok(!D.hintDue({ ...base, beat: 11 }), 'hint waits HINT_BEATS');
  ok(D.hintDue({ ...base, beat: 12 }) && D.hintDue({ ...base, beat: 15 }), 'hint after HINT_BEATS (taps elsewhere are not an input to it)');
  ok(!D.hintDue({ ...base, beat: 12, moved: true }), 'moved: no hint');
  ok(!D.hintDue({ ...base, beat: 12, sent: true }), 'sent: no hint');
  ok(!D.hintDue({ ...base, beat: 12, held: true }), 'in hand: not now');
  ok(!D.hintDue({ ...base, beat: 12, done: true }), 'once only');
  ok(!D.hintDue({ ...base, first: false, beat: 12 }), 'first note only');
  ok(!D.hintDue({ ...base, beat: 12, reduced: true }), 'none with reduced motion');
  ok(D.NUDGE_REACH >= 0.3, 'the lean is about double the old 0.16');
  let maxK = 0; for (let p = 0; p <= 1; p += 0.01) maxK = Math.max(maxK, D.nudge(p).k);
  ok(near(maxK, 1, 1e-3), 'the lean reaches its full reach each way');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
