// Pollack’s Treasure Hunt — the puzzle: a string of jewels rolls along a brass track toward the vault.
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
const POWERS = {
  slow: { word: 'Slow down!', col: '#9fd3ff' },
  back: { word: 'Reverse!', col: '#b6ff9f' },
  bomb: { word: 'Boom!', col: '#ffb46b' },
  sparkle: { word: 'Sparkle!', col: '#fff1a8' },
  paint: { word: 'Colour splash!', col: '#ffb3e0' },
  magnet: { word: 'Magnet!', col: '#ff8f8f' },
};
// each level belongs to one of the six sets in Michael's Baranger album: its prizes come from that set,
// and the room takes on that set's colour and its own little tune
const SET_STYLE = [
  { tint: 'rgba(255,120,150,.16)', bpm: 84, lead: 'sine', key: 5 },      // Weddings & Romance
  { tint: 'rgba(170,220,255,.12)', bpm: 96, lead: 'triangle', key: 2 },  // Diamonds & Jewelers
  { tint: 'rgba(190,130,255,.15)', bpm: 88, lead: 'sine', key: 7 },      // Storybook & Fantasy
  { tint: 'rgba(255,190,90,.14)', bpm: 104, lead: 'triangle', key: 0 },  // Music & Merriment
  { tint: 'rgba(255,150,80,.13)', bpm: 100, lead: 'square', key: -2 },   // Trains, Coaches & Rockets
  { tint: 'rgba(255,110,90,.13)', bpm: 92, lead: 'triangle', key: 3 },   // Americana & Old Times
];
const setOf = n => n % SET_STYLE.length;
const PW_TIPS = {
  slow: 'Hourglass jewel: match it to slow the jewels right down.',
  back: 'Arrow jewel: match it to push the jewels backwards.',
  bomb: 'Burst jewel: match it to blow up the jewels around it.',
  sparkle: 'Star jewel: match it to clear more jewels of its colour.',
  paint: 'Paint jewel: match it to turn its neighbours the same colour.',
  magnet: 'Magnet jewel: match it to pull jewels away from the end.',
};
const SPAN = x => clamp((x - VW / 2) / 520, -0.8, 0.8);   // stereo position for a sound at screen x
const BR = 16, BD = 32;   // jewel radius / diameter (px)
const SHAPES = ['oval', 'arch', 'heart', 'zigzag', 'square', 'diamond', 'flower', 'wave', 'clover'];
// every level is played in a real room of the museum (assets/mus/room0..7); odd rooms get a neon-sign track
const ROOM_NAMES = ['The Grand Gallery', 'The Baranger Wall', 'The Ice Cold Corner', 'Statue Row', 'Diamonds on Parade', 'The Hamm\u2019s Bear Hall', 'The Shelf of Wonders', 'The Whiskey Gentleman', 'The Restoration Workshop', 'The Flea Market at Dawn', 'The Jeweler\u2019s Vault'];
const LEVEL_ART = n => 'assets/art/lv' + (n % 11) + '.webp';

const Puzzle = {
  lvl: 0, path: null, L: 0, balls: [], shots: [], fx: [], rings: [], bolts: [], words: [], t: 0,
  state: 'play', stateT: 0, aim: { x: 480, y: 120 }, aiming: false, hover: false, cool: 0,
  cur: 0, next: 1, speed: 30, colors: 3, firstShot: true, board: null, sprites: null, gloss: null, center: null, ui: [], reveal: null,
  score: 0, shownScore: 0, shake: 0, flash: 0, flashCol: '255,220,140', zoomP: 0, hitstop: 0, streak: 0, intro: 0, muzzleFx: 0, recoil: 0, slowT: 0, backT: 0, beat: 0, bonus: null, swapHint: 0, swapped: false,
  daily: false, boss: false, undo: null, undos: 3, meter: 0, starReady: false, ghosts: [], floater: null, floatT: 12, freezeT: 0, scorePulse: 0, swapAnim: 0, meterShow: 0,

  // ---------- level setup ----------
  tkey() { return this.daily ? 'daily' : this.lvl; },
  // pausing: the Menu button, or the phone locking, freezes the level behind a card instead of losing it
  pause() {
    if (Game.scene !== 'puzzle' || (this.state !== 'play' && this.state !== 'roll')) return false;
    if (!this.paused) { this.paused = true; this.aiming = false; this.pauseT = 0; Music.stop(0.3); Sfx.select(); }
    return true;
  },
  // level one: an animated finger shows where to tap, on a jewel that matches the one in the launcher
  drawFinger(g, t) {
    const B = this.balls.filter(b => b.s > 60 && b.s < this.L * 0.5), tg = B.find(b => b.c === this.cur) || B[0]; if (!tg) return;
    const u = (t * 0.6) % 1, mv = Theme.ease.inOut(clamp(u / 0.45, 0, 1)), tap = clamp((u - 0.5) / 0.15, 0, 1), up = clamp((u - 0.75) / 0.25, 0, 1);
    const sx = this.center.x + 60, sy = this.center.y + 40, x = lerp(sx, tg.x + 10, mv), y = lerp(sy, tg.y + 20, mv) + tap * 6 - up * 10, a = 1 - up;
    g.save(); g.globalAlpha = a;
    if (tap > 0) { g.strokeStyle = `rgba(255,236,170,${1 - tap})`; g.lineWidth = 3; g.beginPath(); g.arc(tg.x, tg.y, BR + 6 + tap * 16, 0, TAU); g.stroke(); }
    g.strokeStyle = '#fff6dc'; g.lineWidth = 3; g.globalAlpha = a * (0.6 + 0.4 * Math.sin(t * 8)); g.beginPath(); g.arc(tg.x, tg.y, BR + 5, 0, TAU); g.stroke(); g.globalAlpha = a;
    g.translate(x, y); g.rotate(-0.45); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 10; g.shadowOffsetY = 4;   // a simple white hand, pointing up-left
    g.fillStyle = '#fff8ea'; Theme.rr(g, -7, -4, 14, 34, 7); g.fill(); Theme.rr(g, -9, 18, 30, 30, 10); g.fill();
    for (let k = 0; k < 3; k++) { Theme.rr(g, 6 + k * 0.5, 12 + k * 7, 12, 10, 5); g.fill(); }
    g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(120,80,30,.45)'; g.lineWidth = 1.2; Theme.rr(g, -7, -4, 14, 34, 7); g.stroke();
    g.restore();
  },
  drawPause(g) {
    this.pauseT = (this.pauseT || 0) + 1 / 60; const a = Theme.ease.out(this.pauseT / 0.3);
    g.fillStyle = `rgba(4,6,12,${0.66 * a})`; g.fillRect(0, 0, VW, VH);
    g.save(); g.globalAlpha = a; Theme.panel(g, 290, 150, 380, 250, { r: 22 });
    Theme.foil(g, 'Paused', 480, 198, 40, FONT.display, 700);
    text(g, 'Your jewels will wait right here.', 480, 238, 17, UI.text, 'center', 600);
    Theme.button(this.ui, g, 480, 294, 280, 60, 'Keep playing', () => { Sfx.select(); this.paused = false; }, { main: true, t: this.t, icon: 'play', size: 21 });
    Theme.button(this.ui, g, 480, 362, 280, 50, 'Back to the menu', () => { this.paused = false; Game.toMenu(); }, { icon: 'back', size: 18 });
    g.restore();
  },
  params(n) {
    const tries = Save.data.tries[this.tkey()] || 0, boss = this.boss, easy = !!Save.data.easy;
    return {
      // 500 levels that get steadily harder: the first 20 ramp up quickly, then every level adds a little more
      // (longer strings, faster jewels, a sixth colour from level 181). Losses still slow a level down; Easy mode slows all of them.
      // (Nick, Dec 27: "starts way too easy too quick") level 1 now starts with a real string, four colours and
      // brisk jewels; the first 15 levels climb fast, then every level adds a little more up to 500.
      count: Math.min(108, Math.round(Math.min(86, 58 + n * 2) + 18 * clamp((n - 15) / 485, 0, 1)) + (boss ? 10 : 0)) - (easy ? 14 : 0),
      colors: Math.max(3, (n < 8 ? 4 : n < 80 ? 5 : 6) - (easy ? 1 : 0)),
      speed: (Math.min(56, 44 + n * 0.8) + 12 * clamp((n - 15) / 485, 0, 1)) * Math.max(0.45, Math.pow(0.85, tries)) * (easy ? 0.7 : 1),
      powers: n < 1 ? 0.05 : lerp(0.07, 0.05, clamp(n / 500, 0, 1)),
      tries,
    };
  },
  start(n, daily = false) {
    this.lvl = n; this.banked = 0; this.daily = daily; this.paused = false; this.champGo = false; this.bestChain = 0; this.boss = !daily && (n + 1) % 10 === 0; const P = this.params(n);
    this.speed = P.speed; this.colors = P.colors; this.tries = P.tries;
    this.shape = SHAPES[n % SHAPES.length]; this.mirror = Math.floor(n / SHAPES.length) % 2 === 1;
    this.buildPath(); this.makeBoard(); this.makeSprites();
    const R = rng((daily ? Daily.day() * 7919 : n * 977) + 13 + P.tries * 31);
    const list = []; let c = Math.floor(R() * P.colors), run = 0, lastPw = -9;
    for (let i = 0; i < P.count; i++) {
      // short runs of the same jewel, so there's always something easy to aim at
      if (run <= 0) { let nc; do nc = Math.floor(R() * P.colors); while (nc === c && P.colors > 1); c = nc; run = 1 + Math.floor(R() * (n < 4 ? 2.6 : lerp(2.3, 1.8, clamp(n / 500, 0, 1)))); }
      run--;
      const b = { s: 0, c, x: 0, y: 0 };
      if (i > 4 && i - lastPw > 7 && R() < P.powers) { b.pw = ['slow', 'back', 'bomb', 'sparkle', 'paint', 'magnet'][Math.floor(R() * (n < 3 ? 4 : 6))]; lastPw = i; }
      list.push(b);
    }
    list.forEach((b, i) => b.s = (i - P.count) * BD);   // index 0 = the back of the string
    this.balls = list;
    this.shots = []; this.fx = []; this.rings = []; this.bolts = []; this.words = []; this.conf = []; this.glow = []; this.t = 0; this.state = 'roll'; this.stateT = 0; this.cool = 0.3;
    this.score = 0; this.shownScore = 0; this.shake = 0; this.flash = 0; this.zoomP = 0; this.hitstop = 0; this.streak = 0; this.intro = 2.6; this.muzzleFx = 0; this.slowT = 0; this.backT = 0; this.bonus = null; this.recoil = 0;
    this.meter = 0; this.meterShow = 0; this.starReady = false; this.ghosts = []; this.floater = null; this.floatT = 9 + Math.random() * 5; this.freezeT = 0; this.scorePulse = 0; this.swapAnim = 0;
    this.cur = this.pickColor(); this.next = this.pickColor();
    this.aim = { x: this.center.x, y: this.center.y - 200 }; this.aiming = false;
    this.prizes = !Collection.moreToWin() || (daily && Daily.done()) ? [] : Collection.offer(setOf(n)); this.ui = []; this.undo = null; this.undos = 3; this.pwTip = null;
    for (const e of this.prizes) Assets.img('assets/b/' + e.b.id + '.webp');
    this.positions();
    Sfx.tone(Sfx.now(), 0.4, { f: 196, f2: 392, type: 'triangle', gain: 0.04 });
  },
  buildPath() {
    const raw = [], sh = this.shape; let push = (x, y) => raw.push([this.mirror ? VW - x : x, y]);
    let launcher = [480, 296];
    if (sh === 'oval' || sh === 'square' || sh === 'heart' || sh === 'diamond' || sh === 'flower' || sh === 'clover') {
      const cx = 480, cy = 298, N = 2600, turns = sh === 'heart' ? 1.3 : 1.62;
      const a0 = sh === 'square' || sh === 'diamond' ? -Math.PI / 2 : Math.PI;
      for (let i = 0; i <= N; i++) {
        const u = i / N, a = a0 + u * turns * TAU;
        if (sh === 'heart') {   // a heart-shaped spiral: classic heart curve, shrinking toward the middle
          const tt = a - Math.PI, k = lerp(1, 0.6, u);
          const hx = 16 * Math.pow(Math.sin(tt), 3), hy = 13 * Math.cos(tt) - 3 * Math.cos(2 * tt) - 1.5 * Math.cos(3 * tt) - 0.5 * Math.cos(4 * tt) + 3;
          push(cx + hx * 25.5 * k, cy - 8 - hy * 15.5 * k);
        } else if (sh === 'square') {   // a rounded-square spiral
          const rx = lerp(410, 160, u), ry = lerp(212, 100, u), ca = Math.cos(a), sa = Math.sin(a);
          push(cx + Math.sign(ca) * Math.pow(Math.abs(ca), 0.55) * rx, cy + Math.sign(sa) * Math.pow(Math.abs(sa), 0.55) * ry);
        } else if (sh === 'diamond') {   // a cut-diamond spiral: corners at top, bottom and both sides
          const rx = lerp(450, 172, u), ry = lerp(226, 104, u), ca = Math.cos(a), sa = Math.sin(a), k = 1 / (Math.abs(ca) + Math.abs(sa));
          const sx = ca * k, sy = sa * k, r = 1 + 0.18 * (1 - Math.abs(Math.abs(ca) - Math.abs(sa)));   // soften the corners a little
          push(cx + sx * rx * r, cy + sy * ry * r);
        } else if (sh === 'flower') {   // a five-petal flower spiral: the track swells out and in like petals
          const k = lerp(1, 0.52, u) * (1 + 0.2 * Math.cos(5 * (a - Math.PI))), rx = 372, ry = 194;
          push(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
        } else if (sh === 'clover') {   // a four-leaf clover spiral
          const k = lerp(1, 0.52, u) * (1 + 0.15 * Math.cos(4 * (a - Math.PI) + Math.PI)), rx = 384, ry = 200;
          push(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
        } else push(cx + Math.cos(a) * lerp(418, 158, u), cy + Math.sin(a) * lerp(214, 98, u));
      }
      launcher = [480, sh === 'heart' ? 292 : 298];
    } else if (sh === 'arch') {   // three nested arches with U-turns at the bottom; launcher sits underneath
      const cx = 480, cy = 446, arcs = [[404, 366], [314, 276], [224, 186]];
      arcs.forEach(([rx, ry], i) => {
        const fwd = i % 2 === 0;
        for (let k = 0; k <= 400; k++) { const u = k / 400, a = fwd ? Math.PI + u * Math.PI : TAU - u * Math.PI; push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); }
        if (i < arcs.length - 1) {   // U-turn below the line
          const r = (rx - arcs[i + 1][0]) / 2, side = fwd ? 1 : -1, ux = cx + side * (rx - r);
          for (let k = 1; k < 60; k++) { const u = k / 60, a = side > 0 ? u * Math.PI : Math.PI - u * Math.PI; push(ux + Math.cos(a) * r, cy + Math.sin(a) * r); }
        }
      });
      launcher = [480, 452];
    } else if (sh === 'zigzag' || sh === 'wave') {   // rows back and forth, flowing down toward the launcher (wave: the rows ripple)
      const rows = [96, 178, 260, 342], x0 = 110, x1 = 850, r = 41, W = sh === 'wave' ? 13 : 0, push0 = push;
      push = (x, y) => push0(x, y + W * Math.sin((x - x0) / (x1 - x0) * TAU * 3) * Math.max(0, Math.min(1, (x - x0) / 60, (x1 - x) / 60)));
      push(70, rows[0]);
      rows.forEach((y, i) => {
        const fwd = i % 2 === 0, last = i === rows.length - 1;
        const xa = fwd ? x0 : x1, xb = last ? 480 : fwd ? x1 : x0;
        for (let k = 0; k <= 200; k++) push(lerp(xa, xb, k / 200), y);
        if (!last) { const cxu = fwd ? x1 : x0; for (let k = 1; k < 60; k++) { const a = -Math.PI / 2 + (k / 60) * Math.PI; push(cxu + (fwd ? 1 : -1) * Math.cos(a) * r, y + r + Math.sin(a) * r); } }
      });
      launcher = [480, 474];
    }
    // resample every 2 px of length
    const P = [raw[0]]; let acc = 0;
    for (let i = 1; i < raw.length; i++) {
      let [x0, y0] = raw[i - 1]; const [x1, y1] = raw[i]; let d = Math.hypot(x1 - x0, y1 - y0);
      while (acc + d >= 2) { const f = (2 - acc) / d; x0 = x0 + (x1 - x0) * f; y0 = y0 + (y1 - y0) * f; P.push([x0, y0]); d = Math.hypot(x1 - x0, y1 - y0); acc = 0; }
      acc += d;
    }
    this.path = P; this.L = (P.length - 1) * 2; this.center = { x: this.mirror ? VW - launcher[0] : launcher[0], y: launcher[1] };
  },
  at(s) {
    const P = this.path, f = clamp(s, 0, this.L) / 2, i = Math.min(P.length - 2, Math.floor(f)), k = f - i;
    return [lerp(P[i][0], P[i + 1][0], k), lerp(P[i][1], P[i + 1][1], k)];
  },
  tangent(s) { const a = this.at(s - 3), b = this.at(s + 3), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; },
  pickColor() {
    const B = this.balls, live = [...new Set(B.map(b => b.c))];
    if (!live.length) return 0;
    // half the time, hand over a colour from near the front of the string (helpful when it matters)
    if (Math.random() < 0.5) { const front = B.filter(b => b.s > 0).slice(-8); if (front.length) return front[Math.floor(Math.random() * front.length)].c; }
    return live[Math.floor(Math.random() * live.length)];
  },
  // gentle aim help: a shot that's a hair off a matching jewel (and has a clear line to it) is nudged onto it
  assist(a) {
    const c = this.center; let best = null, bd = 0.05;
    for (const b of this.balls) { if (b.s < 0 || b.c !== this.cur) continue; const d = Math.abs(wrapAngle(Math.atan2(b.y - c.y, b.x - c.x) - a)); if (d < bd) { bd = d; best = b; } }
    if (!best) return a;
    const ta = Math.atan2(best.y - c.y, best.x - c.x), dist = Math.hypot(best.x - c.x, best.y - c.y), dx = Math.cos(ta), dy = Math.sin(ta);
    for (const b of this.balls) { if (b === best || b.s < 0) continue; const px = b.x - c.x, py = b.y - c.y, along = px * dx + py * dy; if (along > 0 && along < dist - BD * 0.5 && Math.abs(px * dy - py * dx) < BD * 0.85) return a; }
    return ta;
  },
  muzzle() { const c = this.center, a = this.assist(Math.atan2(this.aim.y - c.y, this.aim.x - c.x)), r = 34 - this.recoil * 8; return { a, x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; },

  // ---------- art, drawn once per level ----------
  makeBoard() {
    const c = document.createElement('canvas'), S = HI(); c.width = Math.round(VW * S); c.height = Math.round(VH * S);
    const g = c.getContext('2d'); g.scale(S, S);
    // behind the track: a real photograph of the museum, softened and dimmed so the jewels stand out
    // behind the track: this level's own painted room
    const art = Assets.img(LEVEL_ART(this.lvl)), stage = Assets.img('assets/art/menu.webp'); this.boardPhoto = !!art;
    Assets.img(LEVEL_ART(this.lvl + 1));
    if (art) { Photo.cover(g, art, 0, 0, VW, VH, 1, 0.5, 0.45);
      const dk = g.createRadialGradient(this.center.x, VH / 2, 80, VW / 2, VH / 2, 560); dk.addColorStop(0, 'rgba(4,3,2,.42)'); dk.addColorStop(1, 'rgba(4,3,2,.12)'); g.fillStyle = dk; g.fillRect(0, 0, VW, VH); }
    else if (stage) g.drawImage(Photo.backdrop(this.lvl % 6, 0.5, 2.5), 0, 0, VW, VH);
    else { const bg = g.createLinearGradient(0, 0, VW, VH); bg.addColorStop(0, '#2a2014'); bg.addColorStop(1, '#070504'); g.fillStyle = bg; g.fillRect(0, 0, VW, VH); }
    if (art) { g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = SET_STYLE[setOf(this.lvl)].tint.replace(/[\d.]+\)$/, '.55)'); g.fillRect(0, 0, VW, VH); g.restore(); }
    const lamp = g.createRadialGradient(this.center.x, this.center.y - 80, 40, this.center.x, this.center.y, 640); lamp.addColorStop(0, 'rgba(255,210,150,.12)'); lamp.addColorStop(0.5, 'rgba(0,0,0,0)'); lamp.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = lamp; g.fillRect(0, 0, VW, VH);
    // the groove: brass rails with a velvet channel
    const P = this.path, line = (w, s) => { g.lineWidth = w; g.strokeStyle = s; g.lineJoin = g.lineCap = 'round'; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
    g.save(); g.translate(0, 4); line(48, 'rgba(0,0,0,.5)'); g.restore();
    if (this.lvl % 2 === 1) {   // a vintage neon sign: a dark channel edged with glowing tubes
      const hue = ['255,80,170', '80,220,255', '255,170,60', '140,255,140'][Math.floor(this.lvl / 2) % 4];
      line(44, '#0d0710'); line(36, '#1b0f1e');
      g.save(); g.globalCompositeOperation = 'lighter'; line(46, `rgba(${hue},.10)`); line(42, `rgba(${hue},.18)`); line(40, `rgba(${hue},.9)`); line(38, '#1b0f1e'); g.restore();
      g.save(); g.globalCompositeOperation = 'source-over'; line(37, '#140a17'); g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; line(2, `rgba(${hue},.25)`); g.restore();
    } else {
      line(46, '#4a300c'); line(43, '#f6d47a'); line(39, '#a8761f'); line(36, '#0b0806'); line(29, '#1c160f'); g.save(); g.globalCompositeOperation = 'lighter'; line(14, 'rgba(255,200,120,.05)'); g.restore();
      g.save(); g.translate(-0.8, -1.2); line(1.4, 'rgba(255,240,190,.4)'); g.restore();
    }
    for (let s = 20; s < this.L; s += 46) { const p = this.at(s), t = this.tangent(s); for (const side of [-1, 1]) { const x = p[0] - t[1] * 20.5 * side, y = p[1] + t[0] * 20.5 * side; g.fillStyle = 'rgba(255,240,190,.65)'; g.beginPath(); g.arc(x, y, 1.1, 0, TAU); g.fill(); } }
    // the vault at the end of the line
    const e = this.at(this.L);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(e[0] + 2, e[1] + 4, 30, 0, TAU); g.fill();
    { const bz = g.createLinearGradient(e[0] - 30, e[1] - 30, e[0] + 30, e[1] + 30); bz.addColorStop(0, '#fff0bd'); bz.addColorStop(0.4, '#c8901f'); bz.addColorStop(0.75, '#5e3a08'); bz.addColorStop(1, '#e8bf5e'); g.fillStyle = bz; g.beginPath(); g.arc(e[0], e[1], 30, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,22,4,.8)'; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = goldFill(g, e[1] - 24, e[1] + 24); g.beginPath(); g.arc(e[0], e[1], 23, 0, TAU); g.fill();
    { const hole = g.createRadialGradient(e[0], e[1] - 4, 2, e[0], e[1], 19); hole.addColorStop(0, '#3a0a0e'); hole.addColorStop(0.6, '#120405'); hole.addColorStop(1, '#000'); g.fillStyle = hole; g.beginPath(); g.arc(e[0], e[1], 18, 0, TAU); g.fill(); }
    for (let k = 0; k < 12; k++) { const a = k * TAU / 12, x = e[0] + Math.cos(a) * 26.5, y = e[1] + Math.sin(a) * 26.5; g.fillStyle = k % 3 ? '#fff3c4' : '#e0304a'; g.beginPath(); g.arc(x, y, k % 3 ? 1.4 : 2.2, 0, TAU); g.fill(); if (!(k % 3)) { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(x - 0.6, y - 0.6, 0.7, 0, TAU); g.fill(); } }
    // launcher's velvet pad
    const cn = this.center, pad = g.createRadialGradient(cn.x, cn.y - 10, 4, cn.x, cn.y, 58); pad.addColorStop(0, '#3a2e1c'); pad.addColorStop(1, '#0a0705');
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(cn.x, cn.y + 4, 58, 0, TAU); g.fill();
    g.fillStyle = pad; g.beginPath(); g.arc(cn.x, cn.y, 56, 0, TAU); g.fill();
    g.strokeStyle = goldFill(g, cn.y - 56, cn.y + 56); g.lineWidth = 4; g.beginPath(); g.arc(cn.x, cn.y, 56, 0, TAU); g.stroke();
    for (let k = 0; k < 24; k++) { const a = k * TAU / 24; g.fillStyle = k % 6 ? 'rgba(255,230,160,.35)' : '#f0cf73'; g.beginPath(); g.arc(cn.x + Math.cos(a) * 49, cn.y + Math.sin(a) * 49, k % 6 ? 1 : 2, 0, TAU); g.fill(); }
    this.board = c;
  },
  makeSprites() {
    if (this.sprites) return;
    const S = 3, R = BR * S, size = R * 2 + 8, o = R + 4;
    this.sprites = JEWELS.map(J => {
      const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
      // a brilliant-cut stone in a thin gold bezel: sixteen crown facets lit from the top left, an octagonal table
      const bz = g.createLinearGradient(o - R, o - R, o + R, o + R); bz.addColorStop(0, '#fff3c4'); bz.addColorStop(0.3, '#e7b74a'); bz.addColorStop(0.65, '#8a5a12'); bz.addColorStop(1, '#f2cf73');
      g.fillStyle = bz; g.beginPath(); g.arc(o, o, R, 0, TAU); g.fill();
      const Rg = R * 0.88, gr = g.createRadialGradient(o - R * 0.25, o - R * 0.3, R * 0.05, o, o, Rg); gr.addColorStop(0, J.hi); gr.addColorStop(0.55, J.c); gr.addColorStop(1, J.lo);
      g.fillStyle = gr; g.beginPath(); g.arc(o, o, Rg, 0, TAU); g.fill();
      const L = -2.3, tR = Rg * 0.5, P = (a, rr) => [o + Math.cos(a) * rr, o + Math.sin(a) * rr];
      for (let k = 0; k < 16; k++) {
        const a0 = k * TAU / 16, a1 = (k + 1) * TAU / 16, am = (a0 + a1) / 2, lit = Math.cos(am - L);
        const t0 = P(Math.round(k / 2) * TAU / 8, tR), o0 = P(a0, Rg), o1 = P(a1, Rg), t1 = P(Math.round((k + 1) / 2) * TAU / 8, tR);
        g.beginPath(); g.moveTo(...t0); g.lineTo(...o0); g.lineTo(...o1); g.lineTo(...t1); g.closePath();
        g.fillStyle = lit > 0 ? `rgba(255,255,255,${0.05 + lit * (k % 2 ? 0.22 : 0.32)})` : `rgba(0,0,0,${-lit * (k % 2 ? 0.22 : 0.32)})`; g.fill();
        g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.stroke();
      }
      g.beginPath(); for (let k = 0; k <= 8; k++) g.lineTo(...P(k * TAU / 8, tR)); g.closePath();
      const tg = g.createLinearGradient(o - tR, o - tR, o + tR, o + tR); tg.addColorStop(0, J.hi); tg.addColorStop(1, J.c); g.fillStyle = tg; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; g.stroke();
      // a raised symbol, so the jewels can be told apart by shape as well as colour
      g.fillStyle = 'rgba(255,255,255,.78)'; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; const r = R * 0.27;
      g.beginPath();
      if (J.sym === 'heart') { g.moveTo(o, o + r); g.bezierCurveTo(o - r * 1.6, o - r * 0.2, o - r * 0.6, o - r * 1.3, o, o - r * 0.4); g.bezierCurveTo(o + r * 0.6, o - r * 1.3, o + r * 1.6, o - r * 0.2, o, o + r); g.fill(); }
      else if (J.sym === 'diamond') { g.moveTo(o, o - r * 1.2); g.lineTo(o + r * 0.85, o); g.lineTo(o, o + r * 1.2); g.lineTo(o - r * 0.85, o); g.closePath(); g.fill(); }
      else if (J.sym === 'square') { g.rect(o - r * 0.8, o - r * 0.8, r * 1.6, r * 1.6); g.fill(); }
      else if (J.sym === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.5 : r * 1.2; g.lineTo(o + Math.cos(a) * rr, o + Math.sin(a) * rr); } g.closePath(); g.fill(); }
      else if (J.sym === 'drop') { g.moveTo(o, o - r * 1.25); g.quadraticCurveTo(o + r * 1.1, o + r * 0.2, o, o + r); g.quadraticCurveTo(o - r * 1.1, o + r * 0.2, o, o - r * 1.25); g.fill(); }
      else { g.arc(o, o, r * 0.85, 0, TAU); g.stroke(); }
      return c;
    });
    // gloss and rim stay put while the jewel rolls underneath
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
    const sh = g.createRadialGradient(o - R * 0.36, o - R * 0.42, 0, o - R * 0.36, o - R * 0.42, R * 0.42); sh.addColorStop(0, 'rgba(255,255,255,.95)'); sh.addColorStop(0.35, 'rgba(255,255,255,.35)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh; g.beginPath(); g.arc(o, o, R, 0, TAU); g.fill();
    const rim = g.createRadialGradient(o, o, R * 0.7, o, o, R); rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = rim; g.beginPath(); g.arc(o, o, R, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(o + R * 0.35, o + R * 0.55, R * 0.18, R * 0.08, -0.6, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.6; g.lineCap = 'round'; const gx = o - R * 0.42, gy = o - R * 0.46, gs = R * 0.24;
    g.beginPath(); g.moveTo(gx - gs, gy); g.lineTo(gx + gs, gy); g.moveTo(gx, gy - gs); g.lineTo(gx, gy + gs); g.stroke();
    this.gloss = c;
  },
  jewel(g, c, x, y, r = BR, rot = 0) {
    const k = r / BR, half = (BR + 4 / 3) * k;
    if (rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(this.sprites[c], -half, -half, half * 2, half * 2); g.restore(); }
    else g.drawImage(this.sprites[c], x - half, y - half, half * 2, half * 2);
    g.drawImage(this.gloss, x - half, y - half, half * 2, half * 2);
  },
  powerIcon(g, pw, x, y, t) {
    const P = POWERS[pw];
    g.save(); g.globalCompositeOperation = 'lighter'; const a = 0.5 + 0.5 * Math.sin(t * 6 + x * 0.05);
    const gg = g.createRadialGradient(x, y, BR * 0.6, x, y, BR * 1.6); gg.addColorStop(0, 'rgba(255,230,150,0)'); gg.addColorStop(0.6, `rgba(255,230,150,${0.25 + a * 0.3})`); gg.addColorStop(1, 'rgba(255,230,150,0)'); g.fillStyle = gg; g.fillRect(x - BR * 1.7, y - BR * 1.7, BR * 3.4, BR * 3.4);
    g.restore();
    g.strokeStyle = goldFill(g, y - BR, y + BR); g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, BR + 1, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(20,10,4,.75)'; g.beginPath(); g.arc(x, y, 8.5, 0, TAU); g.fill();
    g.strokeStyle = P.col; g.fillStyle = P.col; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath();
    if (pw === 'slow') { g.moveTo(x - 4, y - 5); g.lineTo(x + 4, y - 5); g.lineTo(x - 4, y + 5); g.lineTo(x + 4, y + 5); g.closePath(); g.stroke(); }
    else if (pw === 'back') { g.arc(x, y, 4.5, -0.3, Math.PI * 1.3); g.stroke(); g.beginPath(); g.moveTo(x + 4.4, y - 4); g.lineTo(x + 4.6, y + 0.5); g.lineTo(x + 0.5, y - 1); g.closePath(); g.fill(); }
    else if (pw === 'bomb') { for (let k = 0; k < 8; k++) { const a = k * TAU / 8; g.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2); g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); } g.stroke(); }
    else if (pw === 'paint') { g.moveTo(x, y - 6); g.quadraticCurveTo(x + 6, y + 1, x, y + 5); g.quadraticCurveTo(x - 6, y + 1, x, y - 6); g.fill(); }
    else if (pw === 'magnet') { g.lineWidth = 2.4; g.arc(x, y - 1, 4.5, Math.PI, 0, true); g.moveTo(x - 4.5, y - 1); g.lineTo(x - 4.5, y - 5); g.moveTo(x + 4.5, y - 1); g.lineTo(x + 4.5, y - 5); g.stroke(); }
    else star(g, x, y, 6);
  },

  // ---------- simulation ----------
  positions() { for (const b of this.balls) { const p = this.at(b.s); b.x = p[0]; b.y = p[1]; } },
  update(dt) {
    if (this.paused) return;
    if (this.hitstop > 0) { this.hitstop -= dt; dt *= 0.3; }   // a moment of slow motion on a big chain
    this.flash = Math.max(0, this.flash - dt * 2.2); this.zoomP = Math.max(0, this.zoomP - dt * 3); this.intro = Math.max(0, this.intro - dt); this.muzzleFx = Math.max(0, this.muzzleFx - dt * 5);
    this.t += dt; this.stateT += dt; this.cool -= dt; this.shake = Math.max(0, this.shake - dt * 2.5); this.recoil = Math.max(0, this.recoil - dt * 6);
    this.shownScore = Math.min(this.score, this.shownScore + Math.max(1, (this.score - this.shownScore) * dt * 8));
    if (this.score > (this.banked || 0)) { Stats.add('points', this.score - (this.banked || 0)); this.banked = this.score; }   // every point also goes on the all-time tally
    for (const f of this.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.g || 260) * dt; f.rot = (f.rot || 0) + (f.vr || 0) * dt; }
    this.fx = this.fx.filter(f => f.t < f.life);
    for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < r.life);
    for (const b of this.bolts) b.t += dt; this.bolts = this.bolts.filter(b => b.t < 0.35);
    for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < 1.5);
    for (const c of this.conf || []) { c.t += dt; c.vy = Math.min(c.vy + 300 * dt, 150); c.vx *= 1 - dt * 1.4; c.x += (c.vx + Math.sin(c.t * c.w + c.p) * 30) * dt; c.y += c.vy * dt; c.r += c.vr * dt; }
    this.conf = (this.conf || []).filter(c => c.y < VH + 20 && c.t < 6);
    for (const q of this.glow || []) q.t += dt; this.glow = (this.glow || []).filter(q => q.t < q.life);
    for (const s of this.shots) { s.trail.unshift([s.x, s.y]); if (s.trail.length > (s.star ? 12 : 7)) s.trail.pop(); }
    for (const q of this.ghosts) q.t += dt; this.ghosts = this.ghosts.filter(q => q.t < 0.28);
    this.scorePulse = Math.max(0, this.scorePulse - dt * 3.5); this.swapAnim = Math.max(0, this.swapAnim - dt * 7); this.meterShow += (this.meter - this.meterShow) * Math.min(1, dt * 6);
    if (this.state === 'reveal') { this.updateReveal(dt); return; }
    if (this.state === 'won') { this.updateBonus(dt); return; }
    if (this.state === 'lost') {
      for (const b of this.balls) b.s += 700 * dt;
      const before = this.balls.length; this.balls = this.balls.filter(b => b.s < this.L);
      if (this.balls.length < before && Math.random() < 0.5) Sfx.tone(Sfx.now(), 0.12, { f: 300 + Math.random() * 80, f2: 120, gain: 0.03 });
      this.positions(); return;
    }
    if (this.state === 'retry') return;
    const B = this.balls;
    this.slowT = Math.max(0, this.slowT - dt); this.backT = Math.max(0, this.backT - dt); this.freezeT = Math.max(0, this.freezeT - dt);
    if (!Music.on || Music.mode !== 'level') Music.play(this.lvl, false, SET_STYLE[setOf(this.lvl)]);
    if (B.length) Music.heat = clamp((B[B.length - 1].s / this.L - 0.62) / 0.3, 0, 1);
    this.updateFloater(dt);
    // keyboard aiming
    if (Input.held('left') || Input.held('right')) { const m = this.muzzle(), a = m.a + (Input.held('left') ? -1 : 1) * dt * 2.2; this.aim = { x: this.center.x + Math.cos(a) * 200, y: this.center.y + Math.sin(a) * 200 }; this.hover = true; }
    if (Input.hit('a')) this.fire();
    if (Input.hit('up') || Input.hit('down')) this.swap();
    // the back of the string is pushed along; anything it touches gets pushed too
    if (B.length) {
      const front = B[B.length - 1].s, k = front / this.L;
      let v = this.state === 'roll' ? 340 : this.speed;
      if (this.state === 'roll' && front > this.L * 0.22) { this.state = 'play'; this.stateT = 0; }
      if (this.state === 'play') {
        if (k > 0.8) v *= 0.36; else if (k > 0.68) v *= 0.65;   // slow right down near the vault
        if (this.slowT > 0) v *= 0.35;
        if (this.freezeT > 0) v = 0;   // time stops
        if (k > 0.8) { this.beat -= dt; if (this.beat <= 0) { this.beat = lerp(0.9, 0.45, (k - 0.8) / 0.2); const t = Sfx.now(); Sfx.tone(t, 0.12, { f: 70, f2: 50, gain: 0.12 }); Sfx.tone(t + 0.14, 0.1, { f: 65, f2: 48, gain: 0.08 }); } }
      }
      if (this.backT > 0 && this.freezeT <= 0 && this.state === 'play') {   // reverse: the back section rolls backwards
        let e = 0; while (e + 1 < B.length && B[e + 1].s - B[e].s <= BD + 0.5) e++;
        const m = 120 * dt * Math.min(1, this.backT * 2); for (let j = 0; j <= e; j++) B[j].s -= m;
      } else B[0].s += v * dt;
    }
    for (let j = 1; j < B.length; j++) { const need = B[j - 1].s + BD - B[j].s; if (need > 0) B[j].s += Math.min(need, 460 * dt); }
    // a gap whose two ends match pulls the front part back to close it (that's how chain reactions happen)
    for (let k = 1; k < B.length; k++) {
      const gap = B[k].s - B[k - 1].s;
      if (gap > BD + 0.5 && B[k].c === B[k - 1].c && B[k].s > 0) {
        let e = k; while (e + 1 < B.length && B[e + 1].s - B[e].s <= BD + 0.5) e++;
        B[k].pull = (B[k].pull || 0) + dt * 900;
        const m = Math.min((380 + B[k].pull) * dt, gap - BD);
        for (let j = k; j <= e; j++) B[j].s -= m;
        if (gap - BD - m <= 0.01) { delete B[k].pull; Sfx.tone(Sfx.now(), 0.07, { f: 1400, gain: 0.05 }); this.shake = Math.max(this.shake, 0.25); if (this.match(k, B[k].combo || 1)) break; }
      } else if (gap > BD + 0.5 && B[k].s > 0 && this.state === 'play') {
        let e = k; while (e + 1 < B.length && B[e + 1].s - B[e].s <= BD + 0.5) e++;
        B[k].drift = Math.min(1, (B[k].drift || 0) + dt * 1.5);
        const m = Math.min(140 * B[k].drift * dt, gap - BD);
        for (let j = k; j <= e; j++) B[j].s -= m;
        if (gap - BD - m <= 0.01) { delete B[k].drift; delete B[k].combo; Sfx.tone(Sfx.now(), 0.05, { f: 700, gain: 0.03 }); }
      }
    }
    this.positions();
    // shots in flight
    for (const sh of this.shots) {
      if (sh.done) continue;
      for (let step = 0; step < 4 && !sh.done; step++) {
        sh.x += sh.vx * dt / 4; sh.y += sh.vy * dt / 4;
        if (sh.x < -40 || sh.x > VW + 40 || sh.y < -40 || sh.y > VH + 40) { sh.done = true; break; }
        const F = this.floater; if (F && !F.got && (F.x - sh.x) ** 2 + (F.y - sh.y) ** 2 < 34 ** 2) this.collectTreasure();
        for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.s < 0) continue; if ((b.x - sh.x) ** 2 + (b.y - sh.y) ** 2 < (BD * 0.9) ** 2) { if (sh.star) this.starBlast(sh.x, sh.y, b.c); else this.insert(i, sh); sh.done = true; break; } }
      }
    }
    this.shots = this.shots.filter(s => !s.done);
    // a newly landed jewel checks for a match once it has settled in
    for (const b of B) if (b.check !== undefined) { b.check -= dt; if (b.check <= 0) { delete b.check; const i = B.indexOf(b); const hit = i >= 0 && this.match(i, 0); this.onLanded(hit); if (hit) break; } }
    if (this.state === 'play' || this.state === 'roll') {
      if (!this.balls.length) this.win();
      else if (this.balls[this.balls.length - 1].s >= this.L) {
        this.state = 'lost'; this.stateT = 0; Music.stop(0.3); Smp.play('lose', { gain: 0.8 }) || Sfx.tone(Sfx.now(), 0.7, { f: 330, f2: 160, type: 'triangle', gain: 0.07 });
        Save.data.tries[this.tkey()] = (Save.data.tries[this.tkey()] || 0) + 1; Stats.add('losses'); Save.write();
      }
    }
  },
  win() {
    if (!this.daily && this.lvl === LEVEL_COUNT - 1 && !Save.data.champion) { Save.data.champion = 1; this.champGo = true; }   // level 500!
    this.state = 'won'; this.stateT = 0; this.claim(); Stats.add('wins'); const st = Stats.d(); st.best = Math.max(st.best || 0, this.score); Music.stop(0.25); Haptic.tap(true); this.floater = null; this.starReady = false;
    this.words.push({ s: this.boss ? 'Grand prize!' : this.daily ? 'Daily puzzle done!' : 'Magnificent!', x: 480, y: 230, t: 0, big: true });
    this.confetti(120, VH + 10, 70, 0.7); this.confetti(840, VH + 10, 70, 0.7); setTimeout(() => this.state === 'won' && this.confetti(480, VH + 10, 80, 0.9), 450);
    this.glow.push({ x: 480, y: 250, t: 0, life: 2.2, r: 520 }); this.shake = 0.5;
    this.bonus = { s: 0, next: 0, n: 0 };
    const t = Sfx.now(); [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => Sfx.musicBox(t + i * 0.09, f, i === 0));
    Smp.play('fanfare', { gain: 0.6 }); Smp.play(this.boss ? 'ovation' : 'applause', { gain: 0.55, at: t + 0.35 });
  },
  // after a win, a ribbon of light races along the empty track to the vault
  updateBonus(dt) {
    const Bn = this.bonus; Bn.s += dt * Math.max(900, this.L / 1.2);
    while (Bn.next < Math.min(Bn.s, this.L)) {
      const p = this.at(Bn.next); this.score += 5; Bn.n++;
      for (let k = 0; k < 2; k++) { const a = Math.random() * TAU; this.fx.push({ x: p[0], y: p[1], vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 40, t: 0, life: 0.6, g: 60 }); }
      if (Bn.n % 4 === 0) Sfx.musicBox(Sfx.now(), [1046.5, 1174.66, 1318.5, 1567.98][(Bn.n / 4) % 4], false);
      Bn.next += 46;
    }
    if (Bn.s >= this.L && this.stateT > 2.2) this.beginReveal();
  },
  insert(i, sh) {
    const B = this.balls, b = B[i], t = this.tangent(b.s), ahead = (sh.x - b.x) * t[0] + (sh.y - b.y) * t[1] >= 0;
    let k, s;
    if (ahead) { k = i + 1; s = b.s + BD; }
    else if (i === 0 || b.s - B[i - 1].s >= BD * 2) { k = i; s = b.s - BD; }
    else { k = i; s = b.s; }
    B.splice(k, 0, { s, c: sh.c, x: sh.x, y: sh.y, fx: sh.x, fy: sh.y, ft: 0.1, check: 0.12, pop: 1, shot: true });
    if (!Smp.play('clink', { gain: 0.42, rate: 0.9 + Math.random() * 0.25, pan: SPAN(sh.x) })) { Sfx.tone(Sfx.now(), 0.05, { f: 900, gain: 0.05 }); Sfx.nz(Sfx.now(), 0.05, { f: 3500, gain: 0.05 }); }
  },
  // a shower of gold and jewel-coloured confetti
  confetti(x, y, n = 90, spread = 1) {
    const cols = ['#ffd56e', '#fff1c6', '#f0b443', '#e8455f', '#3f8cff', '#36c28a', '#ffffff'];
    for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2 * spread, sp = 260 + Math.random() * 420;
      this.conf.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: Math.random() * -0.15, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, w: 3 + Math.random() * 4, p: Math.random() * TAU, s: 4 + Math.random() * 5, c: cols[k % cols.length] }); }
  },
  drawConfetti(g) {
    for (const c of this.conf) { if (c.t < 0) continue; const a = clamp((6 - c.t) / 1, 0, 1); g.save(); g.globalAlpha = a; g.translate(c.x, c.y); g.rotate(c.r); g.scale(1, Math.abs(Math.cos(c.t * c.w + c.p)) * 0.9 + 0.1); g.fillStyle = c.c; g.fillRect(-c.s / 2, -c.s * 0.3, c.s, c.s * 0.6); g.restore(); }
  },
  burst(x, y, c, n = 9) {
    const J = JEWELS[c];
    for (let k = 0; k < n; k++) { const a = Math.random() * TAU, sp = 80 + Math.random() * 200; this.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, t: 0, life: 0.55 + Math.random() * 0.45, shard: k % 2 === 0, col: J.c, vr: (Math.random() - 0.5) * 20 }); }
    this.rings.push({ x, y, t: 0, life: 0.45, c: J.hi });
    this.glow.push({ x, y, t: 0, life: 0.5, r: 90, c: J.hi });
  },
  remove(list, combo, star = false) {
    let mx = 0, my = 0; const fired = [];
    for (const g of list) { mx += g.x; my += g.y; this.burst(g.x, g.y, g.c, star ? 5 : 9); this.ghosts.push({ x: g.x, y: g.y, c: g.c, t: 0 }); if (g.pw) fired.push(g); }
    mx /= list.length; my /= list.length;
    const pts = list.length * 10 * (combo + 1); this.score += pts; this.scorePulse = 1; Stats.add('popped', list.length);
    if (!star && !this.starReady && this.state !== 'won') {   // every match fills the Showtime meter around the launcher
      this.meter = Math.min(1, this.meter + list.length / (this.lvl < 2 ? 18 : 24) * (1 + combo * 0.5));
      if (this.meter >= 1) { this.showtimeReady(); Stats.add('showtimes'); }
    }
    this.words.push({ s: '+' + pts, x: mx, y: my - 4, t: 0, small: true });
    for (const p of fired) this.power(p);
    return [mx, my];
  },
  match(i, combo) {
    const B = this.balls, c = B[i].c; let lo = i, hi = i;
    while (lo > 0 && B[lo - 1].c === c && B[lo].s - B[lo - 1].s < BD * 1.25) lo--;
    while (hi < B.length - 1 && B[hi + 1].c === c && B[hi + 1].s - B[hi].s < BD * 1.25) hi++;
    if (hi - lo + 1 < 3) { for (let j = lo; j <= hi; j++) delete B[j].combo; return false; }
    const gone = B.splice(lo, hi - lo + 1);
    if (lo < B.length) B[lo].combo = combo + 1;
    const [mx, my] = this.remove(gone, combo);
    this.shake = Math.max(this.shake, 0.3 + combo * 0.25 + (gone.length > 3 ? 0.2 : 0));
    this.zoomP = Math.min(1, 0.35 + combo * 0.3); this.flash = Math.min(0.55, 0.12 + combo * 0.14); this.flashCol = JEWELS[c].hi.replace('#', '').match(/../g).map(h => parseInt(h, 16)).join(',');
    if (combo >= 1 || gone.length >= 5) this.hitstop = 0.18 + combo * 0.06;
    this.rings.push({ x: mx, y: my, t: 0, life: 0.5 + combo * 0.1, c: JEWELS[c].hi, big: combo >= 1 || gone.length >= 4 });
    const t = Sfx.now(), base = [523.25, 659.25, 783.99, 1046.5, 1318.5][Math.min(4, combo)];
    [1, 1.26, 1.5].forEach((m, k) => Sfx.musicBox(t + k * 0.06, base * m, k === 0));
    if (!Smp.play(gone.length >= 5 || combo ? 'pop2' : 'pop', { gain: 0.9, rate: 1 + combo * 0.08, pan: SPAN(mx) })) Sfx.nz(t, 0.25, { type: 'highpass', f: 5000, gain: 0.05 });
    this.bestChain = Math.max(this.bestChain || 0, combo);
    if (combo >= 1) Smp.play('sparkle', { gain: 0.45 + combo * 0.1, at: t + 0.05 });
    if (combo >= 1) { this.words.push({ s: combo >= 3 ? 'Spectacular!' : combo === 2 ? 'Wonderful!' : 'Chain!', x: mx, y: my - 34, t: 0 }); Sfx.bell(0, 0.5 + combo * 0.2); }
    else if (gone.length >= 5) this.words.push({ s: 'Splendid!', x: mx, y: my - 34, t: 0 });
    this.fixHand(); Haptic.tap(combo >= 1);
    return true;
  },
  // shots in a row that make a match build a streak (bonus points and a rising chime); a miss just resets it
  onLanded(hit) {
    if (!hit) { this.streak = 0; return; }
    this.streak++;
    if (this.streak >= 3) { const b = this.streak * 15; this.score += b; this.words.push({ s: `${this.streak} in a row!  +${b}`, x: this.center.x, y: this.center.y - 70, t: 0, small: true }); Sfx.musicBox(Sfx.now() + 0.15, 523.25 * Math.pow(1.122, Math.min(10, this.streak)), true); }
  },
  // a won level: the next level opens up (or today's daily puzzle is marked done) and a piece is chosen
  claim() {
    if (this.daily) { if (this.prizes.length) { Daily.mark(); Save.data.choosing = 1; } Stats.add('daily'); Streak.win(); Save.write(); }
    else Collection.win(this.lvl);
    this.floater = null; this.starReady = false; this.undo = null;
  },
  canUndo() { const U = this.undo; return U && this.undos > 0 && this.state === 'play' && !this.shots.length && this.t - U.at < 8 && !this.balls.some(b => b.check !== undefined); },
  doUndo() {
    if (!this.canUndo()) return; const U = this.undo;
    this.balls = U.balls.map(b => Object.assign({ x: 0, y: 0, pop: 1 }, b)); this.score = U.score; this.cur = U.cur; this.next = U.next; this.meter = U.meter;
    this.undo = null; this.undos--; this.streak = 0; this.positions();
    this.words.push({ s: 'Undone!', x: this.center.x, y: this.center.y - 70, t: 0, small: true });
    Sfx.tone(Sfx.now(), 0.3, { f: 700, f2: 350, type: 'triangle', gain: 0.05 }); Haptic.tap();
  },
  skip() {   // stuck after a few tries: skip the level and still choose a piece
    Stats.add('skips'); this.balls = []; this.claim(); Music.stop(0.2); this.beginReveal();
  },
  showtimeReady() {
    this.starReady = true; this.meter = 1;
    this.words.push({ s: 'Showtime ready!', x: this.center.x, y: this.center.y - 72, t: 0, big2: true });
    this.rings.push({ x: this.center.x, y: this.center.y, t: 0, life: 0.6, c: '#fff1a8', big: true });
    const t = Sfx.now(); [0, 4, 7, 11, 14].forEach((k, i) => Sfx.musicBox(t + 0.1 + i * 0.07, 659.25 * Math.pow(2, k / 12), i === 4));
  },
  // the Showtime star lands: everything close by goes, and so does every jewel of that colour a little further out
  starBlast(x, y, c) {
    const hit = this.balls.filter(b => b.s >= 0 && (Math.hypot(b.x - x, b.y - y) < 115 || (b.c === c && Math.hypot(b.x - x, b.y - y) < 240)));
    for (const h of hit) this.bolts.push({ x0: x, y0: y, x1: h.x, y1: h.y, t: 0 });
    this.balls = this.balls.filter(b => !hit.includes(b));
    if (hit.length) this.remove(hit, 1, true);
    this.rings.push({ x, y, t: 0, life: 0.7, c: '#fff1a8', big: true }); this.rings.push({ x, y, t: 0, life: 0.9, c: '#ff9fd0', big: true });
    this.glow.push({ x, y, t: 0, life: 1.2, r: 320 }); this.confetti(x, y + 20, 40, 1.6);
    this.shake = 0.9; this.hitstop = 0.25; this.zoomP = 1; this.flash = 0.5; this.flashCol = '255,236,170';
    this.words.push({ s: 'SHOWTIME!', x: clamp(x, 250, 710), y: clamp(y - 60, 110, 460), t: 0, big: true });
    const t = Sfx.now(); Music.duck(1.4);
    if (Smp.play('boom', { gain: 0.9 })) Smp.play('shimmer', { gain: 0.6, at: t + 0.06 }); else { Sfx.nz(t, 0.7, { type: 'lowpass', f: 1400, f2: 120, gain: 0.3 }); Sfx.tone(t, 0.5, { f: 110, f2: 38, gain: 0.2 }); }
    [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => Sfx.musicBox(t + 0.08 + i * 0.055, 523.25 * Math.pow(2, k / 12), i % 3 === 0));
    this.fixHand();
  },
  // a treasure drifts across the room every so often; hit it with a jewel and time stands still
  updateFloater(dt) {
    if (this.state !== 'play' || this.lvl < 1) return;
    const F = this.floater;
    if (!F) { this.floatT -= dt; if (this.floatT <= 0 && this.freezeT <= 0) { const l = Math.random() < 0.5; this.floater = { x: l ? -40 : VW + 40, y0: 140 + Math.random() * 250, y: 0, vx: (l ? 1 : -1) * (62 + Math.random() * 18), t: 0, got: false }; Sfx.tone(Sfx.now(), 0.5, { f: 1568, f2: 2093, gain: 0.02 }); } return; }
    F.t += dt;
    if (F.got) { if (F.t > 0.5) { this.floater = null; this.floatT = 12 + Math.random() * 6; } return; }
    F.x += F.vx * dt; F.y = F.y0 + Math.sin(F.t * 2.1) * 30;
    if (Math.random() < dt * 14) this.fx.push({ x: F.x + (Math.random() - 0.5) * 16, y: F.y + 8, vx: -F.vx * 0.2, vy: 20, t: 0, life: 0.6, g: 40 });
    if (F.x < -60 || F.x > VW + 60) { this.floater = null; this.floatT = 10 + Math.random() * 6; }
  },
  collectTreasure() {
    Stats.add('treasures'); const F = this.floater; F.got = true; F.t = 0; this.freezeT = 3.2; this.score += 250; this.scorePulse = 1;
    this.words.push({ s: 'Time stops!', x: clamp(F.x, 140, 820), y: clamp(F.y - 40, 100, 470), t: 0, big2: true });
    this.words.push({ s: '+250', x: F.x, y: F.y + 6, t: 0, small: true });
    for (let k = 0; k < 26; k++) { const a = Math.random() * TAU, sp = 90 + Math.random() * 240; this.fx.push({ x: F.x, y: F.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 0.7 + Math.random() * 0.5, shard: k % 2 === 0, col: '#ffd56e', vr: (Math.random() - 0.5) * 18 }); }
    this.rings.push({ x: F.x, y: F.y, t: 0, life: 0.5, c: '#ffe08a', big: true }); this.glow.push({ x: F.x, y: F.y, t: 0, life: 0.8, r: 160, c: '#ffe08a' });
    if (!Save.data.tipTreasure) { Save.data.tipTreasure = 1; Save.write(); }
    const t = Sfx.now(); Music.duck(3); Smp.play('coins', { gain: 0.7 }); Smp.play('clock', { gain: 0.35, at: t + 0.3 }); Sfx.bell(0, 0.9); [2093, 2637, 3136].forEach((f, i) => Sfx.musicBox(t + i * 0.05, f, i === 0)); Sfx.tone(t, 1.2, { f: 880, f2: 220, type: 'triangle', gain: 0.03 });
  },
  fixHand() { const has = c => this.balls.some(b => b.c === c); if (!has(this.cur)) this.cur = this.pickColor(); if (!has(this.next)) this.next = this.pickColor(); },
  power(p) {
    const P = POWERS[p.pw]; this.words.push({ s: P.word, x: clamp(p.x, 120, 840), y: clamp(p.y - 50, 90, 480), t: 0, big2: true });
    const t = Sfx.now();
    if (p.pw === 'slow') { this.slowT = 7; Sfx.tone(t, 0.8, { f: 880, f2: 220, type: 'triangle', gain: 0.06 }); }
    else if (p.pw === 'back') { this.backT = 2.6; Sfx.tone(t, 0.6, { f: 300, f2: 700, type: 'triangle', gain: 0.06 }); }
    else if (p.pw === 'bomb') {
      this.shake = 1; if (!Smp.play('boom', { gain: 0.8, rate: 1.1, pan: SPAN(p.x) })) { Sfx.nz(t, 0.6, { type: 'lowpass', f: 900, f2: 120, gain: 0.35 }); Sfx.tone(t, 0.4, { f: 90, f2: 40, gain: 0.2 }); }
      this.rings.push({ x: p.x, y: p.y, t: 0, life: 0.6, c: '#ffcf8a', big: true });
      const hit = this.balls.filter(b => b.s >= 0 && Math.hypot(b.x - p.x, b.y - p.y) < 90);
      if (hit.length) { this.balls = this.balls.filter(b => !hit.includes(b)); this.remove(hit, 0); }
    } else if (p.pw === 'paint') {   // the jewels either side take on its colour, which usually makes a match
      const near = this.balls.filter(b => b.s >= 0 && b.c !== p.c && Math.hypot(b.x - p.x, b.y - p.y) < 130).slice(0, 8);
      for (const b of near) { b.c = p.c; b.pop = 1; this.bolts.push({ x0: p.x, y0: p.y, x1: b.x, y1: b.y, t: 0 }); }
      near.forEach((b, k) => Sfx.musicBox(t + k * 0.05, 783.99 * Math.pow(1.06, k), false));
      const i = this.balls.findIndex(b => near.includes(b)); if (i >= 0) this.balls[i].check = 0.25;
    } else if (p.pw === 'magnet') {   // the jewels nearest the end are pulled back out of danger
      const B = this.balls, take = B.filter(b => b.s >= 0).slice(-6);
      for (const h of take) this.bolts.push({ x0: this.center.x, y0: this.center.y, x1: h.x, y1: h.y, t: 0 });
      Sfx.tone(t, 0.5, { f: 200, f2: 600, type: 'triangle', gain: 0.06 });
      if (take.length) { this.balls = B.filter(b => !take.includes(b)); this.remove(take, 0); }
    } else if (p.pw === 'sparkle') {   // nearby jewels of the same colour sparkle away
      const hit = this.balls.filter(b => b.s >= 0 && b.c === p.c).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 10);
      for (const h of hit) this.bolts.push({ x0: p.x, y0: p.y, x1: h.x, y1: h.y, t: 0 });
      hit.forEach((h, k) => Sfx.musicBox(t + k * 0.04, 1046.5 * Math.pow(1.122, k), false));
      if (hit.length) { this.balls = this.balls.filter(b => !hit.includes(b)); this.remove(hit, 0); }
    }
    this.fixHand();
  },
  fire() {
    if (this.state !== 'play' && this.state !== 'roll') return;
    if (this.cool > 0 || this.shots.length > 1) return;
    const m = this.muzzle(), sp = 1050; Stats.add('shots'); Haptic.tap();
    if (!this.starReady) this.undo = { at: this.t, balls: this.balls.map(b => ({ s: b.s, c: b.c, pw: b.pw })), score: this.score, cur: this.cur, next: this.next, meter: this.meter };
    else this.undo = null;
    if (this.starReady) {   // the Showtime star: flies straight and blows a hole in the string
      this.shots.push({ x: m.x, y: m.y, vx: Math.cos(m.a) * sp * 0.9, vy: Math.sin(m.a) * sp * 0.9, c: this.cur, trail: [], star: true });
      this.starReady = false; this.meter = 0; this.meterShow = 0; this.cool = 0.3; this.firstShot = false; this.recoil = 1.4; this.muzzleFx = 1.4; this.shake = Math.max(this.shake, 0.3);
      if (!Save.data.tipStar) { Save.data.tipStar = 1; Save.write(); }
      const t = Sfx.now(); Smp.play('whoosh', { gain: 0.8 }) || Sfx.nz(t, 0.35, { type: 'bandpass', f: 600, f2: 3200, q: 1.2, gain: 0.12 }); [0, 4, 7, 12].forEach((k, i) => Sfx.tone(t + i * 0.035, 0.3, { f: 523.25 * Math.pow(2, k / 12), type: 'triangle', gain: 0.04 }));
      return;
    }
    this.shots.push({ x: m.x, y: m.y, vx: Math.cos(m.a) * sp, vy: Math.sin(m.a) * sp, c: this.cur, trail: [] });
    this.cur = this.next; this.next = this.pickColor(); this.cool = 0.15; this.firstShot = false; this.recoil = 1; this.muzzleFx = 1; this.swapAnim = 1;
    const t = Sfx.now(); if (!Smp.play('shoot', { gain: 0.8, rate: 0.92 + Math.random() * 0.16 })) Sfx.nz(t, 0.13, { type: 'bandpass', f: 2600, f2: 500, q: 1.4, gain: 0.1 }); Sfx.tone(t, 0.07, { f: 260, f2: 120, gain: 0.07 }); Sfx.tone(t + 0.005, 0.05, { f: 1900, f2: 1200, gain: 0.015 });
  },
  swap() { if (this.state !== 'play' && this.state !== 'roll') return; [this.cur, this.next] = [this.next, this.cur]; this.swapHint = 1; this.swapped = true; this.swapAnim = 1; Sfx.tone(Sfx.now(), 0.08, { f: 660, f2: 990, type: 'triangle', gain: 0.04 }); },
  // the guide: where a jewel fired now would land
  guide() {
    const m = this.muzzle(), dx = Math.cos(m.a), dy = Math.sin(m.a), pts = []; let x = m.x, y = m.y, hit = null;
    for (let d = 0; d < 1200; d += 6) {
      x += dx * 6; y += dy * 6; if (x < 0 || x > VW || y < 0 || y > VH) break;
      for (const b of this.balls) if (b.s >= 0 && (b.x - x) ** 2 + (b.y - y) ** 2 < (BD * 0.9) ** 2) { hit = b; break; }
      if (hit) break; if (d % 18 === 0) pts.push([x, y]);
    }
    return { pts, hit, x, y };
  },

  // ---------- input ----------
  pointer(type, x, y) {
    if (this.state === 'reveal') { if (type === 'down') this.revealTap(x, y); return; }
    if (this.paused) { if (type === 'down') this.uiHit(x, y); return; }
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
    const t = this.t, B = this.balls, dt = 1 / 60;
    g.save();
    if (this.shake > 0) { const s = this.shake * this.shake * 7; g.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    if (this.zoomP > 0) { const z = 1 + this.zoomP * this.zoomP * 0.03; g.translate(480, 270); g.scale(z, z); g.translate(-480, -270); }
    if (!this.boardPhoto && Assets.img(LEVEL_ART(this.lvl))) this.makeBoard();
    g.drawImage(this.board, -10, -10, VW + 20, VH + 20);
    Theme.motes(g, t, 22);
    if (this.boss && this.state !== 'reveal') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.16 + 0.08 * Math.sin(t * 2); g.strokeStyle = '#ffd56e'; g.lineWidth = 50; g.lineJoin = g.lineCap = 'round'; g.beginPath(); this.path.forEach((p, i) => i % 6 ? 0 : i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.restore(); }
    const e = this.at(this.L);
    if (B.length) {   // the vault glows red as the string gets close
      const k = B[B.length - 1].s / this.L;
      if (k > 0.66) { const a = clamp((k - 0.66) / 0.3, 0, 1) * (0.55 + 0.45 * Math.sin(t * 6)); const gg = g.createRadialGradient(e[0], e[1], 10, e[0], e[1], 80); gg.addColorStop(0, `rgba(255,70,50,${0.55 * a})`); gg.addColorStop(1, 'rgba(255,70,50,0)'); g.fillStyle = gg; g.fillRect(e[0] - 80, e[1] - 80, 160, 160); }
    }
    if (this.bonus) {   // the light ribbon after a win
      const s1 = Math.min(this.bonus.s, this.L);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let s = Math.max(0, s1 - 220); s < s1; s += 6) { const p = this.at(s), a = (s - (s1 - 220)) / 220; g.fillStyle = `rgba(255,236,170,${0.5 * a})`; g.beginPath(); g.arc(p[0], p[1], 6 + 8 * a, 0, TAU); g.fill(); }
      g.restore();
    }
    // aim guide: a fine string of light toward the landing spot
    const showGuide = this.aiming || (this.hover && Input.lastDevice !== 'touch') || this.firstShot;
    if ((this.state === 'play' || this.state === 'roll') && showGuide) {
      const G = this.guide(), col = JEWELS[this.cur].hi;
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = col;
      const m0 = this.muzzle(); g.globalAlpha = 0.26; g.strokeStyle = col; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(m0.x, m0.y); g.lineTo(G.x, G.y); g.stroke();
      G.pts.forEach((p, i) => { g.globalAlpha = Math.max(0.3, 0.95 - i * 0.008); g.beginPath(); g.arc(p[0], p[1], 3.6, 0, TAU); g.fill(); });
      g.restore();
      if (G.hit) { g.strokeStyle = '#fff6dc'; g.lineWidth = 3.5; g.globalAlpha = 0.7 + 0.3 * Math.sin(t * 8); g.beginPath(); g.arc(G.hit.x, G.hit.y, BR + 5 + Math.sin(t * 8) * 1.5, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    }
    // the string of jewels (hidden inside the jewel box until they come out)
    for (const b of B) {
      if (b.s < -2) continue;
      let x = b.x, y = b.y, r = BR;
      if (b.ft > 0) { b.ft -= dt; const k = clamp(1 - b.ft / 0.1, 0, 1); x = lerp(b.fx, b.x, k); y = lerp(b.fy, b.y, k); }
      if (b.pop > 0) { b.pop = Math.max(0, b.pop - dt * 4); r = BR * (1 + Math.sin(b.pop * Math.PI) * 0.18); }
      if (b.s < 24) r *= clamp(0.4 + b.s / 40, 0.4, 1);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + 2, y + 4, r, r * 0.8, 0, 0, TAU); g.fill();
      this.jewel(g, b.c, x, y, r, b.s / BR);
      if (b.pw) this.powerIcon(g, b.pw, x, y, t);
    }
    // a twinkle that travels over the jewels now and then
    if (B.length) { g.save(); g.globalCompositeOperation = 'lighter'; for (let q = 0; q < 3; q++) { const ph = t * 1.3 + q / 3, k = Math.floor(ph), u = ph - k, b = B[Math.floor(rng(k * 31 + q * 7)() * B.length)]; if (b && b.s > 0) glint(g, b.x - BR * 0.35, b.y - BR * 0.4, 3 + 3 * Math.sin(u * Math.PI), Math.sin(u * Math.PI) * 0.9); } g.restore(); }
    // popped jewels swell and fade as they burst
    if (this.ghosts.length) { g.save(); g.globalCompositeOperation = 'lighter'; for (const q of this.ghosts) { const k = q.t / 0.28; g.globalAlpha = (1 - k) * 0.8; this.jewel(g, q.c, q.x, q.y, BR * (1 + Theme.ease.out(k) * 0.75)); } g.restore(); }
    // the jewel box the string rolls out of
    const s0 = this.at(0), t0 = this.tangent(4), a0 = Math.atan2(t0[1], t0[0]);
    g.save(); g.translate(s0[0], s0[1]); g.rotate(a0);
    g.fillStyle = 'rgba(0,0,0,.5)'; roundRect(g, -43, -27, 52, 62, 9); g.fill();
    { const vb = g.createLinearGradient(-46, 0, 6, 0); vb.addColorStop(0, '#3a0d16'); vb.addColorStop(0.6, '#5a1422'); vb.addColorStop(1, '#2a0810'); g.fillStyle = vb; roundRect(g, -46, -31, 52, 62, 9); g.fill(); }
    g.strokeStyle = goldFill(g, -31, 31); g.lineWidth = 3.5; roundRect(g, -46, -31, 52, 62, 9); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.moveTo(-30, -31); g.lineTo(-30, 31); g.stroke();
    g.fillStyle = goldFill(g, -8, 8); g.beginPath(); g.arc(-38, 0, 5.5, 0, TAU); g.fill(); g.fillStyle = '#e0304a'; g.beginPath(); g.arc(-38, 0, 3, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(-39, -1, 1, 0, TAU); g.fill();
    for (const yy of [-24, 24]) { g.fillStyle = goldFill(g, yy - 3, yy + 3); g.beginPath(); g.arc(-38, yy, 2.4, 0, TAU); g.fill(); g.beginPath(); g.arc(-2, yy, 2.4, 0, TAU); g.fill(); }
    g.save(); g.globalCompositeOperation = 'lighter'; const mo = g.createRadialGradient(2, 0, 0, 2, 0, 26); mo.addColorStop(0, 'rgba(255,214,130,.35)'); mo.addColorStop(1, 'rgba(255,214,130,0)'); g.fillStyle = mo; g.fillRect(-24, -26, 52, 52); g.restore();
    g.restore();
    // shots, with a sparkling trail
    for (const s of this.shots) {
      if (s.star) {
        g.save(); g.globalCompositeOperation = 'lighter'; s.trail.forEach((p, i) => { g.globalAlpha = 0.5 * (1 - i / 12); g.fillStyle = `hsl(${(t * 400 + i * 30) % 360},95%,65%)`; g.beginPath(); g.arc(p[0], p[1], BR * 1.2 * (1 - i / 14), 0, TAU); g.fill(); }); g.restore();
        this.starGem(g, s.x, s.y, BR * 1.2, t); continue;
      }
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = JEWELS[s.c].hi; s.trail.forEach((p, i) => { g.globalAlpha = 0.35 * (1 - i / 7); g.beginPath(); g.arc(p[0], p[1], BR * (1 - i / 9), 0, TAU); g.fill(); }); g.restore();
      this.jewel(g, s.c, s.x, s.y, BR, t * 12);
    }
    if (this.floater) this.drawFloater(g, this.floater, t);
    // launcher: a brass jeweller's turret
    const c = this.center, m = this.muzzle();
    g.save(); g.translate(c.x, c.y); g.rotate(m.a); g.translate(-this.recoil * 6, 0);
    g.fillStyle = 'rgba(0,0,0,.4)'; roundRect(g, -4, -14, 54, 34, 11); g.fill();
    g.fillStyle = goldFill(g, -17, 17); roundRect(g, -8, -17, 56, 34, 11); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; roundRect(g, -2, -14, 46, 8, 4); g.fill();
    g.strokeStyle = 'rgba(70,40,10,.6)'; g.lineWidth = 1.5; roundRect(g, -8, -17, 56, 34, 11); g.stroke();
    g.fillStyle = '#0b0806'; g.beginPath(); g.arc(44, 0, 12, 0, TAU); g.fill();
    g.restore();
    if (this.muzzleFx > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const mf = g.createRadialGradient(m.x, m.y, 2, m.x, m.y, 40); mf.addColorStop(0, `rgba(255,240,200,${0.8 * this.muzzleFx})`); mf.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = mf; g.fillRect(m.x - 40, m.y - 40, 80, 80); g.restore(); }
    g.fillStyle = goldFill(g, c.y - 30, c.y + 30); g.beginPath(); g.arc(c.x, c.y, 30, 0, TAU); g.fill();
    g.fillStyle = '#0b0806'; g.beginPath(); g.arc(c.x, c.y, 22, 0, TAU); g.fill();
    if (this.state === 'play' || this.state === 'roll') {   // the Showtime meter: a gold ring that fills as you match
      g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 6; g.beginPath(); g.arc(c.x, c.y, 36, 0, TAU); g.stroke();
      if (this.starReady) { g.save(); g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 12; k++) { g.strokeStyle = `hsl(${(t * 220 + k * 30) % 360},95%,62%)`; g.lineWidth = 5; g.beginPath(); g.arc(c.x, c.y, 36, k / 12 * TAU, (k + 1) / 12 * TAU + 0.02); g.stroke(); } g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 6); const sg = g.createRadialGradient(c.x, c.y, 20, c.x, c.y, 70); sg.addColorStop(0, 'rgba(255,240,180,.7)'); sg.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = sg; g.fillRect(c.x - 70, c.y - 70, 140, 140); g.restore(); }
      else if (this.meterShow > 0.01) { g.save(); g.shadowColor = 'rgba(255,190,80,.9)'; g.shadowBlur = 10; g.strokeStyle = '#ffe39a'; g.lineWidth = 5; g.beginPath(); g.arc(c.x, c.y, 36, -Math.PI / 2, -Math.PI / 2 + TAU * this.meterShow); g.stroke(); g.restore(); const ea = -Math.PI / 2 + TAU * this.meterShow; g.save(); g.globalCompositeOperation = 'lighter'; glint(g, c.x + Math.cos(ea) * 36, c.y + Math.sin(ea) * 36, 5 + Math.sin(t * 8), 0.9); g.restore(); }
      this.jewel(g, this.next, c.x, c.y, 11);
      const sk = Theme.ease.out(1 - this.swapAnim), cx2 = lerp(c.x, m.x, sk), cy2 = lerp(c.y, m.y, sk);
      if (this.starReady) this.starGem(g, m.x, m.y + Math.sin(t * 5) * 0.8, BR * 1.15, t);
      else this.jewel(g, this.cur, cx2, cy2 + Math.sin(t * 5) * 0.8, BR * lerp(0.7, 1, sk));
      if (this.lvl < 3 || this.swapHint > 0) {   // swap hint arrows for the first few levels
        this.swapHint = Math.max(0, this.swapHint - dt);
        g.strokeStyle = `rgba(255,236,190,${0.35 + 0.2 * Math.sin(t * 3)})`; g.lineWidth = 2; g.lineCap = 'round';
        for (const s of [0, Math.PI]) { g.beginPath(); g.arc(c.x, c.y, 40, s + 0.5, s + 1.4); g.stroke(); const a = s + 1.4; g.beginPath(); g.moveTo(c.x + Math.cos(a) * 40, c.y + Math.sin(a) * 40); g.lineTo(c.x + Math.cos(a - 0.2) * 45, c.y + Math.sin(a - 0.2) * 45); g.moveTo(c.x + Math.cos(a) * 40, c.y + Math.sin(a) * 40); g.lineTo(c.x + Math.cos(a - 0.22) * 35, c.y + Math.sin(a - 0.22) * 35); g.stroke(); }
      }
    }
    if (this.state === 'won') this.starGem(g, m.x, m.y, BR * 0.9, t);
    // effects
    for (const b of this.bolts) {
      const a = 1 - b.t / 0.35; g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,245,200,${a})`; g.lineWidth = 2.5; g.beginPath(); g.moveTo(b.x0, b.y0);
      for (let k = 1; k < 6; k++) { const u = k / 6; g.lineTo(lerp(b.x0, b.x1, u) + (Math.random() - 0.5) * 14, lerp(b.y0, b.y1, u) + (Math.random() - 0.5) * 14); } g.lineTo(b.x1, b.y1); g.stroke(); g.restore();
    }
    for (const r of this.rings) { const k = r.t / r.life, rad = (r.big ? 95 : 30) * (0.3 + k); g.strokeStyle = r.c; g.globalAlpha = 1 - k; g.lineWidth = (r.big ? 8 : 3) * (1 - k) + 1; g.beginPath(); g.arc(r.x, r.y, rad, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    for (const q of this.glow) { const k = q.t / q.life, a = Math.sin(Math.PI * Math.min(1, k * 2.5)) * (1 - k); g.save(); g.globalCompositeOperation = 'lighter';
      const gg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r * (0.6 + k * 0.6)); gg.addColorStop(0, q.c ? q.c + '66' : 'rgba(255,214,140,.5)'); gg.addColorStop(1, 'rgba(255,214,140,0)');
      g.globalAlpha = clamp(a, 0, 1); g.fillStyle = gg; g.fillRect(q.x - q.r * 1.3, q.y - q.r * 1.3, q.r * 2.6, q.r * 2.6);
      if (!q.c) { g.translate(q.x, q.y); g.rotate(this.t * 0.4); g.fillStyle = 'rgba(255,220,150,.08)'; for (let i = 0; i < 16; i++) { g.rotate(TAU / 16); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, q.r * 1.4, -0.06, 0.06); g.fill(); } }
      g.restore(); }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const f of this.fx) {
      const a = 1 - f.t / f.life;
      if (f.shard) { g.save(); g.translate(f.x, f.y); g.rotate(f.rot); g.globalAlpha = a; g.fillStyle = f.col; g.beginPath(); g.moveTo(0, -5); g.lineTo(3, 0); g.lineTo(0, 5); g.lineTo(-3, 0); g.closePath(); g.fill(); g.restore(); }
      else glint(g, f.x, f.y, 2 + a * 3, a);
    }
    g.restore();
    for (const w of this.words) {
      const a = w.t < 0.15 ? w.t / 0.15 : clamp((1.5 - w.t) / 0.5, 0, 1), sz = w.big ? 60 : w.big2 ? 34 : w.small ? 18 : 28;
      const pop = w.t < 0.15 ? 0.6 + 0.4 * (w.t / 0.15) + Math.sin(w.t / 0.15 * Math.PI) * 0.15 : 1;
      g.save(); g.globalAlpha = a; g.translate(w.x, w.y - w.t * (w.small ? 40 : 26)); g.scale(pop, pop);
      g.font = `${w.small ? 700 : 800} ${sz}px ${w.small ? FONT.ui : FONT.display}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.shadowColor = w.small ? 'rgba(0,0,0,.7)' : 'rgba(255,170,60,.7)'; g.shadowBlur = w.small ? 6 : 18;
      g.lineWidth = w.big ? 8 : w.small ? 4 : 6; g.strokeStyle = 'rgba(30,14,3,.92)'; g.strokeText(w.s, 0, 0); g.shadowBlur = 0;
      g.fillStyle = w.small ? '#fff7dc' : goldFill(g, -sz / 2, sz / 2); g.fillText(w.s, 0, 0); g.restore();
    }
    g.restore();
    this.drawConfetti(g);
    if (this.state === 'won' && this.stateT > 0.7) {   // one line about how it went
      const th = setOf(this.lvl), left = EXHIBITS.filter(e => e.b.th === th && !Collection.has(e)).length, st = Streak.now();
      const bits = [this.bestChain >= 1 ? `Biggest chain: ×${this.bestChain + 1}` : null, this.daily && st >= 2 ? `${st} days in a row!` : null,
        !this.daily && left ? `${left} ${THEMES[th]} piece${left === 1 ? '' : 's'} still to find` : null].filter(Boolean);
      if (bits.length) { const s = bits.join('   ·   '), a = clamp((this.stateT - 0.7) / 0.4, 0, 1); g.save(); g.globalAlpha = a; g.font = `700 17px ${FONT.ui}`; const w = g.measureText(s).width + 44;
        g.fillStyle = 'rgba(18,14,11,.88)'; Theme.rr(g, 480 - w / 2, 80, w, 40, 20); g.fill(); g.strokeStyle = UI.lineHi; g.lineWidth = 1; g.stroke(); text(g, s, 480, 100.5, 17, UI.goldHi, 'center', 700); g.restore(); }
    }
    if (this.state === 'won') {   // Michael cheers you on
      const ma = clamp(this.stateT / 0.4, 0, 1), right = this.at(this.L)[0] < 480, msg = MICHAEL_CHEERS[this.lvl % MICHAEL_CHEERS.length]; g.save(); g.globalAlpha = ma; g.translate((1 - ma) * (right ? 60 : -60), 0);
      if (right) { Michael.bust(g, VW - 62, 474, 40, 48); Michael.bubble(g, VW - 368, 452, 250, msg, VW - 104, 474, 19, false); }
      else { Michael.bust(g, 62, 474, 40, 48); Michael.bubble(g, 118, 452, 250, msg, 104, 474, 19, false); }
      g.restore();
    }
    if (this.flash > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${this.flashCol},${this.flash * 0.3})`; g.fillRect(0, 0, VW, VH); g.restore(); }
    this.drawHeader(g);
    if (this.intro > 0 && this.state !== 'lost') {   // the room this level is played in
      // a compact card just above the launcher, so the launcher and track stay in view
      const a = Math.min(1, this.intro / 0.4, (2.6 - this.intro) / 0.3), y = Math.max(150, this.center.y - 128) - (1 - a) * 16;
      g.save(); g.globalAlpha = a; const sw = 260 + 110 * Theme.ease.expo(1 - (this.intro - 1.8) / 0.8);
      Theme.panel(g, 480 - sw / 2, y - 46, sw, 92, { r: 18 });
      text(g, this.daily ? 'Today’s puzzle' : this.boss ? 'Grand prize level!' : 'Now playing', 480, y - 27, 15, UI.goldHi, 'center', 700);
      Theme.foil(g, this.daily ? Daily.label() : `Level ${this.lvl + 1}`, 480, y + 0, 34, FONT.display, 700);
      text(g, this.boss ? 'Win it and choose TWO pieces' : this.daily && !this.prizes.length ? 'Already won today. Just for fun!' : THEMES[setOf(this.lvl)] + ' set', 480, y + 28, 16, UI.text, 'center', 600); g.restore();
    }
    if (this.freezeT > 0) {   // time stopped: a warm hush over the room
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,214,140,${0.05 + 0.03 * Math.sin(t * 4)})`; g.fillRect(0, 0, VW, VH); g.restore();
    }
    if (this.slowT > 0 || this.backT > 0 || this.freezeT > 0) {
      const fr = this.freezeT > 0, lbl = fr ? 'Time stopped' : this.backT > 0 ? 'Reversing' : 'Slowed down', frac = fr ? this.freezeT / 3.2 : this.backT > 0 ? this.backT / 2.6 : this.slowT / 7;
      g.fillStyle = 'rgba(18,14,11,.86)'; Theme.rr(g, 400, 76, 160, 26, 13); g.fill(); g.strokeStyle = UI.line; g.lineWidth = 1; g.stroke(); g.fillStyle = fr ? '#ffd56e' : POWERS[this.backT > 0 ? 'back' : 'slow'].col; roundRect(g, 412, 96, 136 * frac, 2.5, 1.25); g.fill();
      text(g, lbl, 480, 87, 12.5, UI.text, 'center', 600);
    }
    if (this.state === 'play' && this.undos > 0 && this.undo && this.canUndo()) {   // undo sits right beside the launcher, away from the track
      const ux = this.center.x + 84, uy = this.center.y + 34; Theme.roundButton(this.ui, g, ux, uy, 22, 'restart', () => this.doUndo());
      g.fillStyle = UI.gold; g.beginPath(); g.arc(ux + 16, uy - 16, 9, 0, TAU); g.fill(); text(g, String(this.undos), ux + 16, uy - 15.5, 12.5, '#241505', 'center', 800);
      text(g, 'Undo', ux, uy + 34, 13.5, '#ffffff', 'center', 700);
    }
    if (this.state === 'play' && !this.pwTip) { Save.data.seenPw = Save.data.seenPw || {}; const nb = this.balls.find(b => b.pw && b.s > 40 && !Save.data.seenPw[b.pw]); if (nb) { this.pwTip = { pw: nb.pw, t: 0, b: nb }; Save.data.seenPw[nb.pw] = 1; Save.write(); } }
    if (this.pwTip && !this.firstShot) { this.pwTip.t += 1 / 60; if (this.pwTip.t > 5 || this.state !== 'play') this.pwTip = null; }
    if (this.pwTip && !this.firstShot) { const P = this.pwTip, B = P.b; if (this.balls.includes(B)) { g.save(); g.strokeStyle = '#fff1c0'; g.lineWidth = 3; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 7); g.beginPath(); g.arc(B.x, B.y, BR + 9, 0, TAU); g.stroke(); g.restore(); } this.banner(g, PW_TIPS[P.pw], 600); }
    if (this.firstShot && this.lvl === 0 && this.state === 'play' && this.intro <= 0) this.drawFinger(g, t);
    if (this.pwTip && !this.firstShot) {} else if (this.firstShot && this.lvl === 0 && this.state !== 'lost') this.banner(g, IS_TOUCH || Input.lastDevice === 'touch' ? 'Tap where you want the jewel to go.  Match 3 of a kind!' : 'Click where you want the jewel to go.  Match 3 of a kind!', 500);
    else if (this.starReady && !Save.data.tipStar && this.state === 'play') this.banner(g, 'Showtime! Your next shot is a magic star. Fire it into the jewels!', 580)
    else if (this.floater && !this.floater.got && !Save.data.tipTreasure && this.state === 'play') this.banner(g, 'Hit the floating treasure with a jewel to stop time!', 480)
    else if (this.stateT < 3 && this.state === 'play' && this.tries > 0) this.banner(g, 'A little slower this time. You’ve got this!', 360);
    else if (this.lvl === 1 && this.stateT < 5 && this.state === 'play' && !this.swapped) this.banner(g, 'Tip: tap the middle to swap jewels. Gold-ringed jewels are magic!', 560);
    if (this.state === 'lost' && !this.balls.length) { this.state = 'retry'; this.stateT = 0; }
    if (this.state === 'retry') this.drawRetry(g);
    if (this.paused) this.drawPause(g);
  },
  starGem(g, x, y, r, t) {   // a rainbow jewel with a white star in it
    g.save(); g.globalCompositeOperation = 'lighter'; const hg = g.createRadialGradient(x, y, r * 0.4, x, y, r * 2.4); hg.addColorStop(0, 'rgba(255,240,200,.55)'); hg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = hg; g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8); g.restore();
    const gr = g.createLinearGradient(x - r, y - r, x + r, y + r), h = (t * 160) % 360;
    for (let k = 0; k <= 4; k++) gr.addColorStop(k / 4, `hsl(${(h + k * 72) % 360},90%,60%)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; g.stroke();
    g.save(); g.translate(x, y); g.rotate(t * 2); g.fillStyle = '#fff'; g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 8; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.28 : r * 0.68; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore();
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.45, r * 0.4, r * 0.2, -0.5, 0, TAU); g.fill();
  },
  drawFloater(g, F, t) {   // a cut gold diamond drifting on its own little glow
    const a = F.got ? 1 - F.t / 0.5 : Math.min(1, F.t / 0.4), sc = F.got ? 1 + F.t * 2.5 : 1 + 0.06 * Math.sin(t * 5);
    g.save(); g.globalAlpha = clamp(a, 0, 1); g.translate(F.x, F.y); g.scale(sc, sc);
    g.save(); g.globalCompositeOperation = 'lighter'; const hg = g.createRadialGradient(0, 0, 4, 0, 0, 48); hg.addColorStop(0, 'rgba(255,220,130,.6)'); hg.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = hg; g.fillRect(-48, -48, 96, 96);
    g.rotate(t * 0.8); g.fillStyle = 'rgba(255,230,160,.18)'; for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 44, -0.08, 0.08); g.fill(); } g.restore();
    const w = 20, top = -16, mid = -6, bot = 20;
    g.fillStyle = goldFill(g, top, bot); g.beginPath(); g.moveTo(-w, mid); g.lineTo(-w * 0.5, top); g.lineTo(w * 0.5, top); g.lineTo(w, mid); g.lineTo(0, bot); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90,50,8,.7)'; g.lineWidth = 1.2; g.stroke();
    g.beginPath(); g.moveTo(-w, mid); g.lineTo(w, mid); g.moveTo(-w * 0.5, top); g.lineTo(-w * 0.2, mid); g.lineTo(0, bot); g.lineTo(w * 0.2, mid); g.lineTo(w * 0.5, top); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(-w * 0.45, top + 1.5); g.lineTo(-w * 0.15, top + 1.5); g.lineTo(-w * 0.32, mid - 1); g.closePath(); g.fill();
    g.globalCompositeOperation = 'lighter'; glint(g, w * 0.35, top + 2, 4 + 3 * Math.sin(t * 6), 0.9);
    g.restore();
  },
  banner(g, msg, w) { g.font = `600 14.5px ${FONT.ui}`; w = Math.min(w, g.measureText(msg).width + 44); const y = this.shape === 'zigzag' || this.shape === 'wave' ? 219 : this.shape === 'arch' ? 524 : this.center.y > 400 ? 106 : 514; g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 16; g.shadowOffsetY = 4; g.fillStyle = 'rgba(18,14,11,.9)'; Theme.rr(g, 480 - w / 2, y - 18, w, 36, 18); g.fill(); g.restore(); g.strokeStyle = 'rgba(242,196,90,.45)'; g.lineWidth = 1; Theme.rr(g, 480 - w / 2 + 0.5, y - 17.5, w - 1, 35, 17.5); g.stroke(); text(g, msg, 480, y + 0.5, 14.5, UI.text, 'center', 600); },
  drawHeader(g) {
    // a frosted-glass bar at the top centre: level, score, and the four pieces this level can win
    const n = this.prizes.length, w = 324 + n * 46, x0 = 480 - w / 2, y0 = 12, h = 52;
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18; g.shadowOffsetY = 5; g.fillStyle = 'rgba(18,14,11,.84)'; Theme.rr(g, x0, y0, w, h, 16); g.fill(); g.restore();
    g.strokeStyle = UI.lineHi; g.lineWidth = 1; Theme.rr(g, x0 + 0.5, y0 + 0.5, w - 1, h - 1, 16); g.stroke();
    Theme.kicker(g, this.daily ? 'DAILY' : this.boss ? 'GRAND' : 'LEVEL', x0 + 44, y0 + 16, 9, UI.gold, 'center', 2.4);
    if (this.daily || this.boss) { g.fillStyle = UI.goldHi; star(g, x0 + 44, y0 + 35, 10); } else text(g, String(this.lvl + 1), x0 + 44, y0 + 35, 21, UI.text, 'center', 700, 'display');
    g.fillStyle = UI.line; g.fillRect(x0 + 84, y0 + 11, 1, h - 22);
    Theme.kicker(g, 'SCORE', x0 + 136, y0 + 16, 9, UI.gold, 'center', 2.4);
    text(g, Math.round(this.shownScore).toLocaleString(), x0 + 136, y0 + 35, 18 * (1 + 0.28 * Theme.ease.out(this.scorePulse)), this.scorePulse > 0.3 ? UI.goldHi : UI.text, 'center', 700, 'display');
    g.fillStyle = UI.line; g.fillRect(x0 + 188, y0 + 11, 1, h - 22);
    Theme.kicker(g, 'TOTAL', x0 + 243, y0 + 16, 9, UI.gold, 'center', 2.4);   // the all-time score, every level added up
    text(g, Math.round((Stats.d().points || 0) - Math.max(0, this.score - this.shownScore)).toLocaleString(), x0 + 243, y0 + 35, 18, UI.goldHi, 'center', 700, 'display');
    g.fillStyle = UI.line; if (n) g.fillRect(x0 + 298, y0 + 11, 1, h - 22);
    this.prizes.forEach((e, k) => {
      const cx = x0 + 332 + k * 46;
      { const tg = g.createRadialGradient(cx, y0 + 24, 2, cx, y0 + 26, 26); tg.addColorStop(0, 'rgba(255,214,150,.75)'); tg.addColorStop(1, 'rgba(150,100,45,.35)'); g.fillStyle = tg; Theme.rr(g, cx - 20, y0 + 8, 40, h - 16, 8); g.fill(); }
      g.strokeStyle = 'rgba(255,214,130,.7)'; g.lineWidth = 1; Theme.rr(g, cx - 19.5, y0 + 8.5, 39, h - 17, 8); g.stroke();
      drawPiece(g, e, cx, y0 + h - 11, 32, 30, true);
    });
  },
  drawRetry(g) {
    const a = Theme.ease.out(this.stateT / 0.35); g.fillStyle = `rgba(4,6,12,${0.62 * a})`; g.fillRect(0, 0, VW, VH);
    g.save(); g.globalAlpha = a; g.translate(480, 268); const z = 0.94 + 0.06 * Theme.ease.back(this.stateT / 0.4); g.scale(z, z); g.translate(-480, -268);
    const stuck = (Save.data.tries[this.tkey()] || 0) >= 2, ph = stuck ? 280 : 216;
    Theme.panel(g, 280, 160, 400, ph, { r: 22 });
    text(g, this.daily ? 'Daily puzzle' : 'Level ' + (this.lvl + 1), 480, 192, 16, UI.goldHi, 'center', 700);
    Theme.foil(g, 'So close!', 480, 228, 38, FONT.display, 700);
    text(g, 'Let’s try again. It’ll go a little slower.', 480, 268, 16, UI.text, 'center', 500);
    Theme.button(this.ui, g, 480, 324, 280, 58, 'Try again', () => { Sfx.select(); this.start(this.lvl, this.daily); }, { main: true, t: this.t, icon: 'restart', size: 20 });
    if (stuck) Theme.button(this.ui, g, 480, 392, 280, 54, 'Skip this level', () => { Sfx.select(); this.skip(); }, { icon: 'right', iconAfter: true, size: 19 });
    g.restore();
  },

  // ---------- the choice: four silhouettes on plinths; Michael picks the one he wants ----------
  beginReveal() {
    this.state = 'reveal'; this.stateT = 0; this.bonus = null;
    this.reveal = { t: 0, chosen: null, ct: 0, hi: -1 };
    for (const e of this.prizes) Assets.img(e.mus ? 'assets/wingx/' + e.b.id + '.webp' : 'assets/b/' + e.b.id + '.webp');
  },
  choose(ex) {
    const R = this.reveal; if (R.chosen) return;
    R.chosen = ex; R.ct = 0; Collection.pick(ex); Haptic.tap(true); this.celebrate(ex); this.confetti(480, 300, 120, 1.4); this.glow.push({ x: 480, y: 240, t: 0, life: 2.4, r: 460 });
    const t = Sfx.now(); [1, 1.25, 1.5, 2, 2.5].forEach((m, k) => Sfx.musicBox(t + k * 0.09, 523.25 * m, k === 0)); Sfx.lightSwitch(); Sfx.success();
    Smp.play('popper', { gain: 0.7 }); Smp.play('register', { gain: 0.6, at: t + 0.25 }); Smp.play('reveal', { gain: 0.5, at: t + 0.1 });
  },
  // a finished set, or a round number of pieces, gets its own fanfare
  celebrate(ex) {
    const th = ex.b.th, n = Collection.count(), R = this.reveal; Save.data.sets = Save.data.sets || {};
    if (ex.mus) { const w = Collection.wingCount(); if (w === 1) R.msg = 'The Museum Wing is open!'; else if (w === WING.length) R.msg = 'Every piece in the Museum Wing!'; else if ([10, 25, 50, 75, 100, 150, 200, 250, 300, 350, 400].includes(w)) R.msg = `That’s ${w} pieces in the Museum Wing!`; }
    else if (!Save.data.sets[th] && EXHIBITS.filter(e => e.b.th === th).every(e => Collection.has(e))) { Save.data.sets[th] = 1; Save.write(); R.msg = `You finished the whole ${THEMES[th]} set!`; }
    else if ([10, 25, 50, 75, 100, 125, 147].includes(n)) R.msg = `That’s ${n} pieces in your collection!`;
    if (R.msg) { setTimeout(() => { if (this.reveal === R) { this.confetti(200, VH + 10, 80, 0.8); this.confetti(760, VH + 10, 80, 0.8); Smp.play('fireworks', { gain: 0.6 }); Smp.play('ovation', { gain: 0.45 }); const t = Sfx.now(); [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => Sfx.musicBox(t + i * 0.08, 392 * Math.pow(2, k / 12), i % 3 === 0)); } }, 900); }
  },
  updateReveal(dt) {
    const R = this.reveal; R.t += dt; if (R.chosen) R.ct += dt;
    if (this.champGo && (R.chosen ? R.ct > 3.4 : !this.prizes.length && R.t > 2.2) && !Game.fadeTo && !(Collection.allDone() && !Save.data.finaleSeen)) { this.champGo = false; Game.go('finale', () => Finale.enter('champ')); return; }
    if (R.chosen && R.ct > 3.4 && Collection.allDone() && !Save.data.finaleSeen && !Game.fadeTo) { Game.go('finale', () => Finale.enter()); return; }   // the 147th piece: the grand finale
    if (this.boss && !R.second && R.chosen && R.ct > 2.6 && Collection.moreToWin()) {   // grand prize: a second choice
      this.prizes = Collection.offer(setOf(this.lvl)); Save.data.choosing = 1; Save.write();
      this.reveal = { t: 0, chosen: null, ct: 0, hi: -1, second: true }; for (const e of this.prizes) Assets.img(e.mus ? 'assets/wingx/' + e.b.id + '.webp' : 'assets/b/' + e.b.id + '.webp'); Sfx.bell(0, 0.8); Smp.play('shopbell', { gain: 0.6 }); return;
    }
    const n = this.prizes.length;
    if (!R.chosen && n) {
      if (Input.hit('left')) R.hi = (R.hi + n - 1) % n;
      if (Input.hit('right')) R.hi = (R.hi + 1) % n;
      if (Input.hit('a') && R.hi >= 0) this.choose(this.prizes[R.hi]);
    } else if (Input.hit('a')) Game.playNext();
    if (Input.hit('b') && (R.chosen || !n)) Game.seeCollection(R.chosen || undefined);
  },
  revealLayout() {
    const R = this.reveal, n = this.prizes.length, w = Math.min(220, 840 / Math.max(1, n)), x0 = 480 - (n * w) / 2;   // cards keep a margin round every silhouette
    const k = R.chosen ? clamp(R.ct / 0.8, 0, 1) : 0, e = k * k * (3 - 2 * k);
    return this.prizes.map((ex, i) => {
      const me = ex === R.chosen, cx0 = x0 + w * (i + 0.5);
      return { e: ex, cx: me ? lerp(cx0, 480, e) : cx0, base: me ? lerp(320, 345, e) : 320, mw: (w - 56) * (me ? 1 + e * 0.9 : 1), mh: 150 * (me ? 1 + e * 0.35 : 1), alpha: me || !R.chosen ? 1 : 1 - e, me };
    });
  },
  revealTap(x, y) {
    if (this.uiHit(x, y)) return;
    const R = this.reveal;
    for (const p of this.revealLayout()) if (p.alpha > 0.5 && Math.abs(x - p.cx) < p.mw / 2 + 10 && y > p.base - p.mh && y < p.base + 120) {
      if (!R.chosen) this.choose(p.e); else if (p.me && R.ct > 0.8) { if (p.e.mus) Game.goWing(p.e, 'reveal'); else Game.openShow(p.e, 'reveal'); }
      return;
    }
  },
  drawReveal(g) {
    const R = this.reveal, t = this.t, done = !!R.chosen && R.ct > 0.9 && !(this.boss && !R.second && Collection.moreToWin()), none = !this.prizes.length;
    g.drawImage(Photo.backdrop(2, 0.6), 0, 0, VW, VH);
    { const ta = Theme.ease.out(R.t / 0.5); g.save(); g.globalAlpha = ta; g.translate(0, (1 - ta) * -10);
      Theme.pill(g, 480, 36, none ? 'COMPLETE' : R.chosen ? 'UNLOCKED' : this.daily ? 'DAILY PUZZLE COMPLETE' : 'LEVEL ' + (this.lvl + 1) + ' COMPLETE', { size: 12, track: 1.6 });
      const dn = this.daily && Collection.moreToWin(), wingNew = !R.chosen && this.prizes.length && this.prizes[0].mus && Collection.wingCount() === 0;
      Theme.foil(g, none ? (dn ? 'Well played! New piece tomorrow.' : 'Every piece is in your collection!') : R.chosen ? (R.msg || 'New in your collection!') : R.second ? 'Grand prize: choose one more!' : wingNew ? 'Now pick from the whole museum!' : 'Choose one for your collection', 480, 74, none || (R.chosen && R.msg) ? 30 : 36, FONT.display, 700);
      if (!R.chosen && !none) text(g, 'Tap the one you want', 480, 108, 17, UI.text, 'center', 600);
      g.restore(); }
    const L = this.revealLayout(), f = R.chosen ? Math.max(0, 1 - R.ct / 1.2) : 0;
    if (!R.chosen) L.forEach((p, i) => { if (p.alpha <= 0.02) return; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = p.alpha * (i === R.hi ? 0.9 : 0.45); g.translate(p.cx, p.base - p.mh * 0.5); g.rotate(t * 0.25 + i); g.fillStyle = 'rgba(255,214,140,.07)'; for (let k = 0; k < 12; k++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, p.mw * 0.9, -0.09, 0.09); g.fill(); } g.restore(); });
    L.forEach((p, i) => { if (p.alpha > 0.02) Decor.spot(g, p.cx, p.base, p.mw + 30, (R.chosen ? (p.me ? 0.9 + f : 0.5) : 0.45 + (i === R.hi ? 0.4 : 0.15 * Math.sin(t * 2 + i))) * p.alpha); });
    L.forEach((p, i) => {
      if (p.alpha <= 0.02) return;
      g.save(); g.globalAlpha = p.alpha;
      { const cw = p.mw + 24, ch = p.mh + 70, cx0 = p.cx - cw / 2, cy0 = p.base - p.mh - 22;
        Theme.panel(g, cx0, cy0, cw, ch, { r: 18, accent: !R.chosen || p.me });
        const fl = g.createRadialGradient(p.cx, p.base, 2, p.cx, p.base, p.mw * 0.5); fl.addColorStop(0, 'rgba(0,0,0,.5)'); fl.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(p.cx, p.base); g.scale(1, 0.15); g.fillStyle = fl; g.fillRect(-p.mw, -p.mw, p.mw * 2, p.mw * 2); g.restore(); }
      const bob = R.chosen ? 0 : Math.sin(t * 2 + i * 1.3) * 2, lit = p.me;
      const r = drawPiece(g, p.e, p.cx, p.base + 2 + bob, p.mw, p.mh, !lit, p.alpha); g.globalAlpha = p.alpha;
      if (!lit) goldText(g, '?', p.cx, p.base - p.mh * 0.4 + bob, 54);
      if (!R.chosen && i === R.hi) { g.save(); g.shadowColor = 'rgba(242,196,90,.8)'; g.shadowBlur = 14; g.strokeStyle = 'rgba(255,224,150,.9)'; g.lineWidth = 2; Theme.rr(g, r.x - 10, r.y - 10, r.w + 20, r.h + 20, 14); g.stroke(); g.restore(); }
      if (lit && f > 0) { g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 10; s++) { const a = s * TAU / 10 + t * 1.5; glint(g, p.cx + Math.cos(a) * p.mw * 0.45 * (1.3 - f), p.base - p.mh * 0.5 + Math.sin(a) * p.mh * 0.45 * (1.3 - f), 4 + f * 8, f); } g.restore(); }
      if (lit && done) Decor.plaque(g, p.cx, p.base + 60, 360, 58, p.e.b.t, p.e.mus ? wingLine(p.e.b) : `${p.e.b.m}  ·  ${p.e.b.y}  ·  Baranger Studios`, 1.15);
      g.restore();
    });
    for (const q of this.glow) if (!q.c) { const kk = q.t / q.life, a = Math.sin(Math.PI * Math.min(1, kk * 2.5)) * (1 - kk); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a, 0, 1) * 0.8; g.translate(q.x, q.y); g.rotate(t * 0.4); g.fillStyle = 'rgba(255,220,150,.1)'; for (let i = 0; i < 16; i++) { g.rotate(TAU / 16); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, q.r * 1.4, -0.06, 0.06); g.fill(); } g.restore(); }
    this.drawConfetti(g);
    if (done || none) {
      const k = 0.5 + 0.5 * Math.sin(t * 3);
      grandButton(this.ui, g, 604, 494, Collection.label(), () => Game.playNext(), true, k, 240);
      grandButton(this.ui, g, 356, 494, R.chosen && R.chosen.mus ? 'See the Museum Wing' : 'See my collection', () => Game.seeCollection(R.chosen || undefined), false, 0, 240);
      if (R.chosen) text(g, 'Tap it to take a closer look', 480, 452, 18, '#ffffff', 'center', 700);
    }
    // Michael, in the corner, helping you choose
    if (!none) {
      const ma = clamp(this.stateT / 0.5, 0, 1); g.save(); g.globalAlpha = ma; g.translate((1 - ma) * -60, 0);
      Michael.bust(g, 62, 474, 40, 48);
      if (!R.chosen) Michael.bubble(g, 118, 446, 300, "That would be like asking me to pick my favorite child!", 104, 470, 17);
      else if (!done) Michael.bubble(g, 118, 446, 220, 'Wonderful choice!', 104, 470, 18, false);
      else Michael.bubble(g, 16, 372, 190, 'Wonderful choice!', 62, 424, 17, false);
      g.restore();
    }
  },
};
