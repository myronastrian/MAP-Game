// Pollack’s Treasure Hunt — game loop, scenes, touch/mouse/keyboard, HUD.
// Scenes: 'hub' (the collection), 'puzzle' (play a level), 'show' (close-up of one piece), 'casey' (fix Casey Jones).
'use strict';
const Game = {
  canvas: null, g: null, scale: 1, ox: 0, oy: 0, dpr: 1,
  scene: 'hub', fade: 0, press: null, mx: -99, my: -99, fadeTo: null, fadeCb: null, hud: [], showFrom: 'hub',

  init() {
    Save.load(); Collection.init(); Sfx.muted = !!Save.data.muted; Input.init();
    this.canvas = document.getElementById('game'); this.g = this.canvas.getContext('2d');
    Assets.preload(['assets/atlas.webp']);
    Hub.sel = clamp(Save.data.hubSel || 0, 0, EXHIBITS.length - 1); Hub.enter();
    // first time: straight into the first puzzle. After that: open on the collection.
    Assets.preload(['assets/m/suit.webp', 'assets/m/face.webp']); Photo.preload();
    this.scene = 'menu'; Menu.enter();   // always opens on the main menu
    addEventListener('resize', () => this.resize()); this.resize();
    const c = this.canvas;
    const pos = e => {
      const r = c.getBoundingClientRect(); let x = e.clientX - r.left, y = e.clientY - r.top;
      if (this.rot) { const t = x; x = this.vh - y; y = t; }   // portrait: game drawn sideways
      return [(x - this.ox) / this.scale, (y - this.oy) / this.scale];
    };
    c.addEventListener('pointerdown', e => { e.preventDefault(); Sfx.start(); Input.lastDevice = e.pointerType === 'mouse' ? 'mouse' : 'touch'; try { c.setPointerCapture(e.pointerId); } catch (_) {} this.pointer('down', ...pos(e), e.pointerId); });
    c.addEventListener('pointermove', e => { e.preventDefault(); if (e.pointerType === 'mouse') Input.lastDevice = 'mouse'; this.pointer('move', ...pos(e), e.pointerId); });
    c.addEventListener('pointerup', e => { e.preventDefault(); this.pointer('up', ...pos(e), e.pointerId); });
    c.addEventListener('pointercancel', e => this.pointer('up', -999, -999, e.pointerId));
    c.addEventListener('wheel', e => { e.preventDefault(); if (this.scene === 'inspect') { const [x, y] = pos(e); Inspect.zoomAt(x, y, Math.exp(-e.deltaY * 0.0022)); } }, { passive: false });
    addEventListener('keydown', () => Sfx.start());
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden) Save.write(); });
    addEventListener('pagehide', () => Save.write());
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
  go(scene, cb) { if (this.fadeTo) return; this.fadeTo = scene; this.fadeCb = cb; },

  // ---------- moving between scenes ----------
  playNext() {
    const n = Collection.allDone() ? Math.floor(Math.random() * LEVEL_COUNT) : Collection.nextLevel();
    Sfx.select(); Show.leave(); this.go('puzzle', () => Puzzle.start(n));
  },
  // the big Play button: finish a pending choice, watch the story the first time, otherwise the next level
  resume() {
    Sfx.select();
    if (Save.data.choosing) this.go('puzzle', () => { Puzzle.start(Math.max(0, Collection.nextLevel() - 1)); Puzzle.beginReveal(); });
    else if (!Save.data.storySeen && Collection.count() === 0) this.playStory(true);
    else this.playNext();
  },
  playStory(thenPlay) { Sfx.select(); this.go('story', () => Story.enter(thenPlay)); },
  openInspect(ex) { Sfx.select(); this.go('inspect', () => Inspect.enter(ex)); },
  closeInspect() { this.go('show'); },
  toMenu() { Show.leave(); this.go('menu', () => Menu.enter()); },
  toCollection(ex) { Show.leave(); this.go('hub', () => Hub.enter(ex)); },
  openShow(ex, from) { this.showFrom = from; Sfx.select(); this.go('show', () => Show.enter(EXHIBITS.indexOf(ex))); },
  backFromShow() {
    Show.leave(); const ex = Show.ex();
    if (this.showFrom === 'reveal') this.go('puzzle'); else this.go('hub', () => Hub.enter(ex));
  },
  openCasey() { Show.leave(); this.go('casey', () => CaseyFix.enter()); },
  backToGallery() { CaseyFix.leave(); this.go('show'); },   // Casey's "back" returns to its close-up

  // ---------- frame ----------
  frame(dt) {
    Input.poll();
    if (Input.hit('select')) this.toggleSound();
    if (this.fadeTo) { this.fade = Math.min(1, this.fade + dt / 0.36); if (this.fade >= 1) { this.scene = this.fadeTo; this.fadeTo = null; if (this.fadeCb) this.fadeCb(); this.fadeCb = null; } }
    else this.fade = Math.max(0, this.fade - dt / 0.4);
    const s = this.scene;
    if (s === 'inspect') Inspect.update(dt);
    else if (s === 'menu') Menu.update(dt);
    else if (s === 'story') Story.update(dt);
    else if (s === 'hub') { Hub.update(dt); if (Input.hit('b')) this.toMenu(); }
    else if (s === 'puzzle') { Puzzle.update(dt); if (Input.hit('b') && Puzzle.state !== 'reveal') this.toMenu(); }
    else if (s === 'show') { Show.update(dt); if (Input.hit('b') || Input.hit('y')) this.backFromShow(); }
    else this.updateCasey(dt);
    this.render();
    Input.endFrame();
  },
  toggleSound() { Save.data.muted = !Save.data.muted; Sfx.setMuted(Save.data.muted); Save.write(); },
  updateCasey(dt) {
    CaseyFix.update(dt);
    if (Input.hit('b')) this.backToGallery();
  },

  // ---------- pointer ----------
  pointer(type, x, y, id = 0) {
    if (type === 'down') this.press = { x, y, at: performance.now() };
    if (type !== 'up') { this.mx = x; this.my = y; }
    if (this.fadeTo) return;
    if (type === 'down') { const b = this.hudHit(x, y); if (b) { b.fn(); return; } }
    const s = this.scene;
    if (s === 'inspect') { Inspect.pointer(type, x, y, id); return; }
    if (s === 'menu') Menu.pointer(type, x, y);
    else if (s === 'story') Story.pointer(type, x, y);
    else if (s === 'hub') Hub.pointer(type, x, y);
    else if (s === 'puzzle') Puzzle.pointer(type, x, y);
    else if (s === 'show') { if (type === 'down') Show.pointer(x, y); }
    else {
      if (type === 'down') CaseyFix.pointerDown(x, y);
      else if (type === 'move') CaseyFix.pointerMove(x, y); else CaseyFix.pointerUp(x, y);
    }
  },

  // ---------- HUD ----------
  hudHit(x, y) { for (const b of this.hud) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return b; return null; },
  drawHud(g) {
    this.hud = [];
    const chip = (x, y, w, h, label, fn, icon) => {
      this.hud.push({ x: x - 6, y: y - 6, w: w + 12, h: h + 12, fn });
      const P = this.press, pr = P && performance.now() - P.at < 180 && P.x > x - 6 && P.x < x + w + 6 && P.y > y - 6 && P.y < y + h + 6;
      if (pr) { g.save(); g.translate(x + w / 2, y + h / 2); g.scale(0.94, 0.94); g.translate(-x - w / 2, -y - h / 2); }
      g.fillStyle = 'rgba(0,0,0,.45)'; Theme.deco(g, x + 1, y + 4, w, h, 10); g.fill();
      g.fillStyle = goldFill(g, y, y + h); Theme.deco(g, x, y, w, h, 10); g.fill();
      const lq = g.createLinearGradient(0, y, 0, y + h); lq.addColorStop(0, '#1f2d5a'); lq.addColorStop(1, '#0b1128'); g.fillStyle = lq; Theme.deco(g, x + 2.5, y + 2.5, w - 5, h - 5, 9); g.fill();
      g.strokeStyle = 'rgba(233,207,142,.35)'; g.lineWidth = 1; Theme.deco(g, x + 6, y + 6, w - 12, h - 12, 7); g.stroke();
      if (pr) g.restore();
      if (icon) icon(x + 22, y + h / 2);
      text(g, label, x + (icon ? 40 : w / 2), y + h / 2 + 1, 17, CREAM, icon ? 'left' : 'center', 800);
    };
    const muted = Save.data.muted;
    const speaker = (cx, cy) => {
      g.fillStyle = '#f6efe0'; g.beginPath(); g.moveTo(cx - 9, cy - 4); g.lineTo(cx - 4, cy - 4); g.lineTo(cx + 2, cy - 9); g.lineTo(cx + 2, cy + 9); g.lineTo(cx - 4, cy + 4); g.lineTo(cx - 9, cy + 4); g.fill();
      g.strokeStyle = '#f6efe0'; g.lineWidth = 2;
      if (muted) { g.beginPath(); g.moveTo(cx + 6, cy - 5); g.lineTo(cx + 13, cy + 5); g.moveTo(cx + 13, cy - 5); g.lineTo(cx + 6, cy + 5); g.stroke(); }
      else { g.beginPath(); g.arc(cx + 3, cy, 6, -0.8, 0.8); g.stroke(); g.beginPath(); g.arc(cx + 3, cy, 11, -0.8, 0.8); g.stroke(); }
    };
    const back = (cx, cy) => { g.strokeStyle = '#f6efe0'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + 4, cy - 8); g.lineTo(cx - 4, cy); g.lineTo(cx + 4, cy + 8); g.stroke(); };
    const s = this.scene;
    if (s === 'story' || s === 'inspect') return;   // these draw their own buttons
    if (s === 'puzzle' && Puzzle.state !== 'reveal') chip(14, 14, 130, 42, 'Menu', () => this.toMenu(), back);
    else if (s === 'hub') chip(14, 14, 130, 42, 'Menu', () => this.toMenu(), back);
    else if (s === 'show') chip(14, 14, 168, 42, this.showFrom === 'reveal' ? 'Back' : 'Collection', () => this.backFromShow(), back);
    else if (s === 'casey') chip(14, 14, 150, 42, 'Back', () => this.backToGallery(), back);
    chip(VW - 136, 14, 122, 42, muted ? 'Muted' : 'Sound', () => this.toggleSound(), speaker);
  },

  // ---------- render ----------
  render() {
    const g = this.g, c = this.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = INK; g.fillRect(0, 0, c.width, c.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.rot) { g.translate(0, this.vh); g.rotate(-Math.PI / 2); }
    g.translate(this.ox, this.oy); g.scale(this.scale, this.scale);
    g.save(); g.beginPath(); g.rect(0, 0, VW, VH); g.clip();
    const s = this.scene;
    if (s === 'inspect') Inspect.draw(g); else if (s === 'menu') Menu.draw(g); else if (s === 'story') Story.draw(g); else if (s === 'hub') Hub.draw(g); else if (s === 'puzzle') Puzzle.draw(g); else if (s === 'show') Show.draw(g); else CaseyFix.draw(g);
    this.drawHud(g);
    if (this.fade > 0) Theme.wipe(g, this.fade);
    g.restore();
  },
};
addEventListener('load', () => Game.init());
