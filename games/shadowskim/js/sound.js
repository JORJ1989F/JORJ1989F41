// All sound is made here: wind that follows airspeed, rock rush, cloth, canopy, landing, birds and cowbells.
export class Sound {
  constructor() { this.on = false; this.vol = 0.8; }
  start() {
    if (this.on) { this.ac.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const a = this.ac = new AC(); this.on = true; const S = a.sampleRate;
    const mk = (sec, fn) => { const b = a.createBuffer(2, S * sec, S); for (let c = 0; c < 2; c++) fn(b.getChannelData(c), c); return b; };
    this.white = mk(3, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }); this.pink = mk(5, d => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; b3 = 0.9995 * b3 + w * 0.03; d[i] = (b0 + b1 + b2 + b3 + w * 0.1848) * 0.16; } const n = S * 0.05; for (let i = 0; i < n; i++) { const t = i / n; d[i] = d[i] * t + d[d.length - n + i] * (1 - t); } });
    this.master = a.createGain(); this.master.gain.value = this.vol; this.lim = a.createDynamicsCompressor(); this.lim.threshold.value = -14; this.lim.ratio.value = 5; this.muf = a.createBiquadFilter(); this.muf.type = 'lowpass'; this.muf.frequency.value = 20000; this.muf.connect(this.lim); this.lim.connect(this.master); this.master.connect(a.destination);
    const loop = (buf, type, f, q, rate = 1) => { const s = a.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = a.createGain(); g.gain.value = 0; const p = a.createStereoPanner ? a.createStereoPanner() : a.createGain(); s.connect(fl); fl.connect(g); g.connect(p); p.connect(this.muf); s.start(0, Math.random() * 2); return { s, fl, g, p }; };
    this.low = loop(this.pink, 'lowpass', 170, 0.4, 0.8); this.mid = loop(this.pink, 'bandpass', 620, 0.55); this.hi = loop(this.white, 'highpass', 3200, 0.3); this.rush = loop(this.white, 'bandpass', 1500, 0.8, 0.9); this.cloth = loop(this.white, 'bandpass', 420, 0.7, 0.7); this.water = loop(this.pink, 'bandpass', 900, 0.4, 1.2);
    // cloth flaps: chop the noise at the flutter rate
    this.lfo = a.createOscillator(); this.lfo.type = 'sawtooth'; this.lfo.frequency.value = 24; this.lg = a.createGain(); this.lg.gain.value = 0; this.lfo.connect(this.lg); this.lg.connect(this.cloth.g.gain); this.lfo.start(); this.gust = 0; this.nextBird = 2; this.nextBell = 1;
  }
  set(p, v, t = 0.06) { p.setTargetAtTime(v, this.ac.currentTime, t); }
  volume(v) { this.vol = v; if (this.on) this.set(this.master.gain, v, 0.05); }
  pause(b) { if (this.on) this.set(this.muf.frequency, b ? 320 : 20000, 0.08); if (this.on) this.set(this.master.gain, b ? this.vol * 0.35 : this.vol, 0.1); }
  // s: speed, near: clearance, side: -1..1, buffet, canopy, agl, valley, still
  frame(dt, s) {
    if (!this.on) return; const v = Math.min(1.5, s.speed / 70), k = s.canopy ? 0.55 : 1; this.gust += (Math.random() * 2 - 1) * dt * 3 - this.gust * dt * 1.2; const G = 1 + 0.22 * this.gust; const w = v * v * k;
    this.set(this.low.g.gain, (0.10 + 1.25 * w) * G * (s.still ? 0.8 : 1)); this.set(this.low.fl.frequency, 120 + 240 * v); this.set(this.mid.g.gain, (0.035 + 1.15 * w) * G); this.set(this.mid.fl.frequency, 340 + 900 * v); this.set(this.hi.g.gain, 0.16 * w * v); const c = Math.max(0, 1 - s.near / 16); this.set(this.rush.g.gain, 0.95 * c * c * v * v, 0.03); this.set(this.rush.fl.frequency, 900 + 1900 * v + 500 * c, 0.03); if (this.rush.p.pan) this.set(this.rush.p.pan, s.side * 0.8, 0.05);
    const f = s.canopy ? 0.05 + s.speed * 0.004 : Math.min(0.5, 0.05 * v + 0.32 * s.buffet + 0.10 * (s.tuck || 0)); this.set(this.cloth.g.gain, f * 0.45); this.set(this.lg.gain, f * 0.5); this.set(this.lfo.frequency, s.canopy ? 9 : 17 + 22 * v); this.set(this.water.g.gain, 0.14 * (s.water || 0));
    if ((s.canopy || s.still) && s.agl < 420 && s.valley) { this.nextBird -= dt; this.nextBell -= dt; if (this.nextBird < 0) { this.nextBird = 1.5 + Math.random() * 4; this.bird(); } if (s.bells && this.nextBell < 0) { this.nextBell = 0.35 + Math.random() * 1.3; this.bell(Math.max(0.12, 1 - s.agl / 420)); } }
  }
  env(g, a, d, v) { const t = this.ac.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(f, f2, a, d, v, type = 'sine', pan = 0) { if (!this.on) return; const o = this.ac.createOscillator(), g = this.ac.createGain(), t = this.ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + a + d); this.env(g, a, d, v); o.connect(g); if (this.ac.createStereoPanner) { const p = this.ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.muf); } else g.connect(this.muf); o.start(); o.stop(t + a + d + 0.05); }
  noise(f, q, a, d, v, type = 'bandpass', f2) { if (!this.on) return; const s = this.ac.createBufferSource(); s.buffer = this.white; const fl = this.ac.createBiquadFilter(), g = this.ac.createGain(), t = this.ac.currentTime; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d); fl.Q.value = q; this.env(g, a, d, v); s.connect(fl); fl.connect(g); g.connect(this.muf); s.start(0, Math.random()); s.stop(t + a + d + 0.05); }
  bird() { const p = Math.random() * 1.6 - 0.8, b = 2600 + Math.random() * 1800, n = 2 + (Math.random() * 4) | 0; for (let i = 0; i < n; i++) setTimeout(() => this.tone(b * (1 + Math.random() * 0.2), b * (0.8 + Math.random() * 0.5), 0.01, 0.09, 0.018, 'sine', p), i * 130); }
  bell(k) { const f = [520, 610, 690, 760][(Math.random() * 4) | 0], p = Math.random() * 1.4 - 0.7; [1, 2.31, 3.4, 4.9].forEach((m, i) => this.tone(f * m, f * m * 0.995, 0.003, 0.5 / (i + 1), 0.028 * k / (i + 1), 'triangle', p)); }
  tap() { this.noise(1700, 3, 0.001, 0.05, 0.16); this.tone(420, 260, 0.001, 0.06, 0.07, 'triangle'); }
  step() { this.noise(700, 0.8, 0.004, 0.16, 0.4); this.noise(2600, 0.6, 0.002, 0.10, 0.12); }
  pull() { this.noise(900, 0.5, 0.05, 0.5, 0.35, 'bandpass', 2400); setTimeout(() => { this.tone(120, 38, 0.004, 0.4, 0.75); this.noise(480, 0.4, 0.004, 0.32, 0.95, 'lowpass', 160); this.noise(2100, 0.5, 0.01, 0.5, 0.25); }, 620); }
  thump(hard) { this.tone(95, 34, 0.003, 0.28, hard ? 0.9 : 0.35); this.noise(hard ? 420 : 900, 0.5, 0.004, hard ? 0.5 : 0.2, hard ? 0.8 : 0.25, 'lowpass', 120); }
  splash() { this.noise(1400, 0.4, 0.01, 0.9, 0.7, 'bandpass', 500); this.tone(140, 50, 0.004, 0.3, 0.3); }
  foam() { this.noise(520, 0.6, 0.003, 0.22, 0.9, 'lowpass', 200); this.tone(180, 70, 0.002, 0.14, 0.5); setTimeout(() => this.cheer(), 160); }
  cheer() { if (!this.on) return; for (let i = 0; i < 26; i++) setTimeout(() => this.noise(900 + Math.random() * 1400, 2.4, 0.01, 0.05 + Math.random() * 0.05, 0.05), Math.random() * 1500); this.noise(1100, 1.4, 0.25, 1.3, 0.10); }
  heart() { this.tone(62, 40, 0.005, 0.14, 0.34); setTimeout(() => this.tone(56, 36, 0.005, 0.16, 0.24), 210); }
  ring(n, gold) { const P = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], f = 523.25 * 2 ** (P[Math.min(n - 1, P.length - 1)] / 12); this.tone(f, f, 0.003, 0.5, 0.11, 'triangle'); this.tone(f * 2, f * 2, 0.002, 0.28, 0.05); this.tone(f * 3.01, f * 3, 0.002, 0.12, 0.02); this.noise(2600, 0.8, 0.02, 0.22, 0.10); if (gold) [4, 7, 12].forEach((k, i) => setTimeout(() => this.tone(f * 2 ** (k / 12), f * 2 ** (k / 12), 0.003, 0.4, 0.07, 'triangle'), 70 * (i + 1))); }
  miss() { this.tone(210, 120, 0.004, 0.22, 0.10, 'triangle'); }
  good() { this.tone(660, 662, 0.004, 0.24, 0.07, 'triangle'); setTimeout(() => this.tone(990, 992, 0.004, 0.32, 0.06, 'triangle'), 90); }
}
