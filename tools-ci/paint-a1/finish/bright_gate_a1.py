import json,sys,numpy as np
from PIL import Image
sys.argv=['x']; src=open('bright_gate.py').read(); exec(src[:src.index('nf = 0')])
D=json.load(open('a1_poses.json')); nf=n=0; R='/mnt/project-files/art-study/fighters/roster/'
for s,PP in D.items():
    f='nocturne' if s=='swirl' else s; L0,C0=lc(f'{M}/final-r11-graded/{f}_200.png'); bad=[];
    H=[np.asarray(Image.open(x).convert('RGBA')).shape[0] for x in (f'{M}/moves/{f}_stance_200.png',f'a1_out/all/{f}_stance_200.png')]
    ap=[lc(f'{M}/moves/{f}_{p}_200.png') for p in P]; new=[]
    for p in PP:
        L,C=lc(f'a1_out/all/{f}_{p}_200.png'); new.append((L,C)); ok=L>=L0-TOL and C>=C0-TOL and C>=ARENA_C+MIN_GAP; n+=1; nf+=not ok
        if not ok: bad.append(f'{p} L{L:.0f} C{C:.0f}')
    r=lambda v,i:f'{min(x[i] for x in v):.0f}-{max(x[i] for x in v):.0f}'
    print(f,'stance height',H,f'sprite L{L0:.0f} C{C0:.0f} | approved moves L{r(ap,0)} C{r(ap,1)} | new L{r(new,0)} C{r(new,1)}','FAIL '+', '.join(bad) if bad else 'ok')
print(f'BRIGHT GATE {n-nf} of {n} PASS')
