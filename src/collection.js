// Pollack’s Treasure Hunt — the collection: every Baranger, which level wins it, what's been collected, and verified facts.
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
// true, piece-by-piece notes worked out from the catalogue itself (title, M number, year): no invented history
function pieceNotes(b) {
  const all = BARANGERS, same = all.filter(x => x.y === b.y && x.id !== b.id), older = all.filter(x => x.y < b.y).length, newer = all.filter(x => x.y > b.y).length;
  const set = all.filter(x => x.th === b.th).sort((p, q) => p.y - q.y || p.id - q.id), k = set.indexOf(b) + 1, out = [];
  if (!older) out.push(`From ${b.y}, it’s one of the very oldest Barangers in the collection.`);
  else if (!newer) out.push(`From ${b.y}, it’s one of the newest Barangers in the collection.`);
  else if (same.length) out.push(`Made in ${b.y}, the same year as “${same[0].t}”${same.length > 1 ? ` and ${same.length - 1} more` : ''}.`);
  else out.push(`Made in ${b.y}, the only Baranger in the collection from that year.`);
  if (older && newer) out.push(`It’s older than ${newer} of the Barangers here and newer than ${older}.`);
  return out.join(' ');
}

// One piece per level: after each win Michael picks one of four silhouettes.
const LEVEL_COUNT = 500;   // 500 levels, each a little harder; a piece after every win until all 147 are in, then on to level 500
const Collection = {
  init() { Save.data.got = Save.data.got || {}; Save.data.level = Save.data.level || 0; Save.data.tries = Save.data.tries || {}; },
  has(ex) { return ex.mus ? !!(Save.data.wgot || {})[ex.b.id] : !!Save.data.got[ex.b.id]; },
  wingCount() { return Object.keys(Save.data.wgot || {}).length; },
  moreToWin() { return !this.allDone() || this.wingCount() < WING.length; },   // after the Barangers, the Museum Wing
  count() { return Object.keys(Save.data.got).length; },
  nextLevel() { return Save.data.level; },
  free() { return Save.data.level >= LEVEL_COUNT; },   // all 500 beaten: any level, just for fun
  label() { return this.free() ? 'Play a round' : `Play level ${Save.data.level + 1}`; },
  // the ways Michael can line up his collection; the choice is remembered
  SORTS: [['m', 'M number'], ['y', 'Year'], ['az', 'A to Z'], ['za', 'Z to A'], ['got', 'Order unlocked']],
  sortKey() { return this.SORTS.some(s => s[0] === Save.data.sort) ? Save.data.sort : 'm'; },
  sorted(key = this.sortKey()) {
    const mn = e => parseInt(String(e.b.m).replace(/\D+/g, ''), 10) || 9999, base = (a, b) => mn(a) - mn(b) || a.b.y - b.b.y;
    const name = e => e.b.t.replace(/^(the|a|an)\s+/i, '').toLowerCase();
    const L = EXHIBITS.slice();
    if (key === 'y') L.sort((a, b) => a.b.y - b.b.y || base(a, b));
    else if (key === 'az') L.sort((a, b) => name(a).localeCompare(name(b)));
    else if (key === 'za') L.sort((a, b) => name(b).localeCompare(name(a)));
    else if (key === 'got') { const g = e => Save.data.got[e.b.id] || 0; L.sort((a, b) => (!g(a) - !g(b)) || g(a) - g(b) || base(a, b)); }
    else L.sort(base);
    return L;
  },
  allDone() { return this.count() >= EXHIBITS.length; },
  // the four choices for the current level (kept in the save, so closing the app doesn't reshuffle them)
  offer(th = -1) {
    if (this.allDone()) return this.wingOffer();
    const left = EXHIBITS.filter(e => !this.has(e));
    let ids = (Save.data.offer || []).filter(id => !Save.data.got[id]);
    if (ids.length < Math.min(4, left.length)) {
      ids = [];
      const casey = EXHIBITS.find(e => e.playable);
      if (this.count() === 0 && casey) ids.push(casey.b.id);   // the very first choice always includes Casey Jones
      const pool = left.filter(e => !ids.includes(e.b.id)).sort(() => Math.random() - 0.5);
      for (const e of pool) { if (ids.length >= 4) break; if (e.b.th === th) ids.push(e.b.id); }   // this level's set first
      for (const e of pool) { if (ids.length >= 4) break; if (ids.includes(e.b.id)) continue; const themes = ids.map(id => EXHIBITS.find(x => x.b.id === id).b.th); if (!themes.includes(e.b.th) || pool.length - ids.length < 8) ids.push(e.b.id); }
      for (const e of pool) { if (ids.length >= 4) break; if (!ids.includes(e.b.id)) ids.push(e.b.id); }
      ids.sort(() => Math.random() - 0.5);
      Save.data.offer = ids; Save.write();
    }
    return ids.map(id => EXHIBITS.find(e => e.b.id === id));
  },
  // the Museum Wing's four choices: drawn from the next few pieces in the wing's order, mixing in a slot machine now and then
  wingOffer() {
    const got = Save.data.wgot || {}, left = WING.filter(e => !got[e.b.id]);
    let ids = (Save.data.woffer || []).filter(id => !got[id]);
    if (ids.length < Math.min(4, left.length)) {
      const signs = left.filter(e => !e.b.slot), slots = left.filter(e => e.b.slot), pool = [];
      pool.push(...signs.slice(0, 10).sort(() => Math.random() - 0.5).slice(0, 3));
      if (slots.length) pool.push(slots[Math.floor(Math.random() * Math.min(6, slots.length))]);
      for (const e of left) { if (pool.length >= 4) break; if (!pool.includes(e)) pool.push(e); }
      ids = pool.slice(0, 4).map(e => e.b.id).sort(() => Math.random() - 0.5);
      Save.data.woffer = ids; Save.write();
    }
    return ids.map(id => WING.find(e => e.b.id === id));
  },
  win(n) { if (n >= Save.data.level) Save.data.level = Math.min(LEVEL_COUNT, n + 1); delete Save.data.tries[n]; if (this.moreToWin()) Save.data.choosing = 1; Save.write(); },
  pick(ex) {
    if (ex.mus) { Save.data.wgot = Save.data.wgot || {}; Save.data.wgotN = (Save.data.wgotN || 0) + 1; Save.data.wgot[ex.b.id] = Save.data.wgotN; delete Save.data.woffer; delete Save.data.choosing; Save.write(); return; }
    Save.data.gotN = (Save.data.gotN || 1) + 1; Save.data.got[ex.b.id] = Save.data.gotN; delete Save.data.offer; delete Save.data.choosing; Save.write(); },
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
    c = document.createElement('canvas'); c.width = 640; c.height = Math.round(640 * im.height / im.width);
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in';
    const f = g.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, '#2c2a34'); f.addColorStop(0.6, '#121118'); f.addColorStop(1, '#07070b'); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height);
    // a gold rim of light along the top edges, as if lit from above
    const m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const mg = m.getContext('2d');
    mg.drawImage(im, 0, 0, c.width, c.height); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = '#ffcf70'; mg.fillRect(0, 0, m.width, m.height);
    mg.globalCompositeOperation = 'destination-out'; mg.drawImage(im, 0, 4, c.width, c.height);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.85; g.drawImage(m, 0, 0); g.globalAlpha = 1;
    this.cache.set(b.id, c); if (this.cache.size > 18) this.cache.delete(this.cache.keys().next().value);
    return c;
  },
};
// the sharpest photo of a piece that's loaded: the HD one where we have it, else the standard one
const bigImg = b => { const hd = Assets.img('assets/hd/' + b.id + '.webp'); return hd || Assets.img('assets/b/' + b.id + '.webp'); };
// Draw a piece into a box (bottom-centred): its photo if collected, its silhouette if not.
function drawPiece(g, ex, cx, base, maxW, maxH, locked, alpha = 1) {
  if (ex.mus) return drawWingPiece(g, ex, cx, base, maxW, maxH, locked, alpha);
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
