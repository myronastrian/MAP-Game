// Pollack’s Treasure Hunt — the look: a modern studio UI. Deep ink backgrounds, frosted-glass cards, crisp Inter and
// Outfit type, and one warm gold accent. Every screen draws its pieces from here, so the whole game stays consistent.
// All typefaces are bundled (SIL Open Font License), so it looks the same on every device.
'use strict';
const FONT = {
  ui: '"Inter", "Nunito", "Segoe UI", system-ui, sans-serif',
  display: '"Outfit", "Inter", "Segoe UI", system-ui, sans-serif',
  serif: '"Outfit", "Inter", system-ui, sans-serif',          // titles (was Playfair): now the modern display face
  book: '"Cormorant Garamond", Georgia, serif',               // quotes and story narration keep a storybook voice
  deco: '"Inter", "Segoe UI", system-ui, sans-serif',
  script: '"Great Vibes", "Cormorant Garamond", cursive',
};
const INK = '#06080f', NAVY = '#0c1222', ROYAL = '#18213d', RUBY = '#d2394f', CREAM = '#f5f1ea', CHAMP = '#f2c45a';
// the palette in one place
const UI = {
  text: '#f5f1ea', dim: 'rgba(235,230,220,.62)', faint: 'rgba(235,230,220,.38)',
  gold: '#f2c45a', goldHi: '#ffe39a', goldLo: '#d99a2b',
  glass: 'rgba(20,16,13,.78)', glassHi: 'rgba(30,38,64,.82)', line: 'rgba(255,255,255,.11)', lineHi: 'rgba(255,255,255,.22)',
};

const Theme = {
  _c: {},
  loadFonts() {
    if (!window.FontFace || !document.fonts) return;
    [['Inter', 'inter-medium.woff2', 'normal', '400 500'], ['Inter', 'inter-semibold.woff2', 'normal', '600'], ['Inter', 'inter-bold.woff2', 'normal', '700 900'],
     ['Outfit', 'outfit-regular.woff2', 'normal', '300 500'], ['Outfit', 'outfit-bold.woff2', 'normal', '600 900'],
     ['Cormorant Garamond', 'cormorant.woff', 'normal', '600'], ['Cormorant Garamond', 'cormorant-italic.woff', 'italic', '400 700'],
     ['Nunito', 'nunito.woff2', 'normal', '200 1000'], ['Great Vibes', 'greatvibes.woff2', 'normal', '400 900']]
      .forEach(([fam, file, style, weight]) => { try { const f = new FontFace(fam, `url(assets/fonts/${file})`, { style, weight }); document.fonts.add(f); f.load().catch(() => {}); } catch (e) {} });
  },
  ease: { out: u => 1 - Math.pow(1 - clamp(u, 0, 1), 3), inOut: u => { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; },
          back: u => { u = clamp(u, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); },
          expo: u => { u = clamp(u, 0, 1); return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u); } },

  // ---------- background: deep ink with two soft colour glows and drifting dust ----------
  fans() {   // kept for old callers: now a faint dot grid
    if (this._c.fans) return this._c.fans;
    const c = document.createElement('canvas'), S = 32; c.width = c.height = S; const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(S / 2, S / 2, 1, 1);
    return (this._c.fans = c);
  },
  bg(g, t, cx = 480, cy = 120, opt = {}) {
    if (!this._c.bgBase) {
      const c = document.createElement('canvas'); c.width = VW; c.height = VH; const b = c.getContext('2d');
      const gr = b.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#0d1428'); gr.addColorStop(1, INK); b.fillStyle = gr; b.fillRect(0, 0, VW, VH);
      const a = b.createRadialGradient(220, 80, 0, 220, 80, 520); a.addColorStop(0, 'rgba(70,90,200,.22)'); a.addColorStop(1, 'rgba(70,90,200,0)'); b.fillStyle = a; b.fillRect(0, 0, VW, VH);
      const d = b.createRadialGradient(780, 470, 0, 780, 470, 480); d.addColorStop(0, 'rgba(242,170,70,.14)'); d.addColorStop(1, 'rgba(242,170,70,0)'); b.fillStyle = d; b.fillRect(0, 0, VW, VH);
      this._c.bgBase = c;
    }
    g.drawImage(this._c.bgBase, 0, 0, VW, VH);
    if (opt.rays !== false) this.rays(g, cx, cy, t, (opt.rayA || 1) * 0.6);
    if (opt.dust !== false) this.motes(g, t);
    this.vignette(g, opt.vig || 0.55);
  },
  // a soft studio light (replaces the old sunburst): one bloom with a slow breathing glow
  rays(g, cx, cy, t, a = 1, n, R = 520) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const k = 0.85 + 0.15 * Math.sin(t * 0.7), gr = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    gr.addColorStop(0, `rgba(255,214,140,${0.16 * a * k})`); gr.addColorStop(0.45, `rgba(255,200,120,${0.05 * a * k})`); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.restore();
  },
  vignette(g, a = 0.6) {
    const k = 'vig' + a; if (!this._c[k]) { const c = document.createElement('canvas'); c.width = VW; c.height = VH; const b = c.getContext('2d'); const vg = b.createRadialGradient(480, 270, 260, 480, 270, 640); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${a})`); b.fillStyle = vg; b.fillRect(0, 0, VW, VH); this._c[k] = c; }
    g.drawImage(this._c[k], 0, 0);
  },
  _motes: null,
  motes(g, t, n = 34) {
    if (this.lite) n = n >> 1;
    if (!this._motes) { const R = rng(77); this._motes = Array.from({ length: 60 }, () => ({ x: R() * VW, y: R() * VH, s: 0.5 + R() * 1.4, v: 3 + R() * 8, p: R() * TAU })); }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const m = this._motes[i], y = ((m.y - t * m.v) % VH + VH) % VH, x = m.x + Math.sin(t * 0.3 + m.p) * 10, a = 0.12 + 0.16 * Math.sin(t * 0.9 + m.p);
      g.fillStyle = `rgba(255,232,190,${Math.max(0, a)})`; g.beginPath(); g.arc(x, y, m.s, 0, TAU); g.fill(); }
    g.restore();
  },

  spot(g, cx, y, w, a = 1) { Decor.spot(g, cx, y, w, a); },

  // ---------- shapes ----------
  // rounded rectangle path. (Named "deco" for older callers; every corner in the game is now rounded.)
  deco(g, x, y, w, h, c) { this.rr(g, x, y, w, h, Math.min(c == null ? 12 : c, w / 2, h / 2)); },
  rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  },
  // a frosted-glass card: soft drop shadow, translucent ink, hairline border, a light catch along the top
  panel(g, x, y, w, h, opt = {}) {
    // a gilded glass card: deep shadow, warm charcoal glass with a fine grain, a gold rim that catches the light
    // from the top left, a faint inner rule like a picture mount, and a bright accent along the top edge
    const r = opt.r || Math.min(18, (opt.c || 16) * 1.1);
    g.save();
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 36; g.shadowOffsetY = 14;
    const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, opt.top || 'rgba(50,41,31,.93)'); f.addColorStop(0.55, 'rgba(26,21,16,.94)'); f.addColorStop(1, opt.bot || 'rgba(12,10,8,.95)');
    g.fillStyle = f; this.rr(g, x, y, w, h, r); g.fill();
    g.restore();
    g.save(); this.rr(g, x, y, w, h, r); g.clip();
    const sh = g.createLinearGradient(0, y, 0, y + Math.min(80, h)); sh.addColorStop(0, 'rgba(255,240,210,.09)'); sh.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = sh; g.fillRect(x, y, w, Math.min(80, h));
    const cg = g.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * 0.7); cg.addColorStop(0, 'rgba(255,200,120,.08)'); cg.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = cg; g.fillRect(x, y, w, h);
    g.globalAlpha = 0.5; g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(this.grain(), 'repeat'); g.fillRect(x, y, w, h);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (opt.accent !== false) { const ac = g.createLinearGradient(x, 0, x + w, 0); ac.addColorStop(0, 'rgba(255,214,120,0)'); ac.addColorStop(0.5, 'rgba(255,224,150,1)'); ac.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = ac; g.fillRect(x + w * 0.15, y, w * 0.7, 2);
      g.globalCompositeOperation = 'lighter'; const ag = g.createRadialGradient(x + w / 2, y, 0, x + w / 2, y, Math.min(140, w * 0.4)); ag.addColorStop(0, 'rgba(255,200,110,.16)'); ag.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = ag; g.fillRect(x, y, w, Math.min(140, h)); }
    g.restore();
    const rim = g.createLinearGradient(x, y, x + w * 0.6, y + h); rim.addColorStop(0, 'rgba(255,228,160,.7)'); rim.addColorStop(0.35, 'rgba(242,196,90,.26)'); rim.addColorStop(0.75, 'rgba(242,196,90,.1)'); rim.addColorStop(1, 'rgba(255,210,130,.3)');
    g.strokeStyle = rim; g.lineWidth = 1.25; this.rr(g, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r); g.stroke();
    if (opt.inner !== false && w > 140 && h > 90) { g.strokeStyle = 'rgba(242,196,90,.1)'; g.lineWidth = 1; this.rr(g, x + 6.5, y + 6.5, w - 13, h - 13, Math.max(4, r - 6)); g.stroke(); }
  },
  // a tile of fine film grain, used on cards and over the whole screen
  grain() {
    if (this._c.grain) return this._c.grain;
    const c = document.createElement('canvas'); c.width = c.height = 128; const b = c.getContext('2d'), d = b.createImageData(128, 128), R = rng(5);
    for (let i = 0; i < d.data.length; i += 4) { const v = 96 + R() * 64; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    b.putImageData(d, 0, 0); return (this._c.grain = c);
  },
  // the final pass over every frame: drifting film grain, a warm light leak and a soft vignette
  post(g, t) {
    if (this.lite) { this.vignette(g, 0.32); return; }   // smoother mode for phones that can't keep up
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.16;
    const q = Math.floor(t * 12), R = rng(q * 13 + 1); g.translate(-R() * 128, -R() * 128);
    g.fillStyle = g.createPattern(this.grain(), 'repeat'); g.fillRect(0, 0, VW + 128, VH + 128); g.restore();
    g.save(); g.globalCompositeOperation = 'lighter';
    const lx = 120 + Math.sin(t * 0.13) * 80, lk = g.createRadialGradient(lx, -40, 0, lx, -40, 420); lk.addColorStop(0, `rgba(255,170,80,${0.07 + 0.02 * Math.sin(t * 0.5)})`); lk.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = lk; g.fillRect(0, 0, VW, VH); g.restore();
    this.vignette(g, 0.32);
  },
  // labels: ALL-CAPS strings are shown in readable title case
  tc(s) { return typeof s === 'string' && /[A-Z]{3}/.test(s) && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s·(\-–])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|In|The|A)\b/g, (m, w, o) => o ? w.toLowerCase() : w) : s; },
  // a small pill tag, e.g. "NEW" or "12 of 147"
  pill(g, cx, cy, label, opt = {}) {
    label = this.tc(label); const size = Math.max(13, opt.size || 13); g.font = `700 ${size}px ${FONT.ui}`; g.letterSpacing = '0.2px';
    const w = g.measureText(label).width + size * 1.8, h = size * 2;
    g.fillStyle = opt.fill || 'rgba(242,196,90,.14)'; this.rr(g, cx - w / 2, cy - h / 2, w, h, h / 2); g.fill();
    if (opt.stroke !== false) { g.strokeStyle = opt.stroke || 'rgba(242,196,90,.45)'; g.lineWidth = 1; g.stroke(); }
    g.fillStyle = opt.color || UI.goldHi; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, cx, cy + 0.5);
    g.letterSpacing = '0px'; return w;
  },
  // small caps label with letter spacing
  kicker(g, s, x, y, size = 11, color = UI.gold, align = 'center', track = 2.4) {
    size = Math.max(13.5, size); s = this.tc(s);
    g.save(); g.letterSpacing = '0.2px'; text(g, s, x, y, size, color === UI.gold ? UI.goldHi : color, align, 700); g.restore();
  },
  // a fine divider: a hairline that fades out at both ends, with a tiny gold diamond
  ornament(g, cx, y, w, a = 1) {
    g.save(); g.globalAlpha *= a;
    const gr = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); gr.addColorStop(0, 'rgba(242,196,90,0)'); gr.addColorStop(0.5, 'rgba(242,196,90,.75)'); gr.addColorStop(1, 'rgba(242,196,90,0)');
    g.fillStyle = gr; g.fillRect(cx - w / 2, y - 0.5, w, 1);
    g.fillStyle = UI.gold; g.beginPath(); g.moveTo(cx, y - 3.5); g.lineTo(cx + 3.5, y); g.lineTo(cx, y + 3.5); g.lineTo(cx - 3.5, y); g.closePath(); g.fill();
    g.restore();
  },
  // ---------- icons: simple line glyphs, drawn at any size ----------
  icon(g, name, cx, cy, s = 18, color = UI.text, lw) {
    g.save(); g.translate(cx, cy); const k = s / 20; g.scale(k, k);
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = lw || 2.2; g.lineCap = 'round'; g.lineJoin = 'round';
    const P = (pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); };
    switch (name) {
      case 'back': P([[4, -8], [-4, 0], [4, 8]]); g.stroke(); break;
      case 'left': P([[3, -7], [-4, 0], [3, 7]]); g.stroke(); break;
      case 'right': P([[-3, -7], [4, 0], [-3, 7]]); g.stroke(); break;
      case 'play': P([[-5, -8], [8, 0], [-5, 8]], true); g.fill(); break;
      case 'close': P([[-6, -6], [6, 6]]); g.stroke(); P([[6, -6], [-6, 6]]); g.stroke(); break;
      case 'sound': case 'mute':
        P([[-9, -3.5], [-4.5, -3.5], [1, -8.5], [1, 8.5], [-4.5, 3.5], [-9, 3.5]], true); g.fill();
        if (name === 'mute') { P([[5, -4], [11, 4]]); g.stroke(); P([[11, -4], [5, 4]]); g.stroke(); }
        else { g.beginPath(); g.arc(2, 0, 5.5, -0.75, 0.75); g.stroke(); g.beginPath(); g.arc(2, 0, 10, -0.75, 0.75); g.stroke(); }
        break;
      case 'gear': {
        g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? 6.8 : 9.2; const a0 = a - TAU / 32, a1 = a + TAU / 32; g.lineTo(Math.cos(a0) * r, Math.sin(a0) * r); g.lineTo(Math.cos(a1) * r, Math.sin(a1) * r); } g.closePath(); g.fill();
        g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, 3.2, 0, TAU); g.fill(); break; }
      case 'grid': for (const [x, y] of [[-8, -8], [1, -8], [-8, 1], [1, 1]]) { this.rr(g, x, y, 7, 7, 1.8); g.fill(); } break;
      case 'book': P([[0, -6], [-4, -8], [-9, -8], [-9, 7], [-4, 7], [0, 9], [4, 7], [9, 7], [9, -8], [4, -8]], true); g.stroke(); P([[0, -6], [0, 9]]); g.stroke(); break;
      case 'sort': P([[-6, -7], [-6, 7]]); g.stroke(); P([[-9.5, 3.5], [-6, 7], [-2.5, 3.5]]); g.stroke(); P([[5, 7], [5, -7]]); g.stroke(); P([[1.5, -3.5], [5, -7], [8.5, -3.5]]); g.stroke(); break;
      case 'lock': this.rr(g, -7, -1, 14, 10, 2.5); g.fill(); g.beginPath(); g.arc(0, -2, 4.6, Math.PI, 0); g.stroke(); P([[-4.6, -2], [-4.6, 0]]); g.stroke(); P([[4.6, -2], [4.6, 0]]); g.stroke(); break;
      case 'search': g.beginPath(); g.arc(-2, -2, 6, 0, TAU); g.stroke(); P([[2.5, 2.5], [8, 8]]); g.stroke(); break;
      case 'wrench': g.beginPath(); g.arc(4, -4, 5, 0, TAU); g.stroke(); P([[0.5, -0.5], [-8, 8]]); g.lineWidth = 3.4; g.stroke(); break;
      case 'star': star(g, 0, 0, 9); break;
      case 'gift': this.rr(g, -8, -2, 16, 10, 1.5); g.stroke(); P([[-9.5, -5], [9.5, -5]]); g.stroke(); P([[0, -5], [0, 8]]); g.stroke(); g.beginPath(); g.ellipse(-3.2, -7.5, 3.2, 2.2, 0.5, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(3.2, -7.5, 3.2, 2.2, -0.5, 0, TAU); g.stroke(); break;
      case 'question': g.beginPath(); g.arc(0, -3.5, 5.5, Math.PI * 1.05, Math.PI * 2.35); g.stroke(); P([[2.2, 1.2], [0, 3.2], [0, 4.6]]); g.stroke(); g.beginPath(); g.arc(0, 8.6, 1.7, 0, TAU); g.fill(); break;
      case 'chart': g.fillRect(-8, 1, 4, 7); g.fillRect(-2, -4, 4, 12); g.fillRect(4, -8, 4, 16); break;
      case 'film': this.rr(g, -9, -7, 18, 14, 3); g.stroke(); P([[-2.5, -3.5], [4, 0], [-2.5, 3.5]], true); g.fill(); break;
      case 'pause': g.fillRect(-6, -7, 4, 14); g.fillRect(2, -7, 4, 14); break;
      case 'restart': g.beginPath(); g.arc(0, 0, 7, -2.4, 1.9); g.stroke(); P([[-6.6, -9], [-5.4, -4], [-0.6, -5.6]]); g.stroke(); break;
    }
    g.restore();
  },

  // gold text: a clean gradient with a soft glow and a shine that sweeps across now and then
  foil(g, s, x, y, size, font = FONT.display, weight = 700, style = '', t = 0, track = 0) {
    if (font === FONT.serif || font === FONT.display) { font = FONT.display; weight = 700; style = ''; }
    const S = HI(), key = [s, size, font, weight, style, track, S].join('|');
    let c = this._c[key];
    if (!c || c.fontGen !== this.fontGen()) {
      c = document.createElement('canvas'); const b = c.getContext('2d'), f = `${style} ${weight} ${size}px ${font}`.trim();
      b.font = f; if (track) b.letterSpacing = track + 'px';
      const w = Math.ceil(b.measureText(s).width + size * 0.8 + Math.abs(track) * s.length), h = Math.ceil(size * 1.7);
      c.width = Math.ceil(w * S); c.height = Math.ceil(h * S); c.w = w; c.h = h; b.scale(S, S); b.font = f; if (track) b.letterSpacing = track + 'px'; b.textAlign = 'center'; b.textBaseline = 'middle';
      b.save(); b.shadowColor = 'rgba(0,0,0,.55)'; b.shadowBlur = size * 0.25; b.shadowOffsetY = size * 0.06; b.fillStyle = '#b07a22'; b.fillText(s, w / 2, h / 2); b.restore();
      const gr = b.createLinearGradient(0, h / 2 - size * 0.5, 0, h / 2 + size * 0.5); gr.addColorStop(0, '#fff4cf'); gr.addColorStop(0.45, '#ffd56e'); gr.addColorStop(1, '#e09a2c');
      b.fillStyle = gr; b.fillText(s, w / 2, h / 2);
      c.fontGen = this.fontGen(); this._c[key] = c;
    }
    g.drawImage(c, x - c.w / 2, y - c.h / 2, c.w, c.h);
    if (t) {   // the shine: a bright band, masked to the letters
      const u = (t * 0.22) % 1.8; if (u < 1) {
        const m = this._c.shineBuf || (this._c.shineBuf = document.createElement('canvas')); if (m.width < c.width || m.height < c.height) { m.width = c.width; m.height = c.height; }
        const b = m.getContext('2d'); b.clearRect(0, 0, m.width, m.height); b.globalCompositeOperation = 'source-over'; b.drawImage(c, 0, 0);
        b.globalCompositeOperation = 'source-in'; const sx = (u * 1.4 - 0.2) * c.width, gr = b.createLinearGradient(sx - 50, 0, sx + 50, c.height * 0.3);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,245,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); b.fillStyle = gr; b.fillRect(0, 0, c.width, c.height);
        g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(m, 0, 0, c.width, c.height, x - c.w / 2, y - c.h / 2, c.w, c.h); g.restore();
      }
    }
    return c.w;
  },
  fontGen() { return document.fonts ? document.fonts.status === 'loaded' ? 2 : 1 : 0; },
  // the game's title lockup
  logo(g, cx, cy, t, s = 1, intro = 99) {
    const E = this.ease, a1 = E.out((intro - 0.1) / 0.6), a2 = E.expo((intro - 0.3) / 0.9), a3 = E.out((intro - 0.8) / 0.6);
    g.save(); g.translate(cx, cy); g.scale(s, s);
    g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(0, 4, 10, 0, 4, 260); gl.addColorStop(0, `rgba(255,190,90,${0.13 * a2})`); gl.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = gl; g.fillRect(-300, -120, 600, 240); g.restore();
    // a soft dark pool behind the words so they read on any picture
    g.save(); const bk = g.createRadialGradient(0, 0, 20, 0, 0, 330); bk.addColorStop(0, `rgba(4,6,12,${0.55 * a1})`); bk.addColorStop(1, 'rgba(4,6,12,0)'); g.scale(1, 0.38); g.fillStyle = bk; g.fillRect(-340, -340, 680, 680); g.restore();
    g.globalAlpha = a1; g.save(); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 8; g.shadowOffsetY = 2; g.letterSpacing = '1px'; text(g, 'Michael Pollack’s', 0, -44 + (1 - a1) * -8, 28, '#ffffff', 'center', 700, 'display'); g.restore();
    g.globalAlpha = clamp(a2, 0, 1); g.save(); g.translate(0, 10 + (1 - a2) * 10); this.foil(g, 'TREASURE HUNT', 0, 0, 66, FONT.display, 700, '', t, 2); g.restore();
    g.globalAlpha = a3; this.ornament(g, 0, 56, 300 * a3 + 1);
    g.restore(); g.globalAlpha = 1;
  },
  // ---------- the one button style ----------
  // main: a warm gold gradient with dark type. Otherwise frosted glass with a hairline edge.
  // Hover lifts and brightens it; a press squashes it a touch. opt.icon puts a glyph before the label.
  button(ui, g, x, y, w, h, label, fn, opt = {}) {
    const P = Game.press, pressed = P && performance.now() - P.at < 180 && Math.abs(P.x - x) < w / 2 + 6 && Math.abs(P.y - y) < h / 2 + 6;
    const hover = Input.lastDevice === 'mouse' && Math.abs(Game.mx - x) < w / 2 && Math.abs(Game.my - y) < h / 2;
    const main = !!opt.main, t = opt.t || 0, r = opt.r != null ? opt.r : Math.min(h / 2, 16), al = opt.alpha == null ? 1 : opt.alpha;
    if (al <= 0) return;
    g.save(); g.globalAlpha *= al; g.translate(x, y + (opt.dy || 0) + (hover && !pressed ? -1.5 : 0));
    const sc = (pressed ? 0.95 : 1) * (opt.pulse ? 1 + 0.018 * Math.sin(t * 2.6) : 1); g.scale(sc, sc);
    // shadow / glow
    g.save(); g.shadowColor = main ? `rgba(242,170,60,${0.38 + (hover ? 0.2 : 0) + (opt.pulse ? 0.12 * Math.sin(t * 2.6) : 0)})` : 'rgba(0,0,0,.45)'; g.shadowBlur = main ? 26 : 16; g.shadowOffsetY = main ? 6 : 6;
    g.fillStyle = main ? '#e9ad3e' : 'rgba(20,16,13,.9)'; this.rr(g, -w / 2, -h / 2, w, h, r); g.fill(); g.restore();
    if (main) {
      const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, hover ? '#ffe7a0' : '#ffdf8a'); f.addColorStop(0.55, '#f5bd4f'); f.addColorStop(1, '#e09a2c');
      g.fillStyle = f; this.rr(g, -w / 2, -h / 2, w, h, r); g.fill();
      g.save(); this.rr(g, -w / 2, -h / 2, w, h, r); g.clip();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-w / 2, -h / 2, w, 1.2);
      const u = (t * 0.3) % 1.6; if (u < 1) { const sx = -w / 2 + u * w * 1.4 - w * 0.2, sg = g.createLinearGradient(sx - 50, 0, sx + 50, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.4)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(-w / 2, -h / 2, w, h); }
      g.restore();
      g.strokeStyle = 'rgba(120,70,10,.35)'; g.lineWidth = 1; this.rr(g, -w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, r); g.stroke();
    } else {
      const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, hover ? 'rgba(78,64,46,.95)' : 'rgba(50,42,33,.92)'); f.addColorStop(1, hover ? 'rgba(36,29,22,.95)' : 'rgba(20,16,13,.94)');
      g.fillStyle = f; this.rr(g, -w / 2, -h / 2, w, h, r); g.fill();
      g.save(); this.rr(g, -w / 2, -h / 2, w, h, r); g.clip(); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(-w / 2, -h / 2, w, 1); g.restore();
      g.strokeStyle = hover ? 'rgba(242,196,90,.7)' : UI.lineHi; g.lineWidth = 1; this.rr(g, -w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, r); g.stroke();
    }
    let size = opt.size || Math.min(20, h * 0.36); const ty = opt.sub ? -h * 0.13 : 0.5, col = main ? '#241505' : UI.text;
    g.font = `700 ${size}px ${FONT.ui}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const icon = opt.icon, after = !!opt.iconAfter, iw = icon ? size * 1.1 + 10 : 0;
    let lw = g.measureText(label).width; const room = w - 28 - iw; if (lw > room) { size = Math.max(10, Math.floor(size * room / lw)); g.font = `700 ${size}px ${FONT.ui}`; lw = g.measureText(label).width; }
    const tx = after ? -iw / 2 : iw / 2;
    if (icon) this.icon(g, icon, after ? tx + lw / 2 + 10 + size * 0.5 : tx - lw / 2 - 10 - size * 0.5, ty, size * 1.05, col);
    g.fillStyle = col; g.fillText(label, tx, ty);
    if (opt.sub) { g.font = `600 ${Math.round(size * 0.46)}px ${FONT.ui}`; g.fillStyle = main ? 'rgba(36,21,5,.68)' : UI.dim; g.fillText(opt.sub, 0, h * 0.24); }
    g.restore();
    if (ui) ui.push({ x: x - w / 2 - 6, y: y - h / 2 - 6, w: w + 12, h: h + 12, fn });
  },
  // a round icon button (arrows, close)
  roundButton(ui, g, x, y, r, icon, fn, opt = {}) {
    const P = Game.press, pressed = P && performance.now() - P.at < 180 && Math.hypot(P.x - x, P.y - y) < r + 8;
    const hover = Input.lastDevice === 'mouse' && Math.hypot(Game.mx - x, Game.my - y) < r;
    const al = opt.alpha == null ? 1 : opt.alpha; if (al <= 0) return;
    g.save(); g.globalAlpha *= al; g.translate(x, y); if (pressed) g.scale(0.92, 0.92);
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = hover ? 'rgba(72,58,40,.95)' : 'rgba(28,23,18,.88)'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore();
    g.strokeStyle = hover ? 'rgba(242,196,90,.75)' : UI.lineHi; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r - 0.5, 0, TAU); g.stroke();
    this.icon(g, icon, icon === 'right' ? 1 : icon === 'left' ? -1 : 0, 0, r * 0.82, opt.color || UI.text, 2.6);
    g.restore();
    if (ui) ui.push({ x: x - r - 10, y: y - r - 10, w: r * 2 + 20, h: r * 2 + 20, fn });
  },
  // between scenes: a quick dip to black with a soft gold sweep and the game's monogram
  wipe(g, k) {   // k: 0 open .. 1 closed. Two dark lacquered doors slide together; their gold edges meet in the middle
    if (k <= 0) return; const e = this.ease.inOut(k), half = 480 * e + 2;
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? 0 : VW - half, edge = side < 0 ? half : VW - half;
      const f = g.createLinearGradient(x0, 0, x0 + half, 0);
      if (side < 0) { f.addColorStop(0, '#07060a'); f.addColorStop(1, '#1d1610'); } else { f.addColorStop(0, '#1d1610'); f.addColorStop(1, '#07060a'); }
      g.fillStyle = f; g.fillRect(x0, 0, half, VH);
      g.fillStyle = 'rgba(242,196,90,.08)'; for (let k2 = 1; k2 < 6; k2++) g.fillRect(edge - side * k2 * 64, 0, 1, VH);
      const gl = g.createLinearGradient(edge - side * 10, 0, edge, 0); gl.addColorStop(0, 'rgba(255,214,130,0)'); gl.addColorStop(1, 'rgba(255,224,150,.9)'); g.fillStyle = gl; g.fillRect(Math.min(edge, edge - side * 10), 0, 10, VH);
      g.save(); g.shadowColor = 'rgba(255,190,90,.8)'; g.shadowBlur = 14; g.fillStyle = '#ffe39a'; g.fillRect(edge - (side < 0 ? 2 : 0), 0, 2, VH); g.restore();
    }
    if (e > 0.7) { const a = (e - 0.7) / 0.3; g.save(); g.globalAlpha = a;
      g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(480, 270, 0, 480, 270, 200); gl.addColorStop(0, 'rgba(255,190,90,.22)'); gl.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = gl; g.fillRect(0, 0, VW, VH); g.restore();
      g.fillStyle = '#0b0906'; g.beginPath(); g.arc(480, 270, 40, 0, TAU); g.fill();
      this.medallion(g, 480, 270, 30); g.restore(); }
  },
  medallion(g, cx, cy, r) {   // the monogram: a gold ring with "TH"
    g.save(); g.translate(cx, cy);
    g.strokeStyle = 'rgba(242,196,90,.85)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(242,196,90,.3)'; g.beginPath(); g.arc(0, 0, r + 6, 0, TAU); g.stroke();
    this.foil(g, 'TH', 0, 1, r * 0.82, FONT.display, 700); g.restore();
  },
  // ---------- small composites used by the menu ----------
  nameplate(g, cx, cy, name, role, a = 1) {
    if (a <= 0) return; g.save(); g.globalAlpha *= a;
    g.font = `700 16px ${FONT.display}`; const w = Math.max(g.measureText(name).width + 44, 160), h = 46;
    this.panel(g, cx - w / 2, cy - h / 2, w, h, { r: 12, accent: false });
    text(g, name, cx, cy - 6, 16, UI.text, 'center', 700, 'display');
    this.kicker(g, role, cx, cy + 12, 8.5, UI.gold, 'center', 2);
    g.restore();
  },
  // a sleek display stand: a lit top surface, a dark satin body and a thin gold rim
  pedestal(g, cx, top, w, h) {
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(cx, top + h, w * 0.6, 12, 0, 0, TAU); g.fill();
    const body = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); body.addColorStop(0, '#05070e'); body.addColorStop(0.35, '#2c2419'); body.addColorStop(0.6, '#1a150f'); body.addColorStop(1, '#04060c');
    g.fillStyle = body; this.rr(g, cx - w * 0.42, top + 8, w * 0.84, h - 8, 6); g.fill();
    const tp = g.createLinearGradient(0, top - 6, 0, top + 12); tp.addColorStop(0, '#3e3326'); tp.addColorStop(1, '#0e0b08');
    g.fillStyle = tp; this.rr(g, cx - w / 2, top, w, 12, 4); g.fill();
    const rim = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); rim.addColorStop(0, 'rgba(242,196,90,.1)'); rim.addColorStop(0.5, 'rgba(255,220,140,.95)'); rim.addColorStop(1, 'rgba(242,196,90,.1)');
    g.fillStyle = rim; g.fillRect(cx - w / 2 + 4, top, w - 8, 1.5);
    g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createLinearGradient(0, top + 12, 0, top + 70); gl.addColorStop(0, 'rgba(255,210,140,.12)'); gl.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = gl; g.fillRect(cx - w * 0.42, top + 12, w * 0.84, 58); g.restore();
  },
  // the glass case over a piece: barely-there edges and a moving reflection
  glass(g, cx, base, w, h, t) {
    const x = cx - w / 2, y = base - h;
    g.save(); g.globalCompositeOperation = 'lighter';
    const r1 = g.createLinearGradient(x, y, x + w, y + h); const u = 0.25 + 0.1 * Math.sin(t * 0.3);
    r1.addColorStop(Math.max(0, u - 0.08), 'rgba(255,255,255,0)'); r1.addColorStop(u, 'rgba(255,255,255,.07)'); r1.addColorStop(Math.min(1, u + 0.05), 'rgba(255,255,255,0)');
    g.fillStyle = r1; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(220,235,255,.14)'; g.lineWidth = 1; this.rr(g, x + 0.5, y + 0.5, w - 1, h - 1, 6); g.stroke();
    g.restore();
  },
  // a museum label card
  label(g, cx, cy, title, kicker) {
    const T = Decor.fitTitle(g, title, 190, 16), n = T.lines.length, h = 32 + n * T.size;
    const w = 214; this.panel(g, cx - w / 2, cy - h / 2, w, h, { r: 12 });
    this.kicker(g, kicker, cx, cy - h / 2 + 15, 8.5, UI.gold, 'center', 2);
    T.lines.forEach((ln, k) => text(g, ln, cx, cy - h / 2 + 26 + T.size * 0.62 + k * T.size, T.size, UI.text, 'center', 700, 'display'));
  },
  // a lower-third caption (story narration)
  caption(g, lines, cx, y, font, size, chars, a = 1) {
    g.save(); g.globalAlpha *= a; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    let left = chars;
    lines.forEach((ln, k) => { const part = ln.slice(0, Math.max(0, left)); left -= ln.length + 1; const yy = y + k * size * 1.3;
      g.fillStyle = 'rgba(0,0,0,.75)'; g.fillText(part, cx + 1, yy + 2); g.fillStyle = CREAM; g.fillText(part, cx, yy); });
    g.restore();
  },
};
Theme.loadFonts();
