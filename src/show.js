// Opening Rounds — the close-up: one Baranger on a velvet stage. Switch it on and it lights up, sparkles and plays its own tune.
'use strict';
const BLURBS = [
  'A little love story in motion, built to bring sweethearts to the jeweler\'s window.',
  'Tiny craftsmen hard at work on the jewelry trade, made to shine beside the real thing.',
  'A storybook scene come to life, made to stop shoppers on the sidewalk.',
  'Music and merriment in miniature, made to draw a crowd to the window.',
  'Wheels turning and travelers waving, built to catch the eye of everyone passing by.',
  'A slice of old-time life in motion, made for a jeweler\'s window.',
];
const Show = {
  i: 0, on: false, lit: 0.15, t: 0, sparks: [], pts: {}, nextNote: 0, step: 0, ui: [], burst: 0,
  enter(i) { this.i = i; this.reset(); },
  reset() { this.on = false; this.lit = 0.15; this.t = 0; this.sparks = []; this.step = 0; this.burst = 0; Sfx.motorOff(); this.preload(); },
  ex() { return EXHIBITS[this.i]; },
  preload() { for (const d of [0, 1, -1, 2]) { const e = EXHIBITS[(this.i + d + EXHIBITS.length) % EXHIBITS.length]; Assets.img('assets/b/' + e.b.id + '.webp'); } },
  leave() { Sfx.motorOff(); },
  go(d) {   // step to the next piece you've collected
    for (let k = 1; k <= EXHIBITS.length; k++) { const j = (this.i + d * k + EXHIBITS.length * k) % EXHIBITS.length; if (Collection.has(EXHIBITS[j])) { if (j !== this.i) { this.i = j; Sfx.page(); this.reset(); } return; } }
  },
  switchOn() {
    if (this.on) { this.burst = 1; Sfx.bell(0, 0.6); return; }
    this.on = true; this.burst = 1; Sfx.lightSwitch(); Sfx.motorOn(0.025);
    this.nextNote = Sfx.now() + 0.35;
  },
  // bright, opaque points on the piece where glints can appear
  glintPoints(im) {
    const key = im.src; if (this.pts[key]) return this.pts[key];
    let pts = [];
    try {
      const c = document.createElement('canvas'), w = 80, h = Math.round(80 * im.height / im.width); c.width = w; c.height = h;
      const cg = c.getContext('2d'); cg.drawImage(im, 0, 0, w, h); const d = cg.getImageData(0, 0, w, h).data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; if (d[k + 3] > 220 && d[k] + d[k + 1] + d[k + 2] > 470) pts.push([x / w, y / h]); }
      if (pts.length < 12) for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const k = (y * w + x) * 4; if (d[k + 3] > 220) pts.push([x / w, y / h]); }
    } catch (e) { pts = []; }
    if (!pts.length) for (let k = 0; k < 60; k++) pts.push([0.15 + Math.random() * 0.7, 0.2 + Math.random() * 0.7]);
    return (this.pts[key] = pts);
  },
  update(dt) {
    this.t += dt;
    this.lit = lerp(this.lit, this.on ? 1 : 0.15, 1 - Math.exp(-dt * (this.on ? 3.2 : 6)));
    this.burst = Math.max(0, this.burst - dt * 0.8);
    for (const s of this.sparks) s.life -= dt;
    this.sparks = this.sparks.filter(s => s.life > 0);
    if (this.on && Math.random() < dt * (5 + this.burst * 40)) this.sparks.push({ u: Math.random(), life: 0.9 + Math.random() * 0.6, max: 1.4, r: 3 + Math.random() * 5 });
    if (this.on && Sfx.ctx) {   // each piece has its own little music-box tune, seeded by its catalogue number
      const R = rng(this.ex().b.id * 7 + 3), scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5], tune = [];
      let n = 3; for (let k = 0; k < 16; k++) { n = clamp(n + Math.round((R() - 0.5) * 4), 0, scale.length - 1); tune.push(R() < 0.18 ? 0 : scale[n]); }
      while (this.nextNote < Sfx.now() + 0.12) { const f = tune[this.step % 16]; if (f) Sfx.musicBox(this.nextNote, f, this.step % 4 === 0); this.nextNote += this.step % 8 === 7 ? 0.5 : 0.25; this.step++; }
    }
    if (Input.hit('left')) this.go(-1);
    if (Input.hit('right')) this.go(1);
    if (Input.hit('a')) this.switchOn();
  },
  layout() {
    const ex = this.ex(), b = ex.b, asp = b.w / b.h;
    let w = 540, h = w / asp; if (h > 330) { h = 330; w = h * asp; }
    return { cx: 350, base: 420, w, h };
  },
  draw(g) {
    const ex = this.ex(), b = ex.b, L = this.layout(), t = this.t, lit = this.lit;
    // the room: velvet drapes, warm dark
    const bg = g.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, '#1d0a0c'); bg.addColorStop(1, '#0b0504'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    for (let x = 0; x < VW; x += 34) { const fg = g.createLinearGradient(x, 0, x + 34, 0); fg.addColorStop(0, 'rgba(120,20,30,.0)'); fg.addColorStop(0.5, 'rgba(140,28,38,.35)'); fg.addColorStop(1, 'rgba(120,20,30,0)'); g.fillStyle = fg; g.fillRect(x, 0, 34, VH * 0.82); }
    // pedestal: black lacquer with a brass lip, ivory satin top
    g.fillStyle = '#e9dcc0'; g.beginPath(); g.moveTo(L.cx - 300, L.base + 2); g.lineTo(L.cx + 300, L.base + 2); g.lineTo(L.cx + 286, L.base - 18); g.lineTo(L.cx - 286, L.base - 18); g.closePath(); g.fill();
    const pg = g.createLinearGradient(0, L.base, 0, VH); pg.addColorStop(0, '#2b2522'); pg.addColorStop(0.1, '#151110'); pg.addColorStop(1, '#070505');
    g.fillStyle = pg; g.fillRect(L.cx - 300, L.base + 2, 600, VH - L.base);
    g.fillStyle = brassGrad(g, L.cx - 300, 0, L.cx + 300, 0); g.fillRect(L.cx - 302, L.base, 604, 4);
    // contact shadow, then the piece itself (a real photograph, cut out)
    g.fillStyle = 'rgba(30,15,8,.5)'; g.beginPath(); g.ellipse(L.cx, L.base - 6, L.w * 0.52, 10, 0, 0, TAU); g.fill();
    const im = Assets.img('assets/b/' + b.id + '.webp');
    const breathe = this.on ? 1 + Math.sin(t * 1.6) * 0.004 : 1;
    const dw = L.w * breathe, dh = L.h * breathe, x0 = L.cx - dw / 2, y0 = L.base - 6 - dh;
    if (im) g.drawImage(im, x0, y0, dw, dh);
    else { const atlas = Assets.img('assets/atlas.webp'); if (atlas) { const r = atlasRect(b); g.drawImage(atlas, r[0], r[1], r[2], r[3], x0, y0, dw, dh); } text(g, 'Loading photo…', L.cx, L.base + 40, 14, '#d9c9a8', 'center', 600); }
    // lighting: the room dims everything; the spotlight brings the piece up
    g.fillStyle = `rgba(6,3,2,${0.72 * (1 - lit)})`; g.fillRect(0, 0, VW, VH);
    g.save(); g.globalCompositeOperation = 'lighter';
    const sg = g.createRadialGradient(L.cx, y0 + dh * 0.35, 10, L.cx, y0 + dh * 0.5, Math.max(dw, dh) * 0.75);
    sg.addColorStop(0, `rgba(255,220,160,${0.16 * lit + this.burst * 0.1})`); sg.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = sg; g.fillRect(0, 0, VW, VH);
    // cone from above
    g.fillStyle = `rgba(255,230,180,${0.05 * lit})`; g.beginPath(); g.moveTo(L.cx - 30, 0); g.lineTo(L.cx + 30, 0); g.lineTo(L.cx + dw * 0.6, L.base); g.lineTo(L.cx - dw * 0.6, L.base); g.closePath(); g.fill();
    // glints across the brass and glitter
    if (im && this.on) {
      const pts = this.glintPoints(im);
      for (const s of this.sparks) {
        const p = pts[Math.floor(s.u * pts.length)] || pts[0], a = Math.sin(Math.PI * clamp(s.life / s.max, 0, 1));
        glint(g, x0 + p[0] * dw, y0 + p[1] * dh, s.r * (0.6 + a * 0.6), a);
      }
    }
    g.restore();
    // switch button
    this.ui = [];
    if (!this.on) {
      const k = 0.5 + 0.5 * Math.sin(t * 3);
      this.button(g, L.cx, L.base + 62, 'Switch it on', () => this.switchOn(), true, k);
      this.ui.push({ x: x0, y: y0, w: dw, h: dh, fn: () => this.switchOn() });
    } else {
      this.ui.push({ x: x0, y: y0, w: dw, h: dh, fn: () => this.switchOn() });
      text(g, '♪  playing its tune', L.cx, L.base + 62, 17, `rgba(240,220,180,${0.6 + 0.3 * Math.sin(t * 2)})`, 'center', 600, 'serif');
    }
    this.drawCard(g, ex);
  },
  button(g, x, y, label, fn, glow, k = 0, w0) {
    g.font = '700 20px "Atkinson Hyperlegible", system-ui, sans-serif'; const w = w0 || g.measureText(label).width + 52, h = 48;
    if (glow) { const gg = g.createRadialGradient(x, y, 10, x, y, w * 0.7); gg.addColorStop(0, `rgba(255,210,120,${0.25 + k * 0.2})`); gg.addColorStop(1, 'rgba(255,210,120,0)'); g.fillStyle = gg; g.fillRect(x - w, y - w * 0.5, w * 2, w); }
    g.fillStyle = glow ? '#e3b65c' : 'rgba(244,236,218,.95)'; roundRect(g, x - w / 2, y - h / 2, w, h, h / 2); g.fill();
    g.strokeStyle = 'rgba(80,50,20,.5)'; g.lineWidth = 1.5; roundRect(g, x - w / 2, y - h / 2, w, h, h / 2); g.stroke();
    text(g, label, x, y + 1, 20, '#2a1a0c', 'center', 700);
    this.ui.push({ x: x - w / 2 - 6, y: y - h / 2 - 6, w: w + 12, h: h + 12, fn });
  },
  drawCard(g, ex) {
    const b = ex.b, x = 676, y = 56, w = 262, h = 418;
    g.fillStyle = 'rgba(0,0,0,.35)'; roundRect(g, x + 4, y + 6, w, h, 10); g.fill();
    g.fillStyle = '#f4ecd9'; roundRect(g, x, y, w, h, 10); g.fill();
    g.strokeStyle = '#b8924a'; g.lineWidth = 2; roundRect(g, x + 7, y + 7, w - 14, h - 14, 6); g.stroke();
    text(g, THEMES[b.th].toUpperCase(), x + w / 2, y + 30, 11, '#8a6a3a', 'center', 700);
    // title, wrapped
    const lines = wrap(g, b.t, w - 40, '700 27px "Cormorant Garamond", Georgia, serif');
    lines.forEach((ln, k) => text(g, ln, x + w / 2, y + 66 + k * 30, 27, '#2a1e12', 'center', 700, 'serif'));
    let yy = y + 66 + lines.length * 30;
    text(g, `Baranger Studios · ${b.m} · ${b.y}`, x + w / 2, yy + 4, 14, '#5d4a30', 'center', 600);
    g.fillStyle = '#c9a45c'; g.fillRect(x + w / 2 - 30, yy + 22, 60, 1.5);
    const bl = wrap(g, BLURBS[b.th], w - 44, 'italic 500 17px "Cormorant Garamond", Georgia, serif');
    bl.forEach((ln, k) => { g.font = 'italic 500 17px "Cormorant Garamond", Georgia, serif'; g.fillStyle = '#4a3a26'; g.textAlign = 'center'; g.fillText(ln, x + w / 2, yy + 46 + k * 21); });
    yy += 46 + bl.length * 21;
    text(g, 'DID YOU KNOW?', x + w / 2, yy + 10, 11, '#8a6a3a', 'center', 700);
    const fl = wrap(g, factFor(b), w - 40, '600 13px "Atkinson Hyperlegible", system-ui, sans-serif');
    fl.slice(0, 4).forEach((ln, k) => text(g, ln, x + w / 2, yy + 29 + k * 17, 13, '#3a2a18', 'center', 600));
    const seen = Collection.count();
    g.fillStyle = '#c9963a'; star(g, x + 40, y + h - 88, 7);
    text(g, `${seen} of ${EXHIBITS.length} collected`, x + 54, y + h - 87, 15, '#3a2a18', 'left', 700);
    // navigation
    this.button(g, x + 66, y + h - 44, '‹ Back', () => this.go(-1), false, 0, 104);
    this.button(g, x + w - 66, y + h - 44, 'Next ›', () => this.go(1), false, 0, 104);
    if (ex.playable) this.button(g, L_CASEY_X, 506, 'Open the case and fix it', () => Game.openCasey(), false, 0);
  },
  pointer(x, y) { for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return true; } } return false; },
};
const L_CASEY_X = 807;
function wrap(g, s, maxW, font) {
  g.font = font; const words = s.split(' '), out = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur); return out;
}
function glint(g, x, y, r, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.2); gr.addColorStop(0, `rgba(255,250,230,${0.8 * a})`); gr.addColorStop(1, 'rgba(255,250,230,0)');
  g.fillStyle = gr; g.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
  g.strokeStyle = `rgba(255,252,240,${0.9 * a})`; g.lineWidth = 1.1;
  g.beginPath(); g.moveTo(x - r * 2, y); g.lineTo(x + r * 2, y); g.moveTo(x, y - r * 2); g.lineTo(x, y + r * 2); g.stroke();
}
