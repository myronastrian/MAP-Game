// Opening Rounds — game loop, gallery play, touch/keyboard controls, HUD, Field Notes.
'use strict';
const Game = {
  canvas: null, g: null, scale: 1, ox: 0, oy: 0, dpr: 1,
  scene: 'gallery', fade: 0, fadeTo: null, fadeCb: null,
  cam: { x: 0, y: 0, cx() { return (this.x + VW / 2) / PX; } },
  notesOpen: false, notesScroll: 0, tag: null, tagT: 0, tip: true, hud: [], lastSave: 0, nearChuff: 0,
  target: null,   // exhibit Michael is walking to inspect
  tapMark: null,

  init() {
    Save.load(); Sfx.muted = !!Save.data.muted; Input.init();
    this.canvas = document.getElementById('game'); this.g = this.canvas.getContext('2d');
    Gallery.build();
    const p = Save.data.pos; if (p && !Gallery.collides(p.x, p.y, Michael.r)) { Michael.x = p.x; Michael.y = p.y; Michael.yaw = p.yaw; this.tip = false; }
    if (Save.data.walked) this.tip = false;
    this.snapCam();
    addEventListener('resize', () => this.resize()); this.resize();
    const c = this.canvas;
    const pos = e => {
      const r = c.getBoundingClientRect(); let x = e.clientX - r.left, y = e.clientY - r.top;
      if (this.rot) { const t = x; x = this.vh - y; y = t; }   // portrait: game drawn sideways
      return [(x - this.ox) / this.scale, (y - this.oy) / this.scale];
    };
    c.addEventListener('pointerdown', e => { e.preventDefault(); Sfx.start(); Input.lastDevice = e.pointerType === 'mouse' ? 'mouse' : 'touch'; c.setPointerCapture(e.pointerId); this.pointer('down', ...pos(e)); });
    c.addEventListener('pointermove', e => { e.preventDefault(); this.pointer('move', ...pos(e)); });
    c.addEventListener('pointerup', e => { e.preventDefault(); this.pointer('up', ...pos(e)); });
    c.addEventListener('pointercancel', e => { this.pointer('up', -999, -999); });
    addEventListener('keydown', () => Sfx.start(), { once: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.saveNow(); });
    addEventListener('pagehide', () => this.saveNow());
    let last = performance.now();
    const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; this.frame(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  },
  resize() {
    const w = innerWidth, h = innerHeight; this.dpr = Math.min(3, devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    // On a phone held upright (or an app view that won't rotate) draw the game sideways so it fills the screen.
    this.rot = h > w * 1.1 && (IS_TOUCH || navigator.maxTouchPoints > 0);
    this.vw = w; this.vh = h;
    const ew = this.rot ? h : w, eh = this.rot ? w : h;
    this.scale = Math.min(ew / VW, eh / VH); this.ox = (ew - VW * this.scale) / 2; this.oy = (eh - VH * this.scale) / 2;
  },
  saveNow() { Save.data.pos = { x: Michael.x, y: Michael.y, yaw: Michael.yaw }; Save.write(); },
  snapCam() { this.cam.x = clamp(Michael.x * PX - VW / 2, -10, ROOM.W * PX - VW + 10); this.cam.y = clamp(Michael.y * PX * DEPTH - VH * 0.58, -ROOM.WALL_H * HT - 4, (ROOM.D + 0.8) * PX * DEPTH - VH); },
  go(scene, cb) { this.fadeTo = scene; this.fadeCb = cb; },

  // ---------- frame ----------
  frame(dt) {
    Input.poll();
    // global: sound toggle
    if (Input.hit('select')) this.toggleSound();
    if (this.fadeTo) { this.fade = Math.min(1, this.fade + dt / 0.28); if (this.fade >= 1) { this.scene = this.fadeTo; this.fadeTo = null; if (this.fadeCb) this.fadeCb(); } }
    else this.fade = Math.max(0, this.fade - dt / 0.28);
    if (this.scene === 'gallery') this.updateGallery(dt); else this.updateCasey(dt);
    this.render();
    Input.endFrame();
  },
  toggleSound() { Save.data.muted = !Save.data.muted; Sfx.setMuted(Save.data.muted); Save.write(); },

  updateGallery(dt) {
    Gallery.t += dt;
    if (this.notesOpen) { this.updateNotes(dt); return; }
    if (Input.hit('y')) { this.openNotes(); return; }
    const M = Michael;
    let mx = Input.move.x, my = Input.move.y;
    if (mx || my) { M.path = null; this.target = null; }
    // follow a route (tap-to-walk / Field Notes)
    if (M.path && M.path.length) {
      const [tx, ty] = M.path[0], dx = tx - M.x, dy = ty - M.y, d = Math.hypot(dx, dy);
      if (d < 0.08) { M.path.shift(); if (!M.path.length) { M.path = null; this.arrive(); } }
      else { const k = Math.min(1, d / 0.35); mx = dx / d * Math.max(0.35, k); my = dy / d * Math.max(0.35, k); }
    }
    const mag = Math.min(1, Math.hypot(mx, my));
    // smooth acceleration; stop cleanly
    const want = mag * M.WALK;
    M.speed = want > M.speed ? Math.min(want, M.speed + dt * 6) : Math.max(want, M.speed - dt * 9);
    if (mag > 0.01) {
      const dirA = Math.atan2(my, mx);
      const off = M.turnToward(dirA, dt);
      // slow while turning sharply so he doesn't moonwalk around corners
      const v = M.speed * (off > 1.2 ? 0.25 : 1);
      // Michael's facing defines his motion; movement follows facing closely
      const ax = Math.cos(dirA) * v * dt, ay = Math.sin(dirA) * v * dt / 1;
      const ox = M.x, oy = M.y;
      let [nx, ny] = Gallery.resolve(M.x + ax, M.y + ay, M.r);
      M.x = nx; M.y = ny;
      const moved = Math.hypot(M.x - ox, M.y - oy);
      M.moving = moved > 0.0005;
      if (M.moving) { M.advanceGait(moved); if (this.tip && moved > 0) { this.tipWalked = (this.tipWalked || 0) + moved; if (this.tipWalked > 3) { this.tip = false; Save.data.walked = true; } } }
    } else { M.moving = false; M.settle(dt); if (this.faceYaw !== undefined) { if (M.turnToward(this.faceYaw, dt, 8) < 0.02) this.faceYaw = undefined; } }
    // camera: lead slightly in the walking direction, ease
    const tx = clamp(M.x * PX - VW / 2 + Math.cos(M.yaw) * M.speed * 30, -10, ROOM.W * PX - VW + 10);
    const ty = clamp(M.y * PX * DEPTH - VH * 0.58, -ROOM.WALL_H * HT - 4, (ROOM.D + 0.8) * PX * DEPTH - VH);
    this.cam.x = lerp(this.cam.x, tx, 1 - Math.exp(-dt * 4)); this.cam.y = lerp(this.cam.y, ty, 1 - Math.exp(-dt * 4));
    // nearest display to inspect
    this.near = null;
    for (const it of Gallery.interactives) {
      const s = it.ex.stand, d = Math.hypot(M.x - s.x, M.y - s.y);
      if (d < 1.0 && (!this.near || d < this.near.d)) this.near = { ex: it.ex, d };
    }
    if (this.near && Input.hit('a')) this.inspect(this.near.ex);
    // running displays are audible as you pass
    const cj = EXHIBITS.find(e => e.id === 'casey');
    if (Save.exhibit('casey').status === 'running') {
      const d = Math.hypot(M.x - cj.stand.x, M.y - cj.stand.y);
      this.nearChuff -= dt;
      if (d < 7 && this.nearChuff <= 0) { const v = clamp(1 - d / 7, 0, 1); Sfx.chuff(0.25 + v * 0.7, clamp((cj.stand.x - this.cam.cx()) / 10, -0.8, 0.8)); this.nearChuff = 0.36; }
    }
    if (this.tagT > 0) this.tagT -= dt;
    if (this.tapMark) { this.tapMark.t -= dt; if (this.tapMark.t <= 0) this.tapMark = null; }
    this.lastSave += dt; if (this.lastSave > 4) { this.lastSave = 0; this.saveNow(); }
  },
  arrive() {
    if (this.target) { const ex = this.target; this.target = null; this.faceYaw = ex.stand.yaw; setTimeout(() => this.inspect(ex), 260); }
  },
  inspect(ex) {
    const M = Michael; M.path = null; this.faceYaw = ex.stand.yaw;
    if (!ex.playable) { this.showTag(`${ex.name}: not restorable in this build yet`); Sfx.select(); return; }
    this.saveNow();
    this.go('casey', () => CaseyScene.enter());
  },
  walkTo(x, y, ex) {
    const r = Gallery.route(Michael.x, Michael.y, x, y);
    if (r && r.length) { Michael.path = r; this.target = ex || null; return true; }
    return false;
  },
  showTag(s) { this.tag = s; this.tagT = 2.6; },

  updateCasey(dt) {
    CaseyScene.update(dt);
    if (Input.hit('b')) this.backToGallery();
    if (Input.hit('x')) CaseyScene.nextHint();
    if (Input.hit('a')) CaseyScene.toggleMotor();
    // keyboard / stick turns the crank
    if (!CaseyScene.motor && Math.abs(Input.move.x) > 0.2) { const d = Input.move.x * dt * 2.2; CaseyScene.turn(d, true); CaseyScene.touch(); }
  },
  backToGallery() {
    CaseyScene.leave();
    this.go('gallery', () => { Michael.yaw = -Math.PI / 2; });
  },

  // ---------- pointer ----------
  pointer(type, x, y) {
    if (this.scene === 'casey') {
      if (type === 'down') { const b = this.hudHit(x, y); if (b) { b.fn(); return; } CaseyScene.pointerDown(x, y); }
      else if (type === 'move') CaseyScene.pointerMove(x, y); else CaseyScene.pointerUp(x, y);
      return;
    }
    if (type !== 'down') return;
    const b = this.hudHit(x, y); if (b) { b.fn(); return; }
    if (this.notesOpen) { this.notesTap(x, y); return; }
    // tap a display (generous target: the box and its plinth)
    const hitEx = this.exhibitAt(x, y);
    if (hitEx) {
      const s = hitEx.stand;
      if (Math.hypot(Michael.x - s.x, Michael.y - s.y) < 0.6) { this.inspect(hitEx); return; }
      this.walkTo(s.x, s.y, hitEx); this.tapMark = { x: s.x, y: s.y, t: 0.6 }; return;
    }
    // tap a figure or cabinet: say what it is and walk up to it
    const o = this.objectAt(x, y);
    const wx = (x + this.cam.x) / PX, wy = (y + this.cam.y) / (PX * DEPTH);
    if (o && o.kind === 'figure') this.showTag(FIGURE_NAMES[o.type] || '');
    if (o && o.kind === 'linerTable') this.showTag('Ocean liner model');
    const dest = o ? [clamp(wx, o.x0, o.x1), o.y1 + 0.6] : [wx, wy];
    if (this.walkTo(dest[0], dest[1])) this.tapMark = { x: dest[0], y: dest[1], t: 0.5 };
  },
  exhibitAt(x, y) {
    let best = null;
    for (const it of Gallery.interactives) {
      const o = it.obj, a = P3(o.x0, o.y1, 0, this.cam), b = P3(o.x1, o.y0, o.h + o.boxH, this.cam);
      if (x > a[0] - 14 && x < b[0] + 14 && y > b[1] - 14 && y < a[1] + 14) { const d = Math.abs(o.y1 - Michael.y); if (!best || o.y1 > best.obj.y1) best = it; }
    }
    return best && best.ex;
  },
  objectAt(x, y) {
    let best = null;
    for (const o of Gallery.objects) {
      if (o.kind === 'niche' || o.kind === 'pillar' || o.kind === 'baranger') continue;
      const a = P3(o.x0, o.y1, 0, this.cam), b = P3(o.x1, o.y0, o.h, this.cam);
      if (x > Math.min(a[0], b[0]) - 6 && x < Math.max(a[0], b[0]) + 6 && y > b[1] - 6 && y < a[1] + 6) if (!best || o.y1 > best.y1) best = o;
    }
    return best;
  },

  // ---------- Field Notes ----------
  openNotes() { this.notesOpen = true; Sfx.page(); this.notesSel = 9; },
  updateNotes(dt) {
    if (Input.hit('b') || Input.hit('y')) { this.notesOpen = false; Sfx.page(); return; }
    if (Input.hit('down')) this.notesSel = (this.notesSel + 1) % EXHIBITS.length;
    if (Input.hit('up')) this.notesSel = (this.notesSel + EXHIBITS.length - 1) % EXHIBITS.length;
    if (Input.hit('right')) this.notesSel = Math.min(EXHIBITS.length - 1, this.notesSel + 7);
    if (Input.hit('left')) this.notesSel = Math.max(0, this.notesSel - 7);
    if (Input.hit('a')) this.notesGo(EXHIBITS[this.notesSel]);
  },
  notesGo(ex) {
    this.notesOpen = false; Sfx.page();
    this.walkTo(ex.stand.x, ex.stand.y, ex.playable ? ex : null);
    if (!ex.playable) this.showTag(`Walking to ${ex.name}`);
  },
  notesRows() {
    const rows = []; const x0 = 140, y0 = 128, colW = 340, rowH = 44;
    EXHIBITS.forEach((ex, i) => { const col = i < 7 ? 0 : 1, row = i < 7 ? i : i - 7; rows.push({ ex, i, x: x0 + col * colW + (col ? 0 : 0), y: y0 + row * rowH, w: colW - 20, h: rowH - 6 }); });
    return rows;
  },
  notesTap(x, y) {
    for (const r of this.notesRows()) if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) { this.notesGo(r.ex); return; }
    if (x < 100 || x > 860 || y < 60 || y > 480) { this.notesOpen = false; Sfx.page(); }
  },

  // ---------- HUD ----------
  hudHit(x, y) { for (const b of this.hud) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return b; return null; },
  drawHud(g) {
    this.hud = [];
    const chip = (x, y, w, h, label, fn, icon) => {
      this.hud.push({ x: x - 6, y: y - 6, w: w + 12, h: h + 12, fn });
      g.fillStyle = 'rgba(28,22,16,.72)'; roundRect(g, x, y, w, h, h / 2); g.fill();
      g.strokeStyle = 'rgba(255,240,210,.22)'; g.lineWidth = 1.2; roundRect(g, x, y, w, h, h / 2); g.stroke();
      if (icon) icon(x + 22, y + h / 2);
      text(g, label, x + (icon ? 40 : w / 2), y + h / 2 + 1, 17, '#f6efe0', icon ? 'left' : 'center', 700);
    };
    const muted = Save.data.muted;
    const speaker = (cx, cy) => {
      g.fillStyle = '#f6efe0'; g.beginPath(); g.moveTo(cx - 9, cy - 4); g.lineTo(cx - 4, cy - 4); g.lineTo(cx + 2, cy - 9); g.lineTo(cx + 2, cy + 9); g.lineTo(cx - 4, cy + 4); g.lineTo(cx - 9, cy + 4); g.fill();
      g.strokeStyle = '#f6efe0'; g.lineWidth = 2;
      if (muted) { g.beginPath(); g.moveTo(cx + 6, cy - 5); g.lineTo(cx + 13, cy + 5); g.moveTo(cx + 13, cy - 5); g.lineTo(cx + 6, cy + 5); g.stroke(); }
      else { g.beginPath(); g.arc(cx + 3, cy, 6, -0.8, 0.8); g.stroke(); g.beginPath(); g.arc(cx + 3, cy, 11, -0.8, 0.8); g.stroke(); }
    };
    if (this.scene === 'gallery') {
      chip(VW - 300, 14, 150, 42, 'Field Notes', () => this.notesOpen ? (this.notesOpen = false) : this.openNotes(), (cx, cy) => { g.fillStyle = '#d9c48c'; g.fillRect(cx - 8, cy - 10, 16, 20); g.strokeStyle = '#6a5428'; g.lineWidth = 1.2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(cx - 5, cy - 5 + i * 5); g.lineTo(cx + 5, cy - 5 + i * 5); g.stroke(); } });
      chip(VW - 136, 14, 122, 42, muted ? 'Muted' : 'Sound', () => this.toggleSound(), speaker);
    } else {
      chip(14, 14, 150, 42, 'Gallery', () => this.backToGallery(), (cx, cy) => { g.strokeStyle = '#f6efe0'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + 4, cy - 8); g.lineTo(cx - 4, cy); g.lineTo(cx + 4, cy + 8); g.stroke(); });
      chip(VW - 136, 14, 122, 42, muted ? 'Muted' : 'Sound', () => this.toggleSound(), speaker);
    }
  },

  // ---------- render ----------
  render() {
    const g = this.g, c = this.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#100c09'; g.fillRect(0, 0, c.width, c.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.rot) { g.translate(0, this.vh); g.rotate(-Math.PI / 2); }
    g.translate(this.ox, this.oy); g.scale(this.scale, this.scale);
    g.save(); g.beginPath(); g.rect(0, 0, VW, VH); g.clip();
    if (this.scene === 'gallery') this.renderGallery(g); else CaseyScene.draw(g);
    this.drawHud(g);
    if (this.fade > 0) { g.fillStyle = `rgba(12,9,6,${this.fade})`; g.fillRect(0, 0, VW, VH); }
    g.restore();
  },
  renderGallery(g) {
    g.fillStyle = '#efe9dd'; g.fillRect(0, 0, VW, VH);
    Gallery.draw(g, this.cam);
    // tap target ring
    if (this.tapMark) { const p = P3(this.tapMark.x, this.tapMark.y, 0, this.cam), k = this.tapMark.t / 0.6; g.strokeStyle = `rgba(90,70,40,${k})`; g.lineWidth = 2; g.beginPath(); g.ellipse(p[0], p[1], 14 + (1 - k) * 10, (14 + (1 - k) * 10) * DEPTH, 0, 0, TAU); g.stroke(); }
    // gentle vignette from the ceiling lights
    const v = g.createRadialGradient(VW / 2, VH * 0.45, VH * 0.35, VW / 2, VH * 0.5, VH * 0.95); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,28,15,.28)'); g.fillStyle = v; g.fillRect(0, 0, VW, VH);
    // inspect prompt over the nearby display
    if (this.near && !this.notesOpen && !Michael.path) {
      const o = this.near.ex.obj, p = P3((o.x0 + o.x1) / 2, o.y1, o.h + o.boxH + 0.25, this.cam);
      const words = `Inspect ${this.near.ex.name}`;
      if (Input.lastDevice === 'keyboard' || Input.lastDevice === 'pad') prompt(g, 'A', words, p[0], p[1] - 8, 'center');
      else { g.font = '700 19px system-ui'; const w = g.measureText(words).width + 34; g.fillStyle = 'rgba(24,18,12,.82)'; roundRect(g, p[0] - w / 2, p[1] - 28, w, 38, 19); g.fill(); text(g, words, p[0], p[1] - 9, 19, '#f6efe0', 'center', 700); }
    }
    if (this.tag && this.tagT > 0) {
      g.globalAlpha = Math.min(1, this.tagT * 2); g.font = '700 18px system-ui'; const w = g.measureText(this.tag).width + 36;
      g.fillStyle = 'rgba(244,236,218,.95)'; roundRect(g, VW / 2 - w / 2, VH - 64, w, 38, 19); g.fill(); text(g, this.tag, VW / 2, VH - 45, 18, '#2a2118', 'center', 700); g.globalAlpha = 1;
    }
    if (this.tip) {
      const s = IS_TOUCH || Input.lastDevice === 'touch' ? 'Tap the floor to walk. Tap a display to inspect it.' : 'Arrow keys or click to walk. Enter inspects.';
      g.font = '700 18px system-ui'; const w = g.measureText(s).width + 40;
      g.fillStyle = 'rgba(24,18,12,.75)'; roundRect(g, VW / 2 - w / 2, VH - 64, w, 38, 19); g.fill(); text(g, s, VW / 2, VH - 45, 18, '#f6efe0', 'center', 700);
    }
    text(g, BUILD_ID, 12, VH - 12, 11, 'rgba(60,45,30,.55)', 'left', 600);
    if (this.notesOpen) this.drawNotes(g);
  },
  drawNotes(g) {
    g.fillStyle = 'rgba(10,8,6,.55)'; g.fillRect(0, 0, VW, VH);
    // the notebook: lined paper on a leather board
    g.fillStyle = '#4a2e1a'; roundRect(g, 104, 50, 752, 446, 14); g.fill();
    g.fillStyle = '#f3ead5'; roundRect(g, 116, 60, 728, 426, 8); g.fill();
    g.strokeStyle = 'rgba(70,110,160,.18)'; g.lineWidth = 1; for (let y = 120; y < 480; y += 22) { g.beginPath(); g.moveTo(124, y); g.lineTo(836, y); g.stroke(); }
    g.strokeStyle = 'rgba(180,60,60,.3)'; g.beginPath(); g.moveTo(480, 70); g.lineTo(480, 478); g.stroke();
    text(g, 'Field Notes: the Barangers', 140, 92, 26, '#2c2216', 'left', 700, 'serif');
    text(g, 'Tap one to walk there.', 820, 94, 15, '#6c5a40', 'right', 600);
    const statusCol = { untouched: '#8a7a62', 'partly repaired': '#b77a1e', running: '#3c7a3c', later: '#a99c86' };
    for (const r of this.notesRows()) {
      const st = r.ex.playable ? Save.exhibit(r.ex.id).status : 'later';
      if (this.notesSel === r.i && Input.lastDevice !== 'touch') { g.fillStyle = 'rgba(200,170,110,.25)'; roundRect(g, r.x - 6, r.y, r.w, r.h, 8); g.fill(); }
      text(g, r.ex.name, r.x + 4, r.y + r.h / 2, 19, r.ex.playable ? '#2a2118' : '#5d5141', 'left', 700);
      const lab = st === 'later' ? 'coming soon' : st;
      g.font = '700 13px system-ui'; const lw = g.measureText(lab).width + 18;
      g.fillStyle = statusCol[st]; roundRect(g, r.x + r.w - lw - 10, r.y + r.h / 2 - 11, lw, 22, 11); g.fill();
      text(g, lab, r.x + r.w - 10 - lw / 2, r.y + r.h / 2 + 1, 13, '#fff', 'center', 700);
    }
    text(g, `build ${BUILD_ID}`, 140, 468, 12, '#8a7a62', 'left', 600);
  },
};
const FIGURE_NAMES = { bear: "Hamm's bear", majorette: 'Majorette', parrot: 'Big red bird', unclesam: 'Uncle Sam', dogs: 'Dog & Sons', soldier: 'Uniformed figure' };
addEventListener('load', () => Game.init());
