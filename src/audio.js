// Pollack’s Treasure Hunt — audio. Music and musical notes are synthesized in code; real recorded sound effects
// (CC0, SFX Kit by Wyzowl via @fastmotion/sfx, see assets/sfx/LICENSE-CC0.txt) are layered on for the physical sounds.
'use strict';
// recorded samples: decoded once after the first tap; every call quietly does nothing until they're ready
const Smp = {
  buf: {}, loading: false, last: {},
  // one sprite file: name -> [start s, length s] (silence between sounds absorbs any decoder offset)
  map: {"pop":[0.25,0.0805],"pop2":[0.5805,0.126],"clink":[0.9565,0.4695],"shoot":[1.676,0.223],"click":[2.149,0.016],"page":[2.415,0.54],"boom":[3.205,1.301],"coin":[4.756,2.0645],"register":[7.0705,0.9115],"coins":[8.2321,1.125],"sparkle":[9.6071,0.5295],"shimmer":[10.3866,1.109],"reveal":[11.7456,1.854],"applause":[13.8496,2.9375],"ovation":[17.0371,4.5765],"popper":[21.8636,0.953],"fireworks":[23.0666,3.334],"lose":[26.6506,0.535],"fanfare":[27.4356,0.5235],"vault":[28.2092,0.464],"shopbell":[28.9232,1.4145],"whoosh":[30.5877,0.5425],"riser":[31.3802,1.19],"clock":[32.8202,3.0365],"wood":[36.1067,0.1275],"ratchet":[36.4842,0.398],"latch":[37.1322,0.112],"glass":[37.4942,0.645],"switch":[38.3893,0.032],"tap":[38.6713,0.016],"knock":[38.9373,0.1655],"swoosh":[39.3527,1.0485]},
  load() {
    if (this.loading || !Sfx.ctx || !window.fetch) return; this.loading = true; const c = Sfx.ctx;
    fetch('assets/sfx/sprite.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject())
      .then(a => new Promise((res, rej) => c.decodeAudioData(a, res, rej))).then(all => {
        const src = all.getChannelData(0), sr = all.sampleRate;
        for (const n in this.map) {
          const [st, len] = this.map[n], i0 = Math.max(0, Math.floor((st - 0.012) * sr)), i1 = Math.min(src.length, Math.ceil((st + len + 0.06) * sr));
          const b = c.createBuffer(1, i1 - i0, sr); b.getChannelData(0).set(src.subarray(i0, i1)); this.buf[n] = b;
        }
      }).catch(() => {});
  },
  play(n, { gain = 0.6, rate = 1, pan = 0, at = 0, gap = 0.03 } = {}) {
    const b = this.buf[n], c = Sfx.ctx; if (!b || !c) return false;
    const t = Math.max(c.currentTime, at); if (this.last[n] && t - this.last[n] < gap) return true; this.last[n] = t;   // no machine-gun stacking
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.playbackRate.value = rate; g.gain.value = gain;
    src.connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(Sfx.bus); } else g.connect(Sfx.bus);
    src.start(t); return true;
  },
};
const Sfx = {
  ctx: null, master: null, bus: null, noise: null, ambient: null, motor: null, started: false,
  muted: false,
  start() {
    if (this.started) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // play even with the ringer switch on silent
    this.ctx = new AC(); this.started = true;
    const c = this.ctx;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    this.bus = c.createGain(); this.bus.gain.value = 1;
    this.bus.connect(comp); comp.connect(this.master); this.master.connect(c.destination);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.startAmbient(); Smp.load();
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
  nz(t, dur, { type = 'bandpass', f = 1000, q = 1, f2 = null, gain = 0.3, attack = 0.002, pan = 0, out = null } = {}) {
    if (!this.ctx) return; const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(gain, t + attack); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    s.connect(fl); fl.connect(gn);
    const dst = out || this.bus; if (p) { p.pan.value = pan; gn.connect(p); p.connect(dst); } else gn.connect(dst);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  tone(t, dur, { f = 440, type = 'sine', gain = 0.2, f2 = null, attack = 0.003, pan = 0, out = null } = {}) {
    if (!this.ctx) return; const c = this.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(gain, t + attack); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    const dst = out || this.bus; o.connect(gn); if (p) { p.pan.value = pan; gn.connect(p); p.connect(dst); } else gn.connect(dst);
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
    if (Smp.play('latch', { gain: 0.6 })) { Smp.play('glass', { gain: 0.6, at: this.now() + 0.08 }); return; }
    const t = this.now();
    this.nz(t, 0.05, { type: 'highpass', f: 2500, gain: 0.12 });           // latch
    this.tone(t, 0.02, { f: 1700, type: 'square', gain: 0.04 });
    this.nz(t + 0.06, 0.55, { type: 'bandpass', f: 3200, f2: 1400, q: 2, gain: 0.06 }); // glass sliding in track
    this.tone(t + 0.62, 0.6, { f: 3950, gain: 0.025 });                     // faint ring
  },
  glassClose() {
    if (Smp.play('glass', { gain: 0.55, rate: 1.1 })) { Smp.play('latch', { gain: 0.6, at: this.now() + 0.4 }); return; }
    const t = this.now();
    this.nz(t, 0.4, { type: 'bandpass', f: 1400, f2: 3000, q: 2, gain: 0.05 });
    this.nz(t + 0.4, 0.06, { type: 'lowpass', f: 700, gain: 0.2 }); this.tone(t + 0.41, 0.3, { f: 3600, gain: 0.02 });
  },
  toolOnWood() {
    if (Smp.play('wood', { gain: 0.8, rate: 0.9 + Math.random() * 0.2 })) return;
    const t = this.now();
    this.nz(t, 0.08, { type: 'bandpass', f: 520, q: 2, gain: 0.25 }); this.tone(t, 0.06, { f: 190, gain: 0.12 });
    this.nz(t + 0.002, 0.03, { type: 'highpass', f: 4000, gain: 0.05 });
  },
  ratchet(pan = 0.3) {
    if (Smp.play('ratchet', { gain: 0.5, pan, gap: 0.05, rate: 0.95 + Math.random() * 0.1 })) return;
    const t = this.now();
    this.nz(t, 0.018, { type: 'bandpass', f: 4200 + Math.random() * 400, q: 6, gain: 0.07, pan });
    this.tone(t, 0.012, { f: 2600, type: 'square', gain: 0.012, pan });
  },
  clack(pan = 0) {   // rod catching / binding
    if (Smp.play('knock', { gain: 0.8, pan })) return;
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
  bump() { if (Smp.play('knock', { gain: 0.6, rate: 0.85 })) return; const t = this.now(); this.tone(t, 0.1, { f: 140, f2: 90, gain: 0.2 }); this.nz(t, 0.05, { type: 'lowpass', f: 500, gain: 0.12 }); },
  seat() {   // pin / keeper seating home
    Smp.play('latch', { gain: 0.6 });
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
  page() { if (Smp.play('page', { gap: 0.09, gain: 0.5, rate: 0.95 + Math.random() * 0.1 })) return; const t = this.now(); this.nz(t, 0.14, { type: 'bandpass', f: 3000, f2: 1500, q: 1, gain: 0.05 }); },
  select() { if (Smp.play('click', { gain: 0.7 })) return; const t = this.now(); this.nz(t, 0.02, { type: 'bandpass', f: 2000, q: 2, gain: 0.05 }); },
  success() {
    const t = this.now();
    [523, 659, 784, 1046].forEach((f, i) => this.tone(t + i * 0.11, 0.6, { f, type: 'triangle', gain: 0.06 }));
  },
  lightSwitch() {   // a chunky Bakelite switch, then the bulbs warming up
    const t = this.now();
    if (!Smp.play('switch', { gain: 0.7 })) this.nz(t, 0.03, { type: 'bandpass', f: 2400, q: 3, gain: 0.25 }); this.tone(t, 0.04, { f: 900, type: 'square', gain: 0.03 });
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

// ---------- level music: a gentle, swinging jewel-box groove, made up fresh for every room ----------
// Soft kick and brushes, a walking bass, warm chord pads and a music-box tune. It speeds up a touch and adds a
// heartbeat-like pulse when the jewels get close to the vault, and ducks under the big moments.
const Music = {
  on: false, next: 0, step: 0, seed: 0, heat: 0, gain: null, mode: null, calm: false,
  PROG: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [2, 5, 9], [4, 7, 11]],
  play(seed, calm = false, style = null) {
    if (!Sfx.ctx || Sfx.ctx.state !== 'running') return; this.seed = seed; this.step = 0; this.on = true; this.next = Sfx.now() + 0.15; this.calm = calm; this.mode = calm ? 'calm' : 'level'; this.heat = 0;
    if (!this.gain) { this.gain = Sfx.ctx.createGain(); this.gain.connect(Sfx.bus); }
    this.gain.gain.cancelScheduledValues(Sfx.now()); this.gain.gain.setTargetAtTime(this.vol(), Sfx.now(), 0.4);
    const R = rng(seed * 131 + 7); this.key = style ? style.key : [0, 2, 3, 5, 7, -2][Math.floor(R() * 6)]; this.bpm = style ? style.bpm : 92; this.lead = style ? style.lead : 'sine';
    this.prog = [0, [1, 2, 4][Math.floor(R() * 3)], 2, 3]; this.tune = Array.from({ length: 32 }, () => R() < 0.42 ? -1 : Math.floor(R() * 7));
  },
  stop(fade = 0.6) { this.on = false; this.mode = null; if (this.gain && Sfx.ctx) this.gain.gain.setTargetAtTime(0.0001, Sfx.now(), fade / 3); },
  duck(t = 0.8) { if (!this.gain || !this.on) return; const n = Sfx.now(); this.gain.gain.cancelScheduledValues(n); this.gain.gain.setTargetAtTime(Math.min(0.3, this.vol()), n, 0.03); this.gain.gain.setTargetAtTime(this.vol(), n + t, 0.3); },
  vol() { return Save.data && Save.data.musicOff ? 0.0001 : 0.72; },   // a little under the sound effects
  refresh() { if (this.gain && Sfx.ctx && this.on) { this.gain.gain.cancelScheduledValues(Sfx.now()); this.gain.gain.setTargetAtTime(this.vol(), Sfx.now(), 0.1); } },
  tick() {
    if (!this.on || !Sfx.ctx || Sfx.ctx.state !== 'running') return;
    const C = this.calm, spb = 60 / (C ? 74 : (this.bpm || 92) + this.heat * 22), e = spb / 2, out = this.gain, f0 = 130.81 * Math.pow(2, this.key / 12);
    const nt = semi => f0 * Math.pow(2, semi / 12), scale = [0, 2, 4, 7, 9, 12, 14];
    while (this.next < Sfx.now() + 0.25) {
      const t = this.next, st = this.step, bar = Math.floor(st / 8) % 4, beat = st % 8, ch = this.PROG[this.prog[bar]];
      const sw = beat % 2 ? e * 0.18 : 0;   // swing the off-beats
      if (!C && (beat === 0 || beat === 4)) { Sfx.tone(t, 0.18, { f: 95, f2: 45, gain: 0.11, out }); }
      if (!C && beat % 2 === 1) Sfx.nz(t + sw, 0.05, { type: 'highpass', f: 7000, gain: 0.018 + this.heat * 0.012, out });
      if (beat === 2 || beat === 6) Sfx.nz(t, 0.12, { type: 'bandpass', f: 2200, q: 0.7, gain: C ? 0.012 : 0.025, out });
      if (beat % 2 === 0) Sfx.tone(t, e * 1.8, { f: nt(ch[[0, 2, 1, 2][beat / 2]] - 12), type: 'triangle', gain: C ? 0.05 : 0.07, out });
      if (beat === 0) for (const n of ch) Sfx.tone(t, spb * 3.6, { f: nt(n + 12), gain: C ? 0.016 : 0.012, attack: 0.25, out });
      const m = this.tune[st % 32]; if (m >= 0) { const f = nt(scale[m] + 24); Sfx.tone(t + sw, 0.9, { f, gain: this.lead === 'square' ? 0.012 : this.lead === 'triangle' ? 0.026 : 0.03, type: C ? 'sine' : this.lead || 'sine', out }); Sfx.tone(t + sw, 0.2, { f: f * 4.2, gain: 0.006, out }); }
      if (this.heat > 0.5 && beat === 0) Sfx.tone(t, 0.12, { f: 70, f2: 50, gain: 0.08 * this.heat, out });
      this.step++; this.next += e;
    }
  },
};
