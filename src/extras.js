// Pollack’s Treasure Hunt — the extras: a Christmas card, today's puzzle, a slideshow for showing friends,
// the shelves (every set filling up), a quiz built only from the real catalogue facts, stats, the home-screen check, haptics.
'use strict';
function uiTap(ui, x, y) { for (let k = ui.length - 1; k >= 0; k--) { const u = ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return true; } } return false; }

// ---------- a little buzz in the hand (Android vibrates; iPhone uses the system switch tick) ----------
const Haptic = {
  el: null,
  tap(strong) {
    try {
      if (navigator.vibrate) { navigator.vibrate(strong ? 22 : 8); return; }
      if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
      if (!this.el) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); l.style.cssText = 'position:fixed;left:-200px;top:0;opacity:0'; l.setAttribute('aria-hidden', 'true'); document.body.appendChild(l); this.el = l; }
      this.el.click();
    } catch (e) { /* no haptics here */ }
  },
};

// ---------- numbers worth bragging about ----------
const Stats = {
  d() { return Save.data.stats || (Save.data.stats = {}); },
  add(k, n = 1) { const d = this.d(); d[k] = (d[k] || 0) + n; },
};

// ---------- today's puzzle: one new layout a day, and a bonus piece the first time it's won ----------
const Daily = {
  key() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
  day() { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); },
  done() { return Save.data.daily === this.key(); },
  mark() { Save.data.daily = this.key(); },
  label() { return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); },
  level() { return 2 + this.day() % 9; },
};

// ---------- the Christmas card: shown once, the very first time the game opens ----------
const Xmas = {
  t: 0, ui: [], snow: [],
  enter() {
    this.t = 0; this.rang = false;
    this.snow = Array.from({ length: 110 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, r: 0.8 + Math.random() * 2.6, v: 18 + Math.random() * 40, p: Math.random() * TAU }));
  },
  update(dt) {
    this.t += dt;
    for (const f of this.snow) { f.y += f.v * dt; f.x += Math.sin(this.t * 0.8 + f.p) * 14 * dt; if (f.y > VH + 6) { f.y = -6; f.x = Math.random() * VW; } }
    if (!this.rang && Sfx.ctx && this.t > 0.3) { this.rang = true; const t = Sfx.now(); [0, 4, 7, 12, 7, 9, 16].forEach((k, i) => Sfx.musicBox(t + i * 0.16, 523.25 * Math.pow(2, k / 12), i % 3 === 0)); Sfx.bell(0, 0.6); }
    if (Input.hit('a') || Input.hit('start')) this.done();
  },
  done() { Save.data.xmasSeen = 1; Save.write(); Sfx.select(); Game.toMenu(); },
  pointer(type, x, y) { if (type === 'down') uiTap(this.ui, x, y); },
  draw(g) {
    this.ui = []; const t = this.t, E = Theme.ease;
    const art = Assets.img('assets/art/menu.webp');
    if (art) Photo.cover(g, art, 0, 0, VW, VH, 1.04 + Math.sin(t * 0.1) * 0.01, 0.5, 0.55); else { g.fillStyle = '#0b0806'; g.fillRect(0, 0, VW, VH); }
    g.fillStyle = 'rgba(5,4,3,.62)'; g.fillRect(0, 0, VW, VH);
    Theme.rays(g, 600, 60, t, 0.45); Theme.vignette(g, 0.7);
    // his photo on a card
    const a1 = E.out((t - 0.2) / 0.9), cx = 190 - (1 - a1) * 40;
    g.save(); g.globalAlpha = a1; g.translate(cx, 290); g.rotate(-0.035);
    Theme.panel(g, -130, -170, 260, 340, { r: 22, accent: true });
    const ph = Assets.img(MUS('michael_bosch2'));
    if (ph) { g.save(); Theme.rr(g, -120, -160, 240, 262, 16); g.clip(); Photo.cover(g, ph, -120, -160, 240, 262, 1.02, 0.66, 0.2); g.restore(); }
    text(g, 'Michael Pollack', 0, 132, 22, '#ffffff', 'center', 700, 'display');
    g.restore();
    // the message
    const a2 = E.out((t - 0.6) / 0.9); g.save(); g.globalAlpha = a2; g.translate(0, (1 - a2) * 16);
    Theme.foil(g, 'Merry Christmas, Dad!', 620, 108, 50, FONT.display, 700);
    const lines = ['This game is all about you and', 'the amazing museum you built.', '', 'Win a level, then choose one of', 'your Barangers to add to your', 'collection. Can you collect all 147?'];
    lines.forEach((ln, k) => { if (ln) text(g, ln, 620, 176 + k * 31, 22, '#ffffff', 'center', 600); });
    g.font = `italic 700 26px ${FONT.book}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = UI.goldHi; g.fillText('With love, Nick', 620, 380);
    g.restore();
    const a3 = E.back((t - 1.4) / 0.6);
    Theme.button(this.ui, g, 620, 452, 280, 72, 'Let’s play!', () => this.done(), { main: true, size: 28, pulse: true, t, icon: 'play', alpha: clamp(a3, 0, 1), dy: (1 - clamp(a3, 0, 1)) * 24 });
    // falling snow, catching the light
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const f of this.snow) { g.globalAlpha = 0.35 + 0.4 * (f.r / 3.4); g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); }
    g.restore();
  },
};

// ---------- Show a Friend: a big, hands-off slideshow of everything he's collected ----------
const Slides = {
  t: 0, k: 0, i: 0, list: [], ui: [], auto: true, prev: -1,
  enter() { this.list = Collection.sorted('got').filter(e => Collection.has(e)); this.i = 0; this.t = 0; this.k = 0; this.auto = true; this.prev = -1; this.load(); },
  ex() { return this.list[this.i]; },
  load() { const n = this.list.length; for (const d of [0, 1, 2]) { if (!n) return; const e = this.list[(this.i + d) % n]; Assets.img('assets/b/' + e.b.id + '.webp'); if (Anim.has(e.b)) Anim.preload(e.b); } },
  go(d) { const n = this.list.length; if (n < 2) return; this.prev = this.i; this.i = (this.i + d + n) % n; this.k = 0; Sfx.page(); this.load(); },
  update(dt) {
    this.t += dt; this.k += dt;
    if (this.auto && this.k > 7) this.go(1);
    if (Input.hit('left')) this.go(-1); if (Input.hit('right')) this.go(1); if (Input.hit('b')) Game.toMenu();
    const e = this.ex(); if (e && Anim.has(e.b)) Anim.sound(e.b, this.k, this.k - dt);
  },
  pointer(type, x, y) { if (type !== 'down') return; if (uiTap(this.ui, x, y)) return; this.go(x < 320 ? -1 : 1); },
  piece(g, e, a, k) {
    const b = e.b, asp = b.w / b.h; let w = 720, h = w / asp; if (h > 330) { h = 330; w = h * asp; }
    const z = 1 + k * 0.012, dw = w * z, dh = h * z, x0 = 480 - dw / 2, y0 = 404 - dh;
    g.save(); g.globalAlpha = a;
    Decor.spot(g, 480, 404, Math.max(dw, 320) + 60, 0.9);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(480, 406, dw * 0.5, 9, 0, 0, TAU); g.fill();
    const im = Assets.img('assets/b/' + b.id + '.webp');
    if (!(Anim.has(b) && Anim.draw(g, b, x0, y0, dw, dh, k)) && im) g.drawImage(im, x0, y0, dw, dh);
    g.restore();
  },
  draw(g) {
    this.ui = []; const n = this.list.length, t = this.t;
    const e = this.ex();
    g.drawImage(Photo.backdrop(e ? e.b.id % 6 : 0, 0.55, 1), 0, 0, VW, VH);
    if (!n) {
      Theme.panel(g, 250, 180, 460, 180, { r: 22 });
      Theme.foil(g, 'Nothing to show yet', 480, 236, 34, FONT.display, 700);
      text(g, 'Win a level to add your first piece!', 480, 290, 19, UI.text, 'center', 600); return;
    }
    const fade = clamp(this.k / 0.7, 0, 1);
    if (this.prev >= 0 && fade < 1) this.piece(g, this.list[this.prev], 1 - fade, 7 + this.k);
    this.piece(g, e, fade, this.k);
    // the caption, big enough to read across a room
    const b = e.b; g.save(); g.globalAlpha = fade;
    const T = Decor.fitTitle(g, b.t, 760, 40); T.lines.slice(0, 1).forEach(ln => Theme.foil(g, ln, 480, 448, T.size, FONT.display, 700));
    text(g, `${b.m}  ·  ${b.y}  ·  ${THEMES[b.th]}`, 480, 486, 19, '#ffffff', 'center', 600);
    g.restore();
    text(g, `${this.i + 1} of ${n}`, 480, 40, 18, UI.text, 'center', 700);
    Theme.roundButton(this.ui, g, 44, 270, 28, 'left', () => { this.auto = false; this.go(-1); });
    Theme.roundButton(this.ui, g, VW - 44, 270, 28, 'right', () => { this.auto = false; this.go(1); });
    Theme.button(this.ui, g, VW - 96, 508, 152, 48, this.auto ? 'Pause' : 'Play', () => { this.auto = !this.auto; this.k = Math.min(this.k, 6); Sfx.select(); }, { size: 18, icon: this.auto ? 'close' : 'play', t });
    if (this.auto) { g.fillStyle = UI.gold; Theme.rr(g, 400, 524, 160 * clamp(this.k / 7, 0, 1), 4, 2); g.fill(); }
  },
};

// ---------- My Shelves: the six sets from his Baranger album, filling up piece by piece ----------
const Shelves = {
  t: 0, ui: [],
  enter() { this.t = 0; },
  update(dt) { this.t += dt; if (Input.hit('b')) Game.toMenu(); },
  pointer(type, x, y) { if (type === 'down') uiTap(this.ui, x, y); },
  draw(g) {
    this.ui = []; const t = this.t, atlas = Assets.img('assets/atlas.webp'), sil = Silhouette.ofAtlas();
    g.drawImage(Photo.backdrop(3, 0.55, 1.4), 0, 0, VW, VH);
    Theme.foil(g, 'My Shelves', 480, 40, 32, FONT.display, 700);
    THEMES.forEach((name, th) => {
      const list = EXHIBITS.filter(e => e.b.th === th).sort((a, b) => a.b.y - b.b.y), have = list.filter(e => Collection.has(e)).length, full = have === list.length;
      const y = 78 + th * 74, a = Theme.ease.out((t - th * 0.07) / 0.5); if (a <= 0) return;
      g.save(); g.globalAlpha = a; g.translate((1 - a) * 30, 0);
      Theme.panel(g, 20, y, 920, 66, { r: 14, accent: full });
      text(g, name, 36, y + 21, 17, '#ffffff', 'left', 700);
      text(g, full ? 'Set complete!' : `${have} of ${list.length}`, 36, y + 44, 15, UI.goldHi, 'left', 700);
      if (full) { g.fillStyle = UI.goldHi; star(g, 170, y + 44, 8); }
      g.fillStyle = 'rgba(255,255,255,.1)'; Theme.rr(g, 36, y + 55, 170, 4, 2); g.fill(); g.fillStyle = UI.gold; Theme.rr(g, 36, y + 55, 170 * have / list.length, 4, 2); g.fill();
      // the shelf itself
      const x0 = 224, W = 704, tw = W / list.length, base = y + 58;
      g.fillStyle = 'rgba(242,196,90,.5)'; g.fillRect(x0, base + 1, W, 1.5);
      list.forEach((e, k) => {
        const got = Collection.has(e), r = atlasRect(e.b), sc = Math.min((tw - 1.5) / r[2], 48 / r[3]), w = r[2] * sc, h = r[3] * sc, cx = x0 + tw * (k + 0.5);
        const img = got ? atlas : sil; if (img) g.drawImage(img, r[0], r[1], r[2], r[3], cx - w / 2, base - h, w, h);
        if (got) this.ui.push({ x: cx - tw / 2, y: base - 52, w: tw, h: 56, fn: () => Game.openShow(e, 'shelves') });
      });
      g.restore();
    });
  },
};

// ---------- the quiz: five questions, every answer straight from the museum's catalogue ----------
const Quiz = {
  t: 0, ui: [], qs: [], i: 0, right: 0, ans: -1, at: 0,
  enter() { this.t = 0; this.i = 0; this.right = 0; this.ans = -1; const kinds = ['year', 'name', 'pick', 'set', 'year'].sort(() => Math.random() - 0.5); const used = new Set(); this.qs = kinds.map(k => this.make(k, used)); for (const q of this.qs) for (const e of q.show) Assets.img('assets/b/' + e.b.id + '.webp'); Stats.add('quiz'); },
  pool() { const got = EXHIBITS.filter(e => Collection.has(e)); return got.length >= 8 ? got : EXHIBITS; },
  shuffle(a) { return a.sort(() => Math.random() - 0.5); },
  make(kind, used) {
    const P = this.pool().filter(e => !used.has(e.b.id)), e = P[Math.floor(Math.random() * P.length)], b = e.b; used.add(b.id);
    const others = (f, n) => { const out = [], seen = new Set([f(e)]); for (const x of this.shuffle(EXHIBITS.slice())) { const v = f(x); if (!seen.has(v)) { seen.add(v); out.push(x); } if (out.length >= n) break; } return out; };
    if (kind === 'year') { const near = [...new Set(EXHIBITS.map(x => x.b.y))].filter(y => y !== b.y).sort((p, q) => Math.abs(p - b.y) - Math.abs(q - b.y)).slice(0, 6), ys = new Set([b.y, ...this.shuffle(near).slice(0, 3)]); const ch = this.shuffle([...ys]); return { kind, e, show: [e], q: 'What year was this piece made?', ch: ch.map(String), ok: ch.indexOf(b.y), tell: `It’s from ${b.y}.` }; }
    if (kind === 'set') { const ch = this.shuffle([b.th, ...this.shuffle([0, 1, 2, 3, 4, 5].filter(x => x !== b.th)).slice(0, 3)]); return { kind, e, show: [e], q: 'Which set is this piece from?', ch: ch.map(x => THEMES[x]), ok: ch.indexOf(b.th), tell: `It’s in ${THEMES[b.th]}.` }; }
    if (kind === 'name') { const ch = this.shuffle([e, ...others(x => x.b.t, 3)]); return { kind, e, show: [e], q: 'What is this piece called?', ch: ch.map(x => x.b.t), ok: ch.indexOf(e), tell: `It’s “${b.t}.”` }; }
    const ch = this.shuffle([e, ...others(x => x.b.t, 3)]); return { kind, e, show: ch, q: `Which one is “${b.t}”?`, ch, ok: ch.indexOf(e), tell: 'There it is!' };
  },
  answer(k) {
    if (this.ans >= 0) return; this.ans = k; this.at = this.t; const q = this.qs[this.i], ok = k === q.ok;
    if (ok) { this.right++; Stats.add('quizRight'); const t = Sfx.now(); [1, 1.26, 1.5].forEach((m, j) => Sfx.musicBox(t + j * 0.07, 659.25 * m, j === 0)); Haptic.tap(true); }
    else Sfx.tone(Sfx.now(), 0.25, { f: 330, f2: 260, type: 'triangle', gain: 0.05 });
  },
  update(dt) {
    this.t += dt; if (Input.hit('b')) Game.toMenu();
    if (this.ans >= 0 && this.t - this.at > 2.2 && this.i < this.qs.length) { this.i++; this.ans = -1; this.at = this.t; if (this.i === this.qs.length) { Sfx.success(); Save.write(); } }
  },
  pointer(type, x, y) { if (type === 'down') uiTap(this.ui, x, y); },
  draw(g) {
    this.ui = []; const t = this.t;
    g.drawImage(Photo.backdrop(5, 0.55, 1.4), 0, 0, VW, VH);
    if (this.i >= this.qs.length) {   // the result
      const a = Theme.ease.back((t - this.at) / 0.5); g.save(); g.globalAlpha = clamp(a, 0, 1);
      Theme.panel(g, 250, 120, 460, 320, { r: 24, accent: true });
      text(g, 'Quiz complete', 480, 160, 18, UI.goldHi, 'center', 700);
      Theme.foil(g, `You got ${this.right} of ${this.qs.length}!`, 480, 210, 42, FONT.display, 700);
      for (let k = 0; k < this.qs.length; k++) { g.fillStyle = k < this.right ? UI.goldHi : 'rgba(255,255,255,.15)'; star(g, 400 + k * 40, 262, 14); }
      text(g, this.right === this.qs.length ? 'A perfect score. Spoken like a true collector!' : this.right >= 3 ? 'You really know your Barangers!' : 'Try another round!', 480, 308, 18, '#ffffff', 'center', 600);
      Theme.button(this.ui, g, 370, 380, 190, 58, 'Play again', () => { Sfx.select(); this.enter(); }, { main: true, size: 20, icon: 'restart', t });
      Theme.button(this.ui, g, 590, 380, 190, 58, 'Menu', () => Game.toMenu(), { size: 20, icon: 'back', t });
      g.restore(); return;
    }
    const q = this.qs[this.i], A = this.ans, qa = Theme.ease.out((t - this.at) / 0.4);
    text(g, `Question ${this.i + 1} of ${this.qs.length}`, 480, 36, 17, UI.goldHi, 'center', 700);
    g.save(); g.globalAlpha = qa;
    Theme.foil(g, q.q, 480, 86, q.q.length > 34 ? 28 : 34, FONT.display, 700);
    if (q.kind === 'pick') {
      q.ch.forEach((e, k) => {
        const cx = 135 + k * 230, on = A >= 0 && k === q.ok, off = A >= 0 && k === A && k !== q.ok;
        Theme.panel(g, cx - 104, 130, 208, 270, { r: 18, accent: on });
        drawPiece(g, e, cx, 380, 180, 230, false, off ? 0.35 : 1); g.globalAlpha = qa;
        if (on) { g.save(); g.shadowColor = 'rgba(242,196,90,.9)'; g.shadowBlur = 16; g.strokeStyle = UI.goldHi; g.lineWidth = 3; Theme.rr(g, cx - 104, 130, 208, 270, 18); g.stroke(); g.restore(); }
        this.ui.push({ x: cx - 104, y: 130, w: 208, h: 270, fn: () => this.answer(k) });
      });
    } else {
      const e = q.e; Theme.panel(g, 40, 128, 420, 330, { r: 20 }); Decor.spot(g, 250, 440, 380, 0.6);
      drawPiece(g, e, 250, 440, 380, 290, false, 1); g.globalAlpha = qa;
      q.ch.forEach((c, k) => {
        const y = 164 + k * 80, on = A >= 0 && k === q.ok, off = A >= 0 && k !== q.ok;
        Theme.button(this.ui, g, 710, y, 420, 64, c, () => this.answer(k), { size: 21, main: on, alpha: off ? 0.4 : 1, t });
      });
    }
    g.restore();
    if (A >= 0) { const ok = A === q.ok; text(g, (ok ? 'Yes! ' : 'Not quite. ') + q.tell, 480, 500, 22, ok ? UI.goldHi : '#ffffff', 'center', 700); }
  },
};

// ---------- menu panels: Extras, Stats, and the home-screen check ----------
const Panels = {
  installNeeded() {
    if (/[?&]install=1/.test(location.search)) return true;
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let top = true; try { top = window.top === window.self; } catch (e) { top = false; }
    return ios && !navigator.standalone && top && location.protocol === 'https:' && !Save.data.noInstall;
  },
  frame(M, g, title, w = 600, h = 436) {
    g.fillStyle = 'rgba(4,6,12,.72)'; g.fillRect(0, 0, VW, VH);
    M.ui = [{ x: 0, y: 0, w: VW, h: VH, fn: () => {} }];
    const x = 480 - w / 2, y = 270 - h / 2; Theme.panel(g, x, y, w, h, { r: 24 });
    text(g, title, x + 42, y + 44, 28, UI.text, 'left', 700, 'display');
    Theme.roundButton(M.ui, g, x + w - 42, y + 42, 22, 'close', () => M.closePanel());
    g.fillStyle = UI.line; g.fillRect(x + 24, y + 74, w - 48, 1);
    return { x, y };
  },
  extras(M, g) {
    const { x, y } = this.frame(M, g, 'Extras'), t = M.t;
    const items = [
      ['Show a Friend', 'A big slideshow of your pieces', 'play', () => Game.goExtra('slides')],
      ['My Shelves', 'Watch every set fill up', 'grid', () => Game.goExtra('shelves')],
      ['Baranger Quiz', 'How well do you know them?', 'star', () => Game.goExtra('quiz')],
      ['My Stats', 'All your numbers', 'book', () => { Sfx.select(); M.panel = 'stats'; }],
      ['Christmas Card', 'See the card again', 'star', () => Game.goExtra('xmas')],
      ['The Story', 'Watch the story again', 'film', () => { M.panel = null; Game.playStory(false); }],
    ];
    items.forEach(([lbl, sub, icon, fn], k) => {
      const cx = x + 160 + (k % 2) * 280, cy = y + 130 + Math.floor(k / 2) * 108;
      Theme.button(M.ui, g, cx, cy, 250, 62, lbl, fn, { size: 20, icon, main: k === 0, t });
      text(g, sub, cx, cy + 46, 15, UI.text, 'center', 500);
    });
  },
  stats(M, g) {
    const { x, y } = this.frame(M, g, 'My Stats', 680), S = Stats.d(), sets = THEMES.filter((_, th) => EXHIBITS.filter(e => e.b.th === th).every(e => Collection.has(e))).length;
    const mins = Math.round((S.time || 0) / 60), time = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`;
    const tiles = [
      [`${Collection.count()}`, `of ${EXHIBITS.length} pieces`], [`${S.wins || 0}`, 'levels won'], [`${sets} of 6`, 'sets complete'], [`${(S.best || 0).toLocaleString()}`, 'best score'],
      [`${(S.popped || 0).toLocaleString()}`, 'jewels popped'], [`${S.showtimes || 0}`, 'Showtime stars'], [`${S.treasures || 0}`, 'treasures caught'], [`${S.daily || 0}`, 'daily puzzles'],
      [`${S.quizRight || 0}`, 'quiz answers right'], [`${(S.shots || 0).toLocaleString()}`, 'jewels fired'], [`Level ${Collection.nextLevel() + 1}`, 'up next'], [time, 'time played'],
    ];
    tiles.forEach(([v, l], k) => {
      const tx = x + 28 + (k % 4) * 158, ty = y + 92 + Math.floor(k / 4) * 110;
      g.fillStyle = 'rgba(255,255,255,.06)'; Theme.rr(g, tx, ty, 146, 96, 14); g.fill(); g.strokeStyle = UI.line; g.lineWidth = 1; Theme.rr(g, tx + 0.5, ty + 0.5, 145, 95, 14); g.stroke();
      g.font = `700 30px ${FONT.display}`; const fs = Math.min(30, 30 * 128 / Math.max(1, g.measureText(v).width));
      text(g, v, tx + 73, ty + 40, fs, '#ffffff', 'center', 700, 'display');
      text(g, l, tx + 73, ty + 74, 15, UI.goldHi, 'center', 600);
    });
  },
  install(M, g) {
    const { x, y } = this.frame(M, g, 'Put it on your Home Screen', 620, 420), t = M.t;
    const step = (n, s, yy) => { g.fillStyle = UI.gold; g.beginPath(); g.arc(x + 60, yy, 17, 0, TAU); g.fill(); text(g, String(n), x + 60, yy + 1, 18, '#241505', 'center', 800); text(g, s, x + 92, yy, 20, '#ffffff', 'left', 600); };
    step(1, 'Tap the Share button at the bottom', y + 120);
    { const sx = x + 470, sy = y + 120; g.strokeStyle = UI.goldHi; g.lineWidth = 2.2; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(sx - 8, sy - 3); g.lineTo(sx - 12, sy - 3); g.lineTo(sx - 12, sy + 14); g.lineTo(sx + 12, sy + 14); g.lineTo(sx + 12, sy - 3); g.lineTo(sx + 8, sy - 3); g.moveTo(sx, sy + 5); g.lineTo(sx, sy - 16); g.moveTo(sx - 6, sy - 10); g.lineTo(sx, sy - 16); g.lineTo(sx + 6, sy - 10); g.stroke(); }
    step(2, 'Choose “Add to Home Screen”', y + 180);
    step(3, 'Open the game from its new icon', y + 240);
    text(g, 'Playing from the icon keeps your collection safe.', 480, y + 296, 17, UI.goldHi, 'center', 600);
    Theme.button(M.ui, g, 480 - 120, y + 358, 210, 56, 'Got it', () => M.closePanel(), { main: true, size: 20, t });
    Theme.button(M.ui, g, 480 + 120, y + 358, 210, 56, 'Don’t show again', () => { Save.data.noInstall = 1; Save.write(); M.closePanel(); }, { size: 17 });
  },
};
