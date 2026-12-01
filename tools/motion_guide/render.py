import sys, os, glob, json, math, numpy as np, cv2
sys.path.insert(0, '/home/user/map-game/tools')
os.environ.setdefault('RIG_SCRATCH', '/tmp/claude-0/-home-user/2e0cb413-dde6-5f5a-a4d7-4b03004e0fb2/scratchpad/rig')
import rig
G = os.path.dirname(os.path.abspath(__file__)); OUT = f'{G}/out'; os.makedirs(OUT, exist_ok=True)
D = {}
for f in sorted(glob.glob(f'{G}/g*.py')): D.update(eval(open(f).read()))
COLS = [(60, 200, 255), (255, 120, 60), (90, 255, 120), (255, 80, 200), (60, 230, 255), (170, 120, 255), (255, 220, 60)]  # BGR-ish varied
COLS = [(255, 196, 64), (64, 128, 255), (96, 230, 96), (220, 96, 255), (64, 220, 255), (255, 96, 128), (180, 255, 64)]
AREA = {'scroll', 'glow', 'shimmer', 'sparkle', 'flash', 'twinkle', 'blink', 'puff', 'slide'}
ROUND = {'spin', 'circle', 'twirl', 'oscillate'}
sam = None
ids = [int(a) for a in sys.argv[1:]] or list(D)
for i in ids:
    mech, parts = D[i]
    o = f'{OUT}/{i}.webp'
    if os.path.exists(o) and not sys.argv[1:]: continue
    im = rig.photo(i); h, w = im.shape[:2]
    need_sam = any(m not in AREA | ROUND and (x1 - x0) * (y1 - y0) < 0.4 for _, x0, y0, x1, y1, m, *_x in parts)
    if need_sam:
        if sam is None: sam = rig.Sam()
        sam.embed(cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2RGB), f'{i}_{w}x{h}')
    alpha = im[:, :, 3] > 8
    bg = np.full((h, w, 3), 34, np.uint8)
    rgb = (im[:, :, :3] * (im[:, :, 3:4] / 255.0) + bg * (1 - im[:, :, 3:4] / 255.0)).astype(np.uint8)
    S = 820 / max(w, h); W, H = int(w * S), int(h * S)
    base = cv2.resize(rgb, (W, H), interpolation=cv2.INTER_AREA)
    dim = (base * 0.42).astype(np.uint8)
    out = dim.copy(); edges = []
    for k, (lab, x0, y0, x1, y1, mot, *xtra) in enumerate(parts):
        m = np.zeros((H, W), np.uint8)
        bx = (int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H))
        if mot in ROUND:
            cv2.ellipse(m, ((bx[0] + bx[2]) // 2, (bx[1] + bx[3]) // 2), ((bx[2] - bx[0]) // 2, (bx[3] - bx[1]) // 2), 0, 0, 360, 255, -1)
        elif mot in AREA or (x1 - x0) * (y1 - y0) >= 0.4:
            m[bx[1]:bx[3], bx[0]:bx[2]] = 255
        else:
            mm = sam.mask(xtra[0] if xtra else [], [], (x0, y0, x1, y1))
            grp = lab.endswith('s') or ' and ' in lab or lab in ('couple', 'band', 'quartet', 'wedding party', 'tea party', 'crew', 'sword fight', 'back row', 'front row', 'bride and groom')
            if grp and not xtra:
                n = int(min(5, max(2, round((x1 - x0) * w / ((y1 - y0) * h) * 2))))
                for q in range(n): mm |= sam.mask([], [], (x0 + (x1 - x0) * q / n, y0, x0 + (x1 - x0) * (q + 1) / n, y1))
            mm = cv2.resize(mm, (W, H), interpolation=cv2.INTER_NEAREST)
            mm = cv2.morphologyEx(mm, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
            n_, lb_, st_, _ = cv2.connectedComponentsWithStats(mm)
            if n_ > 1:
                big = st_[1:, cv2.CC_STAT_AREA].max(); mm = np.isin(lb_, [q for q in range(1, n_) if st_[q, cv2.CC_STAT_AREA] > big * 0.08]).astype(np.uint8) * 255
                cs_, _ = cv2.findContours(mm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); mm = np.zeros_like(mm); cv2.drawContours(mm, cs_, -1, 255, -1)
            box = np.zeros_like(m); box[bx[1]:bx[3], bx[0]:bx[2]] = 255
            mm &= box; fill = (mm > 0).sum() / max(1, (box > 0).sum())
            m = mm if 0.12 < fill < 0.97 else box
        a = cv2.resize(alpha.astype(np.uint8), (W, H)) > 0
        if mot not in AREA: m[~a] = 0
        out[m > 0] = base[m > 0]
        edges.append((m, k, lab, mot, bx))
    for m, k, lab, mot, bx in edges:
        c = COLS[k % len(COLS)]
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        ov = out.copy(); cv2.drawContours(ov, cs, -1, c, -1); out = cv2.addWeighted(ov, 0.16, out, 0.84, 0)
        cv2.drawContours(out, cs, -1, (0, 0, 0), 5, cv2.LINE_AA); cv2.drawContours(out, cs, -1, c, 2, cv2.LINE_AA)
    def arrow(p, q, c):
        cv2.arrowedLine(out, p, q, (0, 0, 0), 7, cv2.LINE_AA, tipLength=0.35); cv2.arrowedLine(out, p, q, c, 3, cv2.LINE_AA, tipLength=0.35)
    def arc(cx, cy, r, a0, a1, c, both=False):
        pts = [(int(cx + r * math.cos(math.radians(a))), int(cy + r * math.sin(math.radians(a)))) for a in np.linspace(a0, a1, 24)]
        for col, th in (((0, 0, 0), 7), (c, 3)): cv2.polylines(out, [np.array(pts[:-2])], False, col, th, cv2.LINE_AA)
        arrow(pts[-3], pts[-1], c)
        if both: arrow(pts[2], pts[0], c)
    for m, k, lab, mot, bx in edges:
        c = COLS[k % len(COLS)]; cx, cy = (bx[0] + bx[2]) // 2, (bx[1] + bx[3]) // 2; bw, bh = bx[2] - bx[0], bx[3] - bx[1]
        s = int(max(14, min(46, 0.28 * min(bw, bh) + 10)))
        if mot in ROUND or mot == 'turn': arc(cx, cy, max(s, int(0.36 * min(bw, bh))), 200, 480 if mot != 'oscillate' else 340, c, mot == 'oscillate')
        elif mot in ('scroll', 'slide', 'swim', 'fly'): arrow((cx + s, cy), (cx - s, cy), c) if mot == 'scroll' else (arrow((cx, cy), (cx + s, cy), c), arrow((cx, cy), (cx - s, cy), c))
        elif mot in ('sway', 'rock', 'swing', 'tip', 'tilt', 'flap', 'buck', 'dance', 'flutter', 'look', 'gallop', 'trot', 'walk', 'pedal', 'kick', 'rumble', 'shake', 'fence', 'row', 'crank', 'stir', 'saw', 'bow', 'strum', 'paint', 'polish', 'scrub', 'whip', 'wave', 'spray', 'bowl', 'push', 'pull', 'aim', 'flip', 'open', 'press', 'peck', 'hop'):
            arc(cx, cy - s // 3, s, 220, 320, c, True)
        else: arrow((cx, cy + s // 2), (cx, cy - s // 2), c); arrow((cx, cy - s // 2), (cx, cy + s // 2), c)
        # numbered badge
        bxp, byp = max(14, min(W - 14, bx[0] + 4)), max(14, min(H - 14, bx[1] + 4))
        cv2.circle(out, (bxp, byp), 13, (0, 0, 0), -1, cv2.LINE_AA); cv2.circle(out, (bxp, byp), 11, c, -1, cv2.LINE_AA)
        t = str(k + 1); (tw, th), _ = cv2.getTextSize(t, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 2)
        cv2.putText(out, t, (bxp - tw // 2, byp + th // 2), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.imwrite(o, out, [cv2.IMWRITE_WEBP_QUALITY, 72]); print(i, flush=True)
