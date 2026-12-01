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
  preload() { for (let d = -4; d <= 4; d++) { const e = this.list[this.sel + d]; if (e) Assets.img('assets/b/' + e.b.id + '.webp'); } },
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
  // each piece stands on its own plinth; the selected one is up front under the spotlight, the rest step back
  card(k) {
    const d = k - this.pos, ad = Math.abs(d), big = clamp(1 - ad, 0, 1), sc = ad <= 1 ? lerp(1, 0.56, ad) : Math.max(0.3, 0.56 - (ad - 1) * 0.13);
    const x = 480 + Math.sign(d) * (ad <= 1 ? ad * 292 : 292 + (ad - 1) * 170);
    const top = lerp(312, 300, Math.min(1, ad)) - Math.max(0, ad - 1) * 6;   // plinth top
    const w = 400 * sc, h = 196 * sc;   // the space for the piece itself
    return { x, top, w, h, sc, ad, y: top - h / 2 };
  },
  pointer(type, x, y) {
    if (type === 'down') {
      for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } }
      if (y > 60 && y < 400) this.drag = { x0: x, p0: this.pos, moved: 0 };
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
    g.drawImage(Photo.backdrop(0, 0.5), 0, 0, VW, VH);
    const n = Collection.count();
    Theme.foil(g, 'Michael Pollack\u2019s Collection', 480, 54, 30, FONT.serif, 900, 'italic', t); Theme.ornament(g, 480, 78, 240);
    text(g, `${n} of ${this.list.length} Barangers collected`, 480, 96, 13, 'rgba(240,222,186,.8)', 'center', 700);
    const lo = Math.max(0, Math.floor(this.pos) - 3), hi = Math.min(this.list.length - 1, Math.ceil(this.pos) + 3);
    const order = []; for (let k = lo; k <= hi; k++) order.push(k); order.sort((a, b) => Math.abs(b - this.pos) - Math.abs(a - this.pos));
    const settle = clamp(1 - Math.abs(this.pos - this.sel) * 2, 0, 1);
    Decor.spot(g, 480, 312, 330, 0.5 + 0.5 * settle);
    for (const k of order) this.drawCard(g, k);
    Decor.dust(g, 480, 0, 312, 330, t);
    // arrows
    const arrow = (x, d) => {
      const ok = d < 0 ? this.sel > 0 : this.sel < this.list.length - 1;
      g.globalAlpha = ok ? 1 : 0.3;
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x + 1, 214, 27, 0, TAU); g.fill();
      g.fillStyle = goldFill(g, 186, 240); g.beginPath(); g.arc(x, 211, 26, 0, TAU); g.fill();
      g.fillStyle = '#1a0d06'; g.beginPath(); g.arc(x, 211, 22.5, 0, TAU); g.fill();
      g.strokeStyle = goldFill(g, 198, 224); g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + d * -5, 199); g.lineTo(x + d * 6, 211); g.lineTo(x + d * -5, 223); g.stroke();
      g.globalAlpha = 1;
      this.ui.push({ x: x - 36, y: 175, w: 72, h: 72, fn: () => this.go(d) });
    };
    arrow(34, -1); arrow(VW - 34, 1);
    // sort control: one big button that steps through the orders
    const sk = Collection.SORTS.find(s => s[0] === Collection.sortKey())[1];
    Theme.button(this.ui, g, 124, 100, 216, 46, 'Sort: ' + sk, () => this.cycleSort(), { t, size: 16 });
    const ex = this.ex(), have = Collection.has(ex);
    const k = 0.5 + 0.5 * Math.sin(t * 3), done = Collection.allDone();
    grandButton(this.ui, g, have ? 600 : 480, 498, done ? 'Play a round' : `Play level ${Collection.nextLevel() + 1}`, () => Game.playNext(), true, k, 232);
    if (have) grandButton(this.ui, g, 352, 498, 'Take a closer look', () => Game.openShow(ex, 'hub'), false, 0, 232);
    if (this.msgT > 0) { const a = clamp(this.msgT, 0, 1); g.globalAlpha = a; Decor.plaque(g, 480, 140, 380, 44, this.msg, null, 0.85); g.globalAlpha = 1; }
    // progress strip: one tick per piece, gold when collected
    const sx = 140, sw = 680, y = 530;
    for (let i = 0; i < this.list.length; i++) { const x = sx + (i + 0.5) * sw / this.list.length; g.fillStyle = Collection.has(this.list[i]) ? '#f0cf73' : 'rgba(255,255,255,.13)'; g.fillRect(x - 1.1, y - 4, 2.2, 8); }
    const mx = sx + (this.pos + 0.5) * sw / this.list.length; g.fillStyle = '#fff3c4'; g.beginPath(); g.moveTo(mx, y - 6); g.lineTo(mx - 5, y - 13); g.lineTo(mx + 5, y - 13); g.fill();
  },
  drawCard(g, k) {
    const ex = this.list[k], c = this.card(k), have = Collection.has(ex), isSel = k === this.sel;
    if (c.ad > 3.3) return;
    const sh = isSel ? Math.sin(this.t * 40) * this.shake * 6 : 0, x = c.x + sh;
    const pw = Math.max(240 * c.sc, 110), ph = 112 * c.sc + 22;
    // reflection of the plinth in the polished floor
    g.save(); g.globalAlpha = 0.16; g.translate(0, (c.top + ph) * 2); g.scale(1, -1); Decor.plinth(g, x, c.top, pw, ph); g.restore();
    Decor.plinth(g, x, c.top, pw, ph);
    // the piece itself (photo, or silhouette until it is won)
    const r = drawPiece(g, ex, x, c.top + 2, c.w, c.h, !have);
    if (!have) goldText(g, '?', x, c.top - c.h * 0.35, Math.round(70 * c.sc), 'center');
    // glints across a collected piece in the spotlight
    if (have && isSel && Math.abs(this.pos - this.sel) < 0.05) {
      const im = Assets.img('assets/b/' + ex.b.id + '.webp');
      if (im) { const pts = Show.glintPoints(im); g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 4; s++) { const ph2 = (this.t * 0.7 + s * 0.25) % 1, p = pts[Math.floor(rng(Math.floor(this.t * 0.7 + s * 0.25) * 7 + s)() * pts.length)]; if (p) glint(g, r.x + p[0] * r.w, r.y + p[1] * r.h, 3 + 3 * Math.sin(ph2 * Math.PI), Math.sin(ph2 * Math.PI)); } g.restore(); }
    }
    // engraved plaque on the plinth
    const pk = c.sc;
    if (pk > 0.5 && have) {
      const lines = [ex.b.t, `${ex.b.m} \u00b7 ${ex.b.y}`];
      g.font = `700 ${Math.round(19 * pk)}px "Cormorant Garamond", "Playfair Display", Georgia, serif`; const tw = Math.min(pw * 0.78 - 8, Math.max(150 * pk, g.measureText(lines[0]).width + 30 * pk));
      Decor.plaque(g, x, c.top + ph * 0.52, tw, 50 * pk, lines[0], lines[1], pk);
    }
    const dim = clamp(c.ad * 0.32, 0, 0.7); if (dim > 0) { g.fillStyle = `rgba(14,3,5,${dim})`; g.fillRect(x - pw * 0.5, c.top, pw, ph + 2); }
  },
};
