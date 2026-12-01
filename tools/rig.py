# Hand-rigged Barangers: cuts each moving part out of the HD photo with Segment Anything (point prompts chosen by hand),
# paints the part out of a clean base photo, and writes the rig to src/rigs.js for the engine in src/anim.js.
#
#   python tools/rig.py grid ID...           -> scratch/grid_ID.jpg   (the photo with a 0..1 grid, for choosing points)
#   python tools/rig.py check CFG.py [IDs]   -> scratch/check_ID.jpg  (each part's mask tinted, with its pivot)
#   python tools/rig.py build                -> assets/anim/ID_rb.webp, ID_rN.webp and src/rigs.js from tools/rig_cfg/*.py
#
# A config file is one Python dict literal: {id: dict(name=..., parts=[dict(...), ...]), ...}
# Part keys: pts=[(x,y),...] (points on the part, photo fractions), neg=[...] (points NOT on it), box=(x0,y0,x1,y1),
#   poly=[...] (use this polygon instead of SAM), grow=px, sub=[part names whose masks are cut out of this one],
#   n=name, parent=name, pivot=(x,y), and motion: amp (rad), off, freq (Hz), ph (0..1), bob (frac of height), bph,
#   slide (frac of width), speed (rad/s, continuous turn), dx/dy (a straight back-and-forth path, frac of width/height).
import sys, os, glob, json, ast, hashlib, numpy as np, cv2
import onnxruntime as ort
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCR = os.environ.get('RIG_SCRATCH', '/tmp/rig'); os.makedirs(SCR, exist_ok=True)
MD = os.path.expanduser('~/.rembg/models/sam')
PD = f'{R}/tools/.rigcache'; os.makedirs(PD, exist_ok=True)   # per-part images before they are packed into one atlas per piece
IN_H, IN_W = 684, 1024

class Sam:
    def __init__(s):
        o = ort.SessionOptions(); o.intra_op_num_threads = os.cpu_count() or 4
        s.enc = ort.InferenceSession(f'{MD}/sam_vit_b_01ec64.encoder.onnx', o, providers=['CPUExecutionProvider'])
        s.dec = ort.InferenceSession(f'{MD}/sam_vit_b_01ec64.decoder.onnx', o, providers=['CPUExecutionProvider'])
        s.key = None
    def embed(s, rgb, key):
        h, w = rgb.shape[:2]; s.scale = min(IN_W / w, IN_H / h); s.hw = (h, w)
        cache = f'{SCR}/emb_{key}.npy'
        if os.path.exists(cache): s.emb = np.load(cache); return
        canvas = np.zeros((IN_H, IN_W, 3), np.float32)
        rs = cv2.resize(rgb, (int(round(w * s.scale)), int(round(h * s.scale))), interpolation=cv2.INTER_AREA)
        canvas[:rs.shape[0], :rs.shape[1]] = rs
        s.emb = s.enc.run(None, {s.enc.get_inputs()[0].name: canvas})[0]; np.save(cache, s.emb)
    def mask(s, pos, neg=(), box=None):
        h, w = s.hw; pts, lab = [], []
        for x, y in pos: pts.append([x * w, y * h]); lab.append(1)
        for x, y in neg: pts.append([x * w, y * h]); lab.append(0)
        if box: pts += [[box[0] * w, box[1] * h], [box[2] * w, box[3] * h]]; lab += [2, 3]
        pts.append([0, 0]); lab.append(-1)
        c = (np.array(pts, np.float32) * s.scale)[None]; l = np.array(lab, np.float32)[None]
        m, _, _ = s.dec.run(None, {'image_embeddings': s.emb, 'point_coords': c, 'point_labels': l,
                                   'mask_input': np.zeros((1, 1, 256, 256), np.float32), 'has_mask_input': np.zeros(1, np.float32),
                                   'orig_im_size': np.array([IN_H, IN_W], np.float32)})
        m = m[0, 0][:int(round(h * s.scale)), :int(round(w * s.scale))]
        return (cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR) > 0).astype(np.uint8) * 255

def load_cfgs(paths=None):
    out = {}
    for f in sorted(paths or glob.glob(f'{R}/tools/rig_cfg/*.py')): out.update(eval(open(f).read(), {'__builtins__': {}, 'dict': dict}))
    return out
def photo(i):
    im = cv2.imread(f'{R}/assets/hd/{i}.webp', cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    return im
def masks_for(sam, i, P):
    im = photo(i); h, w = im.shape[:2]
    sam.embed(cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2RGB), f'{i}_{w}x{h}')
    alpha = im[:, :, 3] > 8; ms = {}
    for k, p in enumerate(P['parts']):
        if 'poly' in p: m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.array([[x * w, y * h] for x, y in p['poly']], np.int32)], 255)
        else: m = sam.mask(p.get('pts', []), p.get('neg', []), p.get('box'))
        g = p.get('grow', 2)
        if g > 0: m = cv2.dilate(m, np.ones((2 * g + 1, 2 * g + 1), np.uint8))
        elif g < 0: m = cv2.erode(m, np.ones((-2 * g + 1, -2 * g + 1), np.uint8))
        if 'clip' in p: c = np.zeros((h, w), np.uint8); x0, y0, x1, y1 = p['clip']; c[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = 255; m &= c
        if p.get('spokes'):   # an open wheel: its rim, its hub, and the spokes found along every ray from the hub
            ys, xs = np.nonzero(m); cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2; r = (xs.max() - xs.min() + ys.max() - ys.min()) / 4
            if 'wc' in p: cx, cy, r = p['wc'][0] * w, p['wc'][1] * h, p['wc'][2] * w
            gray = cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2GRAY).astype(np.float32); d = np.abs(gray - cv2.medianBlur(gray.astype(np.uint8), 21).astype(np.float32))
            angs = np.arange(0, 360, 0.5); prof = []
            for a in np.radians(angs):
                rr = np.linspace(0.2 * r, 0.88 * r, 60); px = (cx + np.cos(a) * rr).astype(int).clip(0, w - 1); py = (cy + np.sin(a) * rr).astype(int).clip(0, h - 1); prof.append(np.median(d[py, px]))
            prof = np.array(prof); sel_ = [k_ for k_ in range(len(angs)) if p.get('arange', (0, 360))[0] <= angs[k_] < p.get('arange', (0, 360))[1]]; thr = np.percentile(prof[sel_], p.get('pct', 70)); out_ = np.zeros((h, w), np.uint8)
            for k_ in range(len(angs)):
                win = prof[[(k_ + j) % len(angs) for j in range(-10, 11)]]
                lo_, hi_ = p.get('arange', (0, 360))
                if prof[k_] >= thr and prof[k_] == win.max() and lo_ <= angs[k_] < hi_:
                    for a in ([np.radians(angs[k_])] + ([np.radians(angs[k_] + 180)] if 'arange' in p else [])):
                        cv2.line(out_, (int(cx), int(cy)), (int(cx + np.cos(a) * r), int(cy + np.sin(a) * r)), 255, p.get('sw', 4))
            cv2.circle(out_, (int(cx), int(cy)), int(r * p.get('rim', 0.05)) + 3, 255, -1); cv2.circle(out_, (int(cx), int(cy)), int(r - 2), 255, p.get('rw', 7))
            m = out_
        if p.get('thin'):   # open spokes / wire: only the pixels that stand out from the smooth background behind them
            bgm = cv2.medianBlur(im[:, :, :3], 31); d = cv2.absdiff(im[:, :, :3], bgm).astype(np.int32).sum(2)
            m &= ((d > p['thin']) * 255).astype(np.uint8); m = cv2.dilate(m, np.ones((3, 3), np.uint8))
            n_, lab_, st_, _ = cv2.connectedComponentsWithStats(m)
            if n_ > 1: big = st_[1:, cv2.CC_STAT_AREA].max(); m = np.isin(lab_, [k_ for k_ in range(1, n_) if st_[k_, cv2.CC_STAT_AREA] > big * 0.2]).astype(np.uint8) * 255
        m[~alpha] = 0
        # keep the blob(s) touching the prompt points only
        n, lab = cv2.connectedComponents(m)
        keep = {lab[min(h - 1, int(y * h)), min(w - 1, int(x * w))] for x, y in p.get('pts', [])} - {0}
        if keep and not p.get('allblobs') and not p.get('thin'): m = np.isin(lab, list(keep)).astype(np.uint8) * 255
        ms[p.get('n', str(k))] = m
    for k, p in enumerate(P['parts']):   # a child's pixels belong to the child, not its parent
        for c in p.get('sub', []): ms[p.get('n', str(k))][ms[c] > 0] = 0
    return im, ms

def check(cfg, ids):
    sam = Sam(); cols = [(60, 60, 255), (60, 220, 60), (255, 120, 40), (220, 60, 220), (40, 220, 220), (240, 240, 40), (160, 80, 255), (80, 160, 255)]
    for i in ids:
        P = cfg[i]; im, ms = masks_for(sam, i, P); h, w = im.shape[:2]
        vis = im[:, :, :3].copy(); vis[im[:, :, 3] < 8] = (40, 40, 40); vis = (vis * 0.6).astype(np.uint8)
        for k, (n, m) in enumerate(ms.items()):
            c = np.array(cols[k % len(cols)], np.float32); sel = m > 0
            vis[sel] = (vis[sel] * 0.45 + c * 0.55 + im[:, :, :3][sel] * 0.25).clip(0, 255).astype(np.uint8)
            cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); cv2.drawContours(vis, cs, -1, cols[k % len(cols)], 2)
            p = P['parts'][k]
            if 'pivot' in p: x, y = int(p['pivot'][0] * w), int(p['pivot'][1] * h); cv2.circle(vis, (x, y), 7, (255, 255, 255), -1); cv2.circle(vis, (x, y), 7, (0, 0, 0), 2)
            for x, y in p.get('pts', []): cv2.drawMarker(vis, (int(x * w), int(y * h)), (255, 255, 255), cv2.MARKER_CROSS, 14, 2)
            ys, xs = np.nonzero(m)
            if len(xs): cv2.putText(vis, n, (int(xs.min()), max(14, int(ys.min()) - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        s = 900 / max(w, h); cv2.imwrite(f'{SCR}/check_{i}.jpg', cv2.resize(vis, (int(w * s), int(h * s))), [cv2.IMWRITE_JPEG_QUALITY, 80])

def grid(ids):
    for i in ids:
        im = photo(i); h, w = im.shape[:2]; s = 1000 / max(w, h); im = cv2.resize(im, (int(w * s), int(h * s))); h, w = im.shape[:2]
        v = im[:, :, :3].copy(); v[im[:, :, 3] < 8] = (60, 60, 60)
        for k in range(1, 20):
            c = (0, 255, 255) if k % 2 == 0 else (0, 140, 140); t = 1
            cv2.line(v, (int(k * w / 20), 0), (int(k * w / 20), h), c, t); cv2.line(v, (0, int(k * h / 20)), (w, int(k * h / 20)), c, t)
            if k % 2 == 0: cv2.putText(v, f'.{k * 5:02d}'[:3] if k < 20 else '1', (int(k * w / 20) + 2, 14), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 255), 1); cv2.putText(v, f'.{k * 5:02d}'[:3], (2, int(k * h / 20) - 3), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 255), 1)
        cv2.imwrite(f'{SCR}/grid_{i}.jpg', v, [cv2.IMWRITE_JPEG_QUALITY, 82])

MOTION = ('amp', 'off', 'freq', 'ph', 'bob', 'bph', 'slide', 'speed', 'dx', 'dy', 'sq')
def build():
    cfg = load_cfgs(); sam = Sam(); out = {}
    for i, P in cfg.items():
        key = hashlib.md5(json.dumps(P, sort_keys=True).encode()).hexdigest()[:10]
        stamp = f'{PD}/{i}_rig.key'
        im = photo(i); h, w = im.shape[:2]
        parts = []
        fresh = os.path.exists(stamp) and open(stamp).read() == key
        ms = None if fresh else masks_for(sam, i, P)[1]
        ms_all = ms if ms is not None else (masks_for(sam, i, P)[1] if any(sp.get('holes_of') for sp in P.get('scroll', [])) else {})
        union = np.zeros((h, w), np.uint8); wheel_u = np.zeros((h, w), np.uint8); clear_u = np.zeros((h, w), np.uint8)
        for k, p in enumerate(P['parts']):
            n = p.get('n', str(k)); f = f'{PD}/{i}_r{k}.webp'
            if not fresh:
                m = ms[n]; union |= m
                if 'wc' in p: wheel_u |= cv2.dilate(m, np.ones((7, 7), np.uint8))   # open wheels: clean a little wider, and no shadow
                if 'wc' in p and p.get('clear'):   # clear the lower half of the wheel's disc in the base, so no old spokes show through
                    cx_, cy_, r_ = p['wc'][0] * w, p['wc'][1] * h, p['wc'][2] * w; dk = np.zeros((h, w), np.uint8)
                    cv2.circle(dk, (int(cx_), int(cy_)), int(r_ * p['clear']), 255, -1); dk[:int(cy_ + r_ * 0.12)] = 0
                    for c_ in p.get('sub', []): dk[ms[c_] > 0] = 0
                    clear_u |= dk
                ys, xs = np.nonzero(m)
                x0, y0, x1, y1 = max(0, xs.min() - 2), max(0, ys.min() - 2), min(w, xs.max() + 3), min(h, ys.max() + 3)
                a = cv2.GaussianBlur(m, (3, 3), 0).astype(np.float32) / 255 * (im[:, :, 3].astype(np.float32) / 255)
                rgba = im.copy(); rgba[:, :, 3] = (a * 255).astype(np.uint8)
                if p.get('light'): rgba[cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2GRAY) < p['light'], 3] = 0   # bright metal only: drop dark bits of legs or scenery caught in the mask
                if 'wc' in p and 'arange' in p:   # an open wheel: keep the clean top half, and make the bottom half by turning it round
                    cx_, cy_ = p['wc'][0] * w, p['wc'][1] * h; rgba[int(cy_) + 1:, :, 3] = 0
                    rot = cv2.warpAffine(rgba, cv2.getRotationMatrix2D((cx_, cy_), 180, 1), (w, h))
                    al = rgba[:, :, 3:4].astype(np.float32) / 255; ar = rot[:, :, 3:4].astype(np.float32) / 255
                    rgb_ = rgba[:, :, :3] * al + rot[:, :, :3] * ar * (1 - al); a2 = al + ar * (1 - al)
                    rgba = np.dstack([(rgb_ / np.maximum(a2, 1e-3)).clip(0, 255), a2 * 255]).astype(np.uint8)
                    ys, xs = np.nonzero(rgba[:, :, 3] > 4); x0, y0, x1, y1 = max(0, xs.min() - 2), max(0, ys.min() - 2), min(w, xs.max() + 3), min(h, ys.max() + 3)
                cv2.imwrite(f, rgba[y0:y1, x0:x1], [cv2.IMWRITE_WEBP_QUALITY, 85])
                json.dump([x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h], open(f + '.box', 'w'))
            box = json.load(open(f + '.box'))
            q = {'type': 'limb', 'img': f'assets/anim/{i}_r{k}.webp', 'box': [round(v, 5) for v in box]}
            if 'pivot' in p: q['px'], q['py'] = p['pivot']
            for m_ in MOTION:
                if m_ in p: q[m_] = p[m_]
            if 'parent' in p: q['parent'] = [pp.get('n', str(kk)) for kk, pp in enumerate(P['parts'])].index(p['parent'])
            parts.append(q)
        bf = f'{PD}/{i}_rb.webp'
        if not fresh or not os.path.exists(bf):   # the base: the photo with every moving part painted out
            hole = (cv2.dilate(union & ~wheel_u, np.ones((9, 9), np.uint8)) | clear_u) & (im[:, :, 3] > 8).astype(np.uint8) * 255
            s = 0.5; small = cv2.resize(im[:, :, :3], None, fx=s, fy=s, interpolation=cv2.INTER_AREA); hs = cv2.resize(hole, (small.shape[1], small.shape[0]))
            fill = cv2.resize(cv2.inpaint(small, (hs > 0).astype(np.uint8) * 255, 9, cv2.INPAINT_TELEA), (w, h), interpolation=cv2.INTER_CUBIC)
            hole |= wheel_u & ~clear_u & (im[:, :, 3] > 8).astype(np.uint8) * 255
            fill2 = cv2.inpaint(im[:, :, :3], wheel_u, 3, cv2.INPAINT_TELEA) if wheel_u.any() else None
            base = im.copy(); sel = hole > 0; base[sel, :3] = fill[sel]
            if fill2 is not None: ws = (wheel_u > 0) & (clear_u == 0); base[ws, :3] = fill2[ws]   # thin spokes: fill at full size, sharp
            shade_m = sel & ~(wheel_u > 0) & ~(clear_u > 0); hard = P.get('shade', 0.82); base[shade_m, :3] = (base[shade_m, :3].astype(np.float32) * hard).astype(np.uint8)   # a little shadow behind moving parts
            cv2.imwrite(bf, base, [cv2.IMWRITE_WEBP_QUALITY, 82]); open(stamp, 'w').write(key)
        base = cv2.imread(bf, cv2.IMREAD_UNCHANGED)
        scrolls = []
        for k, sp in enumerate(P.get('scroll', [])):   # a scrolling backdrop: the region, made into a seamless loop
            x0, y0, x1, y1 = [int(round(v * d)) for v, d in zip(sp['rect'], (w, h, w, h))]
            sx0, sx1 = [int(round(v * w)) for v in sp['src']] if sp.get('src') else (x0, x1)   # src: a clean strip of whole panels to tile
            tex = base[y0:y1, sx0:sx1].copy()
            if sp.get('holes'):   # things in front of the backdrop that must not scroll along with it
                hm = np.zeros(tex.shape[:2], np.uint8)
                for cx_, cy_, r_ in sp['holes']: cv2.circle(hm, (int(cx_ * w) - sx0, int(cy_ * h) - y0), int(r_ * w), 255, -1)
                for pp in P['parts']:
                    if pp.get('n') in sp.get('holes_of', []): hm |= cv2.dilate(ms_all[pp['n']], np.ones((15, 15), np.uint8))[y0:y1, sx0:sx1]
                tex[:, :, :3] = cv2.inpaint(tex[:, :, :3], hm, 7, cv2.INPAINT_TELEA)
            tw = tex.shape[1]; fw = int(tw * sp.get('fade', 0.18))
            loop = tex[:, :tw - fw].copy().astype(np.float32)
            if fw: a = np.linspace(0, 1, fw)[None, :, None]; loop[:, :fw] = tex[:, :fw] * a + tex[:, tw - fw:] * (1 - a)
            f = f'{PD}/{i}_s{k}.webp'; cv2.imwrite(f, loop.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
            q = {'type': 'scroll', 'img': f'assets/anim/{i}_s{k}.webp', 'box': [x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h], 'tw': (tw - fw) / w, 'v': sp.get('v', 0.03)}
            if 'r' in sp: q['r'] = sp['r']
            scrolls.append(q)
        parts = scrolls + [dict(q_, parent=q_['parent'] + len(scrolls)) if 'parent' in q_ else q_ for q_ in parts]
        e = {'name': P['name'], 'rig': 1, 'base': f'assets/anim/{i}_rb.webp', 'parts': parts}
        # pack the base, every part and every scrolling band into one image, so each piece is a single file
        tiles = [('base', cv2.imread(bf, cv2.IMREAD_UNCHANGED))] + [(k, cv2.imread(f'{PD}/' + os.path.basename(q['img']), cv2.IMREAD_UNCHANGED)) for k, q in enumerate(parts)]
        colh = max(h, 600); x, y, cw, pos = w + 2, 0, 0, {'base': (0, 0)}
        for k, t_ in tiles[1:]:
            th_, tw_ = t_.shape[:2]
            if y + th_ > colh: x += cw + 2; y = 0; cw = 0
            pos[k] = (x, y); y += th_ + 2; cw = max(cw, tw_)
        AW, AH = x + cw + 2, max(colh, h); atlas = np.zeros((AH, AW, 4), np.uint8)
        for k, t_ in tiles:
            if t_.shape[2] == 3: t_ = np.dstack([t_, np.full(t_.shape[:2], 255, np.uint8)])
            px_, py_ = pos[k]; atlas[py_:py_ + t_.shape[0], px_:px_ + t_.shape[1]] = t_
            if k != 'base': parts[k]['src'] = [px_, py_, t_.shape[1], t_.shape[0]]; del parts[k]['img']
        cv2.imwrite(f'{R}/assets/anim/{i}_rig.webp', atlas, [cv2.IMWRITE_WEBP_QUALITY, 84])
        e = {'name': P['name'], 'rig': 1, 'atlas': f'assets/anim/{i}_rig.webp', 'bsrc': [0, 0, w, h], 'parts': parts}
        for k_ in ('tick', 'sound'):
            if k_ in P: e[k_] = P[k_]
        extra = P.get('extra')   # spins / twinkles kept from the light puppet, drawn on top
        if extra: e['parts'] = e['parts'] + extra
        out[i] = e
    js = '// Generated by tools/rig.py from tools/rig_cfg: hand-rigged Barangers with real cut-out moving parts.\n// Each overrides the light puppet of the same piece in anim2.js.\n\'use strict\';\nObject.assign(ANIMS, {\n'
    js += ''.join(f'  {i}: {json.dumps(e, separators=(",", ":"))},\n' for i, e in out.items()) + '});\n'
    open(f'{R}/src/rigs.js', 'w').write(js); print(len(out), 'rigs')

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'grid': grid([int(a) for a in sys.argv[2:]])
    elif cmd == 'check': cfg = load_cfgs([sys.argv[2]]); check(cfg, [int(a) for a in sys.argv[3:]] or list(cfg))
    elif cmd == 'build': build()
