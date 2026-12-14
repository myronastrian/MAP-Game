// Pollack’s Treasure Hunt — the grand hall: marble, gilt, damask and spotlights, shared by the collection screens.
'use strict';
const GOLD = ['#fff1c6', '#ffd56e', '#f0b443', '#c98522'];
function goldFill(g, y0, y1) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, GOLD[0]); gr.addColorStop(0.35, GOLD[1]); gr.addColorStop(0.7, GOLD[2]); gr.addColorStop(1, GOLD[3]); return gr; }
// engraved gold lettering with a soft drop shadow
function goldText(g, s, x, y, size, align = 'center', weight = 700, font = 'serif') {
  const fam = font === 'serif' ? FONT.serif : font === 'deco' ? FONT.deco : FONT.ui;
  g.font = `${weight} ${size}px ${fam}`; g.textAlign = align; g.textBaseline = 'middle';
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = size * 0.2; g.shadowOffsetY = 1.5;
  g.fillStyle = goldFill(g, y - size * 0.5, y + size * 0.5); g.fillText(s, x, y); g.restore();
}
const Decor = {
  _marble: {}, _hall: null, pats: new Map(), motes: [],
  marble(kind = 'white') {
    if (this._marble[kind]) return this._marble[kind];
    const c = document.createElement('canvas'), S = 320; c.width = c.height = S; const g = c.getContext('2d'), R = rng(kind === 'white' ? 11 : kind === 'black' ? 23 : 37);
    const base = { white: '#eee8de', black: '#15100f', green: '#123a2e' }[kind];
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { const x = R() * S, y = R() * S, r = 10 + R() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, r); const dark = kind === 'white'; gr.addColorStop(0, dark ? `rgba(150,140,128,${0.05 + R() * 0.05})` : `rgba(255,255,255,${0.02 + R() * 0.03})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    const vein = (col, w, n) => {
      for (let k = 0; k < n; k++) {
        let x = R() * S, y = R() * S, a = R() * TAU; g.strokeStyle = col; g.lineWidth = w * (0.4 + R()); g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 40; s++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
        g.stroke();
      }
    };
    if (kind === 'white') { vein('rgba(110,100,92,.28)', 1.4, 10); vein('rgba(170,140,90,.25)', 0.8, 6); vein('rgba(90,85,80,.18)', 3, 4); }
    else { vein('rgba(240,220,170,.20)', 0.9, 9); vein('rgba(255,255,255,.08)', 2.5, 5); }
    return (this._marble[kind] = c);
  },
  pat(g, kind) { const k = kind; if (!this.pats.has(k)) this.pats.set(k, g.createPattern(this.marble(kind), 'repeat')); return this.pats.get(k); },

  // ---------- the hall itself (drawn once) ----------
  hall() {
    if (this._hall) return this._hall;
    const S = 2, c = document.createElement('canvas'); c.width = VW * S; c.height = VH * S; const g = c.getContext('2d'); g.scale(S, S);
    const FLOOR = 352, RAIL = 318;
    // damask wall
    const wall = g.createLinearGradient(0, 0, 0, RAIL); wall.addColorStop(0, '#1c2a55'); wall.addColorStop(0.55, '#121b38'); wall.addColorStop(1, '#0a0f22'); g.fillStyle = wall; g.fillRect(0, 0, VW, RAIL);
    g.save(); g.globalAlpha = 1.6; g.fillStyle = g.createPattern(Theme.fans(), 'repeat'); g.scale(0.5, 0.5); g.fillRect(0, 0, VW * 2, RAIL * 2); g.restore();
    // the gilded arch niche behind the centre plinth
    const ax0 = 300, ax1 = 660, ay = 48, ar = (ax1 - ax0) / 2;
    const arch = (inset) => { g.beginPath(); g.moveTo(ax0 + inset, RAIL); g.lineTo(ax0 + inset, ay + ar); g.arc(480, ay + ar, ar - inset, Math.PI, 0); g.lineTo(ax1 - inset, RAIL); g.closePath(); };
    g.save(); arch(0); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 24; g.fillStyle = '#1a0306'; g.fill(); g.restore();
    arch(10); const vel = g.createRadialGradient(480, 170, 20, 480, 200, 260); vel.addColorStop(0, '#7a1626'); vel.addColorStop(0.6, '#3d0811'); vel.addColorStop(1, '#170206'); g.fillStyle = vel; g.fill();
    g.save(); arch(10); g.clip(); for (let x = ax0; x < ax1; x += 18) { const f = g.createLinearGradient(x, 0, x + 18, 0); f.addColorStop(0, 'rgba(0,0,0,.18)'); f.addColorStop(0.5, 'rgba(255,120,140,.06)'); f.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = f; g.fillRect(x, ay, 18, RAIL - ay); } g.restore();
    g.lineWidth = 7; g.strokeStyle = goldFill(g, ay, RAIL); arch(3); g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,240,200,.5)'; arch(0); g.stroke(); g.strokeStyle = 'rgba(60,30,5,.7)'; arch(7); g.stroke();
    // gilt picture-frame panels either side
    for (const [x0, x1] of [[86, 262], [698, 874]]) {
      g.strokeStyle = goldFill(g, 70, 290); g.lineWidth = 4; g.strokeRect(x0, 70, x1 - x0, 220);
      g.strokeStyle = 'rgba(255,230,170,.25)'; g.lineWidth = 1; g.strokeRect(x0 + 8, 78, x1 - x0 - 16, 204);
    }
    // crown moulding with dentils
    g.fillStyle = goldFill(g, 0, 24); g.fillRect(0, 0, VW, 24);
    g.fillStyle = 'rgba(80,45,8,.55)'; for (let x = 4; x < VW; x += 14) g.fillRect(x, 13, 8, 8);
    g.fillStyle = 'rgba(255,245,210,.6)'; g.fillRect(0, 2, VW, 1);
    const cs = g.createLinearGradient(0, 24, 0, 46); cs.addColorStop(0, 'rgba(0,0,0,.55)'); cs.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = cs; g.fillRect(0, 24, VW, 22);
    // wainscot: mahogany with gilt rails
    const wd = g.createLinearGradient(0, RAIL, 0, FLOOR); wd.addColorStop(0, '#0e1530'); wd.addColorStop(1, '#060a18'); g.fillStyle = wd; g.fillRect(0, RAIL, VW, FLOOR - RAIL);
    g.fillStyle = goldFill(g, RAIL - 3, RAIL + 4); g.fillRect(0, RAIL - 3, VW, 7);
    g.strokeStyle = 'rgba(217,170,80,.35)'; g.lineWidth = 1; for (let x = 20; x < VW; x += 120) g.strokeRect(x, RAIL + 10, 100, FLOOR - RAIL - 18);
    g.fillStyle = goldFill(g, FLOOR - 3, FLOOR + 1); g.fillRect(0, FLOOR - 3, VW, 4);
    // polished chequered marble floor in perspective
    const HZ = 160, K = 0.42;
    const sx = (X, y) => 480 + X * (y - HZ) * K, rowY = d => HZ + 380 / d;
    for (let d = 2.0, r = 0; rowY(d) < VH + 40 && d > 0.3; r++) {
      const d2 = d - 0.22, y0 = Math.max(FLOOR, rowY(d)), y1 = rowY(d2);
      if (y1 > FLOOR) for (let X = -14; X < 14; X++) {
        g.beginPath(); g.moveTo(sx(X, y0), y0); g.lineTo(sx(X + 1, y0), y0); g.lineTo(sx(X + 1, y1), y1); g.lineTo(sx(X, y1), y1); g.closePath();
        g.fillStyle = this.pat(g, (X + r) % 2 ? 'black' : 'white'); g.fill();
      }
      d = d2;
    }
    this.pats.clear();
    // reflections: the red wall and the arch glow mirrored in the polish
    const rf = g.createLinearGradient(0, FLOOR, 0, VH); rf.addColorStop(0, 'rgba(10,16,40,.72)'); rf.addColorStop(0.5, 'rgba(8,12,30,.45)'); rf.addColorStop(1, 'rgba(3,4,10,.55)'); g.fillStyle = rf; g.fillRect(0, FLOOR, VW, VH - FLOOR);
    const ag = g.createRadialGradient(480, FLOOR + 10, 10, 480, FLOOR + 40, 260); ag.addColorStop(0, 'rgba(255,190,120,.16)'); ag.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = ag; g.fillRect(0, FLOOR, VW, VH - FLOOR);
    // marble columns framing the hall
    for (const x0 of [0, VW - 66]) this.column(g, x0, 24, 66, FLOOR);
    // chandelier glow and vignette
    g.save(); g.globalCompositeOperation = 'lighter'; const ch = g.createRadialGradient(480, 10, 10, 480, 40, 420); ch.addColorStop(0, 'rgba(255,200,130,.22)'); ch.addColorStop(1, 'rgba(255,200,130,0)'); g.fillStyle = ch; g.fillRect(0, 0, VW, VH); g.restore();
    const vg = g.createRadialGradient(480, 260, 260, 480, 260, 640); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
    return (this._hall = c);
  },
  damask(g, x, y) {
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(255,170,140,.055)'; g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1;
    for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * Math.PI / 2); g.beginPath(); g.ellipse(0, -10, 4.5, 10, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    g.beginPath(); g.moveTo(0, -5); g.lineTo(5, 0); g.lineTo(0, 5); g.lineTo(-5, 0); g.closePath(); g.fillStyle = 'rgba(240,190,110,.09)'; g.fill();
    g.restore();
  },
  column(g, x0, y0, w, y1) {
    g.fillStyle = this.pat(g, 'white'); g.fillRect(x0 + 6, y0 + 34, w - 12, y1 - y0 - 58);
    const sh = g.createLinearGradient(x0 + 6, 0, x0 + w - 6, 0); sh.addColorStop(0, 'rgba(40,20,10,.55)'); sh.addColorStop(0.35, 'rgba(255,250,240,.12)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(40,20,10,.6)'); g.fillStyle = sh; g.fillRect(x0 + 6, y0 + 34, w - 12, y1 - y0 - 58);
    g.strokeStyle = 'rgba(90,70,50,.25)'; g.lineWidth = 1.5; for (let x = x0 + 13; x < x0 + w - 8; x += 7) { g.beginPath(); g.moveTo(x, y0 + 38); g.lineTo(x, y1 - 28); g.stroke(); }
    g.fillStyle = goldFill(g, y0, y0 + 36); g.fillRect(x0, y0, w, 14); g.fillRect(x0 + 3, y0 + 14, w - 6, 20);
    g.fillStyle = 'rgba(80,45,8,.5)'; g.beginPath(); g.arc(x0 + 12, y0 + 24, 6, 0, TAU); g.arc(x0 + w - 12, y0 + 24, 6, 0, TAU); g.fill();
    g.fillStyle = goldFill(g, y1 - 26, y1); g.fillRect(x0 + 3, y1 - 24, w - 6, 10); g.fillRect(x0, y1 - 14, w, 14);
  },

  // ---------- per-frame pieces ----------
  plinth(g, cx, top, w, h, alpha = 1) {   // a sleek display stand: lit top surface, satin body, thin gold rim
    g.save(); g.globalAlpha *= alpha;
    const sh = g.createRadialGradient(cx, top + h, 2, cx, top + h, w * 0.62); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(cx, top + h); g.scale(1, 0.14); g.fillStyle = sh; g.fillRect(-w, -w, w * 2, w * 2); g.restore();
    const bw = w * 0.86;
    const body = g.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0); body.addColorStop(0, '#04060c'); body.addColorStop(0.3, '#2c2419'); body.addColorStop(0.55, '#1a150f'); body.addColorStop(1, '#03050a');
    g.fillStyle = body; Theme.rr(g, cx - bw / 2, top + 6, bw, h - 6, 5); g.fill();
    const tp = g.createLinearGradient(0, top, 0, top + 12); tp.addColorStop(0, '#4a3d2c'); tp.addColorStop(1, '#0f0c09');
    g.fillStyle = tp; Theme.rr(g, cx - w / 2, top, w, 12, 4); g.fill();
    const rim = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); rim.addColorStop(0, 'rgba(242,196,90,0)'); rim.addColorStop(0.5, 'rgba(255,224,150,1)'); rim.addColorStop(1, 'rgba(242,196,90,0)');
    g.fillStyle = rim; g.fillRect(cx - w / 2 + 2, top, w - 4, 1.5);
    g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createLinearGradient(0, top + 12, 0, top + Math.min(h, 90)); gl.addColorStop(0, 'rgba(255,210,140,.13)'); gl.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = gl; g.fillRect(cx - bw / 2, top + 12, bw, Math.min(h, 90) - 12); g.restore();
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(cx - bw / 2, top + h - 3, bw, 1);
    g.restore();
  },

  // a gilt-framed black plaque with engraved gold lettering
  plaque(g, cx, cy, w, h, l1, l2, k = 1) {
    // the title always fits: shrink it a little, else break it over two lines and make the plaque taller
    const T = this.fitTitle(g, l1, w - 20 * k, Math.round(19 * k)), extra = T.lines.length > 1 ? T.size * 0.98 : 0;
    h += extra; cy += extra * 0.2;
    Theme.panel(g, cx - w / 2, cy - h / 2, w, h, { r: 10 * k });
    const n = T.lines.length, lh = T.size * 0.98;
    let sub = Math.round(11 * k); if (l2) { g.font = `600 ${sub}px ${FONT.ui}`; const sw = g.measureText(l2).width; if (sw > w - 16 * k) sub = Math.max(7, Math.floor(sub * (w - 16 * k) / sw)); }
    const top = l2 ? cy - (h - extra) * 0.15 - (n - 1) * lh * 0.5 - extra * 0.25 : cy + 1 - (n - 1) * lh * 0.5;
    T.lines.forEach((ln, i) => text(g, ln, cx, top + i * lh, T.size, UI.text, 'center', 700, 'display'));
    if (l2) text(g, l2, cx, cy + h / 2 - (h - extra) * 0.26, sub, UI.dim, 'center', 600);
  },
  // size (and, if needed, a two-line split) that fits a gold title into width avail
  fitTitle(g, s, avail, base) {
    const fam = FONT.serif, meas = (t, z) => { g.font = `700 ${z}px ${fam}`; return g.measureText(t).width; };
    const w1 = meas(s, base); if (w1 <= avail) return { lines: [s], size: base };
    const z1 = Math.floor(base * avail / w1), words = s.split(' ');
    if (z1 >= base * 0.8 || words.length < 2) return { lines: [s], size: Math.max(8, z1) };
    let best = null;
    for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), m = Math.max(meas(a, base), meas(b, base)); if (!best || m < best.m) best = { m, lines: [a, b] }; }
    return { lines: best.lines, size: Math.max(8, Math.min(Math.round(base * 0.9), Math.floor(base * avail / best.m))) };
  },
  // a soft theatre spotlight falling from the ceiling onto a spot
  spot(g, cx, y, w, a = 1) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const cone = g.createLinearGradient(0, 0, 0, y); cone.addColorStop(0, `rgba(255,232,190,${0.07 * a})`); cone.addColorStop(1, `rgba(255,232,190,${0.02 * a})`);
    g.fillStyle = cone;   // feathered: several narrowing cones stacked, so the beam has soft edges
    for (let k = 0; k < 5; k++) { const f = 0.62 * (1 - k * 0.13), tw = 24 * (1 - k * 0.15); g.globalAlpha = 0.28; g.beginPath(); g.moveTo(cx - tw, 0); g.lineTo(cx + tw, 0); g.lineTo(cx + w * f, y); g.lineTo(cx - w * f, y); g.closePath(); g.fill(); }
    g.globalAlpha = 1;
    const pool = g.createRadialGradient(cx, y - 60, 10, cx, y - 40, w * 0.75); pool.addColorStop(0, `rgba(255,222,170,${0.2 * a})`); pool.addColorStop(1, 'rgba(255,222,170,0)'); g.fillStyle = pool; g.fillRect(cx - w, y - w, w * 2, w * 1.6);
    g.restore();
  },
  // dust drifting through the spotlight
  dust(g, cx, top, bot, w, t) {
    if (!this.motes.length) for (let i = 0; i < 46; i++) this.motes.push({ u: Math.random(), v: Math.random(), s: 0.3 + Math.random() * 0.7, p: Math.random() * TAU });
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      const v = (m.v + t * 0.012 * m.s) % 1, y = top + v * (bot - top), half = 24 + (w * 0.62 - 24) * v, x = cx + (m.u * 2 - 1) * half + Math.sin(t * 0.5 + m.p) * 8;
      const a = 0.35 * Math.sin(Math.PI * v) * (0.5 + 0.5 * Math.sin(t * 1.3 + m.p));
      g.fillStyle = `rgba(255,240,210,${a})`; g.beginPath(); g.arc(x, y, 0.8 + m.s, 0, TAU); g.fill();
    }
    g.restore();
  },
};
// a grand button: gold for the main action, dark glass with a gilt edge otherwise
// the one button style used everywhere: a gilt frame around red lacquer (or solid gold for the main action).
// It sinks a little when pressed and glows when the mouse is over it.
function grandButton(ui, g, x, y, label, fn, main, k = 0, w0) {
  g.font = `700 19px ${FONT.ui}`; const w = w0 || g.measureText(label).width + 64;
  Theme.button(ui, g, x, y, w, 52, label, fn, { main, t: performance.now() / 1000, size: 18 });
}
// a vintage advertising marquee: gilt frame, red lacquer, and a ring of chasing light bulbs
Decor.marquee = function (g, cx, cy, w, h, t, chase = true) {
  const x = cx - w / 2, y = cy - h / 2, r = 18;
  g.fillStyle = 'rgba(0,0,0,.55)'; roundRect(g, x + 3, y + 8, w, h, r); g.fill();
  g.fillStyle = goldFill(g, y, y + h); roundRect(g, x, y, w, h, r); g.fill();
  const d = g.createLinearGradient(0, y, 0, y + h); d.addColorStop(0, '#5e1422'); d.addColorStop(1, '#250609'); g.fillStyle = d; roundRect(g, x + 5, y + 5, w - 10, h - 10, r - 4); g.fill();
  g.strokeStyle = 'rgba(240,200,110,.5)'; g.lineWidth = 1.2; roundRect(g, x + 22, y + 22, w - 44, h - 44, 8); g.stroke();
  // bulbs around the inside edge
  const pts = [], step = 21, ix = x + 13, iy = y + 13, iw = w - 26, ih = h - 26;
  for (let u = 0; u < iw; u += step) pts.push([ix + u, iy]); for (let v = 0; v < ih; v += step) pts.push([ix + iw, iy + v]);
  for (let u = iw; u > 0; u -= step) pts.push([ix + u, iy + ih]); for (let v = ih; v > 0; v -= step) pts.push([ix, iy + v]);
  const ph = Math.floor(t * 9);
  if (chase !== null) pts.forEach(([bx, by], i) => {
    const on = !chase || (i + ph) % 3 !== 0;
    g.fillStyle = on ? '#fff3c8' : '#6b4a2a'; g.beginPath(); g.arc(bx, by, 3.4, 0, TAU); g.fill();
    if (on) { g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(bx, by, 0, bx, by, 11); gl.addColorStop(0, 'rgba(255,220,140,.55)'); gl.addColorStop(1, 'rgba(255,200,100,0)'); g.fillStyle = gl; g.fillRect(bx - 11, by - 11, 22, 22); g.restore(); }
  });
};
// stage curtains for moving between screens (built once)
Decor.curtain = function () {
  if (this._curtain) return this._curtain;
  const c = document.createElement('canvas'), w = VW / 2 + 40; c.width = w; c.height = VH; const g = c.getContext('2d');
  const f = g.createLinearGradient(0, 0, w, 0);
  for (let k = 0; k <= 12; k++) { const u = k / 12; f.addColorStop(u, k % 2 ? '#7a1424' : '#3c0710'); }
  g.fillStyle = f; g.fillRect(0, 0, w, VH);
  const sh = g.createLinearGradient(0, 0, 0, VH); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(0.3, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = sh; g.fillRect(0, 0, w, VH);
  g.fillStyle = goldFill(g, 0, VH); g.fillRect(w - 10, 0, 6, VH);
  for (let y = 8; y < VH; y += 14) { g.fillStyle = '#f0cf73'; g.beginPath(); g.arc(w - 7, y, 2.5, 0, TAU); g.fill(); }
  return (this._curtain = c);
};
Decor.drawCurtains = function (g, k) {
  if (k <= 0) return; const e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1, c = this.curtain(), cw = c.width, off = (1 - e) * (cw + 10);
  g.drawImage(c, -off - 40, 0);
  g.save(); g.translate(VW + off + 40, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); g.restore();
  // the gilt valance across the top
  const vh = 34 * e; g.fillStyle = goldFill(g, 0, vh); g.fillRect(0, 0, VW, vh); g.fillStyle = '#5e1422'; g.fillRect(0, vh - 6 * e, VW, 3 * e);
};

// ---------- real photographs of the museum (assets/mus, from pollackmuseum.com and Nick's uploads) ----------
const ROOMS = 8;
const MUS = p => 'assets/mus/' + p + '.webp';
const Photo = {
  _bd: {},
  preload() { const a = []; for (let k = 0; k < ROOMS; k++) a.push(MUS('room' + k)); Assets.preload(a.concat(['banner', 'guinness', 'michael_bosch', 'michael_bosch2', 'michael_captain', 'michael_museum', 'entrance', 'hallway', 'baranger_room', 'baranger_room2', 'michael_statues', 'hamms', 'oldcrow', 'duck', 'bosch', 'ratcatcher', 'slots'].map(MUS)).concat(['assets/art/menu.webp', 'assets/art/lv0.webp', 'assets/art/lv1.webp'])); },
  // draw an image so it covers the box; zoom > 1 pushes in, (fx, fy) picks the point to keep in view
  cover(g, im, x, y, w, h, zoom = 1, fx = 0.5, fy = 0.5) {
    if (!im) return false;
    const s = Math.max(w / im.width, h / im.height) * zoom, dw = im.width * s, dh = im.height * s;
    const dx = x + (w - dw) * fx, dy = y + (h - dh) * fy;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(im, dx, dy, dw, dh); g.restore(); return true;
  },
  // a slow "Ken Burns" push across a museum room
  room(g, k, t, x = 0, y = 0, w = VW, h = VH, dur = 9) {
    const im = Assets.img(MUS('room' + (k % ROOMS))) || Assets.img(MUS('room' + (k % ROOMS) + '_soft')); if (!im) return false;
    const u = (t % dur) / dur, dir = k % 2 ? 1 : -1;
    return this.cover(g, im, x, y, w, h, 1.06 + u * 0.08, 0.5 + dir * (u - 0.5) * 0.6, 0.5);
  },
  // the same slow push on any named photo
  kb(g, name, t, dur = 9, dir = 1, x = 0, y = 0, w = VW, h = VH) {
    const im = Assets.img(MUS(name)); if (!im) return false; const u = (t % dur) / dur;
    return this.cover(g, im, x, y, w, h, 1.04 + u * 0.08, 0.5 + dir * (u - 0.5) * 0.5, 0.5);
  },
  // the stage behind every screen: the painted black-and-gold hall from the menu, softly out of focus,
  // with a warm light in the middle. Each k frames a different part of the hall. (Built once per look.)
  backdrop(k, dim = 0.5, blur = 1) {
    const V = [[1.06, 0.5, 0.62], [1.35, 0.5, 0.7], [1.5, 0.12, 0.62], [1.5, 0.88, 0.62], [1.25, 0.3, 0.85], [1.25, 0.7, 0.85]];
    k = ((k % V.length) + V.length) % V.length; const key = k + ':' + dim + ':' + blur;
    if (this._bd[key]) return this._bd[key];
    const im = Assets.img('assets/art/menu.webp'); if (!im) return Decor.hall();
    const c = document.createElement('canvas'); c.width = VW; c.height = VH; const g = c.getContext('2d');
    const [z, fx, fy] = V[k];
    // out of focus: shrink, then stretch back up with smoothing (works on every browser)
    const q = Math.max(1, Math.round(4 * blur)), sm = document.createElement('canvas'); sm.width = Math.ceil(VW / q); sm.height = Math.ceil(VH / q);
    const sg = sm.getContext('2d'); sg.imageSmoothingQuality = 'high'; this.cover(sg, im, 0, 0, sm.width, sm.height, z, fx, fy);
    g.imageSmoothingQuality = 'high'; g.drawImage(sm, 0, 0, VW, VH);
    // warm it up and bring the light to the middle
    g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,170,80,.35)'; g.fillRect(0, 0, VW, VH); g.restore();
    const v = g.createLinearGradient(0, 0, 0, VH); v.addColorStop(0, `rgba(4,3,2,${Math.min(0.92, dim + 0.12)})`); v.addColorStop(0.5, `rgba(4,3,2,${dim * 0.7})`); v.addColorStop(1, `rgba(3,2,1,${Math.min(0.92, dim + 0.18)})`);
    g.fillStyle = v; g.fillRect(0, 0, VW, VH);
    g.save(); g.globalCompositeOperation = 'lighter'; const l = g.createRadialGradient(VW / 2, VH * 0.42, 20, VW / 2, VH * 0.5, 520); l.addColorStop(0, 'rgba(255,190,110,.16)'); l.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = l; g.fillRect(0, 0, VW, VH); g.restore();
    const r = g.createRadialGradient(VW / 2, VH * 0.5, 200, VW / 2, VH * 0.5, 640); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,.7)'); g.fillStyle = r; g.fillRect(0, 0, VW, VH);
    return (this._bd[key] = c);
  },
  // a photograph in a carved gilt frame
  framed(g, im, cx, cy, w, h, t = 0, kb = true) {
    g.fillStyle = 'rgba(0,0,0,.5)'; roundRect(g, cx - w / 2 - 10, cy - h / 2 - 4, w + 24, h + 24, 6); g.fill();
    g.fillStyle = goldFill(g, cy - h / 2 - 14, cy + h / 2 + 14); roundRect(g, cx - w / 2 - 14, cy - h / 2 - 14, w + 28, h + 28, 6); g.fill();
    g.strokeStyle = 'rgba(90,55,10,.8)'; g.lineWidth = 2; g.strokeRect(cx - w / 2 - 4, cy - h / 2 - 4, w + 8, h + 8);
    g.strokeStyle = 'rgba(255,245,200,.5)'; g.lineWidth = 1; g.strokeRect(cx - w / 2 - 10, cy - h / 2 - 10, w + 20, h + 20);
    g.fillStyle = '#120808'; g.fillRect(cx - w / 2, cy - h / 2, w, h);
    if (im) this.cover(g, im, cx - w / 2, cy - h / 2, w, h, kb ? 1.02 + (t % 12) / 12 * 0.06 : 1);
    const sh = g.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); sh.addColorStop(0, 'rgba(255,240,210,.10)'); sh.addColorStop(0.4, 'rgba(255,240,210,0)'); g.fillStyle = sh; g.fillRect(cx - w / 2, cy - h / 2, w, h);
  },
  // a snapshot with a white border, tipped at an angle, with a handwritten caption
  snap(g, im, cx, cy, w, h, rot = 0, caption = '', alpha = 1) {
    g.save(); g.globalAlpha = alpha; g.translate(cx, cy); g.rotate(rot);
    const b = Math.max(6, w * 0.05), cb = caption ? b * 3.4 : b;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-w / 2 - b + 4, -h / 2 - b + 7, w + b * 2, h + b + cb);
    g.fillStyle = '#f7f2e8'; g.fillRect(-w / 2 - b, -h / 2 - b, w + b * 2, h + b + cb);
    g.fillStyle = '#222'; g.fillRect(-w / 2, -h / 2, w, h);
    if (im) this.cover(g, im, -w / 2, -h / 2, w, h, 1, 0.5, 0.3);
    if (caption) { g.font = `italic 600 ${Math.round(b * 1.9)}px "Cormorant Garamond", Georgia, serif`; g.fillStyle = '#3b2a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(caption, 0, h / 2 + cb * 0.5); }
    g.restore();
  },
};

// ---------- Michael Pollack, the host ----------
// His own words, from press articles reprinted on pollackmuseum.com.
const MICHAEL_QUOTES = [
  "It's like Christmas every day.",
  "Work is fun. You've got to love what you're doing. Coming here every day is being able to live my dream.",
  'A real passion is taking what time forgot and making it new again.',
  "I think it's history, and I'm fascinated by history.",
  'I liked them so much that I would try to keep one of each kind for myself.',
  "There isn't another place that has that many pieces of one type.",
  'I was fascinated by these moving, mechanical signs that were advertising different products.',
  'I have so much of the history memorized that it would be a shame not to preserve it.',
  'My personality is to have fun with what I do, and the building reflects that.',
  "When you have dreams when you are young, you never know how they're going to turn out.",
  'This is the ultimate culmination of my dream.',
  "There's so much history in this room.",
];
// what he says when you win a round (game lines, in his spirit)
const MICHAEL_CHEERS = ['Wonderful shooting!', 'Now that is a keeper!', 'Another one for the collection!', 'Beautiful! Just beautiful!', 'You found a good one!', 'That one belongs in the museum!'];
const Michael = {
  // his face in a gilt oval
  bust(g, cx, cy, rx, ry) {
    const face = Assets.img('assets/m/face.webp');
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(cx + 2, cy + 4, rx + 4, ry + 4, 0, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.clip(); g.fillStyle = '#5a1420'; g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    if (face) { const fw = rx * 2.86, fh = fw * face.height / face.width; g.drawImage(face, cx - fw / 2, cy - ry * 0.95, fw, fh); }
    g.restore(); g.strokeStyle = goldFill(g, cy - ry, cy + ry); g.lineWidth = Math.max(2, rx * 0.08); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.stroke();
  },
  // a cream speech card with a little tail toward (tx, ty); returns its height
  bubble(g, x, y, w, s, tx, ty, size = 17, sign = true, a = 1) {
    const font = `italic 600 ${size}px "Cormorant Garamond", Georgia, serif`, lines = wrap(g, s, w - 28, font), lh = size * 1.18;
    const h = 18 + lines.length * lh + (sign ? size * 0.95 : 0);
    g.save(); g.globalAlpha *= a;
    g.fillStyle = 'rgba(0,0,0,.35)'; roundRect(g, x + 3, y + 5, w, h, 12); g.fill();
    g.fillStyle = '#fbf6ec'; roundRect(g, x, y, w, h, 14); g.fill();
    g.fillStyle = UI.gold; g.fillRect(x + 18, y, w - 36, 2);
    if (tx != null) { g.fillStyle = '#fbf3df'; g.beginPath(); const bx = clamp(tx, x + 18, x + w - 18), by = ty < y ? y : y + h; g.moveTo(bx - 9, by); g.lineTo(tx, ty); g.lineTo(bx + 9, by); g.closePath(); g.fill(); }
    g.font = font; g.fillStyle = '#3a1810'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((ln, k) => g.fillText(ln, x + w / 2, y + 9 + lh * (k + 0.5)));
    if (sign) text(g, '— Michael Pollack', x + w - 14, y + h - size * 0.62, Math.round(size * 0.66), '#8a5a2a', 'right', 700);
    g.restore(); return h;
  },
  quote(i) { return MICHAEL_QUOTES[((i % MICHAEL_QUOTES.length) + MICHAEL_QUOTES.length) % MICHAEL_QUOTES.length]; },
};
