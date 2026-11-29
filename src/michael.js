// Opening Rounds — Michael: a projected 3D skeleton so all eight directions and the turns between them are continuous.
'use strict';
const Michael = {
  x: 12, y: 15.6, yaw: -Math.PI / 2,  // facing north (into the room)
  vx: 0, vy: 0, speed: 0,
  phase: 0, moving: false,
  r: 0.27,                // collision radius (m)
  STEP: 0.58,             // one footfall every 0.58 m
  WALK: 1.75,             // m/s
  path: null, onArrive: null, faceOnArrive: null,
  // Michael's signature look, from Nick's photos: dark double-breasted suit, white shirt, red tie, wavy shoulder-length auburn hair, moustache
  palette: { coat: '#24242b', coatHi: '#40404a', coatLo: '#141418', shirt: '#f4f3ef', tie: '#c8151d', pants: '#22222a', pantsLo: '#131317', shoe: '#0e0e10', skin: '#e8b995', skinLo: '#c8916d', hair: '#7b4826', hairHi: '#a0643a', stache: '#6a3b1f' },

  // advance gait by distance actually travelled so feet never skate
  advanceGait(dist) {
    const before = this.phase;
    this.phase += dist / this.STEP * Math.PI;
    // foot contact when a foot reaches its forward extreme: phase = PI/2 (left), 3PI/2 (right)
    const k0 = Math.floor((before - Math.PI / 2) / Math.PI), k1 = Math.floor((this.phase - Math.PI / 2) / Math.PI);
    if (k1 > k0) Sfx.footstep(clamp((this.x - Game.cam.cx()) / 12, -0.6, 0.6));
    if (this.phase > TAU * 100) this.phase -= TAU * 100;
  },
  settle(dt) {
    // ease to feet-together neutral (multiple of PI) when stopped
    const target = Math.round(this.phase / Math.PI) * Math.PI;
    const d = target - this.phase;
    const step = Math.sign(d) * Math.min(Math.abs(d), dt * 7);
    this.phase += step;
  },
  turnToward(a, dt, rate = 11) {
    const d = wrapAngle(a - this.yaw);
    this.yaw = wrapAngle(this.yaw + clamp(d, -rate * dt, rate * dt));
    return Math.abs(d);
  },

  // ---------- drawing ----------
  draw(g, cam, refl) {
    const P = this.palette;
    const ox = this.x * PX - cam.x, oy = this.y * PX * DEPTH - cam.y;
    if (refl) { g.save(); g.translate(0, oy); g.scale(1, -0.75); g.translate(0, -oy); }
    const fx = Math.cos(this.yaw), fy = Math.sin(this.yaw);   // forward (world)
    const rx = -fy, ry = fx;                                    // right (world)
    const amp = this.moving ? 1 : clamp(Math.abs(Math.sin(this.phase)) * 1.2, 0, 1);
    const p = this.phase;
    const stride = 0.27 * amp;                                  // half step length (m)
    const bob = this.moving ? 0.022 * Math.cos(2 * p) : 0;
    const sway = this.moving ? 0.022 * Math.sin(p) : 0;
    // world-space point from local (u right, f forward, z up)
    const W = (u, f, z) => [ox + (u * rx + f * fx) * PX, oy + (u * ry + f * fy) * PX * DEPTH - z * HT, u * ry + f * fy];

    // shadow (contact + soft)
    g.save(); if (refl) g.globalAlpha = 0;
    g.fillStyle = 'rgba(40,30,20,.28)'; g.beginPath(); g.ellipse(ox, oy, 0.36 * PX, 0.22 * PX * DEPTH, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(30,20,10,.25)'; g.beginPath(); g.ellipse(ox, oy, 0.22 * PX, 0.13 * PX * DEPTH, 0, 0, TAU); g.fill();
    g.restore();

    const leg = (side) => {           // side: -1 left, +1 right
      const ph = side < 0 ? p : p + Math.PI;
      const f = stride * Math.sin(ph);
      const lift = this.moving ? Math.max(0, Math.cos(ph)) * 0.09 : 0;   // swing leg lifts while passing
      const hip = W(side * 0.1 + sway, 0, 0.93 + bob);
      const foot = W(side * 0.11, f, 0.06 + lift);
      const knee = W(side * 0.105 + sway * 0.5, f * 0.5 + 0.05 + lift * 0.6, 0.5 + lift * 0.7 + bob * 0.5);
      const toe = W(side * 0.11, f + 0.12, 0.03 + lift * 0.6);
      return { depth: (hip[2] + foot[2]) / 2, draw: () => {
        limb(g, hip, knee, 6.4, P.pants, P.pantsLo); limb(g, knee, foot, 5.6, P.pants, P.pantsLo);
        g.strokeStyle = P.shoe; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(foot[0], foot[1]); g.lineTo(toe[0], toe[1]); g.stroke();
      } };
    };
    const arm = (side) => {
      const ph = side < 0 ? p : p + Math.PI;
      const f = -stride * 0.75 * Math.sin(ph);                       // opposite arm swings with opposite leg
      const sh = W(side * 0.22 + sway * 0.6, 0, 1.43 + bob);
      const el = W(side * 0.25 + sway * 0.6, f * 0.45 - 0.02, 1.15 + bob);
      const ha = W(side * 0.24 + sway * 0.6, f + 0.06, 0.88 + bob + Math.abs(f) * 0.25);
      return { depth: sh[2] + 0.001, draw: () => {
        limb(g, sh, el, 5.6, P.coat, P.coatLo); limb(g, el, ha, 5, P.coat, P.coatLo);
        g.fillStyle = P.skin; g.beginPath(); g.arc(ha[0], ha[1] + 1, 2.8, 0, TAU); g.fill();
      } };
    };
    const torso = { depth: 0, draw: () => {
      const sL = W(-0.22 + sway * 0.6, 0, 1.45 + bob), sR = W(0.22 + sway * 0.6, 0, 1.45 + bob);
      const hL = W(-0.16 + sway, 0, 0.9 + bob), hR = W(0.16 + sway, 0, 0.9 + bob);
      const wL = Math.abs(sR[0] - sL[0]), facing = fy;           // fy>0 toward camera
      // body has depth too: hull of front/back corners so the profile isn't paper-thin
      const pts = [];
      for (const f of [-0.11, 0.12]) { pts.push(W(-0.22 + sway * 0.6, f, 1.45 + bob), W(0.22 + sway * 0.6, f, 1.45 + bob), W(-0.17 + sway, f * 0.9, 0.86 + bob), W(0.17 + sway, f * 0.9, 0.86 + bob)); }
      const hull = convexHull(pts);
      g.fillStyle = P.coat; g.beginPath(); hull.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill();
      // shading by side (light from upper left)
      const gr = g.createLinearGradient(Math.min(sL[0], sR[0]), 0, Math.max(sL[0], sR[0]) + 1, 0);
      gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
      g.fillStyle = gr; g.fill();
      const cx = (sL[0] + sR[0]) / 2, cy = (sL[1] + sR[1]) / 2;
      if (facing > 0.15) {          // front: shirt V, tie, lapels
        const w = Math.max(2, wL * 0.22) * facing;
        g.fillStyle = P.shirt; g.beginPath(); g.moveTo(cx - w, cy); g.lineTo(cx + w, cy); g.lineTo(cx, cy + 12); g.closePath(); g.fill();
        g.fillStyle = P.tie; g.beginPath(); g.moveTo(cx - 1.4, cy + 1); g.lineTo(cx + 1.4, cy + 1); g.lineTo(cx + 2, cy + 12); g.lineTo(cx, cy + 14); g.lineTo(cx - 2, cy + 12); g.closePath(); g.fill();
        g.strokeStyle = P.coatHi; g.lineWidth = 0.8; g.beginPath(); g.moveTo(cx - w - 1, cy); g.lineTo(cx + 2, cy + 15); g.moveTo(cx + w + 1, cy); g.lineTo(cx + 3, cy + 13); g.stroke();   // lapels
        g.fillStyle = 'rgba(160,160,170,.9)'; for (const by of [16, 21]) { g.fillRect(cx - 4 * facing, cy + by, 1.3, 1.3); g.fillRect(cx + 4 * facing, cy + by, 1.3, 1.3); }   // double-breasted
      } else if (facing < -0.15) {  // back: collar + center seam
        g.strokeStyle = P.coatLo; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy + 3); g.lineTo(cx, cy + 20); g.stroke();
      } else {                       // profile: lapel edge toward facing direction
        g.strokeStyle = P.coatHi; g.lineWidth = 1; const s = fx > 0 ? 1 : -1;
        g.beginPath(); g.moveTo(cx + s * 3, cy + 1); g.lineTo(cx + s * 1, cy + 16); g.stroke();
      }
      // collar
      g.fillStyle = P.coatLo; g.beginPath(); g.ellipse(cx, cy, Math.max(3, wL * 0.3), 2.4, 0, 0, TAU); g.fill();
    } };
    const head = { depth: 0.0005, draw: () => {
      const n = W(sway * 0.6, 0.01, 1.5 + bob), h = W(sway * 0.6, 0.02, 1.64 + bob);
      g.fillStyle = P.skinLo; g.fillRect(n[0] - 2, n[1] - 3, 4, 4);
      const hw = 5.6, hh = 6.6;
      const hairBack = (full) => { g.fillStyle = P.hair; g.beginPath(); g.ellipse(h[0] - fx * 0.8, h[1] + 1.5, hw + 2.2, hh + 3.2, 0, 0, TAU); g.fill();
        if (full) { g.beginPath(); g.ellipse(h[0] - fx * 1.2, h[1] + 7.5, hw + 2.6, 3.4, 0, 0, TAU); g.fill(); } };
      if (fy >= -0.2) hairBack();
      g.fillStyle = P.skin; g.beginPath(); g.ellipse(h[0], h[1], hw, hh, 0, 0, TAU); g.fill();
      // hair: wavy, auburn, down to the collar all round
      if (fy < -0.2) {
        hairBack(true);
        g.strokeStyle = P.hairHi; g.lineWidth = 0.8; for (const dx of [-3, 0, 3]) { g.beginPath(); g.moveTo(h[0] + dx, h[1] - hh + 1); g.quadraticCurveTo(h[0] + dx + 2, h[1], h[0] + dx - 1, h[1] + 8); g.stroke(); }
      } else {
        // locks behind the face, then the face, then the crown and side waves over it
        g.fillStyle = P.hair;
        g.beginPath(); g.ellipse(h[0] - fx * 1.6, h[1] - 3.2, hw + 1.4, hh * 0.62, 0, Math.PI * 0.98, Math.PI * 2.02); g.fill();
        for (const sd of [-1, 1]) { if (sd * fx > 0.55) continue; g.beginPath(); g.ellipse(h[0] + sd * (hw + 0.6) - fx * 1.5, h[1] + 3, 2.3, 6.2, sd * -0.15, 0, TAU); g.fill(); }
        g.strokeStyle = P.hairHi; g.lineWidth = 0.9; g.beginPath(); g.arc(h[0] - fx * 2 - 1, h[1] - 3.5, hw * 0.7, Math.PI * 1.15, Math.PI * 1.75); g.stroke();
        // face features offset by facing
        const ex = h[0] + fx * 2.4, ey = h[1] - 0.4, spread = 2.2 * Math.max(0.25, fy);
        if (fy > -0.2) {
          g.fillStyle = '#3a2418'; g.fillRect(ex - spread - 0.6, ey - 0.5, 1.3, 1.1); if (fy > 0.2) g.fillRect(ex + spread - 0.6, ey - 0.5, 1.3, 1.1);
          g.strokeStyle = P.stache; g.lineWidth = 0.9; g.beginPath(); g.moveTo(ex - spread - 1.3, ey - 1.8); g.lineTo(ex - spread + 1, ey - 2); if (fy > 0.2) { g.moveTo(ex + spread - 1, ey - 2); g.lineTo(ex + spread + 1.3, ey - 1.8); } g.stroke();
          // moustache
          g.fillStyle = P.stache; g.beginPath(); g.ellipse(ex, h[1] + 2.9, 2.6 * Math.max(0.5, fy), 1.1, 0, 0, TAU); g.fill();
          g.fillStyle = 'rgba(150,80,60,.5)'; g.fillRect(ex - 0.9, h[1] + 4.1, 1.8, 0.6);
        }
        if (Math.abs(fx) > 0.3) { g.fillStyle = P.skinLo; g.beginPath(); g.ellipse(h[0] - fx * 2.4, h[1] + 0.5, 1.2, 1.8, 0, 0, TAU); g.fill(); }
      }
    } };
    const L = leg(-1), R = leg(1), AL = arm(-1), AR = arm(1);
    // depth: larger world-y (toward camera) draws later
    const parts = [L, R, AL, AR, torso, head];
    torso.depth = 0; head.depth = 0.0005;
    parts.sort((a, b) => a.depth - b.depth);
    // torso/head always over the far limbs, under the near ones
    for (const pt of parts) pt.draw();
    if (refl) g.restore();
  },
};
function limb(g, a, b, w, col, colLo) {
  g.lineCap = 'round';
  g.strokeStyle = colLo; g.lineWidth = w + 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  g.strokeStyle = col; g.lineWidth = w - 0.6; g.beginPath(); g.moveTo(a[0] - 0.4, a[1]); g.lineTo(b[0] - 0.4, b[1]); g.stroke();
}

function convexHull(P) {
  const p = P.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
