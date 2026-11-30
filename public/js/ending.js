// The ending: one quiet scene. The bullpen after hours, lit by the holiday lights, everyone
// standing round the tree, snow past the windows. COPY.ending one line at a time. No jokes, no
// input but tap to go on. After the last line: the card.
import { COPY } from '../data/copy.js';
import * as ART from '../data/art.js';
import { ROOM as BULLPEN } from '../data/rooms/bullpen.js';
import { audio } from './audio.js';
import { screen, VIEW_W, VIEW_H, C, spriteCv, presentView, reducedMotion } from './render.js';
import { roomCanvas, drawLightsOut } from './room.js';

const T = ART.TILE || 16;
// Everyone together in the middle of the floor, facing us, like a team photo.
const SPOTS = [[3, 5, 'down'], [4, 5, 'down'], [5, 5, 'down'], [6, 5, 'down'], [7, 5, 'down'], [8, 5, 'down']];

export class EndingScene {
  constructor(game) {
    this.game = game;
    this.name = 'ending';
    this.bg = null;
    this.flakes = Array.from({ length: 18 }, (_, i) => ({ x: (i * 37) % 160, y: (i * 53) % 40, s: 6 + (i % 4) * 2 }));
    this.done = false;
  }

  enter() {
    audio.setMode('walk');
    for (const L of ['concept', 'construction', 'consensus']) audio.unlockLayer(L);
    this.bg = roomCanvas(BULLPEN);
    // Windows to let the snow show through.
    this.windows = [];
    BULLPEN.map.forEach((row, y) => [...row].forEach((ch, x) => {
      if (BULLPEN.legend[ch] && BULLPEN.legend[ch].tile === 'window') this.windows.push([x * T + 2, y * T + 2, T - 4, T - 4]);
    }));
    // Everyone: the party and the bench, all six.
    const st = this.game.state;
    const who = [...st.party, ...st.bench];
    for (const j of ART.JOBS) if (!who.includes(j)) who.push(j);
    this.people = who.slice(0, SPOTS.length).map((id, i) => ({ id, x: SPOTS[i][0], y: SPOTS[i][1], dir: SPOTS[i][2] }));
    this.game.dialogue.open(COPY.ending, { onDone: () => this.finish() });
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.game.startCard();
  }

  update(dt) {
    this.game.dialogue.update(dt);
    if (reducedMotion()) return;
    for (const f of this.flakes) { f.y += f.s * dt; f.x += Math.sin(f.y / 6) * dt * 2; if (f.y > 40) f.y -= 40; }
  }

  draw(now) {
    const { ctx, L } = screen;
    const v = screen.vctx;
    v.fillStyle = C.ink; v.fillRect(0, 0, VIEW_W, VIEW_H);
    v.drawImage(this.bg, 0, 0);
    // Snow past the windows.
    v.fillStyle = '#ffffff';
    for (const [wx, wy, ww, wh] of this.windows) {
      for (const f of this.flakes) {
        const fx = wx + (f.x % ww), fy = wy + (f.y % wh);
        v.fillRect(Math.round(fx), Math.round(fy), 1, 1);
      }
    }
    drawLightsOut(v, BULLPEN, now);
    const ents = this.people.slice().sort((a, b) => a.y - b.y);
    for (const p of ents) {
      const cv = spriteCv(p.id, p.dir, 0);
      v.drawImage(cv, p.x * T, p.y * T - (cv.height - T));
    }
    presentView();
    const pad = 8;
    this.game.dialogue.draw(ctx, L.panelX + pad, L.panelY + pad + 20, L.panelW - pad * 2, Math.min(176, Math.floor(L.panelH * 0.45)), now);
  }

  onTap() { this.game.dialogue.advance(); }
  onKey(k) { if (k === 'use') this.game.dialogue.advance(); }
}
