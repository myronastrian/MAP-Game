// Pollack’s Treasure Hunt — game loop, scenes, touch/mouse/keyboard, HUD.
// Scenes: 'hub' (the collection), 'puzzle' (play a level), 'show' (close-up of one piece), 'casey' (fix Casey Jones).
'use strict';
const Game = {
  canvas: null, g: null, scale: 1, ox: 0, oy: 0, dpr: 1,
  scene: 'hub', fade: 0, press: null, mx: -99, my: -99, fadeTo: null, fadeCb: null, hud: [], showFrom: 'hub',

  init() {
    Save.load(); Collection.init(); Sfx.muted = !!Save.data.muted; Input.init(); Theme.lite = Save.data.lite === BUILD_ID;   // each new version re-checks the phone's speed
    Ready.init();
    this.canvas = document.getElementById('game'); this.g = this.canvas.getContext('2d');
    Assets.preload(['assets/atlas.webp']);
    Hub.list = []; Hub.enter(EXHIBITS.find(e => e.b.id === Save.data.hubId));
    // first time: straight into the first puzzle. After that: open on the collection.
    Assets.preload(['assets/m/suit.webp', 'assets/m/face.webp']); Photo.preload();
    if (!Save.data.xmasSeen) { this.scene = 'xmas'; Xmas.enter(); } else { this.scene = 'menu'; Menu.enter(); }   // a Christmas card the very first time, then always the main menu
    addEventListener('resize', () => this.resize()); if (window.visualViewport) visualViewport.addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120)); this.resize();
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
    document.addEventListener('visibilitychange', () => {   // save, and let the phone rest, while the game is out of sight
      if (document.hidden) { if (this.scene === 'puzzle') Puzzle.pause(); Save.write(); if (Sfx.ctx && Sfx.ctx.state === 'running') Sfx.ctx.suspend(); }
      else if (Sfx.ctx && Sfx.ctx.state === 'suspended') Sfx.ctx.resume();
    });
    addEventListener('pagehide', () => Save.write());
    let last = performance.now();
    const loop = now => { const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; if (raw < 0.5) Perf.sample(raw); this.frame(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  },
  // The screen as the phone really has it: the canvas fills the whole layout (CSS inset:0), and its
  // pixels are the device's own pixels. iOS home-screen apps can report a shrunken visualViewport or a
  // zoom at launch, so the size comes from the laid-out canvas and any zoom is folded into the sharpness.
  measure() {
    const c = this.canvas, de = document.documentElement, vv = window.visualViewport;
    let w = c.clientWidth || de.clientWidth || innerWidth, h = c.clientHeight || de.clientHeight || innerHeight;
    if (navigator.standalone && screen.width && screen.height) {   // iOS home-screen app: its page can come up ~60px short of the real screen, so use the screen itself
      const land = innerWidth > innerHeight; w = innerWidth; h = innerHeight; const sw = land ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height), sh = land ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
      if (sw >= w - 2 && sh >= h - 2) { w = sw; h = sh; }
    }
    let dpr = (devicePixelRatio || 1) * (vv && vv.scale > 1 ? vv.scale : 1);
    const phone = (IS_TOUCH || navigator.maxTouchPoints > 0) && Math.min(screen.width, screen.height) <= 520;
    if (phone && dpr < 2) dpr = 3;   // every iPhone screen is at least 2x; never draw a phone at 1x
    dpr = Math.min(4, Math.max(1, dpr));
    while (w * h * dpr * dpr > 16e6 && dpr > 1) dpr -= 0.25;   // stay under the browser's biggest canvas
    return { w: Math.round(w), h: Math.round(h), dpr };
  },
  resize() {
    const M = this.measure(), w = M.w, h = M.h;
    this.dpr = M.dpr;   // always the screen's full sharpness (3x on most iPhones)
    this.sizeKey = w + 'x' + h + '@' + this.dpr;
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    if (navigator.standalone) { this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px'; }
    this.orient(document.getElementById('cert'));
    // On a phone held upright (or an app view that won't rotate) draw the game sideways so it fills the screen.
    this.rot = h > w * 1.1 && (IS_TOUCH || navigator.maxTouchPoints > 0);
    this.vw = w; this.vh = h;
    const ew = this.rot ? h : w, eh = this.rot ? w : h;
    this.scale = Math.min(ew / VW, eh / VH); this.ox = (ew - VW * this.scale) / 2; this.oy = (eh - VH * this.scale) / 2;
  },
  // an HTML overlay (the certificate) turned the same way as the game: sideways when the phone is upright
  orient(el) {
    if (!el) return; const w = this.vw, h = this.vh, W = this.rot ? h : w, H = this.rot ? w : h;
    if (this.rot) Object.assign(el.style, { inset: 'auto', left: '0', top: '0', width: h + 'px', height: w + 'px', transformOrigin: '0 0', transform: `translate(0px, ${h}px) rotate(-90deg)`, boxSizing: 'border-box' });
    else Object.assign(el.style, { transform: '', inset: '0', width: 'auto', height: 'auto', boxSizing: 'border-box' });
    const im = el.querySelector('img'); if (im) Object.assign(im.style, { maxWidth: Math.round(W * 0.92) + 'px', maxHeight: Math.round(H * 0.66) + 'px' });
  },
  go(scene, cb) { if (this.fadeTo) return; this.fadeTo = scene; this.fadeCb = cb; },

  // ---------- moving between scenes ----------
  playNext() {
    const n = Collection.free() ? Math.floor(Math.random() * LEVEL_COUNT) : Collection.nextLevel();
    Sfx.select(); Show.leave(); this.go('puzzle', () => Puzzle.start(n));
  },
  // the big Play button: finish a pending choice, watch the story the first time, otherwise the next level
  resume() {
    Sfx.select();
    if (Save.data.choosing) this.go('puzzle', () => { Puzzle.start(Math.max(0, Collection.nextLevel() - 1)); Puzzle.beginReveal(); });
    else if (!Save.data.storySeen && Collection.count() === 0) this.playStory(true);
    else this.playNext();
  },
  playDaily() {
    Sfx.select(); Show.leave();
    if (Save.data.dailyDay !== Daily.key()) { Save.data.dailyDay = Daily.key(); delete Save.data.tries.daily; }
    this.go('puzzle', () => Puzzle.start(Daily.level(), true));
  },
  goExtra(s) { Sfx.select(); Menu.panel = null; Show.leave(); this.go(s, () => XS[s].enter()); },
  playStory(thenPlay) { Sfx.select(); this.go('story', () => Story.enter(thenPlay)); },
  openInspect(ex) { Sfx.select(); this.go('inspect', () => Inspect.enter(ex)); },
  closeInspect() { this.go('show'); },
  toMenu() { Show.leave(); this.go('menu', () => Menu.enter()); },
  goWing(ex, from = 'menu') { Sfx.select(); Menu.panel = null; Show.leave(); this.go('wing', () => Wing.enter(ex, from)); },
  seeCollection(ex) { if ((ex && ex.mus) || (!ex && Collection.allDone() && Collection.wingCount())) this.goWing(ex); else this.toCollection(ex); },
  toCollection(ex) { Show.leave(); this.go('hub', () => Hub.enter(ex)); },
  openShow(ex, from) { this.showFrom = from; Sfx.select(); this.go('show', () => Show.enter(Hub.list.indexOf(ex))); },
  backFromShow() {
    Show.leave(); const ex = Show.ex();
    if (this.showFrom === 'reveal') this.go('puzzle'); else if (this.showFrom === 'shelves') this.go('shelves'); else this.go('hub', () => Hub.enter(ex));
  },
  openCasey() { Show.leave(); this.go('casey', () => CaseyFix.enter()); },
  backToGallery() { CaseyFix.leave(); this.go('show'); },   // Casey's "back" returns to its close-up

  // ---------- frame ----------
  frame(dt) {
    {   // a home-screen app can open before iOS has settled its size: check every frame so the canvas is never stretched
      const M = this.measure();
      if (M.w + 'x' + M.h + '@' + M.dpr !== this.sizeKey) this.resize();
    }
    Input.poll();
    if (Input.hit('select')) this.toggleSound();
    if (this.fadeTo) { this.fade = Math.min(1, this.fade + dt / 0.36); if (this.fade >= 1) { this.scene = this.fadeTo; this.fadeTo = null; if (this.fadeCb) this.fadeCb(); this.fadeCb = null; } }
    else if (this.fade > 0 && !this.ready() && (this.holdT = (this.holdT || 0) + dt) < 1.6) this.fade = 1;   // doors stay shut until the photos are sharp
    else { this.fade = Math.max(0, this.fade - dt / 0.4); if (this.fade <= 0) this.holdT = 0; }
    const s = this.scene;
    if (s === 'inspect') Inspect.update(dt);
    else if (s === 'menu') Menu.update(dt);
    else if (s === 'story') Story.update(dt);
    else if (s === 'hub') { Hub.update(dt); if (Input.hit('b')) this.toMenu(); }
    else if (s === 'puzzle') { Puzzle.update(dt); if (Input.hit('b') && Puzzle.state !== 'reveal' && !Puzzle.pause()) this.toMenu(); }
    else if (s === 'show') { Show.update(dt); if (Input.hit('b') || Input.hit('y')) this.backFromShow(); }
    else if (XS[s]) XS[s].update(dt);
    else this.updateCasey(dt);
    if (!this.fadeTo) Stats.add('time', dt);
    if (s !== 'puzzle' && !this.fadeTo) {   // soft lounge music in the menu and collection; silence in the story and workshop
      const want = s === 'menu' || s === 'hub' || s === 'show' || s === 'slides' || s === 'shelves' || s === 'quiz' || s === 'finale';
      if (want && Music.mode !== 'calm') Music.play(7, true); else if (!want && Music.on) Music.stop();
    }
    if (s === 'puzzle' && Music.mode === 'calm') Music.stop(0.3);
    Music.tick();
    this.render();
    if (!this.splashGone && ((this.ready() && Assets.img('assets/art/menu.webp')) || performance.now() > 6000)) {   // the HTML launch screen fades once the first painted frame is up
      this.splashGone = true; const sp = document.getElementById('splash'); if (sp) { sp.style.opacity = '0'; setTimeout(() => sp.remove(), 600); }
    }
    Input.endFrame();
  },
  // the photos a screen needs before it's shown, so nothing appears blurry and then sharpens
  ready() {
    const s = this.scene, ok = p => !!Assets.img(p), b = e => e && ok('assets/b/' + e.b.id + '.webp');
    if (s === 'menu') return ok('assets/art/menu.webp') && ok(MUS('michael_bosch2')) && b(Menu.feat) && Theme.fontGen() !== 1;
    if (s === 'hub') { const e = Hub.ex && Hub.ex(); return !e || b(e) || !Collection.has(e); }
    if (s === 'show') { const e = Show.ex(); return !e || ok('assets/hd/' + e.b.id + '.webp'); }
    if (s === 'puzzle') return ok(LEVEL_ART(Puzzle.lvl)) && (Puzzle.state !== 'reveal' || Puzzle.prizes.every(e => e.mus ? !!wingSheet(e.b) : b(e)));
    if (s === 'xmas' || s === 'finale') return ok('assets/art/menu.webp') && ok(MUS('michael_bosch2'));
    return true;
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
    else if (XS[s]) XS[s].pointer(type, x, y);
    else {
      if (type === 'down') CaseyFix.pointerDown(x, y);
      else if (type === 'move') CaseyFix.pointerMove(x, y); else CaseyFix.pointerUp(x, y);
    }
  },

  // ---------- HUD ----------
  hudHit(x, y) { for (const b of this.hud) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return b; return null; },
  drawHud(g) {
    this.hud = [];
    // HUD chips: frosted-glass pills with a line icon
    const chip = (x, y, w, h, label, fn, icon) => {
      this.hud.push({ x: x - 6, y: y - 6, w: w + 12, h: h + 12, fn });
      const P = this.press, pr = P && performance.now() - P.at < 180 && P.x > x - 6 && P.x < x + w + 6 && P.y > y - 6 && P.y < y + h + 6;
      const hv = Input.lastDevice === 'mouse' && this.mx > x && this.mx < x + w && this.my > y && this.my < y + h;
      g.save(); if (pr) { g.translate(x + w / 2, y + h / 2); g.scale(0.94, 0.94); g.translate(-x - w / 2, -y - h / 2); }
      g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.fillStyle = hv ? 'rgba(66,54,38,.92)' : 'rgba(20,16,13,.78)'; Theme.rr(g, x, y, w, h, h / 2); g.fill(); g.restore();
      g.strokeStyle = hv ? 'rgba(242,196,90,.7)' : UI.lineHi; g.lineWidth = 1; Theme.rr(g, x + 0.5, y + 0.5, w - 1, h - 1, h / 2); g.stroke();
      Theme.icon(g, icon, x + 24, y + h / 2, 19, UI.text);
      text(g, label, x + 44, y + h / 2 + 0.5, 18, UI.text, 'left', 700);
      g.restore();
    };
    const muted = Save.data.muted;
    const s = this.scene;
    if (s === 'story' || s === 'inspect' || s === 'xmas') return;   // these draw their own buttons
    if (s === 'puzzle' && Puzzle.state !== 'reveal') chip(16, 14, 124, 48, 'Menu', () => { if (!Puzzle.pause()) this.toMenu(); }, 'back');
    else if (s === 'wing') chip(16, 14, 124, 48, Wing.from === 'reveal' ? 'Back' : 'Menu', () => Wing.back(), 'back');
    else if (s === 'hub' || s === 'slides' || s === 'shelves' || s === 'quiz') chip(16, 14, 124, 48, 'Menu', () => this.toMenu(), 'back');
    else if (s === 'show') chip(16, 14, this.showFrom === 'reveal' ? 116 : 164, 48, this.showFrom === 'reveal' ? 'Back' : 'Collection', () => this.backFromShow(), 'back');
    else if (s === 'casey') chip(16, 14, 116, 48, 'Back', () => this.backToGallery(), 'back');
    chip(VW - 140, 14, 124, 48, muted ? 'Muted' : 'Sound', () => this.toggleSound(), muted ? 'mute' : 'sound');
  },

  // ---------- render ----------
  render() {
    const g = this.g, c = this.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0a0806'; g.fillRect(0, 0, c.width, c.height);
    {   // the wide iPhone edges: the painted hall, softly blurred and dimmed, instead of empty bars
      const bw = this.ox * this.dpr, bh = this.oy * this.dpr, ew = (this.rot ? c.height : c.width), eh = (this.rot ? c.width : c.height);
      if ((bw > 2 || bh > 2) && Assets.img('assets/art/menu.webp')) { g.save(); if (this.rot) { g.translate(0, c.height); g.rotate(-Math.PI / 2); } g.globalAlpha = 0.55; g.drawImage(Photo.backdrop(0, 0.6, 3), -ew * 0.1, -eh * 0.1, ew * 1.2, eh * 1.2); g.restore(); }
    }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.rot) { g.translate(0, this.vh); g.rotate(-Math.PI / 2); }
    g.translate(this.ox, this.oy); g.scale(this.scale, this.scale);
    g.save(); g.beginPath(); g.rect(0, 0, VW, VH); g.clip();
    const s = this.scene;
    if (s === 'inspect') Inspect.draw(g); else if (s === 'menu') Menu.draw(g); else if (s === 'story') Story.draw(g); else if (s === 'hub') Hub.draw(g); else if (s === 'puzzle') Puzzle.draw(g); else if (s === 'show') Show.draw(g); else if (XS[s]) XS[s].draw(g); else CaseyFix.draw(g);
    this.drawHud(g);
    Theme.post(g, performance.now() / 1000);
    if (this.fade > 0) Theme.wipe(g, this.fade);
    g.restore();
  },
};
const XS = { xmas: Xmas, slides: Slides, shelves: Shelves, quiz: Quiz, finale: Finale, wing: Wing };
addEventListener('load', () => Game.init());
