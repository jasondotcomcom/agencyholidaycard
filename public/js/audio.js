// Web Audio engine: look-ahead scheduler on the audio clock, synth voices, drums, stingers.
import { SONG } from '../data/song.js';
import { Sequencer, buildNoteMap, midiToHz } from './logic.js';

// ---- tuning knobs, all in one place -------------------------------------------
// Seconds subtracted from a tap's audio time to make up for touch/output latency.
export const TAP_LATENCY = 0.03;
const LOOKAHEAD = 0.12;    // schedule this far ahead (s)
const TICK_MS = 25;        // scheduler timer
const MASTER = 0.5;
const VOICE = 0.32;        // peak level of a tone note at track vol 1
const DUCK = 0.45;         // lead level while a stinger plays

const TOTAL = SONG.stepsPerBar * SONG.bars;
// A resume asked for inside a gesture that has not got the context running after this long
// (or that was refused) means the context is stuck (iOS 'interrupted'): build a fresh one.
const STUCK_S = 1.0;

const pageHidden = () => typeof document !== 'undefined' && !!document.hidden;

// ---- play with the iPhone ringer switch on silent --------------------------------
// iOS files Web Audio under "ambient" sound, which the silent switch mutes and the volume
// buttons can't bring back. Asking for "playback" (music/video) makes the game play like a video.
// Newer Safari: navigator.audioSession. Older: a looping silent <audio> element started in a tap
// moves the page into playback, and Web Audio follows it.
let keepAlive = null;
function silentWavUrl() {
  const rate = 8000, n = rate / 2;           // half a second of silence, 8-bit mono
  const buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true);
  v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
function ignoreSilentSwitch() {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return;
  try {
    if (navigator.audioSession) {
      if (navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
      return;
    }
  } catch (e) { /* fall through to the old way */ }
  const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!iOS) return;
  try {
    if (!keepAlive) {
      keepAlive = document.createElement('audio');
      keepAlive.setAttribute('x-webkit-airplay', 'deny');
      keepAlive.preload = 'auto';
      keepAlive.loop = true;
      keepAlive.playsInline = true;
      keepAlive.src = silentWavUrl();
    }
    if (keepAlive.paused && !pageHidden()) {
      const p = keepAlive.play();
      if (p && p.catch) p.catch(() => {});
    }
  } catch (e) { /* ignore */ }
}
function releaseSilentSwitch() {
  try { if (keepAlive && !keepAlive.paused) keepAlive.pause(); } catch (e) { /* ignore */ }
}

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.seq = null;
    this.running = false;
    this.muted = false;
    this.layers = new Set();
    this.timer = null;
    this.maps = new Map();
    this.chipMaps = new Map();   // a chip voice's own notes -> step map, built the first time it plays
    this.stats = {
      steps: 0, notes: 0, layerNotes: {}, stingers: [], errors: 0, lastError: null, unlocks: [],
      // Audio recovery: notes actually sent to the context, notes that would have been in the past,
      // wakes, timer restarts, context rebuilds, last context state seen.
      sounded: 0, late: 0, wakes: 0, timerStarts: 0, rebuilds: 0, ctxState: null,
    };
    this.resumeAskedAt = 0;   // game time of the last in-gesture resume() still waiting
    this.resumeFailed = false; // the last resume() was refused
    this.t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    this.buildMaps();
  }

  // Tone tracks -> per-mode step maps, built once.
  buildMaps() {
    const add = (t) => {
      if (t.kind !== 'tone') return;
      const sets = Array.isArray(t.notes) ? { walk: t.notes, battle: t.notes } : t.notes;
      const m = {};
      for (const mode of Object.keys(SONG.modes)) m[mode] = buildNoteMap(sets[mode] || sets.walk || Object.values(sets)[0], TOTAL);
      this.maps.set(t, m);
    };
    SONG.base.forEach(add);
    Object.values(SONG.layers).forEach((L) => L.tracks.forEach(add));
  }

  // The audio clock (falls back to a wall clock when there's no Web Audio).
  // The game clock. It is a wall clock that never stops, so beats, rings and tap judging keep
  // working even when the browser has the audio context suspended (iOS, embedded frames).
  // Notes are scheduled by converting this clock to audio time with toCtx().
  now() {
    return ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - this.t0) / 1000;
  }
  audioRunning() { return !!this.ctx && this.ctx.state === 'running'; }
  // Keep the offset between the game clock and the audio clock. currentTime moves in small steps,
  // so the true offset is the smallest one seen lately; a big jump means audio stopped and restarted.
  measure() {
    if (!this.audioRunning()) return false;
    const m = this.now() - this.ctx.currentTime;
    if (this.off === undefined || Math.abs(m - this.off) > 0.1) this.off = m;
    else this.off = Math.min(this.off + 0.0002, m);
    return true;
  }
  toCtx(t) { return t - (this.off || 0); }
  // Call on any touch: if the browser put audio to sleep, wake it (inside the gesture).
  poke() { if (this.ctx) this.unlock(); }
  // Time of a tap captured right now, latency taken off.
  tapTime() { return this.now() - TAP_LATENCY; }

  // Call from inside every user gesture. Safe to call again and again: makes the context,
  // replaces it if it is stuck, resumes it inside the gesture, and restarts the song's timer.
  unlock() {
    ignoreSilentSwitch();
    if (this.ctx && this.ctx.state !== 'running' && this.stuck()) this.rebuild();
    if (!this.ctx) this.makeContext();
    if (this.ctx && this.ctx.state !== 'running') {
      // iOS: resume and push one silent buffer through inside the gesture.
      this.askResume(true);
      try {
        const b = this.ctx.createBuffer(1, 1, 22050);
        const s = this.ctx.createBufferSource();
        s.buffer = b; s.connect(this.ctx.destination); s.start(0);
      } catch (e) { /* ignore */ }
    }
    this.wake();
    return !!this.ctx;
  }

  makeContext() {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    try {
      const c = new AC({ latencyHint: 'interactive' });
      this.ctx = c;
      this.off = undefined;
      this.resumeAskedAt = 0; this.resumeFailed = false;
      this.buildGraph();
      c.onstatechange = () => this.onState(c);
      this.stats.ctxState = c.state;
    } catch (e) { this.fail(e); this.ctx = null; }
  }
  // A context that will not come back: close it and start a fresh one. Everything that lives on
  // the graph (buses, compressor, waves, noise, mute level) is made again by buildGraph(); song
  // position, mode and layers live on the sequencer and the engine, so they carry over.
  rebuild() {
    const old = this.ctx;
    this.ctx = null;
    if (old) {
      old.onstatechange = null;
      try { if (old.state !== 'closed') old.close().catch(() => {}); } catch (e) { /* ignore */ }
    }
    this.stats.rebuilds++;
    this.makeContext();
  }
  // In a gesture: has an earlier in-gesture resume failed, or hung for too long?
  stuck() {
    const c = this.ctx;
    if (!c) return false;
    if (c.state === 'closed') return true;
    return this.resumeFailed || (this.resumeAskedAt > 0 && this.now() - this.resumeAskedAt > STUCK_S);
  }
  askResume(inGesture) {
    const c = this.ctx;
    if (!c || c.state === 'running' || c.state === 'closed') return;
    if (inGesture && !this.resumeAskedAt) this.resumeAskedAt = this.now();
    let p;
    try { p = c.resume(); } catch (e) { p = Promise.reject(e); }
    if (p && p.then) {
      p.then(() => { if (c === this.ctx) this.onState(c); },
        () => { if (c === this.ctx && inGesture) this.resumeFailed = true; });
    }
  }
  onState(c) {
    if (c !== this.ctx) return;
    this.stats.ctxState = c.state;
    if (c.state !== 'running') return; // suspended / interrupted: noted; a gesture or wake() brings it back
    this.resumeAskedAt = 0; this.resumeFailed = false;
    this.off = undefined; // the audio clock restarted; measure the offset afresh
    if (this.running && this.seq && !pageHidden()) {
      this.seq.resync(this.now());
      if (!this.timer) this.startTimer();
    }
  }

  // Bring the song back after the page was hidden, the app switched, or the system took audio.
  // Idempotent, needs no promise to settle: restarts the timer, asks the context to resume,
  // and the scheduler resyncs to the game clock on its next tick (and again when the context runs).
  wake() {
    if (!this.running || !this.seq || pageHidden()) return;
    this.stats.wakes++;
    if (!this.timer) { this.seq.resync(this.now()); this.startTimer(); }
    if (this.ctx && this.ctx.state !== 'running') this.askResume(false);
  }

  buildGraph() {
    const c = this.ctx;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 8; this.comp.ratio.value = 12;
    this.comp.attack.value = 0.003; this.comp.release.value = 0.2;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : MASTER;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.songBus = c.createGain(); this.songBus.connect(this.master);
    this.stingBus = c.createGain(); this.stingBus.connect(this.master);
    this.leadBus = c.createGain(); this.leadBus.connect(this.songBus);
    // Pulse waves with real duty cycles.
    this.waves = {};
    for (const [name, duty] of [['pulse12', 0.125], ['pulse25', 0.25], ['pulse50', 0.5]]) {
      const N = 48, real = new Float32Array(N), imag = new Float32Array(N);
      for (let n = 1; n < N; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
      this.waves[name] = c.createPeriodicWave(real, imag);
    }
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  // Start the song (walk mode by default). Idempotent.
  start(mode = 'walk') {
    if (this.running) { this.setMode(mode); return; }
    this.seq = new Sequencer(SONG, this.now() + 0.08, mode);
    this.running = true;
    this.startTimer();
    this.bindPage();
  }
  // Page lifecycle. iOS does not always send visibilitychange on an app switch, so pagehide/
  // pageshow and focus are listened to as well. Hidden: stop sound. Back: wake().
  bindPage() {
    if (typeof window === 'undefined' || typeof document === 'undefined' || this.visBound) return;
    this.visBound = true;
    document.addEventListener('visibilitychange', () => (document.hidden ? this.pause() : this.wake()));
    window.addEventListener('pagehide', () => this.pause());
    window.addEventListener('pageshow', () => this.wake());
    window.addEventListener('focus', () => this.wake());
  }
  startTimer() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.stats.timerStarts++;
    this.tick();
  }
  pause() {
    clearInterval(this.timer); this.timer = null;
    releaseSilentSwitch();
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }
  resume() { this.wake(); }

  tick() {
    if (!this.seq) return;
    try {
      const now = this.now();
      this.audible = this.measure();
      this.seq.resync(now);
      this.seq.advance(now + LOOKAHEAD, (pos, time, mode) => this.playStep(pos, time, mode));
      this.stats.steps = this.seq.steps;
    } catch (e) { this.fail(e); }
  }

  fail(e) { this.stats.errors++; this.stats.lastError = String(e && e.stack || e); }

  activeTracks() {
    const out = SONG.base.map((t) => ({ t, layer: null }));
    for (const name of this.layers) for (const t of SONG.layers[name].tracks) out.push({ t, layer: name });
    return out;
  }

  playStep(pos, gameTime, mode) {
    const sd = this.seq.stepDur(mode);
    const sound = this.audible;
    const want = this.toCtx(gameTime);
    const time = Math.max(want, sound ? this.ctx.currentTime : 0);
    // The handheld (HUNGRY HUNGRY HANUKKAH): only the chip's voices are heard, each one track as a pulse wave.
    // The song keeps its place.
    const chip = this.chip;
    if (chip) {
      for (const v of chip) {
        // a voice is one of the song's tracks (`track`), its own line (`notes`, [midi | null, steps] adding up to
        // the song's length), or its own drums (`drums`: { kick: [steps in a bar], ... })
        if (v.drums) {
          const s = pos % SONG.stepsPerBar;
          // `bars: [every, which]`: only in that bar of every so many (fills, and the crash that opens a phrase)
          if (v.bars && Math.floor(pos / SONG.stepsPerBar) % v.bars[0] !== v.bars[1]) continue;
          if (sound) for (const [kind, steps] of Object.entries(v.drums)) if (steps.includes(s)) this.drum(kind, time, v.vol, this.songBus);
          continue;
        }
        let n = null;
        if (v.notes) {
          if (!this.chipMaps.has(v.notes)) this.chipMaps.set(v.notes, buildNoteMap(v.notes, TOTAL));
          n = this.chipMaps.get(v.notes)[pos];
        } else { const t = SONG.base.find((x) => x.id === v.track); n = t && this.maps.get(t)[mode][pos]; }
        if (n && sound) this.tone(v.wave, n[0] + (v.up || 0), time, Math.max(0.03, n[1] * sd * v.cut), v.vol, this.songBus);
      }
      return;
    }
    for (const { t, layer } of this.activeTracks()) {
      if (t.kind === 'tone') {
        const n = this.maps.get(t)[mode][pos];
        if (!n) continue;
        this.stats.notes++;
        if (layer) this.stats.layerNotes[layer] = (this.stats.layerNotes[layer] || 0) + 1;
        if (sound) {
          this.stats.sounded++;
          if (want < this.ctx.currentTime - 0.005) this.stats.late++;
          this.tone(t.wave, n[0], time, n[1] * sd * 0.92, t.vol, t.id === 'lead' ? this.leadBus : this.songBus);
        }
      } else if (t.kind === 'drums') {
        const pat = t.pattern[mode] || t.pattern.walk;
        const s = pos % SONG.stepsPerBar;
        for (const [kind, steps] of Object.entries(pat)) {
          if (!steps.includes(s)) continue;
          if (layer) this.stats.layerNotes[layer] = (this.stats.layerNotes[layer] || 0) + 1;
          if (sound) this.drum(kind, time, t.vol, this.songBus);
        }
      }
    }
  }

  // ---- voices -------------------------------------------------------------------
  osc(wave) {
    const o = this.ctx.createOscillator();
    if (this.waves[wave]) o.setPeriodicWave(this.waves[wave]);
    else o.type = { triangle: 'triangle', sine: 'sine', saw: 'sawtooth', square: 'square' }[wave] || 'square';
    return o;
  }
  tone(wave, midi, t, dur, vol, dest) {
    const c = this.ctx;
    const o = this.osc(wave), g = c.createGain();
    const peak = vol * VOICE * (wave === 'saw' ? 0.7 : 1);
    const rel = Math.min(0.04, dur * 0.35), att = 0.005;
    o.frequency.setValueAtTime(midiToHz(midi), t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.setValueAtTime(peak, Math.max(t + att, t + dur - rel));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noiseHit(t, dur, vol, type, freq, q, dest) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  sweep(t, f0, f1, dur, vol, dest, wave = 'sine') {
    const c = this.ctx;
    const o = this.osc(wave), g = c.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  drum(kind, t, vol, dest) {
    const v = vol;
    switch (kind) {
      case 'kick': this.sweep(t, 150, 42, 0.2, 0.9 * v, dest); break;
      // The big kit, for HUNGRY HUNGRY HANUKKAH (Jason, 8 Dec: "way more impactful drums"). Each is layered: a long
      // low body, a hard front edge, and noise, so it hits on a phone speaker as well as in headphones.
      case 'boom':
        this.sweep(t, 210, 36, 0.36, 1.25 * v, dest);                                   // the body, long and low
        this.sweep(t, 420, 70, 0.06, 0.5 * v, dest, 'square');                          // the punch a phone can play
        this.noiseHit(t, 0.07, 0.5 * v, 'lowpass', 260, 0, dest);                       // the thump
        break;
      case 'crack':
        this.noiseHit(t, 0.22, 0.85 * v, 'bandpass', 1900, 0.7, dest);                  // the body of the snare
        this.noiseHit(t, 0.12, 0.45 * v, 'highpass', 5200, 0, dest);                    // the snap
        this.sweep(t, 340, 170, 0.12, 0.55 * v, dest, 'triangle');                      // the drum under it
        break;
      case 'crash':
        this.noiseHit(t, 1.1, 0.5 * v, 'highpass', 4200, 0, dest);
        this.noiseHit(t, 0.5, 0.3 * v, 'bandpass', 8200, 1.5, dest);
        break;
      case 'bigtom': this.sweep(t, 190, 62, 0.32, 1.0 * v, dest); this.noiseHit(t, 0.04, 0.25 * v, 'lowpass', 600, 0, dest); break;
      case 'snare': this.noiseHit(t, 0.13, 0.5 * v, 'highpass', 1200, 0, dest); this.sweep(t, 220, 160, 0.07, 0.25 * v, dest, 'triangle'); break;
      case 'hat': this.noiseHit(t, 0.035, 0.22 * v, 'highpass', 7500, 0, dest); break;
      case 'bell': this.noiseHit(t, 0.05, 0.25 * v, 'bandpass', 9000, 4, dest); this.sweep(t, 2640, 2600, 0.09, 0.08 * v, dest, 'pulse50'); break;
      case 'clap':
        for (const o of [0, 0.011, 0.022]) this.noiseHit(t + o, 0.06 + o, 0.4 * v, 'bandpass', 1400, 1.2, dest);
        break;
      case 'tom': this.sweep(t, 210, 85, 0.22, 0.7 * v, dest); break;
      default: break;
    }
  }

  // ---- modes, layers, stingers -------------------------------------------------
  // Switches on the next bar line, keeping the place in the song.
  setMode(mode) { if (this.seq) this.seq.setMode(mode); }
  get mode() { return this.seq ? (this.seq.pending || this.seq.mode) : 'walk'; }

  unlockLayer(name) {
    if (!SONG.layers[name] || this.layers.has(name)) return;
    this.layers.add(name);
    this.stats.unlocks.push({ name, time: this.now() });
  }

  stingerLength(id) {
    const s = SONG.stingers[id];
    if (!s) return 0;
    const sd = 60 / s.bpm / 4;
    return Math.max(...s.tracks.map((tr) => tr.notes.reduce((a, [, l]) => a + l, 0))) * sd;
  }

  // One-shot. 'victory' silences the song until it's done; the rest duck the lead.
  stinger(id) {
    const s = SONG.stingers[id];
    if (!s) return 0;
    const len = this.stingerLength(id);
    this.stats.stingers.push({ id, time: this.now() });
    if (!this.audioRunning()) { if (id === 'victory') this.songSilentUntil = this.now() + len + 0.1; return len; }
    const c = this.ctx, t = c.currentTime + 0.02, sd = 60 / s.bpm / 4;
    for (const tr of s.tracks) {
      let at = t;
      for (const [m, l] of tr.notes) {
        if (m !== null) this.tone(tr.wave, m, at, l * sd * 0.92, tr.vol, this.stingBus);
        at += l * sd;
      }
    }
    const bus = id === 'victory' ? this.songBus.gain : this.leadBus.gain;
    const low = id === 'victory' ? 0 : DUCK;
    bus.cancelScheduledValues(c.currentTime);
    bus.setValueAtTime(bus.value, c.currentTime);
    bus.linearRampToValueAtTime(low, t);
    bus.setValueAtTime(low, t + len);
    bus.linearRampToValueAtTime(1, t + len + 0.15);
    if (id === 'victory') this.songSilentUntil = this.now() + len + 0.1;
    return len;
  }
  // The handheld's sound chip: setChip([{ track, wave, up, cut, vol }, ...]) plays only those tracks, each as its
  // own voice; setChip(null) brings the song back.
  setChip(voices) { this.chip = voices ? [].concat(voices) : null; }
  // A short beep (HHH.beeps entry: { bpm, wave, vol, notes: [[midi, steps]] }), moved up `shift` semitones.
  // Played over everything, no ducking. at: game time to start (default now).
  beep(def, shift = 0, at = null) {
    if (!def || !def.notes) return 0;
    const sd = 60 / def.bpm / 4;
    const len = def.notes.reduce((a, [, l]) => a + l, 0) * sd;
    this.stats.beeps = (this.stats.beeps || 0) + 1;
    if (!this.audioRunning()) return len;
    this.measure();
    let t = Math.max(this.ctx.currentTime + 0.005, at === null ? 0 : this.toCtx(at));
    for (const [m, l] of def.notes) {
      if (m !== null) this.tone(def.wave, m + shift, t, l * sd * 0.85, def.vol, this.stingBus);
      t += l * sd;
    }
    return len;
  }
  // A fanfare, right now, over everything: { bpm, tracks: [{ wave, vol, cut, notes: [[midi | null, steps]] }],
  // drums: [[step, kind]], drumVol }, four steps to a beat, every note moved up `shift` semitones. Returns its length.
  fanfare(def, shift = 0) {
    const sd = 60 / def.bpm / 4;
    const len = Math.max(...def.tracks.map((tr) => tr.notes.reduce((a, [, l]) => a + l, 0))) * sd;
    this.stats.fanfares = (this.stats.fanfares || 0) + 1;
    if (!this.audioRunning()) return len;
    this.measure();
    const t0 = this.ctx.currentTime + 0.02;
    for (const tr of def.tracks) {
      let s = 0;
      for (const [m, l] of tr.notes) {
        if (m !== null) this.tone(tr.wave, m + shift, t0 + s * sd, Math.max(0.03, l * sd * (tr.cut || 0.9)), tr.vol, this.stingBus);
        s += l;
      }
    }
    for (const [step, kind] of def.drums || []) this.drum(kind, t0 + step * sd, def.drumVol || 0.4, this.stingBus);
    return len;
  }
  // One drum hit right now, over everything (the crash when a candle lights).
  hit(kind, vol = 0.3) {
    this.stats.hits = (this.stats.hits || 0) + 1;
    if (!this.audioRunning()) return;
    this.measure();
    this.drum(kind, this.ctx.currentTime + 0.005, vol, this.stingBus);
  }
  // Test hook: the scheduler and context as they are now.
  health() {
    return {
      running: this.running, timer: !!this.timer, ctx: this.ctx ? this.ctx.state : null,
      muted: this.muted, master: this.master ? this.master.gain.value : null,
      mode: this.mode, layers: [...this.layers], chip: !!this.chip, ...this.stats,
    };
  }
  songSilent() { return (this.songSilentUntil || 0) > this.now(); }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : MASTER, this.ctx.currentTime, 0.02);
  }

  // ---- beat clock for the game --------------------------------------------------
  // { prev:{i,t}, next:{i,t} } around audio time t.
  beats(t = this.now()) {
    if (!this.seq) {
      const bd = 60 / SONG.modes.walk.bpm, i = Math.floor(t / bd);
      return { prev: { i, t: i * bd }, next: { i: i + 1, t: (i + 1) * bd } };
    }
    return this.seq.around(t);
  }
  nearestBeat(t = this.now()) {
    const { prev, next } = this.beats(t);
    return next.t - t < t - prev.t ? next : prev;
  }
  // Signed distance (s) of audio time t from its nearest beat.
  offsetFromBeat(t) { return t - this.nearestBeat(t).t; }
  // 0 just after a beat .. 1 at the next beat.
  phase(t = this.now()) {
    const { prev, next } = this.beats(t);
    return Math.min(1, Math.max(0, (t - prev.t) / (next.t - prev.t)));
  }
  beatIndex(t = this.now()) { return this.beats(t).prev.i; }
  beatDur() { return this.seq ? this.seq.beatDur() : 60 / SONG.modes.walk.bpm; }
}

export const audio = new AudioEngine();
