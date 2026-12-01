// Pollack’s Treasure Hunt — the look: midnight lacquer, champagne gold and a touch of ruby, in the Art Deco style of a
// grand jeweler's showroom. Real typefaces are bundled (all SIL Open Font License), so it looks the same on every device.
'use strict';
const FONT = {
  ui: '"Nunito", "Segoe UI", system-ui, sans-serif',
  serif: '"Playfair Display", Georgia, serif',
  book: '"Cormorant Garamond", Georgia, serif',
  deco: '"Limelight", "Playfair Display", Georgia, serif',
  script: '"Great Vibes", "Cormorant Garamond", cursive',
};
const INK = '#080c18', NAVY = '#101831', ROYAL = '#1b2850', RUBY = '#a5182f', CREAM = '#f8eed6', CHAMP = '#e9cf8e';

const Theme = {
  _c: {},
  loadFonts() {
    if (!window.FontFace || !document.fonts) return;
    [['Playfair Display', 'playfair.woff2', 'normal', '400 900'], ['Playfair Display', 'playfair-italic.woff', 'italic', '700'],
     ['Cormorant Garamond', 'cormorant.woff', 'normal', '600'], ['Cormorant Garamond', 'cormorant-italic.woff', 'italic', '400 700'],
     ['Nunito', 'nunito.woff2', 'normal', '200 1000'], ['Limelight', 'limelight.woff2', 'normal', '400 900'], ['Great Vibes', 'greatvibes.woff2', 'normal', '400 900']]
      .forEach(([fam, file, style, weight]) => { try { const f = new FontFace(fam, `url(assets/fonts/${file})`, { style, weight }); document.fonts.add(f); f.load().catch(() => {}); } catch (e) {} });
  },
  ease: { out: u => 1 - Math.pow(1 - clamp(u, 0, 1), 3), inOut: u => { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; },
          back: u => { u = clamp(u, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); } },

  // ---------- the midnight backdrop: lacquer, a slow sunburst, deco fans, and gold dust ----------
  fans() {   // a repeating tile of Art Deco fans, drawn once
    if (this._c.fans) return this._c.fans;
    const c = document.createElement('canvas'), S = 64; c.width = c.height = S * 2; const g = c.getContext('2d'); g.scale(2, 2);
    g.strokeStyle = 'rgba(233,207,142,.07)'; g.lineWidth = 1;
    const fan = (x, y) => { for (let r = 8; r <= 32; r += 8) { g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.stroke(); } for (let k = 1; k < 6; k++) { const a = Math.PI + k * Math.PI / 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 32, y + Math.sin(a) * 32); g.stroke(); } };
    fan(0, 32); fan(64, 32); fan(32, 64); fan(32, 0); fan(0, 96); fan(64, 96);
    return (this._c.fans = c);
  },
  bg(g, t, cx = 480, cy = 120, opt = {}) {
    if (!this._c.bgBase) {
      const c = document.createElement('canvas'); c.width = VW; c.height = VH; const b = c.getContext('2d');
      const gr = b.createRadialGradient(480, 160, 40, 480, 270, 720); gr.addColorStop(0, '#1d2b58'); gr.addColorStop(0.5, NAVY); gr.addColorStop(1, INK);
      b.fillStyle = gr; b.fillRect(0, 0, VW, VH);
      b.fillStyle = b.createPattern(this.fans(), 'repeat'); b.save(); b.scale(0.5, 0.5); b.fillRect(0, 0, VW * 2, VH * 2); b.restore();
      this._c.bgBase = c;
    }
    g.drawImage(this._c.bgBase, 0, 0, VW, VH);
    if (opt.rays !== false) this.rays(g, cx, cy, t, opt.rayA || 1);
    if (opt.dust !== false) this.motes(g, t);
    this.vignette(g, opt.vig || 0.65);
  },
  rays(g, cx, cy, t, a = 1, n = 24, R = 900) {
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(cx, cy); g.rotate(t * 0.02);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, `rgba(240,205,130,${0.16 * a})`); gr.addColorStop(0.5, `rgba(240,205,130,${0.05 * a})`); gr.addColorStop(1, 'rgba(240,205,130,0)');
    g.fillStyle = gr;
    for (let k = 0; k < n; k++) { const a0 = k * TAU / n; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a0 + TAU / n * 0.45); g.closePath(); g.fill(); }
    g.restore();
  },
  vignette(g, a = 0.65) {
    const k = 'vig' + a; if (!this._c[k]) { const c = document.createElement('canvas'); c.width = VW; c.height = VH; const b = c.getContext('2d'); const vg = b.createRadialGradient(480, 270, 230, 480, 270, 620); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${a})`); b.fillStyle = vg; b.fillRect(0, 0, VW, VH); this._c[k] = c; }
    g.drawImage(this._c[k], 0, 0);
  },
  _motes: null,
  motes(g, t, n = 40) {
    if (!this._motes) { const R = rng(77); this._motes = Array.from({ length: 60 }, () => ({ x: R() * VW, y: R() * VH, s: 0.4 + R() * 1.2, v: 4 + R() * 10, p: R() * TAU })); }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const m = this._motes[i], y = ((m.y - t * m.v) % VH + VH) % VH, x = m.x + Math.sin(t * 0.4 + m.p) * 12, a = 0.18 + 0.22 * Math.sin(t * 1.1 + m.p);
      g.fillStyle = `rgba(255,228,170,${Math.max(0, a)})`; g.beginPath(); g.arc(x, y, m.s, 0, TAU); g.fill(); }
    g.restore();
  },


  spot(g, cx, y, w, a = 1) { Decor.spot(g, cx, y, w, a); },
  // a small deco nameplate: a name in Playfair, a tracked caps line under it
  nameplate(g, cx, cy, name, role, a = 1) {
    if (a <= 0) return; g.save(); g.globalAlpha *= a;
    g.font = `700 17px ${FONT.serif}`; const w = Math.max(g.measureText(name).width + 50, 170), h = 46;
    this.panel(g, cx - w / 2, cy - h / 2, w, h, { c: 9 });
    text(g, name, cx, cy - 6, 17, '#f6dc96', 'center', 700, 'display');
    g.save(); g.letterSpacing = '2px'; text(g, role, cx, cy + 12, 9, 'rgba(233,207,142,.8)', 'center', 800); g.restore();
    g.restore();
  },
  // a lacquered deco pedestal with gold bands
  pedestal(g, cx, top, w, h) {
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(cx, top + h, w * 0.62, 12, 0, 0, TAU); g.fill();
    const body = (x, y, ww, hh) => { const f = g.createLinearGradient(x, 0, x + ww, 0); f.addColorStop(0, '#060a18'); f.addColorStop(0.3, '#22336a'); f.addColorStop(0.55, '#121c3c'); f.addColorStop(1, '#04070f'); g.fillStyle = f; g.fillRect(x, y, ww, hh); };
    const band = (x, y, ww, hh) => { g.fillStyle = goldFill(g, y, y + hh); g.fillRect(x, y, ww, hh); g.fillStyle = 'rgba(255,250,220,.5)'; g.fillRect(x, y, ww, 1); };
    band(cx - w / 2, top, w, 8); body(cx - w / 2 + 4, top + 8, w - 8, 14); band(cx - w / 2 + 8, top + 22, w - 16, 4);
    body(cx - w * 0.38, top + 26, w * 0.76, h - 60);
    // deco fluting
    g.strokeStyle = 'rgba(233,207,142,.22)'; g.lineWidth = 1; for (let k = -3; k <= 3; k++) { const x = cx + k * w * 0.09; g.beginPath(); g.moveTo(x, top + 34); g.lineTo(x, top + h - 42); g.stroke(); }
    g.fillStyle = goldFill(g, top + 50, top + 80); g.beginPath(); g.moveTo(cx, top + 46); g.lineTo(cx + 10, top + 58); g.lineTo(cx, top + 70); g.lineTo(cx - 10, top + 58); g.closePath(); g.fill();
    band(cx - w * 0.42, top + h - 34, w * 0.84, 5); body(cx - w / 2 + 2, top + h - 29, w - 4, 18); band(cx - w / 2, top + h - 11, w, 11);
  },
  // the glass case over a piece: edges, a top cap and two soft reflections
  glass(g, cx, base, w, h, t) {
    const x = cx - w / 2, y = base - h;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(160,190,255,.035)'; g.fillRect(x, y, w, h);
    const r1 = g.createLinearGradient(x, y, x + w, y + h); const u = 0.25 + 0.1 * Math.sin(t * 0.3);
    r1.addColorStop(Math.max(0, u - 0.08), 'rgba(255,255,255,0)'); r1.addColorStop(u, 'rgba(255,255,255,.10)'); r1.addColorStop(Math.min(1, u + 0.05), 'rgba(255,255,255,0)'); r1.addColorStop(Math.min(1, u + 0.18), 'rgba(255,255,255,0)'); r1.addColorStop(Math.min(1, u + 0.22), 'rgba(255,255,255,.06)'); r1.addColorStop(Math.min(1, u + 0.26), 'rgba(255,255,255,0)');
    g.fillStyle = r1; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(220,235,255,.22)'; g.lineWidth = 1.2; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.restore();
    g.fillStyle = goldFill(g, y - 6, y + 2); g.fillRect(x - 4, y - 6, w + 8, 7);
  },
  // a museum label: title in Playfair on a small lacquer card
  label(g, cx, cy, title, kicker) {
    const T = Decor.fitTitle(g, title, 190, 16), n = T.lines.length, h = 30 + n * T.size; g.font = `700 ${T.size}px ${FONT.serif}`;
    const w = 210; this.panel(g, cx - w / 2, cy - h / 2, w, h, { c: 8 });
    g.save(); g.letterSpacing = '2px'; text(g, kicker, cx, cy - h / 2 + 15, 8.5, 'rgba(233,207,142,.85)', 'center', 800); g.restore();
    T.lines.forEach((ln, k) => text(g, ln, cx, cy - h / 2 + 24 + T.size * 0.62 + k * T.size, T.size, CREAM, 'center', 700, 'display'));
  },

  // ---------- shapes ----------
  deco(g, x, y, w, h, c) {   // a rectangle with stepped (notched) Art Deco corners
    c = Math.min(c, w / 2, h / 2); const s = c * 0.45;
    g.beginPath();
    g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w - c, y + s); g.lineTo(x + w - s, y + s); g.lineTo(x + w - s, y + c); g.lineTo(x + w, y + c);
    g.lineTo(x + w, y + h - c); g.lineTo(x + w - s, y + h - c); g.lineTo(x + w - s, y + h - s); g.lineTo(x + w - c, y + h - s); g.lineTo(x + w - c, y + h);
    g.lineTo(x + c, y + h); g.lineTo(x + c, y + h - s); g.lineTo(x + s, y + h - s); g.lineTo(x + s, y + h - c); g.lineTo(x, y + h - c);
    g.lineTo(x, y + c); g.lineTo(x + s, y + c); g.lineTo(x + s, y + s); g.lineTo(x + c, y + s); g.closePath();
  },
  // a lacquered panel in a double gold frame
  panel(g, x, y, w, h, opt = {}) {
    const c = opt.c || 16;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
    g.fillStyle = goldFill(g, y, y + h); this.deco(g, x, y, w, h, c); g.fill();
    g.restore();
    const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, opt.top || '#1a2550'); f.addColorStop(1, opt.bot || '#0a1024');
    g.fillStyle = f; this.deco(g, x + 3, y + 3, w - 6, h - 6, c - 1); g.fill();
    if (opt.alpha != null) { g.fillStyle = `rgba(6,9,20,${1 - opt.alpha})`; }
    g.strokeStyle = 'rgba(233,207,142,.55)'; g.lineWidth = 1; this.deco(g, x + 9, y + 9, w - 18, h - 18, c - 4); g.stroke();
    const sh = g.createLinearGradient(0, y, 0, y + h * 0.4); sh.addColorStop(0, 'rgba(255,255,255,.06)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; this.deco(g, x + 3, y + 3, w - 6, h * 0.4, c - 1); g.fill();
  },
  // a gold rule with a diamond and two little fans: the divider used under titles
  ornament(g, cx, y, w, a = 1) {
    g.save(); g.globalAlpha *= a; g.fillStyle = goldFill(g, y - 6, y + 6);
    g.fillRect(cx - w / 2, y - 0.75, w / 2 - 14, 1.5); g.fillRect(cx + 14, y - 0.75, w / 2 - 14, 1.5);
    g.beginPath(); g.moveTo(cx, y - 7); g.lineTo(cx + 7, y); g.lineTo(cx, y + 7); g.lineTo(cx - 7, y); g.closePath(); g.fill();
    g.fillStyle = INK; g.beginPath(); g.moveTo(cx, y - 3); g.lineTo(cx + 3, y); g.lineTo(cx, y + 3); g.lineTo(cx - 3, y); g.closePath(); g.fill();
    g.fillStyle = goldFill(g, y - 6, y + 6);
    for (const s of [-1, 1]) { const ex = cx + s * w / 2; g.beginPath(); g.arc(ex, y, 3, 0, TAU); g.fill(); g.fillRect(ex - s * 22 - (s > 0 ? 0 : 0), y - 3.5, s * 0 + 1, 7); }
    g.restore();
  },
  // gold foil text: an engraved gradient, a dark under-edge, and a shine that sweeps across now and then
  foil(g, s, x, y, size, font = FONT.serif, weight = 900, style = '', t = 0, track = 0) {
    const key = [s, size, font, weight, style, track].join('|');
    let c = this._c[key];
    if (!c || c.fontGen !== this.fontGen()) {
      c = document.createElement('canvas'); const b = c.getContext('2d'), f = `${style} ${weight} ${size}px ${font}`.trim();
      b.font = f; if (track) b.letterSpacing = track + 'px';
      const w = Math.ceil(b.measureText(s).width + size * 0.6 + Math.abs(track) * s.length), h = Math.ceil(size * 1.6), S = 2;
      c.width = w * S; c.height = h * S; c.w = w; c.h = h; b.scale(S, S); b.font = f; if (track) b.letterSpacing = track + 'px'; b.textAlign = 'center'; b.textBaseline = 'middle';
      b.fillStyle = 'rgba(0,0,0,.6)'; b.fillText(s, w / 2 + 1, h / 2 + 3);
      b.fillStyle = '#5a3a0c'; b.fillText(s, w / 2, h / 2 + 1.5);
      const gr = b.createLinearGradient(0, h / 2 - size * 0.5, 0, h / 2 + size * 0.5); gr.addColorStop(0, '#fff6d2'); gr.addColorStop(0.42, '#f2d27a'); gr.addColorStop(0.55, '#c8922c'); gr.addColorStop(0.8, '#e8c062'); gr.addColorStop(1, '#9a6618');
      b.fillStyle = gr; b.fillText(s, w / 2, h / 2);
      c.fontGen = this.fontGen(); this._c[key] = c;
    }
    g.drawImage(c, x - c.w / 2, y - c.h / 2, c.w, c.h);
    if (t) {   // the shine: a bright band, masked to the letters
      const u = (t * 0.25) % 1.6; if (u < 1) {
        const m = this._c.shineBuf || (this._c.shineBuf = document.createElement('canvas')); if (m.width < c.width || m.height < c.height) { m.width = c.width; m.height = c.height; }
        const b = m.getContext('2d'); b.clearRect(0, 0, m.width, m.height); b.globalCompositeOperation = 'source-over'; b.drawImage(c, 0, 0);
        b.globalCompositeOperation = 'source-in'; const sx = (u * 1.4 - 0.2) * c.width, gr = b.createLinearGradient(sx - 60, 0, sx + 60, c.height * 0.3);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,240,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); b.fillStyle = gr; b.fillRect(0, 0, c.width, c.height);
        g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(m, 0, 0, c.width, c.height, x - c.w / 2, y - c.h / 2, c.w, c.h); g.restore();
      }
    }
    return c.w;
  },
  fontGen() { return document.fonts ? document.fonts.status === 'loaded' ? 2 : 1 : 0; },
  // the game's title lockup
  logo(g, cx, cy, t, s = 1, intro = 99) {
    const E = this.ease, a1 = E.out((intro - 0.1) / 0.6), a2 = E.back((intro - 0.35) / 0.7), a3 = E.out((intro - 0.8) / 0.6);
    g.save(); g.translate(cx, cy); g.scale(s, s);
    // glow behind
    g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(0, 4, 10, 0, 4, 280); gl.addColorStop(0, `rgba(255,200,110,${0.16 * a2})`); gl.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gl; g.fillRect(-300, -120, 600, 240); g.restore();
    g.globalAlpha = a1; this.foil(g, 'MICHAEL POLLACK’S', 0, -46 + (1 - a1) * -10, 19, FONT.deco, 400, '', 0, 5);
    g.globalAlpha = clamp(a2, 0, 1); g.save(); g.translate(0, 6); const z = 0.85 + 0.15 * a2; g.scale(z, z); this.foil(g, 'Treasure Hunt', 0, 0, 66, FONT.serif, 900, 'italic', t); g.restore();
    g.globalAlpha = a3; this.ornament(g, 0, 50, 300 * a3 + 1);
    text(g, 'POLLACK ADVERTISING MUSEUM  ·  MESA, ARIZONA', 0, 70, 11, 'rgba(233,207,142,.8)', 'center', 800);
    g.restore(); g.globalAlpha = 1;
  },
  // the one button style: a deco-cut gold frame around midnight lacquer, or solid gold foil for the main action
  button(ui, g, x, y, w, h, label, fn, opt = {}) {
    const P = Game.press, pressed = P && performance.now() - P.at < 180 && Math.abs(P.x - x) < w / 2 + 6 && Math.abs(P.y - y) < h / 2 + 6;
    const hover = Input.lastDevice === 'mouse' && Math.abs(Game.mx - x) < w / 2 && Math.abs(Game.my - y) < h / 2;
    const main = !!opt.main, t = opt.t || 0, c = opt.c || Math.min(14, h * 0.3), al = opt.alpha == null ? 1 : opt.alpha;
    if (al <= 0) return;
    g.save(); g.globalAlpha *= al; g.translate(x, y + (opt.dy || 0)); const sc = (pressed ? 0.95 : hover ? 1.03 : 1) * (opt.pulse ? 1 + 0.025 * Math.sin(t * 2.6) : 1); g.scale(sc, sc);
    if (main || hover) { g.save(); g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(0, 0, 10, 0, 0, w * 0.7); gg.addColorStop(0, `rgba(255,200,110,${(main ? 0.2 + 0.1 * Math.sin(t * 2.6) : 0) + (hover ? 0.12 : 0)})`); gg.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gg; g.fillRect(-w, -h * 1.5, w * 2, h * 3); g.restore(); }
    g.fillStyle = 'rgba(0,0,0,.55)'; this.deco(g, -w / 2 + 2, -h / 2 + (pressed ? 2 : 6), w, h, c); g.fill();
    g.fillStyle = goldFill(g, -h / 2, h / 2); this.deco(g, -w / 2, -h / 2, w, h, c); g.fill();
    if (main) {
      const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, '#fff2c0'); f.addColorStop(0.45, '#f0c867'); f.addColorStop(0.5, '#d9a842'); f.addColorStop(1, '#b07a22');
      g.fillStyle = f; this.deco(g, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, c - 1); g.fill();
      g.strokeStyle = 'rgba(90,55,10,.55)'; g.lineWidth = 1.2; this.deco(g, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, c - 3); g.stroke();
      // sheen sweep
      const u = (t * 0.35) % 1.4; if (u < 1) { g.save(); this.deco(g, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, c - 1); g.clip(); const sx = -w / 2 + u * w * 1.3; const sg = g.createLinearGradient(sx - 40, 0, sx + 40, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); }
    } else {
      const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, hover ? '#26386e' : '#1f2d5a'); f.addColorStop(1, '#0b1128');
      g.fillStyle = f; this.deco(g, -w / 2 + 2.5, -h / 2 + 2.5, w - 5, h - 5, c - 1); g.fill();
      g.strokeStyle = 'rgba(233,207,142,.4)'; g.lineWidth = 1; this.deco(g, -w / 2 + 6.5, -h / 2 + 6.5, w - 13, h - 13, c - 3); g.stroke();
      const sh = g.createLinearGradient(0, -h / 2, 0, 0); sh.addColorStop(0, 'rgba(255,255,255,.1)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(-w / 2 + 6, -h / 2 + 3, w - 12, h / 2 - 3);
    }
    const size = opt.size || Math.min(22, h * 0.4), ty = opt.sub ? -h * 0.12 : 1;
    g.font = `800 ${size}px ${FONT.ui}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (main) { g.fillStyle = 'rgba(255,248,220,.75)'; g.fillText(label, 0, ty + 1.5); g.fillStyle = '#2a1806'; g.fillText(label, 0, ty); }
    else { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillText(label, 0.5, ty + 1.5); g.fillStyle = CREAM; g.fillText(label, 0, ty); }
    if (opt.sub) { g.font = `700 ${Math.round(size * 0.48)}px ${FONT.ui}`; g.fillStyle = main ? 'rgba(42,24,6,.78)' : 'rgba(233,207,142,.85)'; g.fillText(opt.sub, 0, h * 0.25); }
    g.restore();
    if (ui) ui.push({ x: x - w / 2 - 6, y: y - h / 2 - 6, w: w + 12, h: h + 12, fn });
  },
  // the curtain between scenes: two deco gold-edged panels that sweep across, then part
  wipe(g, k) {   // k: 0 open .. 1 closed
    if (k <= 0) return; const e = this.ease.inOut(k), half = VW / 2 * e;
    for (const s of [-1, 1]) {
      g.save(); const x0 = s < 0 ? 0 : VW - half;
      const f = g.createLinearGradient(0, 0, 0, VH); f.addColorStop(0, '#16224a'); f.addColorStop(1, INK); g.fillStyle = f; g.fillRect(x0, 0, half, VH);
      g.globalAlpha = 0.5; g.fillStyle = g.createPattern(this.fans(), 'repeat'); g.translate(x0, 0); g.fillRect(0, 0, half, VH); g.restore();
      const ex = s < 0 ? half : VW - half; g.fillStyle = goldFill(g, 0, VH); g.fillRect(ex - 2, 0, 4, VH);
    }
    if (e > 0.9) { g.globalAlpha = (e - 0.9) / 0.1; this.medallion(g, 480, 270, 46); g.globalAlpha = 1; }
  },
  medallion(g, cx, cy, r) {   // a gold sunburst seal with a diamond, used on the curtain
    g.save(); g.translate(cx, cy); g.fillStyle = goldFill(g, -r * 1.3, r * 1.3);
    for (let k = 0; k < 16; k++) { const a = k * TAU / 16; g.beginPath(); g.moveTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r); g.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3); g.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r); g.fill(); }
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.fillStyle = NAVY; g.beginPath(); g.arc(0, 0, r - 5, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(233,207,142,.6)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r - 9, 0, TAU); g.stroke();
    this.foil(g, 'MP', 0, 2, r * 0.8, FONT.deco, 400); g.restore();
  },
  // a lower-third caption plate (story narration)
  caption(g, lines, cx, y, font, size, chars, a = 1) {
    g.save(); g.globalAlpha *= a; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    let left = chars;
    lines.forEach((ln, k) => { const part = ln.slice(0, Math.max(0, left)); left -= ln.length + 1; const yy = y + k * size * 1.3;
      g.fillStyle = 'rgba(0,0,0,.75)'; g.fillText(part, cx + 1, yy + 2); g.fillStyle = CREAM; g.fillText(part, cx, yy); });
    g.restore();
  },
};
Theme.loadFonts();
