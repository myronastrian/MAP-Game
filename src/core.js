// Pollack’s Treasure Hunt — core: constants, helpers, input (gamepad + keyboard + touch), save.
'use strict';
const BUILD_ID = '__BUILD_ID__';
const VW = 960, VH = 540;            // logical view, 16:9 like a 1080p handheld
const PX = 48;                       // pixels per metre (horizontal)
const DEPTH = 0.78;                 // floor foreshortening
const HT = 40;                       // pixels per metre of height

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const wrapAngle = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- Save (on-device, survives reload) ----------
const Save = {
  key: 'openingRounds.v1',
  data: null,
  load() {
    try { this.data = JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { this.data = {}; }
    this.data.exhibits = this.data.exhibits || {};
    if (this.data.muted === undefined) this.data.muted = false;
    return this.data;
  },
  write() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) {} },
  exhibit(id) { return this.data.exhibits[id] || (this.data.exhibits[id] = { status: 'untouched' }); },
};

// ---------- Input ----------
// Actions: move vector (x,y), a, b, x (hint), y (field notes), start, select (sound)
const Input = {
  keys: new Set(),
  pressed: new Set(),      // edge-triggered this frame
  prevPad: {},
  touch: { x: 0, y: 0, buttons: new Set(), prev: new Set() },
  move: { x: 0, y: 0 },
  lastDevice: 'keyboard',
  anyPressedEver: false,
  map: {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Enter: 'a', Space: 'a', KeyZ: 'a', KeyE: 'a',
    Escape: 'b', Backspace: 'b', KeyX: 'b', KeyQ: 'b',
    KeyH: 'x', KeyC: 'x',
    Tab: 'y', KeyN: 'y', KeyF: 'y',
    KeyM: 'select', KeyP: 'start',
  },
  init() {
    addEventListener('keydown', e => {
      const act = this.map[e.code]; if (!act) return;
      e.preventDefault();
      if (!this.keys.has(act)) this.pressed.add(act);
      this.keys.add(act); this.lastDevice = 'keyboard'; this.anyPressedEver = true;
    });
    addEventListener('keyup', e => { const act = this.map[e.code]; if (act) this.keys.delete(act); });
    addEventListener('blur', () => this.keys.clear());
  },
  held(act) {
    return this.keys.has(act) || !!this.prevPad[act] || this.touch.buttons.has(act);
  },
  hit(act) { return this.pressed.has(act); },
  poll() {
    // gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const now = {};
    let ax = 0, ay = 0;
    for (const p of pads) {
      if (!p) continue;
      const b = i => p.buttons[i] && p.buttons[i].pressed;
      now.a = now.a || b(0); now.b = now.b || b(1); now.x = now.x || b(2); now.y = now.y || b(3);
      now.select = now.select || b(8); now.start = now.start || b(9);
      now.up = now.up || b(12); now.down = now.down || b(13); now.left = now.left || b(14); now.right = now.right || b(15);
      const sx = p.axes[0] || 0, sy = p.axes[1] || 0;
      if (Math.hypot(sx, sy) > 0.22) { ax = sx; ay = sy; }
    }
    for (const k in now) if (now[k] && !this.prevPad[k]) { this.pressed.add(k); this.lastDevice = 'pad'; this.anyPressedEver = true; }
    if (Math.hypot(ax, ay) > 0.22) { this.lastDevice = 'pad'; this.anyPressedEver = true; }
    this.prevPad = now;
    // touch edges
    for (const k of this.touch.buttons) if (!this.touch.prev.has(k)) this.pressed.add(k);
    this.touch.prev = new Set(this.touch.buttons);

    let mx = 0, my = 0;
    if (this.held('left')) mx -= 1; if (this.held('right')) mx += 1;
    if (this.held('up')) my -= 1; if (this.held('down')) my += 1;
    if (mx || my) { const l = Math.hypot(mx, my); mx /= l; my /= l; }
    if (Math.hypot(ax, ay) > 0.22) {
      // radial deadzone, rescale
      const m = Math.hypot(ax, ay), s = clamp((m - 0.22) / 0.7, 0, 1) / m; mx = ax * s; my = ay * s;
    }
    if (Math.hypot(this.touch.x, this.touch.y) > 0.15) { mx = this.touch.x; my = this.touch.y; }
    this.move.x = mx; this.move.y = my;
  },
  endFrame() { this.pressed.clear(); },
};

// d-pad edge with repeat for menus / nudging
function makeRepeater() {
  const st = {};
  return (dir, dt, first = 0.32, rep = 0.09) => {
    const h = Input.held(dir) || (dir === 'left' && Input.move.x < -0.6) || (dir === 'right' && Input.move.x > 0.6) ||
      (dir === 'up' && Input.move.y < -0.6) || (dir === 'down' && Input.move.y > 0.6);
    if (!h) { st[dir] = -1; return false; }
    if (st[dir] === undefined || st[dir] < 0) { st[dir] = first; return true; }
    st[dir] -= dt; if (st[dir] <= 0) { st[dir] = rep; return true; } return false;
  };
}

// ---------- Drawing helpers ----------
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function brassGrad(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#f6dc8c'); gr.addColorStop(0.35, '#c99a3b'); gr.addColorStop(0.6, '#8a6420'); gr.addColorStop(1, '#e8c66d');
  return gr;
}
function steelGrad(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#d9dde0'); gr.addColorStop(0.45, '#8c949b'); gr.addColorStop(1, '#4a5056');
  return gr;
}
function text(g, s, x, y, size, color, align = 'left', weight = 600, font = 'ui') {
  const fam = font === 'serif' ? FONT.book : font === 'display' ? FONT.serif : font === 'deco' ? FONT.deco : font === 'script' ? FONT.script : FONT.ui;
  g.font = `${weight} ${size}px ${fam}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
}
// Draw a controller button glyph: A (green-ish), B etc.
function btnGlyph(g, label, x, y, r = 13) {
  const col = { A: '#5f9e5a', B: '#b8503f', X: '#4a73b0', Y: '#c9a43a' }[label] || '#666';
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x, y + 2, r, 0, TAU); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.stroke();
  text(g, label, x, y + 1, r * 1.15, '#fff', 'center', 800);
}
function keyHintLabel(label) {
  if (Input.lastDevice === 'pad' || IS_TOUCH) return null;
  return { A: 'Enter', B: 'Esc', X: 'H', Y: 'N' }[label];
}
// Prompt like "(A) Inspect"
function prompt(g, label, words, x, y, align = 'left') {
  const k = keyHintLabel(label);
  g.font = '700 20px "Inter", system-ui, sans-serif';
  const tw = g.measureText(words).width;
  const kw = k ? (g.font = '700 14px system-ui', g.measureText(k).width + 14) : 26;
  const w = kw + 10 + tw + 24, h = 40;
  let x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  g.fillStyle = 'rgba(20,16,12,.78)'; roundRect(g, x0, y - h / 2, w, h, 20); g.fill();
  if (k) {
    g.fillStyle = '#efe6d2'; roundRect(g, x0 + 10, y - 12, kw, 24, 6); g.fill();
    text(g, k, x0 + 10 + kw / 2, y, 14, '#2a2118', 'center', 700);
  } else btnGlyph(g, label, x0 + 10 + 13, y, 13);
  text(g, words, x0 + 10 + kw + 10, y + 1, 20, '#f6efe0', 'left', 700);
  return w;
}
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
// device pixels per game pixel, so cached drawings (boards, gold titles) are made at the screen's real sharpness
const HI = () => typeof Game !== 'undefined' && Game.dpr ? clamp(Math.ceil(Game.dpr * Game.scale * 4) / 4, 1.5, 3) : 2;

// ---------- Photo assets (bundled next to the page; cached for offline by the service worker) ----------
const Assets = {
  cache: {},
  img(path) {
    let im = this.cache[path];
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = path; this.cache[path] = im; }
    return im.complete && im.naturalWidth ? im : null;
  },
  preload(paths) { paths.forEach(p => this.img(p)); },
};
