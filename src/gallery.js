// Opening Rounds — the main gallery: layout (from Nick's two photos), rendering, collision, routing.
'use strict';
const ROOM = { W: 24, D: 40.2, WALL_H: 2.9 };
// The photographed gallery fills y 0..17. South of it (ASSUMED: not in Nick's photos) is the Baranger hall:
// rows of lit jewelry-window vitrines holding every Baranger on pollackmuseum.com, entered from the street door.
const PART = { y0: 17, y1: 17.4, gap0: 8.6, gap1: 15.4 };
const DOOR = { x0: 10.7, x1: 13.3 };
const SLOTS = 4, CASE_W = 4.0, CASE_D = 0.8;
const CASE_COLS = [3.0, 7.6, 16.4, 21.0];

// Exhibits Michael can walk up to: one per Baranger (slot in a vitrine).
const EXHIBITS = [];

const Gallery = {
  objects: [], blockers: [], interactives: [], cases: [], floor: null, grid: null, t: 0,
  build() {
    const O = this.objects = [], B = this.blockers = [], I = this.interactives = [], C = this.cases = [];
    const box = (o) => { O.push(o); if (o.solid !== false) B.push(o); return o; };
    // back-wall pillar with arched niche, framed picture, carved chair
    box({ kind: 'pillar', x0: 10.9, x1: 13.1, y0: 0, y1: 1.3, h: ROOM.WALL_H });
    box({ kind: 'chair', x0: 11.45, x1: 12.55, y0: 1.3, y1: 1.95, h: 1.55 });
    // central ocean-liner case on a dark wood table
    box({ kind: 'linerTable', x0: 9.9, x1: 14.1, y0: 4.6, y1: 6.5, h: 0.82 });
    // long glass cabinet runs, left and right of centre, front to back (as in the photos)
    const run = (x0, x1, ys, seed) => ys.forEach((yy, i) => box({ kind: 'cabinet', x0, x1, y0: yy, y1: yy + 2.25, h: 2.05, seed: seed + i }));
    run(6.0, 6.95, [1.2, 3.5, 5.8, 8.1], 11);
    run(17.05, 18.0, [1.2, 3.5, 5.8, 8.1], 31);
    // wall shelving niches (left and right walls), shown as shallow white arched bays with figures
    for (let i = 0; i < 4; i++) {
      box({ kind: 'niche', side: -1, x0: 0, x1: 0.75, y0: 1.0 + i * 3.2, y1: 3.8 + i * 3.2, h: 2.4, seed: 70 + i });
      box({ kind: 'niche', side: 1, x0: 23.25, x1: 24, y0: 1.0 + i * 3.2, y1: 3.8 + i * 3.2, h: 2.4, seed: 90 + i });
    }
    // freestanding figures (positions approximate from the photos); photo = cut out of Nick's gallery photos
    const fig = (type, x, y, h, w = 0.55, photo, flip) => box({ kind: 'figure', type, x0: x - w / 2, x1: x + w / 2, y0: y - 0.25, y1: y + 0.25, h, cx: x, cy: y, photo, flip });
    fig('bear', 4.8, 7.0, 1.75, 0.8);          // Hamm's bear
    fig('majorette', 5.0, 12.4, 1.75, 0.55, 'majorette', true);
    fig('parrot', 8.3, 6.2, 1.55);
    fig('unclesam', 15.8, 7.8, 1.85);
    fig('majorette', 19.2, 12.6, 1.75, 0.55, 'majorette');
    fig('dogs', 8.4, 11.0, 1.75, 1.1, 'dogs');        // Dog & Sons group on its base
    fig('soldier', 16.0, 10.8, 2.05, 0.6, 'soldier');
    // partition between the gallery and the Baranger hall, with a wide opening
    box({ kind: 'partition', x0: 0.8, x1: PART.gap0, y0: PART.y0, y1: PART.y1, h: ROOM.WALL_H, side: -1 });
    box({ kind: 'partition', x0: PART.gap1, x1: ROOM.W - 0.8, y0: PART.y0, y1: PART.y1, h: ROOM.WALL_H, side: 1 });
    // Baranger vitrines: themed, in rows, fronts toward the visitor
    let k = 0, row = 0;
    while (k < BARANGERS.length) {
      for (const cx of CASE_COLS) {
        if (k >= BARANGERS.length) break;
        const y0 = 18.6 + row * 2.05;
        const o = box({ kind: 'vitrine', x0: cx - CASE_W / 2, x1: cx + CASE_W / 2, y0, y1: y0 + CASE_D, h: 0.6, boxH: 0.95, items: [], idx: C.length });
        for (let s = 0; s < SLOTS && k < BARANGERS.length; s++, k++) {
          const b = BARANGERS[k], sx = o.x0 + (s + 0.5) * CASE_W / SLOTS;
          const ex = { id: 'b' + b.id, b, name: b.t, obj: o, slot: s, sx, stand: { x: sx, y: o.y1 + 0.55, yaw: -Math.PI / 2 }, playable: b.t === 'Casey Jones' };
          o.items.push(ex); EXHIBITS.push(ex); I.push({ obj: o, ex });
        }
        C.push(o);
      }
      row++;
    }
    this.makeFloor(); this.makeGrid();
    // pre-render cabinet contents once
    for (const o of O) if (o.kind === 'cabinet' || o.kind === 'niche') o.tex = makeShelfTexture(o);
  },
  collides(x, y, r) {
    if (x < 0.8 + r || x > ROOM.W - 0.8 - r || y < 1.2 + r) return true;
    if (y > ROOM.D - r) { if (x < DOOR.x0 + r || x > DOOR.x1 - r) return true; if (y > ROOM.D + 0.6) return true; }
    for (const b of this.blockers) {
      const nx = clamp(x, b.x0, b.x1), ny = clamp(y, b.y0, b.y1);
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
    }
    return false;
  },
  // push a circle out of obstacles (slides along edges and rounds corners instead of sticking)
  resolve(x, y, r) {
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (const b of this.blockers) {
        const nx = clamp(x, b.x0, b.x1), ny = clamp(y, b.y0, b.y1);
        const dx = x - nx, dy = y - ny, d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; x += dx * k; y += dy * k; }
          else { // centre inside box: push out the shortest way
            const opts = [[b.x0 - r - x, 0], [b.x1 + r - x, 0], [0, b.y0 - r - y], [0, b.y1 + r - y]].sort((a, c) => Math.hypot(...a) - Math.hypot(...c));
            x += opts[0][0]; y += opts[0][1];
          }
          moved = true;
        }
      }
      // walls
      x = clamp(x, 0.8 + r, ROOM.W - 0.8 - r); y = Math.max(y, 1.2 + r);
      if (y > ROOM.D - r && (x < DOOR.x0 + r || x > DOOR.x1 - r)) y = ROOM.D - r;
      y = Math.min(y, ROOM.D + 0.5);
      if (!moved) break;
    }
    return [x, y];
  },
  // ---------- routing (A* on a 0.25 m grid, then string-pulled) ----------
  makeGrid() {
    const C = 0.25, gw = Math.ceil(ROOM.W / C), gh = Math.ceil((ROOM.D + 0.5) / C);
    const g = new Uint8Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g[j * gw + i] = this.collides((i + 0.5) * C, (j + 0.5) * C, Michael.r + 0.04) ? 1 : 0;
    this.grid = { C, gw, gh, g };
  },
  clear(ax, ay, bx, by) {   // straight segment free?
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.1);
    for (let i = 1; i <= n; i++) { const t = i / n; if (this.collides(lerp(ax, bx, t), lerp(ay, by, t), Michael.r + 0.02)) return false; }
    return true;
  },
  nearestFree(x, y) {
    const { C, gw, gh, g } = this.grid;
    let best = null, bd = 1e9;
    const ci = Math.floor(x / C), cj = Math.floor(y / C);
    for (let r = 0; r < 24 && !best; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= gw || j >= gh || g[j * gw + i]) continue;
      const px = (i + 0.5) * C, py = (j + 0.5) * C, d = (px - x) ** 2 + (py - y) ** 2;
      if (d < bd) { bd = d; best = [px, py]; }
    }
    return best;
  },
  route(sx, sy, tx, ty) {
    const { C, gw, gh, g } = this.grid;
    const t0 = this.collides(tx, ty, Michael.r + 0.04) ? this.nearestFree(tx, ty) : [tx, ty];
    if (!t0) return null; [tx, ty] = t0;
    if (this.clear(sx, sy, tx, ty)) return [[tx, ty]];
    const idx = (i, j) => j * gw + i;
    const si = clamp(Math.floor(sx / C), 0, gw - 1), sj = clamp(Math.floor(sy / C), 0, gh - 1);
    const ti = clamp(Math.floor(tx / C), 0, gw - 1), tj = clamp(Math.floor(ty / C), 0, gh - 1);
    const N = gw * gh, gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [[0, idx(si, sj)]]; gs[idx(si, sj)] = 0;
    const H = (i, j) => Math.hypot(i - ti, j - tj);
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let found = false;
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [, cur] = open.splice(bi, 1)[0];
      if (closed[cur]) continue; closed[cur] = 1;
      const ci = cur % gw, cj = (cur - ci) / gw;
      if (ci === ti && cj === tj) { found = true; break; }
      for (const [di, dj, c] of dirs) {
        const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= gw || nj >= gh) continue;
        const n = idx(ni, nj); if (g[n] && !(ni === ti && nj === tj)) continue;
        if (di && dj && (g[idx(ci + di, cj)] || g[idx(ci, cj + dj)])) continue;
        const ng = gs[cur] + c; if (ng < gs[n]) { gs[n] = ng; from[n] = cur; open.push([ng + H(ni, nj), n]); }
      }
    }
    if (!found) return null;
    const pts = []; let c = idx(ti, tj);
    while (c !== -1) { const i = c % gw, j = (c - i) / gw; pts.push([(i + 0.5) * C, (j + 0.5) * C]); c = from[c]; }
    pts.reverse(); pts[pts.length - 1] = [tx, ty];
    // string pulling
    const out = []; let ax = sx, ay = sy, k = 0;
    while (k < pts.length) {
      let far = k; for (let m = pts.length - 1; m > k; m--) if (this.clear(ax, ay, pts[m][0], pts[m][1])) { far = m; break; }
      out.push(pts[far]); [ax, ay] = pts[far]; k = far + 1;
    }
    return out;
  },

  // ---------- floor: polished stone in the gallery, deep patterned carpet in the Baranger hall ----------
  makeFloor() {
    const s = 2;
    const w = Math.ceil(ROOM.W * PX), h = Math.ceil((ROOM.D + 1) * PX * DEPTH), Y = v => v * PX * DEPTH;
    const c = document.createElement('canvas'); c.width = w * s; c.height = h * s;
    const g = c.getContext('2d'); g.scale(s, s);
    const noise = (sz, amt, seed, tint = [1, 1, 0.9]) => {   // small tileable grain pattern
      const t = document.createElement('canvas'); t.width = t.height = sz; const tg = t.getContext('2d');
      const im = tg.createImageData(sz, sz), d = im.data, R = rng(seed);
      for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * amt; d[i] = 128 + n * tint[0]; d[i + 1] = 128 + n * tint[1]; d[i + 2] = 128 + n * tint[2]; d[i + 3] = 255; }
      tg.putImageData(im, 0, 0); return g.createPattern(t, 'repeat');
    };
    const gy = Y(PART.y0);
    // --- gallery: large light porcelain tiles, each slightly different, with a soft polish
    g.fillStyle = '#e4dfd6'; g.fillRect(0, 0, w, gy);
    const R = rng(11), T = 0.6;
    for (let ty = 0; ty < PART.y0; ty += T) for (let tx = 0; tx < ROOM.W; tx += T) {
      const v = (R() - 0.5) * 10; g.fillStyle = `rgb(${226 + v},${221 + v},${212 + v * 0.8})`;
      g.fillRect(tx * PX, Y(ty), T * PX, Y(T));
      if (R() < 0.35) { g.strokeStyle = `rgba(150,140,125,${0.05 + R() * 0.05})`; g.lineWidth = 0.6; g.beginPath(); const x0 = tx * PX + R() * T * PX, y0 = Y(ty) + R() * Y(T); g.moveTo(x0, y0); g.bezierCurveTo(x0 + 8, y0 + 3, x0 + 12, y0 - 4, x0 + 22 * R(), y0 + 6 * R()); g.stroke(); }
    }
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.35; g.fillStyle = noise(128, 18, 5); g.fillRect(0, 0, w, gy); g.restore();
    g.strokeStyle = 'rgba(140,128,110,.28)'; g.lineWidth = 0.7;
    for (let tx = 0; tx <= ROOM.W; tx += T) { g.beginPath(); g.moveTo(tx * PX, 0); g.lineTo(tx * PX, gy); g.stroke(); }
    for (let ty = 0; ty <= PART.y0; ty += T) { g.beginPath(); g.moveTo(0, Y(ty)); g.lineTo(w, Y(ty)); g.stroke(); }
    // ceiling light panels reflected in the polish + their pools of light
    for (const lx of [4.5, 9, 15, 19.5]) for (const ly of [3, 7.5, 12, 15.5]) {
      const X = lx * PX, YY = Y(ly), r = 3.2 * PX;
      const gr = g.createRadialGradient(X, YY, 0, X, YY, r); gr.addColorStop(0, 'rgba(255,252,242,.34)'); gr.addColorStop(1, 'rgba(255,252,242,0)');
      g.fillStyle = gr; g.fillRect(X - r, YY - r, r * 2, r * 2);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.save(); g.filter = 'blur(3px)'; g.fillRect(X - 26, YY - 9, 52, 18); g.restore();
    }
    // a soft scuffed path where visitors walk most
    const wear = (pts, wd, col) => {
      g.save(); g.strokeStyle = col; g.lineWidth = wd * PX; g.lineCap = 'round'; g.lineJoin = 'round';
      g.filter = 'blur(10px)'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * PX, Y(y)) : g.moveTo(x * PX, Y(y))); g.stroke(); g.restore();
    };
    wear([[12, 17], [12, 12], [12, 8.2]], 1.6, 'rgba(120,104,84,.06)');
    wear([[8.6, 8], [8.6, 3], [15.4, 3], [15.4, 8], [8.6, 8]], 1.0, 'rgba(120,104,84,.05)');
    // --- Baranger hall: deep wine carpet with a small damask repeat and a gold border
    const hy = Y(PART.y1), hh = h - hy;
    g.fillStyle = '#5a1b20'; g.fillRect(0, hy, w, hh);
    const dam = document.createElement('canvas'); dam.width = 40; dam.height = 32; const dg = dam.getContext('2d');
    dg.strokeStyle = 'rgba(214,160,92,.16)'; dg.lineWidth = 1.2;
    dg.beginPath(); dg.ellipse(20, 16, 9, 6, 0, 0, TAU); dg.stroke();
    dg.beginPath(); dg.moveTo(20, 6); dg.lineTo(24, 16); dg.lineTo(20, 26); dg.lineTo(16, 16); dg.closePath(); dg.stroke();
    dg.fillStyle = 'rgba(214,160,92,.18)'; for (const [px, py] of [[0, 0], [40, 0], [0, 32], [40, 32]]) { dg.beginPath(); dg.arc(px, py, 2.2, 0, TAU); dg.fill(); }
    g.fillStyle = g.createPattern(dam, 'repeat'); g.fillRect(0, hy, w, hh);
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.5; g.fillStyle = noise(96, 40, 9, [1, 0.8, 0.8]); g.fillRect(0, hy, w, hh); g.restore();
    // border
    const bx0 = 1.05 * PX, bx1 = (ROOM.W - 1.05) * PX, by0 = hy + 10, by1 = Y(ROOM.D) - 8;
    g.strokeStyle = '#b8873e'; g.lineWidth = 3; g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
    g.strokeStyle = 'rgba(184,135,62,.6)'; g.lineWidth = 1; g.strokeRect(bx0 + 6, by0 + 5, bx1 - bx0 - 12, by1 - by0 - 10);
    // centre aisle runner: cream and gold, from the street door to the gallery
    const rx0 = 10.25 * PX, rx1 = 13.75 * PX;
    g.fillStyle = '#c9b07a'; g.fillRect(rx0, hy, rx1 - rx0, Y(ROOM.D) - hy);
    g.fillStyle = '#e9dcb8'; g.fillRect(rx0 + 7, hy, rx1 - rx0 - 14, Y(ROOM.D) - hy);
    g.strokeStyle = 'rgba(150,100,40,.45)'; g.lineWidth = 1.2;
    for (let yy = hy + 12; yy < Y(ROOM.D); yy += 26) { const cx = (rx0 + rx1) / 2; g.beginPath(); g.moveTo(cx, yy - 8); g.lineTo(cx + 22, yy); g.lineTo(cx, yy + 8); g.lineTo(cx - 22, yy); g.closePath(); g.stroke(); }
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.4; g.fillStyle = noise(64, 30, 4); g.fillRect(rx0, hy, rx1 - rx0, Y(ROOM.D) - hy); g.restore();
    // the vitrines throw warm light onto the carpet in front of them
    for (const o of this.cases) {
      const X = (o.x0 + o.x1) / 2 * PX, YY = Y(o.y1 + 0.35), r = 2.0 * PX;
      g.save(); g.translate(X, YY); g.scale(1, 0.5);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, 'rgba(255,214,150,.30)'); gr.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    }
    // doorway threshold between the two rooms
    g.fillStyle = '#a99a80'; g.fillRect(PART.gap0 * PX, Y(PART.y0), (PART.gap1 - PART.gap0) * PX, Y(PART.y1 - PART.y0));
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(PART.gap0 * PX, Y(PART.y0), (PART.gap1 - PART.gap0) * PX, 1);
    // baseboard shadow along walls
    const edge = (x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(50,35,22,.38)'); gr.addColorStop(1, 'rgba(50,35,22,0)'); return gr; };
    g.fillStyle = edge(0, Y(1.2), 0, Y(1.2) + 26); g.fillRect(0, Y(1.2), w, 26);
    g.fillStyle = edge(0, hy, 0, hy + 30); g.fillRect(0, hy, w, 30);
    g.fillStyle = edge(0.8 * PX, 0, 0.8 * PX + 24, 0); g.fillRect(0.8 * PX, 0, 24, h);
    g.fillStyle = edge(w - 0.8 * PX, 0, w - 0.8 * PX - 24, 0); g.fillRect(w - 0.8 * PX - 24, 0, 24, h);
    // street-door walk-off mat
    const my = ROOM.D - 1.4;
    g.fillStyle = '#3d3630'; roundRect(g, (DOOR.x0 + 0.1) * PX, Y(my), (DOOR.x1 - DOOR.x0 - 0.2) * PX, Y(1.3), 3); g.fill();
    g.globalAlpha = 0.14; g.strokeStyle = '#fff'; for (let i = 0; i < 18; i++) { const x = (DOOR.x0 + 0.2) * PX + i * 6.3; g.beginPath(); g.moveTo(x, Y(my + 0.1)); g.lineTo(x, Y(my + 1.2)); g.stroke(); } g.globalAlpha = 1;
    // soft contact shadows under every fixture (ambient occlusion)
    for (const o of this.objects) {
      if (o.kind === 'partition') continue;
      const fig = o.kind === 'figure', pad = fig ? 0.12 : 0.2;
      const X0 = (o.x0 - pad) * PX, Y0 = Y(o.y0 - pad * 0.5), X1 = (o.x1 + pad) * PX, Y1 = Y(o.y1 + pad);
      g.save(); g.filter = `blur(${fig ? 3 : 7}px)`; g.fillStyle = 'rgba(40,28,18,.34)';
      if (fig) { g.beginPath(); g.ellipse((X0 + X1) / 2, (Y0 + Y1) / 2, (X1 - X0) / 2, (Y1 - Y0) / 2, 0, 0, TAU); g.fill(); }
      else g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      g.restore();
      g.fillStyle = 'rgba(30,20,12,.35)'; g.fillRect(o.x0 * PX, Y(o.y1) - 1, (o.x1 - o.x0) * PX, 3);   // tight contact line
    }
    this.floor = { c, w, h, s };
  },

  // ---------- rendering ----------
  draw(g, cam) {
    const t = this.t;
    // back wall: white plaster lit from the ceiling, crown moulding, a high shelf of small figures like the photos
    const wallTop = -ROOM.WALL_H * HT, baseY = 1.2 * PX * DEPTH;
    const wg = g.createLinearGradient(0, wallTop + baseY - cam.y, 0, baseY - cam.y);
    wg.addColorStop(0, '#fbf9f4'); wg.addColorStop(0.55, '#f1ede5'); wg.addColorStop(1, '#e3ddd2');
    g.fillStyle = wg; g.fillRect(-cam.x, wallTop + baseY - cam.y, ROOM.W * PX, ROOM.WALL_H * HT);
    g.fillStyle = '#ffffff'; g.fillRect(-cam.x, wallTop + baseY - cam.y, ROOM.W * PX, 6);
    g.fillStyle = 'rgba(120,105,85,.25)'; g.fillRect(-cam.x, wallTop + baseY - cam.y + 6, ROOM.W * PX, 2);
    for (const lx of [4.5, 9, 15, 19.5]) {   // wash of light down the wall under each ceiling panel
      const X = lx * PX - cam.x, gr = g.createRadialGradient(X, wallTop + baseY - cam.y, 4, X, wallTop + baseY - cam.y, 120);
      gr.addColorStop(0, 'rgba(255,250,235,.55)'); gr.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = gr; g.fillRect(X - 120, wallTop + baseY - cam.y, 240, 120);
    }
    g.fillStyle = '#d9d2c5'; g.fillRect(-cam.x, baseY - cam.y - 9, ROOM.W * PX, 9);   // baseboard
    const shelfY = baseY - cam.y - 2.35 * HT;
    g.fillStyle = '#ddd6ca'; g.fillRect(-cam.x + 0.8 * PX, shelfY, ROOM.W * PX - 1.6 * PX, 4);
    g.fillStyle = 'rgba(80,60,40,.18)'; g.fillRect(-cam.x + 0.8 * PX, shelfY + 4, ROOM.W * PX - 1.6 * PX, 5);
    const R = rng(3);
    for (let x = 1.0; x < ROOM.W - 1; x += 0.32 + R() * 0.3) {
      if (x > 10.7 && x < 13.3) continue;
      const hh = 10 + R() * 16, ww = 5 + R() * 7, col = FIG_COLORS[(R() * FIG_COLORS.length) | 0];
      drawTrinket(g, x * PX - cam.x, shelfY, ww, hh, col, R);
    }
    // floor (only the visible part)
    const F = this.floor, sx0 = Math.max(0, cam.x), sy0 = Math.max(0, cam.y), sw = Math.min(F.w - sx0, VW + 4), sh = Math.min(F.h - sy0, VH + 4);
    if (sw > 0 && sh > 0) g.drawImage(F.c, sx0 * F.s, sy0 * F.s, sw * F.s, sh * F.s, sx0 - cam.x, sy0 - cam.y, sw, sh);
    // reflections in the polished gallery floor
    g.save(); g.beginPath(); g.rect(-cam.x, -cam.y, ROOM.W * PX, PART.y0 * PX * DEPTH); g.clip(); g.globalAlpha = 0.11;
    for (const o of this.objects) if (o.kind === 'figure' && o.photo) drawFigure(g, o, cam, t, true);
    if (Michael.y < PART.y0) Michael.draw(g, cam, true);
    g.restore();
    // depth-sorted fixtures + Michael
    const vis = o => { const a = P3(o.x0, o.y1, 0, cam)[1], b = P3(o.x0, o.y0, (o.h || 0) + (o.boxH || 0) + 1.2, cam)[1]; return a > -20 && b < VH + 20; };
    const items = this.objects.filter(vis).map(o => ({ y: o.y1, draw: () => drawObject(g, o, cam, t) }));
    items.push({ y: Michael.y, draw: () => Michael.draw(g, cam) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    this.drawFrontWall(g, cam);
  },
  drawFrontWall(g, cam) {
    const y = ROOM.D * PX * DEPTH - cam.y;
    if (y < VH + 30) {
      g.fillStyle = '#4a2f22'; g.fillRect(-cam.x, y, DOOR.x0 * PX, 16); g.fillRect(DOOR.x1 * PX - cam.x, y, (ROOM.W - DOOR.x1) * PX, 16);
      g.fillStyle = '#2e1d15'; g.fillRect(-cam.x, y + 16, DOOR.x0 * PX, 8); g.fillRect(DOOR.x1 * PX - cam.x, y + 16, (ROOM.W - DOOR.x1) * PX, 8);
      g.fillStyle = brassGrad(g, DOOR.x0 * PX - cam.x, 0, DOOR.x1 * PX - cam.x, 0); g.fillRect(DOOR.x0 * PX - cam.x - 4, y, 4, 24); g.fillRect(DOOR.x1 * PX - cam.x, y, 4, 24);
    }
    // side walls
    g.fillStyle = '#e9e5dc'; g.fillRect(-cam.x, -cam.y - ROOM.WALL_H * HT, 0.05 * PX + 2, ROOM.D * PX * DEPTH + ROOM.WALL_H * HT);
    g.fillStyle = '#e9e5dc'; g.fillRect(ROOM.W * PX - cam.x - 0.05 * PX - 2, -cam.y - ROOM.WALL_H * HT, 0.05 * PX + 2, ROOM.D * PX * DEPTH + ROOM.WALL_H * HT);
  },
};

const FIG_COLORS = ['#c0392b', '#e8d9b5', '#2c3e70', '#f3f0e6', '#d35400', '#1e6b4f', '#f1c40f', '#7d3c98', '#8e5a32', '#2b2b2b', '#e57f9a', '#3c8dbc'];
function drawTrinket(g, x, base, w, h, col, R) {
  const k = (R() * 4) | 0;
  g.fillStyle = col;
  if (k === 0) { roundRect(g, x - w / 2, base - h, w, h, w / 2.5); g.fill(); g.fillStyle = '#f0d9b5'; g.beginPath(); g.arc(x, base - h - w * 0.3, w * 0.35, 0, TAU); g.fill(); }
  else if (k === 1) { g.beginPath(); g.moveTo(x - w / 2, base); g.lineTo(x, base - h); g.lineTo(x + w / 2, base); g.fill(); }
  else if (k === 2) { g.fillRect(x - w / 2, base - h * 0.7, w, h * 0.7); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - w / 2 + 1, base - h * 0.6, w - 2, 2); }
  else { g.beginPath(); g.ellipse(x, base - h * 0.45, w / 2, h * 0.45, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x + 1, base - h * 0.7, 1.4, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x - w / 2 + 1, base - h + 2, 1.2, h * 0.6);
}

// Pre-rendered contents for glass cabinets: shelves crowded with advertising figures, lit from above.
function makeShelfTexture(o) {
  const long = (o.y1 - o.y0) * PX, ht = o.h * HT, s = 2;
  const c = document.createElement('canvas'); c.width = Math.ceil(long * s); c.height = Math.ceil(ht * s);
  const g = c.getContext('2d'); g.scale(s, s);
  const niche = o.kind === 'niche';
  const bg = g.createLinearGradient(0, 0, 0, ht);
  if (niche) { bg.addColorStop(0, '#fbf9f4'); bg.addColorStop(1, '#e4ded2'); } else { bg.addColorStop(0, '#5a5248'); bg.addColorStop(1, '#2d2822'); }
  g.fillStyle = bg; g.fillRect(0, 0, long, ht);
  const R = rng(o.seed * 97 + 5);
  const shelves = niche ? 4 : 5;
  for (let sIdx = 0; sIdx < shelves; sIdx++) {
    const base = ht - 4 - sIdx * (ht - 8) / shelves;
    // glass shelf edge
    g.fillStyle = niche ? 'rgba(160,150,135,.55)' : 'rgba(210,225,225,.55)'; g.fillRect(0, base, long, 1.4);
    let x = 3 + R() * 3;
    while (x < long - 3) {
      const w = 4 + R() * 7, h = Math.min((ht - 8) / shelves - 3, 7 + R() * 15);
      drawTrinket(g, x + w / 2, base, w, h, FIG_COLORS[(R() * FIG_COLORS.length) | 0], R);
      x += w + 1 + R() * 3;
    }
    // shelf down-light
    const lg = g.createLinearGradient(0, base - (ht - 8) / shelves, 0, base);
    lg.addColorStop(0, niche ? 'rgba(255,255,255,.0)' : 'rgba(255,240,210,.18)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.fillRect(0, base - (ht - 8) / shelves, long, (ht - 8) / shelves);
  }
  if (niche) { // arch tops
    g.fillStyle = '#f4f1ea';
    const bays = Math.max(1, Math.round(long / 46)), bw = long / bays;
    for (let i = 0; i < bays; i++) { g.beginPath(); g.moveTo(i * bw, 0); g.lineTo(i * bw, 14); g.arc(i * bw + bw / 2, 14, bw / 2 - 2, Math.PI, 0); g.lineTo((i + 1) * bw, 0); g.fill(); g.fillRect(i * bw, 0, 3, ht); }
  }
  return c;
}

// project a world point with gentle perspective "lean" for tall things away from the camera centre
const LEAN = 0.05;
function P3(x, y, z, cam) { return [x * PX + (x - cam.cx()) * PX * z * LEAN - cam.x, y * PX * DEPTH - z * HT - cam.y]; }
function quad(g, a, b, c, d) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); }
// affine-map an image onto the parallelogram (o, ox, oy)
function mapImage(g, img, o, px, py, sw = img.width) {
  g.save();
  g.transform((px[0] - o[0]) / sw, (px[1] - o[1]) / sw, (py[0] - o[0]) / img.height, (py[1] - o[1]) / img.height, o[0], o[1]);
  g.drawImage(img, 0, 0, sw, img.height, 0, 0, sw, img.height); g.restore();
}

function drawBoxShell(g, o, cam, cols) {
  const { x0, x1, y0, y1, h } = o;
  const sideX = (x0 + x1) / 2 < cam.cx() ? x1 : x0;
  const top = [P3(x0, y0, h, cam), P3(x1, y0, h, cam), P3(x1, y1, h, cam), P3(x0, y1, h, cam)];
  const front = [P3(x0, y1, 0, cam), P3(x1, y1, 0, cam), P3(x1, y1, h, cam), P3(x0, y1, h, cam)];
  const side = [P3(sideX, y0, 0, cam), P3(sideX, y1, 0, cam), P3(sideX, y1, h, cam), P3(sideX, y0, h, cam)];
  return { top, front, side, sideX };
}

function drawObject(g, o, cam, t) {
  const S = drawBoxShell(g, o, cam);
  switch (o.kind) {
    case 'cabinet': return drawCabinet(g, o, S, cam);
    case 'niche': return drawNiche(g, o, S, cam);
    case 'pillar': return drawPillar(g, o, S, cam);
    case 'chair': return drawChair(g, o, S, cam);
    case 'linerTable': return drawLiner(g, o, S, cam, t);
    case 'figure': return drawFigure(g, o, cam, t);
    case 'baranger': return drawBaranger(g, o, cam, t);
    case 'vitrine': return drawVitrine(g, o, S, cam, t);
    case 'partition': return drawPartition(g, o, S, cam);
  }
}

function glassStreaks(g, poly, a = 0.18) {
  g.save(); quad(g, ...poly); g.clip();
  const minX = Math.min(...poly.map(p => p[0])), maxX = Math.max(...poly.map(p => p[0])), minY = Math.min(...poly.map(p => p[1])), maxY = Math.max(...poly.map(p => p[1]));
  g.strokeStyle = `rgba(255,255,255,${a})`;
  for (let x = minX - 40; x < maxX; x += 23) { g.lineWidth = 3 + ((x * 7) % 5); g.beginPath(); g.moveTo(x, maxY); g.lineTo(x + (maxY - minY) * 0.6, minY); g.stroke(); }
  g.restore();
}
function chromeEdges(g, poly, col = 'rgba(225,230,232,.95)', w = 1.6) {
  g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; quad(g, ...poly); g.stroke();
}

function drawCabinet(g, o, S, cam) {
  // side (the long glass face toward the aisle centre) — contents visible through glass
  const sd = S.side;
  g.save(); quad(g, ...sd); g.clip();
  // side face: map texture so its left = back (y0) and right = front (y1)
  mapImage(g, o.tex, sd[3], sd[2], sd[0]);
  g.fillStyle = 'rgba(30,40,45,.12)'; quad(g, ...sd); g.fill();
  g.restore();
  glassStreaks(g, sd, 0.13); chromeEdges(g, sd);
  // vertical chrome posts along the long face every section
  // front (end) face
  const fr = S.front;
  g.save(); quad(g, ...fr); g.clip();
  g.fillStyle = '#3a342d'; quad(g, ...fr); g.fill();
  const ew = o.x1 - o.x0;
  mapImage(g, o.tex, fr[3], fr[2], fr[0], Math.min(o.tex.width, o.tex.width * ew / (o.y1 - o.y0) * 1.3));
  g.restore();
  glassStreaks(g, fr, 0.2); chromeEdges(g, fr);
  // base plinth (black) on both visible faces
  const b = 0.12;
  g.fillStyle = '#1d1a17';
  quad(g, P3(o.x0, o.y1, 0, cam), P3(o.x1, o.y1, 0, cam), P3(o.x1, o.y1, b, cam), P3(o.x0, o.y1, b, cam)); g.fill();
  quad(g, P3(S.sideX, o.y0, 0, cam), P3(S.sideX, o.y1, 0, cam), P3(S.sideX, o.y1, b, cam), P3(S.sideX, o.y0, b, cam)); g.fill();
  // top: glass lid with light from the cabinet lamp
  g.fillStyle = 'rgba(205,215,212,.55)'; quad(g, ...S.top); g.fill();
  g.fillStyle = 'rgba(255,246,220,.35)'; quad(g, ...S.top); g.fill();
  chromeEdges(g, S.top, 'rgba(240,242,244,1)', 1.8);
}
function drawNiche(g, o, S, cam) {
  // wall bay: we see its inside face (toward room centre)
  const sd = S.side;
  g.save(); quad(g, ...sd); g.clip(); mapImage(g, o.tex, sd[3], sd[2], sd[0]); g.restore();
  g.fillStyle = '#efebe3'; quad(g, ...S.front); g.fill();
  g.fillStyle = '#f7f5f0'; quad(g, ...S.top); g.fill();
  g.strokeStyle = 'rgba(150,140,125,.5)'; g.lineWidth = 1; quad(g, ...S.top); g.stroke();
}
function drawPillar(g, o, S, cam) {
  g.fillStyle = '#e9e5dd'; quad(g, ...S.side); g.fill();
  g.fillStyle = '#f6f4ef'; quad(g, ...S.front); g.fill();
  g.fillStyle = '#ffffff'; quad(g, ...S.top); g.fill();
  const [bl, br, tr, tl] = S.front;
  const w = br[0] - bl[0], cx = (bl[0] + br[0]) / 2;
  // arched niche near the top holding the clown figure
  const ny = tl[1] + 14, nw = w * 0.5, nh = 74;
  g.fillStyle = '#e2ddd2'; g.beginPath(); g.moveTo(cx - nw / 2, ny + nh); g.lineTo(cx - nw / 2, ny + nw / 2); g.arc(cx, ny + nw / 2, nw / 2, Math.PI, 0); g.lineTo(cx + nw / 2, ny + nh); g.fill();
  // clown figure (red suit) — the real one, cut from Nick's photo
  const clown = Assets.img('assets/fig/clown.webp');
  if (clown) { const ch = nh - 8, cw = ch * clown.width / clown.height; g.drawImage(clown, cx - cw / 2, ny + nh - 4 - ch, cw, ch); }
  else {
  g.fillStyle = '#c0392b'; roundRect(g, cx - 8, ny + 30, 16, 30, 5); g.fill(); g.fillRect(cx - 14, ny + 34, 28, 5);
  g.fillStyle = '#f4e3cf'; g.beginPath(); g.arc(cx, ny + 24, 7, 0, TAU); g.fill(); g.fillStyle = '#e74c3c'; g.beginPath(); g.arc(cx, ny + 25, 2, 0, TAU); g.fill();
  }
  g.fillStyle = '#d9b25a'; g.fillRect(cx - 12, ny + nh - 6, 24, 6);
  // framed picture
  const py = ny + nh + 18, pw = w * 0.62, ph = 92;
  g.fillStyle = '#6b4a24'; g.fillRect(cx - pw / 2 - 5, py - 5, pw + 10, ph + 10);
  g.fillStyle = brassGrad(g, cx - pw / 2, py, cx + pw / 2, py + ph); g.fillRect(cx - pw / 2 - 2, py - 2, pw + 4, ph + 4);
  const pg = g.createLinearGradient(0, py, 0, py + ph); pg.addColorStop(0, '#7b6a52'); pg.addColorStop(1, '#3d3226');
  g.fillStyle = pg; g.fillRect(cx - pw / 2, py, pw, ph);
  g.fillStyle = 'rgba(200,180,140,.35)'; g.fillRect(cx - pw / 2 + 6, py + ph * 0.35, pw - 12, ph * 0.5);
  // small brown sign plaque on the pillar's left face like the photo
  g.fillStyle = '#7a4b21'; g.fillRect(bl[0] - 6, py - 18, 40, 12);
}
function drawChair(g, o, S, cam) {
  // carved high-back throne chair in front of the pillar
  const [bl, br] = S.front; const cx = (bl[0] + br[0]) / 2, by = bl[1];
  g.fillStyle = '#4a2a14';
  roundRect(g, cx - 20, by - o.h * HT, 40, o.h * HT - 22, 6); g.fill();
  g.fillStyle = '#6a3d1e'; roundRect(g, cx - 15, by - o.h * HT + 6, 30, o.h * HT - 36, 4); g.fill();
  g.strokeStyle = 'rgba(210,160,90,.5)'; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(cx, by - o.h * HT + 14 + i * 7, 8, 0, Math.PI); g.stroke(); }
  g.fillStyle = '#7b2d26'; g.fillRect(cx - 20, by - 24, 40, 8);    // red seat
  g.fillStyle = '#3a2010'; g.fillRect(cx - 19, by - 16, 4, 16); g.fillRect(cx + 15, by - 16, 4, 16);
}
function drawLiner(g, o, S, cam, t) {
  // dark mahogany table, then a glass case holding the white ocean liner (orientation point)
  const woodTop = g.createLinearGradient(S.top[0][0], S.top[0][1], S.top[2][0], S.top[2][1]);
  woodTop.addColorStop(0, '#5b2d18'); woodTop.addColorStop(1, '#3d1c0e');
  g.fillStyle = '#2f1509'; quad(g, ...S.side); g.fill();
  g.fillStyle = '#4b2312'; quad(g, ...S.front); g.fill();
  // drawer panels
  const [bl, br, tr, tl] = S.front, w = br[0] - bl[0];
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) { const x = tl[0] + 6 + i * (w - 12) / 3; g.strokeRect(x + 2, tl[1] + 5, (w - 12) / 3 - 4, (bl[1] - tl[1]) - 12); }
  g.fillStyle = brassGrad(g, 0, 0, 4, 4); for (let i = 0; i < 3; i++) { const x = tl[0] + 6 + (i + 0.5) * (w - 12) / 3; g.fillRect(x - 3, tl[1] + 12, 6, 2); }
  g.fillStyle = woodTop; quad(g, ...S.top); g.fill();
  g.fillStyle = 'rgba(255,230,200,.12)'; quad(g, S.top[0], S.top[1], lerpP(S.top[1], S.top[2], 0.3), lerpP(S.top[0], S.top[3], 0.3)); g.fill();
  // glass case on the table
  const cx0 = o.x0 + 0.35, cx1 = o.x1 - 0.35, cy0 = o.y0 + 0.4, cy1 = o.y1 - 0.4, z0 = o.h, z1 = o.h + 0.55;
  const cf = [P3(cx0, cy1, z0, cam), P3(cx1, cy1, z0, cam), P3(cx1, cy1, z1, cam), P3(cx0, cy1, z1, cam)];
  const ct = [P3(cx0, cy0, z1, cam), P3(cx1, cy0, z1, cam), P3(cx1, cy1, z1, cam), P3(cx0, cy1, z1, cam)];
  // ship (white hull, red funnels) sitting on blue base
  const sb = P3((cx0 + cx1) / 2, (cy0 + cy1) / 2 + 0.1, z0, cam), L = (cx1 - cx0) * PX * 0.86;
  g.fillStyle = '#2d4b78'; g.fillRect(sb[0] - L / 2 - 4, sb[1] - 3, L + 8, 5);
  g.fillStyle = '#f7f7f4'; g.beginPath(); g.moveTo(sb[0] - L / 2, sb[1] - 4); g.lineTo(sb[0] + L / 2 + 6, sb[1] - 4); g.lineTo(sb[0] + L / 2 - 4, sb[1] - 14); g.lineTo(sb[0] - L / 2 + 6, sb[1] - 14); g.closePath(); g.fill();
  g.fillStyle = '#1d2b44'; g.fillRect(sb[0] - L / 2 + 2, sb[1] - 6, L + 2, 2);
  g.fillStyle = '#eef0f2'; g.fillRect(sb[0] - L * 0.35, sb[1] - 20, L * 0.62, 6); g.fillRect(sb[0] - L * 0.25, sb[1] - 25, L * 0.42, 5);
  g.fillStyle = '#4e86c4'; for (let i = 0; i < 26; i++) g.fillRect(sb[0] - L * 0.42 + i * L * 0.033, sb[1] - 11, 1.5, 1.5);
  g.fillStyle = '#c0392b'; g.fillRect(sb[0] + L * 0.05, sb[1] - 33, 6, 8); g.fillStyle = '#222'; g.fillRect(sb[0] + L * 0.05, sb[1] - 33, 6, 2);
  g.fillStyle = 'rgba(210,225,230,.22)'; quad(g, ...cf); g.fill(); glassStreaks(g, cf, 0.25); chromeEdges(g, cf, 'rgba(235,240,240,.9)', 1.2);
  g.fillStyle = 'rgba(210,225,230,.25)'; quad(g, ...ct); g.fill(); chromeEdges(g, ct, 'rgba(235,240,240,.9)', 1.2);
  // brass plaque
  g.fillStyle = brassGrad(g, 0, 0, 30, 6); const pq = P3((o.x0 + o.x1) / 2, o.y1, o.h * 0.55, cam); g.fillRect(pq[0] - 16, pq[1] - 4, 32, 8);
}
// ---------- Baranger vitrines: walnut cabinet, velvet-lined glass case, every piece lit ----------
function atlasRect(b) {
  const a = b.w / b.h, tw = Math.min(ATLAS.cw - 4, (ATLAS.ch - 4) * a), th = tw / a;
  const cx = (b.a % ATLAS.cols) * ATLAS.cw, cy = Math.floor(b.a / ATLAS.cols) * ATLAS.ch;
  return [cx + (ATLAS.cw - tw) / 2, cy + ATLAS.ch - 2 - th, tw, th];
}
function drawVitrine(g, o, S, cam, t) {
  const { x0, x1, y0, y1, h, boxH } = o, z1 = h + boxH;
  const near = Game.near && Game.near.ex.obj === o ? Game.near.ex : null;
  // cabinet
  g.fillStyle = '#2a170d'; quad(g, ...S.side); g.fill();
  const [bl, br, tr, tl] = S.front;
  const wood = g.createLinearGradient(0, tl[1], 0, bl[1]); wood.addColorStop(0, '#6b3a1d'); wood.addColorStop(0.5, '#4f2913'); wood.addColorStop(1, '#3a1d0d');
  g.fillStyle = wood; quad(g, ...S.front); g.fill();
  g.strokeStyle = 'rgba(255,200,140,.07)'; g.lineWidth = 1;   // grain
  for (let i = 1; i < 7; i++) { const yy = lerp(tl[1], bl[1], i / 7); g.beginPath(); g.moveTo(tl[0] + 2, yy); g.bezierCurveTo(lerp(tl[0], tr[0], 0.3), yy - 1.5, lerp(tl[0], tr[0], 0.7), yy + 1.5, tr[0] - 2, yy); g.stroke(); }
  // raised panel per slot, with a little brass label
  for (let s = 0; s < o.items.length; s++) {
    const a = P3(x0 + (s + 0.08) * CASE_W / SLOTS, y1, h * 0.86, cam), b2 = P3(x0 + (s + 0.92) * CASE_W / SLOTS, y1, h * 0.2, cam);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.2; g.strokeRect(a[0], a[1], b2[0] - a[0], b2[1] - a[1]);
    g.strokeStyle = 'rgba(255,210,160,.12)'; g.strokeRect(a[0] + 1, a[1] + 1, b2[0] - a[0], b2[1] - a[1]);
    const ex = o.items[s], seen = Save.data.seen && Save.data.seen[ex.id], cx = (a[0] + b2[0]) / 2, ly = lerp(a[1], b2[1], 0.35);
    g.fillStyle = brassGrad(g, cx - 12, ly - 3, cx + 12, ly + 3); g.fillRect(cx - 12, ly - 3, 24, 6);
    if (seen) { g.fillStyle = 'rgba(255,236,170,.95)'; star(g, cx, ly + 10, 3.2); }
  }
  g.fillStyle = brassGrad(g, bl[0], 0, br[0], 0); g.fillRect(bl[0], bl[1] - 3, br[0] - bl[0], 3);   // kick strip
  g.fillStyle = brassGrad(g, tl[0], 0, tr[0], 0); g.fillRect(tl[0], tl[1] - 1, tr[0] - tl[0], 3);   // top edge
  // inside the case: velvet back, satin floor
  const ix0 = x0 + 0.04, ix1 = x1 - 0.04, iy0 = y0 + 0.06, iy1 = y1 - 0.03;
  const back = [P3(ix0, iy0, h, cam), P3(ix1, iy0, h, cam), P3(ix1, iy0, z1, cam), P3(ix0, iy0, z1, cam)];
  const vg = g.createLinearGradient(0, back[2][1], 0, back[0][1]); vg.addColorStop(0, '#2a0b10'); vg.addColorStop(0.35, '#5e1620'); vg.addColorStop(1, '#3a0d14');
  g.fillStyle = vg; quad(g, ...back); g.fill();
  const floor = [P3(ix0, iy0, h, cam), P3(ix1, iy0, h, cam), P3(ix1, iy1, h, cam), P3(ix0, iy1, h, cam)];
  g.fillStyle = '#e8dcc4'; quad(g, ...floor); g.fill();
  g.fillStyle = 'rgba(120,80,40,.25)'; quad(g, floor[0], floor[1], lerpP(floor[1], floor[2], 0.35), lerpP(floor[0], floor[3], 0.35)); g.fill();
  // light strip along the top of the case
  const lt = g.createLinearGradient(0, back[3][1], 0, back[3][1] + 26); lt.addColorStop(0, 'rgba(255,236,190,.55)'); lt.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = lt; g.fillRect(back[3][0], back[3][1], back[2][0] - back[3][0], 26);
  // the Barangers
  const atlas = Assets.img('assets/atlas.webp');
  for (let s = 0; s < o.items.length; s++) {
    const ex = o.items[s], b = ex.b, sw = CASE_W / SLOTS;
    const base = P3(ex.sx, (iy0 + iy1) / 2 + 0.08, h, cam);
    const maxW = sw * 0.97 * PX, maxH = boxH * 0.9 * HT, asp = b.w / b.h;
    let dw = maxW, dh = dw / asp; if (dh > maxH) { dh = maxH; dw = dh * asp; }
    // spotlight cone
    const sg = g.createRadialGradient(base[0], base[1] - dh * 0.6, 2, base[0], base[1] - dh * 0.5, dw * 0.75);
    sg.addColorStop(0, ex === near ? 'rgba(255,240,200,.45)' : 'rgba(255,230,180,.22)'); sg.addColorStop(1, 'rgba(255,230,180,0)');
    g.fillStyle = sg; g.fillRect(base[0] - dw, base[1] - dh * 1.3, dw * 2, dh * 1.5);
    g.fillStyle = 'rgba(30,15,8,.35)'; g.beginPath(); g.ellipse(base[0], base[1], dw * 0.5, 3.5, 0, 0, TAU); g.fill();
    if (atlas) { const r = atlasRect(b); g.drawImage(atlas, r[0], r[1], r[2], r[3], base[0] - dw / 2, base[1] - dh, dw, dh); }
    else { g.fillStyle = '#8a6a4a'; g.fillRect(base[0] - dw / 2, base[1] - dh, dw, dh); }
    if (ex === near) { const k = 0.5 + 0.5 * Math.sin(t * 4); g.strokeStyle = `rgba(255,226,150,${0.35 + k * 0.4})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(base[0], base[1], dw * 0.55, 5, 0, 0, TAU); g.stroke(); }
  }
  // glass: side, front, lid
  const sideG = [P3(S.sideX, iy0, h, cam), P3(S.sideX, y1, h, cam), P3(S.sideX, y1, z1, cam), P3(S.sideX, iy0, z1, cam)];
  g.fillStyle = 'rgba(200,225,230,.16)'; quad(g, ...sideG); g.fill();
  const fr = [P3(x0, y1, h, cam), P3(x1, y1, h, cam), P3(x1, y1, z1, cam), P3(x0, y1, z1, cam)];
  g.fillStyle = 'rgba(210,228,232,.07)'; quad(g, ...fr); g.fill();
  g.save(); quad(g, ...fr); g.clip();   // one broad soft reflection band + two thin streaks, kept light so the pieces read
  const rx = fr[0][0] + ((Math.sin(t * 0.15 + o.idx) * 0.5 + 0.5) * 0.6 + 0.1) * (fr[1][0] - fr[0][0]);
  const rg = g.createLinearGradient(rx - 40, 0, rx + 40, 0); rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.5, 'rgba(255,255,255,.13)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.beginPath(); g.moveTo(rx - 50, fr[0][1]); g.lineTo(rx + 10, fr[0][1]); g.lineTo(rx + 50, fr[3][1]); g.lineTo(rx - 10, fr[3][1]); g.fill();
  g.restore();
  glassStreaks(g, fr, 0.07);
  const lid = [P3(x0, y0, z1, cam), P3(x1, y0, z1, cam), P3(x1, y1, z1, cam), P3(x0, y1, z1, cam)];
  g.fillStyle = 'rgba(225,235,235,.30)'; quad(g, ...lid); g.fill();
  // brass frame
  g.strokeStyle = '#c9a052'; g.lineWidth = 1.6; g.lineJoin = 'round'; quad(g, ...fr); g.stroke(); quad(g, ...lid); g.stroke();
  g.strokeStyle = 'rgba(255,240,200,.7)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(lid[3][0], lid[3][1]); g.lineTo(lid[2][0], lid[2][1]); g.stroke();
  // engraved theme plaque on the lid edge
  const th = THEMES[o.items[0].b.th], pc = P3((x0 + x1) / 2, y1, z1 + 0.16, cam);
  g.font = '700 9px Georgia, serif'; const pw = g.measureText(th).width + 14;
  g.fillStyle = 'rgba(30,18,10,.55)'; roundRect(g, pc[0] - pw / 2, pc[1] - 6, pw, 13, 3); g.fill();
  g.fillStyle = brassGrad(g, pc[0] - pw / 2, pc[1] - 6, pc[0] + pw / 2, pc[1] + 7); roundRect(g, pc[0] - pw / 2 + 1, pc[1] - 7, pw - 2, 12, 3); g.fill();
  g.fillStyle = '#3a2410'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(th, pc[0], pc[1] - 0.5);
}
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
// The wall between the photographed gallery and the Baranger hall. Fades when Michael is behind it.
function drawPartition(g, o, S, cam) {
  g.save(); if (Michael.y < PART.y0 + 0.2) g.globalAlpha = 0.28;
  const fr = S.front, [bl, br, tr, tl] = fr;
  const wg = g.createLinearGradient(0, tl[1], 0, bl[1]); wg.addColorStop(0, '#f4ecd8'); wg.addColorStop(1, '#e2d6bc');
  g.fillStyle = wg; quad(g, ...fr); g.fill();
  // dark walnut wainscot, chair rail
  const w0 = P3(o.x0, o.y1, 0, cam), w1 = P3(o.x1, o.y1, 0.95, cam);
  g.fillStyle = '#4a2814'; g.fillRect(w0[0], w1[1], w1[0] - w0[0], w0[1] - w1[1]);
  g.fillStyle = brassGrad(g, w0[0], 0, w1[0], 0); g.fillRect(w0[0], w1[1] - 2, w1[0] - w0[0], 3);
  g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; for (let x = w0[0] + 10; x < w1[0] - 30; x += 46) g.strokeRect(x, w1[1] + 6, 36, w0[1] - w1[1] - 14);
  g.fillStyle = '#fbf6ea'; quad(g, ...S.top); g.fill();
  // framed photographs of the collection along the wall
  const n = Math.floor((o.x1 - o.x0) / 2.1);
  for (let i = 0; i < n; i++) {
    const b = BARANGERS[(i * 37 + (o.side > 0 ? 11 : 3)) % BARANGERS.length], cx = o.x0 + (i + 0.5) * (o.x1 - o.x0) / n;
    const p = P3(cx, o.y1, 1.95, cam), fw = 54, fh = 40;
    g.fillStyle = 'rgba(40,25,15,.25)'; g.fillRect(p[0] - fw / 2 + 2, p[1] - fh / 2 + 3, fw, fh);
    g.fillStyle = brassGrad(g, p[0] - fw / 2, p[1] - fh / 2, p[0] + fw / 2, p[1] + fh / 2); g.fillRect(p[0] - fw / 2, p[1] - fh / 2, fw, fh);
    g.fillStyle = '#1c0d08'; g.fillRect(p[0] - fw / 2 + 4, p[1] - fh / 2 + 4, fw - 8, fh - 8);
    const atlas = Assets.img('assets/atlas.webp');
    if (atlas) { const r = atlasRect(b), a = r[2] / r[3]; let dw = fw - 12, dh = dw / a; if (dh > fh - 12) { dh = fh - 12; dw = dh * a; } g.drawImage(atlas, r[0], r[1], r[2], r[3], p[0] - dw / 2, p[1] - dh / 2, dw, dh); }
    const lg = g.createRadialGradient(p[0], p[1] - fh, 2, p[0], p[1] - fh * 0.3, 60); lg.addColorStop(0, 'rgba(255,240,200,.35)'); lg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = lg; g.fillRect(p[0] - 60, p[1] - fh - 20, 120, 90);
  }
  // lintel over the opening with the hall's name, drawn once
  if (o.side < 0) {
    const a = P3(PART.gap0, o.y1, ROOM.WALL_H, cam), b = P3(PART.gap1, o.y1, 2.35, cam);
    g.fillStyle = '#efe5cf'; g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    g.fillStyle = '#4a2814'; g.fillRect(a[0], b[1] - 4, b[0] - a[0], 4);
    g.font = '700 15px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(60,35,10,.35)'; g.fillText('THE BARANGER COLLECTION', (a[0] + b[0]) / 2 + 1, (a[1] + b[1]) / 2 + 1);
    g.fillStyle = brassGrad(g, a[0], a[1], b[0], b[1]); g.fillText('THE BARANGER COLLECTION', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  g.restore();
}
const lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function drawFigure(g, o, cam, t, refl) {
  const b = P3(o.cx, o.cy, 0, cam), H = o.h * HT, x = b[0], y = b[1];
  if (o.photo) {   // real figure, cut out of Nick's gallery photos
    const im = Assets.img('assets/fig/' + o.photo + '.webp');
    if (im) {
      const W = H * im.width / im.height;
      g.save(); g.translate(x, y);
      if (refl) { g.scale(o.flip ? -1 : 1, -0.75); g.drawImage(im, -W / 2, -H, W, H); g.restore(); return; }
      if (o.type === 'soldier') { g.fillStyle = '#1d1b19'; g.beginPath(); g.ellipse(0, -2, W * 0.42, 6, 0, 0, TAU); g.fill(); }
      if (o.flip) g.scale(-1, 1);
      g.drawImage(im, -W / 2, -H, W, H);
      // a touch of top light so the cut-out sits in this room's lighting
      g.globalCompositeOperation = 'source-atop'; g.restore();
      return;
    }
    if (refl) return;
  }
  if (refl) return;
  const base = (col, w = 22, hh = 6) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, w, hh, 0, 0, TAU); g.fill(); g.fillRect(x - w, y - 4, w * 2, 4); g.beginPath(); g.ellipse(x, y - 4, w, hh, 0, 0, TAU); g.fillStyle = shade(col, 1.2); g.fill(); };
  switch (o.type) {
    case 'bear': { // Hamm's bear: black bear standing, white muzzle
      base('#2a2622', 20, 6);
      g.fillStyle = '#151311'; roundRect(g, x - 15, y - H * 0.78, 30, H * 0.72, 12); g.fill();
      g.beginPath(); g.arc(x, y - H * 0.83, 13, 0, TAU); g.fill();
      g.beginPath(); g.arc(x - 10, y - H * 0.92, 5, 0, TAU); g.arc(x + 10, y - H * 0.92, 5, 0, TAU); g.fill();
      g.fillStyle = '#f2ece2'; g.beginPath(); g.ellipse(x, y - H * 0.79, 6, 4.5, 0, 0, TAU); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(x, y - H * 0.81, 1.8, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.fillRect(x - 6, y - H * 0.87, 2, 2); g.fillRect(x + 4, y - H * 0.87, 2, 2);
      g.fillStyle = '#c22'; g.fillRect(x - 9, y - H * 0.62, 18, 3);  // bow tie
      g.fillStyle = '#151311'; g.fillRect(x - 13, y - 8, 9, 8); g.fillRect(x + 4, y - 8, 9, 8);
      break; }
    case 'majorette': {
      base('#b83226', 18, 5);
      g.fillStyle = '#f4dcc4'; g.fillRect(x - 5, y - H * 0.45, 3, H * 0.4); g.fillRect(x + 2, y - H * 0.45, 3, H * 0.4);
      g.fillStyle = '#fff'; g.fillRect(x - 6, y - H * 0.15, 5, H * 0.13); g.fillRect(x + 1, y - H * 0.15, 5, H * 0.13);
      g.fillStyle = '#f7f7f7'; g.beginPath(); g.moveTo(x - 12, y - H * 0.45); g.lineTo(x + 12, y - H * 0.45); g.lineTo(x + 6, y - H * 0.62); g.lineTo(x - 6, y - H * 0.62); g.fill();
      g.fillStyle = '#c0392b'; for (let i = -10; i < 12; i += 5) g.fillRect(x + i, y - H * 0.6, 2.4, H * 0.15);
      g.fillStyle = '#2a3f8f'; roundRect(g, x - 8, y - H * 0.82, 16, H * 0.22, 3); g.fill();
      g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect(x - 6 + (i % 2) * 8, y - H * 0.8 + ((i / 2) | 0) * 6, 2, 2);
      g.fillStyle = '#f4dcc4'; g.beginPath(); g.arc(x, y - H * 0.88, 6.5, 0, TAU); g.fill();
      g.fillStyle = '#c0392b'; g.fillRect(x - 6, y - H * 1.0, 12, 8); g.fillStyle = '#fff'; g.fillRect(x - 6, y - H * 1.0, 12, 2);
      g.strokeStyle = '#ddd'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 9, y - H * 0.75); g.lineTo(x + 20, y - H * 0.95); g.stroke();
      break; }
    case 'parrot': { // big red bird statue on a cream base
      base('#e8e1d3', 16, 5);
      g.fillStyle = '#d0281f'; g.beginPath(); g.ellipse(x, y - H * 0.5, 13, H * 0.36, 0.15, 0, TAU); g.fill();
      g.fillStyle = '#2858a8'; g.beginPath(); g.ellipse(x + 6, y - H * 0.42, 6, H * 0.22, 0.4, 0, TAU); g.fill();
      g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(x - 8, y - H * 0.8); g.lineTo(x - 22, y - H * 0.74); g.lineTo(x - 8, y - H * 0.7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 3, y - H * 0.84, 5, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x - 3, y - H * 0.84, 2, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.fillRect(x - 10, y - 12, 20, 8);
      break; }
    case 'unclesam': {
      base('#264a8a', 18, 5);
      g.fillStyle = '#fff'; g.fillRect(x - 8, y - H * 0.5, 7, H * 0.46); g.fillRect(x + 1, y - H * 0.5, 7, H * 0.46);
      g.fillStyle = '#c0392b'; for (let i = 0; i < 3; i++) { g.fillRect(x - 7 + i * 2, y - H * 0.5, 1, H * 0.46); g.fillRect(x + 2 + i * 2, y - H * 0.5, 1, H * 0.46); }
      g.fillStyle = '#28427e'; roundRect(g, x - 11, y - H * 0.8, 22, H * 0.33, 4); g.fill();
      g.fillStyle = '#f4dcc4'; g.beginPath(); g.arc(x, y - H * 0.86, 7, 0, TAU); g.fill();
      g.fillStyle = '#eee'; g.beginPath(); g.moveTo(x - 5, y - H * 0.83); g.lineTo(x + 5, y - H * 0.83); g.lineTo(x, y - H * 0.76); g.fill();
      g.fillStyle = '#fff'; g.fillRect(x - 6, y - H * 1.04, 12, H * 0.13); g.fillStyle = '#c0392b'; g.fillRect(x - 6, y - H * 1.0, 12, 2); g.fillRect(x - 6, y - H * 0.96, 12, 2);
      g.fillStyle = '#28427e'; g.fillRect(x - 9, y - H * 0.92, 18, 2);
      break; }
    case 'dogs': { // "Dog & Sons": three dressed dogs on a wooden base
      g.fillStyle = '#7a3e1c'; roundRect(g, x - 26, y - 12, 52, 14, 3); g.fill(); g.fillStyle = '#93502a'; g.fillRect(x - 26, y - 14, 52, 4);
      g.fillStyle = '#f0d9a0'; g.font = '700 7px Georgia'; g.textAlign = 'center'; g.fillText("DOG & SONS", x, y - 3);
      const dog = (dx, s) => { const hh = H * s;
        g.fillStyle = '#1a1a1a'; roundRect(g, x + dx - 7 * s, y - 14 - hh * 0.65, 14 * s, hh * 0.6, 4); g.fill();
        g.fillStyle = '#fff'; g.fillRect(x + dx - 2 * s, y - 14 - hh * 0.62, 4 * s, hh * 0.3);
        g.fillStyle = '#c9a26a'; g.beginPath(); g.arc(x + dx, y - 14 - hh * 0.78, 7 * s, 0, TAU); g.fill();
        g.fillStyle = '#5a3a1a'; g.beginPath(); g.ellipse(x + dx - 6 * s, y - 14 - hh * 0.78, 2.5 * s, 5 * s, 0.3, 0, TAU); g.ellipse(x + dx + 6 * s, y - 14 - hh * 0.78, 2.5 * s, 5 * s, -0.3, 0, TAU); g.fill(); };
      dog(-14, 0.75); dog(14, 0.65); dog(0, 0.95);
      break; }
    case 'soldier': { // tall uniformed figure (the dark-uniform figure at right of photo 1)
      base('#2b2b2b', 18, 5);
      g.fillStyle = '#1b1d24'; g.fillRect(x - 8, y - H * 0.48, 7, H * 0.44); g.fillRect(x + 1, y - H * 0.48, 7, H * 0.44);
      g.fillStyle = '#b8322a'; g.fillRect(x - 2, y - H * 0.48, 1.6, H * 0.44); g.fillRect(x + 6, y - H * 0.48, 1.6, H * 0.44);
      g.fillStyle = '#20232c'; roundRect(g, x - 11, y - H * 0.82, 22, H * 0.38, 4); g.fill();
      g.strokeStyle = '#f2f2f2'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 9, y - H * 0.8); g.lineTo(x + 9, y - H * 0.5); g.stroke();
      g.fillStyle = '#d4a93a'; g.fillRect(x - 13, y - H * 0.82, 6, 3); g.fillRect(x + 7, y - H * 0.82, 6, 3);
      g.fillStyle = '#f0d8c0'; g.beginPath(); g.arc(x, y - H * 0.87, 6.5, 0, TAU); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.ellipse(x, y - H * 0.94, 13, 4, 0, 0, TAU); g.fill();
      g.fillStyle = '#c0392b'; g.fillRect(x - 2, y - H * 1.04, 4, 10); g.fillStyle = '#2e8b57'; g.fillRect(x - 2, y - H * 1.04, 4, 3);
      break; }
  }
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => clamp(Math.round(v * k), 0, 255)); return `rgb(${c})`; }

// Baranger shadowbox on its plinth, seen in the gallery. Casey Jones animates once repaired.
function drawBaranger(g, o, cam, t) {
  const S = drawBoxShell(g, o, cam);
  g.fillStyle = '#121212'; quad(g, ...S.side); g.fill();
  g.fillStyle = '#1e1e1e'; quad(g, ...S.front); g.fill();
  g.fillStyle = '#2a2a2a'; quad(g, ...S.top); g.fill();
  // shadowbox sitting on the plinth
  const bx0 = o.x0 + 0.05, bx1 = o.x1 - 0.05, by0 = o.y0 + 0.1, by1 = o.y1 - 0.05, z0 = o.h, z1 = o.h + o.boxH;
  const f = [P3(bx0, by1, z0, cam), P3(bx1, by1, z0, cam), P3(bx1, by1, z1, cam), P3(bx0, by1, z1, cam)];
  const top = [P3(bx0, by0, z1, cam), P3(bx1, by0, z1, cam), P3(bx1, by1, z1, cam), P3(bx0, by1, z1, cam)];
  g.fillStyle = '#5a3a1e'; quad(g, ...top); g.fill();
  g.fillStyle = '#3e2611'; quad(g, ...f); g.fill();
  // window into the scene
  const inset = 5, [bl, br, tr, tl] = f;
  const wx = tl[0] + inset, wy = tl[1] + inset, ww = br[0] - bl[0] - inset * 2, wh = bl[1] - tl[1] - inset * 2 - 6;
  const st = Save.exhibit(o.id).status, running = st === 'running';
  const sky = g.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, running ? '#f3c98a' : '#6e6a62'); sky.addColorStop(1, running ? '#c98a55' : '#4a4640');
  g.fillStyle = sky; g.fillRect(wx, wy, ww, wh);
  if (o.id === 'casey') drawCaseyMini(g, wx, wy, ww, wh, running, t);
  else drawGenericMini(g, o.id, wx, wy, ww, wh);
  // brass nameplate + glass
  g.fillStyle = brassGrad(g, wx, 0, wx + ww, 0); g.fillRect(wx + ww * 0.25, bl[1] - 8, ww * 0.5, 5);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(wx, wy, ww, wh);
  glassStreaks(g, [[wx, wy + wh], [wx + ww, wy + wh], [wx + ww, wy], [wx, wy]], 0.12);
  if (running) { // warm interior glow spilling onto the floor
    const gl = g.createRadialGradient(wx + ww / 2, bl[1] + 20, 2, wx + ww / 2, bl[1] + 20, 60);
    gl.addColorStop(0, 'rgba(255,210,140,.18)'); gl.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = gl; g.fillRect(wx - 40, bl[1] - 20, ww + 80, 90);
  }
}
function drawCaseyMini(g, x, y, w, h, running, t) {
  const by = y + h - 6;
  g.fillStyle = '#5b4a36'; g.fillRect(x, by, w, 6);  // track bed
  g.fillStyle = '#999'; g.fillRect(x, by, w, 1);
  const ang = running ? t * 5 : 0.6;
  const lx = x + w * 0.2, ly = by - 4;
  g.fillStyle = '#1d1d1f'; g.fillRect(lx + 8, ly - 18, w * 0.42, 11);   // boiler
  g.fillRect(lx + w * 0.45, ly - 26, 14, 19);                               // cab
  g.fillRect(lx + 12, ly - 26, 5, 9);                                       // stack
  g.fillStyle = '#b8322a'; g.fillRect(lx + w * 0.45, ly - 28, 16, 3);
  for (const dx of [16, 30]) {
    g.strokeStyle = '#c03a2b'; g.lineWidth = 2; g.beginPath(); g.arc(lx + dx, ly - 3, 5, 0, TAU); g.stroke();
    g.strokeStyle = '#ccc'; g.lineWidth = 1; g.beginPath(); g.moveTo(lx + dx, ly - 3); g.lineTo(lx + dx + Math.cos(ang) * 4, ly - 3 + Math.sin(ang) * 4); g.stroke();
  }
  g.strokeStyle = '#ddd'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx + 16 + Math.cos(ang) * 3, ly - 3 + Math.sin(ang) * 3); g.lineTo(lx + 30 + Math.cos(ang) * 3, ly - 3 + Math.sin(ang) * 3); g.stroke();
  if (running) {
    g.fillStyle = 'rgba(255,240,180,.9)'; g.beginPath(); g.arc(lx + 6, ly - 15, 2.2, 0, TAU); g.fill();
    for (let i = 0; i < 3; i++) { const p = ((t * 0.9 + i / 3) % 1); g.fillStyle = `rgba(240,240,240,${0.6 * (1 - p)})`; g.beginPath(); g.arc(lx + 14 + p * 10, ly - 28 - p * 12, 2 + p * 4, 0, TAU); g.fill(); }
  }
}
function drawGenericMini(g, id, x, y, w, h) {
  const R = rng(id.length * 131 + id.charCodeAt(0));
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + h - 6, w, 6);
  for (let i = 0; i < 4; i++) drawTrinket(g, x + 8 + i * (w - 16) / 3, y + h - 6, 6 + R() * 5, 10 + R() * 12, FIG_COLORS[(R() * FIG_COLORS.length) | 0], R);
}
