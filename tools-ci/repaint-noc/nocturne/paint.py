"""Nocturne repaint: guide passes -> Pigment Studio strokes, painter's order, any pose.
python3.11 paint.py PASSDIR OUTDIR [stage]   writes rec.json, manifest.json, prev.png"""
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np,sys,json,random,math
from scipy import ndimage as nd
# ---------------- CONFIG ----------------
# seed: same strokes every run
SEED=7
# picture pixels per metre (1600 px over 1.72 m)
PPM=1600/1.72
# Pigment recipes: Hansa Yellow, Phthalo Blue, Quin Magenta, White, Ultramarine, Burnt Sienna, Cadmium Red, Bone Black; then preview colour
MIX={
 'ink':([0,.10,.05,0,.55,.10,0,.35],(20,22,38)),
 'night':([0,.06,.06,.03,.75,0,0,.15],(28,34,66)),
 'deep':([0,.08,.04,.08,.80,0,0,.02],(35,62,132)),
 'cobalt':([0,.08,.02,.22,.68,0,0,0],(52,98,184)),
 'sky':([0,.06,.02,.50,.42,0,0,0],(105,155,218)),
 'moon':([.02,.03,0,.85,.10,0,0,0],(176,208,240)),
 'gold_dk':([.45,0,0,.05,0,.45,.05,0],(170,105,40)),
 'ochre':([.60,0,0,.15,0,.25,0,0],(212,150,66)),
 'chrome':([.80,0,0,.17,0,.03,0,0],(248,200,72)),
 'lemon':([.50,0,0,.50,0,0,0,0],(255,228,130)),
 'orange':([.60,0,0,.03,0,.07,.30,0],(226,120,40)),
 'linen_dk':([.15,.05,.03,.50,.12,.15,0,0],(140,142,150)),
 'linen':([.18,0,0,.72,0,.10,0,0],(224,204,160)),
 'cream':([.14,0,0,.86,0,0,0,0],(248,236,198)),
 'sk_deep':([.10,.03,.12,.18,.12,.40,.05,0],(108,66,72)),
 'sk_dark':([.15,0,.05,.38,0,.36,.06,0],(172,108,84)),
 'sk_mid':([.14,0,.03,.62,0,.18,.03,0],(222,162,122)),
 'sk_lite':([.13,0,.01,.80,0,.05,.01,0],(246,208,164)),
 'sk_cool':([.10,.05,.02,.40,.10,.25,0,.02],(120,124,128)),
 'rose':([.10,0,.12,.35,0,.18,.18,0],(196,96,84)),
 'leather':([.10,.02,0,.05,.10,.60,.03,.10],(88,50,34)),
 'leather_lt':([.30,0,0,.15,0,.50,.05,0],(164,98,52)),
}
# recipes tuned on Pigment itself (tune.py): what comes off the brush is the wanted colour, no grading after
TUNED=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'tuned.json')))
MIX={k:(TUNED[k]['r'],v[1]) for k,v in MIX.items()}
# dark-to-light ramp per material
RAMP={
 'coat':['ink','night','deep','cobalt','sky','moon'],
 'trousers':['ink','ink','night','deep','cobalt','sky'],
 'shirt':['linen_dk','linen_dk','linen','linen','cream','cream'],
 'hair':['ink','ink','night','deep','cobalt','sky'],
 'scarf':['gold_dk','gold_dk','orange','ochre','chrome','lemon'],
 'boot':['ink','leather','leather','leather_lt','leather_lt','ochre'],
 'skin':['sk_deep','sk_deep','sk_dark','sk_mid','sk_lite','sk_lite'],
 'handle':['ink','leather','leather','leather_lt','ochre','chrome'],
 'ferrule':['night','deep','cobalt','sky','moon','moon'],
 'tuft':['gold_dk','orange','ochre','chrome','chrome','lemon'],
}
# class number in the guide -> material
CLS={1:'coat',2:'coat',3:'coat',4:'shirt',5:'trousers',6:'boot',7:'boot',8:'boot',9:'hair',10:'scarf',11:'handle',12:'ferrule',13:'tuft',20:'skin',21:'skin'}
# value thresholds between ramp steps
STEPS=(.10,.24,.42,.62,.82)
# value = key light, cool back light, open sky, floor
W_KEY,W_RIM,W_SKY=1.25,1.0,.30
# swirls, face, boot and shirt marks tied to the body (author.py)
MARKS=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'marks.json')))
# how much a swirl band moves the value
BAND=.20
BAND_BASE=.03
# light and dark locks in the hair, ribs in the scarf
BAND_HAIR,BAND_SCARF=.13,.13
# ----------------------------------------
R=random.Random(SEED); RN=np.random.RandomState(SEED)
P=sys.argv[1]; OUT=sys.argv[2]; UPTO=int(sys.argv[3]) if len(sys.argv)>3 else 99
os.makedirs(OUT,exist_ok=True)
rd=lambda n:cv2.imread(f'{P}/{n}.exr',-1)[...,:3][...,::-1]
cls=np.round(rd('cls')[...,0]).astype(int); H,W=cls.shape
rest=rd('rest'); nrm=rd('normal'); dep=rd('depth')[...,0]
key=rd('key')[...,0]; rim=rd('rim')[...,0]; sky=rd('sky')[...,0]
fig=cls>0; mats=list(RAMP); mat=np.full((H,W),-1)
for k,m in CLS.items(): mat[cls==k]=mats.index(m)
META=json.load(open(f'{P}/meta.json')); PPM=META['ppm']; YAW=math.radians(50)
R_=np.array((math.cos(YAW),-math.sin(YAW),0)); U_=np.array((0,0,1.)); D_=np.array((-math.sin(YAW),-math.cos(YAW),0))
gy_,gx_=np.mgrid[0:H,0:W]
def to_px(p): return (p@R_-META['cx'])*PPM+W/2, H/2-(p@U_-META['cz'])*PPM, 6-p@D_
BM={k[6:]:np.array(v) for k,v in META['bones'].items()}
# every picture point in the space of the resting head
WP=((gx_-W/2)/PPM+META['cx'])[...,None]*R_+((H/2-gy_)/PPM+META['cz'])[...,None]*U_+(6-dep)[...,None]*D_
Mi=np.linalg.inv(BM['C_Head']); HL=WP@Mi[:3,:3].T+Mi[:3,3]
# bare neck under the scarf reads as a hole: paint it as shirt. Knot at the nape goes to the hair
NECK=(cls==20)&(rest[...,2]<1.336)&(np.abs(rest[...,0])<.14); mat[NECK]=mats.index('shirt')
mat[(cls==10)&(np.abs(rest[...,0]-1)<.1)&(rest[...,1]>.055)&(rest[...,1]<.11)]=mats.index('hair')
FACEZ=(cls==20)&~NECK&(np.abs(rest[...,0])<.14)
V=np.clip(W_KEY*key+W_RIM*rim+W_SKY*sky,0,1.2)
# a small scrap of coat showing between the legs stays in shade, or it reads as a separate thing
lb_,n_=nd.label(np.isin(cls,(1,2,3))); sz_=np.bincount(lb_.ravel()); V=np.where((lb_>0)&(sz_[lb_]<6000),V*.35,V)
def mblur(a,s,m): return nd.gaussian_filter(np.where(m,a,0),s)/np.maximum(nd.gaussian_filter(m.astype(float),s),1e-3)
# ---- phase field: rest-space flow lines, wound into spirals round the swirl centres
x,y,z=rest[...,0],rest[...,1],rest[...,2]; ax=np.abs(x)
per=.060
torso=(np.arctan2(x,-y+.02)*.17+.30*z)/per
slv=(np.arctan2(z-1.33,y)*.055+.45*ax)/per
leg=(np.arctan2(ax-.10,-y)*.085+.22*z)/per
ph=np.where(np.isin(cls,(1,2)),np.where(ax>.20,slv,torso),np.where(cls==3,z/per,np.where(cls==5,leg,z/per)))
ph=np.where(cls==9,x*.38+z*1.0,np.where(cls==10,z*3+y*1.5,ph)); Z=np.exp(2j*np.pi*ph); SW=np.zeros((H,W))
for q_ in MARKS['swirls']:
    grp=np.isin(cls,(1,2)) if q_['g']=='coat' else cls==5; d=rest-np.array(q_['c']); r=np.sqrt((d**2).sum(-1)); rad=q_['r']
    if not (grp&(r<rad)).any(): continue
    th=np.arctan2(d@np.array(q_['e2']),d@np.array(q_['e1'])); w=np.where(grp,np.clip(1.25-(r/rad)**2,0,1)**.8,0)
    Z=Z*(1-w)+w*np.exp(1j*(2*np.pi*r/q_['bw']+q_['s']*th)); SW=np.maximum(SW,w)
band=np.cos(np.angle(Z)); band[~fig]=0
# boot leather that shows through the trouser hem is painted as trousers
_l,_n=nd.label(mat==mats.index('boot'))
if _n:
    _s=np.bincount(_l.ravel()); _s[0]=0; _b=_s<max(2500,_s.max()*.12); _b[0]=False; mat=np.where(_b[_l],mats.index('trousers'),mat)
# ---- direction: along the flow lines on cloth, along the strand on hair, scarf, limbs
def grad(a): return nd.sobel(a,1)/8,nd.sobel(a,0)/8
def tensor(chs,m,s):
    Jx=Jy=Jz=0
    edge=nd.binary_erosion(m,iterations=2)
    for c in chs:
        gx,gy=grad(c); gx=gx*edge; gy=gy*edge
        Jx=Jx+gx*gx; Jy=Jy+gy*gy; Jz=Jz+gx*gy
    f=lambda a:nd.gaussian_filter(a,s); return f(Jx),f(Jy),f(Jz)
def lines(J):
    # double-angle vector of the direction of least change, with strength
    a,b,c=J; t=np.sqrt((a-b)**2+4*c*c)+1e-12; return -(a-b)/t-1j*(2*c)/t, t/(a+b+1e-9)
import detail; FACEM=detail.facemask(globals()); Q=np.zeros((H,W),complex)
for mi,mn in enumerate(mats):
    m=mat==mi
    if m.sum()<50: continue
    s={'hair':7,'scarf':9,'skin':8,'handle':6,'ferrule':6,'tuft':10,'boot':9}.get(mn,10)
    qn,cn=lines(tensor([nrm[...,i] for i in range(3)],m,s))
    if mn in('coat','trousers','shirt'):
        qp,cp=lines(tensor([Z.real,Z.imag],m,5)); w=np.clip(SW*1.6,0,1); q=qp*(.35+.65*w)+qn*cn*.65*(1-w)
        if mn=='shirt': q=qn*cn+qp*.2
    else: q=qn*cn
    q=np.where(m,q,0); q=nd.gaussian_filter(q.real,4)+1j*nd.gaussian_filter(q.imag,4); Q=np.where(m,q,Q)
f_=np.where(FACEM,1.,0); fq=nd.gaussian_filter(np.where(FACEM,Q.real,0),16)+1j*nd.gaussian_filter(np.where(FACEM,Q.imag,0),16); Q=np.where(FACEM,fq/(np.abs(fq)+1e-9)+.5*Q,Q); Q/=np.abs(Q)+1e-9; ang=np.angle(Q)/2; DX,DY=np.cos(ang),np.sin(ang)
swv=np.where(np.isin(mat,(mats.index('coat'),mats.index('trousers'))),BAND_BASE+(BAND-BAND_BASE)*np.clip(SW*1.5,0,1),0)
swv=np.where(mat==mats.index('hair'),BAND_HAIR,np.where(mat==mats.index('scarf'),BAND_SCARF,swv)); VB=V+swv*band
# ---- strokes
S=[]
def trace(px,py,L,ok,step=5):
    def go(sg):
        q=[];cx,cy=px,py;dx,dy=DX[int(cy),int(cx)]*sg,DY[int(cy),int(cx)]*sg;l=0
        while l<L/2:
            cx+=dx*step;cy+=dy*step;l+=step;i,j=int(cy),int(cx)
            if not(0<=i<H and 0<=j<W) or not ok[i,j]: break
            nx,ny=DX[i,j],DY[i,j]
            if nx*dx+ny*dy<0: nx,ny=-nx,-ny
            dx,dy=.5*dx+.5*nx,.5*dy+.5*ny; n=math.hypot(dx,dy)+1e-9;dx/=n;dy/=n;q.append((cx,cy))
        return q
    return go(-1)[::-1]+[(px,py)]+go(1)
# strokes start from fixed places on the cloth and skin (idea and hash from the Quadra and Vektor thread), so the paint moves with him and does not flicker
RP=rest*PPM; tb=(cls>=9)&(cls<=13); RP=np.where(tb[...,None],np.stack([rest[...,0]*1000,rest[...,1]*480,rest[...,2]*70],-1),RP)+(cls*7777)[...,None]*np.array([1,0,0])
def hsh(c,k):
    c=c.astype(np.int64); h=(c[...,0]*73856093)^(c[...,1]*19349663)^(c[...,2]*83492791)^((k*2654435761)&0x7fffffff); h=(h^(h>>13))*1274126177&0x7fffffff; h=(h^(h>>16))*668265263&0x7fffffff; return (h^(h>>11))&0x7fffffff
def seeds(m,gap):
    key=sys._getframe(1).f_lineno*50+globals().get('mi',0); g=gap*SEED_GAP; ys,xs=np.where(m)
    if not len(ys): return []
    q=RP[ys,xs]/g; c=np.floor(q); j=np.stack([hsh(c,k+3)%1000/1000 for k in(1,2,3)],-1)*.7+.15; d=((q-c-j)**2).sum(-1); h=hsh(c,gap+key*31)
    _,g_=np.unique(c.astype(np.int64),axis=0,return_inverse=True); g_=g_.ravel(); o=np.lexsort((d,g_)); first=np.r_[True,g_[o][1:]!=g_[o][:-1]]; o=o[first]; o=o[np.argsort(h[o],kind='stable')]
    def it():
        for i in o: R.seed(int(h[i])); yield int(xs[i]),int(ys[i])
    return it()
# cell size against the old picture grid: a slanted surface cuts more cells than a flat grid
SEED_GAP=1.55
def put(stage,brush,mix,d,pts,pr=(.55,1,.45),**ex):
    if len(pts)<2: return
    n=len(pts); s=[]
    for i,(a,b) in enumerate(pts):
        t=i/(n-1); p=pr[0]+(pr[1]-pr[0])*min(1,t*4) if t<.6 else pr[1]+(pr[2]-pr[1])*(t-.6)/.4
        s.append((a,b,p))
    S.append(dict(stage=stage,brush=brush,mix=mix,d=d,pts=s,ex=ex))
def rampmix(mn,v,j=.05):
    v+=R.gauss(0,j); return RAMP[mn][sum(v>t for t in STEPS)]
def inner(m,k): return nd.distance_transform_edt(m)>k
SM={'coat':1,'trousers':1,'shirt':1}
# value shift per material: hair stays night-dark, linen keeps cool shadows
SHIFT={'hair':(.76,-.0),'scarf':(1,.10),'shirt':(.80,-.02),'boot':(.85,0),'skin':(.95,.02)}
# lying on the floor the hair is in shadow: lift it so the blue locks show
if META.get('turn'): SHIFT['hair']=(.95,.16)
VS={mi:mblur(VB,3,mat==mi)*SHIFT.get(mn,(1,0))[0]+SHIFT.get(mn,(1,0))[1] for mi,mn in enumerate(mats)}
for mi,mn in enumerate(mats):
    m=mat==mi
    if m.sum()<50: continue
    big=mn in SM; small=mn in('handle','ferrule','skin')
    edt=nd.distance_transform_edt(m)
    # stage 0: dark mass of every shape, opaque
    d0=44 if big else 14 if small else 26
    dk=lambda v:RAMP[mn][0 if v<.18 else 1 if v<.5 else 2]
    for px,py in seeds(m,int(d0*.42)):
        dd=min(d0,max(8,edt[py,px]*1.7)); put(0,'round',dk(VS[mi][py,px]),dd,trace(px,py,d0*2.4,edt>dd*.40),(.9,1,.8))
    # one clean pass along the inside of the edge, so the shape is sharp
    de=min(15,d0*.6); E=(edt>de*.40)&(edt<=de*.40+2.2)
    for p in detail.chains(E,14):
        q=detail.smooth(p,5)
        for i in range(0,len(q)-1,10): sg=q[i:i+13]; a,b=sg[len(sg)//2]; put(0,'round',dk(VS[mi][min(H-1,int(b)),min(W-1,int(a))]),de,sg,(.95,1,.9))
    if mn=='skin': edt=np.where(FACEM,0,edt)
    # stage 1: middle tones, thick directional marks
    d1=24 if big else 11 if small else 17
    for px,py in seeds(m,int(d1*.55)):
        dd=min(d1,max(6,edt[py,px]*1.6+4)); put(R.choice((1,1.5)),'filbert' if dd>12 else 'round',rampmix(mn,VS[mi][py,px]),dd*R.uniform(.8,1.15),trace(px,py,R.uniform(3.2,6)*d1,edt>dd*.22))
# stage 2: swirl ribbons on coat and trousers: long marks riding one band each
for mn in('coat','trousers'):
    mi=mats.index(mn); m=mat==mi; edt=nd.distance_transform_edt(m)
    for lo,hi,shift,mixf,d,gap in((-1.1,-.80,-.10,0,15,13),(.80,1.1,.16,0,17,13)):
        zone=m&(band>lo)&(band<hi)&(SW>.25); ok=m&(edt>5)&((band>lo-.0) if lo>0 else (band<hi+.12))&(SW>.10)
        if lo>0: ok=m&(edt>5)&(band>.62)&(SW>.10)
        for px,py in seeds(zone,gap):
            v=VS[mi][py,px]+shift; put(2,'round',rampmix(mn,v,.03),d*R.uniform(.8,1.1),trace(px,py,R.uniform(90,200),ok),(.5,1,.3))
    # chrome strokes ride the crest where the lamp hits
    zone=m&(band>.93)&(SW>.35)&(key>.16); ok=m&(edt>5)&(band>.7)&(SW>.2)
    for px,py in seeds(zone,24): put(3,'round',R.choice(['chrome','chrome','ochre']),11*R.uniform(.8,1.15),trace(px,py,R.uniform(50,130),ok),(.4,1,.25))
# stage 3: lights on the ridges
for mi,mn in enumerate(mats):
    m=mat==mi
    if m.sum()<50 or mn=='skin': continue
    v=VS[mi]; ridge=v-mblur(VB,14,m); edt=nd.distance_transform_edt(m); z3=m&(ridge>.035)&(v>.30)
    d=12 if mn in SM else 8
    for px,py in seeds(z3,int(d*1.3)): put(3,'round',rampmix(mn,v[py,px]+.16,.04),d*R.uniform(.75,1.1),trace(px,py,R.uniform(3,8)*d,m&(ridge>.0)&(edt>2)),(.5,1,.3))
    z4=m&(key>.42)&(mn in('coat','trousers','hair'))
    for px,py in seeds(z4,30 if mn!='hair' else 44): put(4,'round',R.choice(['chrome','chrome','lemon']),(9 if mn!='hair' else 6.5)*R.uniform(.8,1.2),trace(px,py,R.uniform(35,85),m&(edt>4)&(key>.3)),(.4,1,.25))
detail.run(globals())
# ---- write recording
S=[s for s in S if s['stage']<=UPTO]; S.sort(key=lambda s:s['stage'])
# medium: how much old paint the brush picks up and how thick it lays, per stage
XF={0:(0,1.8),1:(.04,1.7),1.5:(.02,1.8),2:(.0,1.8),3:(.0,1.9),4:(.0,1.9),5:(.0,1.8),6:(.0,1.9)}
# strokes between two dryings: fewer = marks stay separate, more = wet paint melts together
DRY_EVERY={0:9999,1:60,1.5:40,2:25,3:40,4:20,5:25,6:20}
nd_=0
ev=[{'type':'clear','surface':'canvas'}]; load={}; st=None
for i,s in enumerate(S):
    nd_+=1
    if st is not None and (s['stage']!=st or nd_>=DRY_EVERY[st]): ev.append({'type':'dry_canvas'}); nd_=0
    st=s['stage']; b=s['brush']
    if load.get(b)!=s['mix']:
        ev+=[{'type':'set_mix','brush':b,'recipe':MIX[s['mix']][0],'clean':True},{'type':'auto_flow','brush':b,'enabled':True}]; load[b]=s['mix']
    pk,ld=XF[st]; e={'type':'stroke','id':f's{i}','group':f'f{st}','surface':'canvas','brush':b,'diameter':round(s['d'],1),'transfer':{'pickup':pk,'laydown':ld},
      'samples':[{'x':round(a,1),'y':round(c,1),'pressure':round(p,3),'timestamp_ms':16*k} for k,(a,c,p) in enumerate(s['pts'])]}
    if b=='round': e['round_pressure']=True
    if b=='filbert': e['filbert_sweep']=True; e['auto_follow']=True
    ev.append(e)
rec=detail.wrap(ev,W,H); json.dump(rec,open(f'{OUT}/rec.json','w'))
# ---- quick preview
im=np.full((H,W,3),(90,90,90),'u1')
for s in S:
    c=np.array(MIX[s['mix']][1]); n=4
    for k in range(n):
        o=(k-(n-1)/2)*s['d']/n; cc=tuple(int(v) for v in np.clip(c*(1+.13*RN.randn()),0,255)); pts=s['pts']
        for a,b in zip(pts[:-1],pts[1:]):
            dx,dy=b[0]-a[0],b[1]-a[1]; l=math.hypot(dx,dy)+1e-6; nx,ny=-dy/l,dx/l; q=(a[2]+b[2])/2
            cv2.line(im,(int(8*(a[0]+nx*o*q)),int(8*(a[1]+ny*o*q))),(int(8*(b[0]+nx*o*q)),int(8*(b[1]+ny*o*q))),cc,max(1,int(s['d']*q/n+1)),cv2.LINE_AA,3)
cv2.imwrite(f'{OUT}/prev.png',im[...,::-1]); print('strokes',len(S),{k:sum(s['stage']==k for s in S) for k in range(7)})
