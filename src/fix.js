// Pollack’s Treasure Hunt — "Open the case and fix it": bring Casey Jones back to life, one tactile step at a time.
// Uses the real photo of the piece. Every step can be done by dragging OR just tapping, so it can't go wrong:
// lift the glass, put the two big wheels back, oil the rods, wind the key — and it comes to life.
'use strict';
const FIX_ID = 7127;
const FIX_STEPS = [
  { key: 'glass', title: 'Lift the glass case', tip: 'Tap the glass, or slide it up' },
  { key: 'wheels', title: 'Put the big wheels back', tip: 'Tap a wheel, or drag it to a glowing spot' },
  { key: 'oil', title: 'Oil the rods', tip: 'Tap the oil can, or drag it to the train' },
  { key: 'wind', title: 'Wind it up', tip: 'Tap the brass key four times' },
];
const CaseyFix = {
  t: 0, step: 0, st: 0, glass: 0, placed: [false, false], spin: [0, 0], oil: 0, oilT: -1, turns: 0, keyA: 0, keyTo: 0,
  drag: null, back: [], ui: [], alive: 0, sparks: [], lastSnd: 0, idle: 0, pulse: 0,
  enter() {
    const st = Save.exhibit('casey'); this.t = 0; this.st = 0; this.idle = 0; this.drag = null; this.back = []; this.sparks = [];
    this.reset(st.status === 'running');
    Assets.preload(['assets/hd/' + FIX_ID + '.webp']); Anim.preload({ id: FIX_ID });
  },
  reset(done) {
    this.step = done ? 4 : 0; this.glass = done ? 1 : 0; this.placed = [done, done]; this.spin = [0, 0];
    this.oil = done ? 1 : 0; this.oilT = -1; this.turns = done ? 4 : 0; this.keyA = this.keyTo = this.turns * Math.PI / 2; this.alive = done ? 2 : 0; this.st = 0;
    if (done) this.lastSnd = 0;
  },
  leave() { Sfx.glassClose(); Save.write(); },
  // ---------- layout ----------
  box() { const im = Assets.img('assets/hd/' + FIX_ID + '.webp'), asp = im ? im.width / im.height : 524 / 444, w = 400, h = w / asp; return { x: 320 - w / 2, y: 420 - h, w, h }; },
  wheelSpot(i) { const P = ANIMS[FIX_ID].parts[i], B = this.box(); return { x: B.x + P.cx * B.w, y: B.y + P.cy * B.h, r: P.r * B.w }; },
  trayPos(item, i = 0) { return item === 'wheel' ? { x: 745 + i * 110, y: 300 } : item === 'oil' ? { x: 800, y: 300 } : { x: 800, y: 300 }; },
  oilSpot() { const a = this.wheelSpot(0), b = this.wheelSpot(1); return { x: (a.x + b.x) / 2, y: a.y - 4 }; },
  keySpot() { const B = this.box(); return { x: B.x + B.w * 0.96, y: B.y + B.h * 0.6 }; },
  handle() { const B = this.box(); return { x: B.x + B.w / 2, y: B.y - 30 }; },
  target() {
    const s = FIX_STEPS[this.step]; if (!s) return null;
    if (s.key === 'glass') return this.handle();
    if (s.key === 'wheels') { const i = this.placed.indexOf(false); return i < 0 ? null : this.wheelSpot(i); }
    if (s.key === 'oil') return this.oilSpot();
    return this.keySpot();
  },
  // ---------- actions ----------
  next() { this.step++; this.st = 0; this.idle = 0; Sfx.bell(0, 0.5); if (this.step >= FIX_STEPS.length) this.comeAlive(); },
  sparkle(x, y, n = 18, col = '255,230,160') { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, sp = 60 + Math.random() * 180; this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, t: 0, life: 0.6 + Math.random() * 0.5, col }); } },
  liftGlass() { if (this.step !== 0 || this.glassT !== undefined) return; this.glassT = 0; Sfx.glassOpen(); },
  placeWheel(i, from) {
    if (this.step !== 1) return; let slot = this.placed.indexOf(false); if (slot < 0) return;
    this.placed[slot] = true; this.spin[slot] = 9; const s = this.wheelSpot(slot);
    this.fly = { kind: 'wheel', i, slot, x0: from.x, y0: from.y, x1: s.x, y1: s.y, u: 0 };
  },
  landWheel(slot) { const s = this.wheelSpot(slot); Sfx.pressFit(); Sfx.ratchet(0); this.sparkle(s.x, s.y, 14); this.pulse = 1; if (this.placed.every(Boolean)) setTimeout(() => this.next(), 500); },
  doOil(from) { if (this.step !== 2 || this.oilT >= 0) return; const o = this.oilSpot(); this.fly = { kind: 'oil', x0: from.x, y0: from.y, x1: o.x + 30, y1: o.y - 70, u: 0 }; },
  windKey() {
    if (this.step !== 3) return; if (this.keyTo - this.keyA > 0.5) return;
    this.turns++; this.keyTo = this.turns * Math.PI / 2; Sfx.ratchet(0.4); Sfx.tone(Sfx.now(), 0.08, { f: 600 + this.turns * 120, gain: 0.04 });
    const k = this.keySpot(); this.sparkle(k.x, k.y, 6);
    if (this.turns >= 4) setTimeout(() => this.next(), 450);
  },
  comeAlive() {
    this.alive = 0.001; const st = Save.exhibit('casey'); st.status = 'running'; Save.write();
    const t = Sfx.now(); Sfx.tone(t + 0.2, 0.9, { f: 740, type: 'triangle', gain: 0.05 }); Sfx.tone(t + 0.2, 0.9, { f: 932, type: 'triangle', gain: 0.04 }); Sfx.tone(t + 1.2, 1.2, { f: 740, type: 'triangle', gain: 0.05 }); Sfx.tone(t + 1.2, 1.2, { f: 932, type: 'triangle', gain: 0.04 });
    Sfx.success(); const B = this.box(); for (let k = 0; k < 4; k++) this.sparkle(B.x + Math.random() * B.w, B.y + Math.random() * B.h, 16);
  },
  // ---------- frame ----------
  update(dt) {
    this.t += dt; this.st += dt; this.idle += dt; this.pulse = Math.max(0, this.pulse - dt * 2);
    for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 240 * dt; } this.sparks = this.sparks.filter(s => s.t < s.life);
    for (let i = 0; i < 2; i++) this.spin[i] *= Math.pow(0.12, dt);
    if (this.glassT !== undefined) { this.glassT += dt; this.glass = Math.min(1, this.glassT / 0.9); if (this.glass >= 1) { delete this.glassT; this.next(); } }
    if (this.fly) {
      const F = this.fly; F.u = Math.min(1, F.u + dt / (F.kind === 'oil' ? 0.5 : 0.42));
      if (F.u >= 1) { this.fly = null; if (F.kind === 'wheel') this.landWheel(F.slot); else { this.oilT = 0; } }
    }
    if (this.oilT >= 0) {   // the can tips and three drops fall
      const before = this.oilT; this.oilT += dt;
      for (const d of [0.35, 0.7, 1.05]) if (before < d && this.oilT >= d) { Sfx.tone(Sfx.now(), 0.09, { f: 1300 - d * 300, f2: 500, gain: 0.05 }); }
      this.oil = clamp((this.oilT - 0.3) / 1.0, 0, 1);
      if (this.oilT > 1.6) { this.oilT = -1; const o = this.oilSpot(); this.sparkle(o.x, o.y, 12, '255,240,190'); this.next(); }
    }
    this.keyA = lerp(this.keyA, this.keyTo, 1 - Math.exp(-dt * 12));
    for (const b of this.back) b.u = Math.min(1, b.u + dt / 0.3); this.back = this.back.filter(b => b.u < 1);
    if (this.alive > 0) { const last = this.alive; this.alive += dt; Anim.sound({ id: FIX_ID }, this.alive, last); }
    if (Input.hit('a')) this.tapStep();
  },
  // tapping anywhere sensible does the current step for you
  tapStep() {
    const s = FIX_STEPS[this.step]; if (!s) return;
    if (s.key === 'glass') this.liftGlass();
    else if (s.key === 'wheels') { const i = this.placed.filter(Boolean).length; this.placeWheel(i, this.trayPos('wheel', i)); }
    else if (s.key === 'oil') this.doOil(this.trayPos('oil'));
    else this.windKey();
  },
  items() {   // what can be picked up from the tray right now
    const out = [], s = FIX_STEPS[this.step]; if (!s || this.fly) return out;
    if (s.key === 'wheels') { const n = this.placed.filter(Boolean).length; for (let i = n; i < 2; i++) out.push({ kind: 'wheel', i, ...this.trayPos('wheel', i), r: 46 }); }
    if (s.key === 'oil' && this.oilT < 0) out.push({ kind: 'oil', ...this.trayPos('oil'), r: 60 });
    return out;
  },
  pointerDown(x, y) {
    this.idle = 0;
    for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } }
    const s = FIX_STEPS[this.step]; if (!s) return;
    for (const it of this.items()) if (Math.hypot(x - it.x, y - it.y) < it.r) { this.drag = { it, x, y, x0: x, y0: y }; Sfx.toolOnWood ? Sfx.toolOnWood() : 0; return; }
    const B = this.box();
    if (s.key === 'glass' && x > B.x - 30 && x < B.x + B.w + 30 && y > B.y - 60 && y < B.y + B.h + 10) { this.drag = { glass: true, y0: y }; return; }
    if (s.key === 'wind') { const k = this.keySpot(); if (Math.hypot(x - k.x, y - k.y) < 70 || (x > B.x && x < B.x + B.w && y > B.y && y < B.y + B.h)) this.windKey(); return; }
    // a tap on the piece itself also helps along
    if (x > B.x && x < B.x + B.w && y > B.y && y < B.y + B.h) this.tapStep();
  },
  pointerMove(x, y) {
    const D = this.drag; if (!D) return;
    if (D.glass) { if (D.y0 - y > 40) { this.drag = null; this.liftGlass(); } return; }
    D.x = x; D.y = y;
  },
  pointerUp(x, y) {
    const D = this.drag; this.drag = null; if (!D || D.glass) { if (D && D.glass) this.liftGlass(); return; }
    const moved = Math.hypot(D.x - D.x0, D.y - D.y0), it = D.it;
    if (moved < 12) { if (it.kind === 'wheel') this.placeWheel(it.i, it); else this.doOil(it); return; }   // a tap
    const T = this.target();
    if (T && Math.hypot(D.x - T.x, D.y - T.y) < 80) { if (it.kind === 'wheel') this.placeWheel(it.i, { x: D.x, y: D.y }); else this.doOil({ x: D.x, y: D.y }); }
    else if (it.kind === 'wheel' && this.placed.includes(false) && Math.hypot(D.x - this.box().x - this.box().w / 2, D.y - this.box().y - this.box().h / 2) < 260) this.placeWheel(it.i, { x: D.x, y: D.y });   // close enough: it finds its own way
    else { this.back.push({ kind: it.kind, i: it.i, x0: D.x, y0: D.y, x1: it.x, y1: it.y, u: 0 }); Sfx.tone(Sfx.now(), 0.1, { f: 300, gain: 0.03 }); }
  },
  // ---------- drawing ----------
  wheelImg(g, x, y, r, a) {
    const im = Assets.img('assets/hd/' + FIX_ID + '.webp'); if (!im) return;
    const P = ANIMS[FIX_ID].parts[0], sx = P.cx * im.width, sy = P.cy * im.height, sr = P.r * im.width;
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); g.translate(x, y); g.rotate(a); g.drawImage(im, sx - sr, sy - sr, sr * 2, sr * 2, -r, -r, r * 2, r * 2); g.restore();
    g.strokeStyle = 'rgba(40,10,10,.6)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  },
  oilCan(g, x, y, tilt = 0, s = 1) {
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(2, 34, 30, 7, 0, 0, TAU); g.fill();
    const body = g.createLinearGradient(-28, 0, 28, 0); body.addColorStop(0, '#7a5a20'); body.addColorStop(0.35, '#f3d27a'); body.addColorStop(0.7, '#b8892e'); body.addColorStop(1, '#5e4214');
    g.fillStyle = body; g.beginPath(); g.moveTo(-28, 32); g.lineTo(28, 32); g.lineTo(22, -6); g.quadraticCurveTo(0, -18, -22, -6); g.closePath(); g.fill();
    g.strokeStyle = '#c9a24a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(12, -8); g.lineTo(56, -40); g.stroke();
    g.strokeStyle = '#6b4a14'; g.lineWidth = 3; g.beginPath(); g.arc(-26, 10, 14, Math.PI * 0.6, Math.PI * 1.45); g.stroke();
    g.fillStyle = '#b3261e'; g.fillRect(-18, 6, 36, 12); text(g, 'OIL', 0, 13, 10, '#fff3d6', 'center', 800);
    g.restore();
  },
  key(g, x, y, a, s = 1) {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
    g.fillStyle = goldFill(g, -30, 30);
    g.fillRect(-4, -4, 26, 8);   // shaft into the case
    g.beginPath(); g.ellipse(-20, 0, 22, 13, 0, 0, TAU); g.fill();   // the butterfly bow
    g.fillStyle = 'rgba(40,20,5,.85)'; g.beginPath(); g.ellipse(-27, 0, 6, 5, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-13, 0, 6, 5, 0, 0, TAU); g.fill();
    g.restore();
  },
  hand(g, x, y, press) {   // a friendly pointing finger
    g.save(); g.translate(x, y); g.scale(press ? 0.9 : 1, press ? 0.9 : 1);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(4, 6, 15, 0, TAU); g.fill();
    g.fillStyle = '#fff8ea'; g.strokeStyle = '#3a2108'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-6, 0); g.lineTo(-6, -26); g.quadraticCurveTo(0, -33, 6, -26); g.lineTo(6, -6); g.lineTo(18, -4); g.quadraticCurveTo(24, 6, 16, 22); g.lineTo(-8, 22); g.quadraticCurveTo(-18, 12, -14, 2); g.closePath(); g.fill(); g.stroke();
    g.restore();
  },
  draw(g) {
    this.ui = []; const t = this.t, B = this.box(), im = Assets.img('assets/hd/' + FIX_ID + '.webp');
    g.drawImage(Photo.backdrop(3, 0.66), 0, 0, VW, VH);
    // the workbench: walnut with a green felt mat
    const wb = g.createLinearGradient(0, 410, 0, VH); wb.addColorStop(0, '#5a3418'); wb.addColorStop(1, '#2a160a'); g.fillStyle = wb; g.fillRect(0, 410, VW, VH - 410);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 410, VW, 4);
    { const mt = g.createLinearGradient(0, 418, 0, 478); mt.addColorStop(0, '#3b2516'); mt.addColorStop(1, '#1f130b'); g.fillStyle = mt; roundRect(g, 80, 418, 480, 60, 10); g.fill(); g.strokeStyle = 'rgba(240,200,110,.45)'; g.lineWidth = 1; g.setLineDash([5, 4]); roundRect(g, 87, 424, 466, 48, 7); g.stroke(); g.setLineDash([]); }
    Decor.spot(g, 320, 418, 340, 0.75);
    // the piece
    if (this.alive > 0 && Anim.draw(g, { id: FIX_ID }, B.x, B.y, B.w, B.h, this.alive)) { /* running! */ }
    else if (im) {
      g.drawImage(im, B.x, B.y, B.w, B.h);
      if (this.oil > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const a = this.wheelSpot(0), b = this.wheelSpot(1), sx = lerp(a.x - 40, b.x + 40, this.oil); const gl = g.createLinearGradient(sx - 30, 0, sx + 30, 0); gl.addColorStop(0, 'rgba(255,240,200,0)'); gl.addColorStop(0.5, `rgba(255,240,200,${0.5 * (1 - this.oil * 0.5)})`); gl.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gl; g.fillRect(a.x - 50, a.y - 30, b.x - a.x + 100, 60); g.restore(); }
      for (let i = 0; i < 2; i++) {
        const s = this.wheelSpot(i), flying = this.fly && this.fly.kind === 'wheel' && this.fly.slot === i;
        if (this.placed[i] && !flying) this.wheelImg(g, s.x, s.y, s.r, -this.spin[i] * t * 0.2 - (9 - this.spin[i]) * 0.6);
        else {   // the empty axle, waiting
          g.fillStyle = '#1a0f0c'; g.beginPath(); g.arc(s.x, s.y, s.r + 1, 0, TAU); g.fill();
          g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.beginPath(); g.arc(s.x, s.y, s.r - 3, 0, TAU); g.stroke();
          g.fillStyle = goldFill(g, s.y - 5, s.y + 5); g.beginPath(); g.arc(s.x, s.y, 4.5, 0, TAU); g.fill();
        }
      }
    }
    if (this.step >= 3 || this.alive > 0) this.key(g, this.keySpot().x + 14, this.keySpot().y, this.keyA);
    // the glass case (until it's lifted away)
    if (this.glass < 1) {
      const gy = -easeOut(this.glass) * 440, a = 1 - this.glass * 0.7, x0 = B.x - 22, y0 = B.y - 22 + gy, w = B.w + 44, h = B.h + 26;
      g.save(); g.globalAlpha = a;
      g.fillStyle = 'rgba(200,225,255,.10)'; g.fillRect(x0, y0, w, h);
      g.strokeStyle = 'rgba(230,245,255,.5)'; g.lineWidth = 2; g.strokeRect(x0, y0, w, h);
      g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.globalCompositeOperation = 'lighter';
      for (const [o, ww] of [[0.18, 40], [0.32, 14], [0.7, 26]]) { const sx = x0 + w * o + Math.sin(t * 0.6) * 10; g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(sx, y0); g.lineTo(sx + ww, y0); g.lineTo(sx + ww - 120, y0 + h); g.lineTo(sx - 120, y0 + h); g.fill(); }
      g.restore();
      g.fillStyle = goldFill(g, y0 - 10, y0 + 6); roundRect(g, x0 - 6, y0 - 10, w + 12, 16, 5); g.fill();   // gilt top rail
      const hx = x0 + w / 2; g.fillStyle = goldFill(g, y0 - 30, y0 - 8); roundRect(g, hx - 26, y0 - 24, 52, 16, 8); g.fill(); g.fillStyle = '#3a2108'; roundRect(g, hx - 18, y0 - 19, 36, 6, 3); g.fill();
      g.restore();
    }
    // the tool tray
    const s = FIX_STEPS[this.step];
    if (s && (s.key === 'wheels' || s.key === 'oil')) {
      g.fillStyle = 'rgba(0,0,0,.45)'; roundRect(g, 664, 214, 272, 176, 14); g.fill();
      g.fillStyle = goldFill(g, 210, 386); roundRect(g, 660, 210, 272, 176, 14); g.fill();
      { const tv = g.createLinearGradient(0, 215, 0, 381); tv.addColorStop(0, '#4a1420'); tv.addColorStop(1, '#22070d'); g.fillStyle = tv; roundRect(g, 665, 215, 262, 166, 11); g.fill(); }
      text(g, 'Tool tray', 796, 236, 15, UI.goldHi, 'center', 700);
      for (const it of this.items()) {
        const D = this.drag && this.drag.it && this.drag.it.kind === it.kind && this.drag.it.i === it.i ? this.drag : null, x = D ? D.x : it.x, y = D ? D.y : it.y, bob = D ? 0 : Math.sin(t * 3 + it.i) * 3;
        if (it.kind === 'wheel') this.wheelImg(g, x, y + bob, D ? 34 : 40, t * 0.3); else this.oilCan(g, x, y + bob, D ? -0.3 : 0, 1.1);
      }
    }
    for (const b of this.back) { const e = easeOut(b.u), x = lerp(b.x0, b.x1, e), y = lerp(b.y0, b.y1, e); if (b.kind === 'wheel') this.wheelImg(g, x, y, 38, 0); else this.oilCan(g, x, y, 0, 1.1); }
    if (this.fly) {
      const F = this.fly, e = easeOut(F.u), x = lerp(F.x0, F.x1, e), y = lerp(F.y0, F.y1, e) - Math.sin(F.u * Math.PI) * 70;
      if (F.kind === 'wheel') this.wheelImg(g, x, y, lerp(40, this.wheelSpot(F.slot).r, e), F.u * 8); else this.oilCan(g, x, y, -0.3 * e, 1.1);
    }
    if (this.oilT >= 0) {   // tipped can and falling drops
      const o = this.oilSpot(); this.oilCan(g, o.x + 34, o.y - 72, -0.75, 1.1);
      for (const d of [0.2, 0.55, 0.9]) { const u = (this.oilT - d) / 0.35; if (u > 0 && u < 1) { g.fillStyle = '#d9a72a'; g.beginPath(); g.ellipse(o.x + 6, lerp(o.y - 80, o.y, u * u), 3.5, 5, 0, 0, TAU); g.fill(); } }
    }
    // hint: a glowing ring on the target and a friendly pointing finger
    const T = this.target();
    if (T && !this.fly && this.oilT < 0 && this.glassT === undefined && this.alive <= 0) {
      const p = 0.5 + 0.5 * Math.sin(t * 5); g.save(); g.globalCompositeOperation = 'lighter';
      const gl = g.createRadialGradient(T.x, T.y, 4, T.x, T.y, 60); gl.addColorStop(0, `rgba(255,220,130,${0.25 + p * 0.25})`); gl.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = gl; g.fillRect(T.x - 60, T.y - 60, 120, 120); g.restore();
      g.strokeStyle = `rgba(255,230,160,${0.6 + p * 0.4})`; g.lineWidth = 3; g.setLineDash([8, 6]); g.lineDashOffset = -t * 30; g.beginPath(); g.arc(T.x, T.y, 30 + p * 6, 0, TAU); g.stroke(); g.setLineDash([]);
      const it = this.items()[0];
      if (it && !this.drag) { const u = (t * 0.6) % 1, e = easeOut(Math.min(1, u * 1.4)); this.hand(g, lerp(it.x, T.x, e) + 10, lerp(it.y, T.y, e) + 16, u < 0.1); }
      else if (!this.drag) this.hand(g, T.x + 14, T.y + 20 + Math.abs(Math.sin(t * 4)) * -10, Math.sin(t * 4) > 0.8);
    }
    // sparkles
    g.save(); g.globalCompositeOperation = 'lighter'; for (const sp of this.sparks) glint(g, sp.x, sp.y, 2 + 3 * (1 - sp.t / sp.life), 1 - sp.t / sp.life); g.restore();
    // the instruction ribbon and step pips
    if (s) {
      Theme.panel(g, 656, 76, 280, 118, { r: 18 });
      text(g, `Step ${this.step + 1} of 4`, 796, 100, 15, UI.goldHi, 'center', 700);
      text(g, s.title, 796, 128, 22, UI.text, 'center', 700, 'display');
      for (const [k, ln] of wrap(g, s.tip, 250, `500 15px ${FONT.ui}`).slice(0, 2).entries()) text(g, ln, 796, 156 + k * 19, 15, 'rgba(245,241,234,.85)', 'center', 500);
      for (let k = 0; k < 4; k++) { g.fillStyle = k < this.step ? '#f0cf73' : k === this.step ? `rgba(255,236,170,${0.6 + 0.4 * Math.sin(t * 5)})` : 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(772 + k * 16, 202, 4.5, 0, TAU); g.fill(); }
      if (s.key === 'wind') { for (let k = 0; k < 4; k++) { const on = k < this.turns; g.fillStyle = on ? '#f0cf73' : 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(760 + k * 34, 300, 12, 0, TAU); g.fill(); g.strokeStyle = goldFill(g, 288, 312); g.lineWidth = 2; g.stroke(); text(g, String(k + 1), 760 + k * 34, 301, 12, on ? '#3a2108' : '#fbefd3', 'center', 800); } text(g, 'Turns', 811, 270, 14, '#fbefd3', 'center', 700); }
    } else {   // it runs!
      const a = clamp(this.alive / 0.6, 0, 1); g.save(); g.globalAlpha = a;
      Theme.panel(g, 790 - 140, 120, 280, 140, { r: 20 });
      Theme.kicker(g, 'REPAIRED', 790, 146, 10, UI.gold, 'center', 2.6);
      Theme.foil(g, 'It’s running!', 790, 178, 30, FONT.display, 700); text(g, 'Casey Jones is back on', 790, 212, 14, UI.dim, 'center', 500); text(g, 'the right track.', 790, 231, 14, UI.dim, 'center', 500);
      g.restore();
      if (this.alive > 1) {
        grandButton(this.ui, g, 790, 320, 'Fix it again', () => { Sfx.select(); this.reset(false); }, false, 0, 220);
        grandButton(this.ui, g, 790, 386, 'Back', () => Game.backToGallery(), true, 0.5 + 0.5 * Math.sin(t * 3), 220);
      }
      g.save(); g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 16; k++) { const R = rng(k * 17), x = 40 + R() * 600, y = ((t * (40 + R() * 40) + R() * 500) % 520); glint(g, x, y, 2 + R() * 2.5, 0.35 + 0.35 * Math.sin(t * 3 + k)); } g.restore();
    }
  },
};
const easeOut = t => 1 - (1 - t) ** 3;
