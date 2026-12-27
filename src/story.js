// Pollack’s Treasure Hunt — the main menu and the opening story (told visual-novel style, plays once, skippable).
'use strict';
function drawMichael(g, x, base, h, t, alpha = 1) {
  const im = Assets.img('assets/m/suit_hd.webp') || Assets.img('assets/m/suit.webp'); if (!im) return;
  const w = h * im.width / im.height, br = 1 + Math.sin(t * 1.4) * 0.004;
  g.save(); g.globalAlpha = alpha;
  // a soft contact shadow, and a long one falling away from the spotlight
  const sh = g.createRadialGradient(x, base, 2, x, base, w * 0.75); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.save(); g.translate(x, base); g.scale(1, 0.16); g.translate(-x, -base); g.fillRect(x - w, base - w, w * 2, w * 2); g.restore();
  g.drawImage(im, x - w / 2, base - h * br, w, h * br);
  g.restore();
}

// ---------- main menu ----------
const Menu = {
  t: 0, ui: [], feat: null, panel: null, code: '', codeMsg: '', codeT: 0, codeShake: 0, keysOn: false,
  enter() {
    this.t = 0; this.panel = null; this.code = ''; this.codeMsg = '';
    if (!this.askedInstall && Panels.installNeeded()) { this.askedInstall = true; this.panel = 'install'; }
    if (!this.keysOn) { this.keysOn = true; addEventListener('keydown', e => { if (Game.scene === 'menu' && this.panel === 'settings' && /^[0-9]$/.test(e.key)) this.digit(e.key); if (Game.scene === 'menu' && this.panel && e.key === 'Backspace') this.code = this.code.slice(0, -1); }); }
    const have = EXHIBITS.filter(e => Collection.has(e));
    this.feat = have.length ? have[Math.floor(Math.random() * have.length)] : EXHIBITS.find(e => e.playable);
    Assets.img('assets/b/' + this.feat.b.id + '.webp');
  },
  update(dt) {
    this.t += dt; this.codeT = Math.max(0, this.codeT - dt); this.codeShake = Math.max(0, this.codeShake - dt * 3);
    if (this.panel) { if (Input.hit('b')) this.closePanel(); return; }
    if (Input.hit('a') || Input.hit('start')) Game.resume();
  },
  openSettings() { Sfx.select(); this.panel = 'settings'; this.code = ''; this.codeMsg = ''; },
  closePanel() { Sfx.page(); this.panel = this.panel === 'backup' || this.panel === 'reset' ? 'settings' : null; this.code = ''; },
  // the secret code: four digits on a brass keypad
  digit(d) {
    if (this.code.length >= 4) this.code = '';
    this.code += d; Smp.play('tap', { gain: 0.8, rate: 0.9 + Number(d) * 0.03 }) || Sfx.tone(Sfx.now(), 0.06, { f: 700 + Number(d) * 40, gain: 0.04 });
    if (this.code.length === 4) setTimeout(() => this.checkCode(), 250);
  },
  checkCode() {
    if (this.code === '1136') {
      for (const e of EXHIBITS) Save.data.got[e.b.id] = 1;
      delete Save.data.offer; delete Save.data.choosing; Save.write();
      this.codeMsg = 'Every piece is now in your collection!'; this.codeT = 4;
      const t = Sfx.now(); [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => Sfx.musicBox(t + k * 0.09, f, k === 0)); Sfx.success(); Smp.play('register', { gain: 0.6 });
      this.feat = EXHIBITS[Math.floor(Math.random() * EXHIBITS.length)]; Assets.img('assets/b/' + this.feat.b.id + '.webp');
    } else if (this.code === '0000') { this.code = ''; this.panel = 'reset'; Sfx.select(); return;
    } else { this.codeMsg = 'Not quite. Try again.'; this.codeT = 2; this.codeShake = 1; Sfx.tone(Sfx.now(), 0.2, { f: 200, gain: 0.05 }); }
    this.code = '';
  },
  drawSettings(g) {
    const t = this.t; g.fillStyle = 'rgba(4,6,12,.72)'; g.fillRect(0, 0, VW, VH);
    this.ui = [{ x: 0, y: 0, w: VW, h: VH, fn: () => {} }];   // swallow taps outside the panel
    Theme.panel(g, 180, 52, 600, 436, { r: 24 });
    text(g, 'Settings', 222, 96, 26, UI.text, 'left', 700, 'display');
    Theme.roundButton(this.ui, g, 738, 94, 20, 'close', () => this.closePanel());
    g.fillStyle = UI.line; g.fillRect(204, 126, 552, 1);
    // left column: sound, music, easy mode and the backup code
    const muted = !!Save.data.muted, mOff = !!Save.data.musicOff, easy = !!Save.data.easy;
    const row = (y, label, on, fn, icon) => {
      text(g, label, 222, y, 18, '#ffffff', 'left', 700);
      Theme.button(this.ui, g, 382, y, 104, 42, on ? 'On' : 'Off', fn, { icon, size: 17, main: on, t });
    };
    row(166, 'Sound', !muted, () => Game.toggleSound(), muted ? 'mute' : 'sound');
    row(220, 'Music', !mOff, () => { Save.data.musicOff = !mOff; Save.write(); Music.refresh(); Sfx.select(); }, 'film');
    row(274, 'Easy mode', easy, () => { Save.data.easy = !easy; Save.write(); Sfx.select(); }, 'star');
    text(g, easy ? 'Slower jewels and fewer colours.' : 'Turn on for slower jewels.', 222, 306, 14, UI.goldHi, 'left', 600);
    Theme.button(this.ui, g, 320, 358, 200, 46, 'Backup code', () => { Sfx.select(); this.copied = false; this.panel = 'backup'; }, { icon: 'lock', size: 17, t });
    Theme.button(this.ui, g, 320, 420, 200, 48, 'Done', () => this.closePanel(), { size: 17, main: true, t });
    text(g, 'Version ' + BUILD_ID + '  ·  ' + Math.round(Game.dpr * 10) / 10 + 'x sharp  ·  ' + Game.canvas.width + '×' + Game.canvas.height, 320, 466, 13, 'rgba(245,241,234,.55)', 'center', 600);
    // right column: the secret code keypad
    g.fillStyle = UI.line; g.fillRect(450, 146, 1, 316);
    text(g, 'Secret code', 616, 150, 16, UI.goldHi, 'center', 700);
    const sh = Math.sin(t * 50) * this.codeShake * 8;
    for (let k = 0; k < 4; k++) { const x = 562 + k * 36 + sh; g.fillStyle = 'rgba(255,255,255,.06)'; Theme.rr(g, x - 14, 168, 28, 34, 8); g.fill(); g.strokeStyle = k === this.code.length ? 'rgba(242,196,90,.8)' : UI.lineHi; g.lineWidth = 1; Theme.rr(g, x - 13.5, 168.5, 27, 33, 8); g.stroke(); if (k < this.code.length) { g.fillStyle = UI.gold; g.beginPath(); g.arc(x, 185, 5, 0, TAU); g.fill(); } }
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '\u2190', '0', ''];
    keys.forEach((kk, i) => {
      if (!kk) return; const x = 556 + (i % 3) * 60, y = 240 + Math.floor(i / 3) * 56;
      const P = Game.press, pr = P && performance.now() - P.at < 160 && Math.abs(P.x - x) < 26 && Math.abs(P.y - y) < 24;
      const hv = Input.lastDevice === 'mouse' && Math.hypot(Game.mx - x, Game.my - y) < 23;
      g.save(); g.translate(x, y); if (pr) g.scale(0.9, 0.9);
      g.fillStyle = pr ? 'rgba(242,196,90,.3)' : hv ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.07)'; g.beginPath(); g.arc(0, 0, 23, 0, TAU); g.fill();
      g.strokeStyle = hv ? 'rgba(242,196,90,.6)' : UI.line; g.lineWidth = 1; g.stroke();
      if (kk === '\u2190') Theme.icon(g, 'back', 0, 0, 18, UI.text); else text(g, kk, 0, 1, 21, UI.text, 'center', 600, 'display');
      g.restore();
      this.ui.push({ x: x - 28, y: y - 26, w: 56, h: 52, fn: () => { if (kk === '\u2190') this.code = this.code.slice(0, -1); else this.digit(kk); } });
    });
    if (this.codeT > 0) { g.globalAlpha = clamp(this.codeT, 0, 1); text(g, this.codeMsg, 616, 466, 13.5, this.codeMsg.startsWith('Every') ? UI.goldHi : '#ff9a8a', 'center', 600); g.globalAlpha = 1; }
  },
  pointer(type, x, y) { if (type !== 'down') return; if (this.panel) { for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } } return; } for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } } },
  draw(g) {
    this.ui = []; const t = this.t, n = Collection.count(), E = Theme.ease;
    const art = Assets.img('assets/art/menu.webp');
    if (art) { const z = 1.03 + Math.sin(t * 0.08) * 0.01; Photo.cover(g, art, 0, 0, VW, VH, z, 0.5, 0.55);
      const dk = g.createLinearGradient(0, 0, 0, VH); dk.addColorStop(0, 'rgba(5,7,14,.55)'); dk.addColorStop(0.45, 'rgba(5,7,14,.28)'); dk.addColorStop(1, 'rgba(5,7,14,.7)'); g.fillStyle = dk; g.fillRect(0, 0, VW, VH);
      const cc = g.createRadialGradient(480, 300, 60, 480, 300, 300); cc.addColorStop(0, 'rgba(5,7,14,.45)'); cc.addColorStop(1, 'rgba(5,7,14,0)'); g.fillStyle = cc; g.fillRect(0, 0, VW, VH);
      Theme.rays(g, 480, 96, t, 0.5); Theme.motes(g, t, 26); Theme.vignette(g, 0.6); }
    else Theme.bg(g, t, 480, 96, { rayA: 0.55 });
    // Michael, left: his real photograph on a card, to match the featured piece on the right
    const mIn = E.out((t - 0.2) / 0.9), mcx = 142 - (1 - mIn) * 50, mcw = 214, mch = 268, mcy = 300;
    if (mIn > 0) { g.save(); g.globalAlpha = mIn;
      Theme.panel(g, mcx - mcw / 2, mcy - mch / 2, mcw, mch, { r: 20 });
      const ph = Assets.img(MUS('michael_bosch2'));
      if (ph) { g.save(); Theme.rr(g, mcx - mcw / 2 + 8, mcy - mch / 2 + 8, mcw - 16, 188, 14); g.clip(); Photo.cover(g, ph, mcx - mcw / 2 + 8, mcy - mch / 2 + 8, mcw - 16, 188, 1.02 + Math.sin(t * 0.1) * 0.01, 0.66, 0.2); g.restore(); }
      text(g, 'Michael Pollack', mcx, mcy + mch / 2 - 46, 21, '#ffffff', 'center', 700, 'display');
      text(g, 'Founder of the museum', mcx, mcy + mch / 2 - 20, 14, UI.goldHi, 'center', 600);
      g.restore(); }
    // the featured piece on a glass card, right
    const fIn = E.out((t - 0.45) / 0.9), have = Collection.has(this.feat), cw = 214, ch = 268, fx = 818 + (1 - fIn) * 50, fy = 300;
    g.save(); g.globalAlpha = fIn;
    Theme.panel(g, fx - cw / 2, fy - ch / 2, cw, ch, { r: 20 });
    { const sp = g.createRadialGradient(fx, fy - 20, 4, fx, fy - 10, 120); sp.addColorStop(0, 'rgba(255,214,150,.2)'); sp.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = sp; g.fillRect(fx - cw / 2, fy - ch / 2, cw, ch); }
    const fb = fy + 40, r = drawPiece(g, this.feat, fx, fb, cw - 34, 136, false, fIn * (have ? 1 : 0.92)); g.globalAlpha = fIn;
    if (!have) { g.fillStyle = 'rgba(8,10,20,.3)'; g.fillRect(r.x, r.y, r.w, r.h); }
    else { const im = Assets.img('assets/b/' + this.feat.b.id + '.webp'); if (im) { const pts = Show.glintPoints(im); g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 3; s++) { const ph = (t * 0.6 + s / 3) % 1, p = pts[Math.floor(rng(Math.floor(t * 0.6 + s / 3) * 13 + s)() * pts.length)]; if (p) glint(g, r.x + p[0] * r.w, r.y + p[1] * r.h, 5, Math.sin(ph * Math.PI)); } g.restore(); } }
    Theme.pill(g, fx, fy - ch / 2 + 26, have ? 'ON DISPLAY' : 'IN THE VAULT', { size: 12, track: 1.5 });
    g.fillStyle = UI.line; g.fillRect(fx - cw / 2 + 18, fb + 12, cw - 36, 1);
    { const T = Decor.fitTitle(g, this.feat.b.t, cw - 26, 21); T.lines.forEach((ln, k) => text(g, ln, fx, fb + 34 + (k - (T.lines.length - 1) / 2) * T.size, T.size, UI.text, 'center', 700, 'display')); }
    text(g, `${this.feat.b.m}  ·  ${this.feat.b.y}`, fx, fb + 62, 14, UI.goldHi, 'center', 600);
    g.restore();
    // the title
    Theme.logo(g, 480, 100, t, 1, t);
    // buttons rise in one after another
    const bIn = k => E.back((t - 0.9 - k * 0.12) / 0.55), sub = Save.data.choosing ? 'Choose your new piece' : n === 0 && !Save.data.storySeen ? 'Start here' : Collection.free() ? 'Any level you like' : `Level ${Collection.nextLevel() + 1} of ${LEVEL_COUNT}`;
    const bt = (k, x, y, w, h, label, fn, opt) => { const a = bIn(k); Theme.button(this.ui, g, x, y, w, h, label, fn, Object.assign({ t, alpha: clamp(a, 0, 1), dy: (1 - a) * 30 }, opt)); };
    bt(0, 480, 256, 300, 84, 'Play', () => Game.resume(), { main: true, sub, size: 32, pulse: true, icon: 'play', r: 22 });
    if (Collection.allDone()) {   // all 147 Barangers in: the collection and the Museum Wing side by side
      bt(1, 403, 334, 146, 56, 'Barangers', () => Game.toCollection(), { size: 18, icon: 'grid' });
      bt(1, 557, 334, 146, 56, `Museum ${Collection.wingCount()}`, () => Game.goWing(), { size: 18, icon: 'star' });
    } else bt(1, 480, 334, 300, 56, `My Collection  ·  ${n} of ${EXHIBITS.length}`, () => Game.toCollection(), { size: 20, icon: 'grid' });
    bt(2, 316, 404, 178, 58, Daily.done() ? 'Done today' : 'Daily Puzzle', () => Game.playDaily(), { size: 19, icon: 'star' });
    if (Streak.now() >= 2 && bIn(2) > 0.9) Theme.pill(g, 316, 371, `${Streak.now()} days in a row`, { size: 13, fill: 'rgba(40,26,10,.95)' });
    bt(3, 480, 404, 140, 58, 'Extras', () => { Sfx.select(); this.panel = 'extras'; }, { size: 19, icon: 'book' });
    bt(4, 634, 404, 158, 58, 'Settings', () => this.openSettings(), { size: 19, icon: 'gear' });
    // one of Michael's own sayings, changing every few seconds
    { const qi = Math.floor(t / 7), u = t / 7 - qi, qa = Math.min(1, u * 6, (1 - u) * 6) * clamp((t - 1.6) / 0.6, 0, 1), q = '“' + Michael.quote(qi) + '”';
      const qf = `italic 700 25px ${FONT.book}`, ql = wrap(g, q, 440, qf).slice(0, 2), y0 = 470 - (ql.length - 1) * 14;
      g.globalAlpha = qa; ql.forEach((ln, k) => { g.font = qf; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillText(ln, 481, y0 + k * 28 + 2); g.fillStyle = '#ffffff'; g.fillText(ln, 480, y0 + k * 28); });
      text(g, '— Michael Pollack', 480, y0 + ql.length * 28 + 2, 15, UI.goldHi, 'center', 700); g.globalAlpha = 1; }
    { // the all-time score, every level added up, top left
      const pts = (Stats.d().points || 0).toLocaleString(), a = clamp((t - 0.6) / 0.5, 0, 1); g.save(); g.globalAlpha = a;
      g.font = `700 20px ${FONT.display}`; const vw = Math.max(g.measureText(pts).width, 78), w = 70 + vw, x = 16, y = 14, h = 52;
      g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.fillStyle = 'rgba(20,16,13,.82)'; Theme.rr(g, x, y, w, h, h / 2); g.fill(); g.restore();
      g.strokeStyle = 'rgba(242,196,90,.55)'; g.lineWidth = 1; Theme.rr(g, x + 0.5, y + 0.5, w - 1, h - 1, h / 2); g.stroke();
      g.fillStyle = UI.goldHi; star(g, x + 26, y + h / 2, 10);
      text(g, 'Total score', x + 46, y + 17, 13, UI.gold, 'left', 700);
      text(g, pts, x + 46, y + 35, 20, UI.text, 'left', 700, 'display');
      g.restore(); }
    Ready.draw(g);
    if (this.panel === 'settings') this.drawSettings(g);
    else if (this.panel && Panels[this.panel]) Panels[this.panel](this, g);
  },
};

// ---------- the opening story ----------
// Michael's real story, from pollackmuseum.com and the press pieces it reprints (East Valley Tribune 2007 & 2016,
// Phoenix Business Journal 2008, Worthwhile 2005, Antique & Collectables 2007) and Guinness World Records (2017).
// Only the vault at the end is the game's make-believe.
// Told like a short film: letterboxed, in five chapters with title cards, a slow camera on every shot,
// cross-dissolves between scenes, a music-box score, and the title revealed at the end.
const STORY = [
  { who: null, say: 'San Jose, California. A fourth-grader named Michael Pollack writes a report about his future.', scene: 'dream', ch: ['I', 'The Dream', 'SAN JOSE, CALIFORNIA'] },
  { who: null, say: 'His teacher handed it back: “Great dreams… but remember, dreams don’t always come true.”', scene: 'teacher' },
  { who: 'Michael', say: 'At fourteen I bought my very first advertising sign at the flea market. We got there at 5 a.m. to find the best ones.', scene: 'flea', ch: ['II', 'The Hunt Begins', 'THE FLEA MARKET'] },
  { who: 'Michael', say: 'I fixed signs at night and sold them on Sundays… but I always kept one of each kind for myself.', scene: 'keep' },
  { who: null, say: 'The hunt went around the world. In Germany, a rare Bosch man was found safe inside a coffin. A chalk statue from Cognac got its own seat on the plane.', scene: 'world', ch: ['III', 'Around the World', 'GERMANY  ·  FRANCE  ·  HOME'] },
  { who: null, say: 'In 2000, an old furniture warehouse in Mesa, Arizona became his headquarters, with a museum built right inside.', scene: 'museum', ch: ['IV', 'The Museum', 'MESA, ARIZONA'] },
  { who: 'Michael', say: 'My favorites are the Barangers: little moving shop windows, made in Pasadena and leased to jewelers to help sell diamonds.', scene: 'parade' },
  { who: null, say: 'In 2017 Guinness World Records counted for nearly ten hours: 8,917 pieces, the largest collection of advertising statues in the world.', scene: 'record', ch: ['V', 'A World Record', '2017'] },
  { who: 'Michael', say: 'Boxes still arrive from all over the world. It’s like Christmas every day.', scene: 'christmas' },
  { who: null, say: 'And so begins Pollack’s Treasure Hunt. Every Baranger has been locked away in the jeweler’s vault…', scene: 'vault', ch: ['VI', 'The Vault', 'TONIGHT'] },
  { who: 'Michael', say: 'Every jewel puzzle I win opens the vault a little. Then I pick one to bring home.', scene: 'jewels' },
  { who: 'Michael', say: 'So the teacher was wrong. Let’s fill the hall again!', scene: 'finale' },
  { who: null, say: '', scene: 'title' },
];
const TOP_CAPTION = ['dream', 'teacher'];   // shots whose important detail is at the bottom
const CARD = 2.4;   // seconds a chapter card holds before the line begins
const Story = {
  i: 0, t: 0, lt: 0, chars: 0, ui: [], thenPlay: true, parade: [], prev: -1, xf: 1, mPos: -260, nextNote: 0, step: 0, out: 0,
  enter(thenPlay) {
    this.thenPlay = thenPlay; this.i = 0; this.t = 0; this.lt = 0; this.chars = 0; this.prev = -1; this.xf = 1; this.mPos = -260; this.out = 0;
    const pool = EXHIBITS.slice().sort(() => Math.random() - 0.5).slice(0, 8);
    this.parade = pool; pool.forEach(e => Assets.img('assets/b/' + e.b.id + '.webp'));
    Assets.preload(['assets/art/classroom.webp', 'assets/m/suit_hd.webp', 'assets/m/face.webp']); Photo.preload();
    this.nextNote = Sfx.now() + 0.6; this.step = 0; this.whoosh();
  },
  line() { return STORY[this.i]; },
  delay(L = this.line()) { return L.ch ? CARD : 0.35; },   // when typing starts
  advance() {
    const L = this.line();
    if (L.scene === 'title') { if (this.lt > 1.2) this.finish(); return; }
    if (L.ch && this.lt < CARD) { this.lt = CARD; return; }   // tap skips the chapter card
    if (this.chars < L.say.length) { this.chars = L.say.length; return; }   // next tap finishes the line
    this.go(this.i + 1);
  },
  go(i) {
    const was = this.line().scene; this.prev = this.i; this.i = i; this.lt = 0; this.chars = 0; Sfx.page();
    const L = this.line(), sc = L.scene, t = Sfx.now();
    this.xf = sc === was ? 1 : 0;   // a new scene dissolves in over the old one
    if (L.ch) this.whoosh();
    if (L.ch) Smp.play('swoosh', { gain: 0.35, rate: 1.1 });
    if (sc === 'vault') Smp.play('vault', { gain: 0.8, at: t + 1.5 + CARD });
    if (sc === 'vault') { Sfx.nz(t + 0.8 + CARD, 1.2, { type: 'lowpass', f: 300, f2: 80, gain: 0.25 }); Sfx.tone(t + 1.6 + CARD, 0.5, { f: 70, f2: 40, gain: 0.2 }); }
    if (sc === 'record') [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => Sfx.musicBox(t + CARD + 2.4 + k * 0.12, f, k === 0));
    if (sc === 'christmas') Sfx.bell(0, 0.4);
    if (sc === 'museum') Sfx.bell(0, 0.5);
    if (sc === 'finale') Sfx.success();
    if (sc === 'title') { [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => Sfx.musicBox(t + 0.5 + k * 0.11, f, k === 0)); Sfx.nz(t + 0.3, 1.6, { type: 'bandpass', f: 5000, f2: 9000, q: 0.6, gain: 0.03, attack: 0.5 }); }
  },
  whoosh() { const t = Sfx.now(); if (Smp.play('swoosh', { gain: 0.5 })) { Sfx.tone(t + 0.55, 1.4, { f: 196, gain: 0.02, attack: 0.4 }); return; } Sfx.nz(t + 0.05, 0.9, { type: 'bandpass', f: 300, f2: 2400, q: 0.8, gain: 0.06, attack: 0.35 }); Sfx.tone(t + 0.55, 1.4, { f: 196, gain: 0.03, attack: 0.2 }); },
  finish() { Save.data.storySeen = 1; Save.write(); if (this.thenPlay) Game.playNext(); else Game.toMenu(); },
  // a gentle music-box waltz under the whole film; it darkens for the vault
  music() {
    if (!Sfx.ctx) return; const now = Sfx.now(); if (this.nextNote < now - 0.5) this.nextNote = now + 0.05;
    const sc = this.line().scene, dark = sc === 'vault', beat = 0.42;
    const prog = dark ? [[110, 130.8, 164.8], [103.8, 130.8, 155.6]] : [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
    const mel = dark ? [] : [659.3, 587.3, 523.3, 587.3, 659.3, 659.3, 659.3, 0, 587.3, 587.3, 587.3, 0, 659.3, 784, 784, 0];
    while (this.nextNote < now + 0.25) {
      const s = this.step, bar = Math.floor(s / 3) % prog.length, ch = prog[bar], k = s % 3, tt = this.nextNote;
      if (k === 0) Sfx.tone(tt, beat * 2.8, { f: ch[0] / 2, gain: dark ? 0.05 : 0.028, attack: 0.02 });
      else Sfx.musicBox(tt, ch[k] * (dark ? 1 : 2), false);
      const m = mel[(Math.floor(s / 3) * 2 + (k === 0 ? 0 : 1)) % (mel.length || 1)]; if (m && k !== 2 && this.i > 0) Sfx.musicBox(tt, m, k === 0);
      this.step++; this.nextNote += beat;
    }
  },
  update(dt) {
    this.t += dt; this.lt += dt; this.xf = Math.min(1, this.xf + dt / 0.9);
    const L = this.line(), go = this.lt > this.delay();
    if (go && this.chars < L.say.length) { const before = Math.floor(this.chars); this.chars = Math.min(L.say.length, this.chars + dt * 40); if (Math.floor(this.chars) > before && Math.floor(this.chars) % 3 === 0 && L.who) Sfx.tone(Sfx.now(), 0.03, { f: 520 + Math.random() * 60, gain: 0.012 }); }
    // Michael walks on when he speaks and steps aside when the narrator does
    const want = L.who ? 168 : L.scene === 'museum' || L.scene === 'title' ? -260 : -260;
    this.mPos += (want - this.mPos) * Math.min(1, dt * 4);
    if (!Save.data.muted) this.music();
    if (Input.hit('a')) this.advance();
    if (Input.hit('b') || Input.hit('start')) this.finish();
  },
  pointer(type, x, y) {
    if (type !== 'down') return;
    for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } }
    this.advance();
  },

  // ---------- the shots ----------
  // the school report, written out line by line on lined paper, on a sunlit school desk
  classroom(g, lt, t) {
    const bg = g.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, '#4a3220'); bg.addColorStop(0.6, '#2e1d12'); bg.addColorStop(1, '#170e08'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    // the chalkboard behind, soft
    g.fillStyle = '#5a3a22'; g.fillRect(150, 40, 560, 230); g.fillStyle = '#1f3226'; g.fillRect(162, 52, 536, 206);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.font = `600 34px ${FONT.book}`; g.textAlign = 'left'; g.fillText('A  B  C', 196, 108); g.fillText('2 + 2 = 4', 470, 210);
    // window light falling across the room
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) { const x = 760 + k * 46; const gr = g.createLinearGradient(x, 0, x - 380, VH); gr.addColorStop(0, 'rgba(255,214,150,.13)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 30, 0); g.lineTo(x - 330, VH); g.lineTo(x - 380, VH); g.closePath(); g.fill(); }
    g.restore();
    // the desk top
    const d = g.createLinearGradient(0, 300, 0, VH); d.addColorStop(0, '#7a4f2a'); d.addColorStop(1, '#3a2312'); g.fillStyle = d; g.fillRect(0, 300, VW, VH - 300);
    g.strokeStyle = 'rgba(40,20,8,.35)'; g.lineWidth = 1; for (let y = 310; y < VH; y += 14) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + 6, 600, y - 6, VW, y + 3); g.stroke(); }
    // a pencil
    g.save(); g.translate(250, 420); g.rotate(-0.3); g.fillStyle = '#f2c230'; g.fillRect(-90, -6, 160, 12); g.fillStyle = '#e8b98a'; g.beginPath(); g.moveTo(70, -6); g.lineTo(92, 0); g.lineTo(70, 6); g.fill(); g.fillStyle = '#e88'; g.fillRect(-104, -6, 14, 12); g.restore();
    for (let s = 0; s < 18; s++) { const R = rng(s * 7 + 1), x = 200 + R() * 600, y = ((R() * 300 + t * (6 + R() * 6)) % 320); g.fillStyle = `rgba(255,230,180,${0.15 + 0.15 * Math.sin(t + s)})`; g.beginPath(); g.arc(x, y, 1 + R(), 0, TAU); g.fill(); }
  },
  // the report, handwritten onto the painted sheet of paper (mapped onto its corners)
  paper(g, lt, teacher) {
    const TL = [450, 325], TR = [796, 321], BL = [296, 537], W = 440, H = 280;
    g.save(); g.transform((TR[0] - TL[0]) / W, (TR[1] - TL[1]) / W, (BL[0] - TL[0]) / H, (BL[1] - TL[1]) / H, TL[0], TL[1]);
    const hand = (s, x, y, size, col, k) => { g.font = `italic 600 ${size}px ${FONT.book}`; g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(s.slice(0, Math.floor(s.length * clamp(k, 0, 1))), x, y); };
    const st = lt - (teacher ? 0 : CARD - 0.6);
    hand('My Future', 60, 34, 32, '#1f2a5c', teacher ? 1 : st / 0.8);
    ['1. Run my own company', '2. Collect lots of things', '3. A limousine', '4. A really big TV'].forEach((s, k) => hand(s, 60, 72 + k * 33, 26, '#26306a', teacher ? 1 : (st - 0.8 - k * 0.9) / 0.8));
    if (teacher) { const k = clamp((lt - 0.5) / 1.6, 0, 1); hand('Dreams don’t always come true!', 66, 226, 27, '#c0262a', k); if (k >= 1) { g.strokeStyle = '#c0262a'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(150, 98, 104, 18, 0, 0, TAU); g.stroke(); } }
    g.restore();
  },
  notebook(g, lt, teacher) {
    const cx = 560, cy = 250, w = 440, h = 280, rot = -0.035;
    g.save(); g.translate(cx, cy); g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-w / 2 + 8, -h / 2 + 12, w, h);
    g.fillStyle = '#fbf6e6'; g.fillRect(-w / 2, -h / 2, w, h);
    g.strokeStyle = 'rgba(80,130,200,.35)'; g.lineWidth = 1; for (let y = -h / 2 + 52; y < h / 2; y += 30) { g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke(); }
    g.strokeStyle = 'rgba(210,60,60,.55)'; g.beginPath(); g.moveTo(-w / 2 + 50, -h / 2); g.lineTo(-w / 2 + 50, h / 2); g.stroke();
    for (const y of [-80, 0, 80]) { g.fillStyle = '#5a3a22'; g.beginPath(); g.arc(-w / 2 + 22, y, 8, 0, TAU); g.fill(); }
    const hand = (s, x, y, size, col, k) => { g.font = `italic 600 ${size}px ${FONT.book}`; g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(s.slice(0, Math.floor(s.length * clamp(k, 0, 1))), x, y); };
    const st = lt - (teacher ? 0 : CARD - 0.6);
    hand('My Future', -w / 2 + 64, -h / 2 + 40, 32, '#1f2a5c', teacher ? 1 : st / 0.8);
    const items = ['1. Run my own company', '2. Collect lots of things', '3. A limousine', '4. A really big TV'];
    items.forEach((s, k) => hand(s, -w / 2 + 64, -h / 2 + 76 + k * 30, 25, '#26306a', teacher ? 1 : (st - 0.8 - k * 0.9) / 0.8));
    if (teacher) {   // the teacher's red pencil
      const k = clamp((lt - 0.5) / 1.6, 0, 1);
      g.save(); g.rotate(0.06); hand('Dreams don’t always come true!', -w / 2 + 70, h / 2 - 22, 26, '#c0262a', k); g.restore();
      if (k >= 1) { g.strokeStyle = '#c0262a'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(-w / 2 + 145, -h / 2 + 104, 100, 18, 0, 0, TAU); g.stroke(); }
    }
    g.restore();
  },
  // dawn over the flea market: layered stall silhouettes, the sun coming up, and an alarm clock at 5:00
  flea(g, lt, t) {
    const d = clamp((lt - 0.3) / 5, 0, 1), cx = 640;
    const bg = g.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, `rgb(${lerp(14, 60, d) | 0},${lerp(20, 52, d) | 0},${lerp(52, 96, d) | 0})`); bg.addColorStop(0.55, `rgb(${lerp(50, 236, d) | 0},${lerp(36, 140, d) | 0},${lerp(64, 80, d) | 0})`); bg.addColorStop(1, '#1a0f0a'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    for (let s = 0; s < 40; s++) { const R = rng(s + 90); g.fillStyle = `rgba(255,255,255,${(1 - d) * 0.6 * R()})`; g.fillRect(R() * VW, R() * 200, 1.5, 1.5); }
    const sy = lerp(360, 250, d);
    Theme.rays(g, cx + 160, sy, t, 0.6 * d, 18, 700);
    const sun = g.createRadialGradient(cx + 160, sy, 4, cx + 160, sy, 150); sun.addColorStop(0, `rgba(255,236,170,${0.95 * d})`); sun.addColorStop(0.25, `rgba(255,200,120,${0.6 * d})`); sun.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = sun; g.fillRect(cx - 160, sy - 160, 640, 320);
    const row = (y, n, sc, col, off) => { g.fillStyle = col; for (let k = -1; k < n; k++) { const x = ((k * 120 * sc + off) % (VW + 240)) - 120; g.fillRect(x, y, 96 * sc, 7 * sc); g.fillRect(x + 6 * sc, y + 7 * sc, 4 * sc, 46 * sc); g.fillRect(x + 86 * sc, y + 7 * sc, 4 * sc, 46 * sc); g.beginPath(); g.moveTo(x - 8 * sc, y); g.lineTo(x + 48 * sc, y - 36 * sc - (k % 2) * 8 * sc); g.lineTo(x + 104 * sc, y); g.fill(); } };
    row(300, 10, 0.7, 'rgba(40,22,26,.85)', lt * 4); row(318, 9, 1, '#150b0a', lt * 9);
    g.fillStyle = '#0d0705'; g.fillRect(0, 368, VW, VH);
    for (let b = 0; b < 3; b++) { const bx = ((lt * 40 + b * 70) % 1100) - 100, by = 120 + b * 22 + Math.sin(lt * 2 + b) * 6, f = Math.sin(lt * 9 + b) * 5; g.strokeStyle = 'rgba(20,10,12,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx - 8, by - f); g.lineTo(bx, by); g.lineTo(bx + 8, by - f); g.stroke(); }
    Photo.snap(g, MUSI('hamms'), cx - 110, 200, 128, 178, -0.08, 'One to keep', clamp((lt - 0.8) / 0.5, 0, 1));
    const ax = cx + 150, ay = 150, rg = lt < 1.6 ? Math.sin(lt * 60) * 0.06 : 0;
    g.save(); g.translate(ax, ay); g.rotate(rg);
    g.fillStyle = goldFill(g, -70, -50); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 34, -46, 14, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(3, 5, 54, 0, TAU); g.fill();
    g.fillStyle = goldFill(g, -54, 54); g.beginPath(); g.arc(0, 0, 54, 0, TAU); g.fill(); g.fillStyle = '#fbf3df'; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.fill();
    g.strokeStyle = '#2a1a10'; g.lineCap = 'round'; for (let k = 0; k < 12; k++) { const a = k * TAU / 12; g.lineWidth = k % 3 ? 1.5 : 3; g.beginPath(); g.moveTo(Math.cos(a) * 38, Math.sin(a) * 38); g.lineTo(Math.cos(a) * 43, Math.sin(a) * 43); g.stroke(); }
    const ha = -Math.PI / 2 + 5 * TAU / 12; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(ha) * 24, Math.sin(ha) * 24); g.stroke();
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -36); g.stroke();
    g.restore();
    if (lt < 1.6) text(g, 'RING!', ax, ay - 84, 20, '#ffe7a8', 'center', 900);
    text(g, '5:00 a.m.', ax, ay + 78, 24, '#fff1cf', 'center', 800, 'display');
  },
  // his workbench at night: a lamp, and the ones he kept pinned up
  keep(g, lt, t) {
    const bg = g.createRadialGradient(560, 120, 20, 560, 200, 600); bg.addColorStop(0, '#3a2a1c'); bg.addColorStop(0.6, '#1a120c'); bg.addColorStop(1, '#080504'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    // pegboard
    g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 30; y < 330; y += 22) for (let x = 300; x < 940; x += 22) { g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill(); }
    const lamp = g.createRadialGradient(600, 60, 10, 600, 200, 380); lamp.addColorStop(0, 'rgba(255,214,150,.35)'); lamp.addColorStop(1, 'rgba(255,214,150,0)'); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = lamp; g.fillRect(200, 0, 760, 420); g.restore();
    g.fillStyle = '#2a1a0e'; g.fillRect(0, 352, VW, VH); g.fillStyle = '#5a3a20'; g.fillRect(0, 352, VW, 6);
    // a brush and paint pot on the bench
    g.fillStyle = '#7a1f17'; g.fillRect(820, 318, 40, 36); g.fillStyle = '#c33'; g.fillRect(820, 314, 40, 8); g.save(); g.translate(780, 340); g.rotate(-0.2); g.fillStyle = '#c9a36a'; g.fillRect(-60, -3, 70, 6); g.fillStyle = '#222'; g.fillRect(10, -5, 18, 10); g.restore();
    [['hamms', -0.12], ['duck', 0.05], ['oldcrow', -0.03]].forEach(([n, r], k) => { const a = Theme.ease.back((lt - 0.2 - k * 0.45) / 0.55); if (a > 0) Photo.snap(g, MUSI(n), 470 + k * 170, 190 + (1 - a) * 50, 130, 190, r + (1 - a) * 0.2, 'Keep!', clamp(a, 0, 1)); });
  },
  // a gold-on-midnight map: the plane flies its route and the finds pop up along the way
  world(g, lt, t) {
    Theme.bg(g, t, 640, 200, { rays: false, dust: false });
    g.save(); g.strokeStyle = 'rgba(233,207,142,.16)'; g.lineWidth = 1;
    for (let k = -4; k <= 4; k++) { g.beginPath(); g.ellipse(640, 240, Math.abs(k) * 50 + 0.1, 220, 0, 0, TAU); g.stroke(); }
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(400, 240 + k * 60); g.lineTo(880, 240 + k * 60); g.stroke(); }
    g.beginPath(); g.arc(640, 240, 220, 0, TAU); g.strokeStyle = 'rgba(233,207,142,.35)'; g.stroke(); g.restore();
    const k = Theme.ease.inOut((lt - 0.4) / 4), P = (u) => [(1 - u) * (1 - u) * 330 + 2 * (1 - u) * u * 640 + u * u * 920, (1 - u) * (1 - u) * 330 + 2 * (1 - u) * u * 10 + u * u * 300];
    g.strokeStyle = 'rgba(255,236,190,.7)'; g.lineWidth = 2; g.setLineDash([6, 8]); g.beginPath(); for (let u = 0; u <= k; u += 0.02) { const p = P(u); u ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); g.setLineDash([]);
    const p = P(k), q = P(Math.min(1, k + 0.01));
    g.save(); g.translate(p[0], p[1]); g.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); g.fillStyle = '#fff3d6';
    g.beginPath(); g.ellipse(0, 0, 18, 4.5, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-2, 0); g.lineTo(-9, -16); g.lineTo(5, 0); g.lineTo(-9, 16); g.fill(); g.beginPath(); g.moveTo(-14, 0); g.lineTo(-18, -6); g.lineTo(-12, 0); g.lineTo(-18, 6); g.fill(); g.restore();
    const pop = d => Theme.ease.back((lt - d) / 0.5);
    Photo.snap(g, MUSI('bosch'), 420, 220, 116, 172, -0.07, 'Germany', clamp(pop(0.9), 0, 1));
    Photo.snap(g, MUSI('ratcatcher'), 600, 230, 124, 160, 0.06, 'Berlin attic', clamp(pop(1.8), 0, 1));
    { const a = clamp(pop(2.7), 0, 1); g.globalAlpha = a; Photo.framed(g, MUSI('michael_bosch2'), 820, 196 + (1 - a) * 20, 180, 120, t); text(g, 'Michael and his Bosch man', 820, 286, 15, CREAM, 'center', 600, 'serif'); g.globalAlpha = 1; }
  },
  // a slow walk through the real museum
  museum(g, lt, t, i) {
    const seq = ['entrance', 'hallway', 0, 1, 4], per = 4, l2 = Math.max(0, lt - CARD + 1);
    const k = Math.floor(l2 / per), shot = j => { const v = seq[j % seq.length]; return typeof v === 'string' ? Photo.kb(g, v, l2, per * 1.2, j % 2 ? -1 : 1) : Photo.room(g, v, t); };
    if (!shot(k)) g.drawImage(Decor.hall(), 0, 0, VW, VH);
    if (l2 % per > per - 0.8) { g.globalAlpha = (l2 % per - (per - 0.8)) / 0.8; shot(k + 1); g.globalAlpha = 1; }
    this.grade(g, 0.15);
    const a = Theme.ease.out((l2 - 0.6) / 0.8); if (a > 0) { g.globalAlpha = a; Theme.panel(g, 480 - 230, 66 - 36 + (1 - a) * -20, 460, 72, { c: 14 }); text(g, 'Pollack Advertising Museum', 480, 58 + (1 - a) * -20, 24, '#f6dc96', 'center', 800, 'display'); g.save(); g.letterSpacing = '3px'; text(g, 'MESA, ARIZONA  ·  OPENED 2000', 480, 84 + (1 - a) * -20, 10, 'rgba(233,207,142,.85)', 'center', 800); g.restore(); g.globalAlpha = 1; }
  },
  photo(g, name, lt, dir = 1, dim = 0.35) { if (!Photo.kb(g, name, lt, 14, dir)) g.drawImage(Decor.hall(), 0, 0, VW, VH); this.grade(g, dim); },
  grade(g, dim) {   // the film look on real photos: warm, a little darker, softer edges
    g.fillStyle = `rgba(8,10,22,${dim})`; g.fillRect(0, 0, VW, VH);
    g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,170,90,.25)'; g.fillRect(0, 0, VW, VH); g.restore();
  },
  procession(g, lt, t, vault) {
    const cx = 640, vx = cx, vy = 200, vaultK = vault ? clamp((lt - CARD - 0.4) / 1.2, 0, 1) : 0, l2 = lt - (vault ? CARD : 0);
    if (vault) {
      Theme.bg(g, t, vx, vy, { rayA: 0.5 });
      const open = 1 - clamp((l2 - 1.7) / 0.5, 0, 1);
      g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(vx + 3, vy + 6, 106, 0, TAU); g.fill();
      g.fillStyle = steelGrad(g, vx - 105, vy - 105, vx + 105, vy + 105); g.beginPath(); g.arc(vx, vy, 105, 0, TAU); g.fill();
      g.strokeStyle = goldFill(g, vy - 105, vy + 105); g.lineWidth = 4; g.beginPath(); g.arc(vx, vy, 101, 0, TAU); g.stroke();
      g.fillStyle = '#050303'; g.beginPath(); g.arc(vx, vy, 80 * open + 0.1, 0, TAU); g.fill();
      if (open < 1) { g.save(); g.translate(vx, vy); g.rotate((1 - open) * 2); g.fillStyle = steelGrad(g, -80, -80, 80, 80); g.beginPath(); g.arc(0, 0, 80 * (1 - open), 0, TAU); g.fill(); g.strokeStyle = '#c9cdd1'; g.lineWidth = 6; for (let s = 0; s < 6; s++) { const a = s * TAU / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 60 * (1 - open), Math.sin(a) * 60 * (1 - open)); g.stroke(); } g.restore(); }
      for (let s = 0; s < 12; s++) { const a = s * TAU / 12; g.fillStyle = '#e6e9ec'; g.beginPath(); g.arc(vx + Math.cos(a) * 92, vy + Math.sin(a) * 92, 3, 0, TAU); g.fill(); }
      if (l2 > 1.7 && l2 < 2.3) { const s = (2.3 - l2) * 10; g.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    } else { this.photo(g, 'baranger_room', lt, 1, 0.45); Theme.motes(g, t, 30); }
    this.parade.forEach((e, k) => {
      const u = ((t * 0.06 + k / this.parade.length) % 1), px = lerp(1020, 300, u), py = 300 + Math.sin(u * Math.PI * 2 + k) * 8;
      if (vaultK >= 1) return;
      const x = lerp(px, vx, vaultK), y = lerp(py, vy, vaultK), s = 1 - vaultK * 0.85, a = vault ? 1 : clamp(Math.sin(u * Math.PI) * 2, 0, 1);
      if (!vault) { Decor.spot(g, x, y, 130, 0.45 * a); g.globalAlpha = a; Decor.plinth(g, x, y, 110, 54); g.globalAlpha = 1; }
      drawPiece(g, e, x, y + 2, 140 * s, 110 * s, vaultK > 0.15, a);
    });
  },
  record(g, lt, t) {
    Theme.bg(g, t, 790, 200, { rayA: 0.9 });
    const l2 = lt - CARD;
    { const a = Theme.ease.out(l2 / 0.6); g.globalAlpha = clamp(a, 0, 1); Photo.framed(g, MUSI('guinness'), 470, 200, 290, 192, t); g.globalAlpha = 1; }
    const k = clamp(l2 / 2.4, 0, 1), n = Math.round(8917 * (1 - Math.pow(1 - k, 3))), s = 0.5 + 0.5 * Theme.ease.back(l2 / 0.6), mx = 790, my = 200;
    g.save(); g.translate(mx, my); g.scale(s * 0.85, s * 0.85); g.rotate(Math.sin(t) * 0.03);
    for (let r = 0; r < 16; r++) { const a = r * TAU / 16 + t * 0.2; g.fillStyle = goldFill(g, -130, 130); g.beginPath(); g.moveTo(Math.cos(a) * 100, Math.sin(a) * 100); g.lineTo(Math.cos(a + 0.12) * 130, Math.sin(a + 0.12) * 130); g.lineTo(Math.cos(a + 0.24) * 100, Math.sin(a + 0.24) * 100); g.fill(); }
    g.fillStyle = goldFill(g, -104, 104); g.beginPath(); g.arc(0, 0, 104, 0, TAU); g.fill();
    g.fillStyle = NAVY; g.beginPath(); g.arc(0, 0, 92, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(233,207,142,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 86, 0, TAU); g.stroke();
    g.save(); g.letterSpacing = '2px'; text(g, 'WORLD RECORD', 0, -46, 12, 'rgba(240,207,115,.9)', 'center', 900); text(g, 'ADVERTISING STATUES', 0, 46, 9.5, 'rgba(240,207,115,.9)', 'center', 900); g.restore();
    goldText(g, n.toLocaleString(), 0, 2, 44, 'center', 900);
    g.restore();
    if (k >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; for (let s2 = 0; s2 < 10; s2++) { const a = s2 * TAU / 10 + t; glint(g, mx + Math.cos(a) * 130, my + Math.sin(a) * 130, 4, 0.5 + 0.5 * Math.sin(t * 3 + s2)); } g.restore(); }
  },
  christmas(g, lt, t) {
    g.drawImage(Photo.backdrop(3, 0.4), 0, 0, VW, VH); Theme.rays(g, 640, 180, t, 0.6);
    Photo.framed(g, MUSI('michael_captain'), 640, 178, 340, 192, t);
    // parcels tumbling in, and gold confetti
    for (let k = 0; k < 4; k++) { const d = Theme.ease.back((lt - 0.4 - k * 0.35) / 0.5); if (d <= 0) continue; const x = 450 + k * 130, y = 318 - (1 - clamp(d, 0, 1)) * 200; g.save(); g.translate(x, y); g.rotate((k % 2 ? 1 : -1) * 0.08); g.globalAlpha = clamp(d, 0, 1);
      g.fillStyle = ['#a5182f', '#1d4a8a', '#c9952e', '#2c7a4b'][k]; g.fillRect(-30, -24, 60, 44); g.fillStyle = '#f6dc96'; g.fillRect(-4, -24, 8, 44); g.fillRect(-30, -4, 60, 8); g.beginPath(); g.ellipse(-8, -28, 9, 5, -0.4, 0, TAU); g.ellipse(8, -28, 9, 5, 0.4, 0, TAU); g.fill(); g.restore(); }
    g.globalAlpha = 1;
    g.save(); g.globalCompositeOperation = 'lighter'; for (let s2 = 0; s2 < 30; s2++) { const R = rng(s2 * 31 + 7), x = 300 + (s2 * 137.5) % 640, y = ((t * (30 + R() * 30) + (s2 * 61) % 420) % 420) - 20; glint(g, x, y, 2 + R() * 3, 0.4 + 0.4 * Math.sin(t * 3 + s2)); } g.restore();
  },
  jewels(g, lt, t) {
    Theme.bg(g, t, 640, 210, { rayA: 0.8 });
    const cx = 640; Puzzle.makeSprites();
    const open = clamp(lt / 1.5, 0.1, 1);
    g.fillStyle = steelGrad(g, cx - 50, 160, cx + 50, 260); g.beginPath(); g.arc(cx, 210, 50, 0, TAU); g.fill(); g.strokeStyle = goldFill(g, 160, 260); g.lineWidth = 3; g.stroke();
    g.fillStyle = '#050303'; g.beginPath(); g.arc(cx, 210, 38 * open, 0, TAU); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(cx, 210, 2, cx, 210, 60); gl.addColorStop(0, `rgba(255,230,160,${0.7 * open})`); gl.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = gl; g.fillRect(cx - 60, 150, 120, 120); g.restore();
    const js = []; for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + t * 0.8; js.push([Math.sin(a), k, a]); }
    js.sort((p, q) => p[0] - q[0]).forEach(([z, k, a]) => { const x = cx + Math.cos(a) * 150, y = 210 + Math.sin(a) * 64, s = 1.7 + z * 0.5; Puzzle.jewel(g, k, x, y, BR * s, t * 2); });
  },
  finale(g, lt, t) {
    g.drawImage(Decor.hall(), 0, 0, VW, VH);
    const ps = this.parade.slice(0, 3);
    ps.forEach((e, k) => { const x = 440 + k * 200, pop = Theme.ease.back((lt - 0.2 - k * 0.3) / 0.5); if (pop <= 0) return; const p = clamp(pop, 0, 1.2); Decor.spot(g, x, 310, 150, 0.9 * clamp(pop, 0, 1)); Decor.plinth(g, x, 310, 120, 70, clamp(pop, 0, 1)); drawPiece(g, e, x, 312, 150 * p, 110 * p, false, clamp(pop, 0, 1)); });
    g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 16; s++) { const a = s * 2.4 + t * 0.6; glint(g, 640 + Math.cos(a) * 300, 180 + Math.sin(a * 1.3) * 120, 3 + 2 * Math.sin(t * 3 + s), 0.5 + 0.5 * Math.sin(t * 2 + s)); } g.restore();
  },
  title(g, lt, t) {
    Theme.bg(g, t, 480, 230, { rayA: clamp(lt / 1.5, 0, 1.2) });
    Theme.logo(g, 480, 220, t, 1.25, lt);
    if (lt > 1.8) { const a = clamp((lt - 1.8) / 0.5, 0, 1) * (0.6 + 0.4 * Math.sin(t * 3)); text(g, 'Tap to begin', 480, 400, 20, `rgba(248,238,214,${a})`, 'center', 800); }
  },
  scene(g, i, lt) {
    const t = this.t, sc = STORY[i].scene;
    // the camera: a slow push in on every shot
    const z = 1 + Math.min(lt, 14) * 0.004, px = sc === 'world' || sc === 'keep' ? 600 : 480;
    g.save(); g.translate(px, 270); g.scale(z, z); g.translate(-px, -270);
    if (sc === 'dream' || sc === 'teacher') { const art = Assets.img('assets/art/classroom.webp'); if (art) { Photo.cover(g, art, 0, 0, VW, VH); this.paper(g, lt, sc === 'teacher'); } else { this.classroom(g, lt, t); this.notebook(g, lt, sc === 'teacher'); } }
    else if (sc === 'flea') this.flea(g, lt, t);
    else if (sc === 'keep') this.keep(g, lt, t);
    else if (sc === 'world') this.world(g, lt, t);
    else if (sc === 'museum') this.museum(g, lt, t, i);
    else if (sc === 'parade') this.procession(g, lt, t, false);
    else if (sc === 'vault') this.procession(g, lt, t, true);
    else if (sc === 'record') this.record(g, lt, t);
    else if (sc === 'christmas') this.christmas(g, lt, t);
    else if (sc === 'jewels') this.jewels(g, lt, t);
    else if (sc === 'finale') this.finale(g, lt, t);
    else if (sc === 'title') this.title(g, lt, t);
    g.restore();
  },
  // the chapter card: numeral, title and place, over a dimmed first frame
  card(g, L, lt) {
    const a = Math.min(Theme.ease.out(lt / 0.5), 1 - Theme.ease.inOut((lt - CARD + 0.6) / 0.6)); if (a <= 0) return;
    g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(5,8,18,.82)'; g.fillRect(0, 0, VW, VH);
    Theme.rays(g, 480, 250, this.t, 0.5);
    const u = Theme.ease.out(lt / 0.9);
    g.save(); g.letterSpacing = '6px'; text(g, 'CHAPTER ' + L.ch[0], 480, 196 - (1 - u) * 14, 14, 'rgba(233,207,142,.9)', 'center', 400, 'deco'); g.restore();
    Theme.foil(g, L.ch[1], 480, 246, 54, FONT.serif, 900, 'italic', this.t + 2);
    Theme.ornament(g, 480, 290, 260 * u + 1);
    g.save(); g.letterSpacing = '4px'; text(g, L.ch[2], 480, 318, 12, 'rgba(248,238,214,.8)', 'center', 800); g.restore();
    g.restore();
  },
  draw(g) {
    this.ui = []; const t = this.t, lt = this.lt, L = this.line(), sc = L.scene;
    // the shot, dissolving in over the last one
    if (this.xf < 1 && this.prev >= 0) { this.scene(g, this.prev, 99); g.globalAlpha = Theme.ease.inOut(this.xf); this.scene(g, this.i, lt); g.globalAlpha = 1; }
    else this.scene(g, this.i, lt);
    // Michael
    if (this.mPos > -200) { Decor.spot(g, this.mPos, 470, 210, 0.55); drawMichael(g, this.mPos, 472, 390, t + (this.chars < L.say.length ? t * 2 : 0)); }
    // letterbox
    const lb = 34 * Theme.ease.out(this.t / 0.8);
    g.fillStyle = '#000'; g.fillRect(0, 0, VW, lb); g.fillRect(0, VH - lb, VW, lb);
    if (sc === 'title') { Theme.button(this.ui, g, VW - 76, 36, 104, 40, 'Skip', () => this.finish(), { icon: 'right', iconAfter: true, size: 15, r: 20 }); return; }
    // the words
    const typing = lt > this.delay();
    if (typing && L.who) {   // Michael speaks: a lacquer panel with his portrait in a gold ring
      const bx = 300, by = 362, bw = 630, bh = 128, a = Theme.ease.out((lt - this.delay()) / 0.3);
      g.save(); g.globalAlpha = a; g.translate(0, (1 - a) * 16);
      Theme.panel(g, bx, by, bw, bh, { c: 14 });
      const face = Assets.img('assets/m/face.webp'), fx = bx + 62, fy = by + 64;
      g.save(); g.beginPath(); g.arc(fx, fy, 42, 0, TAU); g.clip(); g.fillStyle = '#1d2b58'; g.fillRect(fx - 44, fy - 44, 88, 88);
      if (face) { const fw = 112, fh = fw * face.height / face.width; g.drawImage(face, fx - fw / 2, fy - 46, fw, fh); }
      g.restore(); g.strokeStyle = goldFill(g, fy - 44, fy + 44); g.lineWidth = 3.5; g.beginPath(); g.arc(fx, fy, 43, 0, TAU); g.stroke();
      const tx = bx + 122;
      text(g, 'Michael Pollack', tx, by + 26, 17, '#f6dc96', 'left', 800, 'display');
      const font = `700 22px ${FONT.ui}`, lines = wrap(g, L.say, bw - 150, font); let left = Math.floor(this.chars);
      g.font = font; g.fillStyle = CREAM; g.textAlign = 'left'; g.textBaseline = 'middle';
      lines.forEach((ln, k) => { const part = ln.slice(0, Math.max(0, left)); left -= ln.length + 1; g.fillText(part, tx, by + 56 + k * 28); });
      if (this.chars >= L.say.length) this.more(g, bx + bw - 30, by + bh - 26);
      g.restore();
    } else if (typing) {   // the narrator: a film subtitle across the bottom
      // big, bold words on a dark glass plate; on shots with writing at the bottom (the school report) it sits up top
      const font = `700 26px ${FONT.ui}`, lines = wrap(g, L.say, 760, font), top = TOP_CAPTION.includes(sc), lh = 26 * 1.3, ph = lines.length * lh + 30;
      const py = top ? 48 : VH - 46 - ph, y0 = py + 15 + lh / 2, a = Theme.ease.out((lt - this.delay()) / 0.3);
      g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(8,6,4,.86)'; Theme.rr(g, 80, py, 800, ph, 16); g.fill(); g.strokeStyle = 'rgba(242,196,90,.3)'; g.lineWidth = 1; g.stroke(); g.restore();
      Theme.caption(g, lines, 480, y0, font, 26, Math.floor(this.chars), a);
      if (this.chars >= L.say.length) this.more(g, 860, py + ph - 16);
    }
    if (L.ch) this.card(g, L, lt);
    // progress: a fine gold line in the bottom bar; skip, top right
    const pr = (this.i + (this.chars / Math.max(1, L.say.length))) / (STORY.length - 1);
    g.fillStyle = 'rgba(233,207,142,.18)'; g.fillRect(0, VH - 3, VW, 3); g.fillStyle = goldFill(g, VH - 3, VH); g.fillRect(0, VH - 3, VW * pr, 3);
    Theme.button(this.ui, g, VW - 76, 36, 104, 40, 'Skip', () => this.finish(), { icon: 'right', iconAfter: true, size: 15, r: 20 });
  },
  more(g, x, y) { const a = 0.5 + 0.5 * Math.sin(this.t * 5), d = Math.sin(this.t * 5) * 2; g.fillStyle = `rgba(240,207,115,${a})`; g.beginPath(); g.moveTo(x, y - 6 + d); g.lineTo(x + 6, y + d); g.lineTo(x, y + 6 + d); g.lineTo(x - 6, y + d); g.closePath(); g.fill(); },
};
const MUSI = n => Assets.img(MUS(n));
