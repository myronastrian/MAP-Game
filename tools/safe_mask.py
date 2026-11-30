"""Safer Baranger masks: union of both rembg cuts + a flood fill of the photo backdrop from the border,
notches closed and holes filled, so no part of the piece gets bitten off. Run from the scratch dir: python safe_mask.py"""
import json,os,sys,numpy as np,cv2
from PIL import Image
from scipy import ndimage as ndi
L=json.load(open('list.json'))
DIFF=float(sys.argv[1]) if len(sys.argv)>1 else 2.5
os.makedirs('safe',exist_ok=True)
def A(p): return np.array(Image.open(p).convert('RGBA'))[:,:,3]>128
def biggest(m,keep=0.03):
  lab,n=ndi.label(m)
  if n==0: return m
  s=ndi.sum(m,lab,range(1,n+1)); mx=s.max()
  return np.isin(lab,1+np.where(s>=keep*mx)[0])
out={}
LOWDIFF={}; HULLTOP={7120:0.6}
NOFLOOD={7215}; PHOTO={7242}; ANIM={7127,7257,7208,7221,7199,7235}
for o in L:
  i=o['id']
  if i==8392: continue
  rgb=np.array(Image.open(f'raw/{i}.jpg').convert('RGB')); h,w=rgb.shape[:2]
  c1,c2=A(f'cut/{i}.png'),A(f'cut2/{i}.png')
  old = c2 if c2.mean()>=0.6*c1.mean() else c1
  u=c1|c2
  a=cv2.GaussianBlur(rgb,(7,7),0)
  DI=LOWDIFF.get(i,DIFF)
  fm=np.zeros((h+2,w+2),np.uint8)
  border=[(x,0) for x in range(0,w,3)]+[(x,h-1) for x in range(0,w,3)]+[(0,y) for y in range(0,h,3)]+[(w-1,y) for y in range(0,h,3)]
  for (x,y) in border:
    if u[y,x] or fm[y+1,x+1]: continue
    cv2.floodFill(a,fm,(x,y),0,(DI,)*3,(DI,)*3,4|cv2.FLOODFILL_MASK_ONLY|(255<<8))
  bgm=fm[1:-1,1:-1]>0
  obj=ndi.binary_opening(~bgm,iterations=2)
  obj=ndi.binary_erosion(obj,iterations=2)
  b2=np.concatenate([rgb[:3].reshape(-1,3),rgb[-3:].reshape(-1,3),rgb[:,:3].reshape(-1,3),rgb[:,-3:].reshape(-1,3)]).astype(float)
  uni=(np.linalg.norm(b2-np.median(b2,0),axis=1)<30).mean()
  if uni<0.85: obj&=ndi.distance_transform_edt(~u)<0.04*max(h,w)
  m=u|biggest(obj,0.02)
  k=max(3,int(0.01*max(h,w)))
  m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*k+1,2*k+1)))>0
  f=ndi.binary_fill_holes(m); hl,hn=ndi.label(f&~m); bgc=np.median(b2,0)
  for q in range(1,hn+1):
    r=hl==q
    if r.sum()>0.002*h*w and np.linalg.norm(np.median(rgb[r],0)-bgc)<28 and not (r&u).any(): f[r]=False
  m=biggest(f,0.02)|old
  if i in NOFLOOD: m=biggest(ndi.binary_fill_holes(cv2.morphologyEx(u.astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*k+1,2*k+1)))>0),0.02)|old
  if i in HULLTOP:
    y1=int(HULLTOP[i]*h); top=m[:y1].astype(np.uint8); cs,_=cv2.findContours(top,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    hull=cv2.convexHull(np.concatenate(cs)); t2=np.zeros_like(top); cv2.fillPoly(t2,[hull],1); m[:y1]|=t2>0; m=ndi.binary_fill_holes(m)
  if i in PHOTO: m=np.ones_like(m)
  if i in ANIM: m=old
  added=(m&~old).sum()/max(1,old.sum()); bgfrac=bgm.mean()
  out[i]=dict(added=round(float(added),3),bg=round(float(bgfrac),3),cov=round(float(m.mean()),3))
  Image.fromarray((m*255).astype(np.uint8)).save(f'safe/{i}.png')
json.dump(out,open('safe.json','w'),indent=0)
s=sorted(out.items(),key=lambda kv:-kv[1]['added'])
print(' '.join(f"{k}:{v['added']}/{v['cov']}" for k,v in s))
