// Pollack’s Treasure Hunt — the close-up: one Baranger on a velvet stage. Switch it on and it lights up, sparkles and plays its own tune.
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
  reset() { this.on = true; this.lit = 0.2; this.t = 0; this.sparks = []; this.step = 0; this.burst = 0.6; Sfx.motorOff(); this.nextNote = Sfx.now() + 0.7; this.preload(); },
  ex() { return Hub.list[this.i]; },
  preload() { for (const d of [0, 1, -1, 2]) { const e = Hub.list[(this.i + d + Hub.list.length) % Hub.list.length]; Assets.img('assets/b/' + e.b.id + '.webp'); } const b = this.ex().b; if (Anim.has(b)) Anim.preload(b); },
  leave() { Sfx.motorOff(); },
  go(d) {   // step to the next piece you've collected
    for (let k = 1; k <= Hub.list.length; k++) { const j = (this.i + d * k + Hub.list.length * k) % Hub.list.length; if (Collection.has(Hub.list[j])) { if (j !== this.i) { this.i = j; Sfx.page(); this.reset(); } return; } }
  },
  switchOn() { this.burst = 1; Sfx.bell(0, 0.6); },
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
    if (this.on && Math.random() < dt * (5 + this.burst * 40)) this.sparks.push({ u: Math.random(), life: 0.9 + Math.random() * 0.6, max: 1.4, r: 2 + Math.random() * 3 });
    if (this.on && Sfx.ctx) {   // each piece has its own little music-box tune, seeded by its catalogue number
      const R = rng(this.ex().b.id * 7 + 3), scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5], tune = [];
      let n = 3; for (let k = 0; k < 16; k++) { n = clamp(n + Math.round((R() - 0.5) * 4), 0, scale.length - 1); tune.push(R() < 0.18 ? 0 : scale[n]); }
      while (this.nextNote < Sfx.now() + 0.12) { const f = tune[this.step % 16]; if (f) Sfx.musicBox(this.nextNote, f, this.step % 4 === 0); this.nextNote += this.step % 8 === 7 ? 0.5 : 0.25; this.step++; }
    }
    if (Anim.has(this.ex().b)) Anim.sound(this.ex().b, this.t, this.t - dt);
    if (Input.hit('left')) this.go(-1);
    if (Input.hit('right')) this.go(1);
    if (Input.hit('a')) Game.openInspect(this.ex());
  },
  layout() {
    const ex = this.ex(), b = ex.b, asp = b.w / b.h;
    let w = 520, h = w / asp; if (h > 300) { h = 300; w = h * asp; }
    return { cx: 340, base: 392, w, h };
  },
  draw(g) {
    const ex = this.ex(), b = ex.b, L = this.layout(), t = this.t, lit = this.lit;
    this.ui = [];
    // the grand hall, lights down, one spotlight
    g.drawImage(Photo.backdrop(b.id % 6, 0.45, 0.8), 0, 0, VW, VH);
    Decor.spot(g, L.cx, L.base, Math.max(L.w, 300) + 40, 0.6 + 0.4 * lit);
    // plinth and its reflection in the floor
    // a polished black floor for it to stand on
    { const fl = g.createLinearGradient(0, L.base - 6, 0, VH); fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(0.08, 'rgba(6,5,4,.55)'); fl.addColorStop(1, 'rgba(2,2,2,.85)'); g.fillStyle = fl; g.fillRect(0, L.base - 6, 640, VH - L.base + 6);
      const ln = g.createLinearGradient(L.cx - 300, 0, L.cx + 300, 0); ln.addColorStop(0, 'rgba(255,210,130,0)'); ln.addColorStop(0.5, 'rgba(255,210,130,.45)'); ln.addColorStop(1, 'rgba(255,210,130,0)'); g.fillStyle = ln; g.fillRect(L.cx - 300, L.base + 2, 600, 1); }
    // the piece itself (a real photograph, cut out), breathing gently in the light
    const im = Assets.img('assets/b/' + b.id + '.webp');
    const breathe = 1 + Math.sin(t * 1.6) * 0.004;
    const dw = L.w * breathe, dh = L.h * breathe, x0 = L.cx - dw / 2, y0 = L.base + 2 - dh;
    g.fillStyle = 'rgba(20,8,4,.5)'; g.beginPath(); g.ellipse(L.cx, L.base + 3, dw * 0.5, 7, 0, 0, TAU); g.fill();
    if (im) {   // its reflection in the polish, fading away
      for (let k = 0; k < 8; k++) { const y1 = L.base + 3 + k * 9; g.save(); g.beginPath(); g.rect(0, y1, VW, 9); g.clip(); g.globalAlpha = 0.16 * (1 - k / 8); g.translate(0, (L.base + 3) * 2); g.scale(1, -1); g.drawImage(im, x0, y0, dw, dh); g.restore(); }
    }
    if (Anim.has(b) && Anim.draw(g, b, x0, y0, dw, dh, t)) { /* it moves */ }
    else if (im) g.drawImage(im, x0, y0, dw, dh);
    else { const atlas = Assets.img('assets/atlas.webp'); if (atlas) { const r = atlasRect(b); g.drawImage(atlas, r[0], r[1], r[2], r[3], x0, y0, dw, dh); } }
    g.save(); g.globalCompositeOperation = 'lighter';
    const sg = g.createRadialGradient(L.cx, y0 + dh * 0.35, 10, L.cx, y0 + dh * 0.5, Math.max(dw, dh) * 0.75);
    sg.addColorStop(0, `rgba(255,220,160,${0.10 * lit + this.burst * 0.12})`); sg.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = sg; g.fillRect(0, 0, VW, VH);
    if (im) {
      const pts = this.glintPoints(im);
      for (const s of this.sparks) {
        const p = pts[Math.floor(s.u * pts.length)] || pts[0], a = Math.sin(Math.PI * clamp(s.life / s.max, 0, 1));
        glint(g, x0 + p[0] * dw, y0 + p[1] * dh, s.r * (0.5 + a * 0.5), a * 0.8);
      }
    }
    g.restore();
    Decor.dust(g, L.cx, 0, L.base, Math.max(L.w, 300) + 40, t);
    this.ui.push({ x: x0, y: y0, w: dw, h: dh, fn: () => Game.openInspect(ex) });
    this.drawCard(g, ex);
  },
  button(g, x, y, label, fn, glow, k = 0, w0) { grandButton(this.ui, g, x, y, label, fn, glow, k, w0); },
  // the museum label: a glass card with the name, date, and Michael's own words
  drawCard(g, ex) {
    const b = ex.b, x = 650, y = 72, w = 288, h = 404, cx = x + w / 2, a = Theme.ease.out(this.t / 0.45);
    g.save(); g.globalAlpha = a; g.translate((1 - a) * 24, 0);
    Theme.panel(g, x, y, w, h, { r: 20 });
    Theme.pill(g, cx, y + 30, THEMES[b.th].toUpperCase(), { size: 9.5, track: 2 });
    const lines = wrap(g, b.t, w - 44, `700 25px ${FONT.display}`).slice(0, 3);
    lines.forEach((ln, k) => text(g, ln, cx, y + 70 + k * 29, 25, UI.text, 'center', 700, 'display'));
    let yy = y + 70 + lines.length * 29;
    text(g, `${b.m}  ·  ${b.y}  ·  Baranger Studios`, cx, yy, 14, UI.goldHi, 'center', 600);
    yy += 20; g.fillStyle = UI.line; g.fillRect(x + 22, yy, w - 44, 1); yy += 14;
    // the curator's note: Michael's own words, with his face
    Michael.bust(g, x + 42, yy + 26, 17, 21);
    Theme.kicker(g, 'CURATOR\u2019S NOTE', x + 68, yy + 12, 9.5, UI.gold, 'left', 2);
    const q = '\u201c' + Michael.quote(b.id) + '\u201d', qf = 'italic 600 15.5px "Cormorant Garamond", Georgia, serif', fl = wrap(g, q, w - 90, qf);
    fl.slice(0, 4).forEach((ln, k) => { g.font = qf; g.fillStyle = 'rgba(245,241,234,.94)'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(ln, x + 68, yy + 31 + k * 18); });
    text(g, '\u2014 Michael Pollack', x + 68, yy + 35 + Math.min(4, fl.length) * 18, 13, UI.dim, 'left', 600);
    { const py0 = y + h - 108; let by = yy + 66 + Math.min(4, fl.length) * 18;
      g.fillStyle = UI.line; g.fillRect(x + 22, by - 16, w - 44, 1);
      for (const ln of wrap(g, BLURBS[b.th] || '', w - 44, `500 14px ${FONT.ui}`)) { if (by > py0) break; text(g, ln, x + 22, by, 14, 'rgba(245,241,234,.82)', 'left', 500); by += 19; } }
    // collection progress
    const py = y + h - 92, n = Collection.count(), N = Hub.list.length;
    text(g, 'Collection', x + 22, py, 14, UI.dim, 'left', 600); text(g, `${n} / ${N}`, x + w - 22, py, 14, UI.text, 'right', 700);
    g.fillStyle = 'rgba(255,255,255,.1)'; Theme.rr(g, x + 22, py + 11, w - 44, 4, 2); g.fill(); g.fillStyle = UI.gold; Theme.rr(g, x + 22, py + 11, Math.max(4, (w - 44) * n / N), 4, 2); g.fill();
    g.restore();
    Theme.button(this.ui, g, x + 76, y + h - 40, 120, 44, 'Prev', () => this.go(-1), { icon: 'left', size: 15 });
    Theme.button(this.ui, g, x + w - 76, y + h - 40, 120, 44, 'Next', () => this.go(1), { icon: 'right', iconAfter: true, size: 15 });
    if (ex.playable) { Theme.button(this.ui, g, 214, 500, 200, 50, 'Look closer', () => Game.openInspect(ex), { icon: 'search', size: 16 }); Theme.button(this.ui, g, 462, 500, 270, 50, 'Open the case and fix it', () => Game.openCasey(), { icon: 'wrench', size: 16, main: true, t: this.t }); }
    else Theme.button(this.ui, g, 340, 500, 220, 50, 'Look closer', () => Game.openInspect(ex), { icon: 'search', size: 16 });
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
