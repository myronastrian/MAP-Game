// Pollack’s Treasure Hunt — audio. Everything is synthesized in code (original, no licensing, no downloads).
'use strict';
const Sfx = {
  ctx: null, master: null, bus: null, noise: null, ambient: null, motor: null, started: false,
  muted: false,
  start() {
    if (this.started) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.started = true;
    const c = this.ctx;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    this.bus = c.createGain(); this.bus.gain.value = 1;
    this.bus.connect(comp); comp.connect(this.master); this.master.connect(c.destination);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.startAmbient();
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  },
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  // building blocks
  nz(t, dur, { type = 'bandpass', f = 1000, q = 1, f2 = null, gain = 0.3, attack = 0.002, pan = 0 } = {}) {
    if (!this.ctx) return; const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(gain, t + attack); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    s.connect(fl); fl.connect(gn);
    if (p) { p.pan.value = pan; gn.connect(p); p.connect(this.bus); } else gn.connect(this.bus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  tone(t, dur, { f = 440, type = 'sine', gain = 0.2, f2 = null, attack = 0.003, pan = 0 } = {}) {
    if (!this.ctx) return; const c = this.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(gain, t + attack); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    o.connect(gn); if (p) { p.pan.value = pan; gn.connect(p); p.connect(this.bus); } else gn.connect(this.bus);
    o.start(t); o.stop(t + dur + 0.05);
  },
  startAmbient() {
    // quiet room: HVAC air through ceiling vents + very faint fluorescent hum
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = c.createGain(); g.gain.value = 0.05;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 0.015; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    s.connect(lp); lp.connect(g); g.connect(this.bus); s.start();
    const hum = c.createOscillator(); hum.frequency.value = 120; const hg = c.createGain(); hg.gain.value = 0.004;
    hum.connect(hg); hg.connect(this.bus); hum.start();
    this.ambient = g;
  },
  // ---- game sounds ----
  footstep(pan = 0, heavy = 1) {   // soft shoe on commercial carpet: muffled thump + fibre brush
    const t = this.now(); const v = 0.85 + Math.random() * 0.3;
    this.nz(t, 0.09, { type: 'lowpass', f: 260 + Math.random() * 80, q: 0.7, gain: 0.22 * v * heavy, pan });
    this.nz(t + 0.01, 0.07, { type: 'bandpass', f: 1800 + Math.random() * 600, q: 0.8, gain: 0.035 * v, pan });
  },
  glassOpen() {
    const t = this.now();
    this.nz(t, 0.05, { type: 'highpass', f: 2500, gain: 0.12 });           // latch
    this.tone(t, 0.02, { f: 1700, type: 'square', gain: 0.04 });
    this.nz(t + 0.06, 0.55, { type: 'bandpass', f: 3200, f2: 1400, q: 2, gain: 0.06 }); // glass sliding in track
    this.tone(t + 0.62, 0.6, { f: 3950, gain: 0.025 });                     // faint ring
  },
  glassClose() {
    const t = this.now();
    this.nz(t, 0.4, { type: 'bandpass', f: 1400, f2: 3000, q: 2, gain: 0.05 });
    this.nz(t + 0.4, 0.06, { type: 'lowpass', f: 700, gain: 0.2 }); this.tone(t + 0.41, 0.3, { f: 3600, gain: 0.02 });
  },
  toolOnWood() {
    const t = this.now();
    this.nz(t, 0.08, { type: 'bandpass', f: 520, q: 2, gain: 0.25 }); this.tone(t, 0.06, { f: 190, gain: 0.12 });
    this.nz(t + 0.002, 0.03, { type: 'highpass', f: 4000, gain: 0.05 });
  },
  ratchet(pan = 0.3) {
    const t = this.now();
    this.nz(t, 0.018, { type: 'bandpass', f: 4200 + Math.random() * 400, q: 6, gain: 0.07, pan });
    this.tone(t, 0.012, { f: 2600, type: 'square', gain: 0.012, pan });
  },
  clack(pan = 0) {   // rod catching / binding
    const t = this.now();
    this.nz(t, 0.06, { type: 'bandpass', f: 1500, q: 3, gain: 0.35, pan });
    this.tone(t, 0.09, { f: 620, f2: 420, type: 'triangle', gain: 0.12, pan });
  },
  squeal(pan = 0) {
    const t = this.now();
    this.tone(t, 0.28, { f: 2300, f2: 2600, gain: 0.03, pan, attack: 0.03 });
  },
  rattle(pan = 0) {  // loose bushing knock
    const t = this.now();
    for (let i = 0; i < 3; i++) this.nz(t + i * 0.028, 0.025, { type: 'bandpass', f: 2600 + i * 300, q: 4, gain: 0.16 - i * 0.04, pan });
  },
  bump() { const t = this.now(); this.tone(t, 0.1, { f: 140, f2: 90, gain: 0.2 }); this.nz(t, 0.05, { type: 'lowpass', f: 500, gain: 0.12 }); },
  seat() {   // pin / keeper seating home
    const t = this.now();
    this.nz(t, 0.02, { type: 'highpass', f: 3000, gain: 0.15 });
    this.tone(t, 0.35, { f: 2210, gain: 0.07 }); this.tone(t, 0.25, { f: 3310, gain: 0.04 }); this.tone(t + 0.04, 0.12, { f: 880, gain: 0.05 });
  },
  pressFit() { const t = this.now(); this.nz(t, 0.18, { type: 'bandpass', f: 900, f2: 1700, q: 3, gain: 0.12 }); this.seat(); },
  rub() { const t = this.now(); this.nz(t, 0.25, { type: 'bandpass', f: 2500, q: 1.5, gain: 0.06 }); },
  chuff(v = 1, pan = 0) {
    const t = this.now();
    this.nz(t, 0.16, { type: 'bandpass', f: 700, f2: 260, q: 1.2, gain: 0.14 * v, pan, attack: 0.008 });
    this.nz(t, 0.05, { type: 'highpass', f: 2500, gain: 0.03 * v, pan });
  },
  bell(pan = 0, v = 1) { const t = this.now(); [1, 2.76, 5.4].forEach((m, i) => this.tone(t, 1.1 - i * 0.3, { f: 880 * m, gain: 0.05 * v / (i + 1), pan })); },
  hint() { const t = this.now(); this.tone(t, 0.18, { f: 660, gain: 0.05 }); this.tone(t + 0.09, 0.22, { f: 990, gain: 0.04 }); },
  page() { const t = this.now(); this.nz(t, 0.14, { type: 'bandpass', f: 3000, f2: 1500, q: 1, gain: 0.05 }); },
  select() { const t = this.now(); this.nz(t, 0.02, { type: 'bandpass', f: 2000, q: 2, gain: 0.05 }); },
  success() {
    const t = this.now();
    [523, 659, 784, 1046].forEach((f, i) => this.tone(t + i * 0.11, 0.6, { f, type: 'triangle', gain: 0.06 }));
  },
  lightSwitch() {   // a chunky Bakelite switch, then the bulbs warming up
    const t = this.now();
    this.nz(t, 0.03, { type: 'bandpass', f: 2400, q: 3, gain: 0.25 }); this.tone(t, 0.04, { f: 900, type: 'square', gain: 0.03 });
    this.nz(t + 0.02, 0.5, { type: 'bandpass', f: 6000, q: 0.7, gain: 0.012, attack: 0.2 });
  },
  musicBox(t, f, accent) {   // tine: bright fundamental, quick inharmonic shimmer, long soft decay
    this.tone(t, 1.3, { f, gain: accent ? 0.075 : 0.055, attack: 0.002 });
    this.tone(t, 0.25, { f: f * 4.2, gain: 0.012, attack: 0.001 });
    this.tone(t, 0.6, { f: f * 2.01, gain: 0.015, attack: 0.002 });
  },
  // continuous motor (clockwork-ish electric drive under the display)
  motorOn(level = 0.06) {
    if (!this.ctx || this.motor) return; const c = this.ctx, t = c.currentTime;
    const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 58;
    const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 117;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 2;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.25);
    const g2 = c.createGain(); g2.gain.value = 0.3;
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(this.bus);
    o1.frequency.setValueAtTime(30, t); o1.frequency.exponentialRampToValueAtTime(58, t + 0.4);
    o1.start(); o2.start();
    this.motor = { o1, o2, g, lp };
  },
  motorStall() {
    if (!this.motor) return; const t = this.ctx.currentTime, m = this.motor;
    m.o1.frequency.setTargetAtTime(34, t, 0.05); m.o2.frequency.setTargetAtTime(52, t, 0.05); m.lp.frequency.setTargetAtTime(260, t, 0.05);
    m.g.gain.setTargetAtTime(0.09, t, 0.05);
  },
  motorOff() {
    if (!this.motor) return; const t = this.ctx.currentTime, m = this.motor;
    m.g.gain.setTargetAtTime(0.0001, t, 0.08); m.o1.frequency.setTargetAtTime(20, t, 0.15);
    m.o1.stop(t + 0.6); m.o2.stop(t + 0.6); this.motor = null;
  },
};
