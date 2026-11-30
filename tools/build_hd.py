"""HD Baranger photos (assets/hd) for the full-screen viewer: the museum's large photo, cut with the same mask as assets/b.
Run: python build_hd.py <repo>  (with list.json, orig2/, cut/, cut2/, safe/ in this script's dir)"""
import json, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageFilter
SCR = os.path.dirname(os.path.abspath(__file__)); REPO = sys.argv[1]
os.makedirs(f'{REPO}/assets/hd', exist_ok=True)
ANIM = {7127, 7257, 7208, 7221, 7199, 7235}
L = json.load(open(f'{SCR}/list.json'))
def cover(p): return (np.array(Image.open(p))[:, :, 3] > 128).mean()
for o in L:
    i = o['id']
    if i == 8392: continue
    out = f'{REPO}/assets/hd/{i}.webp'
    op = f'{SCR}/orig2/{i}.jpg'
    if not os.path.exists(op):
        u = o['url'].replace('/photos/_data/i/upload/', '/photos/i.php?/upload/').replace('-me.jpg', '-xx.jpg')
        try: data = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read()
        except Exception as e: print('fallback', i, e); data = urllib.request.urlopen(urllib.request.Request(o['url'], headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
        open(op, 'wb').write(data)
    big = Image.open(op).convert('RGB')
    c1, c2 = f'{SCR}/cut/{i}.png', f'{SCR}/cut2/{i}.png'
    src = c2 if cover(c2) >= 0.6 * cover(c1) else c1
    mask = Image.open(src).getchannel('A')
    if i in ANIM:
        if os.path.exists(out): continue   # animated pieces keep their original HD cut (src/anim.js depends on it)
    elif os.path.exists(f'{SCR}/safe/{i}.png'): mask = Image.open(f'{SCR}/safe/{i}.png').convert('L').filter(ImageFilter.MinFilter(3))
    big.thumbnail((1600, 1600), Image.LANCZOS)
    if big.width < mask.width: big = big.resize(mask.size, Image.LANCZOS)
    m = mask.resize(big.size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
    im = big.convert('RGBA'); im.putalpha(m)
    bb = m.point(lambda v: 255 if v > 24 else 0).getbbox(); im = im.crop(bb)
    im.save(out, 'WEBP', quality=80, method=5)
    print(i, im.size, flush=True)
