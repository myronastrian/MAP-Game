// Pollack’s Treasure Hunt — six Barangers that really move, the way they do in the museum.
// Each is a 2D puppet cut from the museum's own photos (tools/build_anim.py): wheels and discs turn, riders rock and bob.
// Parts that move away from their spot sit on a cleaned-up base photo; things in front of a moving part (cupid, a flume)
// are laid back on top. All coordinates are fractions of the photo.
'use strict';
const AP = 'assets/anim/';
const ANIMS = {
  7127: { name: 'Casey Jones', tick: 2.4, sound: 'chuff', parts: [   // drivers, pilot and tender wheels roll; the stack smokes
    { type: 'spin', cx: 0.458, cy: 0.685, r: 0.064, speed: -3 },
    { type: 'spin', cx: 0.611, cy: 0.685, r: 0.064, speed: -3 },
    { type: 'spin', cx: 0.172, cy: 0.736, r: 0.024, speed: -8 },
    { type: 'spin', cx: 0.777, cy: 0.736, r: 0.033, speed: -6 },
    { type: 'spin', cx: 0.882, cy: 0.736, r: 0.033, speed: -6 },
    { type: 'smoke', cx: 0.205, cy: 0.315 },
  ] },
  7257: { name: 'Wheel Of Fortune', tick: 4, over: AP + '7257_over.webp', parts: [   // the lettered disc turns behind cupid
    { type: 'part', part: AP + '7257_p0.webp', cx: 0.49, cy: 0.341, speed: 0.8 },
  ] },
  7208: { name: 'Old Saw Mill', tick: 3, parts: [   // the engine's flywheel drives the saw by its belt
    { type: 'spin', cx: 0.217, cy: 0.604, r: 0.052, speed: 3.2 },
    { type: 'spin', cx: 0.446, cy: 0.570, r: 0.033, speed: 5 },
  ] },
  7221: { name: 'See-Saw', base: AP + '7221_base.webp', parts: [   // the couple rock up and down on the plank
    { type: 'part', part: AP + '7221_p0.webp', cx: 0.5169, cy: 0.6382, amp: 0.065, off: -0.065, freq: 0.42 },
  ] },
  7199: { name: 'Merry Go Round', base: AP + '7199_base.webp', parts: [   // the riders rise and fall on their horses
    { type: 'part', part: AP + '7199_p0.webp', cx: 0.2, cy: 0.40, bob: 0.013, freq: 0.55, ph: 0 },
    { type: 'part', part: AP + '7199_p1.webp', cx: 0.465, cy: 0.377, bob: 0.013, freq: 0.55, ph: 0.5 },
  ] },
  7235: { name: 'The Old Mill', over: AP + '7235_over.webp', parts: [   // the water wheel turns
    { type: 'part', part: AP + '7235_p0.webp', cx: 0.7783, cy: 0.6827, speed: -0.9 },
  ] },
};
const Anim = {
  has(b) { return !!ANIMS[b.id]; },
  // light-weight puppets (spin / sway / twinkle only) need nothing but the piece's own photo
  light(A) { return !A.base && !A.over && !A.atlas && A.parts.every(p => !p.part && !p.img); },
  assets(b) {
    const A = ANIMS[b.id]; if (!A) return [];
    if (this.light(A)) return ['assets/hd/' + b.id + '.webp'].concat(A.lb ? [A.lb] : []);
    if (A.atlas) return [A.atlas];   // a rigged piece: one image holds its base and every part
    const out = ['assets/hd/' + b.id + '.webp']; if (A.base) out.push(A.base); if (A.over) out.push(A.over);
    for (const p of A.parts) { if (p.part) out.push(p.part); if (p.img) out.push(p.img); }
    return out;
  },
  preload(b) { Assets.preload(this.assets(b)); },
  ready(b) { const A = ANIMS[b.id]; if (A && this.light(A)) return !!(Assets.img('assets/hd/' + b.id + '.webp') || Assets.img('assets/b/' + b.id + '.webp')); return this.assets(b).every(a => Assets.img(a)); },
  // the transform of a rigged part: its parent's motion first, then its own swing / bob / slide / turn about its pivot
  joint(g, A, k, x, y, w, h, t, on) {
    const p = A.parts[k]; if (p.parent != null) this.joint(g, A, p.parent, x, y, w, h, t, on);
    if (!on) return;
    const B = p.box, px = x + (p.px != null ? p.px : B[0] + B[2] / 2) * w, py = y + (p.py != null ? p.py : B[1] + B[3] / 2) * h, u = (t * (p.freq || 0.5) + (p.ph || 0)) * TAU;
    const ang = (p.amp ? (p.off || 0) + Math.sin(u) * p.amp : 0) + (p.speed ? t * p.speed : 0);
    const ddx = (p.slide || p.dx || 0) * w * Math.sin(u), ddy = (p.bob ? Math.sin(u + (p.bph || 0) * TAU) * p.bob : 0) * h + (p.dy || 0) * h * Math.sin(u);
    g.translate(px + ddx, py + ddy); g.rotate(ang); g.translate(-px, -py);
  },
  // draw the moving piece into the box (x, y, w, h); returns false if its photos aren't loaded yet
  draw(g, b, x, y, w, h, t, on = true) {
    const A = ANIMS[b.id]; if (!A || !this.ready(b)) return false;
    const im = Assets.img('assets/hd/' + b.id + '.webp') || Assets.img('assets/b/' + b.id + '.webp');   // coordinates are fractions, so the small photo works too (offline)
    const AT = A.atlas && Assets.img(A.atlas);
    if (AT) g.drawImage(AT, A.bsrc[0], A.bsrc[1], A.bsrc[2], A.bsrc[3], x, y, w, h); else g.drawImage(A.base ? Assets.img(A.base) : (A.lb && Assets.img(A.lb)) || im, x, y, w, h);   // lb: the photo with moving figures painted out (optional, loads after)
    for (const p of A.parts) {
      const cx = x + p.cx * w, cy = y + p.cy * h;
      let a = 0, dy = 0;
      if (on && p.speed) a = t * p.speed;
      if (on && p.amp) a = (p.off || 0) + Math.sin(t * p.freq * TAU) * p.amp;
      if (on && p.bob) dy = Math.sin((t * p.freq + (p.ph || 0)) * TAU) * p.bob * h;
      if (p.type === 'spin') {   // a round part turning in place (ry < 1: a wheel seen at an angle, turned in its own plane)
        const ry = p.ry || 1;
        g.save(); if (p.above != null) { g.beginPath(); g.rect(cx - p.r * w, cy - 2 * p.r * w, 2 * p.r * w, 2 * p.r * w + p.above * p.r * w * ry); g.clip(); }   // only the part above something in front
        if (p.below != null) { g.beginPath(); g.rect(cx - p.r * w, cy + p.below * p.r * w * ry, 2 * p.r * w, 2 * p.r * w); g.clip(); }   // only the part of a wheel under the frame
        g.beginPath(); g.ellipse(cx, cy, p.r * w, p.r * w * ry, p.tilt || 0, 0, TAU); if (p.inner) { g.moveTo(cx + p.inner * p.r * w, cy); g.ellipse(cx, cy, p.inner * p.r * w, p.inner * p.r * w * ry, p.tilt || 0, 0, TAU, true); } g.clip('evenodd');
        g.translate(cx, cy); if (p.tilt) g.rotate(p.tilt); g.scale(1, ry); g.rotate(a); g.scale(1, 1 / ry); if (p.tilt) g.rotate(-p.tilt); g.translate(-cx, -cy); g.drawImage(im, x, y, w, h); g.restore();
      } else if (p.type === 'sway') {   // a cut region of the photo rocking about a pivot, bobbing or sliding
        const px = x + p.px * w, py = y + p.py * h, u = (t * (p.freq || 0.5) + (p.ph || 0)) * TAU;
        const ang = on ? Math.sin(u) * (p.amp || 0) : 0, ddy = on ? Math.sin(u + (p.bph || 0)) * (p.bob || 0) * h : 0, ddx = on ? Math.sin(u) * (p.slide || 0) * w : 0;
        g.save(); g.translate(px + ddx, py + ddy); g.rotate(ang); g.translate(-px, -py);
        if (p.ell) { const e = p.ell, c = this.soft(p, im, w, h); g.drawImage(c, x + (e[0] - e[2]) * w, y + (e[1] - e[3]) * h, 2 * e[2] * w, 2 * e[3] * h); }
        else { g.beginPath(); p.poly.forEach((q, k) => k ? g.lineTo(x + q[0] * w, y + q[1] * h) : g.moveTo(x + q[0] * w, y + q[1] * h)); g.closePath(); g.clip(); g.drawImage(im, x, y, w, h); }
        g.restore();
      } else if (p.type === 'twinkle' && on) {   // little lights glowing on and off
        g.save(); g.globalCompositeOperation = 'lighter';
        p.pts.forEach((q, k) => { const v = 0.5 + 0.5 * Math.sin(t * (p.freq || 2) * TAU / 2 + k * 2.1), r = (p.r || 0.02) * w * (0.7 + 0.5 * v);
          const gr = g.createRadialGradient(x + q[0] * w, y + q[1] * h, 0, x + q[0] * w, y + q[1] * h, r); gr.addColorStop(0, `rgba(255,${p.col === 'red' ? 120 : 236},${p.col === 'red' ? 90 : 180},${0.55 * v})`); gr.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = gr; g.fillRect(x + q[0] * w - r, y + q[1] * h - r, 2 * r, 2 * r); });
        g.restore();
      } else if (p.type === 'scroll') {   // a painted band that rolls past behind the figures (the machine's endless backdrop)
        const S = p.src, B = p.box, bx = x + B[0] * w, by = y + B[1] * h, bw = B[2] * w, bh = B[3] * h, tw = p.tw * w;
        g.save(); roundRect(g, bx, by, bw, bh, (p.r || 0) * w); g.clip();
        const off = on ? ((t * p.v * w) % tw + tw) % tw : 0;
        for (let sx = bx - tw + off; sx < bx + bw; sx += tw) g.drawImage(AT, S[0], S[1], S[2], S[3], sx, by, tw + 0.5, bh);
        g.restore();
      } else if (p.type === 'limb') {   // a real cut-out part (an arm, a head, a whole figure) moving on its joint, carried by its parent
        const S = p.src, B = p.box;
        g.save(); this.joint(g, A, A.parts.indexOf(p), x, y, w, h, t, on); g.drawImage(AT, S[0], S[1], S[2], S[3], x + B[0] * w, y + B[1] * h, B[2] * w, B[3] * h); g.restore();
      } else if (p.type === 'part') {   // a cut-out part turning, rocking or bobbing on the base
        g.save(); g.translate(cx, cy + dy); g.rotate(a); g.translate(-cx, -cy); g.drawImage(Assets.img(p.part), x, y, w, h); g.restore();
      } else if (p.type === 'smoke' && on) {   // puffs from a smokestack
        g.save();
        for (let k = 0; k < 6; k++) {
          const u = (t * 0.7 + k / 6) % 1, sx = cx + u * w * 0.05 + Math.sin(u * 6 + k) * w * 0.01, sy = cy - u * h * 0.3, r = w * (0.015 + u * 0.05);
          g.globalAlpha = 0.5 * (1 - u) * Math.min(1, u * 6);
          const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r); gr.addColorStop(0, 'rgba(250,248,244,1)'); gr.addColorStop(1, 'rgba(230,226,220,0)'); g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill();
        }
        g.restore();
      }
    }
    if (A.over) g.drawImage(Assets.img(A.over), x, y, w, h);
    return true;
  },
  // an oval cut of the photo with a feathered edge, so a moving figure blends into the scene (cached per size)
  soft(p, im, w, h) {
    const e = p.ell, cw = Math.max(4, Math.round(2 * e[2] * w)), ch = Math.max(4, Math.round(2 * e[3] * h)), key = cw + 'x' + ch + (im.naturalWidth || im.width);
    if (p._c && p._k === key) return p._c;
    const c = p._c || document.createElement('canvas'); c.width = cw; c.height = ch; const q = c.getContext('2d'), iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    q.drawImage(im, (e[0] - e[2]) * iw, (e[1] - e[3]) * ih, 2 * e[2] * iw, 2 * e[3] * ih, 0, 0, cw, ch);
    q.globalCompositeOperation = 'destination-in'; q.setTransform(1, 0, 0, ch / cw, 0, 0);
    const gr = q.createRadialGradient(cw / 2, cw / 2, 0, cw / 2, cw / 2, cw / 2); gr.addColorStop(0, '#000'); gr.addColorStop(p.hard || 0.72, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = gr; q.fillRect(0, 0, cw, cw);
    p._c = c; p._k = key; return c;
  },
  // a little mechanical sound per piece while it runs
  sound(b, t, last) {
    const A = ANIMS[b.id]; if (!A || !Sfx.ctx || Save.data.muted) return;
    const tk = A.tick || (this.light(A) && A.parts.some(p => p.type === 'spin') ? 1.6 : 0); if (!tk) return; const k = Math.floor(t * tk), k0 = Math.floor(last * tk);
    if (k !== k0) { if (A.sound === 'chuff' && Sfx.chuff) Sfx.chuff(0.5, 0); else Sfx.nz(Sfx.now(), 0.025, { type: 'bandpass', f: 2600, q: 4, gain: 0.03 }); }
  },
};
