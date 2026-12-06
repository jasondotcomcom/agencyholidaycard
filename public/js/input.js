// Pointer + keyboard. Turns raw events into: button presses, taps, a virtual stick,
// left/right swipes, and held/pressed keys. Times are captured on the audio clock
// at the moment the event arrives.
import { audio } from './audio.js';
import { hitButton, ui } from './render.js';
import { dirFrom } from './logic.js';

const DEAD = 12;       // CSS px before a touch becomes a drag
const SWIPE = 44;      // CSS px of horizontal travel for a swipe
const TAP_MS = 450;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'use', Enter: 'use', NumpadEnter: 'use',
  // Number keys (the Hanukkah game's five hops). Never held, never walk.
  Digit1: 'n1', Digit2: 'n2', Digit3: 'n3', Digit4: 'n4', Digit5: 'n5',
  Numpad1: 'n1', Numpad2: 'n2', Numpad3: 'n3', Numpad4: 'n4', Numpad5: 'n5',
};

export const input = {
  handler: null,           // the current scene: onButton, onDown, onMove, onUp, onTap, onSwipe, onKey
  firstGesture: null,      // called once, inside the first user gesture
  held: [],                // movement keys, most recent last
  ptr: null,               // the active pointer
  stick: null,             // 'up' | 'down' | 'left' | 'right' | null
  enabled: true,

  attach(canvas) {
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const gesture = () => {
      if (this.firstGesture) { const f = this.firstGesture; this.firstGesture = null; f(); }
    };
    canvas.addEventListener('pointerdown', (e) => {
      audio.poke();
      const t = audio.tapTime();
      e.preventDefault();
      gesture();
      if (this.ptr) return; // one finger at a time
      const p = pos(e);
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this.ptr = { id: e.pointerId, start: p, last: p, t0: performance.now(), dragging: false, swiped: false, button: null };
      const b = hitButton(p);
      if (b && b.enabled) {
        this.ptr.button = b.id;
        ui.pressed = b.id;
        this.call('onButton', b.id, t, p);
        return;
      }
      this.call('onDown', p, t);
    }, { passive: false });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.ptr || e.pointerId !== this.ptr.id) return;
      const t = audio.tapTime();
      const p = pos(e);
      this.ptr.last = p;
      if (this.ptr.button) return;
      this.call('onMove', p, t, this.ptr.start);
      const dx = p.x - this.ptr.start.x, dy = p.y - this.ptr.start.y;
      if (!this.ptr.dragging && Math.hypot(dx, dy) > DEAD) this.ptr.dragging = true;
      if (this.ptr.dragging) {
        this.stick = Math.hypot(dx, dy) > DEAD ? dirFrom(dx, dy) : null;
        if (!this.ptr.swiped && Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.3) {
          this.ptr.swiped = true;
          this.call('onSwipe', dx < 0 ? 'left' : 'right', t, this.ptr.start);
        }
      }
    });

    const up = (e) => {
      if (!this.ptr || e.pointerId !== this.ptr.id) return;
      const p = this.ptr;
      this.ptr = null; this.stick = null; ui.pressed = null;
      if (p.button) return;
      if (!p.dragging && performance.now() - p.t0 < TAP_MS) this.call('onTap', p.start, audio.tapTime());
      this.call('onUp', p.last, audio.tapTime(), p.start);
    };
    // Nothing the finger does on the game may scroll, bounce or zoom the page (touch-action: none in the CSS too).
    canvas.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    window.addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT') return;
      const k = KEYMAP[e.code] || KEYMAP[e.key];
      if (!k) return;
      const t = audio.tapTime();
      e.preventDefault();
      gesture();
      if (k === 'use' || k[0] === 'n') { if (!e.repeat) this.call('onKey', k, t); return; }
      if (!this.held.includes(k)) this.held.push(k);
      if (!e.repeat) this.call('onKey', k, t);
      else this.call('onKeyRepeat', k, t);   // a held key repeating (the Hanukkah game steps one spot each)
    });
    window.addEventListener('keyup', (e) => {
      const k = KEYMAP[e.code] || KEYMAP[e.key];
      if (k) this.held = this.held.filter((h) => h !== k);
    });
    window.addEventListener('blur', () => { this.held = []; });
    // iOS: no pinch zoom.
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  },

  call(name, ...args) {
    if (!this.enabled) return;
    const h = this.handler;
    if (h && h[name]) h[name](...args);
  },

  // Direction the player is asking to walk: keys first, then the touch stick.
  moveDir() {
    if (this.held.length) return this.held[this.held.length - 1];
    return this.stick;
  },
  release() { this.ptr = null; this.stick = null; this.held = []; ui.pressed = null; },
};
