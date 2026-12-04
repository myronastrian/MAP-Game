// Pollack’s Treasure Hunt — the magnifying glass: one piece fills the screen, pinch / double-tap / scroll to zoom right in, drag to look around.
'use strict';
const Inspect = {
  ex: null, t: 0, z: 1, cx: 480, cy: 270, anim: null, ptrs: new Map(), pinch: null, lastTap: null, ui: [], hint: 4, downUi: null,
  enter(ex) {
    this.ex = ex; this.t = 0; this.z = 1; this.cx = 480; this.cy = 270; this.anim = null; this.ptrs.clear(); this.pinch = null; this.lastTap = null; this.hint = 4;
    Assets.img('assets/hd/' + ex.b.id + '.webp'); if (Anim.has(ex.b)) Anim.preload(ex.b);
  },
  img() { const b = this.ex.b; return Assets.img('assets/hd/' + b.id + '.webp') || Assets.img('assets/b/' + b.id + '.webp'); },
  fit() { const b = this.ex.b, asp = b.w / b.h; let w = 900, h = w / asp; if (h > 470) { h = 470; w = h * asp; } return { w, h }; },
  clampView() {
    const F = this.fit(), w = F.w * this.z, h = F.h * this.z;
    this.cx = w <= VW ? 480 : clamp(this.cx, VW - w / 2, w / 2);
    this.cy = h <= VH - 20 ? 272 : clamp(this.cy, VH - h / 2, h / 2);
  },
  zmax() { const im = this.img(); return im ? clamp(im.naturalWidth / this.fit().w * 2.2, 2.5, 6) : 3; },
  zoomAt(x, y, f) {
    this.anim = null;
    const nz = clamp(this.z * f, 1, this.zmax()), k = nz / this.z; if (k === 1) return;
    this.cx = x + (this.cx - x) * k; this.cy = y + (this.cy - y) * k; this.z = nz; this.clampView(); this.hint = Math.min(this.hint, 0.6);
  },
  // glide smoothly to a zoom level around a point (double-tap and the +/- buttons)
  glideTo(x, y, nz) {
    const z0 = this.z, cx0 = this.cx, cy0 = this.cy;
    const k = nz / z0; this.z = nz; this.cx = x + (cx0 - x) * k; this.cy = y + (cy0 - y) * k; this.clampView();
    this.anim = { z0, cx0, cy0, z1: this.z, cx1: this.cx, cy1: this.cy, u: 0 };
    this.z = z0; this.cx = cx0; this.cy = cy0; this.hint = Math.min(this.hint, 0.6);
  },
  update(dt) {
    this.t += dt; this.hint -= dt;
    if (this.anim) {
      const A = this.anim; A.u = Math.min(1, A.u + dt / 0.32); const e = 1 - Math.pow(1 - A.u, 3);
      this.z = lerp(A.z0, A.z1, e); this.cx = lerp(A.cx0, A.cx1, e); this.cy = lerp(A.cy0, A.cy1, e);
      if (A.u >= 1) this.anim = null;
    }
    if (Input.hit('b') || Input.hit('y')) Game.closeInspect();
    if (Input.hit('up') || Input.hit('a')) this.glideTo(480, 272, clamp(this.z * 1.6, 1, this.zmax()));
    if (Input.hit('down')) this.glideTo(480, 272, clamp(this.z / 1.6, 1, 6));
    const m = Input.move; if (Math.abs(m.x) > 0.2 || Math.abs(m.y) > 0.2) { this.cx -= m.x * dt * 500; this.cy -= m.y * dt * 500; this.clampView(); }
    if (Anim.has(this.ex.b)) Anim.sound(this.ex.b, this.t, this.t - dt);
  },
  pointer(type, x, y, id) {
    if (type === 'down') {
      for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } }
      this.anim = null; this.ptrs.set(id, { x, y, x0: x, y0: y });
      if (this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; this.lastTap = null; }
    } else if (type === 'move') {
      const p = this.ptrs.get(id); if (!p) return;
      const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y;
      if (this.ptrs.size >= 2 && this.pinch) {
        const [a, b] = [...this.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        this.cx += mx - this.pinch.mx; this.cy += my - this.pinch.my;
        this.zoomAt(mx, my, d / this.pinch.d); this.pinch = { d, mx, my };
      } else if (this.ptrs.size === 1) { this.cx += dx; this.cy += dy; this.clampView(); }
    } else if (type === 'up') {
      const p = this.ptrs.get(id); this.ptrs.delete(id);
      if (this.ptrs.size < 2) this.pinch = null;
      if (!p || this.ptrs.size) return;
      if (Math.hypot(p.x - p.x0, p.y - p.y0) < 12) {   // a tap: two quick taps zoom in (or back out)
        const now = this.t, L = this.lastTap;
        if (L && now - L.t < 0.38 && Math.hypot(x - L.x, y - L.y) < 40) { this.glideTo(x, y, this.z > 1.6 ? 1 : Math.min(3, this.zmax())); this.lastTap = null; }
        else this.lastTap = { t: now, x, y };
      } else this.lastTap = null;
    }
  },
  draw(g) {
    this.ui = []; const b = this.ex.b, F = this.fit(), w = F.w * this.z, h = F.h * this.z, x0 = this.cx - w / 2, y0 = this.cy - h / 2;
    // deep velvet behind, a soft pool of light
    g.fillStyle = '#060914'; g.fillRect(-400, -400, VW + 800, VH + 800);
    const bg = g.createRadialGradient(480, 290, 40, 480, 290, 620); bg.addColorStop(0, '#1c2a55'); bg.addColorStop(0.6, '#0e1530'); bg.addColorStop(1, '#05070f'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    if (!(Anim.has(b) && Anim.draw(g, b, x0, y0, w, h, this.t))) {
      const im = this.img();
      if (im) g.drawImage(im, x0, y0, w, h);
      else { const atlas = Assets.img('assets/atlas.webp'); if (atlas) { const r = atlasRect(b); g.drawImage(atlas, r[0], r[1], r[2], r[3], x0, y0, w, h); } }
    }
    // top bar: name and Close
    const top = g.createLinearGradient(0, 0, 0, 70); top.addColorStop(0, 'rgba(4,6,14,.78)'); top.addColorStop(1, 'rgba(4,6,14,0)'); g.fillStyle = top; g.fillRect(0, 0, VW, 70);
    text(g, b.t, 480, 36, 22, UI.text, 'center', 700, 'display');
    Theme.button(this.ui, g, VW - 76, 36, 112, 40, 'Close', () => Game.closeInspect(), { icon: 'close', size: 15, r: 20 });
    // zoom buttons
    const zb = (x, label, fn, ok) => {
      Theme.roundButton(null, g, x, 496, 24, 'close', fn, { alpha: ok ? 1 : 0.35, color: 'rgba(0,0,0,0)' });
      g.globalAlpha = ok ? 1 : 0.35; g.strokeStyle = UI.text; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 8, 496); g.lineTo(x + 8, 496); if (label === '+') { g.moveTo(x, 488); g.lineTo(x, 504); } g.stroke(); g.globalAlpha = 1;
      this.ui.push({ x: x - 34, y: 462, w: 68, h: 68, fn });
    };
    zb(VW - 108, '−', () => this.glideTo(480, 272, clamp(this.z / 1.8, 1, 6)), this.z > 1.01);
    zb(VW - 44, '+', () => this.glideTo(480, 272, clamp(this.z * 1.8, 1, this.zmax())), this.z < this.zmax() - 0.01);
    if (this.hint > 0) {
      const a = clamp(this.hint, 0, 1); g.globalAlpha = a;
      Decor.plaque(g, 480, 506, 430, 40, IS_TOUCH ? 'Pinch or double-tap to zoom in · drag to look around' : 'Scroll or double-click to zoom in · drag to look around', null, 0.8);
      g.globalAlpha = 1;
    }
  },
};
