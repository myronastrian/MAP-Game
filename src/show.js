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
  reset() { this.on = true; this.lit = 0.2; this.t = 0; this.sparks = []; this.step = 0; this.burst = 0.6; Sfx.motorOff(); this.nextNote = Sfx.now() + 0.7; this.preload(); },
  ex() { return EXHIBITS[this.i]; },
  preload() { for (const d of [0, 1, -1, 2]) { const e = EXHIBITS[(this.i + d + EXHIBITS.length) % EXHIBITS.length]; Assets.img('assets/b/' + e.b.id + '.webp'); } const b = this.ex().b; if (Anim.has(b)) Anim.preload(b); },
  leave() { Sfx.motorOff(); },
  go(d) {   // step to the next piece you've collected
    for (let k = 1; k <= EXHIBITS.length; k++) { const j = (this.i + d * k + EXHIBITS.length * k) % EXHIBITS.length; if (Collection.has(EXHIBITS[j])) { if (j !== this.i) { this.i = j; Sfx.page(); this.reset(); } return; } }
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
    g.drawImage(Decor.hall(), 0, 0, VW, VH);
    g.fillStyle = `rgba(8,2,3,${0.62 - 0.12 * lit})`; g.fillRect(0, 0, VW, VH);
    Decor.spot(g, L.cx, L.base, Math.max(L.w, 300) + 40, 0.6 + 0.4 * lit);
    // plinth and its reflection in the floor
    const pw = Math.max(380, L.w * 0.9), ph = 150;
    g.save(); g.globalAlpha = 0.14; g.translate(0, (L.base + ph) * 2); g.scale(1, -1); Decor.plinth(g, L.cx, L.base, pw, ph); g.restore();
    Decor.plinth(g, L.cx, L.base, pw, ph);
    // the piece itself (a real photograph, cut out), breathing gently in the light
    const im = Assets.img('assets/b/' + b.id + '.webp');
    const breathe = 1 + Math.sin(t * 1.6) * 0.004;
    const dw = L.w * breathe, dh = L.h * breathe, x0 = L.cx - dw / 2, y0 = L.base + 2 - dh;
    g.fillStyle = 'rgba(20,8,4,.5)'; g.beginPath(); g.ellipse(L.cx, L.base + 3, dw * 0.5, 7, 0, 0, TAU); g.fill();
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
    Decor.plaque(g, L.cx, L.base + 58, Math.min(pw * 0.7, 300), 46, `Baranger Studios · ${b.m}`, `${b.y}  ·  Pasadena, California`, 0.9);
    this.drawCard(g, ex);
  },
  button(g, x, y, label, fn, glow, k = 0, w0) { grandButton(this.ui, g, x, y, label, fn, glow, k, w0); },
  // the museum label: black marble in a gilt frame
  drawCard(g, ex) {
    const b = ex.b, x = 662, y = 62, w = 280, h = 412, cx = x + w / 2;
    g.fillStyle = 'rgba(0,0,0,.5)'; roundRect(g, x + 4, y + 8, w, h, 8); g.fill();
    g.fillStyle = goldFill(g, y, y + h); roundRect(g, x, y, w, h, 8); g.fill();
    g.fillStyle = Decor.pat(g, 'black'); roundRect(g, x + 5, y + 5, w - 10, h - 10, 5); g.fill();
    const sh = g.createLinearGradient(0, y, 0, y + h); sh.addColorStop(0, 'rgba(255,240,210,.07)'); sh.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = sh; roundRect(g, x + 5, y + 5, w - 10, h - 10, 5); g.fill();
    g.strokeStyle = 'rgba(240,200,110,.5)'; g.lineWidth = 1; roundRect(g, x + 11, y + 11, w - 22, h - 22, 3); g.stroke();
    text(g, THEMES[b.th].toUpperCase(), cx, y + 32, 11, 'rgba(240,207,115,.85)', 'center', 700);
    const lines = wrap(g, b.t, w - 44, '700 28px "Cormorant Garamond", Georgia, serif');
    lines.forEach((ln, k) => goldText(g, ln, cx, y + 66 + k * 31, 28));
    let yy = y + 66 + lines.length * 31;
    text(g, `${b.m}  ·  ${b.y}`, cx, yy + 2, 14, 'rgba(240,226,196,.9)', 'center', 600);
    // ornament
    g.fillStyle = goldFill(g, yy + 16, yy + 26); g.fillRect(cx - 54, yy + 20, 40, 1.5); g.fillRect(cx + 14, yy + 20, 40, 1.5);
    g.beginPath(); g.moveTo(cx, yy + 15); g.lineTo(cx + 6, yy + 21); g.lineTo(cx, yy + 27); g.lineTo(cx - 6, yy + 21); g.closePath(); g.fill();
    const bl = wrap(g, BLURBS[b.th], w - 46, 'italic 500 17px "Cormorant Garamond", Georgia, serif');
    bl.forEach((ln, k) => { g.font = 'italic 500 17px "Cormorant Garamond", Georgia, serif'; g.fillStyle = 'rgba(244,234,214,.92)'; g.textAlign = 'center'; g.fillText(ln, cx, yy + 46 + k * 21); });
    yy += 46 + bl.length * 21;
    text(g, 'DID YOU KNOW?', cx, yy + 10, 11, 'rgba(240,207,115,.85)', 'center', 700);
    const fl = wrap(g, factFor(b), w - 44, '600 13px "Atkinson Hyperlegible", system-ui, sans-serif');
    fl.slice(0, 4).forEach((ln, k) => text(g, ln, cx, yy + 29 + k * 17, 13, 'rgba(236,226,206,.9)', 'center', 600));
    g.fillStyle = goldFill(g, y + h - 96, y + h - 80); star(g, x + 46, y + h - 86, 7);
    text(g, `${Collection.count()} of ${EXHIBITS.length} collected`, x + 60, y + h - 85, 14, 'rgba(244,234,214,.92)', 'left', 700);
    this.button(g, x + 70, y + h - 40, '‹ Back', () => this.go(-1), false, 0, 112);
    this.button(g, x + w - 70, y + h - 40, 'Next ›', () => this.go(1), false, 0, 112);
    if (ex.playable) { this.button(g, 200, 506, 'Look closer', () => Game.openInspect(ex), false, 0, 200); this.button(g, 452, 506, 'Open the case and fix it', () => Game.openCasey(), false, 0, 268); }
    else this.button(g, 340, 506, 'Look closer', () => Game.openInspect(ex), false, 0, 220);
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
