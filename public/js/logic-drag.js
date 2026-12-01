// Pure maths for the drag scenes (the Brainstorm and Construction). No DOM, no audio, no data.
// Node can import this file directly (see test/drag.test.mjs).
// Units: positions in CSS px, times in seconds, speeds in CSS px per second.

// ---- thresholds (all guesses until someone feels them with a thumb) --------------
export const FLICK_SPEED = 600;      // release speed that counts as a flick
export const FLICK_SIDE_SHARE = 0.35; // at least this much of the flick must be sideways
export const FLICK_MIN_TRAVEL = 24;  // and the thing must have left home by this much
export const DROP_MARGIN = 20;       // let go this close to a target and it counts
export const CARD_MARGIN = 32;       // the card is a forgiving drop zone
export const NEAR_DIST = 80;         // a target starts to light up from this far away
export const VEL_WINDOW = 0.09;      // velocity is measured over the last 90 ms
export const SPRING_TIME = 0.28;     // spring back to rest
export const GRAB_MARGIN = 18;       // touch this close to a piece and you have it

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const clamp01 = (v) => clamp(v, 0, 1);

// ---- rects -------------------------------------------------------------------------
export const inRect = (p, r, m = 0) => !!p && !!r && p.x >= r.x - m && p.x < r.x + r.w + m && p.y >= r.y - m && p.y < r.y + r.h + m;
export const rectCenter = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const grow = (r, m) => ({ x: r.x - m, y: r.y - m, w: r.w + m * 2, h: r.h + m * 2 });
export function distToRect(p, r) {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
  return Math.hypot(dx, dy);
}
// 0 far away .. 1 touching or inside.
export const nearness = (p, r, near = NEAR_DIST) => 1 - clamp01(distToRect(p, r) / near);

// ---- motion ------------------------------------------------------------------------
// samples: [{ x, y, t }] oldest first. Velocity over the last `win` seconds.
// Push a sample at the release time too, so a finger that stopped before letting go reads ~0.
export function velocity(samples, win = VEL_WINDOW) {
  const n = samples ? samples.length : 0;
  if (n < 2) return { x: 0, y: 0 };
  const last = samples[n - 1];
  let k = n - 2;
  while (k > 0 && last.t - samples[k - 1].t <= win) k--;
  const first = samples[k];
  const dt = last.t - first.t;
  if (dt <= 1e-6) return { x: 0, y: 0 };
  return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt };
}

// Keep only the samples the velocity can still need.
export function trimSamples(samples, now, keep = 0.4) {
  while (samples.length > 2 && now - samples[0].t > keep) samples.shift();
  return samples;
}

// The tilt (radians) a held thing leans at, from its sideways speed.
export const tiltFor = (vx, max = 0.3, k = 1 / 2400) => clamp(vx * k, -max, max);
// Ease an angle toward a target (frame-rate independent enough for 30-120 fps).
export const easeTo = (cur, target, dt, rate = 16) => cur + (target - cur) * Math.min(1, dt * rate);

// Where a release lands. targets: [{ id, rect }].
// point: the finger; center: the held thing's centre; rest: its home; vel: release velocity.
// Over a target (finger within margin, or the thing's centre inside) -> { id, how: 'drop' }.
// A fast sideways flick -> the target on that side, { id, how: 'flick' }. Else null.
export function dropTarget({ point, center = null, vel = null, rest = null, targets,
  margin = DROP_MARGIN, flick = FLICK_SPEED, minTravel = FLICK_MIN_TRAVEL }) {
  for (const t of targets) if (inRect(point, t.rect, margin)) return { id: t.id, how: 'drop' };
  if (center) for (const t of targets) if (inRect(center, t.rect, 0)) return { id: t.id, how: 'drop' };
  if (!vel) return null;
  const speed = Math.hypot(vel.x, vel.y);
  const c = center || point;
  const travel = rest ? Math.hypot(c.x - rest.x, c.y - rest.y) : Infinity;
  if (speed < flick || Math.abs(vel.x) < FLICK_SIDE_SHARE * speed || travel < minTravel) return null;
  const side = vel.x < 0 ? -1 : 1;
  const ref = rest || c;
  let best = null, bd = Infinity;
  for (const t of targets) {
    const tc = rectCenter(t.rect);
    if (Math.sign(tc.x - ref.x) !== side) continue;
    const d = Math.hypot(tc.x - c.x, tc.y - c.y);
    if (d < bd) { bd = d; best = t; }
  }
  return best ? { id: best.id, how: 'flick' } : null;
}

// ---- tapping a target (the Brainstorm) ----------------------------------------------
export const TAP_MARGIN = 14;  // around the whole target (its art and its label, which sit inside the rect)
export const TAP_QUICK = 0.45; // a press shorter than this is judged at the touch, a longer one at the lift
export const TOSS_TIME = 0.2;  // a tapped note's flight to the target
// Which target a point taps: inside a target's rect grown by the margin; the nearer one if both.
export function tapTarget(point, targets, margin = TAP_MARGIN) {
  let best = null, bd = Infinity;
  for (const t of targets) {
    if (!inRect(point, t.rect, margin)) continue;
    const d = distToRect(point, t.rect);
    if (d < bd) { bd = d; best = t; }
  }
  return best ? { id: best.id, how: 'tap' } : null;
}
// A whole tap: down and up on the same target, while a note is ready and not picked up.
// -> { id, how: 'tap', t } with t the time it is judged at, or null (nothing happens).
export function tapSend({ ready, held = false, down, up, tDown, tUp, targets, margin = TAP_MARGIN }) {
  if (!ready || held || !down || !up) return null;
  const a = tapTarget(down, targets, margin), b = tapTarget(up, targets, margin);
  if (!a || !b || a.id !== b.id) return null;
  return { id: a.id, how: 'tap', t: tUp - tDown <= TAP_QUICK ? tDown : tUp };
}
// The tapped note's flight: an arc from `from` to `to` over p 0..1 (straight, no lift, if reduced).
export function tossPos(from, to, p, reduced = false, lift = 36) {
  p = clamp01(p);
  const e = reduced ? easeOut(p) : p * (2 - p);
  const at = lerpPt(from, to, e);
  if (!reduced) at.y -= Math.sin(p * Math.PI) * lift;
  return at;
}

// Dropping a piece on the card: the finger or the piece's centre within the margin.
export const cardDrop = (point, center, card, margin = CARD_MARGIN) => inRect(point, card, margin) || inRect(center, card, margin);

// Spring back: overshoots a touch, then settles. Reduced motion: a plain ease-out.
export function springEase(p, reduced = false) {
  p = clamp01(p);
  if (reduced) return 1 - (1 - p) * (1 - p);
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}
export function lerpPt(a, b, e) { return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }; }
export const springPos = (from, to, p, reduced = false) => lerpPt(from, to, springEase(p, reduced));
export const easeOut = (p) => 1 - Math.pow(1 - clamp01(p), 3);
export const easeIn = (p) => Math.pow(clamp01(p), 2);

// The hint by motion: over p 0..1 the thing leans toward the left target, then the right.
export const NUDGE_REACH = 0.32; // how far toward each target the hint leans (share of the way)
// Start the hint now? First note only, once, not moved or sent yet, not in hand, not reduced motion.
export function hintDue({ first, beat, startBeat, beats, moved = false, sent = false, held = false, done = false, reduced = false }) {
  return !!first && !moved && !sent && !held && !done && !reduced && beat >= startBeat + beats;
}
export function nudge(p) {
  if (!(p > 0 && p < 1)) return { side: null, k: 0 };
  const first = p < 0.5;
  const q = first ? p * 2 : (p - 0.5) * 2;
  return { side: first ? 'left' : 'right', k: Math.sin(q * Math.PI) };
}

// The beat ring as a frame around a held thing: how far out it sits at beat phase 0..1.
export const frameInset = (phase, max) => max * (1 - clamp01(phase));

// ---- layouts -----------------------------------------------------------------------
// The panel the drag scenes use: the game's own panel. Guard only: if a layout ever leaves the
// panel narrower than 300 px (the old 1x drop on narrow phones), widen it to the screen.
export function dragPanel(L) {
  if (L.panelW >= 300) return { x: L.panelX, y: L.panelY, w: L.panelW, h: L.panelH };
  const W = Math.min(L.cssW - 12, 400);
  return { x: Math.round((L.cssW - W) / 2), y: L.panelY, w: W, h: L.panelH };
}

// The Brainstorm: the note up top in the middle, shredder bottom-left, pinboard bottom-right.
export function layoutConcept(panel) {
  const pad = 10, ring = 26;
  const noteW = Math.min(250, panel.w - pad * 2 - ring * 2);
  const noteH = Math.min(156, Math.max(110, Math.round(panel.h * 0.34)));
  const rest = { x: panel.x + panel.w / 2, y: panel.y + pad + ring + noteH / 2 };
  const top = rest.y + noteH / 2 + ring + 14;
  const bottom = panel.y + panel.h - pad;
  const tH = Math.max(110, Math.min(200, bottom - top));
  const tW = Math.max(110, Math.min(170, Math.floor((panel.w - pad * 3) / 2)));
  const ty = bottom - tH;
  return {
    note: { w: noteW, h: noteH },
    rest,
    shred: { x: panel.x + pad, y: ty, w: tW, h: tH },
    board: { x: panel.x + panel.w - pad - tW, y: ty, w: tW, h: tH },
    pipsY: rest.y + noteH / 2 + ring - 4,
    popup: { x: rest.x, y: rest.y },
  };
}

// Where the n-th pinned note sits on the board's cork (a centre point and a small lean).
export function pinSlot(i, cork, size = { w: 30, h: 26 }) {
  const cols = Math.max(1, Math.floor((cork.w - 8) / (size.w + 6)));
  const rows = Math.max(1, Math.floor((cork.h - 8) / (size.h + 8)));
  const per = cols * rows;
  const layer = Math.floor(i / per), k = i % per;
  const c = k % cols, r = Math.floor(k / cols);
  const gx = (cork.w - cols * size.w) / (cols + 1), gy = (cork.h - rows * size.h) / (rows + 1);
  const jx = ((i * 37) % 7) - 3, jy = ((i * 53) % 5) - 2;
  return {
    x: cork.x + gx + c * (size.w + gx) + size.w / 2 + jx + layer * 7,
    y: cork.y + gy + r * (size.h + gy) + size.h / 2 + jy + layer * 5,
    rot: (((i * 29) % 9) - 4) * 0.035,
  };
}

// Construction's tray: a heading, then n tiles in a row, or n paper strips stacked.
export function layoutTray(panel, kind, n = 3) {
  const pad = 10, gap = 10, top = panel.y + 40;
  const items = [];
  if (kind === 'strips') {
    const ih = Math.max(56, Math.min(72, Math.floor((panel.h - 40 - 40 - gap * (n - 1)) / n)));
    for (let i = 0; i < n; i++) items.push({ x: panel.x + pad, y: top + i * (ih + gap), w: panel.w - pad * 2, h: ih });
  } else {
    const iw = Math.floor((panel.w - pad * 2 - gap * (n - 1)) / n);
    const ih = Math.min(148, Math.max(120, Math.floor(panel.h * 0.34)));
    for (let i = 0; i < n; i++) items.push({ x: panel.x + pad + i * (iw + gap), y: top, w: iw, h: ih });
  }
  const last = items[items.length - 1];
  return { heading: { x: panel.x + panel.w / 2, y: panel.y + 12 }, items, promptY: last.y + last.h + 12 };
}

// Where each step's piece goes on the card, in card pixels (160 x 112).
export const CARD_SLOTS = {
  bg: { x: 0, y: 0, w: 160, h: 112 },
  pic: { x: 40, y: 12, w: 80, h: 60 },
  line: { x: 10, y: 76, w: 140, h: 28 },
  finish: { x: 0, y: 0, w: 160, h: 112, frame: true },
};
export function slotRect(step, card) {
  const s = CARD_SLOTS[step] || CARD_SLOTS.bg, k = card.w / 160;
  return { x: card.x + s.x * k, y: card.y + s.y * k, w: s.w * k, h: s.h * k, frame: !!s.frame };
}

// The card in the top view: under the boss's row (36 view px), at the biggest whole-number
// scale that fits the view, centred. Works with a fractional view scale too.
export const CARD_VIEW = { x: 16, y: 44 };
export const BOSS_ROW = 36;
export function cardRectFor(L) {
  const top = BOSS_ROW * L.S;
  const k = Math.max(1, Math.min(Math.floor((L.viewW - 8) / 160), Math.floor((L.viewH - top - 2) / 112)));
  const w = 160 * k, h = 112 * k;
  return {
    x: Math.round(L.viewX + (L.viewW - w) / 2),
    y: Math.round(L.viewY + top + Math.max(0, (L.viewH - top - h) / 2)),
    w, h, scale: k,
  };
}

// A card-pixel rect (from the card renderer's layout) -> CSS px on the drawn card.
export function cardPxToCss(r, card) {
  const k = card.w / 160;
  return { x: card.x + r.x * k, y: card.y + r.y * k, w: r.w * k, h: r.h * k, frame: !!r.frame };
}

export function union(a, b) {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

// Keyboard focus moving through n items (clamped).
export const stepFocus = (i, d, n) => clamp(i + d, 0, n - 1);
