// Opening Rounds — the main menu and the opening story (told visual-novel style, plays once, skippable).
'use strict';
function drawMichael(g, x, base, h, t, alpha = 1) {
  const im = Assets.img('assets/m/suit.webp'); if (!im) return;
  const w = h * im.width / im.height, br = 1 + Math.sin(t * 1.4) * 0.004;
  g.save(); g.globalAlpha = alpha;
  g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x, base, w * 0.55, 9, 0, 0, TAU); g.fill();
  g.drawImage(im, x - w / 2, base - h * br, w, h * br);
  g.restore();
}

// ---------- main menu ----------
const Menu = {
  t: 0, ui: [], feat: null,
  enter() {
    this.t = 0;
    const have = EXHIBITS.filter(e => Collection.has(e));
    this.feat = have.length ? have[Math.floor(Math.random() * have.length)] : EXHIBITS.find(e => e.playable);
    Assets.img('assets/b/' + this.feat.b.id + '.webp');
  },
  update(dt) { this.t += dt; if (Input.hit('a') || Input.hit('start')) Game.resume(); },
  pointer(type, x, y) { if (type !== 'down') return; for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } } },
  draw(g) {
    this.ui = []; const t = this.t, n = Collection.count();
    g.drawImage(Decor.hall(), 0, 0, VW, VH);
    g.fillStyle = 'rgba(8,2,3,.25)'; g.fillRect(0, 0, VW, VH);
    // the featured piece on a plinth, right
    const fx = 790, ft = 330, have = Collection.has(this.feat);
    Decor.spot(g, fx, ft, 230, 0.9);
    g.save(); g.globalAlpha = 0.14; g.translate(0, (ft + 120) * 2); g.scale(1, -1); Decor.plinth(g, fx, ft, 180, 120); g.restore();
    Decor.plinth(g, fx, ft, 180, 120);
    const r = drawPiece(g, this.feat, fx, ft + 2, 210, 170, !have);
    if (!have) goldText(g, '?', fx, ft - 70, 56);
    else { const im = Assets.img('assets/b/' + this.feat.b.id + '.webp'); if (im) { const pts = Show.glintPoints(im); g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 3; s++) { const ph = (t * 0.6 + s / 3) % 1, p = pts[Math.floor(rng(Math.floor(t * 0.6 + s / 3) * 13 + s)() * pts.length)]; if (p) glint(g, r.x + p[0] * r.w, r.y + p[1] * r.h, 3 + 3 * Math.sin(ph * Math.PI), Math.sin(ph * Math.PI)); } g.restore(); } }
    if (have) Decor.plaque(g, fx, ft + 60, 170, 40, this.feat.b.t, null, 0.62);
    // Michael, left
    Decor.spot(g, 150, 470, 200, 0.6);
    drawMichael(g, 150, 478, 400, t);
    Decor.dust(g, 480, 0, 330, 360, t);
    // title
    const tw = 1 + Math.sin(t * 1.2) * 0.01;
    g.save(); g.translate(480, 92); g.scale(tw, tw); goldText(g, 'Opening Rounds', 0, 0, 58); g.restore();
    text(g, 'THE POLLACK COLLECTION', 480, 136, 15, 'rgba(244,226,186,.85)', 'center', 700);
    g.fillStyle = goldFill(g, 150, 156); g.fillRect(380, 152, 70, 1.5); g.fillRect(510, 152, 70, 1.5);
    g.beginPath(); g.moveTo(480, 147); g.lineTo(486, 153); g.lineTo(480, 159); g.lineTo(474, 153); g.closePath(); g.fill();
    // buttons: one huge Play, two smaller ones
    const k = 0.5 + 0.5 * Math.sin(t * 2.6), sub = Save.data.choosing ? 'Choose your new piece' : n === 0 && !Save.data.storySeen ? 'Start here' : `Level ${Collection.nextLevel() + 1}`;
    g.save(); g.translate(480, 240); const s = 1 + k * 0.03; g.scale(s, s);
    g.font = '700 34px "Atkinson Hyperlegible", system-ui, sans-serif';
    const gg = g.createRadialGradient(0, 0, 20, 0, 0, 220); gg.addColorStop(0, `rgba(255,205,110,${0.25 + k * 0.2})`); gg.addColorStop(1, 'rgba(255,205,110,0)'); g.fillStyle = gg; g.fillRect(-240, -110, 480, 220);
    g.fillStyle = 'rgba(0,0,0,.5)'; roundRect(g, -150 + 3, -44 + 6, 300, 88, 44); g.fill();
    g.fillStyle = goldFill(g, -44, 44); roundRect(g, -150, -44, 300, 88, 44); g.fill();
    const sh = g.createLinearGradient(0, -44, 0, 0); sh.addColorStop(0, 'rgba(255,255,255,.5)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; roundRect(g, -144, -40, 288, 40, 40); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,240,200,.6)'; g.fillText('▶  Play', 0, -6); g.fillStyle = '#3a2108'; g.fillText('▶  Play', 0, -8);
    g.font = '700 14px "Atkinson Hyperlegible", system-ui, sans-serif'; g.fillStyle = 'rgba(58,33,8,.8)'; g.fillText(sub, 0, 22);
    g.restore();
    this.ui.push({ x: 320, y: 186, w: 320, h: 108, fn: () => Game.resume() });
    grandButton(this.ui, g, 480, 336, `My Collection  ·  ${n} of ${EXHIBITS.length}`, () => Game.toCollection(), false, 0, 300);
    grandButton(this.ui, g, 480, 404, 'Watch the Story', () => Game.playStory(false), false, 0, 300);
    text(g, BUILD_ID, 12, VH - 10, 10, 'rgba(240,220,180,.35)', 'left', 600);
  },
};

// ---------- the opening story ----------
// Michael speaks in his own words; the facts come from pollackmuseum.com. The vault is the game's make-believe.
const STORY = [
  { who: null, say: 'Mesa, Arizona. After hours at the Pollack Advertising Museum…', scene: 'lights' },
  { who: 'Michael', say: 'I bought my very first advertising sign when I was fourteen years old.', scene: 'sign' },
  { who: 'Michael', say: 'Fifty years later, Guinness World Records called it the largest collection of advertising statues in the world.', scene: 'record' },
  { who: 'Michael', say: 'But my favorites are the Barangers: little moving windows built in Pasadena to help jewelers sell jewelry.', scene: 'parade' },
  { who: null, say: 'Then one night, every Baranger was packed away inside the jeweler’s vault.', scene: 'vault' },
  { who: 'Michael', say: 'Every jewel puzzle I solve opens that vault a little. Win a round, and I pick one to bring home.', scene: 'jewels' },
  { who: 'Michael', say: 'Let’s fill this hall again!', scene: 'finale' },
];
const Story = {
  i: 0, t: 0, lt: 0, chars: 0, ui: [], thenPlay: true, parade: [],
  enter(thenPlay) {
    this.thenPlay = thenPlay; this.i = 0; this.t = 0; this.lt = 0; this.chars = 0;
    const pool = EXHIBITS.slice().sort(() => Math.random() - 0.5).slice(0, 8);
    this.parade = pool; pool.forEach(e => Assets.img('assets/b/' + e.b.id + '.webp'));
    Assets.preload(['assets/m/suit.webp', 'assets/m/face.webp']);
  },
  line() { return STORY[this.i]; },
  advance() {
    const L = this.line();
    if (this.chars < L.say.length) { this.chars = L.say.length; return; }   // first tap finishes the line
    if (this.i >= STORY.length - 1) { this.finish(); return; }
    this.i++; this.lt = 0; this.chars = 0; Sfx.page();
    const sc = this.line().scene;
    if (sc === 'vault') { const t = Sfx.now(); Sfx.nz(t + 0.8, 1.2, { type: 'lowpass', f: 300, f2: 80, gain: 0.25 }); Sfx.tone(t + 1.6, 0.5, { f: 70, f2: 40, gain: 0.2 }); }
    if (sc === 'record') { const t = Sfx.now(); [523.25, 659.25, 783.99].forEach((f, k) => Sfx.musicBox(t + 0.3 + k * 0.1, f, k === 0)); }
    if (sc === 'finale') Sfx.success();
  },
  finish() { Save.data.storySeen = 1; Save.write(); if (this.thenPlay) Game.playNext(); else Game.toMenu(); },
  update(dt) {
    this.t += dt; this.lt += dt;
    const L = this.line(); if (this.chars < L.say.length) { const before = Math.floor(this.chars); this.chars = Math.min(L.say.length, this.chars + dt * 42); if (Math.floor(this.chars) > before && Math.floor(this.chars) % 3 === 0 && L.who) Sfx.tone(Sfx.now(), 0.03, { f: 520 + Math.random() * 60, gain: 0.012 }); }
    if (Input.hit('a')) this.advance();
    if (Input.hit('b') || Input.hit('start')) this.finish();
  },
  pointer(type, x, y) {
    if (type !== 'down') return;
    for (let k = this.ui.length - 1; k >= 0; k--) { const u = this.ui[k]; if (x > u.x && x < u.x + u.w && y > u.y && y < u.y + u.h) { u.fn(); return; } }
    this.advance();
  },
  draw(g) {
    this.ui = []; const t = this.t, lt = this.lt, L = this.line(), sc = L.scene;
    g.drawImage(Decor.hall(), 0, 0, VW, VH);
    // lights: dark at first, spotlights click on during the first line
    const dark = sc === 'lights' ? clamp(1 - lt / 2.4, 0.25, 1) : sc === 'vault' ? 0.45 + 0.2 * clamp(lt - 1, 0, 1) : 0.25;
    g.fillStyle = `rgba(4,1,2,${0.55 * dark + 0.1})`; g.fillRect(0, 0, VW, VH);
    const spots = [[300, 1.0], [640, 1.6], [860, 2.1]];
    for (const [x, at] of spots) if (sc !== 'lights' || lt > at) Decor.spot(g, x, 330, 200, sc === 'vault' ? 0.4 : 0.8);
    Decor.dust(g, 640, 0, 330, 360, t);
    const cx = 640;   // the stage area, right of Michael
    if (sc === 'sign') {   // a little enamel sign swings in
      const a = Math.sin(lt * 2.2) * 0.12 * Math.exp(-lt * 0.6), y0 = lerp(-140, 150, clamp(lt / 0.7, 0, 1));
      g.save(); g.translate(cx, y0); g.rotate(a);
      g.strokeStyle = goldFill(g, -60, 0); g.lineWidth = 2; g.beginPath(); g.moveTo(-60, -70); g.lineTo(0, -120); g.lineTo(60, -70); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.4)'; roundRect(g, -128, -66, 260, 140, 16); g.fill();
      g.fillStyle = '#f2e6c8'; roundRect(g, -130, -70, 260, 140, 16); g.fill();
      g.strokeStyle = '#b3261e'; g.lineWidth = 6; roundRect(g, -118, -58, 236, 116, 10); g.stroke();
      text(g, 'MY FIRST SIGN', 0, -22, 24, '#b3261e', 'center', 800);
      text(g, 'AGE 14', 0, 20, 40, '#1f2a5c', 'center', 800, 'serif');
      g.restore();
    } else if (sc === 'record') {   // a gold medallion counts up to 8,917
      const k = clamp(lt / 2.2, 0, 1), n = Math.round(8917 * (1 - Math.pow(1 - k, 3))), s = 0.6 + 0.4 * clamp(lt / 0.5, 0, 1);
      g.save(); g.translate(cx, 190); g.scale(s, s); g.rotate(Math.sin(t) * 0.03);
      for (let r = 0; r < 16; r++) { const a = r * TAU / 16 + t * 0.2; g.fillStyle = goldFill(g, -130, 130); g.beginPath(); g.moveTo(Math.cos(a) * 100, Math.sin(a) * 100); g.lineTo(Math.cos(a + 0.12) * 128, Math.sin(a + 0.12) * 128); g.lineTo(Math.cos(a + 0.24) * 100, Math.sin(a + 0.24) * 100); g.fill(); }
      g.fillStyle = goldFill(g, -104, 104); g.beginPath(); g.arc(0, 0, 104, 0, TAU); g.fill();
      g.fillStyle = '#1a0d08'; g.beginPath(); g.arc(0, 0, 92, 0, TAU); g.fill();
      text(g, 'WORLD RECORD', 0, -46, 14, 'rgba(240,207,115,.9)', 'center', 800);
      goldText(g, n.toLocaleString(), 0, 2, 46);
      text(g, 'ADVERTISING STATUES', 0, 46, 11, 'rgba(240,207,115,.9)', 'center', 800);
      g.restore();
      if (k >= 1) { g.save(); g.globalCompositeOperation = 'lighter'; for (let s2 = 0; s2 < 8; s2++) { const a = s2 * TAU / 8 + t; glint(g, cx + Math.cos(a) * 150, 190 + Math.sin(a) * 150, 4, 0.5 + 0.5 * Math.sin(t * 3 + s2)); } g.restore(); }
    } else if (sc === 'parade' || sc === 'vault') {   // Barangers glide by on plinth-light; then they turn to silhouettes and fly into the vault
      const vx = cx, vy = 190, vaultK = sc === 'vault' ? clamp((lt - 0.4) / 1.2, 0, 1) : 0;
      if (sc === 'vault') {
        const open = 1 - clamp((lt - 1.7) / 0.5, 0, 1);
        g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(vx + 3, vy + 6, 96, 0, TAU); g.fill();
        g.fillStyle = steelGrad(g, vx - 95, vy - 95, vx + 95, vy + 95); g.beginPath(); g.arc(vx, vy, 95, 0, TAU); g.fill();
        g.fillStyle = '#050303'; g.beginPath(); g.arc(vx, vy, 74 * open + 0.1, 0, TAU); g.fill();
        if (open < 1) { g.save(); g.translate(vx, vy); g.rotate((1 - open) * 2); g.fillStyle = steelGrad(g, -74, -74, 74, 74); g.beginPath(); g.arc(0, 0, 74 * (1 - open), 0, TAU); g.fill(); g.strokeStyle = '#c9cdd1'; g.lineWidth = 6; for (let s = 0; s < 6; s++) { const a = s * TAU / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 60 * (1 - open), Math.sin(a) * 60 * (1 - open)); g.stroke(); } g.restore(); }
        for (let s = 0; s < 12; s++) { const a = s * TAU / 12; g.fillStyle = '#e6e9ec'; g.beginPath(); g.arc(vx + Math.cos(a) * 85, vy + Math.sin(a) * 85, 3, 0, TAU); g.fill(); }
        if (lt > 1.7 && lt < 2.3) { const s = (2.3 - lt) * 10; g.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
      }
      this.parade.forEach((e, k) => {
        const u = ((t * 0.07 + k / this.parade.length) % 1), px = lerp(1000, 300, u), py = 250 + Math.sin(u * Math.PI * 2 + k) * 10;
        if (vaultK >= 1) return;
        const x = lerp(px, vx, vaultK), y = lerp(py, vy, vaultK), s = 1 - vaultK * 0.85;
        drawPiece(g, e, x, y, 130 * s, 100 * s, vaultK > 0.15, sc === 'vault' ? 1 : clamp(Math.sin(u * Math.PI) * 2, 0, 1));
      });
    } else if (sc === 'jewels') {   // the six jewels orbit, each one a key to the vault
      Puzzle.makeSprites();
      for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + t * 0.8, x = cx + Math.cos(a) * 120, y = 200 + Math.sin(a) * 60, s = 1.6 + Math.sin(a) * 0.4; Puzzle.jewel(g, k, x, y, BR * s, t * 2); }
      g.fillStyle = steelGrad(g, cx - 40, 160, cx + 40, 240); g.beginPath(); g.arc(cx, 200, 40, 0, TAU); g.fill(); g.fillStyle = '#050303'; g.beginPath(); g.arc(cx, 200, 30 * clamp(lt / 1.5, 0.1, 1), 0, TAU); g.fill();
      g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(cx, 200, 2, cx, 200, 30); gl.addColorStop(0, `rgba(255,230,160,${0.6 * clamp(lt / 1.5, 0, 1)})`); gl.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = gl; g.fillRect(cx - 30, 170, 60, 60); g.restore();
    } else if (sc === 'finale') {   // the hall lights up with pieces on plinths
      const ps = this.parade.slice(0, 3);
      ps.forEach((e, k) => { const x = 440 + k * 200, pop = clamp((lt - k * 0.25) / 0.4, 0, 1); if (pop <= 0) return; Decor.plinth(g, x, 300, 120, 70, pop); drawPiece(g, e, x, 302, 150 * pop, 110 * pop, false, pop); });
      g.save(); g.globalCompositeOperation = 'lighter'; for (let s = 0; s < 14; s++) { const a = s * 2.4 + t * 0.6; glint(g, 640 + Math.cos(a) * 300, 180 + Math.sin(a * 1.3) * 120, 3 + 2 * Math.sin(t * 3 + s), 0.5 + 0.5 * Math.sin(t * 2 + s)); } g.restore();
    }
    // Michael steps in from the left on his first line
    const firstSpeak = STORY.findIndex(l => l.who), mx = this.i < firstSpeak ? -200 : this.i === firstSpeak ? lerp(-120, 180, clamp(lt / 0.9, 0, 1)) : 180;
    if (mx > -150) { Decor.spot(g, 180, 470, 200, 0.5); drawMichael(g, mx, 470, 380, t); }
    // the dialogue box: black marble in a gilt frame
    const bx = 290, by = 372, bw = 640, bh = 140;
    g.fillStyle = 'rgba(0,0,0,.55)'; roundRect(g, bx + 3, by + 6, bw, bh, 12); g.fill();
    g.fillStyle = goldFill(g, by, by + bh); roundRect(g, bx, by, bw, bh, 12); g.fill();
    g.fillStyle = Decor.pat(g, 'black'); roundRect(g, bx + 4, by + 4, bw - 8, bh - 8, 9); g.fill();
    g.fillStyle = 'rgba(10,4,2,.35)'; roundRect(g, bx + 4, by + 4, bw - 8, bh - 8, 9); g.fill();
    g.strokeStyle = 'rgba(240,200,110,.45)'; g.lineWidth = 1; roundRect(g, bx + 10, by + 10, bw - 20, bh - 20, 6); g.stroke();
    let tx = bx + 28;
    if (L.who) {   // his face in a small gilt oval, and a name plate
      const face = Assets.img('assets/m/face.webp');
      g.save(); g.beginPath(); g.ellipse(bx + 66, by + 70, 42, 50, 0, 0, TAU); g.clip(); g.fillStyle = '#5a1420'; g.fillRect(bx + 20, by + 18, 92, 104);
      if (face) { const fw = 120, fh = fw * face.height / face.width; g.drawImage(face, bx + 66 - fw / 2, by + 18, fw, fh); }
      g.restore(); g.strokeStyle = goldFill(g, by + 20, by + 120); g.lineWidth = 3.5; g.beginPath(); g.ellipse(bx + 66, by + 70, 42, 50, 0, 0, TAU); g.stroke();
      tx = bx + 128;
      g.fillStyle = goldFill(g, by - 16, by + 12); roundRect(g, tx - 6, by - 16, 190, 30, 8); g.fill(); g.fillStyle = '#1a0d08'; roundRect(g, tx - 4, by - 14, 186, 26, 7); g.fill();
      goldText(g, 'Michael Pollack', tx + 89, by - 1, 18);
    }
    const said = L.say.slice(0, Math.floor(this.chars)), font = L.who ? '600 21px "Atkinson Hyperlegible", system-ui, sans-serif' : 'italic 500 24px "Cormorant Garamond", Georgia, serif';
    const lines = wrap(g, L.say, bx + bw - 30 - tx, font); let left = said.length;
    g.font = font; g.fillStyle = 'rgba(248,240,222,.96)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    lines.forEach((ln, k) => { const part = ln.slice(0, Math.max(0, left)); left -= ln.length + 1; g.fillText(part, tx, by + 42 + k * 30); });
    if (this.chars >= L.say.length) { const a = 0.5 + 0.5 * Math.sin(t * 5); g.fillStyle = `rgba(240,207,115,${a})`; g.beginPath(); g.moveTo(bx + bw - 34, by + bh - 30); g.lineTo(bx + bw - 22, by + bh - 30); g.lineTo(bx + bw - 28, by + bh - 22); g.closePath(); g.fill(); }
    // progress pips + skip
    for (let k = 0; k < STORY.length; k++) { g.fillStyle = k <= this.i ? '#f0cf73' : 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(bx + bw / 2 - (STORY.length - 1) * 8 + k * 16, by + bh + 14, 3.5, 0, TAU); g.fill(); }
    grandButton(this.ui, g, 92, 35, 'Skip ›', () => this.finish(), false, 0, 140);
  },
};
