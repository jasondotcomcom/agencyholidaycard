// The title screen. One tap starts the song and goes straight to the room.
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { screen, VIEW_W, VIEW_H, C, text, fitText, spriteCv, iconCv, presentView } from './render.js';

// A quiet snowy view with the six jobs standing about.
function snowView(v, now) {
  v.fillStyle = C.navy; v.fillRect(0, 0, VIEW_W, VIEW_H);
  v.fillStyle = C.slate; v.fillRect(0, 124, VIEW_W, VIEW_H - 124);
  const flake = iconCv('snowflake');
  for (let i = 0; i < 9; i++) {
    const x = (i * 53 + Math.sin(now * 0.8 + i) * 10) % VIEW_W;
    const y = ((now * (10 + (i % 3) * 4) + i * 37) % (VIEW_H + 16)) - 16;
    if (flake) { v.globalAlpha = 0.5; v.drawImage(flake, Math.round(x), Math.round(y)); v.globalAlpha = 1; }
  }
  ART.JOBS.forEach((id, i) => {
    { const cv = spriteCv(id, 'down', Math.floor(now * 1.6 + i * 0.37) % 2); v.drawImage(cv, 18 + i * 28, 122 - cv.height); }
  });
}

export class TitleScene {
  constructor(game) { this.game = game; this.name = 'title'; this.gone = false; }
  enter() {}
  update() {}
  draw(now) {
    const { ctx, L } = screen;
    snowView(screen.vctx, now);
    presentView();
    // Title and opening lines share the space above the sprites (their heads are at view y 98).
    const top = L.viewY + 8 * L.S, bottom = L.viewY + 94 * L.S;
    const f = fitText(ctx, COPY.title, L.viewW - 32, (bottom - top) * 0.45, 30, 18, 1.15);
    let y = top;
    f.lines.forEach((ln) => { text(ctx, ln, L.viewX + L.viewW / 2, y, { px: f.px, color: C.yellow, align: 'center' }); y += f.px * 1.15; });
    y += 8;
    // The opening lines: the biggest size (16 down to 14) at which all of them fit.
    let px = 16, wrapped = [];
    for (; px >= 14; px--) {
      wrapped = COPY.opening.flatMap((ln) => fitText(ctx, ln, L.viewW - 32, 999, px, px, 1.3).lines);
      if (y + wrapped.length * px * 1.3 <= bottom) break;
    }
    px = Math.max(14, px);
    wrapped.forEach((l) => { text(ctx, l, L.viewX + L.viewW / 2, y, { px, color: C.light, align: 'center', weight: 400 }); y += px * 1.3; });
    // "Turn your sound on...": just under the picture, small, wrapping to two lines if needed.
    if (COPY.sound) {
      const sf = fitText(ctx, COPY.sound, Math.min(320, L.panelW - 32), 50, 16, 14, 1.3);
      sf.lines.forEach((l, i) => text(ctx, l, L.panelX + L.panelW / 2, L.panelY + 26 + i * sf.px * 1.3, { px: sf.px, color: C.cyan, align: 'center', weight: 400 }));
    }
    if (Math.floor(now * 1.6) % 2 === 0) text(ctx, COPY.start, L.panelX + L.panelW / 2, L.panelY + L.panelH * 0.35, { px: 20, align: 'center' });
  }
  go() { if (!this.gone) { this.gone = true; this.game.startRoom(); } }
  onTap() { this.go(); }
  onKey(k) { if (k === 'use') this.go(); }
}
