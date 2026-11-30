// Pollack’s Treasure Hunt — the main menu and the opening story (told visual-novel style, plays once, skippable).
'use strict';
function drawMichael(g, x, base, h, t, alpha = 1) {
  const im = Assets.img('assets/m/suit.webp'); if (!im) return;
  const w = h * im.width / im.height, br = 1 + Math.sin(t * 1.4) * 0.004;
  g.save(); g.globalAlpha = alpha;
  g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x, base, w * 0.55, 9, 0, 0, TAU); g.fill();
  g.drawImage(im, x - w / 2, base - h * br, w, h * br);
  g.restore();
}

// ---------- main menu ----------
const Menu = {
  t: 0, ui: [], feat: null, panel: null, code: '', codeMsg: '', codeT: 0, codeShake: 0, keysOn: false,
  enter() {
    this.t = 0; this.panel = null; this.code = ''; this.codeMsg = '';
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
  closePanel() { Sfx.page(); this.panel = null; this.code = ''; },
  // the secret code: four digits on a brass keypad
  digit(d) {
    if (this.code.length >= 4) this.code = '';
    this.code += d; Sfx.tone(Sfx.now(), 0.06, { f: 700 + Number(d) * 40, gain: 0.04 });
    if (this.code.length === 4) setTimeout(() => this.checkCode(), 250);
  },
  checkCode() {
    if (this.code === '1136') {
      for (const e of EXHIBITS) Save.data.got[e.b.id] = 1;
      delete Save.data.offer; delete Save.data.choosing; Save.write();
      this.codeMsg = 'Every piece is now in your collection!'; this.codeT = 4;
      const t = Sfx.now(); [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => Sfx.musicBox(t + k * 0.09, f, k === 0)); Sfx.success();
      this.feat = EXHIBITS[Math.floor(Math.random() * EXHIBITS.length)]; Assets.img('assets/b/' + this.feat.b.id + '.webp');
    } else { this.codeMsg = 'Not quite. Try again.'; this.codeT = 2; this.codeShake = 1; Sfx.tone(Sfx.now(), 0.2, { f: 200, gain: 0.05 }); }
    this.code = '';
  },
  drawSettings(g) {
    const t = this.t; g.fillStyle = 'rgba(8,2,3,.72)'; g.fillRect(0, 0, VW, VH);
    this.ui = [{ x: 0, y: 0, w: VW, h: VH, fn: () => {} }];   // swallow taps outside the panel
    Decor.marquee(g, 480, 270, 620, 460, t, null);
    goldText(g, 'Settings', 480, 76, 40);
    // sound
    const muted = !!Save.data.muted;
    text(g, 'Sound', 300, 140, 20, '#fbefd3', 'center', 700);
    grandButton(this.ui, g, 300, 186, muted ? 'Sound is off' : 'Sound is on', () => { Game.toggleSound(); }, !muted, 0, 210);
    grandButton(this.ui, g, 300, 256, 'Watch the Story', () => { this.panel = null; Game.playStory(false); }, false, 0, 210);
    grandButton(this.ui, g, 300, 326, 'Close', () => this.closePanel(), true, 0.5 + 0.5 * Math.sin(t * 3), 210);
    // secret code keypad
    g.fillStyle = 'rgba(240,200,110,.3)'; g.fillRect(420, 120, 1, 300);
    text(g, 'Secret code', 630, 120, 18, '#fbefd3', 'center', 700);
    const sh = Math.sin(t * 50) * this.codeShake * 8;
    for (let k = 0; k < 4; k++) { const x = 576 + k * 36 + sh; g.fillStyle = '#120507'; roundRect(g, x - 15, 140, 30, 38, 6); g.fill(); g.strokeStyle = goldFill(g, 140, 178); g.lineWidth = 2; roundRect(g, x - 15, 140, 30, 38, 6); g.stroke(); if (k < this.code.length) { g.fillStyle = '#f0cf73'; g.beginPath(); g.arc(x, 159, 6, 0, TAU); g.fill(); } }
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '\u2190', '0', ''];
    keys.forEach((kk, i) => {
      if (!kk) return; const x = 570 + (i % 3) * 60 - 0, y = 214 + Math.floor(i / 3) * 52;
      const P = Game.press, pr = P && performance.now() - P.at < 160 && Math.abs(P.x - x) < 26 && Math.abs(P.y - y) < 22;
      g.save(); g.translate(x, y); if (pr) g.scale(0.9, 0.9);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(1, 3, 23, 0, TAU); g.fill();
      g.fillStyle = goldFill(g, -23, 23); g.beginPath(); g.arc(0, 0, 23, 0, TAU); g.fill();
      const lq = g.createLinearGradient(0, -20, 0, 20); lq.addColorStop(0, '#5e1422'); lq.addColorStop(1, '#250609'); g.fillStyle = lq; g.beginPath(); g.arc(0, 0, 19.5, 0, TAU); g.fill();
      goldText(g, kk, 0, 1, 22, 'center', 700, 'ui'); g.restore();
      this.ui.push({ x: x - 27, y: y - 24, w: 54, h: 48, fn: () => { if (kk === '\u2190') this.code = this.code.slice(0, -1); else this.digit(kk); } });
    });
    if (this.codeT > 0) { g.globalAlpha = clamp(this.codeT, 0, 1); text(g, this.codeMsg, 480, 470, 17, this.codeMsg.startsWith('Every') ? '#ffe7a8' : '#ffb3a8', 'center', 700); g.globalAlpha = 1; }
  },
  pointer(type, x, y) { if (type !== 'down') return; if (this.panel) { for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } } return; } for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } } },
  draw(g) {
    this.ui = []; const t = this.t, n = Collection.count();
    // the real museum, slowly drifting from room to room
    // first the museum's own entrance, then room after room
    const per = 8, rk = Math.floor(t / per), u = (t % per) / per, shot = i => i % 9 === 0 ? () => Photo.kb(g, 'entrance', t, per, 1) : () => Photo.room(g, i - 1 - Math.floor(i / 9), t);
    if (!shot(rk)()) g.drawImage(Decor.hall(), 0, 0, VW, VH);
    if (u > 0.85) { g.globalAlpha = (u - 0.85) / 0.15; shot(rk + 1)(); g.globalAlpha = 1; }
    const dk = g.createLinearGradient(0, 0, 0, VH); dk.addColorStop(0, 'rgba(10,3,4,.72)'); dk.addColorStop(0.35, 'rgba(10,3,4,.45)'); dk.addColorStop(1, 'rgba(10,3,4,.82)'); g.fillStyle = dk; g.fillRect(0, 0, VW, VH);
    const vg = g.createRadialGradient(480, 260, 160, 480, 270, 600); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
    g.strokeStyle = goldFill(g, 0, VH); g.lineWidth = 3; g.strokeRect(6, 6, VW - 12, VH - 12);
    // the featured piece on a plinth, right
    const fx = 790, ft = 330, have = Collection.has(this.feat);
    Decor.spot(g, fx, ft, 230, 0.9);
    g.save(); g.globalAlpha = 0.14; g.translate(0, (ft + 120) * 2); g.scale(1, -1); Decor.plinth(g, fx, ft, 180, 120); g.restore();
    Decor.plinth(g, fx, ft, 180, 120);
    const r = drawPiece(g, this.feat, fx, ft + 2, 210, 170, !have);
    if (!have) goldText(g, '?', fx, ft - 70, 56);
    else { const im = Assets.img('assets/b/' + this.feat.b.id + '.webp'); if (im) { const pts = Show.glintPoints(im); g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 3; s++) { const ph = (t * 0.6 + s / 3) % 1, p = pts[Math.floor(rng(Math.floor(t * 0.6 + s / 3) * 13 + s)() * pts.length)]; if (p) glint(g, r.x + p[0] * r.w, r.y + p[1] * r.h, 3 + 3 * Math.sin(ph * Math.PI), Math.sin(ph * Math.PI)); } g.restore(); } }
    if (have) Decor.plaque(g, fx, ft + 60, 170, 40, this.feat.b.t, null, 0.62);
    // Michael, left
    Decor.spot(g, 150, 470, 200, 0.6);
    drawMichael(g, 150, 478, 400, t);
    Decor.plaque(g, 150, 500, 214, 40, 'Michael Pollack', 'Founder \u00b7 Pollack Advertising Museum', 0.78);
    Decor.dust(g, 480, 0, 330, 360, t);
    // title
    // title: a vintage marquee sign with chasing bulbs, and the museum's own banner across it
    const drop = 1 - Math.pow(1 - clamp(t / 0.7, 0, 1), 3);
    g.save(); g.translate(0, (1 - drop) * -160);
    Decor.marquee(g, 480, 104, 500, 150, t);
    goldText(g, 'Michael Pollack\u2019s', 480, 57, 21, 'center', 700);
    const tw = 1 + Math.sin(t * 1.2) * 0.008; g.save(); g.translate(480, 96); g.scale(tw, tw); goldText(g, 'Treasure Hunt', 0, 0, 46); g.restore();
    const ban = Assets.img(MUS('banner'));
    if (ban) { const bw = 300, bh = bw * ban.height / ban.width; g.drawImage(ban, 480 - bw / 2, 140 - bh / 2, bw, bh); }
    else text(g, 'POLLACK ADVERTISING MUSEUM', 480, 136, 15, 'rgba(244,226,186,.85)', 'center', 700);
    g.save(); g.globalCompositeOperation = 'lighter'; const sw = ((t * 0.35) % 1.6) - 0.3, sx = 255 + sw * 450; const sg = g.createLinearGradient(sx - 40, 0, sx + 40, 0); sg.addColorStop(0, 'rgba(255,240,200,0)'); sg.addColorStop(0.5, 'rgba(255,240,200,.22)'); sg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = sg; g.fillRect(250, 30, 460, 140); g.restore();
    g.restore();
    // buttons: one huge Play, two smaller ones
    const k = 0.5 + 0.5 * Math.sin(t * 2.6), sub = Save.data.choosing ? 'Choose your new piece' : n === 0 && !Save.data.storySeen ? 'Start here' : `Level ${Collection.nextLevel() + 1}`;
    const P0 = Game.press, pp = P0 && performance.now() - P0.at < 180 && Math.abs(P0.x - 480) < 160 && Math.abs(P0.y - 262) < 54;
    g.save(); g.translate(480, 262); const s = (1 + k * 0.03) * (pp ? 0.94 : 1); g.scale(s, s);
    g.font = '700 34px "Atkinson Hyperlegible", system-ui, sans-serif';
    const gg = g.createRadialGradient(0, 0, 20, 0, 0, 220); gg.addColorStop(0, `rgba(255,205,110,${0.25 + k * 0.2})`); gg.addColorStop(1, 'rgba(255,205,110,0)'); g.fillStyle = gg; g.fillRect(-240, -110, 480, 220);
    g.fillStyle = 'rgba(0,0,0,.5)'; roundRect(g, -150 + 3, -44 + 6, 300, 88, 44); g.fill();
    g.fillStyle = goldFill(g, -44, 44); roundRect(g, -150, -44, 300, 88, 44); g.fill();
    const sh = g.createLinearGradient(0, -44, 0, 0); sh.addColorStop(0, 'rgba(255,255,255,.5)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; roundRect(g, -144, -40, 288, 40, 40); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,240,200,.6)'; g.fillText('▶  Play', 0, -6); g.fillStyle = '#3a2108'; g.fillText('▶  Play', 0, -8);
    g.font = '700 14px "Atkinson Hyperlegible", system-ui, sans-serif'; g.fillStyle = 'rgba(58,33,8,.8)'; g.fillText(sub, 0, 22);
    g.restore();
    this.ui.push({ x: 320, y: 208, w: 320, h: 108, fn: () => Game.resume() });
    grandButton(this.ui, g, 480, 356, `My Collection  ·  ${n} of ${EXHIBITS.length}`, () => Game.toCollection(), false, 0, 300);
    grandButton(this.ui, g, 370, 422, 'Watch the Story', () => Game.playStory(false), false, 0, 210);
    grandButton(this.ui, g, 590, 422, '\u2699  Settings', () => this.openSettings(), false, 0, 210);
    // one of Michael's own sayings, changing every few seconds
    { const qi = Math.floor(t / 7), u = t / 7 - qi, qa = Math.min(1, u * 6, (1 - u) * 6), q = '\u201c' + Michael.quote(qi) + '\u201d';
      const qf = 'italic 600 19px "Cormorant Garamond", Georgia, serif', ql = wrap(g, q, 420, qf).slice(0, 2);
      g.globalAlpha = qa; ql.forEach((ln, k) => { g.font = qf; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(ln, 481, 474 + k * 21 - (ql.length - 1) * 10); g.fillStyle = '#f6e7c4'; g.fillText(ln, 480, 472 + k * 21 - (ql.length - 1) * 10); });
      text(g, '\u2014 Michael Pollack', 480, 474 + ql.length * 21 - (ql.length - 1) * 10, 12, 'rgba(240,207,115,.85)', 'center', 700); g.globalAlpha = 1; }
    text(g, BUILD_ID, 12, VH - 10, 10, 'rgba(240,220,180,.35)', 'left', 600);
    if (this.panel === 'settings') this.drawSettings(g);
  },
};

// ---------- the opening story ----------
// Michael's real story, from pollackmuseum.com and the press pieces it reprints (East Valley Tribune 2007 & 2016,
// Phoenix Business Journal 2008, Worthwhile 2005, Antique & Collectables 2007) and Guinness World Records (2017).
// Only the vault at the end is the game's make-believe.
const STORY = [
  { who: null, say: 'San Jose, California. A fourth-grader named Michael Pollack writes a report about his future.', scene: 'dream' },
  { who: null, say: 'His teacher handed it back: “Great dreams… but remember, dreams don’t always come true.”', scene: 'teacher' },
  { who: 'Michael', say: 'At fourteen I bought my very first advertising sign at the flea market. We got there at 5 a.m. to find the best ones.', scene: 'flea' },
  { who: 'Michael', say: 'I fixed signs at night and sold them on Sundays… but I always kept one of each kind for myself.', scene: 'keep' },
  { who: null, say: 'The hunt went around the world. In Germany, a rare Bosch man was found safe inside a coffin. A chalk statue from Cognac got its own seat on the plane.', scene: 'world' },
  { who: null, say: 'In 2000, an old furniture warehouse in Mesa, Arizona became his headquarters, with a museum built right inside.', scene: 'museum' },
  { who: 'Michael', say: 'My favorites are the Barangers: little moving shop windows, made in Pasadena and leased to jewelers to help sell diamonds.', scene: 'parade' },
  { who: null, say: 'In 2017 Guinness World Records counted for nearly ten hours: 8,917 pieces, the largest collection of advertising statues in the world.', scene: 'record' },
  { who: 'Michael', say: 'Boxes still arrive from all over the world. It’s like Christmas every day.', scene: 'christmas' },
  { who: null, say: 'And so begins Pollack’s Treasure Hunt. Every Baranger has been locked away in the jeweler’s vault…', scene: 'vault' },
  { who: 'Michael', say: 'Every jewel puzzle I win opens the vault a little. Then I pick one to bring home.', scene: 'jewels' },
  { who: 'Michael', say: 'So the teacher was wrong. Let’s fill the hall again!', scene: 'finale' },
];
const Story = {
  i: 0, t: 0, lt: 0, chars: 0, ui: [], thenPlay: true, parade: [],
  enter(thenPlay) {
    this.thenPlay = thenPlay; this.i = 0; this.t = 0; this.lt = 0; this.chars = 0;
    const pool = EXHIBITS.slice().sort(() => Math.random() - 0.5).slice(0, 8);
    this.parade = pool; pool.forEach(e => Assets.img('assets/b/' + e.b.id + '.webp'));
    Assets.preload(['assets/m/suit.webp', 'assets/m/face.webp']); Photo.preload();
  },
  line() { return STORY[this.i]; },
  advance() {
    const L = this.line();
    if (this.chars < L.say.length) { this.chars = L.say.length; return; }   // first tap finishes the line
    if (this.i >= STORY.length - 1) { this.finish(); return; }
    this.i++; this.lt = 0; this.chars = 0; Sfx.page();
    const sc = this.line().scene, t = Sfx.now();
    if (sc === 'vault') { Sfx.nz(t + 0.8, 1.2, { type: 'lowpass', f: 300, f2: 80, gain: 0.25 }); Sfx.tone(t + 1.6, 0.5, { f: 70, f2: 40, gain: 0.2 }); }
    if (sc === 'record' || sc === 'christmas') [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => Sfx.musicBox(t + 0.3 + k * 0.12, f, k === 0));
    if (sc === 'museum') Sfx.bell(0, 0.5);
    if (sc === 'finale') Sfx.success();
  },
  finish() { Save.data.storySeen = 1; Save.write(); if (this.thenPlay) Game.playNext(); else Game.toMenu(); },
  update(dt) {
    this.t += dt; this.lt += dt;
    const L = this.line(); if (this.chars < L.say.length) { const before = Math.floor(this.chars); this.chars = Math.min(L.say.length, this.chars + dt * 42); if (Math.floor(this.chars) > before && Math.floor(this.chars) % 3 === 0 && L.who) Sfx.tone(Sfx.now(), 0.03, { f: 520 + Math.random() * 60, gain: 0.012 }); }
    if (Input.hit('a')) this.advance();
    if (Input.hit('b') || Input.hit('start')) this.finish();
  },
  pointer(type, x, y) {
    if (type !== 'down') return;
    for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } }
    this.advance();
  },
  // the school report, written out line by line on lined paper
  notebook(g, lt, teacher) {
    const cx = 610, cy = 190, w = 430, h = 270, rot = -0.035;
    g.save(); g.translate(cx, cy); g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-w / 2 + 6, -h / 2 + 10, w, h);
    g.fillStyle = '#fbf6e6'; g.fillRect(-w / 2, -h / 2, w, h);
    g.strokeStyle = 'rgba(80,130,200,.35)'; g.lineWidth = 1; for (let y = -h / 2 + 52; y < h / 2; y += 30) { g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke(); }
    g.strokeStyle = 'rgba(210,60,60,.55)'; g.beginPath(); g.moveTo(-w / 2 + 50, -h / 2); g.lineTo(-w / 2 + 50, h / 2); g.stroke();
    for (const y of [-80, 0, 80]) { g.fillStyle = '#d8d0bc'; g.beginPath(); g.arc(-w / 2 + 22, y, 8, 0, TAU); g.fill(); }
    const hand = (s, x, y, size, col, k) => { g.font = `italic 600 ${size}px "Cormorant Garamond", Georgia, serif`; g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(s.slice(0, Math.floor(s.length * clamp(k, 0, 1))), x, y); };
    hand('My Future', -w / 2 + 64, -h / 2 + 40, 30, '#1f2a5c', teacher ? 1 : lt / 0.8);
    const items = ['1. Run my own company', '2. Collect lots of things', '3. A limousine', '4. A really big TV'];
    items.forEach((s, k) => hand(s, -w / 2 + 64, -h / 2 + 76 + k * 30, 24, '#26306a', teacher ? 1 : (lt - 0.8 - k * 0.9) / 0.8));
    if (teacher) {   // the teacher's red pencil
      const k = clamp((lt - 0.5) / 1.6, 0, 1);
      g.save(); g.rotate(0.06); hand('Dreams don’t always come true!', -w / 2 + 70, h / 2 - 22, 25, '#c0262a', k); g.restore();
      if (k >= 1) { g.strokeStyle = '#c0262a'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(-w / 2 + 145, -h / 2 + 104, 100, 18, 0, 0, TAU); g.stroke(); }
    }
    g.restore();
  },
  draw(g) {
    this.ui = []; const t = this.t, lt = this.lt, L = this.line(), sc = L.scene;
    const early = sc === 'dream' || sc === 'teacher' || sc === 'flea';
    // backdrop: warm sepia for his boyhood, then the real museum
    if (early) {
      const bg = g.createLinearGradient(0, 0, 0, VH);
      if (sc === 'flea') { const d = clamp(lt / 4, 0, 1); bg.addColorStop(0, `rgb(${lerp(20, 70, d) | 0},${lerp(24, 60, d) | 0},${lerp(60, 90, d) | 0})`); bg.addColorStop(0.55, `rgb(${lerp(60, 220, d) | 0},${lerp(40, 120, d) | 0},${lerp(60, 60, d) | 0})`); bg.addColorStop(1, '#1a0f0a'); }
      else { bg.addColorStop(0, '#3a2414'); bg.addColorStop(1, '#140a06'); }
      g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
      if (sc !== 'flea') { const R = rng(5); for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(255,220,170,${0.03 * R()})`; g.fillRect(R() * VW, R() * VH, 2, 2); } }
    } else {
      // the museum scene walks in: the entrance sign, the hallway, then the rooms
      const seq = sc === 'museum' ? ['entrance', 'hallway', 0, 1, 4] : sc === 'parade' ? ['baranger_room', 'baranger_room2'] : [this.i], per = sc === 'museum' ? 4 : 6;
      const k = Math.floor(lt / per), shot = j => { const v = seq[j % seq.length]; return typeof v === 'string' ? Photo.kb(g, v, lt, per * 1.2, j % 2 ? -1 : 1) : Photo.room(g, v, t); };
      if (!shot(k)) g.drawImage(Decor.hall(), 0, 0, VW, VH);
      if (seq.length > 1 && lt % per > per - 0.6) { g.globalAlpha = (lt % per - (per - 0.6)) / 0.6; shot(k + 1); g.globalAlpha = 1; }
      const dim = sc === 'museum' ? clamp(0.7 - lt * 0.4, 0.05, 0.7) : sc === 'parade' ? 0.35 : sc === 'vault' ? 0.7 + 0.15 * clamp(lt - 1, 0, 1) : 0.6;
      g.fillStyle = `rgba(8,3,3,${dim})`; g.fillRect(0, 0, VW, VH);
      if (sc !== 'museum') Decor.dust(g, 640, 0, 330, 360, t);
    }
    const cx = 640, im = n => Assets.img(MUS(n));
    if (sc === 'dream' || sc === 'teacher') this.notebook(g, lt, sc === 'teacher');
    else if (sc === 'flea') {   // dawn over the flea market, and a clock reading 5:00
      const d = clamp(lt / 4, 0, 1), sy = lerp(330, 250, d);
      const sun = g.createRadialGradient(cx + 150, sy, 4, cx + 150, sy, 160); sun.addColorStop(0, `rgba(255,220,140,${0.9 * d})`); sun.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = sun; g.fillRect(cx - 200, sy - 170, 520, 340);
      g.fillStyle = '#120a08'; for (let k = 0; k < 7; k++) { const x = 320 + k * 92; g.fillRect(x, 300, 74, 8); g.fillRect(x + 6, 308, 4, 40); g.fillRect(x + 64, 308, 4, 40); g.beginPath(); g.moveTo(x - 6, 300); g.lineTo(x + 37, 262 - (k % 2) * 8); g.lineTo(x + 80, 300); g.fill(); }
      g.fillStyle = '#0d0705'; g.fillRect(0, 346, VW, VH);
      Photo.snap(g, im('hamms'), cx - 120, 180, 120, 170, -0.08, 'One to keep', clamp((lt - 0.6) / 0.5, 0, 1));
      // alarm clock
      const ax = cx + 130, ay = 150; g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(ax + 3, ay + 5, 54, 0, TAU); g.fill();
      g.fillStyle = goldFill(g, ay - 54, ay + 54); g.beginPath(); g.arc(ax, ay, 54, 0, TAU); g.fill(); g.fillStyle = '#fbf3df'; g.beginPath(); g.arc(ax, ay, 46, 0, TAU); g.fill();
      g.strokeStyle = '#2a1a10'; g.lineCap = 'round'; for (let k = 0; k < 12; k++) { const a = k * TAU / 12; g.lineWidth = k % 3 ? 1.5 : 3; g.beginPath(); g.moveTo(ax + Math.cos(a) * 38, ay + Math.sin(a) * 38); g.lineTo(ax + Math.cos(a) * 43, ay + Math.sin(a) * 43); g.stroke(); }
      const ha = -Math.PI / 2 + 5 * TAU / 12; g.lineWidth = 4; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + Math.cos(ha) * 24, ay + Math.sin(ha) * 24); g.stroke();
      g.lineWidth = 2.5; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay - 36); g.stroke();
      if (lt < 1.6) { const s = Math.sin(lt * 60) * 3; g.save(); g.translate(s, 0); text(g, 'RING!', ax, ay - 74, 18, '#ffe7a8', 'center', 800); g.restore(); }
      text(g, '5:00 a.m.', ax, ay + 76, 22, '#fff1cf', 'center', 800, 'serif');
    } else if (sc === 'keep') {   // one of each kind, kept
      [['hamms', -0.12], ['duck', 0.05], ['oldcrow', -0.03]].forEach(([n, r], k) => { const a = clamp((lt - k * 0.45) / 0.5, 0, 1); if (a > 0) Photo.snap(g, im(n), cx - 170 + k * 170, 190 + (1 - a) * 40, 130, 190, r, 'Keep!', a); });
    } else if (sc === 'world') {   // across the world and home again
      const k = clamp(lt / 3, 0, 1);
      g.strokeStyle = 'rgba(255,240,200,.6)'; g.lineWidth = 2; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(360, 300); g.quadraticCurveTo(620, 20, 900, 260); g.stroke(); g.setLineDash([]);
      const px = (1 - k) * (1 - k) * 360 + 2 * (1 - k) * k * 620 + k * k * 900, py = (1 - k) * (1 - k) * 300 + 2 * (1 - k) * k * 20 + k * k * 260;
      g.save(); g.translate(px, py); g.rotate(Math.atan2(2 * (1 - k) * (20 - 300) + 2 * k * (260 - 20), 2 * (1 - k) * (620 - 360) + 2 * k * (900 - 620))); g.fillStyle = '#fff3d6';
      g.beginPath(); g.ellipse(0, 0, 16, 4, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-2, 0); g.lineTo(-8, -14); g.lineTo(4, 0); g.lineTo(-8, 14); g.fill(); g.restore();
      Photo.snap(g, im('bosch'), cx - 150, 200, 120, 180, -0.07, 'Germany', clamp(lt / 0.5, 0, 1));
      Photo.snap(g, im('ratcatcher'), cx + 30, 190, 130, 166, 0.06, 'Berlin attic', clamp((lt - 0.6) / 0.5, 0, 1));
      { const a = clamp((lt - 1.2) / 0.6, 0, 1); g.globalAlpha = a; Photo.framed(g, im('michael_bosch2'), 838, 168 + (1 - a) * 20, 168, 112, t); text(g, 'Michael and his Bosch man', 838, 252, 13, '#fbefd3', 'center', 700, 'serif'); g.globalAlpha = 1; }
    } else if (sc === 'museum') {   // the real rooms, and a plaque
      const a = clamp((lt - 0.8) / 0.6, 0, 1); g.globalAlpha = a;
      Decor.plaque(g, cx, 70, 420, 64, 'Pollack Advertising Museum', 'Mesa, Arizona  ·  built in 2000', 1.1); g.globalAlpha = 1;
    } else if (sc === 'record') {   // the real photo of the day, and a medallion counting up to 8,917
      Photo.framed(g, im('guinness'), 500, 180, 270, 180, t);
      const k = clamp(lt / 2.4, 0, 1), n = Math.round(8917 * (1 - Math.pow(1 - k, 3))), s = 0.6 + 0.4 * clamp(lt / 0.5, 0, 1), mx = 790, my = 180;
      g.save(); g.translate(mx, my); g.scale(s * 0.8, s * 0.8); g.rotate(Math.sin(t) * 0.03);
      for (let r = 0; r < 16; r++) { const a = r * TAU / 16 + t * 0.2; g.fillStyle = goldFill(g, -130, 130); g.beginPath(); g.moveTo(Math.cos(a) * 100, Math.sin(a) * 100); g.lineTo(Math.cos(a + 0.12) * 128, Math.sin(a + 0.12) * 128); g.lineTo(Math.cos(a + 0.24) * 100, Math.sin(a + 0.24) * 100); g.fill(); }
      g.fillStyle = goldFill(g, -104, 104); g.beginPath(); g.arc(0, 0, 104, 0, TAU); g.fill();
      g.fillStyle = '#1a0d08'; g.beginPath(); g.arc(0, 0, 92, 0, TAU); g.fill();
      text(g, 'WORLD RECORD', 0, -46, 14, 'rgba(240,207,115,.9)', 'center', 800);
      goldText(g, n.toLocaleString(), 0, 2, 46);
      text(g, 'ADVERTISING STATUES', 0, 46, 11, 'rgba(240,207,115,.9)', 'center', 800);
      g.restore();
      if (k >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; for (let s2 = 0; s2 < 8; s2++) { const a = s2 * TAU / 8 + t; glint(g, mx + Math.cos(a) * 120, my + Math.sin(a) * 120, 4, 0.5 + 0.5 * Math.sin(t * 3 + s2)); } g.restore(); }
    } else if (sc === 'christmas') {   // Michael among his pieces, with gold confetti
      Photo.framed(g, im('michael_captain'), cx, 186, 380, 214, t);
      g.save(); g.globalCompositeOperation = 'lighter'; for (let s2 = 0; s2 < 26; s2++) { const R = rng(s2 * 31), x = 320 + R() * 620, y = ((t * (30 + R() * 30) + R() * 400) % 400) - 20; glint(g, x, y, 2 + R() * 3, 0.4 + 0.4 * Math.sin(t * 3 + s2)); } g.restore();
    } else if (sc === 'parade' || sc === 'vault') {   // Barangers glide by; then they turn to silhouettes and fly into the vault
      const vx = cx, vy = 190, vaultK = sc === 'vault' ? clamp((lt - 0.4) / 1.2, 0, 1) : 0;
      if (sc === 'vault') {
        const open = 1 - clamp((lt - 1.7) / 0.5, 0, 1);
        g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(vx + 3, vy + 6, 96, 0, TAU); g.fill();
        g.fillStyle = steelGrad(g, vx - 95, vy - 95, vx + 95, vy + 95); g.beginPath(); g.arc(vx, vy, 95, 0, TAU); g.fill();
        g.fillStyle = '#050303'; g.beginPath(); g.arc(vx, vy, 74 * open + 0.1, 0, TAU); g.fill();
        if (open < 1) { g.save(); g.translate(vx, vy); g.rotate((1 - open) * 2); g.fillStyle = steelGrad(g, -74, -74, 74, 74); g.beginPath(); g.arc(0, 0, 74 * (1 - open), 0, TAU); g.fill(); g.strokeStyle = '#c9cdd1'; g.lineWidth = 6; for (let s = 0; s < 6; s++) { const a = s * TAU / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 60 * (1 - open), Math.sin(a) * 60 * (1 - open)); g.stroke(); } g.restore(); }
        for (let s = 0; s < 12; s++) { const a = s * TAU / 12; g.fillStyle = '#e6e9ec'; g.beginPath(); g.arc(vx + Math.cos(a) * 85, vy + Math.sin(a) * 85, 3, 0, TAU); g.fill(); }
        if (lt > 1.7 && lt < 2.3) { const s = (2.3 - lt) * 10; g.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
      }
      this.parade.forEach((e, k) => {
        const u = ((t * 0.07 + k / this.parade.length) % 1), px = lerp(1000, 300, u), py = 250 + Math.sin(u * Math.PI * 2 + k) * 10;
        if (vaultK >= 1) return;
        const x = lerp(px, vx, vaultK), y = lerp(py, vy, vaultK), s = 1 - vaultK * 0.85;
        if (sc === 'parade') Decor.spot(g, x, y, 120, 0.35 * clamp(Math.sin(u * Math.PI) * 2, 0, 1));
        drawPiece(g, e, x, y, 130 * s, 100 * s, vaultK > 0.15, sc === 'vault' ? 1 : clamp(Math.sin(u * Math.PI) * 2, 0, 1));
      });
    } else if (sc === 'jewels') {   // the jewels orbit, each one a key to the vault
      Puzzle.makeSprites();
      for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + t * 0.8, x = cx + Math.cos(a) * 120, y = 200 + Math.sin(a) * 60, s = 1.6 + Math.sin(a) * 0.4; Puzzle.jewel(g, k, x, y, BR * s, t * 2); }
      g.fillStyle = steelGrad(g, cx - 40, 160, cx + 40, 240); g.beginPath(); g.arc(cx, 200, 40, 0, TAU); g.fill(); g.fillStyle = '#050303'; g.beginPath(); g.arc(cx, 200, 30 * clamp(lt / 1.5, 0.1, 1), 0, TAU); g.fill();
      g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(cx, 200, 2, cx, 200, 30); gl.addColorStop(0, `rgba(255,230,160,${0.6 * clamp(lt / 1.5, 0, 1)})`); gl.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = gl; g.fillRect(cx - 30, 170, 60, 60); g.restore();
    } else if (sc === 'finale') {   // pieces pop up on plinths in the lit hall
      const ps = this.parade.slice(0, 3);
      ps.forEach((e, k) => { const x = 440 + k * 200, pop = clamp((lt - k * 0.25) / 0.4, 0, 1); if (pop <= 0) return; Decor.spot(g, x, 300, 140, 0.8 * pop); Decor.plinth(g, x, 300, 120, 70, pop); drawPiece(g, e, x, 302, 150 * pop, 110 * pop, false, pop); });
      g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 14; s++) { const a = s * 2.4 + t * 0.6; glint(g, 640 + Math.cos(a) * 300, 180 + Math.sin(a * 1.3) * 120, 3 + 2 * Math.sin(t * 3 + s), 0.5 + 0.5 * Math.sin(t * 2 + s)); } g.restore();
    }
    // Michael steps in from the left on his first line
    const firstSpeak = STORY.findIndex(l => l.who), mx = this.i < firstSpeak ? -200 : this.i === firstSpeak ? lerp(-120, 170, clamp(lt / 0.9, 0, 1)) : 170;
    if (mx > -150 && sc !== 'museum') { Decor.spot(g, 170, 470, 200, 0.5); drawMichael(g, mx, 470, 380, t); }
    // the dialogue box: black marble in a gilt frame
    const bx = 290, by = 372, bw = 640, bh = 140;
    g.fillStyle = 'rgba(0,0,0,.55)'; roundRect(g, bx + 3, by + 6, bw, bh, 12); g.fill();
    g.fillStyle = goldFill(g, by, by + bh); roundRect(g, bx, by, bw, bh, 12); g.fill();
    g.fillStyle = Decor.pat(g, 'black'); roundRect(g, bx + 4, by + 4, bw - 8, bh - 8, 9); g.fill();
    g.fillStyle = 'rgba(10,4,2,.35)'; roundRect(g, bx + 4, by + 4, bw - 8, bh - 8, 9); g.fill();
    g.strokeStyle = 'rgba(240,200,110,.45)'; g.lineWidth = 1; roundRect(g, bx + 10, by + 10, bw - 20, bh - 20, 6); g.stroke();
    let tx = bx + 28;
    if (L.who) {   // his face in a small gilt oval, and a name plate
      const face = Assets.img('assets/m/face.webp');
      g.save(); g.beginPath(); g.ellipse(bx + 66, by + 70, 42, 50, 0, 0, TAU); g.clip(); g.fillStyle = '#5a1420'; g.fillRect(bx + 20, by + 18, 92, 104);
      if (face) { const fw = 120, fh = fw * face.height / face.width; g.drawImage(face, bx + 66 - fw / 2, by + 18, fw, fh); }
      g.restore(); g.strokeStyle = goldFill(g, by + 20, by + 120); g.lineWidth = 3.5; g.beginPath(); g.ellipse(bx + 66, by + 70, 42, 50, 0, 0, TAU); g.stroke();
      tx = bx + 128;
      g.fillStyle = goldFill(g, by - 16, by + 12); roundRect(g, tx - 6, by - 16, 190, 30, 8); g.fill(); g.fillStyle = '#1a0d08'; roundRect(g, tx - 4, by - 14, 186, 26, 7); g.fill();
      goldText(g, 'Michael Pollack', tx + 89, by - 1, 18);
    }
    const said = L.say.slice(0, Math.floor(this.chars)), font = L.who ? '600 21px "Atkinson Hyperlegible", system-ui, sans-serif' : 'italic 500 24px "Cormorant Garamond", Georgia, serif';
    const lines = wrap(g, L.say, bx + bw - 30 - tx, font); let left = said.length;
    g.font = font; g.fillStyle = 'rgba(248,240,222,.96)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    lines.forEach((ln, k) => { const part = ln.slice(0, Math.max(0, left)); left -= ln.length + 1; g.fillText(part, tx, by + 42 + k * 30); });
    if (this.chars >= L.say.length) { const a = 0.5 + 0.5 * Math.sin(t * 5); g.fillStyle = `rgba(240,207,115,${a})`; g.beginPath(); g.moveTo(bx + bw - 34, by + bh - 30); g.lineTo(bx + bw - 22, by + bh - 30); g.lineTo(bx + bw - 28, by + bh - 22); g.closePath(); g.fill(); }
    // progress pips + skip
    for (let k = 0; k < STORY.length; k++) { g.fillStyle = k <= this.i ? '#f0cf73' : 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(bx + bw / 2 - (STORY.length - 1) * 8 + k * 16, by + bh + 14, 3.5, 0, TAU); g.fill(); }
    grandButton(this.ui, g, 92, 35, 'Skip ›', () => this.finish(), false, 0, 140);
  },
};
