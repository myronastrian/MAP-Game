// Pollack’s Treasure Hunt — the Museum Wing: once all 147 Barangers are in, every win adds a piece
// from the rest of Michael's museum (signs, statues and slot machines from pollackmuseum.com/photos).
// Each piece's words come only from its own catalogue title on the site: name, maker album, year, coin, size.
'use strict';
const WING = WING_RAW.map((r, i) => ({ id: 'w' + r[0], mus: true, i,
  b: { id: r[0], t: r[1], maker: r[2], y: r[3], coin: r[4], size: r[5], slot: !!r[6], s: r[7], sx: r[8], sy: r[9], w: r[10], h: r[11] } }));
const wingSheet = b => Assets.img('assets/wing/s' + b.s + '.webp');
const wingBig = b => Assets.img('assets/wingx/' + b.id + '.webp');
// one short line of facts, e.g. "Slot machine · 1905 · 5¢ play" or "Pabst · 15 × 11.5 × 7 in."
function wingLine(b) {
  const bits = [];
  if (b.slot) bits.push('Slot machine');
  else if (b.maker && !b.t.toLowerCase().includes(b.maker.toLowerCase().split(' ')[0])) bits.push(b.maker);
  if (b.y) bits.push(String(b.y));
  if (b.slot && b.coin) bits.push(b.coin + '¢ play');
  if (!b.slot && b.size) bits.push(b.size);
  return bits.join('  ·  ') || 'Pollack Advertising Museum';
}
const WingArt = {
  dark: new Map(),
  // a piece not won yet: its photo, blurred and dimmed behind gold glass, so only the outline of it shows
  locked(b) {
    let c = this.dark.get(b.id); if (c) return c;
    const sh = wingSheet(b); if (!sh) return null;
    const s = document.createElement('canvas'); s.width = 20; s.height = Math.max(8, Math.round(20 * b.h / b.w));
    const sg = s.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(sh, b.sx, b.sy, b.w, b.h, 0, 0, s.width, s.height);
    c = document.createElement('canvas'); c.width = 240; c.height = Math.round(240 * b.h / b.w);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(70,52,34)'; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over'; const f = g.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, 'rgba(255,214,140,.14)'); f.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height);
    this.dark.set(b.id, c); if (this.dark.size > 24) this.dark.delete(this.dark.keys().next().value);
    return c;
  },
};
// a museum piece as a framed photo, bottom-centred in the box (same contract as drawPiece)
function drawWingPiece(g, ex, cx, base, maxW, maxH, locked, alpha = 1) {
  const b = ex.b, asp = b.w / b.h; let w = maxW, h = w / asp; if (h > maxH) { h = maxH; w = h * asp; }
  const x = cx - w / 2, y = base - h, r = Math.min(12, w * 0.06);
  g.save(); g.globalAlpha = alpha;
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 6; g.fillStyle = '#0c0907'; Theme.rr(g, x, y, w, h, r); g.fill(); g.restore();
  g.save(); Theme.rr(g, x, y, w, h, r); g.clip();
  if (locked) { const c = WingArt.locked(b); if (c) g.drawImage(c, x, y, w, h); }
  else {
    const big = wingBig(b), sh = wingSheet(b);
    if (big && (w > 150 || !sh)) g.drawImage(big, x, y, w, h); else if (sh) g.drawImage(sh, b.sx, b.sy, b.w, b.h, x, y, w, h);
  }
  g.restore();
  g.strokeStyle = locked ? 'rgba(242,196,90,.45)' : 'rgba(255,224,160,.85)'; g.lineWidth = locked ? 1.5 : 2.5; Theme.rr(g, x + 0.5, y + 0.5, w - 1, h - 1, r); g.stroke();
  g.restore(); g.globalAlpha = 1;
  return { x, y, w, h };
}

// ---------- the Museum Wing gallery: every museum piece won so far, big, one at a time ----------
const Wing = {
  t: 0, k: 0, i: 0, list: [], ui: [], prev: -1, from: 'menu',
  enter(ex, from = 'menu') {
    const got = Save.data.wgot || {};
    this.list = WING.filter(e => got[e.b.id]).sort((a, b) => got[a.b.id] - got[b.b.id]);
    this.i = Math.max(0, ex ? this.list.indexOf(ex) : this.list.length - 1); this.t = 0; this.k = 0; this.prev = -1; this.from = from; this.load();
  },
  ex() { return this.list[this.i]; },
  load() { const n = this.list.length; for (const d of [0, 1, -1]) { if (!n) return; Assets.img('assets/wingx/' + this.list[(this.i + d + n) % n].b.id + '.webp'); } },
  go(d) { const n = this.list.length; if (n < 2) return; this.prev = this.i; this.i = (this.i + d + n) % n; this.k = 0; Sfx.page(); this.load(); },
  back() { if (this.from === 'reveal') Game.go('puzzle'); else Game.toMenu(); },
  update(dt) {
    this.t += dt; this.k += dt;
    if (Input.hit('left')) this.go(-1); if (Input.hit('right')) this.go(1); if (Input.hit('b')) this.back();
  },
  pointer(type, x, y) { if (type !== 'down') return; if (uiTap(this.ui, x, y)) return; this.go(x < 480 ? -1 : 1); },
  piece(g, e, a) {
    g.save(); g.globalAlpha = a; Decor.spot(g, 480, 404, 620, 0.85);
    drawWingPiece(g, e, 480, 400, 640, 300, false, a);
    g.restore();
  },
  draw(g) {
    this.ui = []; const n = this.list.length, t = this.t, e = this.ex();
    g.drawImage(Photo.backdrop(e ? e.b.id % 6 : 0, 0.55, 1), 0, 0, VW, VH);
    Theme.pill(g, 480, 40, `Museum Wing  ·  ${n} of ${WING.length}`, { size: 15 });
    if (!n) {
      Theme.panel(g, 230, 180, 500, 190, { r: 22 });
      Theme.foil(g, 'The Museum Wing', 480, 232, 34, FONT.display, 700);
      text(g, 'Collect all 147 Barangers,', 480, 282, 20, UI.text, 'center', 600);
      text(g, 'then every win adds a piece from the museum.', 480, 312, 20, UI.text, 'center', 600); return;
    }
    const fade = clamp(this.k / 0.5, 0, 1);
    if (this.prev >= 0 && fade < 1) this.piece(g, this.list[this.prev], 1 - fade);
    this.piece(g, e, fade);
    const b = e.b; g.save(); g.globalAlpha = fade;
    const T = Decor.fitTitle(g, b.t, 700, 36); Theme.foil(g, T.lines[0], 480, 446, T.size, FONT.display, 700);
    text(g, wingLine(b), 480, 482, 19, '#ffffff', 'center', 600);
    g.restore();
    if (n > 1) {
      Theme.roundButton(this.ui, g, 44, 270, 28, 'left', () => this.go(-1));
      Theme.roundButton(this.ui, g, VW - 44, 270, 28, 'right', () => this.go(1));
      text(g, `${this.i + 1} of ${n}`, 480, 516, 16, UI.goldHi, 'center', 700);
    }
  },
};
