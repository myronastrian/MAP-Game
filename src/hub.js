// Pollack’s Treasure Hunt — the collection browser: flip through every Baranger one at a time.
// Collected pieces show their photo and story; the rest wait in silhouette until a level wins them.
'use strict';
const Hub = {
  list: EXHIBITS, sel: 0, pos: 0, t: 0, ui: [], drag: null, nudge: 0, shake: 0, msg: null, msgT: 0,
  // line the shelf up in the chosen order, keeping the same piece in the spotlight
  resort(keep) {
    keep = keep || this.list[this.sel] || EXHIBITS.find(e => e.b.id === Save.data.hubId) || EXHIBITS[0];
    this.list = Collection.sorted(); this.sel = Math.max(0, this.list.indexOf(keep));
  },
  cycleSort() {
    const S = Collection.SORTS, k = S.findIndex(s => s[0] === Collection.sortKey());
    Save.data.sort = S[(k + 1) % S.length][0]; Save.write();
    const keep = this.list[this.sel]; this.resort(keep); this.pos = this.sel; Sfx.page(); this.preload();
    this.msg = 'Sorted by ' + S[(k + 1) % S.length][1]; this.msgT = 1.6;
  },
  enter(ex) {
    this.resort(ex);
    this.pos = this.sel; this.preload();
  },
  ex() { return this.list[this.sel]; },
  preload() { for (let d = -4; d <= 4; d++) { const e = this.list[this.sel + d]; if (e) { Assets.img('assets/b/' + e.b.id + '.webp'); if (Math.abs(d) <= 1) Assets.img('assets/hd/' + e.b.id + '.webp'); } } },
  go(d) {
    const n = clamp(this.sel + d, 0, this.list.length - 1); if (n === this.sel) { this.nudge = d * 0.25; return; }
    this.sel = n; Sfx.page(); this.preload(); Save.data.hubId = this.ex().b.id;
  },
  update(dt) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 3); this.msgT -= dt;
    if (!this.drag) { this.pos = lerp(this.pos, this.sel + this.nudge, 1 - Math.exp(-dt * 10)); this.nudge = lerp(this.nudge, 0, 1 - Math.exp(-dt * 12)); }
    if (Input.hit('left')) this.go(-1);
    if (Input.hit('right')) this.go(1);
    if (Input.hit('a')) this.activate();
    if (Input.hit('start')) Game.playNext();
  },
  activate() {
    const ex = this.ex();
    if (Collection.has(ex)) Game.openShow(ex, 'hub');
    else { this.shake = 1; Sfx.tone(Sfx.now(), 0.15, { f: 220, gain: 0.05 }); this.msg = 'Win a level, then choose it from the four!'; this.msgT = 2.4; }
  },
  // a carousel of display cards: the selected one big in the middle, the rest stepping back and dimming
  card(k) {
    const d = k - this.pos, ad = Math.abs(d), sc = ad <= 1 ? lerp(1, 0.7, ad) : Math.max(0.42, 0.7 - (ad - 1) * 0.14);
    const x = 480 + Math.sign(d) * (ad <= 1 ? ad * 286 : 286 + (ad - 1) * 176);
    const w = 300 * sc, h = 318 * sc, y = 268 + (1 - Math.min(1, ad)) * -4;
    return { x, y, w, h, sc, ad, base: y + h / 2 - 84 * sc, pw: w - 40 * sc, ph: h - 116 * sc };
  },
  pointer(type, x, y) {
    if (type === 'down') {
      for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } }
      if (y > 80 && y < 445) this.drag = { x0: x, p0: this.pos, moved: 0 };
    } else if (type === 'move' && this.drag) {
      const dx = x - this.drag.x0; this.drag.moved = Math.max(this.drag.moved, Math.abs(dx));
      this.pos = clamp(this.drag.p0 - dx / 260, -0.4, this.list.length - 0.6);
    } else if (type === 'up' && this.drag) {
      const D = this.drag; this.drag = null;
      if (D.moved < 10) {   // a tap: on the centre card opens it, on a side card brings it to the middle
        for (let k = Math.round(this.pos) - 3; k <= Math.round(this.pos) + 3; k++) {
          if (!this.list[k]) continue; const c = this.card(k);
          if (Math.abs(x - c.x) < c.w / 2 && Math.abs(y - c.y) < c.h / 2) { if (k === this.sel) this.activate(); else { this.sel = k; Sfx.page(); this.preload(); } return; }
        }
        return;
      }
      const n = clamp(Math.round(this.pos), 0, this.list.length - 1); if (n !== this.sel) { this.sel = n; Sfx.page(); this.preload(); Save.data.hubId = this.ex().b.id; }
    }
  },
  draw(g) {
    this.ui = []; const t = this.t;
    g.drawImage(Photo.backdrop(0, 0.5, 1.6), 0, 0, VW, VH);
    Theme.rays(g, 480, 230, t, 0.7, 0, 420);
    const n = Collection.count();
    // header
    Theme.kicker(g, 'THE POLLACK COLLECTION', 480, 24, 13);
    text(g, 'Barangers', 480, 54, 30, UI.text, 'center', 700, 'display');
    const lo = Math.max(0, Math.floor(this.pos) - 3), hi = Math.min(this.list.length - 1, Math.ceil(this.pos) + 3);
    const order = []; for (let k = lo; k <= hi; k++) order.push(k); order.sort((a, b) => Math.abs(b - this.pos) - Math.abs(a - this.pos));
    for (const k of order) this.drawCard(g, k);
    // arrows
    const ok = d => d < 0 ? this.sel > 0 : this.sel < this.list.length - 1;
    Theme.roundButton(this.ui, g, 44, 268, 24, 'left', () => this.go(-1), { alpha: ok(-1) ? 1 : 0.35 });
    Theme.roundButton(this.ui, g, VW - 44, 268, 24, 'right', () => this.go(1), { alpha: ok(1) ? 1 : 0.35 });
    // sort control: one pill that steps through the orders
    const sk = Collection.SORTS.find(s => s[0] === Collection.sortKey())[1];
    g.font = `600 15px ${FONT.ui}`; const sw = g.measureText('Sort: ' + sk).width + 62;
    Theme.button(this.ui, g, VW - 156 - sw / 2, 38, sw, 44, 'Sort: ' + sk, () => this.cycleSort(), { t, size: 15, icon: 'sort', r: 20 });
    const ex = this.ex(), have = Collection.has(ex), done = Collection.allDone();
    const playLbl = Collection.label();
    if (have) {
      Theme.button(this.ui, g, 366, 464, 212, 52, 'Take a closer look', () => Game.openShow(ex, 'hub'), { t, icon: 'search', size: 17 });
      Theme.button(this.ui, g, 594, 464, 212, 52, playLbl, () => Game.playNext(), { main: true, t, icon: 'play', size: 17 });
    } else Theme.button(this.ui, g, 480, 464, 240, 52, playLbl, () => Game.playNext(), { main: true, t, icon: 'play', size: 17, pulse: true });
    if (this.msgT > 0) { const a = clamp(this.msgT * 2, 0, 1); g.save(); g.globalAlpha = a; g.translate(0, (1 - a) * 8);
      g.font = `600 15px ${FONT.ui}`; const mw = g.measureText(this.msg).width + 44; g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 16; g.fillStyle = 'rgba(20,16,13,.94)'; Theme.rr(g, 480 - mw / 2, 88, mw, 38, 19); g.fill(); g.restore();
      g.strokeStyle = 'rgba(242,196,90,.55)'; g.lineWidth = 1; Theme.rr(g, 480 - mw / 2 + 0.5, 88.5, mw - 1, 37, 18.5); g.stroke(); text(g, this.msg, 480, 107.5, 15, UI.text, 'center', 600); g.restore(); }
    // progress: a slim bar with the count, and a marker for where you are on the shelf
    const sx = 180, bw = 600, y = 522;
    text(g, `${n} of ${this.list.length} collected`, sx, y - 15, 18, '#ffffff', 'left', 700);
    text(g, `${this.sel + 1} / ${this.list.length}`, sx + bw, y - 15, 16, UI.goldHi, 'right', 700);
    g.fillStyle = 'rgba(255,255,255,.14)'; Theme.rr(g, sx, y, bw, 7, 3.5); g.fill();
    for (let i = 0; i < this.list.length; i++) if (Collection.has(this.list[i])) { g.fillStyle = UI.gold; g.fillRect(sx + i * bw / this.list.length, y, Math.max(1.5, bw / this.list.length - 0.6), 7); }
    const mx = sx + (this.pos + 0.5) * bw / this.list.length; g.fillStyle = '#fff'; g.beginPath(); g.arc(mx, y + 3.5, 6, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.stroke();
  },
  drawCard(g, k) {
    const ex = this.list[k], c = this.card(k), have = Collection.has(ex), isSel = k === this.sel;
    if (c.ad > 3.3) return;
    const sh = isSel ? Math.sin(this.t * 40) * this.shake * 6 : 0, x = c.x + sh, s = c.sc, bob = isSel ? Math.sin(this.t * 1.6) * 3 * clamp(1 - c.ad * 3, 0, 1) : 0;
    const x0 = x - c.w / 2, y0 = c.y - c.h / 2 + bob, r = 20 * s, focus = clamp(1 - c.ad, 0, 1);
    // the card
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 30 * s; g.shadowOffsetY = 14 * s;
    const f = g.createLinearGradient(0, y0, 0, y0 + c.h); f.addColorStop(0, 'rgba(50,42,33,.94)'); f.addColorStop(1, 'rgba(14,11,9,.96)');
    g.fillStyle = f; Theme.rr(g, x0, y0, c.w, c.h, r); g.fill(); g.restore();
    g.save(); Theme.rr(g, x0, y0, c.w, c.h, r); g.clip();
    // a soft spotlight inside the card, warmer when it's in focus
    const sp = g.createRadialGradient(x, y0 + c.h * 0.36, 4, x, y0 + c.h * 0.4, c.w * 0.7); sp.addColorStop(0, `rgba(255,214,150,${0.1 + 0.14 * focus})`); sp.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = sp; g.fillRect(x0, y0, c.w, c.h);
    // a little floor for the piece to stand on
    const fl = g.createRadialGradient(x, c.base + bob, 2, x, c.base + bob, c.pw * 0.55); fl.addColorStop(0, 'rgba(0,0,0,.45)'); fl.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, c.base + bob); g.scale(1, 0.16); g.translate(-x, -c.base - bob); g.fillStyle = fl; g.fillRect(x - c.pw, c.base + bob - c.pw, c.pw * 2, c.pw * 2); g.restore();
    const pr = drawPiece(g, ex, x, c.base + bob, c.pw, c.ph, !have);
    if (!have) { g.save(); g.globalAlpha = 0.9; Theme.icon(g, 'lock', x, pr.y + pr.h * 0.5, 26 * s, 'rgba(242,196,90,.85)'); g.restore(); }
    // glints across a collected piece in focus
    if (have && isSel && Math.abs(this.pos - this.sel) < 0.05) {
      const im = Assets.img('assets/b/' + ex.b.id + '.webp');
      if (im) { const pts = Show.glintPoints(im); g.save(); g.globalCompositeOperation = 'lighter'; for (let q = 0; q < 4; q++) { const ph2 = (this.t * 0.7 + q * 0.25) % 1, p = pts[Math.floor(rng(Math.floor(this.t * 0.7 + q * 0.25) * 7 + q)() * pts.length)]; if (p) glint(g, pr.x + p[0] * pr.w, pr.y + p[1] * pr.h, 3 + 3 * Math.sin(ph2 * Math.PI), Math.sin(ph2 * Math.PI)); } g.restore(); }
    }
    // the caption strip
    // a slow sheen sweeping across the card in focus
    if (isSel && focus > 0.6) { const u = (this.t * 0.28) % 1.6; if (u < 1) { const sx = x0 - c.w * 0.4 + u * c.w * 1.8, sg = g.createLinearGradient(sx - 60, y0, sx + 60, y0 + c.h * 0.4); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,240,210,.09)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(x0, y0, c.w, c.h); } }
    const cy = y0 + c.h - 58 * s;
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x0 + 18 * s, cy - 14 * s, c.w - 36 * s, 1);
    if (have) {
      const T = Decor.fitTitle(g, ex.b.t, c.w - 34 * s, Math.round(19 * s));
      T.lines.forEach((ln, i) => text(g, ln, x, cy + 6 * s + (i - (T.lines.length - 1) / 2) * T.size * 1.02 - (T.lines.length > 1 ? 2 * s : 0), T.size, UI.text, 'center', 700, 'display'));
      text(g, `${ex.b.m}  ·  ${ex.b.y}`, x, cy + 32 * s, Math.max(13, Math.round(15 * s)), UI.goldHi, 'center', 600);
    } else {
      text(g, 'Still in the vault', x, cy + 6 * s, Math.max(16.5, Math.round(20 * s)), '#ffffff', 'center', 700, 'display');
      text(g, ex.b.m, x, cy + 32 * s, Math.max(13, Math.round(15 * s)), UI.goldHi, 'center', 600);
    }
    g.restore();
    // the edge: gold on the card in focus
    if (isSel && focus > 0.6) { g.save(); g.shadowColor = 'rgba(242,196,90,.55)'; g.shadowBlur = 18; g.strokeStyle = `rgba(255,214,130,${0.85 * focus})`; g.lineWidth = 1.5; Theme.rr(g, x0 + 0.75, y0 + 0.75, c.w - 1.5, c.h - 1.5, r); g.stroke(); g.restore(); }
    else { g.strokeStyle = UI.line; g.lineWidth = 1; Theme.rr(g, x0 + 0.5, y0 + 0.5, c.w - 1, c.h - 1, r); g.stroke(); }
    const dim = clamp(c.ad * 0.34, 0, 0.72); if (dim > 0) { g.fillStyle = `rgba(5,7,14,${dim})`; Theme.rr(g, x0, y0, c.w, c.h, r); g.fill(); }
  },
};
