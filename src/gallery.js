// Opening Rounds — the main gallery: layout (from Nick's two photos), rendering, collision, routing.
'use strict';
const ROOM = { W: 24, D: 17, WALL_H: 2.9 };

// Baranger list (order = Field Notes order). Only Casey Jones is playable in this build.
const EXHIBITS = [
  { id: 'bees', name: 'Bees and Daisies' }, { id: 'orchestra', name: 'Animal Orchestra' }, { id: 'carnival', name: 'Carnival' },
  { id: 'alice', name: 'Alice in Wonderland' }, { id: 'antony', name: 'Anthony & Cleopatra' }, { id: 'barber', name: 'Barber Shop Quartet' },
  { id: 'bicycle', name: 'Bicycle Built for Two' }, { id: 'bride', name: 'Bride and Groom' }, { id: 'bullfrog', name: 'Bullfrog Serenada' },
  { id: 'casey', name: 'Casey Jones', playable: true }, { id: 'cherub', name: "Cherub's Factory" }, { id: 'cinderella', name: 'Cinderella Coach' },
  { id: 'bandwagon', name: 'Band Wagon' },
];

const Gallery = {
  objects: [], blockers: [], interactives: [], floor: null, grid: null, t: 0,
  build() {
    const O = this.objects = [], B = this.blockers = [], I = this.interactives = [];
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
    // freestanding figures (positions approximate from the photos)
    const fig = (type, x, y, h, w = 0.55) => box({ kind: 'figure', type, x0: x - w / 2, x1: x + w / 2, y0: y - 0.25, y1: y + 0.25, h, cx: x, cy: y });
    fig('bear', 4.8, 7.0, 1.75, 0.8);          // Hamm's bear
    fig('majorette', 5.0, 12.4, 1.6);
    fig('parrot', 8.3, 6.2, 1.55);
    fig('unclesam', 15.8, 7.8, 1.85);
    fig('majorette', 19.2, 12.6, 1.6);
    fig('dogs', 8.4, 11.0, 1.25, 1.1);        // Dog & Sons group on its base
    fig('soldier', 16.0, 10.8, 1.9);
    // Baranger shadowbox displays on low black plinths (ASSUMED placement: not visible in the two photos)
    const bar = (id, x, y) => {
      const ex = EXHIBITS.find(e => e.id === id);
      const o = box({ kind: 'baranger', id, x0: x - 0.55, x1: x + 0.55, y0: y - 0.28, y1: y + 0.28, h: 0.95, boxH: 0.55 });
      ex.obj = o; ex.stand = { x, y: y + 0.28 + 0.6, yaw: -Math.PI / 2 };
      I.push({ obj: o, ex });
    };
    bar('casey', 15.2, 2.3); bar('carnival', 8.8, 2.3);                      // back, either side of the pillar
    bar('bees', 3.0, 2.8); bar('orchestra', 3.0, 5.6); bar('alice', 3.0, 8.4); bar('antony', 3.0, 11.2);
    bar('barber', 21.0, 2.8); bar('bicycle', 21.0, 5.6); bar('bride', 21.0, 8.4); bar('bullfrog', 21.0, 11.2);
    bar('cherub', 8.4, 13.8); bar('cinderella', 15.6, 13.8); bar('bandwagon', 3.0, 14.2);
    // entrance door frame (front wall gap at x 10.6..13.4)
    this.makeFloor(); this.makeGrid();
    // pre-render cabinet contents once
    for (const o of O) if (o.kind === 'cabinet' || o.kind === 'niche') o.tex = makeShelfTexture(o);
  },
  collides(x, y, r) {
    if (x < 0.8 + r || x > ROOM.W - 0.8 - r || y < 1.2 + r) return true;
    if (y > ROOM.D - r) { if (x < 10.7 + r || x > 13.3 - r) return true; if (y > ROOM.D + 0.6) return true; }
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
      if (y > ROOM.D - r && (x < 10.7 + r || x > 13.3 - r)) y = ROOM.D - r;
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

  // ---------- floor: light commercial carpet, traffic wear, light pools, contact shadows ----------
  makeFloor() {
    const s = 2;   // texture scale
    const w = Math.ceil(ROOM.W * PX), h = Math.ceil((ROOM.D + 1) * PX * DEPTH);
    const c = document.createElement('canvas'); c.width = w * s; c.height = h * s;
    const g = c.getContext('2d'); g.scale(s, s);
    g.fillStyle = '#d8d0c3'; g.fillRect(0, 0, w, h);
    // fibre noise
    const img = g.getImageData(0, 0, w * s, h * s), d = img.data, R = rng(7);
    for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9; }
    g.putImageData(img, 0, 0);
    // faint loop-pile rows
    g.globalAlpha = 0.05; g.strokeStyle = '#7d705e'; g.lineWidth = 0.5;
    for (let y = 0; y < h; y += 2.2) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 0.6); g.stroke(); }
    g.globalAlpha = 1;
    // light pools from the drop-ceiling panels (two columns, as in the photos)
    for (const lx of [4.5, 9, 15, 19.5]) for (const ly of [3, 7.5, 12, 15.5]) {
      const X = lx * PX, Y = ly * PX * DEPTH, r = 3.4 * PX;
      const gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, 'rgba(255,250,238,.26)'); gr.addColorStop(1, 'rgba(255,250,238,0)');
      g.fillStyle = gr; g.fillRect(X - r, Y - r, r * 2, r * 2);
    }
    // traffic wear: slightly flattened, darker pile down the main aisles and the loop around the centre table
    const wear = (pts, wd) => {
      g.save(); g.strokeStyle = 'rgba(120,104,84,.07)'; g.lineWidth = wd * PX; g.lineCap = 'round'; g.lineJoin = 'round';
      g.filter = 'blur(8px)'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * PX, y * PX * DEPTH) : g.moveTo(x * PX, y * PX * DEPTH)); g.stroke(); g.restore();
    };
    wear([[12, 17], [12, 12], [12, 8.2]], 1.6);
    wear([[8.6, 8], [8.6, 3], [15.4, 3], [15.4, 8], [8.6, 8]], 1.0);
    wear([[12, 12], [4.8, 12.6], [4.8, 2.5]], 0.9); wear([[12, 12], [19.6, 12.2], [19.6, 2.5]], 0.9);
    // baseboard shadow along walls
    const edge = (x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(60,45,30,.35)'); gr.addColorStop(1, 'rgba(60,45,30,0)'); return gr; };
    g.fillStyle = edge(0, 1.2 * PX * DEPTH, 0, 1.2 * PX * DEPTH + 26); g.fillRect(0, 1.2 * PX * DEPTH, w, 26);
    g.fillStyle = edge(0.8 * PX, 0, 0.8 * PX + 22, 0); g.fillRect(0.8 * PX, 0, 22, h);
    g.fillStyle = edge(w - 0.8 * PX, 0, w - 0.8 * PX - 22, 0); g.fillRect(w - 0.8 * PX - 22, 0, 22, h);
    // entrance mat (walk-off mat inside the door)
    g.fillStyle = '#6d6458'; roundRect(g, 10.8 * PX, 15.6 * PX * DEPTH, 2.4 * PX, 1.3 * PX * DEPTH, 3); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke();
    g.globalAlpha = 0.12; g.strokeStyle = '#fff'; for (let i = 0; i < 18; i++) { const x = 10.9 * PX + i * 6.3; g.beginPath(); g.moveTo(x, 15.7 * PX * DEPTH); g.lineTo(x, 16.8 * PX * DEPTH); g.stroke(); } g.globalAlpha = 1;
    // soft contact shadows under every fixture
    for (const o of this.objects) {
      const pad = o.kind === 'figure' ? 0.12 : 0.18;
      const X0 = (o.x0 - pad) * PX, Y0 = (o.y0 - pad * 0.5) * PX * DEPTH, X1 = (o.x1 + pad) * PX, Y1 = (o.y1 + pad) * PX * DEPTH;
      g.save(); g.filter = `blur(${o.kind === 'figure' ? 3 : 6}px)`; g.fillStyle = o.kind === 'figure' ? 'rgba(50,38,26,.32)' : 'rgba(50,38,26,.3)';
      if (o.kind === 'figure') { g.beginPath(); g.ellipse((X0 + X1) / 2, (Y0 + Y1) / 2, (X1 - X0) / 2, (Y1 - Y0) / 2, 0, 0, TAU); g.fill(); }
      else g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      g.restore();
    }
    this.floor = { c, w, h, s };
  },

  // ---------- rendering ----------
  draw(g, cam) {
    const t = this.t;
    // back wall (white plaster, picture rail, figure shelf running along the top like the photos)
    const wallTop = -ROOM.WALL_H * HT, baseY = 1.2 * PX * DEPTH;
    g.fillStyle = '#f2efe8'; g.fillRect(-cam.x, wallTop + baseY - cam.y, ROOM.W * PX, ROOM.WALL_H * HT);
    g.fillStyle = '#e6e1d7'; g.fillRect(-cam.x, baseY - cam.y - 8, ROOM.W * PX, 8);   // baseboard
    // high display shelf along back wall with small figures
    const shelfY = baseY - cam.y - 2.35 * HT;
    g.fillStyle = '#ddd6ca'; g.fillRect(-cam.x + 0.8 * PX, shelfY, ROOM.W * PX - 1.6 * PX, 4);
    const R = rng(3);
    for (let x = 1.0; x < ROOM.W - 1; x += 0.32 + R() * 0.3) {
      if (x > 10.7 && x < 13.3) continue;
      const hh = 10 + R() * 16, ww = 5 + R() * 7, col = FIG_COLORS[(R() * FIG_COLORS.length) | 0];
      drawTrinket(g, x * PX - cam.x, shelfY, ww, hh, col, R);
    }
    // floor
    const F = this.floor;
    g.drawImage(F.c, 0, 0, F.c.width, F.c.height, -cam.x, -cam.y, F.w, F.h);
    // front wall stub either side of the entrance (drawn last, see drawFront)
    // depth-sorted fixtures + Michael
    const items = this.objects.map(o => ({ y: o.y1, draw: () => drawObject(g, o, cam, t) }));
    items.push({ y: Michael.y, draw: () => Michael.draw(g, cam) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    this.drawFrontWall(g, cam);
  },
  drawFrontWall(g, cam) {
    const y = ROOM.D * PX * DEPTH - cam.y;
    g.fillStyle = '#cfc7b8';
    g.fillRect(-cam.x, y, 10.6 * PX, 16); g.fillRect(13.4 * PX - cam.x, y, (ROOM.W - 13.4) * PX, 16);
    g.fillStyle = '#b9b0a0'; g.fillRect(-cam.x, y + 16, 10.6 * PX, 6); g.fillRect(13.4 * PX - cam.x, y + 16, (ROOM.W - 13.4) * PX, 6);
    // side walls
    g.fillStyle = '#e9e5dc'; g.fillRect(-cam.x, -cam.y - ROOM.WALL_H * HT, 0.8 * PX - 0.75 * PX + 2, ROOM.D * PX * DEPTH + ROOM.WALL_H * HT);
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
  // clown figure (red suit)
  g.fillStyle = '#c0392b'; roundRect(g, cx - 8, ny + 30, 16, 30, 5); g.fill(); g.fillRect(cx - 14, ny + 34, 28, 5);
  g.fillStyle = '#f4e3cf'; g.beginPath(); g.arc(cx, ny + 24, 7, 0, TAU); g.fill(); g.fillStyle = '#e74c3c'; g.beginPath(); g.arc(cx, ny + 25, 2, 0, TAU); g.fill();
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
const lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function drawFigure(g, o, cam, t) {
  const b = P3(o.cx, o.cy, 0, cam), H = o.h * HT, x = b[0], y = b[1];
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
