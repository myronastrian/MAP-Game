// Opening Rounds — the puzzle: a string of jewels rolls along a brass track toward the vault.
// Tap where you want a jewel to go; line up three of a kind and they vanish. Clear the string to win pieces.
// An original take on the classic marble-shooter idea, tuned to be gentle: it slows near the end and gets easier on every retry.
'use strict';
const JEWELS = [
  { name: 'ruby', c: '#d0213a', hi: '#ff8a97', lo: '#5c0711', sym: 'heart' },
  { name: 'sapphire', c: '#2456d6', hi: '#8fb2ff', lo: '#0a1f5c', sym: 'diamond' },
  { name: 'emerald', c: '#139857', hi: '#7af0b4', lo: '#04391f', sym: 'square' },
  { name: 'topaz', c: '#f0b323', hi: '#fff0a8', lo: '#7a4c00', sym: 'star' },
  { name: 'amethyst', c: '#9b4fd1', hi: '#e2b8ff', lo: '#3a0f5c', sym: 'drop' },
  { name: 'pearl', c: '#e9e2d2', hi: '#ffffff', lo: '#8f8370', sym: 'ring' },
];
const BR = 16, BD = 32;   // jewel radius / diameter (px)

const Puzzle = {
  lvl: 0, path: null, L: 0, balls: [], shots: [], fx: [], words: [], t: 0,
  state: 'play', stateT: 0, aim: { x: 480, y: 120 }, aiming: false, hover: false, cool: 0,
  cur: 0, next: 1, speed: 30, colors: 3, firstShot: true, board: null, sprites: null, center: null, ui: [], reveal: null,

  // ---------- level setup ----------
  params(n) {
    const tries = Save.data.tries[n] || 0;
    return {
      count: Math.min(76, 26 + n * 3),
      colors: n < 3 ? 3 : n < 12 ? 4 : n < 24 ? 5 : 6,
      speed: Math.min(46, 28 + n * 0.9) * Math.max(0.45, Math.pow(0.85, tries)),
      tries,
    };
  },
  start(n) {
    this.lvl = n; const P = this.params(n);
    this.speed = P.speed; this.colors = P.colors; this.tries = P.tries;
    this.buildPath(n); this.makeBoard(); this.makeSprites();
    const R = rng(n * 977 + 13 + P.tries * 31);
    this.balls = []; let c = Math.floor(R() * P.colors), run = 0;
    for (let i = 0; i < P.count; i++) {
      // short runs of the same jewel, so there's always something easy to aim at
      if (run <= 0) { let nc; do nc = Math.floor(R() * P.colors); while (nc === c && P.colors > 1); c = nc; run = 1 + Math.floor(R() * (n < 6 ? 3 : 2.4)); }
      run--;
      this.balls.push({ s: (i - P.count) * BD, c, x: 0, y: 0 });
    }
    this.balls.reverse(); this.balls.forEach((b, i) => b.s = (i - P.count) * BD);   // index 0 = the back of the string
    this.shots = []; this.fx = []; this.words = []; this.t = 0; this.state = 'roll'; this.stateT = 0; this.cool = 0.3;
    this.cur = this.pickColor(); this.next = this.pickColor();
    this.aim = { x: this.center.x, y: 120 }; this.aiming = false;
    this.prizes = levelPrizes(n); this.ui = [];
    for (const e of this.prizes) { Assets.img('assets/b/' + e.b.id + '.webp'); }
    this.positions();
  },
  buildPath(n) {
    // an oval spiral winding in toward the vault, with the launcher in the middle. Start side and direction vary by level.
    const cx = 480, cy = 294, starts = [Math.PI, -Math.PI / 2, 0, Math.PI / 2], a0 = starts[n % 4] + (n % 3) * 0.35, dir = (Math.floor(n / 2) % 2) ? -1 : 1;
    const turns = 1.62 + (n % 3) * 0.08, rx0 = 418, ry0 = 222, rx1 = 158, ry1 = 98;
    const raw = [], N = 2400;
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = a0 + dir * u * turns * TAU, k = u;
      raw.push([cx + Math.cos(a) * lerp(rx0, rx1, k), cy + Math.sin(a) * lerp(ry0, ry1, k)]);
    }
    // resample every 2 px of length
    const P = [raw[0]]; let acc = 0;
    for (let i = 1; i < raw.length; i++) {
      let [x0, y0] = raw[i - 1]; const [x1, y1] = raw[i]; let d = Math.hypot(x1 - x0, y1 - y0);
      while (acc + d >= 2) { const f = (2 - acc) / d; x0 = x0 + (x1 - x0) * f; y0 = y0 + (y1 - y0) * f; P.push([x0, y0]); d = Math.hypot(x1 - x0, y1 - y0); acc = 0; }
      acc += d;
    }
    this.path = P; this.L = (P.length - 1) * 2; this.center = { x: cx, y: cy };
  },
  at(s) {
    const P = this.path, f = clamp(s, 0, this.L) / 2, i = Math.min(P.length - 2, Math.floor(f)), k = f - i;
    return [lerp(P[i][0], P[i + 1][0], k), lerp(P[i][1], P[i + 1][1], k)];
  },
  tangent(s) { const a = this.at(s - 3), b = this.at(s + 3), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; },
  pickColor() {
    const live = [...new Set(this.balls.map(b => b.c))];
    const pool = live.length ? live : [0];
    return pool[Math.floor(Math.random() * pool.length)];
  },
  muzzle() { const c = this.center, a = Math.atan2(this.aim.y - c.y, this.aim.x - c.x); return { a, x: c.x + Math.cos(a) * 34, y: c.y + Math.sin(a) * 34 }; },

  // ---------- art, drawn once per level ----------
  makeBoard() {
    const c = document.createElement('canvas'), S = 2; c.width = VW * S; c.height = VH * S;
    const g = c.getContext('2d'); g.scale(S, S);
    // walnut board
    const bg = g.createLinearGradient(0, 0, VW, VH); bg.addColorStop(0, '#4a2a17'); bg.addColorStop(0.5, '#3a1f10'); bg.addColorStop(1, '#2a160a'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    const R = rng(77);
    for (let i = 0; i < 260; i++) {   // grain
      const y = R() * VH, a = 0.03 + R() * 0.06; g.strokeStyle = R() < 0.5 ? `rgba(20,8,2,${a})` : `rgba(150,90,50,${a * 0.7})`; g.lineWidth = 0.6 + R() * 1.6;
      g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= VW; x += 40) g.lineTo(x, y + Math.sin(x * 0.006 + i) * 6 + Math.sin(x * 0.02 + i * 3) * 1.5); g.stroke();
    }
    const vg = g.createRadialGradient(480, 290, 120, 480, 290, 620); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
    // the groove: brass rails with a dark velvet channel
    const P = this.path, line = (w, s) => { g.lineWidth = w; g.strokeStyle = s; g.lineJoin = g.lineCap = 'round'; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
    g.save(); g.translate(0, 3); line(46, 'rgba(0,0,0,.45)'); g.restore();
    line(44, '#6e4a17'); line(41, '#d8b45e'); line(37, '#8f6522'); line(34, '#2a0d12'); line(26, '#3c1219');
    g.save(); g.translate(-0.8, -1.2); line(1.2, 'rgba(255,240,190,.35)'); g.restore();
    // where the jewels come out: a brass-bound jewel box
    const s0 = this.at(0), t0 = this.tangent(4), a0 = Math.atan2(t0[1], t0[0]);
    g.save(); g.translate(s0[0], s0[1]); g.rotate(a0);
    g.fillStyle = 'rgba(0,0,0,.4)'; roundRect(g, -40, -26, 46, 56, 6); g.fill();
    g.fillStyle = '#5a1420'; roundRect(g, -42, -28, 46, 56, 6); g.fill(); g.strokeStyle = brassGrad(g, -42, -28, 4, 28); g.lineWidth = 3; roundRect(g, -42, -28, 46, 56, 6); g.stroke();
    g.fillStyle = '#e4c26a'; g.fillRect(-22, -4, 8, 8); g.restore();
    // the vault at the end of the line
    const e = this.at(this.L);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(e[0] + 2, e[1] + 4, 27, 0, TAU); g.fill();
    g.fillStyle = steelGrad(g, e[0] - 26, e[1] - 26, e[0] + 26, e[1] + 26); g.beginPath(); g.arc(e[0], e[1], 26, 0, TAU); g.fill();
    g.fillStyle = '#0a0606'; g.beginPath(); g.arc(e[0], e[1], 17, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(e[0], e[1], 22, 0, TAU); g.stroke();
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8; g.fillStyle = '#d6d9dc'; g.beginPath(); g.arc(e[0] + Math.cos(a) * 22, e[1] + Math.sin(a) * 22, 1.6, 0, TAU); g.fill(); }
    // launcher's velvet pad
    const cn = this.center, pad = g.createRadialGradient(cn.x, cn.y - 10, 4, cn.x, cn.y, 62); pad.addColorStop(0, '#7a1e2c'); pad.addColorStop(1, '#2c0810');
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(cn.x, cn.y + 4, 62, 0, TAU); g.fill();
    g.fillStyle = pad; g.beginPath(); g.arc(cn.x, cn.y, 60, 0, TAU); g.fill();
    g.strokeStyle = brassGrad(g, cn.x - 60, cn.y - 60, cn.x + 60, cn.y + 60); g.lineWidth = 4; g.beginPath(); g.arc(cn.x, cn.y, 60, 0, TAU); g.stroke();
    this.board = c;
  },
  makeSprites() {
    if (this.sprites) return;
    this.sprites = JEWELS.map(J => {
      const S = 3, R = BR * S, c = document.createElement('canvas'); c.width = c.height = R * 2 + 8; const g = c.getContext('2d'); const o = R + 4;
      const gr = g.createRadialGradient(o - R * 0.35, o - R * 0.4, R * 0.1, o, o, R); gr.addColorStop(0, J.hi); gr.addColorStop(0.45, J.c); gr.addColorStop(1, J.lo);
      g.fillStyle = gr; g.beginPath(); g.arc(o, o, R, 0, TAU); g.fill();
      // facets
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.2 * S / 2;
      for (let k = 0; k < 8; k++) { const a = k * TAU / 8; g.beginPath(); g.moveTo(o + Math.cos(a) * R * 0.45, o + Math.sin(a) * R * 0.45); g.lineTo(o + Math.cos(a) * R * 0.98, o + Math.sin(a) * R * 0.98); g.stroke(); }
      g.beginPath(); for (let k = 0; k <= 8; k++) { const a = k * TAU / 8; g.lineTo(o + Math.cos(a) * R * 0.45, o + Math.sin(a) * R * 0.45); } g.stroke();
      // a raised symbol, so the jewels can be told apart by shape as well as colour
      g.fillStyle = 'rgba(255,255,255,.62)'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.2 * S / 2; const r = R * 0.34;
      g.beginPath();
      if (J.sym === 'heart') { g.moveTo(o, o + r); g.bezierCurveTo(o - r * 1.6, o - r * 0.2, o - r * 0.6, o - r * 1.3, o, o - r * 0.4); g.bezierCurveTo(o + r * 0.6, o - r * 1.3, o + r * 1.6, o - r * 0.2, o, o + r); g.fill(); }
      else if (J.sym === 'diamond') { g.moveTo(o, o - r * 1.2); g.lineTo(o + r * 0.85, o); g.lineTo(o, o + r * 1.2); g.lineTo(o - r * 0.85, o); g.closePath(); g.fill(); }
      else if (J.sym === 'square') { g.rect(o - r * 0.8, o - r * 0.8, r * 1.6, r * 1.6); g.fill(); }
      else if (J.sym === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.5 : r * 1.2; g.lineTo(o + Math.cos(a) * rr, o + Math.sin(a) * rr); } g.closePath(); g.fill(); }
      else if (J.sym === 'drop') { g.moveTo(o, o - r * 1.25); g.quadraticCurveTo(o + r * 1.1, o + r * 0.2, o, o + r); g.quadraticCurveTo(o - r * 1.1, o + r * 0.2, o, o - r * 1.25); g.fill(); }
      else { g.arc(o, o, r * 0.85, 0, TAU); g.stroke(); }
      // gloss
      const sh = g.createRadialGradient(o - R * 0.38, o - R * 0.45, 0, o - R * 0.38, o - R * 0.45, R * 0.5); sh.addColorStop(0, 'rgba(255,255,255,.9)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sh; g.beginPath(); g.arc(o, o, R, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(o, o, R - 0.5, 0, TAU); g.stroke();
      return c;
    });
  },
  jewel(g, c, x, y, r = BR) { const sp = this.sprites[c]; const k = r / BR; g.drawImage(sp, x - (BR + 4 / 3) * k, y - (BR + 4 / 3) * k, (BR * 2 + 8 / 3) * k, (BR * 2 + 8 / 3) * k); },

  // ---------- simulation ----------
  positions() { for (const b of this.balls) { const p = this.at(b.s); b.x = p[0]; b.y = p[1]; } },
  update(dt) {
    this.t += dt; this.stateT += dt; this.cool -= dt;
    for (const f of this.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 260 * dt; }
    this.fx = this.fx.filter(f => f.t < f.life);
    for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < 1.4);
    if (this.state === 'reveal') { this.updateReveal(dt); return; }
    if (this.state === 'won') { if (this.stateT > 1.4) this.beginReveal(); return; }
    if (this.state === 'lost') {
      for (const b of this.balls) b.s += 700 * dt;
      const before = this.balls.length; this.balls = this.balls.filter(b => b.s < this.L);
      if (this.balls.length < before && Math.random() < 0.5) Sfx.tone(Sfx.now(), 0.12, { f: 300 + Math.random() * 80, f2: 120, gain: 0.03 });
      this.positions(); return;
    }
    if (this.state === 'retry') return;
    const B = this.balls;
    // keyboard aiming
    if (Input.held('left') || Input.held('right')) { const m = this.muzzle(), a = m.a + (Input.held('left') ? -1 : 1) * dt * 2.2; this.aim = { x: this.center.x + Math.cos(a) * 200, y: this.center.y + Math.sin(a) * 200 }; this.hover = true; }
    if (Input.hit('a')) this.fire();
    if (Input.hit('up') || Input.hit('down')) this.swap();
    // the back of the string is pushed along; anything it touches gets pushed too
    if (B.length) {
      const front = B[B.length - 1].s, k = front / this.L;
      let v = this.state === 'roll' ? 300 : this.speed;
      if (this.state === 'roll' && front > this.L * 0.24) { this.state = 'play'; this.stateT = 0; }
      if (this.state === 'play') { if (k > 0.78) v *= 0.38; else if (k > 0.66) v *= 0.7; }   // slow right down near the vault
      B[0].s += v * dt;
    }
    for (let j = 1; j < B.length; j++) { const need = B[j - 1].s + BD - B[j].s; if (need > 0) B[j].s += Math.min(need, 420 * dt); }
    // a gap whose two ends match pulls the front part back to close it (that's how combos happen)
    for (let k = 1; k < B.length; k++) {
      const gap = B[k].s - B[k - 1].s;
      if (gap > BD + 0.5 && B[k].c === B[k - 1].c && B[k].s > 0) {
        let e = k; while (e + 1 < B.length && B[e + 1].s - B[e].s <= BD + 0.5) e++;
        const m = Math.min(520 * dt, gap - BD);
        for (let j = k; j <= e; j++) B[j].s -= m;
        if (gap - BD - m <= 0.01) { Sfx.tone(Sfx.now(), 0.06, { f: 1200, gain: 0.04 }); if (this.match(k, B[k].combo || 1)) break; }
      }
    }
    this.positions();
    // shots in flight
    for (const sh of this.shots) {
      if (sh.done) continue;
      for (let step = 0; step < 4 && !sh.done; step++) {
        sh.x += sh.vx * dt / 4; sh.y += sh.vy * dt / 4;
        if (sh.x < -40 || sh.x > VW + 40 || sh.y < -40 || sh.y > VH + 40) { sh.done = true; break; }
        for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.s < 0) continue; if ((b.x - sh.x) ** 2 + (b.y - sh.y) ** 2 < (BD * 0.9) ** 2) { this.insert(i, sh); sh.done = true; break; } }
      }
    }
    this.shots = this.shots.filter(s => !s.done);
    // a newly landed jewel checks for a match once it has settled in
    for (const b of B) if (b.check !== undefined) { b.check -= dt; if (b.check <= 0) { delete b.check; const i = B.indexOf(b); if (i >= 0 && this.match(i, 0)) break; } }
    if (this.state === 'play' || this.state === 'roll') {
      if (!B.length) { this.state = 'won'; this.stateT = 0; Sfx.success(); this.words.push({ s: 'Beautiful!', x: 480, y: 250, t: 0, big: true }); Collection.win(this.lvl); }
      else if (B[B.length - 1].s >= this.L) { this.state = 'lost'; this.stateT = 0; Sfx.tone(Sfx.now(), 0.7, { f: 330, f2: 160, type: 'triangle', gain: 0.07 }); }
    }
    if (this.state === 'lost') { Save.data.tries[this.lvl] = (Save.data.tries[this.lvl] || 0) + 1; Save.write(); }
  },
  insert(i, sh) {
    const B = this.balls, b = B[i], t = this.tangent(b.s), ahead = (sh.x - b.x) * t[0] + (sh.y - b.y) * t[1] >= 0;
    let k, s;
    if (ahead) { k = i + 1; s = b.s + BD; }
    else if (i === 0 || b.s - B[i - 1].s >= BD * 2) { k = i; s = b.s - BD; }
    else { k = i; s = b.s; }
    const nb = { s, c: sh.c, x: sh.x, y: sh.y, fx: sh.x, fy: sh.y, ft: 0.1, check: 0.12 };
    B.splice(k, 0, nb);
    Sfx.tone(Sfx.now(), 0.05, { f: 900, gain: 0.05 }); Sfx.nz(Sfx.now(), 0.05, { f: 3500, gain: 0.05 });
  },
  match(i, combo) {
    const B = this.balls, c = B[i].c; let lo = i, hi = i;
    while (lo > 0 && B[lo - 1].c === c && B[lo].s - B[lo - 1].s < BD * 1.25) lo--;
    while (hi < B.length - 1 && B[hi + 1].c === c && B[hi + 1].s - B[hi].s < BD * 1.25) hi++;
    if (hi - lo + 1 < 3) { for (let j = lo; j <= hi; j++) delete B[j].combo; return false; }
    const gone = B.splice(lo, hi - lo + 1);
    let mx = 0, my = 0;
    for (const g of gone) {
      mx += g.x; my += g.y;
      for (let k = 0; k < 7; k++) { const a = Math.random() * TAU, sp = 60 + Math.random() * 160; this.fx.push({ x: g.x, y: g.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, t: 0, life: 0.5 + Math.random() * 0.4, c: JEWELS[c].hi }); }
    }
    mx /= gone.length; my /= gone.length;
    if (lo < B.length) B[lo].combo = combo + 1;
    const t = Sfx.now(), base = [523.25, 659.25, 783.99, 1046.5, 1318.5][Math.min(4, combo)];
    [1, 1.26, 1.5].forEach((m, k) => Sfx.musicBox(t + k * 0.06, base * m, k === 0));
    if (combo >= 1) this.words.push({ s: combo >= 3 ? 'Spectacular!' : combo === 2 ? 'Wonderful!' : 'Lovely!', x: mx, y: my - 20, t: 0 });
    if (!this.balls.some(b => b.c === this.cur)) this.cur = this.pickColor();
    if (!this.balls.some(b => b.c === this.next)) this.next = this.pickColor();
    return true;
  },
  fire() {
    if (this.state !== 'play' && this.state !== 'roll') return;
    if (this.cool > 0 || this.shots.length > 1) return;
    const m = this.muzzle(), sp = 980;
    this.shots.push({ x: m.x, y: m.y, vx: Math.cos(m.a) * sp, vy: Math.sin(m.a) * sp, c: this.cur });
    this.cur = this.next; this.next = this.pickColor(); this.cool = 0.16; this.firstShot = false; Save.data.shot = 1;
    Sfx.nz(Sfx.now(), 0.08, { type: 'bandpass', f: 1800, f2: 600, gain: 0.08 });
  },
  swap() { if (this.state !== 'play' && this.state !== 'roll') return; [this.cur, this.next] = [this.next, this.cur]; Sfx.select(); },
  // the dotted guide: where a jewel fired now would land
  guide() {
    const m = this.muzzle(), dx = Math.cos(m.a), dy = Math.sin(m.a), pts = []; let x = m.x, y = m.y, hit = null;
    for (let d = 0; d < 1100; d += 6) {
      x += dx * 6; y += dy * 6; if (x < 0 || x > VW || y < 0 || y > VH) break;
      for (const b of this.balls) if (b.s >= 0 && (b.x - x) ** 2 + (b.y - y) ** 2 < (BD * 0.9) ** 2) { hit = b; break; }
      if (hit) break; if (d % 18 === 0) pts.push([x, y]);
    }
    return { pts, hit, x, y };
  },

  // ---------- input ----------
  pointer(type, x, y) {
    if (this.state === 'reveal') { if (type === 'down') this.revealTap(x, y); return; }
    if (type === 'down' && this.uiHit(x, y)) return;
    if (this.state === 'retry' || this.state === 'won' || this.state === 'lost') return;
    const c = this.center;
    if (type === 'down') {
      if (Math.hypot(x - c.x, y - c.y) < 46) { this.swap(); this.aiming = false; return; }
      this.aiming = true; this.aim = { x, y };
    } else if (type === 'move') { if (x > -900) { this.aim = { x, y }; this.hover = true; } }
    else if (type === 'up') { if (this.aiming && x > -900) { this.aim = { x, y }; this.fire(); } this.aiming = false; }
  },
  uiHit(x, y) { for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return true; } } return false; },

  // ---------- drawing ----------
  draw(g) {
    this.ui = [];
    if (this.state === 'reveal') { this.drawReveal(g); return; }
    g.drawImage(this.board, 0, 0, VW, VH);
    const B = this.balls, t = this.t;
    // danger glow at the vault as the string gets close
    if (B.length) {
      const k = B[B.length - 1].s / this.L;
      if (k > 0.66) { const e = this.at(this.L), a = clamp((k - 0.66) / 0.3, 0, 1) * (0.55 + 0.45 * Math.sin(t * 6)); const gg = g.createRadialGradient(e[0], e[1], 10, e[0], e[1], 70); gg.addColorStop(0, `rgba(255,80,60,${0.5 * a})`); gg.addColorStop(1, 'rgba(255,80,60,0)'); g.fillStyle = gg; g.fillRect(e[0] - 70, e[1] - 70, 140, 140); }
    }
    // aim guide
    const showGuide = this.aiming || (this.hover && Input.lastDevice !== 'touch') || this.firstShot;
    if ((this.state === 'play' || this.state === 'roll') && showGuide) {
      const G = this.guide();
      G.pts.forEach((p, i) => { g.fillStyle = `rgba(255,240,200,${0.55 - i * 0.008})`; g.beginPath(); g.arc(p[0], p[1], 2.4, 0, TAU); g.fill(); });
      if (G.hit) { g.strokeStyle = 'rgba(255,240,200,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(G.hit.x, G.hit.y, BR + 4, 0, TAU); g.stroke(); }
    }
    // the string of jewels (hidden inside the jewel box until they come out)
    for (const b of B) {
      if (b.s < -2) continue;
      let x = b.x, y = b.y;
      if (b.ft > 0) { b.ft -= 1 / 60; const k = clamp(1 - b.ft / 0.1, 0, 1); x = lerp(b.fx, b.x, k); y = lerp(b.fy, b.y, k); }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + 2, y + 4, BR, BR * 0.8, 0, 0, TAU); g.fill();
      this.jewel(g, b.c, x, y);
    }
    // jewel box lid drawn over the first few pixels of track
    const s0 = this.at(0), t0 = this.tangent(4), a0 = Math.atan2(t0[1], t0[0]);
    g.save(); g.translate(s0[0], s0[1]); g.rotate(a0); g.fillStyle = '#5a1420'; roundRect(g, -42, -28, 46, 56, 6); g.fill(); g.strokeStyle = brassGrad(g, -42, -28, 4, 28); g.lineWidth = 3; roundRect(g, -42, -28, 46, 56, 6); g.stroke(); g.fillStyle = '#e4c26a'; g.fillRect(-22, -4, 8, 8); g.restore();
    // shots
    for (const s of this.shots) this.jewel(g, s.c, s.x, s.y);
    // launcher: a brass jeweler's turret
    const c = this.center, m = this.muzzle();
    g.save(); g.translate(c.x, c.y); g.rotate(m.a);
    g.fillStyle = 'rgba(0,0,0,.35)'; roundRect(g, -6, -15, 52, 34, 10); g.fill();
    g.fillStyle = brassGrad(g, 0, -16, 0, 16); roundRect(g, -8, -16, 52, 32, 10); g.fill();
    g.strokeStyle = 'rgba(70,40,10,.6)'; g.lineWidth = 1.5; roundRect(g, -8, -16, 52, 32, 10); g.stroke();
    g.restore();
    g.fillStyle = brassGrad(g, c.x - 28, c.y - 28, c.x + 28, c.y + 28); g.beginPath(); g.arc(c.x, c.y, 28, 0, TAU); g.fill();
    g.fillStyle = '#2a0d12'; g.beginPath(); g.arc(c.x, c.y, 21, 0, TAU); g.fill();
    if (this.state === 'play' || this.state === 'roll') {
      this.jewel(g, this.next, c.x, c.y, 11);
      const bob = Math.sin(t * 5) * 0.8; this.jewel(g, this.cur, m.x, m.y + bob, BR);
    }
    // sparkles and words
    for (const f of this.fx) { const a = 1 - f.t / f.life; glint(g, f.x, f.y, 2 + a * 3, a); }
    for (const w of this.words) {
      const a = w.t < 0.15 ? w.t / 0.15 : clamp((1.4 - w.t) / 0.5, 0, 1), sz = w.big ? 56 : 26;
      g.save(); g.globalAlpha = a; g.lineWidth = w.big ? 6 : 4; g.strokeStyle = 'rgba(40,16,4,.85)'; g.font = `700 ${sz}px "Cormorant Garamond", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeText(w.s, w.x, w.y - w.t * 30); g.fillStyle = '#ffe7a8'; g.fillText(w.s, w.x, w.y - w.t * 30); g.restore();
    }
    // header: level and what it wins
    text(g, `Level ${this.lvl + 1}`, 480, 24, 20, '#f6e7c1', 'center', 700, 'serif');
    this.drawPrizes(g);
    if (this.firstShot && this.lvl === 0 && this.state !== 'lost') {
      const msg = IS_TOUCH || Input.lastDevice === 'touch' ? 'Tap where you want the jewel to go.  Match 3 of a kind!' : 'Click where you want the jewel to go.  Match 3 of a kind!';
      g.fillStyle = 'rgba(20,10,4,.82)'; roundRect(g, 230, 498, 500, 34, 17); g.fill(); text(g, msg, 480, 516, 16, '#fbefd3', 'center', 700);
    } else if (this.stateT < 3 && this.state === 'play' && this.tries > 0) {
      g.fillStyle = 'rgba(20,10,4,.78)'; roundRect(g, 300, 498, 360, 34, 17); g.fill(); text(g, 'A little slower this time. You’ve got this!', 480, 516, 16, '#fbefd3', 'center', 700);
    }
    if (this.state === 'lost' && !this.balls.length) { this.state = 'retry'; this.stateT = 0; }
    if (this.state === 'retry') this.drawRetry(g);
  },
  drawPrizes(g) {
    const x0 = 14, y0 = VH - 104;
    g.fillStyle = 'rgba(20,10,4,.6)'; roundRect(g, x0, y0, 186, 92, 12); g.fill();
    text(g, 'Win this level to collect', x0 + 93, y0 + 15, 12, '#e8d3a0', 'center', 700);
    this.prizes.forEach((e, k) => {
      const cx = x0 + 26 + k * 45, base = y0 + 80;
      g.fillStyle = 'rgba(255,220,150,.08)'; g.fillRect(cx - 20, base - 52, 40, 54);
      drawPiece(g, e, cx, base, 40, 50, !Collection.has(e) || this.state !== 'won');
    });
  },
  drawRetry(g) {
    g.fillStyle = 'rgba(10,5,2,.55)'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = '#f4ecd9'; roundRect(g, 300, 170, 360, 190, 16); g.fill();
    g.strokeStyle = '#b8924a'; g.lineWidth = 2; roundRect(g, 308, 178, 344, 174, 10); g.stroke();
    text(g, 'So close!', 480, 214, 34, '#2a1e12', 'center', 700, 'serif');
    text(g, 'Let’s try again. It’ll go a little slower.', 480, 252, 16, '#4a3a26', 'center', 600);
    Show.button.call({ ui: this.ui }, g, 480, 308, 'Try again', () => { Sfx.select(); this.start(this.lvl); }, true, 0.5 + 0.5 * Math.sin(this.t * 3));
  },

  // ---------- the reveal: the pieces you just won come out of the dark ----------
  beginReveal() {
    this.state = 'reveal'; this.stateT = 0;
    this.reveal = { t: 0, shown: 0, flash: this.prizes.map(() => 0), next: 0.6 };
    for (const e of this.prizes) Assets.img('assets/b/' + e.b.id + '.webp');
  },
  updateReveal(dt) {
    const R = this.reveal; R.t += dt;
    for (let k = 0; k < R.flash.length; k++) R.flash[k] = Math.max(0, R.flash[k] - dt * 1.4);
    if (R.shown < this.prizes.length && R.t >= R.next) {
      R.flash[R.shown] = 1; R.shown++; R.next = R.t + 0.95;
      const t = Sfx.now(), root = [523.25, 587.33, 659.25, 783.99][(R.shown - 1) % 4];
      [1, 1.25, 1.5, 2].forEach((m, k) => Sfx.musicBox(t + k * 0.08, root * m, k === 0));
      Sfx.lightSwitch();
    }
    if (Input.hit('a') && R.shown >= this.prizes.length) Game.playNext();
    if (Input.hit('b')) Game.toCollection(this.prizes[0]);
  },
  revealLayout() {
    const n = this.prizes.length, w = Math.min(210, 880 / n), x0 = 480 - (n * w) / 2;
    return this.prizes.map((e, k) => ({ e, cx: x0 + w * (k + 0.5), base: 330, mw: w - 24, mh: 190 }));
  },
  revealTap(x, y) {
    if (this.uiHit(x, y)) return;
    const R = this.reveal;
    if (R.shown < this.prizes.length) { R.next = 0; return; }   // tap to hurry it along
    for (const p of this.revealLayout()) if (Math.abs(x - p.cx) < p.mw / 2 && y > p.base - p.mh && y < p.base + 60) { Game.openShow(p.e, 'reveal'); return; }
  },
  drawReveal(g) {
    const R = this.reveal, t = this.t;
    const bg = g.createRadialGradient(480, 260, 40, 480, 300, 620); bg.addColorStop(0, '#3a1a12'); bg.addColorStop(1, '#0b0504'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    for (let x = 0; x < VW; x += 34) { const fg = g.createLinearGradient(x, 0, x + 34, 0); fg.addColorStop(0, 'rgba(120,20,30,0)'); fg.addColorStop(0.5, 'rgba(140,28,38,.22)'); fg.addColorStop(1, 'rgba(120,20,30,0)'); g.fillStyle = fg; g.fillRect(x, 0, 34, VH); }
    text(g, R.shown >= this.prizes.length ? 'New in your collection!' : 'You won…', 480, 64, 38, '#ffe7a8', 'center', 700, 'serif');
    g.fillStyle = '#e9dcc0'; g.fillRect(60, 332, 840, 6); g.fillStyle = brassGrad(g, 60, 0, 900, 0); g.fillRect(58, 338, 844, 4);
    this.revealLayout().forEach((p, k) => {
      const on = k < R.shown, f = R.flash[k];
      if (on) {
        g.save(); g.globalCompositeOperation = 'lighter';
        const sg = g.createRadialGradient(p.cx, p.base - 90, 10, p.cx, p.base - 80, 150); sg.addColorStop(0, `rgba(255,220,160,${0.22 + f * 0.4})`); sg.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = sg; g.fillRect(p.cx - 160, p.base - 240, 320, 300); g.restore();
      }
      const pop = on ? 1 + f * 0.08 : 1;
      drawPiece(g, p.e, p.cx, p.base, p.mw * pop, p.mh * pop, !on);
      if (on && f > 0) { g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 6; s++) { const a = s * TAU / 6 + t; glint(g, p.cx + Math.cos(a) * p.mw * 0.4 * (1.2 - f), p.base - 90 + Math.sin(a) * 70 * (1.2 - f), 4 + f * 6, f); } g.restore(); }
      if (on) {
        const lines = wrap(g, p.e.b.t, p.mw + 10, '700 21px "Cormorant Garamond", Georgia, serif');
        lines.slice(0, 2).forEach((ln, i) => text(g, ln, p.cx, p.base + 30 + i * 22, 21, '#fbefd3', 'center', 700, 'serif'));
        text(g, `${p.e.b.m} · ${p.e.b.y}`, p.cx, p.base + 32 + Math.min(2, lines.length) * 22, 13, '#d9c39a', 'center', 600);
      } else text(g, '?', p.cx, p.base - 70, 54, 'rgba(230,200,140,.35)', 'center', 700, 'serif');
    });
    if (R.shown >= this.prizes.length) {
      const k = 0.5 + 0.5 * Math.sin(t * 3);
      const done = Collection.allDone();
      Show.button.call({ ui: this.ui }, g, 600, 488, done ? 'Play again' : `Play level ${this.lvl + 2}`, () => Game.playNext(), true, k);
      Show.button.call({ ui: this.ui }, g, 350, 488, 'See my collection', () => Game.toCollection(this.prizes[0]), false);
      text(g, 'Tap a piece to take a closer look', 480, 440, 14, 'rgba(240,220,180,.7)', 'center', 600);
    }
  },
};
