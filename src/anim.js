// Opening Rounds — six Barangers that really move, the way they do in the museum.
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
  assets(b) {
    const A = ANIMS[b.id]; if (!A) return [];
    const out = ['assets/hd/' + b.id + '.webp']; if (A.base) out.push(A.base); if (A.over) out.push(A.over);
    for (const p of A.parts) if (p.part) out.push(p.part);
    return out;
  },
  preload(b) { Assets.preload(this.assets(b)); },
  ready(b) { return this.assets(b).every(a => Assets.img(a)); },
  // draw the moving piece into the box (x, y, w, h); returns false if its photos aren't loaded yet
  draw(g, b, x, y, w, h, t, on = true) {
    const A = ANIMS[b.id]; if (!A || !this.ready(b)) return false;
    const im = Assets.img('assets/hd/' + b.id + '.webp');
    g.drawImage(A.base ? Assets.img(A.base) : im, x, y, w, h);
    for (const p of A.parts) {
      const cx = x + p.cx * w, cy = y + p.cy * h;
      let a = 0, dy = 0;
      if (on && p.speed) a = t * p.speed;
      if (on && p.amp) a = (p.off || 0) + Math.sin(t * p.freq * TAU) * p.amp;
      if (on && p.bob) dy = Math.sin((t * p.freq + (p.ph || 0)) * TAU) * p.bob * h;
      if (p.type === 'spin') {   // a round part turning in place
        g.save(); g.beginPath(); g.arc(cx, cy, p.r * w, 0, TAU); g.clip();
        g.translate(cx, cy); g.rotate(a); g.translate(-cx, -cy); g.drawImage(im, x, y, w, h); g.restore();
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
  // a little mechanical sound per piece while it runs
  sound(b, t, last) {
    const A = ANIMS[b.id]; if (!A || !A.tick || !Sfx.ctx || Save.data.muted) return;
    const k = Math.floor(t * A.tick), k0 = Math.floor(last * A.tick);
    if (k !== k0) { if (A.sound === 'chuff' && Sfx.chuff) Sfx.chuff(0.5, 0); else Sfx.nz(Sfx.now(), 0.025, { type: 'bandpass', f: 2600, q: 4, gain: 0.03 }); }
  },
};
