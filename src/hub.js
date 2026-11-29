// Opening Rounds — the collection browser: flip through every Baranger one at a time.
// Collected pieces show their photo and story; the rest wait in silhouette until a level wins them.
'use strict';
const Hub = {
  sel: 0, pos: 0, t: 0, ui: [], drag: null, nudge: 0, shake: 0, msg: null, msgT: 0,
  enter(ex) {
    if (ex) this.sel = EXHIBITS.indexOf(ex);
    this.pos = this.sel; this.preload();
  },
  ex() { return EXHIBITS[this.sel]; },
  preload() { for (let d = -4; d <= 4; d++) { const e = EXHIBITS[this.sel + d]; if (e) Assets.img('assets/b/' + e.b.id + '.webp'); } },
  go(d) {
    const n = clamp(this.sel + d, 0, EXHIBITS.length - 1); if (n === this.sel) { this.nudge = d * 0.25; return; }
    this.sel = n; Sfx.page(); this.preload(); Save.data.hubSel = n;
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
    else { this.shake = 1; Sfx.tone(Sfx.now(), 0.15, { f: 220, gain: 0.05 }); this.msg = `Win level ${levelOf(ex) + 1} to collect this one.`; this.msgT = 2.4; }
  },
  // layout of the strip: the centre card is big, its neighbours step back on either side
  card(k) {
    const d = k - this.pos, ad = Math.abs(d), big = Math.max(0, 1 - ad);
    const w = lerp(196, 410, big), h = lerp(150, 300, big);
    const x = 480 + Math.sign(d) * (ad <= 1 ? ad * 312 : 312 + (ad - 1) * 214);
    return { x, y: 222 + (1 - big) * 22, w, h, ad };
  },
  pointer(type, x, y) {
    if (type === 'down') {
      for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } }
      if (y > 60 && y < 400) this.drag = { x0: x, p0: this.pos, moved: 0 };
    } else if (type === 'move' && this.drag) {
      const dx = x - this.drag.x0; this.drag.moved = Math.max(this.drag.moved, Math.abs(dx));
      this.pos = clamp(this.drag.p0 - dx / 260, -0.4, EXHIBITS.length - 0.6);
    } else if (type === 'up' && this.drag) {
      const D = this.drag; this.drag = null;
      if (D.moved < 10) {   // a tap: on the centre card opens it, on a side card brings it to the middle
        for (let k = Math.round(this.pos) - 3; k <= Math.round(this.pos) + 3; k++) {
          if (!EXHIBITS[k]) continue; const c = this.card(k);
          if (Math.abs(x - c.x) < c.w / 2 && Math.abs(y - c.y) < c.h / 2) { if (k === this.sel) this.activate(); else { this.sel = k; Sfx.page(); this.preload(); } return; }
        }
        return;
      }
      const n = clamp(Math.round(this.pos), 0, EXHIBITS.length - 1); if (n !== this.sel) { this.sel = n; Sfx.page(); this.preload(); Save.data.hubSel = n; }
    }
  },
  draw(g) {
    this.ui = []; const t = this.t;
    // gallery wall: deep oxblood, a warm pool of light on the centre
    const bg = g.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, '#2a1012'); bg.addColorStop(0.7, '#170809'); bg.addColorStop(1, '#0c0506'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    const sp = g.createRadialGradient(480, 200, 30, 480, 230, 420); sp.addColorStop(0, 'rgba(255,214,150,.20)'); sp.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = sp; g.fillRect(0, 0, VW, VH);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 392, VW, VH - 392);
    g.fillStyle = brassGrad(g, 0, 0, VW, 0); g.fillRect(0, 390, VW, 2);
    text(g, 'The Pollack Collection', 480, 34, 30, '#f3e2b8', 'center', 700, 'serif');
    const n = Collection.count();
    text(g, `${n} of ${EXHIBITS.length} Barangers collected`, 480, 62, 14, '#d9c39a', 'center', 700);
    // cards, far ones first
    const lo = Math.max(0, Math.floor(this.pos) - 3), hi = Math.min(EXHIBITS.length - 1, Math.ceil(this.pos) + 3);
    const order = []; for (let k = lo; k <= hi; k++) order.push(k); order.sort((a, b) => Math.abs(b - this.pos) - Math.abs(a - this.pos));
    for (const k of order) this.drawCard(g, k);
    // the selected piece's label
    const ex = this.ex(), have = Collection.has(ex), fade = clamp(1 - Math.abs(this.pos - this.sel) * 2, 0, 1);
    g.globalAlpha = fade;
    if (have) {
      text(g, ex.b.t, 480, 416, 26, '#fbefd3', 'center', 700, 'serif');
      text(g, `${THEMES[ex.b.th]}  ·  Baranger Studios ${ex.b.m}, ${ex.b.y}`, 480, 442, 14, '#d9c39a', 'center', 600);
    } else {
      text(g, 'Not collected yet', 480, 416, 24, 'rgba(240,220,180,.75)', 'center', 700, 'serif');
      text(g, `Win level ${levelOf(ex) + 1} to collect it`, 480, 442, 14, '#d9c39a', 'center', 600);
    }
    g.globalAlpha = 1;
    // arrows
    const arrow = (x, d) => {
      const ok = d < 0 ? this.sel > 0 : this.sel < EXHIBITS.length - 1;
      g.fillStyle = ok ? 'rgba(244,236,218,.92)' : 'rgba(244,236,218,.25)'; g.beginPath(); g.arc(x, 222, 26, 0, TAU); g.fill();
      g.strokeStyle = '#2a1a0c'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + d * -5, 210); g.lineTo(x + d * 6, 222); g.lineTo(x + d * -5, 234); g.stroke();
      this.ui.push({ x: x - 34, y: 188, w: 68, h: 68, fn: () => this.go(d) });
    };
    arrow(36, -1); arrow(VW - 36, 1);
    // buttons
    const k = 0.5 + 0.5 * Math.sin(t * 3), done = Collection.allDone();
    Show.button.call(this, g, have ? 600 : 480, 496, done ? 'Play a round' : `Play level ${Collection.nextLevel() + 1}`, () => Game.playNext(), true, k, 230);
    if (have) Show.button.call(this, g, 350, 496, 'Take a closer look', () => Game.openShow(ex, 'hub'), false, 0, 230);
    if (this.msgT > 0) { const a = clamp(this.msgT, 0, 1); g.globalAlpha = a; g.fillStyle = 'rgba(20,10,4,.9)'; roundRect(g, 280, 336, 400, 38, 19); g.fill(); text(g, this.msg, 480, 355, 16, '#fbefd3', 'center', 700); g.globalAlpha = 1; }
    // progress strip: one tick per piece, gold when collected
    const sx = 120, sw = 720, y = 528;
    for (let i = 0; i < EXHIBITS.length; i++) { const x = sx + (i + 0.5) * sw / EXHIBITS.length; g.fillStyle = Collection.has(EXHIBITS[i]) ? '#e3b65c' : 'rgba(255,255,255,.14)'; g.fillRect(x - 1.2, y - 5, 2.4, 10); }
    const mx = sx + (this.pos + 0.5) * sw / EXHIBITS.length; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(mx, y - 8); g.lineTo(mx - 5, y - 15); g.lineTo(mx + 5, y - 15); g.fill();
  },
  drawCard(g, k) {
    const ex = EXHIBITS[k], c = this.card(k), have = Collection.has(ex), isSel = k === this.sel;
    if (c.ad > 3.2) return;
    const sh = isSel ? Math.sin(this.t * 40) * this.shake * 6 : 0;
    const x = c.x - c.w / 2 + sh, y = c.y - c.h / 2, dim = clamp(c.ad * 0.35, 0, 0.7);
    g.fillStyle = 'rgba(0,0,0,.45)'; roundRect(g, x + 5, y + 8, c.w, c.h, 12); g.fill();
    // frame: lacquered wood with a gold fillet; the inside is velvet (collected) or dark (not yet)
    g.fillStyle = '#2b1810'; roundRect(g, x, y, c.w, c.h, 12); g.fill();
    const inner = g.createLinearGradient(0, y, 0, y + c.h);
    if (have) { inner.addColorStop(0, '#6b2430'); inner.addColorStop(1, '#2a0b10'); } else { inner.addColorStop(0, '#6a5646'); inner.addColorStop(1, '#3a2c22'); }
    g.fillStyle = inner; roundRect(g, x + 7, y + 7, c.w - 14, c.h - 14, 7); g.fill();
    g.strokeStyle = have ? '#d9b25a' : 'rgba(217,178,90,.35)'; g.lineWidth = isSel ? 2.5 : 1.5; roundRect(g, x + 7, y + 7, c.w - 14, c.h - 14, 7); g.stroke();
    if (have) { const gl = g.createRadialGradient(c.x, y + c.h * 0.35, 5, c.x, y + c.h * 0.4, c.w * 0.6); gl.addColorStop(0, 'rgba(255,220,160,.28)'); gl.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = gl; g.fillRect(x, y, c.w, c.h); }
    g.save(); roundRect(g, x + 8, y + 8, c.w - 16, c.h - 16, 7); g.clip();
    drawPiece(g, ex, c.x + sh, y + c.h - 16, c.w - 40, c.h - 34, !have);
    if (!have) {
      text(g, '?', c.x + sh, c.y - 6, c.h * 0.3, 'rgba(230,200,140,.30)', 'center', 700, 'serif');
    }
    g.restore();
    if (have && isSel && Math.abs(this.pos - this.sel) < 0.05) { const s = (this.t * 0.6) % 1; glint(g, x + 14 + s * (c.w - 28), y + 14, 4, Math.sin(s * Math.PI)); }
    if (dim > 0) { g.fillStyle = `rgba(12,5,6,${dim})`; roundRect(g, x, y, c.w, c.h, 12); g.fill(); }
  },
};
