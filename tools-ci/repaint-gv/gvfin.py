"""painted picture -> game sizes: python3.11 gvfin.py SRC OUT      SRC/<picture>/fig.png + ps/cam.json (or cam.json) -> OUT/<picture>/g400.png g200.png g120.png, OUT/anchors.json [w,h,x,y] per size
One scale (200 size = .1442 of the painting = 110 game units) and one floor point for every picture, so planted feet and weight shifts stay true."""
import sys,json,os,numpy as np; from PIL import Image
# game px per painting px at the 200 size; painting px the sole sits under the toe joint's floor line
S,SOLE=.1442,22
# lying pictures rest on their lowest row
LOW=('knockdown','koFloor')
IDLE={'idle0':'stance','idle1':'idle2','idle2':'idle3','idle3':'idle1','idle4':'idle4','idle5':'idle5'}; WALK=dict(zip([f'walk{i}' for i in range(8)],('walk0','walk4','walk1','walk5','walk2','walk6','walk3','walk7')))
COPY={'superHit2':'superHit'}
def small(im,w,h):
    a=np.asarray(im).astype('f4'); a[...,:3]*=a[...,3:]/255; c=np.stack([np.asarray(Image.fromarray(a[...,k]).resize((w,h),Image.LANCZOS)) for k in range(4)],-1); A=np.clip(c[...,3:],0,255); return Image.fromarray(np.dstack([np.clip(c[...,:3]*255/np.maximum(A,1),0,255),A]).round().astype('u1'),'RGBA')
if __name__=='__main__':
    src,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); an={}
    for p in sorted(os.listdir(src)):
        if not os.path.exists(f'{src}/{p}/fig.png'): continue
        c=json.load(open(next(q for q in(f'{src}/{p}/ps/cam.json',f'{src}/{p}/cam.json') if os.path.exists(q)))); n=IDLE.get(p,WALK.get(p,p)); im=Image.open(f'{src}/{p}/fig.png'); K=c['K']; org=c.get('org',[0,0])
        s=S*2; ax=((org[0]-c['cx'])*K+c['W']/2)*s; ay=(c['H']/2-(org[1]-c['cz'])*K+SOLE)*s
        # shift by a part of a pixel so the floor point falls on a whole even pixel
        W,H=round(im.width*s),round(im.height*s); g=small(im,W,H); b=g.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox(); AX,AY=round(ax/2)*2,round(ay/2)*2; x0=AX-((AX-b[0]+3)//2)*2; y0=AY-((AY-b[1]+3)//2)*2; w,h=(b[2]-x0+2)//2,(b[3]-y0+2)//2
        g=g.crop((x0,y0,x0+2*w,y0+2*h)); d=f'{out}/{n}'; os.makedirs(d,exist_ok=True); g.save(d+'/g400.png'); px,py=(AX-x0)//2,(h-1 if n in LOW else (AY-y0)//2); small(g,w,h).save(d+'/g200.png'); w1,h1=round(w*.6),round(h*.6); small(g,w1,h1).save(d+'/g120.png')
        an[n]={'400':[2*w,2*h,2*px,2*py],'200':[w,h,px,py],'120':[w1,h1,round(px*.6),round(py*.6)]}
    for a,b in COPY.items():
        if b in an:
            os.makedirs(f'{out}/{a}',exist_ok=True); an[a]=an[b]; [__import__('shutil').copy(f'{out}/{b}/g{z}.png',f'{out}/{a}/g{z}.png') for z in(400,200,120)]
    json.dump(an,open(out+'/anchors.json','w')); print(len(an),'pictures')
