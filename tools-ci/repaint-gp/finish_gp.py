"""finish_gp.py FID SRC[,SRC2..] OUT: painted pictures (FID_LINE_K folders) -> OUT/POSE/g400,g200,g120.png + OUT/anchors.json. One fixed size per fighter, one floor point for every picture"""
import sys,os,json,glob,numpy as np; from PIL import Image
sys.path.insert(0,'/mnt/project-files/art-study/fighters/repaint-kit/v2'); from finish import small
fid,srcs,OUT=sys.argv[1:4]; srcs=srcs.split(',')
# ---------------- CONFIG ----------------
# picture px -> 200 px size (hair or hat top to sole of the stance); floor point under the fighter in the stance guide picture; feet middle beside it (px)
K={'mosaic':200/1635,'dot':200/1477}[fid]; ROOT=926.5; FLOOR=1745; SOLE={'mosaic':1745,'dot':1739}[fid]; DX=json.load(open('feet.json'))[fid]
IDLE=('stance','idle2','idle3','idle1','idle4','idle5')
# walk picture k (order of time) -> name in the game
WALK=('walk0','walk4','walk1','walk5','walk2','walk6','walk3','walk7')
# ----------------------------------------
import re; src=open('acts.py').read(); i=src.index('W4=lambda'); j=src.index('def mix('); ns={}; exec(src[i:j],ns); names={f'{l}_{k}':n for l in ns['LINES'] if l!='card' for k,n in enumerate(ns['shots'](l))}
names.update({f'idle6_{k}':n for k,n in enumerate(IDLE)}); names.update({f'walk_{k}':n for k,n in enumerate(WALK)}); out={}; miss=[]
box=lambda im:im.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox()
for key,n in names.items():
    d=next((f'{s}/{fid}_{key}' for s in srcs if os.path.exists(f'{s}/{fid}_{key}/fig.png')),None)
    if not d: miss.append(n); continue
    im=Image.open(d+'/fig.png').convert('RGBA'); c=json.load(open(d+'/crop.json'))['crop']; r=json.load(open(d+'/meta.json'))['root'] if os.path.exists(d+'/meta.json') else (ROOT,FLOOR)
    ax,ay=r[0]+DX-c[0],r[1]+SOLE-FLOOR-c[1]; big=small(im,K*2); b=box(big); x0,y0=b[0]//2*2,b[1]//2*2; w,h=(b[2]-x0+1)//2,(b[3]-y0+1)//2; g=big.crop((x0,y0,x0+2*w,y0+2*h)); D=f'{OUT}/{n}'; os.makedirs(D,exist_ok=True); g.save(D+'/g400.png')
    a2,b2=round((ax*K*2-x0)/2),round((ay*K*2-y0)/2)-1; o={'400':[2*w,2*h,2*a2,2*b2]}
    src_=im.crop((round(x0/K/2),round(y0/K/2),round((x0+2*w)/K/2),round((y0+2*h)/K/2)))
    for s,f in(('200',1),('120',.6)): t=small(src_,K*f); W,H=round(w*f),round(h*f); t=t.resize((W,H),Image.LANCZOS) if t.size!=(W,H) else t; t.save(f'{D}/g{s}.png'); o[s]=[W,H,round(a2*f),round(b2*f)]
    out[n]=o
json.dump(out,open(OUT+'/anchors.json','w')); print(fid,'done',len(out),'missing',len(miss),miss)
