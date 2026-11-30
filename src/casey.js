// Pollack’s Treasure Hunt — Casey Jones close-up repair.
// Fault (fictional reconstruction for play): drivers out of quarter on their axles + rear rod bushing worn oval.
// The side rod binds twice a turn; a loose bushing knocks at dead centre; no keeper and the rod walks off.
'use strict';
const CJ = {
  railY: 330, R: 56, cy: 274, x1: 414, x2: 540, r: 24, L: 126,
  crank: { x: 872, y: 372, r: 44 },
  clear: { worn: 4.6, thin: 2.6, std: 0.6 },
  tray: { rodX: 120, rodY: 470, dish: { x: 470, y: 474 }, keeper: { x: 616, y: 474 }, scrap: { x: 668, y: 506 } },
  bushings: { thin: { label: 'thin wall', wall: 2 }, std: { label: 'standard', wall: 4 }, heavy: { label: 'heavy', wall: 7 } },
};
const RIGHT_X = 820;

function freshMech() {
  return { theta: 0.1, delta: 0.42, rodOn: true, keeper: 'pin', eye: 'worn', dish: CaseyScene.simple ? ['std'] : ['thin', 'std', 'heavy'], marks: [], touched: false };
}

const CaseyScene = {
  m: null, t: 0, open: 0, drag: null, motor: false, motorClean: 0, motorTurns: 0, stall: 0, lastClack: -1, lastTick: 0,
  line: null, lineT: 0, said: {}, hintIdx: 0, hintStage: '', hintText: null, flash: 0, jiggle: 0, celebrate: 0, done: false,
  status: '', replay: false, buttons: [], shake: 0, walkOff: 0,

  simple: true, autoTurn: false, fixAnim: 0, fixFrom: 0,
  enter() {
    this.autoTurn = false; this.fixAnim = 0;
    const st = Save.exhibit('casey');
    this.replay = false;
    this.done = st.status === 'running';
    this.m = this.done ? Object.assign(freshMech(), { delta: 0, eye: 'std', dish: ['thin', 'heavy'], marks: [] }) : (st.mech ? Object.assign(freshMech(), st.mech) : freshMech());
    this.open = 0; this.t = 0; this.drag = null; this.motor = this.done; this.motorClean = 0; this.motorTurns = 0; this.stall = 0;
    this.hintIdx = 0; this.hintText = null; this.celebrate = 0; this.line = null; this.walkOff = 0;
    Sfx.glassOpen();
    if (this.motor) setTimeout(() => Sfx.motorOn(), 700);
  },
  leave() {
    Sfx.motorOff(); this.motor = false; Sfx.glassClose();
    this.persist();
  },
  persist() {
    const st = Save.exhibit('casey');
    if (!this.replay && st.status !== 'running') {
      st.mech = { theta: this.m.theta, delta: this.m.delta, rodOn: this.m.rodOn, keeper: this.m.keeper, eye: this.m.eye, dish: this.m.dish, marks: this.m.marks, touched: this.m.touched };
      st.status = this.m.touched ? 'partly repaired' : 'untouched';
    }
    Save.write();
  },
  say(key, s, force) { if (!force && this.said[key]) return; this.said[key] = 1; this.line = s; this.lineT = 3.6; },
  touch() { if (!this.m.touched) { this.m.touched = true; } this.persist(); },

  // ---------- mechanism ----------
  pins(theta = this.m.theta, delta = this.m.delta) {
    const { x1, x2, cy, r } = CJ;
    return [[x1 + r * Math.cos(theta + delta), cy + r * Math.sin(theta + delta)], [x2 + r * Math.cos(theta), cy + r * Math.sin(theta)]];
  },
  clearance() { return this.m.eye ? CJ.clear[this.m.eye] : 99; },
  dev(theta) { const [a, b] = this.pins(theta); return Math.hypot(b[0] - a[0], b[1] - a[1]) - CJ.L; },
  blocked(theta) { return this.m.rodOn && Math.abs(this.dev(theta)) > this.clearance(); },
  quartered() { return Math.abs(this.m.delta) < 0.024; },
  // try to rotate by d; returns amount actually rotated
  turn(d, byHand) {
    const m = this.m; let moved = 0; const stepN = Math.ceil(Math.abs(d) / 0.015), st = d / stepN;
    for (let i = 0; i < stepN; i++) {
      const nt = m.theta + st;
      if (this.blocked(nt)) { this.onBind(byHand); break; }
      const before = m.theta; m.theta = nt; moved += st;
      // dead-centre crossings: knock if the eye is loose
      if (m.rodOn && this.clearance() > 1.5 && crossed(before, nt, 0, Math.PI)) { Sfx.rattle(0.1); this.jiggle = 0.12; if (this.motor || Math.abs(d) > 0.02) this.say('knock', 'Hear that knock? Too much play in the rear eye.'); }
      // ratchet ticks on the hand crank
      if (byHand && Math.floor(nt / 0.35) !== Math.floor(before / 0.35)) Sfx.ratchet(0.5);
      if (this.motor && crossed(before, nt, Math.PI / 4, Math.PI / 2)) this.onQuarter();
    }
    if (m.theta > TAU * 50) m.theta -= TAU * 50; if (m.theta < -TAU * 50) m.theta += TAU * 50;
    return moved;
  },
  onBind(byHand) {
    this.flash = 0.35; this.shake = 0.15;
    if (this.t - this.lastClack > 0.3) { Sfx.clack(0); if (byHand) Sfx.squeal(0); this.lastClack = this.t; }
    const a = ((this.m.theta % TAU) + TAU) % TAU;
    if (!this.m.marks.some(x => Math.abs(wrapAngle(x - a)) < 0.25)) { this.m.marks.push(a); this.touch(); }
    if (this.m.marks.length >= 2) this.say('bind2', 'Catches at the same two spots. Twice a turn.');
    else this.say('bind1', 'There. It catches right there.');
  },
  onQuarter() {
    const even = this.m.rodOn && !this.blocked(this.m.theta) && this.clearance() < 1.5;
    Sfx.chuff(even ? 1 : 0.6, -0.2);
  },

  // ---------- update ----------
  update(dt) {
    this.t += dt; this.open = Math.min(1, this.open + dt / 0.6);
    this.flash = Math.max(0, this.flash - dt); this.jiggle = Math.max(0, this.jiggle - dt); this.shake = Math.max(0, this.shake - dt);
    if (this.line) { this.lineT -= dt; if (this.lineT <= 0) this.line = null; }
    if (this.celebrate > 0) this.celebrate += dt;
    const m = this.m;
    if (this.simple && this.autoTurn) {
      const got = this.turn(2.6 * dt, true);
      if (got < 2.6 * dt * 0.5) this.autoTurn = false;
    }
    if (this.fixAnim > 0) {
      this.fixAnim -= dt; const k = clamp(1 - this.fixAnim / 1.0, 0, 1);
      m.delta = this.fixFrom * (1 - easeOut(k));
      if (Math.floor(this.fixAnim * 8) !== Math.floor((this.fixAnim + dt) * 8) && k < 1) Sfx.rub();
      if (this.fixAnim <= 0) {
        m.delta = 0; m.rodOn = true; m.keeper = 'pin';
        // set the rod on wherever it fits
        Sfx.seat(); this.say('fixed', 'New bushing, wheels set true. Let\u2019s see her go.', true); this.touch();
      }
    }
    if (this.motor) {
      if (this.stall > 0) {
        this.stall -= dt;
        if (this.stall <= 0) { this.motor = false; Sfx.motorOff(); }
      } else {
        const want = 4.4 * dt, got = this.turn(want, false);
        if (got < want * 0.5) { this.stall = 0.8; Sfx.motorStall(); this.statusOverride('Stalled. Same spot as before.', 2.5); }
        else {
          this.motorTurns += got / TAU;
          const good = m.rodOn && m.keeper === 'pin' && this.clearance() < 1.5 && this.quartered();
          if (good) this.motorClean += got / TAU; else this.motorClean = 0;
          if (m.rodOn && m.keeper !== 'pin') {
            this.walkOff += got / TAU;
            if (this.walkOff > 1.5) { m.rodOn = false; this.walkOff = 0; Sfx.clack(); Sfx.toolOnWood(); this.say('walk', 'No keeper. The rod walked right off the pin.', true); this.statusOverride('Without the keeper the rod walked off the crankpin.', 3); this.touch(); }
          }
          if (!this.done && !this.replayDone && this.motorClean >= 3) this.win();
          if (!m.rodOn) { this.stopMotorAfter = (this.stopMotorAfter || 0) + dt; }
        }
      }
    }
    if (this.done && this.motor && Math.floor(this.motorTurns) !== Math.floor(this.motorTurns - 4.4 * dt / TAU) && Math.floor(this.motorTurns) % 2 === 0) Sfx.bell(-0.3, 0.5);
    if (this.overrideT > 0) this.overrideT -= dt;
  },
  win() {
    if (this.replay) { this.replayDone = true; } else {
      const st = Save.exhibit('casey'); st.status = 'running'; delete st.mech; Save.write();
    }
    this.done = true; this.celebrate = 0.001; Sfx.success(); setTimeout(() => Sfx.bell(-0.3, 1), 400);
    this.say('win', 'There she goes. Smooth as the day she was built.', true);
  },
  statusOverride(s, t) { this.override = s; this.overrideT = t; },
  // Simple, can't-fail flow (Nick: make him feel good and proud, not tested):
  // 1 turn the crank -> it catches   2 tap the rod -> off it comes, worn bushing shows
  // 3 tap the new bushing -> fitted, wheels set true, rod back on   4 run it -> comes alive
  sstep() {
    const m = this.m;
    if (this.done) return 'done';
    if (this.fixAnim > 0) return 'fixing';
    if (!m.rodOn) return 'fit';
    if (m.eye === 'std' && this.quartered()) return 'run';
    if (!m.marks.length) return 'turn';
    return 'lift';
  },
  stage() {
    const m = this.m;
    if (this.done && this.celebrate) return 'done';
    if (m.rodOn && m.keeper === 'pin' && this.clearance() < 1.5 && this.quartered()) return 'test';
    if (m.rodOn && m.keeper === 'pin') return m.marks.length ? 'open' : 'diagnose';
    if (m.rodOn && m.keeper !== 'pin') return 'keeper';
    if (m.eye === 'worn') return 'pressout';
    if (!m.eye) return 'bushing';
    if (!this.quartered()) return 'quarter';
    return 'refit';
  },
  statusLine() {
    if (this.overrideT > 0) return this.override;
    if (this.simple) return {
      done: this.motor ? 'Casey Jones is running.' : 'Casey Jones is ready to run.',
      turn: 'Give the crank a turn and watch the wheels.',
      lift: 'Something\u2019s catching. Tap the side rod to take a look.',
      fit: 'The bushing is worn. Tap the new one to fit it.',
      fixing: 'Fitting the new bushing\u2026',
      run: 'All set. Press Run.',
    }[this.sstep()];
    const m = this.m, s = this.stage();
    return {
      done: 'Casey Jones is running.',
      test: 'Everything is back together. Run the motor.',
      diagnose: 'The drivers bind partway round. Turn the crank slowly.',
      open: 'It binds at the chalk marks. Tap the brass keeper to take it off.',
      keeper: m.marks.length && !this.quartered() && m.eye === 'worn' ? 'Keeper is off. Tap the side rod to lift it.' : 'The rod needs its keeper before it can run.',
      pressout: 'Rod is on the bench. The rear bushing is worn oval.',
      bushing: 'Fit a new bushing into the rear eye.',
      quarter: 'Line up the front driver. Drag it until the guide turns green.',
      refit: 'Tap the rod to set it back on the crankpins.',
    }[s];
  },
  hints() {
    return {
      diagnose: ['Drag the brass crank at the right slowly, round and round.', 'Watch the side rod. Where does it stop?', 'It stops twice a turn. That points to the two drivers being out of step, plus play in the rod.'],
      open: ['To get at the rod, the keeper has to come off first.', 'Tap the small brass collar on the rear crankpin.'],
      keeper: this.stage() === 'keeper' && this.m.eye === 'worn' ? ['Tap the side rod to lift it onto the bench.'] : ['Turn the crank until the rear crankpin points straight down, at the brass arrow.', 'When the arrow glows, tap the keeper on the bench.'],
      pressout: ['Look in the magnifier. The bore is egg shaped.', 'Tap the worn bushing in the rod to press it out.'],
      bushing: ['Drag a bushing from the dish into the rod’s rear eye. Or tap one.', 'The right one fills the gap around the pin with no daylight in the magnifier.', 'Thin wall will knock. Heavy won’t go in. Standard is right.'],
      quarter: ['With the rod off, the front driver can be turned on its axle.', 'Drag the front (left) driver until the dashed guide between the crankpins turns green.'],
      refit: ['Tap the rod on the bench to set it back on.'],
      test: ['Press Run motor. Several clean turns in a row will prove it.'],
      done: ['It’s running. Head back to the gallery whenever you like.'],
    }[this.stage()];
  },
  nextHint() {
    const s = this.stage(); if (s !== this.hintStage) { this.hintStage = s; this.hintIdx = 0; }
    const h = this.hints(); this.hintText = h[Math.min(this.hintIdx, h.length - 1)]; this.hintIdx++; this.hintT = 6; Sfx.hint();
  },

  // ---------- input ----------
  hitTest(x, y) {
    const m = this.m, [p1, p2] = this.pins();
    const d = (a, b) => Math.hypot(x - a, y - b);
    for (const b of this.buttons) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { type: 'button', b };
    if (m.keeper === 'pin' && m.rodOn && d(p2[0], p2[1]) < 30) return { type: 'keeperPin' };
    if (m.keeper === 'tray' && d(CJ.tray.keeper.x, CJ.tray.keeper.y) < 34) return { type: 'keeperTray' };
    if (!m.rodOn) {
      const ex = CJ.tray.rodX + CJ.L, ey = CJ.tray.rodY;
      if (m.eye && d(ex, ey) < 30) return { type: 'eyeBushing' };
      const bi = this.dishHit(x, y); if (bi) return { type: 'bushing', kind: bi };
      if (x > CJ.tray.rodX - 26 && x < ex + 26 && Math.abs(y - ey) < 26) return { type: 'rodTray' };
      if (d(CJ.x1, CJ.cy) < CJ.R + 8) return { type: 'frontWheel' };
    } else {
      const bi = this.dishHit(x, y); if (bi) return { type: 'bushing', kind: bi };
      if (distToSeg(x, y, p1, p2) < 20) return { type: 'rodLoco' };
    }
    if (d(CJ.crank.x, CJ.crank.y) < CJ.crank.r + 22) return { type: 'crank', cx: CJ.crank.x, cy: CJ.crank.y };
    if (d(CJ.x2, CJ.cy) < CJ.R + 8 || (m.rodOn && d(CJ.x1, CJ.cy) < CJ.R + 8)) return { type: 'crank', cx: d(CJ.x2, CJ.cy) < CJ.R + 8 ? CJ.x2 : CJ.x1, cy: CJ.cy };
    return null;
  },
  dishPos(i) { return [CJ.tray.dish.x - 50 + i * 50, CJ.tray.dish.y]; },
  dishHit(x, y) {
    const order = ['thin', 'std', 'heavy'];
    for (let i = 0; i < 3; i++) { const k = order[i]; if (!this.m.dish.includes(k)) continue; const [bx, by] = this.dishPos(i); if (Math.hypot(x - bx, y - by) < 26) return k; }
    return null;
  },
  simpleDown(x, y) {
    const st = this.sstep(), [p1, p2] = this.pins(), d = (a, b) => Math.hypot(x - a, y - b);
    for (const b of this.buttons) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); return true; }
    const onCrank = d(CJ.crank.x, CJ.crank.y) < CJ.crank.r + 26;
    const onWheels = d(CJ.x1, CJ.cy) < CJ.R + 14 || d(CJ.x2, CJ.cy) < CJ.R + 14;
    if (st === 'turn' && (onCrank || onWheels)) {
      if (onCrank) { this.drag = { h: { type: 'crank' }, c: [CJ.crank.x, CJ.crank.y], a: Math.atan2(y - CJ.crank.y, x - CJ.crank.x), x0: x, y0: y, moved: false }; }
      this.autoTurn = true; return true;
    }
    if (st === 'lift' && (distToSeg(x, y, p1, p2) < 34 || onWheels)) {
      this.m.keeper = 'tray'; this.m.rodOn = false; Sfx.ratchet(); Sfx.toolOnWood(); this.touch();
      this.say('worn', 'There\u2019s the trouble. Worn egg shaped.', true); return true;
    }
    if (st === 'fit' && (Math.hypot(x - this.dishPos(1)[0], y - this.dishPos(1)[1]) < 50 || d(CJ.tray.rodX + CJ.L, CJ.tray.rodY) < 40)) {
      this.m.eye = 'std'; this.m.dish = this.m.dish.filter(k => k !== 'std'); Sfx.pressFit(); this.fixAnim = 1.4; this.fixFrom = this.m.delta; this.touch(); return true;
    }
    if (st === 'run' && (onCrank || onWheels)) { this.drag = { h: { type: 'crank' }, c: [CJ.crank.x, CJ.crank.y], a: Math.atan2(y - CJ.crank.y, x - CJ.crank.x), x0: x, y0: y, moved: false }; return true; }
    if (st === 'done' && onCrank) { this.drag = { h: { type: 'crank' }, c: [CJ.crank.x, CJ.crank.y], a: Math.atan2(y - CJ.crank.y, x - CJ.crank.x), x0: x, y0: y, moved: false }; return true; }
    return true;
  },
  pointerDown(x, y) {
    if (this.simple) { this.simpleDown(x, y); return; }
    if (this.celebrateOverlayHit(x, y)) return;
    const h = this.hitTest(x, y); if (!h) return;
    this.drag = { h, x0: x, y0: y, x, y, moved: false, t0: this.t };
    if (h.type === 'crank' || h.type === 'frontWheel') { const c = h.type === 'frontWheel' ? [CJ.x1, CJ.cy] : [h.cx, h.cy]; this.drag.c = c; this.drag.a = Math.atan2(y - c[1], x - c[0]); }
    if (h.type === 'bushing') { Sfx.select(); }
  },
  pointerMove(x, y) {
    const D = this.drag; if (!D) return;
    if (Math.hypot(x - D.x0, y - D.y0) > 8) D.moved = true;
    D.x = x; D.y = y;
    if (D.h.type === 'crank' || D.h.type === 'frontWheel') {
      const a = Math.atan2(y - D.c[1], x - D.c[0]); let da = wrapAngle(a - D.a); D.a = a;
      if (Math.hypot(x - D.c[0], y - D.c[1]) < 10) return;
      if (D.h.type === 'crank') { if (!this.motor) { this.turn(da, true); if (Math.abs(da) > 0.001) this.touch(); } }
      else { // turning the front wheel on its axle: stiff press fit
        const before = this.m.delta; this.m.delta = wrapAngle(this.m.delta + da * 0.5);
        if (Math.floor(before / 0.08) !== Math.floor(this.m.delta / 0.08)) Sfx.rub();
        this.m.touched = true;
      }
    }
  },
  pointerUp(x, y) {
    if (this.simple) { this.drag = null; this.persist(); return; }
    const D = this.drag; this.drag = null; if (!D) return;
    const h = D.h, m = this.m;
    if (h.type === 'frontWheel') {
      if (Math.abs(m.delta) < 0.07) { m.delta = 0; Sfx.seat(); this.say('quarter', 'Index marks line up. That’s in quarter.'); }
      this.persist(); return;
    }
    if (h.type === 'crank') { this.persist(); return; }
    if (h.type === 'bushing' && D.moved) {
      const ex = CJ.tray.rodX + CJ.L, ey = CJ.tray.rodY;
      if (!m.rodOn && Math.hypot(x - ex, y - ey) < 46) this.fitBushing(h.kind); else Sfx.toolOnWood();
      return;
    }
    if (D.moved) return;
    this.tap(h);
  },
  tap(h) {
    const m = this.m;
    switch (h.type) {
      case 'button': h.b.fn(); break;
      case 'keeperPin': m.keeper = 'tray'; Sfx.ratchet(); Sfx.toolOnWood(); this.touch(); break;
      case 'keeperTray': {
        if (!m.rodOn) { Sfx.bump(); this.statusOverride('Put the rod back on first.', 2.2); break; }
        const a = ((m.theta % TAU) + TAU) % TAU;
        if (Math.abs(wrapAngle(a - Math.PI / 2)) < 0.2) { m.keeper = 'pin'; m.theta += wrapAngle(Math.PI / 2 - a); Sfx.seat(); this.touch(); }
        else { Sfx.bump(); this.statusOverride('It won’t start. Turn the crankpin down to the brass arrow.', 2.8); this.say('keeperAlign', 'Won’t go. The pin has to line up with the slot.'); }
        break; }
      case 'rodLoco':
        if (m.keeper === 'pin') { Sfx.bump(); this.statusOverride('The keeper is holding the rod on.', 2.2); }
        else if (this.motor) { Sfx.bump(); }
        else { m.rodOn = false; Sfx.toolOnWood(); this.touch(); if (m.eye === 'worn') this.say('worn', 'Look at that eye. Worn egg shaped.'); }
        break;
      case 'rodTray':
        if (!m.eye) { Sfx.bump(); this.statusOverride('The rear eye needs a bushing first.', 2.2); break; }
        if (this.motor) { Sfx.bump(); break; }
        m.rodOn = true;
        if (this.blocked(m.theta)) { // find nearest angle where it will go on
          for (let k = 1; k < 400; k++) { if (!this.blocked(m.theta + k * 0.01)) { m.theta += k * 0.01; break; } if (!this.blocked(m.theta - k * 0.01)) { m.theta -= k * 0.01; break; } }
        }
        Sfx.seat(); this.touch(); break;
      case 'eyeBushing':
        if (m.eye === 'worn') { m.eye = null; Sfx.pressFit(); this.touch(); }
        else { m.dish.push(m.eye); m.eye = null; Sfx.pressFit(); this.touch(); }
        break;
      case 'bushing':
        if (m.rodOn) { Sfx.bump(); this.statusOverride('Take the rod off to fit a bushing.', 2.2); }
        else this.fitBushing(h.kind);
        break;
    }
  },
  fitBushing(kind) {
    const m = this.m;
    if (m.eye === 'worn') { Sfx.bump(); this.statusOverride('Press the worn bushing out first.', 2.2); return; }
    if (m.eye) { Sfx.bump(); this.statusOverride('There’s already a bushing in that eye. Tap it to press it out.', 2.6); return; }
    if (kind === 'heavy') { Sfx.bump(); this.statusOverride('Too big. The heavy bushing won’t start in the eye.', 2.6); this.say('heavy', 'That one’s oversize. Won’t go.'); return; }
    m.eye = kind; m.dish = m.dish.filter(k => k !== kind); Sfx.pressFit(); this.touch();
    if (kind === 'thin') this.say('thinIn', 'Goes in easy. Maybe too easy.');
  },
  toggleMotor() {
    if (this.motor) { this.motor = false; Sfx.motorOff(); return; }
    this.motor = true; this.motorClean = 0; this.stall = 0; this.walkOff = 0; Sfx.motorOn(); this.touch();
  },
  replayRepair() {
    this.replay = true; this.replayDone = false; this.done = false; this.celebrate = 0; this.motor = false; Sfx.motorOff();
    this.m = freshMech(); this.said = {}; this.hintIdx = 0;
  },
  celebrateOverlayHit() { return false; },

  // ---------- drawing ----------
  draw(g) {
    const m = this.m, t = this.t;
    g.save();
    if (this.shake > 0) g.translate((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2);
    // room behind, dim and warm
    const bg = g.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, '#2a241e'); bg.addColorStop(1, '#14100c');
    g.fillStyle = bg; g.fillRect(-50, -50, VW + 100, VH + 100);
    this.drawShadowbox(g);
    this.drawTray(g);
    g.restore();
    this.drawUI(g);
  },
  drawShadowbox(g) {
    const m = this.m, t = this.t, running = this.done && this.motor;
    // outer cabinet (aged walnut veneer)
    const fx = 28, fy = 14, fw = 904, fh = 396;
    const wood = g.createLinearGradient(fx, fy, fx, fy + fh); wood.addColorStop(0, '#5a3618'); wood.addColorStop(0.5, '#3f240f'); wood.addColorStop(1, '#2b170a');
    g.fillStyle = wood; roundRect(g, fx, fy, fw, fh, 10); g.fill();
    // wood grain
    g.save(); roundRect(g, fx, fy, fw, fh, 10); g.clip(); g.globalAlpha = 0.12; g.strokeStyle = '#d9a46a';
    const R = rng(12); for (let i = 0; i < 40; i++) { const yy = fy + R() * fh; g.lineWidth = 0.5 + R(); g.beginPath(); g.moveTo(fx, yy); g.bezierCurveTo(fx + 300, yy + R() * 8 - 4, fx + 600, yy + R() * 8 - 4, fx + fw, yy + R() * 6 - 3); g.stroke(); }
    g.restore();
    // stage opening
    const sx = 64, sy = 40, sw = 832, sh = 300;
    g.save(); roundRect(g, sx, sy, sw, sh, 6); g.clip();
    // painted backdrop: late-afternoon sky over the Mississippi delta
    const sky = g.createLinearGradient(0, sy, 0, sy + sh);
    sky.addColorStop(0, running ? '#f0b46c' : '#c9a273'); sky.addColorStop(0.55, running ? '#f7d9a0' : '#d9c09a'); sky.addColorStop(1, '#a9906a');
    g.fillStyle = sky; g.fillRect(sx, sy, sw, sh);
    // painted clouds
    g.fillStyle = 'rgba(255,245,225,.55)';
    for (const [cx, cyy, s] of [[180, 90, 1], [420, 70, 1.3], [700, 100, 0.9], [820, 60, 0.7]]) { g.beginPath(); g.ellipse(cx, cyy, 50 * s, 12 * s, 0, 0, TAU); g.ellipse(cx + 30 * s, cyy - 8 * s, 30 * s, 12 * s, 0, 0, TAU); g.fill(); }
    // distant hills and tree line
    g.fillStyle = '#8a7a6e'; g.beginPath(); g.moveTo(sx, 250); for (let x = sx; x <= sx + sw; x += 40) g.lineTo(x, 236 + Math.sin(x * 0.013) * 12); g.lineTo(sx + sw, 300); g.lineTo(sx, 300); g.fill();
    g.fillStyle = '#5f6b4a'; g.beginPath(); g.moveTo(sx, 290); for (let x = sx; x <= sx + sw; x += 14) g.lineTo(x, 262 + Math.sin(x * 0.07) * 5 + Math.sin(x * 0.21) * 3); g.lineTo(sx + sw, 300); g.lineTo(sx, 300); g.fill();
    // telegraph poles and wires
    g.strokeStyle = '#4b3a2a'; g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const px = sx + 40 + i * 160; g.beginPath(); g.moveTo(px, 300); g.lineTo(px, 170); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(px - 14, 178); g.lineTo(px + 14, 178); g.stroke(); g.lineWidth = 3; }
    g.strokeStyle = 'rgba(60,45,30,.6)'; g.lineWidth = 0.8;
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = 0; i < 5; i++) { const a = sx + 40 + i * 160; g.moveTo(a - 10 + k * 20, 178); g.quadraticCurveTo(a + 80, 192, a + 150 + k * 20, 178); } g.stroke(); }
    // ballast and track
    const ry = CJ.railY;
    g.fillStyle = '#6d5a45'; g.fillRect(sx, ry, sw, sh); const bR = rng(4); g.fillStyle = 'rgba(30,20,10,.35)'; for (let i = 0; i < 380; i++) g.fillRect(sx + bR() * sw, ry + 4 + bR() * 10, 2, 2);
    g.fillStyle = '#3e2a1a'; for (let x = sx - 10; x < sx + sw; x += 26) g.fillRect(x, ry + 1, 16, 7);
    g.fillStyle = steelGrad(g, 0, ry - 3, 0, ry + 3); g.fillRect(sx, ry - 3, sw, 5);
    // spotlight wash
    const sp = g.createRadialGradient(480, 180, 40, 480, 220, 480); sp.addColorStop(0, 'rgba(255,240,200,.15)'); sp.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = sp; g.fillRect(sx, sy, sw, sh);
    this.drawLoco(g);
    g.restore();
    // inner frame lip + gilt molding
    g.strokeStyle = brassGrad(g, sx, sy, sx + sw, sy + sh); g.lineWidth = 5; roundRect(g, sx - 2, sy - 2, sw + 4, sh + 4, 7); g.stroke();
    // glass panel sliding up out of view as the case opens
    const gy = sy + (1 - easeOut(this.open)) * 0 - easeOut(this.open) * (sh + 20);
    if (this.open < 1) { g.save(); roundRect(g, sx, sy, sw, sh, 6); g.clip(); g.fillStyle = 'rgba(220,235,240,.18)'; g.fillRect(sx, sy + gy - sy, sw, sh); glassStreaks(g, [[sx, sy + sh + gy - sy], [sx + sw, sy + sh + gy - sy], [sx + sw, gy], [sx, gy]], 0.28); g.restore(); }
    // plinth face with brass nameplate
    const py = 344;
    g.fillStyle = '#1d140c'; g.fillRect(fx + 10, py, fw - 20, 54);
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(fx + 10, py, fw - 20, 3);
    g.fillStyle = brassGrad(g, 380, py + 12, 580, py + 42); roundRect(g, 380, py + 12, 200, 30, 4); g.fill();
    text(g, 'CASEY JONES', 480, py + 28, 18, '#3b2a10', 'center', 700, 'serif');
    // keeper alignment arrow (below rear driver) — glows when the rear crankpin points down
    const a = ((m.theta % TAU) + TAU) % TAU, aligned = Math.abs(wrapAngle(a - Math.PI / 2)) < 0.2;
    const ax = CJ.x2, ay = py + 6;
    g.fillStyle = aligned && m.keeper === 'tray' && m.rodOn ? `rgba(120,230,120,${0.6 + 0.4 * Math.sin(this.t * 8)})` : brassGrad(g, ax - 7, ay, ax + 7, ay + 10);
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - 7, ay + 10); g.lineTo(ax + 7, ay + 10); g.fill();
    // hand crank on the plinth end
    this.drawCrank(g);
  },
  drawCrank(g) {
    const { x, y, r } = CJ.crank, a = this.m.theta;
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(x + 2, y + 3, r + 4, 0, TAU); g.fill();
    g.fillStyle = brassGrad(g, x - r, y - r, x + r, y + r); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(80,55,15,.7)'; g.lineWidth = 1; for (let i = 0; i < 36; i++) { const q = i / 36 * TAU; g.beginPath(); g.moveTo(x + Math.cos(q) * (r - 4), y + Math.sin(q) * (r - 4)); g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); g.stroke(); }
    g.fillStyle = '#6b4b18'; g.beginPath(); g.arc(x, y, r * 0.55, 0, TAU); g.fill();
    // arm + knob
    const kx = x + Math.cos(a) * (r - 10), ky = y + Math.sin(a) * (r - 10);
    g.strokeStyle = steelGrad(g, x - 4, y - 4, x + 4, y + 4); g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.stroke();
    g.fillStyle = '#2a1a0e'; g.beginPath(); g.arc(kx, ky, 9, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(kx - 3, ky - 3, 3, 0, TAU); g.fill();
    g.fillStyle = steelGrad(g, x - 5, y - 5, x + 5, y + 5); g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
    if (!this.m.touched && !this.drag) { // gentle invitation to turn it
      g.strokeStyle = `rgba(255,236,190,${0.35 + 0.25 * Math.sin(this.t * 3)})`; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.arc(x, y, r + 12, -1.2 + this.t, 1.4 + this.t); g.stroke(); g.setLineDash([]);
    }
  },
  drawLoco(g) {
    const m = this.m, t = this.t, running = this.done && this.motor, ry = CJ.railY;
    const [p1, p2] = this.pins();
    // tender (coupled behind the cab)
    const tx = 728;
    g.fillStyle = '#1b1c20'; roundRect(g, tx, 214, 150, 80, 4); g.fill();
    g.fillStyle = '#26272c'; g.fillRect(tx, 214, 150, 10);
    g.fillStyle = '#c9a24a'; g.fillRect(tx + 6, 230, 138, 2); g.fillRect(tx + 6, 282, 138, 2);
    text(g, 'I. C. R. R.', tx + 75, 256, 15, '#d8b45a', 'center', 700, 'serif');
    g.fillStyle = '#111'; for (const wx of [tx + 30, tx + 120]) { g.beginPath(); g.arc(wx, ry - 18, 18, 0, TAU); g.fill(); g.fillStyle = '#7a1f17'; g.beginPath(); g.arc(wx, ry - 18, 13, 0, TAU); g.fill(); g.fillStyle = '#111'; }
    g.fillStyle = '#121212'; g.fillRect(tx - 10, 278, 14, 6);
    // running board / frame
    g.fillStyle = '#141416'; g.fillRect(232, 262, 500, 10);
    // pilot (cowcatcher)
    g.fillStyle = '#7a1f17'; g.beginPath(); g.moveTo(232, 262); g.lineTo(196, ry - 4); g.lineTo(250, ry - 4); g.lineTo(250, 262); g.fill();
    g.strokeStyle = '#2a0f0b'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(236 + i * 3, 266); g.lineTo(204 + i * 10, ry - 5); g.stroke(); }
    // boiler with sheen
    const bo = g.createLinearGradient(0, 196, 0, 262); bo.addColorStop(0, '#3a3b42'); bo.addColorStop(0.25, '#6c6f78'); bo.addColorStop(0.45, '#25262b'); bo.addColorStop(1, '#0f1012');
    g.fillStyle = bo; roundRect(g, 250, 198, 360, 64, 30); g.fill();
    // smokebox front + door
    g.fillStyle = '#1a1a1d'; g.fillRect(250, 200, 50, 62); g.fillStyle = '#2b2b30'; g.beginPath(); g.ellipse(252, 231, 8, 30, 0, 0, TAU); g.fill();
    // brass boiler bands
    g.fillStyle = brassGrad(g, 0, 198, 0, 262); for (const bx of [330, 410, 490, 570]) g.fillRect(bx, 199, 4, 62);
    // headlamp
    g.fillStyle = '#1b1b1e'; g.fillRect(256, 168, 30, 26); g.fillStyle = brassGrad(g, 256, 168, 286, 194); g.fillRect(254, 166, 34, 4);
    g.fillStyle = running ? '#fff6c8' : '#9e9a88'; g.beginPath(); g.arc(258, 181, 9, 0, TAU); g.fill();
    if (running) { const hb = g.createRadialGradient(250, 181, 4, 180, 190, 140); hb.addColorStop(0, 'rgba(255,245,200,.55)'); hb.addColorStop(1, 'rgba(255,245,200,0)'); g.fillStyle = hb; g.beginPath(); g.moveTo(252, 172); g.lineTo(64, 120); g.lineTo(64, 260); g.lineTo(252, 190); g.fill(); }
    // diamond smokestack
    g.fillStyle = '#18181b'; g.beginPath(); g.moveTo(312, 200); g.lineTo(318, 166); g.lineTo(300, 140); g.lineTo(352, 140); g.lineTo(334, 166); g.lineTo(340, 200); g.fill();
    g.fillStyle = brassGrad(g, 300, 136, 352, 142); g.fillRect(298, 136, 56, 5);
    // steam dome, bell, sand dome, whistle
    g.fillStyle = brassGrad(g, 400, 176, 440, 200); roundRect(g, 404, 178, 34, 24, 12); g.fill();
    const bellSwing = running ? Math.sin(t * 6) * 0.3 : 0;
    g.save(); g.translate(484, 186); g.rotate(bellSwing); g.fillStyle = brassGrad(g, -10, -10, 10, 10); g.beginPath(); g.moveTo(-9, 10); g.quadraticCurveTo(-8, -6, 0, -8); g.quadraticCurveTo(8, -6, 9, 10); g.fill(); g.restore();
    g.fillStyle = '#1a1a1d'; g.fillRect(480, 192, 8, 8);
    g.fillStyle = brassGrad(g, 530, 180, 560, 200); roundRect(g, 532, 182, 28, 20, 10); g.fill();
    // cab
    g.fillStyle = '#7a1f17'; g.fillRect(604, 166, 118, 104);
    g.fillStyle = '#5c160f'; g.fillRect(598, 158, 132, 12);
    g.fillStyle = '#1a0d08'; roundRect(g, 618, 178, 44, 40, 4); g.fill();   // window
    g.fillStyle = brassGrad(g, 618, 178, 662, 218); g.fillRect(616, 176, 48, 3);
    text(g, '382', 690, 242, 22, '#f0cf78', 'center', 800, 'serif');
    // Casey in the cab window: striped cap, red bandana; waves when it runs
    const wave = running ? Math.sin(t * 5) * 0.6 : 0;
    g.fillStyle = '#e0b48f'; g.beginPath(); g.arc(640, 200, 11, 0, TAU); g.fill();
    g.fillStyle = '#3b5f9b'; g.beginPath(); g.ellipse(640, 191, 13, 6, 0, Math.PI, 0); g.fill();
    g.strokeStyle = '#e9eef5'; g.lineWidth = 1.2; for (let i = -10; i <= 10; i += 4) { g.beginPath(); g.moveTo(640 + i, 186); g.lineTo(640 + i, 191); g.stroke(); }
    g.fillStyle = '#2e4b80'; g.fillRect(626, 190, 22, 3);
    g.fillStyle = '#222'; g.fillRect(634, 198, 2, 2); g.fillRect(643, 198, 2, 2);
    g.fillStyle = '#b82a22'; g.beginPath(); g.moveTo(630, 209); g.lineTo(650, 209); g.lineTo(640, 217); g.fill();
    g.save(); g.translate(628, 212); g.rotate(-1.9 + wave); g.strokeStyle = '#2f3d5a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(18, 0); g.stroke(); g.fillStyle = '#e0b48f'; g.beginPath(); g.arc(20, 0, 4, 0, TAU); g.fill(); g.restore();
    // smoke when running
    if (running) for (let i = 0; i < 6; i++) {
      const p = (t * 0.7 + i / 6) % 1; g.fillStyle = `rgba(235,232,226,${0.55 * (1 - p)})`; g.beginPath(); g.arc(326 + p * 140 + Math.sin(p * 6 + i) * 6, 132 - p * 90, 8 + p * 26, 0, TAU); g.fill();
    }
    // pony + trailing wheels
    this.wheel(g, 300, ry - 24, 24, m.theta * CJ.R / 24, 8);
    this.wheel(g, 672, ry - 26, 26, m.theta * CJ.R / 26, 8);
    // cylinder + crosshead guide
    g.fillStyle = '#26272b'; roundRect(g, 314, 240, 60, 34, 6); g.fill(); g.fillStyle = brassGrad(g, 314, 240, 374, 274); g.fillRect(312, 238, 4, 38); g.fillRect(372, 238, 4, 38);
    // drivers
    this.wheel(g, CJ.x1, CJ.cy, CJ.R, m.theta + m.delta, 14, true, 'front');
    this.wheel(g, CJ.x2, CJ.cy, CJ.R, m.theta, 14, true, 'rear');
    // main rod from crosshead to rear crankpin (visual only)
    const chx = 380 + (p2[0] - CJ.x2) * 0.9;
    g.strokeStyle = steelGrad(g, 0, 250, 0, 262); g.lineWidth = 6; g.beginPath(); g.moveTo(374, 257); g.lineTo(chx, 257); g.stroke();
    // side rod
    if (m.rodOn) {
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      let ex = p1[0] + ux * CJ.L, ey = p1[1] + uy * CJ.L;
      if (this.jiggle > 0) { ex += (Math.random() - 0.5) * 3; ey += (Math.random() - 0.5) * 2; }
      this.drawRod(g, p1[0], p1[1], ex, ey, this.flash > 0);
      // rear eye shows the pin inside the bushing (gap exaggerated so you can see play)
      this.drawEye(g, ex, ey, p2, m.eye, 1.6);
      if (m.keeper === 'pin') this.drawKeeper(g, p2[0], p2[1]);
    } else {
      // bare pins
      for (const p of [p1, p2]) { g.fillStyle = steelGrad(g, p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4); g.beginPath(); g.arc(p[0], p[1], 5, 0, TAU); g.fill(); }
      // quartering guide: dashed line pin-to-pin, green when level
      const ok = this.quartered();
      g.strokeStyle = ok ? '#79e07a' : '#f0b24a'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke(); g.setLineDash([]);
      if (!this.simple) text(g, ok ? 'IN QUARTER' : 'OUT OF STEP', (p1[0] + p2[0]) / 2, Math.min(p1[1], p2[1]) - 14, 13, ok ? '#79e07a' : '#f0b24a', 'center', 800);
    }
  },
  wheel(g, x, y, R, a, spokes, driver, which) {
    g.fillStyle = '#0d0d0f'; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();                         // tyre
    g.fillStyle = steelGrad(g, x - R, y - R, x + R, y + R); g.beginPath(); g.arc(x, y, R - 1, 0, TAU); g.fill();
    g.fillStyle = '#8f2318'; g.beginPath(); g.arc(x, y, R - 6, 0, TAU); g.fill();                        // red wheel centre
    g.strokeStyle = '#6e1a12'; g.lineWidth = Math.max(2, R * 0.09);
    for (let i = 0; i < spokes; i++) { const q = a + i / spokes * TAU; g.beginPath(); g.moveTo(x + Math.cos(q) * R * 0.18, y + Math.sin(q) * R * 0.18); g.lineTo(x + Math.cos(q) * (R - 7), y + Math.sin(q) * (R - 7)); g.stroke(); }
    g.strokeStyle = '#b8352a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R - 7, 0, TAU); g.stroke();
    g.fillStyle = '#5a140e'; g.beginPath(); g.arc(x, y, R * 0.2, 0, TAU); g.fill();
    g.fillStyle = brassGrad(g, x - 5, y - 5, x + 5, y + 5); g.beginPath(); g.arc(x, y, R * 0.1, 0, TAU); g.fill();
    if (driver) {
      // counterweight opposite the crankpin
      g.fillStyle = '#5a140e'; g.beginPath(); g.arc(x, y, R - 9, a + Math.PI - 0.7, a + Math.PI + 0.7); g.arc(x, y, R * 0.3, a + Math.PI + 0.7, a + Math.PI - 0.7, true); g.fill();
      // crank boss
      g.fillStyle = '#7a1d14'; g.beginPath(); g.arc(x + Math.cos(a) * CJ.r, y + Math.sin(a) * CJ.r, 9, 0, TAU); g.fill();
      // white index mark on the rim at the crank angle (used for quartering)
      g.fillStyle = '#f2efe4'; g.beginPath(); g.arc(x + Math.cos(a) * (R - 3), y + Math.sin(a) * (R - 3), 2.6, 0, TAU); g.fill();
      // chalk marks where it bound (rear driver)
      if (which === 'rear') { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5; for (const mk of this.m.marks) { const q = a - this.m.theta + mk; g.beginPath(); g.moveTo(x + Math.cos(q) * (R + 1), y + Math.sin(q) * (R + 1)); g.lineTo(x + Math.cos(q) * (R - 9), y + Math.sin(q) * (R - 9)); g.stroke(); } }
      if (which === 'front' && !this.m.rodOn) { // shows it's loose/turnable
        g.strokeStyle = `rgba(255,236,190,${0.3 + 0.2 * Math.sin(this.t * 3)})`; g.lineWidth = 2; g.setLineDash([5, 6]); g.beginPath(); g.arc(x, y, R + 7, 0, TAU); g.stroke(); g.setLineDash([]);
      }
    }
  },
  drawRod(g, x1, y1, x2, y2, hot) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    g.save(); g.translate(x1, y1); g.rotate(ang);
    g.fillStyle = 'rgba(0,0,0,.35)'; roundRect(g, -10, -4, len + 20, 13, 6); g.fill();
    g.fillStyle = steelGrad(g, 0, -6, 0, 6); roundRect(g, -12, -6, len + 24, 12, 6); g.fill();
    g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.arc(len, 0, 12, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(8, -5, len - 16, 2);
    if (hot) { g.fillStyle = `rgba(255,70,40,${0.5 * this.flash / 0.35 + 0.2})`; roundRect(g, -12, -6, len + 24, 12, 6); g.fill(); }
    // front eye with pin
    g.fillStyle = '#2a2a2e'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill(); g.fillStyle = steelGrad(g, -4, -4, 4, 4); g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.fill();
    g.restore();
  },
  drawEye(g, ex, ey, pin, eye, k) {
    // bushing ring + bore
    const bore = 5 + (eye ? CJ.clear[eye] : 0) * k * 0.5;
    g.fillStyle = '#1a1a1d'; g.beginPath(); g.arc(ex, ey, 9, 0, TAU); g.fill();
    if (eye) { g.fillStyle = eye === 'worn' ? '#8a6a2a' : brassGrad(g, ex - 8, ey - 8, ex + 8, ey + 8); g.beginPath(); if (eye === 'worn') g.ellipse(ex, ey, 9, 8, 0, 0, TAU); else g.arc(ex, ey, 9, 0, TAU); g.fill();
      g.fillStyle = '#0b0b0c'; g.beginPath(); if (eye === 'worn') g.ellipse(ex, ey, bore + 1.5, bore - 0.5, 0.3, 0, TAU); else g.arc(ex, ey, bore, 0, TAU); g.fill(); }
    // pin (clamped inside bore so play is visible)
    let px = pin[0] - ex, py = pin[1] - ey; const d = Math.hypot(px, py), lim = Math.max(0, bore - 4.5);
    if (d > lim && d > 0) { px *= lim / d; py *= lim / d; }
    g.fillStyle = steelGrad(g, ex + px - 4, ey + py - 4, ex + px + 4, ey + py + 4); g.beginPath(); g.arc(ex + px, ey + py, 4.5, 0, TAU); g.fill();
  },
  drawKeeper(g, x, y) {
    g.fillStyle = brassGrad(g, x - 6, y - 6, x + 6, y + 6); g.beginPath(); g.arc(x, y, 6.5, 0, TAU); g.fill();
    g.strokeStyle = '#5a3d0e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x - 2, y); g.stroke();
    g.fillStyle = '#3a2808'; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
    if (!this.m.touched || this.stage() === 'open') { g.strokeStyle = `rgba(255,236,190,${0.4 + 0.3 * Math.sin(this.t * 4)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 12, 0, TAU); g.stroke(); }
  },
  drawTray(g) {
    const m = this.m, T = CJ.tray;
    // green baize bench mat in front of the case
    const x = 40, y = 418, w = 720, h = 112;
    g.fillStyle = 'rgba(0,0,0,.4)'; roundRect(g, x + 3, y + 5, w, h, 10); g.fill();
    const felt = g.createLinearGradient(0, y, 0, y + h); felt.addColorStop(0, '#2f4a37'); felt.addColorStop(1, '#22372a');
    g.fillStyle = felt; roundRect(g, x, y, w, h, 10); g.fill();
    g.save(); roundRect(g, x, y, w, h, 10); g.clip(); const R = rng(9); g.fillStyle = 'rgba(255,255,255,.03)'; for (let i = 0; i < 900; i++) g.fillRect(x + R() * w, y + R() * h, 1, 1); g.restore();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; roundRect(g, x, y, w, h, 10); g.stroke();
    text(g, 'BENCH', x + 14, y + 14, 11, 'rgba(230,220,190,.45)', 'left', 800);
    // rod on the bench
    if (!m.rodOn) {
      this.drawRod(g, T.rodX, T.rodY, T.rodX + CJ.L, T.rodY, false);
      const ex = T.rodX + CJ.L, ey = T.rodY;
      this.drawEye(g, ex, ey, [ex, ey + 1], m.eye, 1);
      // magnifier: bore vs a gauge pin, shows the play plainly
      const lx = 300, ly = 470, lr = 38;
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(lx + 2, ly + 3, lr + 5, 0, TAU); g.fill();
      g.fillStyle = '#f3efe4'; g.beginPath(); g.arc(lx, ly, lr, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(lx, ly, lr - 1, 0, TAU); g.clip();
      g.fillStyle = '#9aa0a6'; g.beginPath(); g.arc(lx, ly, lr - 2, 0, TAU); g.fill();   // rod steel
      if (m.eye) {
        const ob = 26, gap = CJ.clear[m.eye] * 2.2;
        g.fillStyle = m.eye === 'worn' ? '#8f6e2d' : brassGrad(g, lx - ob, ly - ob, lx + ob, ly + ob);
        g.beginPath(); if (m.eye === 'worn') g.ellipse(lx, ly, ob, ob - 2, 0, 0, TAU); else g.arc(lx, ly, ob, 0, TAU); g.fill();
        const pinR = 13, boreR = pinR + gap;
        g.fillStyle = '#15120e'; g.beginPath(); if (m.eye === 'worn') g.ellipse(lx + 2, ly, boreR + 4, boreR - 2, 0.4, 0, TAU); else g.arc(lx, ly, boreR, 0, TAU); g.fill();
        g.fillStyle = 'rgba(200,205,210,.55)'; g.setLineDash([3, 3]); g.strokeStyle = 'rgba(230,235,240,.8)'; g.lineWidth = 1.2; g.beginPath(); g.arc(lx, ly, pinR, 0, TAU); g.stroke(); g.setLineDash([]);
      } else {
        g.fillStyle = '#15120e'; g.beginPath(); g.arc(lx, ly, 26, 0, TAU); g.fill();
      }
      g.restore();
      g.strokeStyle = brassGrad(g, lx - lr, ly - lr, lx + lr, ly + lr); g.lineWidth = 4; g.beginPath(); g.arc(lx, ly, lr, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3; g.beginPath(); g.arc(lx, ly, lr - 6, 3.6, 4.6); g.stroke();
      text(g, m.eye ? (m.eye === 'worn' ? 'worn oval' : CJ.bushings[m.eye].label) : 'empty eye', lx, ly + lr + 11, 12, 'rgba(240,230,205,.8)', 'center', 700);
      g.strokeStyle = 'rgba(240,230,205,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(ex + 10, ey); g.lineTo(lx - lr, ly); g.stroke();
    } else {
      text(g, 'rod rests here', T.rodX + CJ.L / 2, T.rodY, 13, 'rgba(230,220,190,.3)', 'center', 600);
    }
    // bushing dish
    const dx = T.dish.x, dy = T.dish.y;
    g.fillStyle = '#6f6a62'; g.beginPath(); g.ellipse(dx, dy + 6, 86, 34, 0, 0, TAU); g.fill();
    g.fillStyle = '#8c867c'; g.beginPath(); g.ellipse(dx, dy + 3, 80, 29, 0, 0, TAU); g.fill();
    const order = ['thin', 'std', 'heavy'];
    for (let i = 0; i < 3; i++) {
      const k = order[i]; if (!m.dish.includes(k)) continue;
      let [bx, by] = this.dishPos(i);
      if (this.drag && this.drag.h.type === 'bushing' && this.drag.h.kind === k && this.drag.moved) { bx = this.drag.x; by = this.drag.y - 20; }
      this.drawBushing(g, bx, by, k);
      text(g, this.simple ? 'new bushing' : CJ.bushings[k].label, this.dishPos(i)[0], dy + 30, 12, 'rgba(250,245,230,.9)', 'center', 700);
    }
    // keeper spot
    const kx = T.keeper.x, ky = T.keeper.y;
    g.strokeStyle = 'rgba(230,220,190,.25)'; g.setLineDash([3, 4]); g.beginPath(); g.arc(kx, ky, 18, 0, TAU); g.stroke(); g.setLineDash([]);
    if (m.keeper === 'tray') { this.drawKeeperBig(g, kx, ky); text(g, 'keeper', kx, ky + 28, 11, 'rgba(250,245,230,.85)', 'center', 700); }
    // scrap tin with the worn bushing once pressed out
    if (m.eye !== 'worn' && (m.touched && (!m.rodOn || m.eye !== 'worn'))) {
      const sx = T.scrap.x + 30, sy = T.scrap.y;
      g.fillStyle = '#4b4741'; g.beginPath(); g.ellipse(sx, sy, 22, 9, 0, 0, TAU); g.fill();
      if (m.eye !== 'worn') { g.fillStyle = '#7a5c22'; g.beginPath(); g.ellipse(sx, sy - 2, 7, 6, 0, 0, TAU); g.fill(); g.fillStyle = '#211a0d'; g.beginPath(); g.ellipse(sx + 1, sy - 2, 4, 2.6, 0.4, 0, TAU); g.fill(); }
    }
  },
  drawBushing(g, x, y, k) {
    const wall = CJ.bushings[k].wall, R = 9 + wall;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + 2, y + 5, R, R * 0.55, 0, 0, TAU); g.fill();
    g.fillStyle = '#7a5a1c'; g.fillRect(x - R, y - 3, R * 2, 7);
    g.fillStyle = brassGrad(g, x - R, y - R, x + R, y + R); g.beginPath(); g.ellipse(x, y - 3, R, R * 0.55, 0, 0, TAU); g.fill();
    g.fillStyle = '#2a1e08'; g.beginPath(); g.ellipse(x, y - 3, 9, 9 * 0.55, 0, 0, TAU); g.fill();
  },
  drawKeeperBig(g, x, y) {
    g.fillStyle = brassGrad(g, x - 10, y - 10, x + 10, y + 10); g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fill();
    g.fillStyle = '#2a1e08'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
    g.strokeStyle = '#2a1e08'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 4, y); g.lineTo(x + 10, y); g.stroke();
    const a = ((this.m.theta % TAU) + TAU) % TAU;
    if (this.m.rodOn && Math.abs(wrapAngle(a - Math.PI / 2)) < 0.2) { g.strokeStyle = `rgba(120,230,120,${0.6 + 0.4 * Math.sin(this.t * 8)})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 15, 0, TAU); g.stroke(); }
  },
  glow(g, x, y, r) {
    const a = 0.45 + 0.35 * Math.sin(this.t * 4);
    g.strokeStyle = `rgba(255,226,140,${a})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.strokeStyle = `rgba(255,226,140,${a * 0.4})`; g.lineWidth = 8; g.beginPath(); g.arc(x, y, r + 5, 0, TAU); g.stroke();
  },
  drawTargets(g) {
    const st = this.sstep(), [p1, p2] = this.pins();
    if (st === 'turn' && !this.autoTurn) { this.glow(g, CJ.crank.x, CJ.crank.y, CJ.crank.r + 10); this.pointerHint(g, CJ.crank.x - 70, CJ.crank.y - 40, 'Turn'); }
    if (st === 'lift') { const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2; this.glow(g, mx, my, 40); this.pointerHint(g, mx, my - 64, 'Tap the rod'); }
    if (st === 'fit') { const [bx, by] = this.dishPos(1); this.glow(g, bx, by - 3, 28); this.pointerHint(g, bx, by - 50, 'Tap'); }
  },
  pointerHint(g, x, y, s) {
    const bob = Math.sin(this.t * 4) * 3;
    g.font = '800 16px system-ui'; const w = g.measureText(s).width + 24;
    g.fillStyle = 'rgba(255,226,140,.95)'; roundRect(g, x - w / 2, y - 14 + bob, w, 28, 14); g.fill();
    g.beginPath(); g.moveTo(x - 6, y + 13 + bob); g.lineTo(x + 6, y + 13 + bob); g.lineTo(x, y + 21 + bob); g.fill();
    text(g, s, x, y + bob + 1, 16, '#3a2a10', 'center', 800);
  },
  drawCard(g) {
    // the payoff: a warm museum label for the piece, over the bench
    const x = 40, y = 414, w = 720, h = 118;
    g.fillStyle = 'rgba(0,0,0,.45)'; roundRect(g, x + 3, y + 5, w, h, 12); g.fill();
    g.fillStyle = '#f5edda'; roundRect(g, x, y, w, h, 12); g.fill();
    g.strokeStyle = brassGrad(g, x, y, x + w, y + h); g.lineWidth = 3; roundRect(g, x + 4, y + 4, w - 8, h - 8, 9); g.stroke();
    text(g, 'Casey Jones', x + 24, y + 30, 28, '#2a1d10', 'left', 700, 'serif');
    text(g, 'Baranger Studios \u00b7 Model M-136 \u00b7 1947', x + 200, y + 31, 15, '#7a5a2a', 'left', 700);
    text(g, 'Made in Pasadena to bring a jeweler\u2019s window to life.', x + 24, y + 62, 17, '#3b2c1a', 'left', 600);
    text(g, 'Running again in the Pollack collection, one of more than 140 Barangers.', x + 24, y + 88, 17, '#3b2c1a', 'left', 600);
  },
  drawUI(g) {
    const s = this.stage();
    this.buttons = [];
    if (this.simple && !this.done) this.drawTargets(g);
    if (this.simple && this.done && (this.celebrate > 1.2 || !this.celebrate)) this.drawCard(g);
    // right-hand controls
    const bx = 776, bw = 156;
    const btn = (label, y, h, fn, style = 'plain', on = false) => {
      this.buttons.push({ x: bx, y, w: bw, h, fn });
      g.fillStyle = 'rgba(0,0,0,.35)'; roundRect(g, bx + 2, y + 3, bw, h, 12); g.fill();
      g.fillStyle = style === 'go' ? (on ? '#7a2b20' : '#3f6b3f') : 'rgba(58,48,36,.95)'; roundRect(g, bx, y, bw, h, 12); g.fill();
      g.strokeStyle = 'rgba(255,240,210,.25)'; g.lineWidth = 1.5; roundRect(g, bx, y, bw, h, 12); g.stroke();
      text(g, label, bx + bw / 2, y + h / 2 + 1, 19, '#f7efdf', 'center', 800);
    };
    btn(this.motor ? 'Stop' : 'Run', 424, 56, () => this.toggleMotor(), 'go', this.motor);
    if (this.simple && this.sstep() === 'run' && !this.motor) { const a = 0.5 + 0.4 * Math.sin(this.t * 4); g.strokeStyle = `rgba(255,226,140,${a})`; g.lineWidth = 4; roundRect(g, bx - 4, 420, bw + 8, 64, 15); g.stroke(); }
    if (!this.simple) btn('Hint', 488, 42, () => this.nextHint());
    else if (this.done) btn('Back to collection', 488, 42, () => Game.backToGallery());
    // status tag at the top
    const st = this.statusLine();
    g.font = '700 19px "Atkinson Hyperlegible", system-ui, sans-serif';
    const tw = Math.min(640, g.measureText(st).width + 36);
    g.fillStyle = 'rgba(244,236,218,.95)'; roundRect(g, 480 - tw / 2, 22, tw, 34, 17); g.fill();
    text(g, st, 480, 40, 19, '#2a2118', 'center', 700);
    // hint bubble
    if (this.hintText && this.hintT > 0) {
      this.hintT -= 1 / 60;
      g.font = '600 17px "Atkinson Hyperlegible", system-ui, sans-serif';
      const hw = Math.min(700, g.measureText(this.hintText).width + 40);
      g.fillStyle = 'rgba(46,74,55,.96)'; roundRect(g, 480 - hw / 2, 64, hw, 32, 16); g.fill();
      text(g, this.hintText, 480, 81, 17, '#eaf3e6', 'center', 600);
    }
    // Michael's line (subtitle)
    if (this.line) {
      const a = Math.min(1, this.lineT * 2);
      g.globalAlpha = a; g.font = 'italic 600 19px "Atkinson Hyperlegible", system-ui, sans-serif';
      const lw = g.measureText(this.line).width + 40;
      g.fillStyle = 'rgba(15,12,9,.82)'; roundRect(g, 480 - lw / 2, 296, lw, 34, 8); g.fill();
      g.font = 'italic 600 19px "Atkinson Hyperlegible", system-ui, sans-serif'; g.fillStyle = '#f4e8cf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('“' + this.line + '”', 480, 314);
      g.globalAlpha = 1;
    }
    // finished: offer the way back, plus replay
    if (this.done && this.celebrate > 1.5 || (this.done && !this.celebrate && !this.replay)) {
      // small replay chip
      this.buttons.push({ x: 48, y: 352, w: 150, h: 38, fn: () => this.replayRepair() });
      g.fillStyle = 'rgba(70,56,40,.95)'; roundRect(g, 48, 352, 150, 38, 12); g.fill();
      text(g, 'Repair again', 123, 372, 16, '#e9dcc0', 'center', 700);
    }
  },
};
function crossed(a, b, offset, period) { return Math.floor((a - offset) / period) !== Math.floor((b - offset) / period); }
function distToSeg(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }
const easeOut = t => 1 - (1 - t) ** 3;
