# compact authoring: lines "id name | e cx cy rx ry [a amp] [b bob] [f freq] [p ph] [px x py y] [s slide] ; t x,y x,y [r R] [red] ; w cx cy r [sp speed] [ry ry] [below b] [fit]"
import sys,re
def parse(line):
  head,rest=line.split('|',1); i,name=head.strip().split(' ',1); parts=[]
  for seg in rest.split(';'):
    tk=seg.split()
    if not tk: continue
    k=tk[0]
    if k=='e':
      cx,cy,rx,ry=map(float,tk[1:5]); p={'type':'sway','ell':[cx,cy,rx,ry],'px':cx,'py':round(cy+ry*.8,3),'freq':.6}
      j=5
      while j<len(tk):
        o=tk[j]; v=float(tk[j+1]) if j+1<len(tk) else 0
        if o=='a': p['amp']=v
        elif o=='b': p['bob']=v
        elif o=='f': p['freq']=v
        elif o=='p': p['ph']=v
        elif o=='px': p['px']=v
        elif o=='py': p['py']=v
        elif o=='s': p['slide']=v
        j+=2
      if 'amp' not in p and 'bob' not in p and 'slide' not in p: p['bob']=.008
      parts.append(p)
    elif k=='t':
      p={'type':'twinkle','pts':[],'r':.03}; j=1
      while j<len(tk):
        o=tk[j]
        if o=='r': p['r']=float(tk[j+1]); j+=2; continue
        if o=='red': p['col']='red'; j+=1; continue
        if o=='f': p['freq']=float(tk[j+1]); j+=2; continue
        x,y=map(float,o.split(',')); p['pts'].append([x,y]); j+=1
      parts.append(p)
    elif k=='w':
      cx,cy,r=map(float,tk[1:4]); p={'type':'spin','cx':cx,'cy':cy,'r':r,'speed':1.5}; j=4
      while j<len(tk):
        o=tk[j]
        if o=='fit': p['fit']=True; j+=1; continue
        v=float(tk[j+1])
        if o=='sp': p['speed']=v
        elif o=='ry': p['ry']=v
        elif o=='below': p['below']=v
        elif o=='inner': p['inner']=v
        elif o=='above': p['above']=v
        j+=2
      parts.append(p)
    elif k=='smoke': parts.append({'type':'smoke','cx':float(tk[1]),'cy':float(tk[2])})
  return int(i),{'name':name.strip(),'parts':parts}
out={}
for line in open(sys.argv[1]):
  line=line.strip()
  if line and not line.startswith('#'): i,A=parse(line); out[i]=A
open(sys.argv[2],'w').write(repr(out))
print(len(out))
