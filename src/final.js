// Pollack’s Treasure Hunt — delivery-day safety and the grand finale:
// a backup code, a fresh start for Nick, the offline "getting ready" bar, a smoother mode for older phones,
// the daily streak, the Master Collector finale and its certificate.
'use strict';

// ---------- backup code: the collection and level, in 36 easy-to-read characters ----------
const Backup = {
  A: '23456789ABCDEFGHJKLMNPQRSTUVWXYZ',   // no 0/O or 1/I, so it can be typed back in without mistakes
  bytes() {
    const lv = Save.data.level || 0, n = EXHIBITS.length, wn = Collection.wingCount(), B = [wn ? 2 : 1, lv & 255, (lv >> 8) & 255];
    for (let k = 0; k < Math.ceil(n / 8); k++) { let v = 0; for (let j = 0; j < 8; j++) { const e = EXHIBITS[k * 8 + j]; if (e && Collection.has(e)) v |= 1 << j; } B.push(v); }
    if (wn) B.push(wn & 255, (wn >> 8) & 255);   // version 2: how many Museum Wing pieces
    let sum = 0; B.forEach(b => sum = (sum * 31 + b) % 251); B.push(sum); return B;
  },
  code() {
    const B = this.bytes(); let bits = '', s = '';
    for (const b of B) bits += b.toString(2).padStart(8, '0');
    while (bits.length % 5) bits += '0';
    for (let k = 0; k < bits.length; k += 5) s += this.A[parseInt(bits.slice(k, k + 5), 2)];
    return s.match(/.{1,4}/g).join('-');
  },
  restore(str) {
    const s = String(str || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/I/g, '1');
    let bits = ''; for (const ch of s) { const v = this.A.indexOf(ch); if (v < 0) return false; bits += v.toString(2).padStart(5, '0'); }
    const B = []; for (let k = 0; k + 8 <= bits.length; k += 8) B.push(parseInt(bits.slice(k, k + 8), 2));
    const nb = Math.ceil(EXHIBITS.length / 8), v2 = B[0] === 2, L = nb + 3 + (v2 ? 2 : 0); if (B.length < L + 1 || (B[0] !== 1 && !v2)) return false;
    let sum = 0; B.slice(0, L).forEach(b => sum = (sum * 31 + b) % 251); if (sum !== B[L]) return false;
    const got = {}; let order = 1;
    EXHIBITS.forEach((e, i) => { if (B[3 + (i >> 3)] & (1 << (i & 7))) got[e.b.id] = ++order; });
    Save.data.got = got; Save.data.gotN = order;
    if (v2) { const wn = B[nb + 3] | (B[nb + 4] << 8), wg = {}; WING.slice(0, wn).forEach((e, k) => wg[e.b.id] = k + 1); Save.data.wgot = wg; Save.data.wgotN = wn; delete Save.data.woffer; } Save.data.level = Math.max(B[1] | (B[2] << 8), 0);
    Save.data.xmasSeen = 1; Save.data.storySeen = 1; delete Save.data.offer; delete Save.data.choosing; Save.write();
    return true;
  },
};

// ---------- fresh start (secret code 0000): clears every bit of progress, for handing the phone over ----------
function freshStart() {
  // wipe everything: pieces, Museum Wing, levels, total score, stats, tips, settings
  try { Object.keys(localStorage).filter(k => k === Save.key || /^openingRounds|^treasure/i.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  Save.data = {}; Collection.init(); Save.data.fresh = Date.now();
  // start over right away in the app, Christmas card first (works even if the home-screen app won't reload)
  Menu.panel = null; Menu.code = ''; Game.fadeTo = null; Game.fade = 0; Game.scene = 'xmas'; Xmas.enter(); Sfx.select();
  Save.write();
  setTimeout(() => { try { Save.write(); location.replace(location.pathname + location.search); } catch (e) {} }, 400);
}

// ---------- "getting ready for offline play": counts what the service worker has saved so far ----------
const Ready = {
  pct: null, shown: false, doneAt: 0, total: Number('__ASSET_TOTAL__') || 0,
  init() {
    if (!this.total || !('caches' in window) || !navigator.serviceWorker || location.protocol !== 'https:') return;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
    this.poll();
  },
  poll() {
    caches.open('treasure-hunt-' + BUILD_ID).then(c => c.keys()).then(k => {
      this.pct = Math.min(1, k.length / this.total);
      if (this.pct < 0.98) { this.shown = true; setTimeout(() => this.poll(), 1200); } else if (!this.doneAt) this.doneAt = performance.now();
    }).catch(() => {});
  },
  draw(g) {   // a small glass pill in the top-left corner of the menu
    if (!this.shown || this.pct === null) return;
    const done = this.pct >= 0.98, age = done ? (performance.now() - this.doneAt) / 1000 : 0; if (age > 6) return;
    const a = done ? clamp((6 - age) / 0.6, 0, 1) : 1, x = 16, y = 76, w = 262, h = 46;
    g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(20,16,13,.84)'; Theme.rr(g, x, y, w, h, 14); g.fill(); g.strokeStyle = UI.lineHi; g.lineWidth = 1; g.stroke();
    text(g, done ? 'Ready to play, even offline' : `Getting ready to play offline · ${Math.round(this.pct * 100)}%`, x + 14, y + 17, 13.5, '#ffffff', 'left', 700);
    g.fillStyle = 'rgba(255,255,255,.12)'; Theme.rr(g, x + 16, y + 31, w - 32, 5, 2.5); g.fill();
    g.fillStyle = UI.gold; Theme.rr(g, x + 16, y + 31, (w - 32) * this.pct, 5, 2.5); g.fill();
    g.restore();
  },
};

// ---------- smoother mode: if an older phone can't keep up, the film effects step aside ----------
const Perf = {
  acc: 0, n: 0, t: 0,
  sample(raw) {
    // only the film effects ever step aside: the canvas always stays at the screen's full sharpness
    if (Theme.lite) return; this.t += raw; if (this.t < 3) return;   // let things settle first
    this.acc += raw; this.n++;
    if (this.n >= 180) { if (this.acc / this.n > 1 / 44) { Theme.lite = true; Save.data.lite = BUILD_ID; Save.write(); } this.acc = 0; this.n = 0; }
  },
};

// ---------- the daily streak ----------
const Streak = {
  win() {
    const d = Daily.day(), last = Save.data.streakDay;
    if (last === d) return; Save.data.streak = last === d - 1 ? (Save.data.streak || 0) + 1 : 1; Save.data.streakDay = d;
    const st = Stats.d(); st.bestStreak = Math.max(st.bestStreak || 0, Save.data.streak);
  },
  now() { const d = Daily.day(), last = Save.data.streakDay; return last === d || last === d - 1 ? Save.data.streak || 0 : 0; },
};

// ---------- the certificate: an image he can keep, print or show off ----------
const Certificate = {
  make(kind = 'all') {
    const champ = kind === 'champ';
    const W = 1600, H = 1000, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const bg = g.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, W * 0.7); bg.addColorStop(0, '#2b2015'); bg.addColorStop(1, '#0b0806'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const gold = g.createLinearGradient(0, 0, 0, H); gold.addColorStop(0, '#fff0bf'); gold.addColorStop(0.5, '#e8b54a'); gold.addColorStop(1, '#b07a22');
    g.strokeStyle = gold; g.lineWidth = 10; g.strokeRect(40, 40, W - 80, H - 80); g.lineWidth = 2; g.strokeRect(64, 64, W - 128, H - 128);
    const T = (s, y, size, font, col = '#fff6dc', weight = 700) => { g.font = `${weight} ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, W / 2, y); };
    T('POLLACK’S TREASURE HUNT', 150, 34, FONT.ui, '#e8c26a', 800);
    g.save(); g.shadowColor = 'rgba(255,190,80,.5)'; g.shadowBlur = 30; T(champ ? 'Grand Champion' : 'Master Collector', 270, 120, FONT.display, gold); g.restore();
    T('This certifies that', 390, 38, FONT.ui, '#e9dcc0', 600);
    T('Michael Pollack', 480, 92, FONT.display, '#ffffff');
    T(champ ? `beat all ${LEVEL_COUNT} levels of the game.` : `collected all ${EXHIBITS.length} Barangers in the game.`, 575, 40, FONT.ui, '#e9dcc0', 600);
    // a row of his pieces
    const have = EXHIBITS.filter(e => Assets.img('assets/b/' + e.b.id + '.webp')).slice(0, 9);
    have.forEach((e, k) => { const im = Assets.img('assets/b/' + e.b.id + '.webp'), bw = 150, bh = 130, cx = W / 2 + (k - (have.length - 1) / 2) * 160, a = im.width / im.height; let w = bw, h = w / a; if (h > bh) { h = bh; w = h * a; } g.drawImage(im, cx - w / 2, 790 - h, w, h); });
    const dd = champ ? Save.data.champDay : Save.data.finaleDay, day = dd ? new Date(dd) : new Date();
    T(day.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), 860, 30, FONT.ui, '#e8c26a', 700);
    g.font = `italic 700 40px ${FONT.book}`; g.fillStyle = '#e8c26a'; g.textAlign = 'center'; g.fillText('With love, Nick', W / 2, 912);
    return c;
  },
  open(kind = 'all') {
    Sfx.select(); const c = this.make(kind), url = c.toDataURL('image/jpeg', 0.92);
    const o = document.createElement('div'); o.id = 'cert';
    o.style.cssText = 'position:fixed;inset:0;z-index:9;background:rgba(5,4,3,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;font:700 17px -apple-system,system-ui,sans-serif;color:#fff6dc;text-align:center';
    const im = new Image(); im.src = url; im.style.cssText = 'max-width:92%;max-height:70%;object-fit:contain;min-height:0;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.6);-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto';
    const tip = document.createElement('div'); tip.textContent = 'Press and hold the picture to save it to your Photos.';
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:14px';
    const btn = (label, main, fn) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = `font:700 18px -apple-system,system-ui,sans-serif;padding:12px 26px;border-radius:14px;border:1px solid #e8b54a;background:${main ? '#f2c45a' : 'rgba(255,255,255,.06)'};color:${main ? '#241505' : '#fff6dc'}`; b.onclick = fn; row.appendChild(b); };
    if (navigator.share && navigator.canShare) c.toBlob(bl => { try { const f = new File([bl], champ2(kind), { type: 'image/jpeg' }); if (navigator.canShare({ files: [f] })) { btn('Share or save', true, () => navigator.share({ files: [f], title: 'Master Collector' }).catch(() => {})); row.insertBefore(row.lastChild, row.firstChild); } } catch (e) {} }, 'image/jpeg', 0.92);
    btn('Close', false, () => o.remove());
    o.append(im, tip, row); document.body.appendChild(o); Game.orient(o);
  },
};

const champ2 = kind => kind === 'champ' ? 'Grand-Champion.jpg' : 'Master-Collector.jpg';
// ---------- the grand finale: all 147 collected ----------
const Finale = {
  t: 0, ui: [], conf: [], boom: 0, i: 0,
  enter(kind = 'all') {
    this.kind = kind; this.t = 0; this.conf = []; this.boom = 0.2; this.i = 0; this.cheered = false;
    if (kind === 'champ') { if (!Save.data.champDay) { Save.data.champDay = Date.now(); Save.write(); } }
    else if (!Save.data.finaleSeen) { Save.data.finaleSeen = 1; Save.data.finaleDay = Date.now(); Save.write(); }
    for (const e of EXHIBITS.slice(0, 24)) Assets.img('assets/b/' + e.b.id + '.webp');
  },
  burst(x, y) {
    const cols = ['#ffd56e', '#ff6a6a', '#7ad0ff', '#9bff9b', '#ffffff', '#d58cff'];
    for (let k = 0; k < 70; k++) { const a = Math.random() * TAU, v = 80 + Math.random() * 260; this.conf.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, life: 1.4 + Math.random(), c: cols[k % cols.length] }); }
  },
  update(dt) {
    this.t += dt; this.boom -= dt;
    if (this.boom <= 0 && this.t < 40) { this.boom = 2.2 + Math.random() * 1.6; this.burst(160 + Math.random() * 640, 90 + Math.random() * 200); if (this.t < 14) Smp.play('fireworks', { gain: 0.5 }); }
    if (this.t > 0.3 && !this.cheered) { this.cheered = true; Smp.play('ovation', { gain: 0.6 }); Sfx.success(); }
    for (const c of this.conf) { c.t += dt; c.vy += 140 * dt; c.vx *= 1 - dt; c.x += c.vx * dt; c.y += c.vy * dt; }
    this.conf = this.conf.filter(c => c.t < c.life);
    if (Input.hit('b')) Game.toMenu();
  },
  pointer(type, x, y) { if (type === 'down') uiTap(this.ui, x, y); },
  draw(g) {
    this.ui = []; const t = this.t, E = Theme.ease;
    const art = Assets.img('assets/art/menu.webp');
    if (art) Photo.cover(g, art, 0, 0, VW, VH, 1.05 + Math.sin(t * 0.1) * 0.01, 0.5, 0.5); else { g.fillStyle = '#0b0806'; g.fillRect(0, 0, VW, VH); }
    g.fillStyle = 'rgba(5,4,3,.6)'; g.fillRect(0, 0, VW, VH); Theme.rays(g, 480, 40, t, 0.8); Theme.motes(g, t, 30); Theme.vignette(g, 0.6);
    g.save(); g.globalCompositeOperation = 'lighter'; for (const c of this.conf) { g.globalAlpha = clamp(1 - c.t / c.life, 0, 1); g.fillStyle = c.c; g.beginPath(); g.arc(c.x, c.y, 2.4, 0, TAU); g.fill(); } g.restore(); g.globalAlpha = 1;
    const a1 = E.back((t - 0.2) / 0.8);
    g.save(); g.globalAlpha = clamp(a1, 0, 1); g.translate(480, 92); g.scale(0.7 + 0.3 * a1, 0.7 + 0.3 * a1);
    const champ = this.kind === 'champ'; text(g, champ ? 'All 500 levels!' : 'You did it!', 0, -40, 22, UI.goldHi, 'center', 700); Theme.foil(g, champ ? 'Grand Champion' : 'Master Collector', 0, 6, 62, FONT.display, 700, '', t); g.restore();
    const a2 = E.out((t - 0.9) / 0.8); g.globalAlpha = a2;
    text(g, this.kind === 'champ' ? `Michael Pollack beat all ${LEVEL_COUNT} levels!` : `Michael Pollack collected all ${EXHIBITS.length} Barangers!`, 480, 158, 23, '#ffffff', 'center', 700);
    // his photo, left
    g.save(); g.translate(250, 318); g.rotate(-0.03); Theme.panel(g, -110, -130, 220, 260, { r: 20, accent: true });
    const ph = Assets.img(MUS('michael_bosch2')); if (ph) { g.save(); Theme.rr(g, -100, -120, 200, 240, 14); g.clip(); Photo.cover(g, ph, -100, -120, 200, 240, 1.02, 0.66, 0.25); g.restore(); }
    g.restore();
    // a parade of his pieces, right
    const k = Math.floor(t / 1.6), u = t / 1.6 - k, ex = EXHIBITS[k % EXHIBITS.length], fa = Math.min(1, u * 5, (1 - u) * 5);
    Theme.panel(g, 600, 188, 250, 260, { r: 20 });
    g.save(); g.globalAlpha = a2 * fa; drawPiece(g, ex, 725, 392, 210, 180, false, a2 * fa); g.globalAlpha = a2 * fa;
    const T = Decor.fitTitle(g, ex.b.t, 226, 18); text(g, T.lines[0], 725, 420, T.size, '#ffffff', 'center', 700, 'display'); g.restore();
    g.globalAlpha = a2;
    text(g, this.kind === 'champ' ? 'Every level is beaten. Play any one again, just for fun!' : 'Every piece is on display. Thank you for playing!', 480, 474, 18, UI.goldHi, 'center', 600);
    g.globalAlpha = 1;
    const a3 = clamp(E.back((t - 1.8) / 0.6), 0, 1), o = { t, alpha: a3, dy: (1 - a3) * 20 };
    Theme.button(this.ui, g, 270, 512, 250, 50, 'My certificate', () => Certificate.open(this.kind), Object.assign({ main: true, size: 19, icon: 'star' }, o));
    Theme.button(this.ui, g, 530, 512, 230, 50, 'My collection', () => Game.toCollection(), Object.assign({ size: 18, icon: 'grid' }, o));
    Theme.button(this.ui, g, 748, 512, 160, 50, 'Menu', () => Game.toMenu(), Object.assign({ size: 18, icon: 'back' }, o));
  },
};

// ---------- extra menu panels: backup, restore and fresh start ----------
Object.assign(Panels, {
  backup(M, g) {
    const { x, y } = this.frame(M, g, 'Backup code', 620, 420), t = M.t;
    text(g, 'Write this down or take a screenshot. It brings back', 480, y + 112, 18, '#ffffff', 'center', 600);
    text(g, 'this collection if the game is ever deleted.', 480, y + 138, 18, '#ffffff', 'center', 600);
    const code = Backup.code(), parts = code.split('-');
    g.fillStyle = 'rgba(255,255,255,.06)'; Theme.rr(g, x + 40, y + 166, 540, 96, 14); g.fill(); g.strokeStyle = 'rgba(242,196,90,.4)'; g.lineWidth = 1; g.stroke();
    [parts.slice(0, 5).join('-'), parts.slice(5).join('-')].forEach((ln, k) => text(g, ln, 480, y + 196 + k * 36, 26, UI.goldHi, 'center', 700, 'display'));
    text(g, `${Collection.count()} of ${EXHIBITS.length} pieces · Level ${Math.min(LEVEL_COUNT, Collection.nextLevel() + 1)}`, 480, y + 290, 16, 'rgba(245,241,234,.75)', 'center', 600);
    Theme.button(M.ui, g, 480 - 125, y + 358, 220, 54, M.copied ? 'Copied!' : 'Copy code', () => { try { navigator.clipboard.writeText(code).then(() => { M.copied = true; }); } catch (e) {} }, { main: true, size: 18, t });
    Theme.button(M.ui, g, 480 + 125, y + 358, 220, 54, 'Restore a code', () => {
      const s = prompt('Type in the backup code:'); if (!s) return;
      if (Backup.restore(s)) { M.codeMsg = 'Collection restored!'; Game.toMenu(); } else alert('That code didn’t work. Check each letter and try again.');
    }, { size: 17, t });
  },
  reset(M, g) {
    const { x, y } = this.frame(M, g, 'Start fresh?', 560, 340), t = M.t;
    text(g, 'This clears every piece, level and score', 480, y + 118, 19, '#ffffff', 'center', 600);
    text(g, 'so the game starts brand new, Christmas card first.', 480, y + 146, 19, '#ffffff', 'center', 600);
    text(g, 'It can’t be undone.', 480, y + 186, 19, '#ff9a8a', 'center', 700);
    Theme.button(M.ui, g, 480 - 120, y + 268, 210, 56, 'Keep my game', () => M.closePanel(), { main: true, size: 18, t });
    Theme.button(M.ui, g, 480 + 120, y + 268, 210, 56, 'Start fresh', () => freshStart(), { size: 18, t });
  },
});
