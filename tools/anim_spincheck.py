import json,re,sys
from PIL import Image, ImageDraw
R='/home/user/map-game'; s=open(f'{R}/src/anim2.js').read()
tiles=[]
for m in re.finditer(r'  (\d+): (\{.*\})',s):
  i=int(m.group(1)); A=json.loads(m.group(2))
  if sys.argv[1:] and str(i) not in sys.argv[1:]: continue
  im=Image.open(f'{R}/assets/hd/{i}.webp').convert('RGBA'); W,H=im.size; bg=Image.new('RGBA',im.size,(40,40,60,255)); bg.alpha_composite(im)
  for p in A['parts']:
    if p['type']!='spin': continue
    r=p['r']*W; ry=p.get('ry',1); cx,cy=p['cx']*W,p['cy']*H
    c=bg.crop((int(cx-2*r),int(cy-2*r),int(cx+2*r),int(cy+2*r))).resize((240,240)); d=ImageDraw.Draw(c); k=240/(4*r)
    d.ellipse([120-r*k,120-r*k*ry,120+r*k,120+r*k*ry],outline=(0,255,0),width=2); d.text((3,3),str(i),fill=(255,255,0)); tiles.append(c)
C=6; S=Image.new('RGB',(C*244,((len(tiles)+C-1)//C)*244))
for k,t in enumerate(tiles): S.paste(t.convert('RGB'),((k%C)*244,(k//C)*244))
S.save('an/spins.jpg',quality=85)
