// Opening Rounds — the collection: every Baranger, which level wins it, what's been collected, and verified facts.
'use strict';
const EXHIBITS = BARANGERS.map(b => ({ id: 'b' + b.id, b, name: b.t, playable: b.t === 'Casey Jones' }));
const PER_LEVEL = 4;

// Facts from pollackmuseum.com and the press articles it hosts. Nothing invented.
const FACTS = [
  'Baranger Studios built these moving window displays in Pasadena, California, to help jewelers sell jewelry.',
  'Every Baranger has its own theme and story, set in motion by little motors.',
  'Look closely: the figures’ faces were modeled after Baranger employees and their families.',
  'In their day, Baranger displays were considered a technical miracle.',
  'Michael owns about 156 of the roughly 165 Barangers ever made, the most complete collection anywhere.',
  'Guinness World Records named Michael’s the largest collection of advertising statues in the world: 8,917 pieces.',
  'Michael bought his first advertising sign when he was 14.',
  'Michael got the collecting bug from his parents, Robert and Wanda, both serious collectors.',
  'The museum is a 7,000 square foot space built right into Michael’s headquarters in Mesa, Arizona.',
  'Some pieces in the Pollack Advertising Museum date all the way back to the 1700s.',
];
const factFor = b => FACTS[b.id % FACTS.length];

// The order pieces are won: a mix of themes, earliest first within each, with Casey Jones in the very first prize.
const REWARD_ORDER = (() => {
  const by = THEMES.map((_, i) => EXHIBITS.filter(e => e.b.th === i).sort((a, b) => a.b.y - b.b.y || a.b.t.localeCompare(b.b.t)));
  const out = [], casey = EXHIBITS.find(e => e.playable);
  if (casey) { out.push(casey); by[casey.b.th].splice(by[casey.b.th].indexOf(casey), 1); }
  let more = true;
  while (more) { more = false; for (const list of by) if (list.length) { out.push(list.shift()); more = true; } }
  return out;
})();
const LEVEL_COUNT = Math.ceil(REWARD_ORDER.length / PER_LEVEL);
const levelPrizes = n => REWARD_ORDER.slice(n * PER_LEVEL, n * PER_LEVEL + PER_LEVEL);
const levelOf = ex => Math.floor(REWARD_ORDER.indexOf(ex) / PER_LEVEL);

const Collection = {
  init() { Save.data.got = Save.data.got || {}; Save.data.level = Save.data.level || 0; Save.data.tries = Save.data.tries || {}; },
  has(ex) { return !!Save.data.got[ex.b.id]; },
  count() { return Object.keys(Save.data.got).length; },
  nextLevel() { return Save.data.level; },
  allDone() { return Save.data.level >= LEVEL_COUNT; },
  win(n) {
    const prizes = levelPrizes(n), fresh = prizes.filter(e => !this.has(e));
    for (const e of prizes) Save.data.got[e.b.id] = 1;
    if (n >= Save.data.level) Save.data.level = n + 1;
    delete Save.data.tries[n]; Save.write();
    return { prizes, fresh };
  },
};

// ---------- drawing helpers shared by the collection screens ----------
function atlasRect(b) {
  const a = b.w / b.h, tw = Math.min(ATLAS.cw - 4, (ATLAS.ch - 4) * a), th = tw / a;
  const cx = (b.a % ATLAS.cols) * ATLAS.cw, cy = Math.floor(b.a / ATLAS.cols) * ATLAS.ch;
  return [cx + (ATLAS.cw - tw) / 2, cy + ATLAS.ch - 2 - th, tw, th];
}
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }

// Silhouettes: the piece's shape filled solid, for pieces not collected yet.
const Silhouette = {
  cache: new Map(), atlas: null,
  ofAtlas() {
    if (this.atlas) return this.atlas;
    const a = Assets.img('assets/atlas.webp'); if (!a) return null;
    const c = document.createElement('canvas'); c.width = a.width; c.height = a.height;
    const g = c.getContext('2d'); g.drawImage(a, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#16100b'; g.fillRect(0, 0, c.width, c.height);
    return (this.atlas = c);
  },
  of(b) {   // a sharp one from the full photo, falling back to the small atlas copy while it loads
    let c = this.cache.get(b.id); if (c) return c;
    const im = Assets.img('assets/b/' + b.id + '.webp'); if (!im) return null;
    c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * im.height / im.width);
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#16100b'; g.fillRect(0, 0, c.width, c.height);
    this.cache.set(b.id, c); if (this.cache.size > 18) this.cache.delete(this.cache.keys().next().value);
    return c;
  },
};
// Draw a piece into a box (bottom-centred): its photo if collected, its silhouette if not.
function drawPiece(g, ex, cx, base, maxW, maxH, locked, alpha = 1) {
  const b = ex.b, asp = b.w / b.h; let w = maxW, h = w / asp; if (h > maxH) { h = maxH; w = h * asp; }
  const x = cx - w / 2, y = base - h;
  g.globalAlpha = alpha;
  if (locked) {
    const s = Silhouette.of(b);
    if (s) g.drawImage(s, x, y, w, h);
    else { const sa = Silhouette.ofAtlas(); if (sa) { const r = atlasRect(b); g.drawImage(sa, r[0], r[1], r[2], r[3], x, y, w, h); } }
  } else {
    const im = Assets.img('assets/b/' + b.id + '.webp');
    if (im) g.drawImage(im, x, y, w, h);
    else { const a = Assets.img('assets/atlas.webp'); if (a) { const r = atlasRect(b); g.drawImage(a, r[0], r[1], r[2], r[3], x, y, w, h); } }
  }
  g.globalAlpha = 1;
  return { x, y, w, h };
}
