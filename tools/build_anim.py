# Cuts the moving parts out of the HD Baranger photos for the six animated pieces (src/anim.js).
# For each piece: a "part" image per moving piece, a cleaned-up base (moving pixels painted out), and a static overlay
# for things that sit in front of a moving part (cupid's arrow, a mill flume). All images are the same size as the HD photo.
import sys, json, os, cv2, numpy as np
R = sys.argv[1]; OUT = f'{R}/assets/anim'; os.makedirs(OUT, exist_ok=True)
def sc(pts, s, ox, oy): return [(ox + x / s, oy + y / s) for x, y in pts]   # screen-grid coords -> photo px
def fr(pts, W, H): return [(x * W, y * H) for x, y in pts]
SPEC = {
  7257: lambda W, H: dict(   # Wheel Of Fortune: the lettered disc spins behind cupid and his arrow
    parts=[dict(circle=(0.490 * W, 0.341 * H, 0.340 * W))],
    over=[dict(poly=fr([(0.12,0.48),(0.18,0.445),(0.25,0.455),(0.275,0.50),(0.31,0.525),(0.385,0.535),(0.385,0.585),(0.33,0.60),(0.32,0.76),(0.12,0.76)], W, H)),
          dict(line=(0.33 * W, 0.565 * H, 0.534 * W, 0.396 * H, 0.02 * W)),
          dict(poly=fr([(0.495,0.40),(0.545,0.38),(0.525,0.435)], W, H)),
          dict(poly=fr([(0.455,0.0),(0.565,0.0),(0.535,0.085),(0.515,0.135),(0.47,0.135),(0.47,0.07)], W, H)),
          dict(poly=fr([(0.0,0.615),(1,0.615),(1,1),(0,1)], W, H))]),
  7221: lambda W, H: dict(   # See-Saw: plank, riders and the gold hub rock on the pivot
    base=True,
    parts=[dict(polys=[sc([(70,40),(105,28),(138,45),(135,110),(160,200),(192,210),(195,245),(180,255),(205,330),(220,390),(262,402),(258,428),(200,432),(185,400),(175,350),(150,330),(70,290),(30,265),(40,220),(60,160),(70,100)], 0.95, 250, 220),
                       sc([(380,465),(440,445),(520,415),(560,378),(600,370),(640,355),(700,330),(712,312),(745,318),(757,350),(737,375),(722,385),(702,430),(672,480),(652,505),(600,500),(540,485),(470,490),(430,505),(395,495)], 0.95, 250, 220)],
                lines=[(*sc([(0, 255)], 0.95, 250, 220)[0], *sc([(675, 525)], 0.95, 250, 220)[0], 15)],
                circles=[(*sc([(342, 407)], 0.95, 250, 220)[0], 56)], pivot=sc([(342, 407)], 0.95, 250, 220)[0])]),
  7199: lambda W, H: dict(   # Merry Go Round: the two riders on their horses rise and fall
    base=True,
    parts=[dict(polys=[sc([(95,160),(192,160),(205,235),(272,235),(283,330),(273,412),(228,418),(200,365),(165,402),(118,424),(82,412),(82,330),(97,280),(92,230)], 1.1, 0, 150)]),
           dict(polys=[sc([(350,105),(412,115),(418,195),(472,195),(513,212),(513,272),(493,300),(522,330),(502,383),(458,368),(420,343),(400,362),(338,393),(306,382),(298,310),(318,262),(352,248),(347,200),(342,140)], 1.1, 0, 150)])]),
  7235: lambda W, H: dict(   # The Old Mill: the water wheel turns behind the flume
    parts=[dict(circle=(365, 284, 85))],
    over=[dict(poly=sc([(280,322),(420,322),(560,362),(640,372),(640,640),(0,640),(0,395),(280,395)], 3, 250, 170))]),
}
def mask_of(shape, W, H):
    m = np.zeros((H, W), np.uint8)
    def P(pts): return np.array([[int(round(x)), int(round(y))] for x, y in pts], np.int32)
    if 'circle' in shape: x, y, r = shape['circle']; cv2.circle(m, (int(x), int(y)), int(r), 255, -1)
    if 'poly' in shape: cv2.fillPoly(m, [P(shape['poly'])], 255)
    for p in shape.get('polys', []): cv2.fillPoly(m, [P(p)], 255)
    for x0, y0, x1, y1, w in shape.get('lines', []): cv2.line(m, (int(x0), int(y0)), (int(x1), int(y1)), 255, int(w))
    if 'line' in shape: x0, y0, x1, y1, w = shape['line']; cv2.line(m, (int(x0), int(y0)), (int(x1), int(y1)), 255, int(w))
    for x, y, r in shape.get('circles', []): cv2.circle(m, (int(x), int(y)), int(r), 255, -1)
    return m
def save(rgba, path): cv2.imwrite(path, rgba, [cv2.IMWRITE_WEBP_QUALITY, 82])
meta = {}
for i, f in SPEC.items():
    im = cv2.imread(f'{R}/assets/hd/{i}.webp', cv2.IMREAD_UNCHANGED); H, W = im.shape[:2]; S = f(W, H)
    rgb, alpha = im[:, :, :3], im[:, :, 3]
    over = np.zeros((H, W), np.uint8)
    for o in S.get('over', []): over |= mask_of(o, W, H)
    info = {'w': W, 'h': H, 'parts': []}
    allmove = np.zeros((H, W), np.uint8)
    for k, p in enumerate(S['parts']):
        m = mask_of(p, W, H); allmove |= m
        hole = cv2.dilate(m & over, np.ones((5, 5), np.uint8))
        src = cv2.inpaint(rgb, hole, 9, cv2.INPAINT_TELEA) if hole.any() else rgb
        a = cv2.GaussianBlur(m, (3, 3), 0).astype(np.float32) / 255
        # inside a spinning disc, painted-in pixels must be solid even where the photo was cut away
        base_a = np.maximum(alpha, hole) if hole.any() else alpha
        part = np.dstack([src, (base_a * a).astype(np.uint8)])
        save(part, f'{OUT}/{i}_p{k}.webp')
        if 'circle' in p: cx, cy = p['circle'][0], p['circle'][1]
        elif 'pivot' in p: cx, cy = p['pivot']
        else: ys, xs = np.nonzero(m); cx, cy = xs.mean(), ys.mean()
        info['parts'].append({'cx': round(cx / W, 4), 'cy': round(cy / H, 4)})
    if S.get('base'):
        hole = cv2.dilate(allmove, np.ones((7, 7), np.uint8))
        save(np.dstack([cv2.inpaint(rgb, hole, 11, cv2.INPAINT_TELEA), alpha]), f'{OUT}/{i}_base.webp')
        info['base'] = True
    if over.any():
        save(np.dstack([rgb, (alpha.astype(np.float32) * cv2.GaussianBlur(over, (3, 3), 0) / 255).astype(np.uint8)]), f'{OUT}/{i}_over.webp')
        info['over'] = True
    meta[i] = info; print(i, info, flush=True)
json.dump(meta, open(f'{OUT}/meta.json', 'w'))
