// All sound is made here with WebAudio: calls, wings, wind, water, weather and small cues.
// No recordings are used. Pitches and rhythms come from the species notes.
import { clamp } from '../util.js';

// q: tone quality. f: start and end pitch in Hz (more points bend the note). d: note length s. n: notes. gap: s between notes.
export const VOICES = {
  tern: { q: 'rasp', f: [4300, 3200], d: 0.32, n: 1, gap: 0.3 },
  ternChick: { q: 'whistle', f: [4600, 5600], d: 0.08, n: 4, gap: 0.12 },
  squeak: { q: 'whistle', f: [7400, 9200, 7000], d: 0.045, n: 5, gap: 0.08 },
  hummerChick: { q: 'whistle', f: [7600, 8400], d: 0.06, n: 3, gap: 0.2 },
  honk: { q: 'honk', f: [470, 620, 430], d: 0.25, n: 2, gap: 0.24 },
  gosling: { q: 'whistle', f: [3400, 4400, 3800], d: 0.09, n: 3, gap: 0.16 },
  osprey: { q: 'whistle', f: [2700, 3900, 3200], d: 0.13, n: 6, gap: 0.12 },
  ospreyChick: { q: 'whistle', f: [3200, 4000], d: 0.15, n: 3, gap: 0.18 },
  clack: { q: 'rattle', f: [1500, 1100], d: 0.014, n: 13, gap: 0.075 },
  storkChick: { q: 'mew', f: [1300, 2100, 1200], d: 0.4, n: 1, gap: 0.3 },
  godwit: { q: 'nasal', f: [1700, 2700, 1900], d: 0.16, n: 3, gap: 0.12 },
  godwitChick: { q: 'whistle', f: [3400, 4400], d: 0.1, n: 2, gap: 0.3 },
  cuckoo: { q: 'soft', f: [[740, 720], [585, 570]], d: 0.2, n: 2, gap: 0.24 },
  cuckooChick: { q: 'whistle', f: [5600, 7000], d: 0.05, n: 9, gap: 0.05 },
  falcon: { q: 'rasp', f: [3000, 2500], d: 0.1, n: 5, gap: 0.12 },
  falconChick: { q: 'mew', f: [2100, 3200], d: 0.5, n: 1, gap: 0.3 },
  scops: { q: 'soft', f: [1350, 1290], d: 0.3, n: 1, gap: 0.5 },
  scopsChick: { q: 'rasp', f: [5200, 4600], d: 0.2, n: 1, gap: 0.4 },
  croak: { q: 'croak', f: [420, 700, 380], d: 0.4, n: 2, gap: 0.25 },
  shearChick: { q: 'wheeze', f: [2400, 3300], d: 0.12, n: 4, gap: 0.12 },
  gull: { q: 'nasal', f: [900, 1400, 800], d: 0.34, n: 3, gap: 0.16 },
  crane: { q: 'honk', f: [620, 900, 700], d: 0.4, n: 2, gap: 0.16 },
  owl: { q: 'soft', f: [420, 380], d: 0.42, n: 2, gap: 0.35 },
  hawk: { q: 'mew', f: [2600, 1900], d: 0.6, n: 1, gap: 0.4 },
  whistle: { q: 'whistle', f: [2200, 3100, 2500], d: 0.14, n: 3, gap: 0.12 },
  warble: { q: 'whistle', f: [2600, 4100, 3000, 3700], d: 0.2, n: 4, gap: 0.05 },
  twitter: { q: 'whistle', f: [4100, 5800, 4500], d: 0.06, n: 7, gap: 0.05 },
  trill: { q: 'whistle', f: [3000, 3500], d: 0.04, n: 12, gap: 0.03 },
  jay: { q: 'rasp', f: [2300, 1900], d: 0.26, n: 3, gap: 0.14 },
  coo: { q: 'soft', f: [460, 520, 440], d: 0.4, n: 3, gap: 0.12 },
  curlew: { q: 'whistle', f: [1100, 2100], d: 0.5, n: 2, gap: 0.15 },
  mew: { q: 'mew', f: [1500, 2300, 1300], d: 0.4, n: 2, gap: 0.2 },
  chickadee: { q: 'nasal', f: [3600, 3200], d: 0.12, n: 5, gap: 0.05 },
  churr: { q: 'nasal', f: [1500, 1600], d: 0.03, n: 26, gap: 0.012 },
  hoopoe: { q: 'soft', f: [560, 540], d: 0.13, n: 3, gap: 0.1 },
  boom: { q: 'soft', f: [160, 150], d: 0.8, n: 1, gap: 0.5 },
  cackle: { q: 'nasal', f: [900, 1200], d: 0.09, n: 8, gap: 0.07 },
  growl: { q: 'croak', f: [150, 110], d: 0.7, n: 1, gap: 0.2 },
  bark: { q: 'croak', f: [420, 260], d: 0.16, n: 2, gap: 0.2 },
  hiss: { q: 'wheeze', f: [4200, 3600], d: 0.6, n: 1, gap: 0.2 },
};

export class Sound {
  constructor() { this.on = true; this.vol = 0.8; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const C = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!C) return;
    try { this.ctx = new C(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.on ? this.vol : 0;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    // A short outdoor echo
    this.echo = c.createDelay(1);
    this.echo.delayTime.value = 0.21;
    const eg = c.createGain(), ef = c.createBiquadFilter();
    eg.gain.value = 0.22;
    ef.type = 'lowpass';
    ef.frequency.value = 2600;
    this.echo.connect(ef).connect(eg).connect(this.master);
    eg.connect(this.echo);
    const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    this.beds = {};
    for (const [k, type, f, q] of [['wind', 'bandpass', 420, 0.5], ['sea', 'lowpass', 520, 0.3], ['rush', 'bandpass', 1400, 0.6], ['rain', 'highpass', 2600, 0.4], ['under', 'lowpass', 210, 0.7], ['hum', 'lowpass', 160, 1]]) {
      const g = c.createGain(), fl = c.createBiquadFilter();
      g.gain.value = 0;
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      if (k === 'hum') {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = 62;
        o.connect(fl);
        o.start();
      } else {
        const s = c.createBufferSource();
        s.buffer = b;
        s.loop = true;
        s.connect(fl);
        s.start(0, Math.random() * 2);
      }
      fl.connect(g).connect(this.master);
      this.beds[k] = { g, f: fl };
    }
  }
  mute(m) { this.on = !m; if (this.master) this.master.gain.value = m ? 0 : this.vol; }
  bed(k, v, f) {
    const b = this.beds?.[k];
    if (!b) return;
    b.g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.25);
    if (f) b.f.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.25);
  }
  /** One note. */
  note(t, q, f, d, vol, pan, out) {
    const c = this.ctx, g = c.createGain(), F = Array.isArray(f) ? f : [f, f];
    g.gain.setValueAtTime(0.0001, t);
    const at = Math.min(0.03, d * 0.25);
    g.gain.linearRampToValueAtTime(vol, t + at);
    g.gain.setValueAtTime(vol, t + d * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.03);
    let tail = g;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); tail = p; }
    tail.connect(this.master);
    if (out) tail.connect(this.echo);
    const bend = (p, k = 1) => { p.setValueAtTime(F[0] * k, t); F.slice(1).forEach((v, i) => p.linearRampToValueAtTime(v * k, t + (d * (i + 1)) / (F.length - 1))); };
    const osc = (type, k, v) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; bend(o.frequency, k); a.gain.value = v; o.connect(a).connect(g); o.start(t); o.stop(t + d + 0.06); return o; };
    const mod = (o, rate, depth) => { const m = c.createOscillator(), a = c.createGain(); m.frequency.value = rate; a.gain.value = depth; m.connect(a).connect(o.frequency); m.start(t); m.stop(t + d + 0.06); };
    const hiss = (k, q2, v) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; bend(b.frequency, k); b.Q.value = q2; a.gain.value = v; s.connect(b).connect(a).connect(g); s.start(t, Math.random()); s.stop(t + d + 0.06); };
    if (q === 'whistle') { osc('sine', 1, 0.9); osc('sine', 2, 0.07); }
    else if (q === 'soft') { osc('sine', 1, 1); osc('triangle', 1, 0.15); }
    else if (q === 'rasp') { mod(osc('sawtooth', 1, 0.3), 95, F[0] * 0.13); hiss(1, 3, 1.3); }
    else if (q === 'nasal') { mod(osc('square', 1, 0.22), 60, F[0] * 0.03); osc('sawtooth', 2, 0.16); }
    else if (q === 'honk') { mod(osc('sawtooth', 1, 0.4), 28, F[0] * 0.05); osc('square', 2, 0.14); osc('sawtooth', 3, 0.1); }
    else if (q === 'mew') { mod(osc('triangle', 1, 0.7), 34, F[0] * 0.03); osc('sawtooth', 1, 0.1); }
    else if (q === 'croak') { mod(osc('sawtooth', 1, 0.42), 42, F[0] * 0.3); hiss(2.4, 1.5, 0.5); }
    else if (q === 'wheeze') hiss(1, 5, 2.6);
    else if (q === 'rattle') { hiss(1, 6, 4); osc('square', 1, 0.25); }
  }
  call(id, vol = 0.3, pan = 0, k = 1) {
    if (!this.ctx) return 0;
    const v = VOICES[id] || VOICES.whistle;
    let t = this.ctx.currentTime + 0.02;
    for (let i = 0; i < v.n; i++) {
      const f = (Array.isArray(v.f[0]) ? v.f[i % v.f.length] : v.f).map((x) => x * k * (1 + (Math.random() - 0.5) * 0.04));
      this.note(t, v.q, f, v.d, vol * (['whistle', 'soft'].includes(v.q) ? 0.55 : 0.4), pan, true);
      t += v.d + v.gap;
    }
    return t - this.ctx.currentTime;
  }
  /** A held note for the voice lesson, d seconds long. */
  lesson(id, d, k = 1, vol = 0.3) {
    if (!this.ctx) return;
    const v = VOICES[id], f = Array.isArray(v.f[0]) ? v.f[k < 0.95 ? 1 : 0] : v.f.map((x) => x * k);
    if (v.d < 0.1) for (let t = 0; t < d; t += v.d + v.gap) this.note(this.ctx.currentTime + t, v.q, f, v.d, vol * 0.5, 0, true);
    else this.note(this.ctx.currentTime, v.q, f, d, vol * 0.5, 0, true);
  }
  hit(kind, vol = 0.4, k = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, n = (type, f0, f1, d, v, q = 1) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noise; b.type = type; b.Q.value = q;
      b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d);
      g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      s.connect(b).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + d + 0.02);
    };
    const tone = (f, d, v, type = 'sine', at = 0) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = f * k;
      g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(v * vol, t + at + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + at + d);
      o.connect(g).connect(this.master); g.connect(this.echo); o.start(t + at); o.stop(t + at + d + 0.05);
    };
    if (kind === 'splash') { n('lowpass', 2600, 300, 0.7, 1); n('bandpass', 900, 300, 0.4, 0.8); }
    else if (kind === 'tap') { n('bandpass', 2400, 1500, 0.05, 2.4, 4); tone(310, 0.07, 0.6, 'triangle'); }
    else if (kind === 'crack') { n('highpass', 1800, 3400, 0.09, 1.4); n('bandpass', 3000, 900, 0.16, 1.2, 2); }
    else if (kind === 'flap') n('lowpass', 520, 130, 0.16, 0.7);
    else if (kind === 'gulp') { tone(330, 0.09, 0.6); tone(210, 0.12, 0.6, 'sine', 0.07); }
    else if (kind === 'snap') n('bandpass', 3200, 1400, 0.045, 1.8, 3);
    else if (kind === 'thud') { n('lowpass', 700, 90, 0.25, 1.4); tone(82, 0.2, 0.8); }
    else if (kind === 'thunder') n('lowpass', 240, 50, 2.6, 2.6);
    else if (kind === 'step') n('bandpass', 900, 500, 0.05, 0.35, 1);
    else if (kind === 'good') { tone(587, 0.5, 0.4); tone(880, 0.7, 0.32, 'sine', 0.09); }
    else if (kind === 'ring') { tone(784, 0.4, 0.3); }
    else if (kind === 'done') [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.9, 0.3, 'triangle', i * 0.12));
    else if (kind === 'bad') { tone(196, 0.4, 0.4, 'triangle'); tone(165, 0.5, 0.4, 'triangle', 0.12); }
    else if (kind === 'warn') { tone(932, 0.13, 0.35, 'triangle'); tone(932, 0.13, 0.35, 'triangle', 0.18); }
    else if (kind === 'page') n('highpass', 1500, 4200, 0.2, 0.35);
    else if (kind === 'click') tone(660, 0.06, 0.18, 'triangle');
  }
}
