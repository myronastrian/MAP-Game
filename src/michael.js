// Opening Rounds — Michael: a projected 3D skeleton so all eight directions and the turns between them are continuous.
'use strict';
const Michael = {
  x: 12, y: 15.6, yaw: -Math.PI / 2,  // facing north (into the room)
  vx: 0, vy: 0, speed: 0,
  phase: 0, moving: false,
  r: 0.27,                // collision radius (m)
  STEP: 0.58,             // one footfall every 0.58 m
  WALK: 1.35,             // m/s
  path: null, onArrive: null, faceOnArrive: null,
  palette: { coat: '#2f3a55', coatHi: '#46567a', coatLo: '#1e2639', shirt: '#dfe7ef', tie: '#7a2b2b', pants: '#9d8c6c', pantsLo: '#7b6c50', shoe: '#3a2a20', skin: '#e0b48f', skinLo: '#c4936e', hair: '#d9d6cf', glasses: '#2c2c2c' },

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
  draw(g, cam) {
    const P = this.palette;
    const ox = this.x * PX - cam.x, oy = this.y * PX * DEPTH - cam.y;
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
    g.save();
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
        g.strokeStyle = P.tie; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy + 1); g.lineTo(cx, cy + 13); g.stroke();
        g.fillStyle = 'rgba(220,210,180,.8)'; g.fillRect(cx + w * 0.3, cy + 14, 1.2, 1.2);   // button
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
      g.fillStyle = P.skin; g.beginPath(); g.ellipse(h[0], h[1], hw, hh, 0, 0, TAU); g.fill();
      // hair: white/grey, receding; covers the back of the head when facing away
      g.fillStyle = P.hair;
      if (fy < -0.2) { g.beginPath(); g.ellipse(h[0], h[1] - 0.5, hw + 0.4, hh, 0, 0, TAU); g.fill(); }
      else {
        g.beginPath(); g.ellipse(h[0] - fx * 2.2, h[1] - 2.5, hw * (1 - Math.abs(fx) * 0.25) + 0.4, hh * 0.6, 0, Math.PI * 1.05, Math.PI * 1.95); g.fill();
        // side hair over the far ear
        g.beginPath(); g.ellipse(h[0] - fx * 3.8, h[1] - 0.5, 2.2, 4, 0, 0, TAU); g.fill();
        // face features offset by facing
        const ex = h[0] + fx * 2.4, ey = h[1] - 0.2;
        g.strokeStyle = P.glasses; g.lineWidth = 0.9;
        const spread = 2.3 * Math.max(0.25, fy);
        if (fy > -0.2) {
          g.beginPath(); g.ellipse(ex - spread, ey, 1.6, 1.2, 0, 0, TAU); g.stroke();
          if (fy > 0.2) { g.beginPath(); g.ellipse(ex + spread, ey, 1.6, 1.2, 0, 0, TAU); g.stroke(); }
          g.fillStyle = '#3a2a22'; g.fillRect(ex - spread - 0.5, ey - 0.4, 1, 1); if (fy > 0.2) g.fillRect(ex + spread - 0.5, ey - 0.4, 1, 1);
          g.strokeStyle = '#a06d58'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(ex - 1.2, h[1] + 3.2); g.lineTo(ex + 1.2, h[1] + 3.2); g.stroke();
        }
        // ear
        if (Math.abs(fx) > 0.3) { g.fillStyle = P.skinLo; g.beginPath(); g.ellipse(h[0] - fx * 2.4, h[1] + 0.5, 1.3, 2, 0, 0, TAU); g.fill(); }
      }
    } };
    const L = leg(-1), R = leg(1), AL = arm(-1), AR = arm(1);
    // depth: larger world-y (toward camera) draws later
    const parts = [L, R, AL, AR, torso, head];
    torso.depth = 0; head.depth = 0.0005;
    parts.sort((a, b) => a.depth - b.depth);
    // torso/head always over the far limbs, under the near ones
    for (const pt of parts) pt.draw();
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
