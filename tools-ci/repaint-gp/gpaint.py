"""Gilda and Pointelle repaint: guide passes -> Pigment Studio strokes. Base method = Nocturne's paint2.py; the mark is each painter's own.
python3.11 gpaint.py mosaic|dot OUTDIR"""
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np,sys,json,random,math
from scipy import ndimage as nd
from scipy.spatial import cKDTree
import detail; from detail import chains,smooth,curve
from mixes import MIX as WANT
FID,OUT=sys.argv[1:3]; os.makedirs(OUT,exist_ok=True); P=sys.argv[3] if len(sys.argv)>3 else f'ps_{FID}'
# ---------------- CONFIG ----------------
SEED=7
# '' | shut (knocked out) | smile (win)
MOOD=os.environ.get('MOOD','')
TUNED=json.load(open('tuned_gp.json')); MIX={k:(TUNED[k]['r'],TUNED[k]['c']) for k in WANT}
STEPS=(.12,.27,.45,.64,.84)
W_KEY,W_RIM,W_SKY=1.15,.75,.30
# class -> material; dark-to-light ramp per material
MATS={
 'mosaic':({1:'robe',2:'robe',6:'shoe',9:'hair',14:'orn',15:'disc',20:'skin',21:'skin'},
  {'robe':['bronze','bronze','gold_dk','gold_dk','gold','gold_lt'],'shoe':['umber','oxblood','oxblood','coralred','coralred','gold'],'hair':['ink','umber','umber','bronze','sienna','gold_dk'],
   'orn':['bronze','gold_dk','gold','gold_lt','leaf','leaf'],'disc':['bronze','gold_dk','gold','gold_lt','gold_lt','leaf'],'skin':['sk_deep','sk_deep','sk_dark','sk_mid','sk_lite','sk_lite']}),
 'dot':({4:'jacket',5:'skirt',6:'shoe',9:'hair',11:'stick',12:'canopy',13:'canopy_in',14:'pom',16:'hat',17:'ribbon',20:'skin',21:'skin'},
  {'jacket':['navy','navy','ultra','violet','violet','lilac'],'skirt':['navy','navy','ultra','ultra','cobalt','sky'],'shoe':['ink','ink','umber','oxblood','sienna','orange'],'hair':['sienna','sienna','coralred','orange','orange','yellow'],
   'stick':['umber','umber','sienna','orange','gold_lt','leaf'],'canopy':['magenta','magenta','coralred','coralred','orange','pink'],'canopy_in':['violet','violet','magenta','magenta','coralred','pink'],
   'pom':['orange','orange','yellow','yellow','leaf','cream'],'hat':['sienna','sienna','orange','orange','yellow','leaf'],'ribbon':['navy','peacock','peacock','cobalt','sky','mint'],'skin':['sk_deep','sk_deep','sk_dark','sk_mid','sk_lite','sk_lite']}),
}
# ----------------------------------------
R=random.Random(SEED); RN=np.random.RandomState(SEED); CLSM,RAMP=MATS[FID]
rd=lambda n:cv2.imread(f'{P}/{n}.exr',-1)[...,:3][...,::-1]
cls=np.round(rd('cls')[...,0]).astype(int); H,W=cls.shape; rest=rd('rest'); nrm=rd('normal'); dep=rd('depth')[...,0]; key=rd('key')[...,0]; rim=rd('rim')[...,0]; sky=rd('sky')[...,0]
fig=cls>0; mats=list(RAMP); mat=np.full((H,W),-1)
for k,m in CLSM.items(): mat[cls==k]=mats.index(m)
# hair seen through the gap of the eyelid counts as skin
if 'hair' in mats:
    lb,n_=nd.label(mat==mats.index('hair')); sz=nd.sum(lb>0,lb,range(n_+1)); mat[(lb>0)&(sz[lb]<500)]=mats.index('skin')
ys,xs=np.where(fig); M_=24; CROP=(max(0,xs.min()-M_),max(0,ys.min()-M_)); CROP+=((min(W,xs.max()+M_)-CROP[0]+7)//8*8,(min(H,ys.max()+M_)-CROP[1]+7)//8*8); CROP=tuple(int(v) for v in CROP); print('crop',CROP)
V=np.clip(W_KEY*key+W_RIM*rim+W_SKY*sky,0,1.15)
def mblur(a,s,m): return nd.gaussian_filter(np.where(m,a,0),s)/np.maximum(nd.gaussian_filter(m.astype(float),s),1e-3)
def grad(a): return nd.sobel(a,1)/8,nd.sobel(a,0)/8
def tensor(chs,m,s):
    Jx=Jy=Jz=0; edge=nd.binary_erosion(m,iterations=2)
    for c in chs: gx,gy=grad(c); gx=gx*edge; gy=gy*edge; Jx=Jx+gx*gx; Jy=Jy+gy*gy; Jz=Jz+gx*gy
    f=lambda a:nd.gaussian_filter(a,s); return f(Jx),f(Jy),f(Jz)
def lines(J): a,b,c=J; t=np.sqrt((a-b)**2+4*c*c)+1e-12; return -(a-b)/t-1j*(2*c)/t,t/(a+b+1e-9)
FB={'mosaic':(717+80,84+136,886+80,302+136),'dot':(953+15,175+108,1118+15,380+108)}[FID]; FDX,FDY=(80,136) if FID=='mosaic' else (15,108)
_a=np.load(f'{os.environ.get("FACEPTS","old_ps_"+FID+"/body.npz")}'); _b=np.load(f'{P}/body.npz'); _nb=dict(zip(_b['oid'].tolist(),zip(_b['x'].tolist(),_b['y'].tolist())))
_k=np.array([o in _nb for o in _a['oid'].tolist()])&(_a['d']<np.inf); _ax=np.c_[_a['x'],_a['y']][_k]; _ad=_a['d'][_k]; _bx=np.array([_nb[o] for o in _a['oid'][_k].tolist()]); _t=cKDTree(_ax)
def warp(x,y):
    # a point painted on the first body moves with the body points next to it (front side only)
    i=np.array(_t.query_ball_point((x,y),16) or [_t.query((x,y))[1]]); i=i[_ad[i]<_ad[i].min()+.035]; w=np.exp(-((_ax[i]-(x,y))**2).sum(1)/60); w/=w.sum(); d=((_bx[i]-_ax[i])*w[:,None]).sum(0); return float(x+d[0]),float(y+d[1])
_m=[warp(x,y) for x,y in((FB[0]+60,FB[1]+60),(FB[2]-20,FB[1]+60),(FB[0]+60,FB[3]-40),(FB[2]-40,FB[3]-50))]; FB=(int(min(p[0] for p in _m)-75),int(min(p[1] for p in _m)-75),int(max(p[0] for p in _m)+55),int(max(p[1] for p in _m)+70)); print('face box',FB)
FACEM=np.zeros((H,W),bool); FACEM[FB[1]:FB[3],FB[0]:FB[2]]=True; FACEM&=mat==mats.index('skin')
Q=np.zeros((H,W),complex)
for mi,mn in enumerate(mats):
    m=mat==mi
    if m.sum()<50: continue
    q,c=lines(tensor([nrm[...,i] for i in range(3)],m,{'hair':7,'skin':16}.get(mn,10))); q=np.where(m,q*c,0); qs=14 if mn=='skin' else 5; q=nd.gaussian_filter(q.real,qs)+1j*nd.gaussian_filter(q.imag,qs); Q=np.where(m,q,Q)
Q/=np.abs(Q)+1e-9; ang=np.angle(Q)/2; DX,DY=np.cos(ang),np.sin(ang)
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
def seeds(m,gap):
    ys,xs=np.mgrid[0:H:gap,0:W:gap]; ys=(ys+RN.randint(0,gap,ys.shape)).ravel(); xs=(xs+RN.randint(0,gap,xs.shape)).ravel()
    k=(ys<H)&(xs<W); ys,xs=ys[k],xs[k]; k=m[ys,xs]; p=list(zip(xs[k].tolist(),ys[k].tolist())); R.shuffle(p); return p
def clothpts(m,p3,pitch,seed=0,gap=0):
    """one fixed random spot per small cell of the cloth, found in this picture: [(x,y,own number)], same spots in every picture"""
    yy,xx=np.where(m)
    if len(yy)<60: return []
    p=p3[yy,xx].astype(float); cell=np.floor(p/pitch+seed*.37).astype(np.int64); h=(cell[:,0]*73856093)^(cell[:,1]*19349663)^(cell[:,2]*83492791); _,first,inv=np.unique(h,return_index=True,return_inverse=True)
    uc=cell[first]; hh=((h[first]&0x7fffffff)+seed*7919)&0x7fffffff; rs=np.stack([((hh*k)%10007)/10007. for k in(7,131,2017)],1); tgt=(uc-seed*.37+.15+.70*rs)*pitch; D=((p-tgt[inv])**2).sum(1); o=np.lexsort((D,inv)); f=np.r_[True,inv[o][1:]!=inv[o][:-1]]; b=o[f]; k=D[b]<(pitch*.62)**2; hs=hh[inv[b]]; b=b[k]; hs=hs[k]
    q=np.argsort((hs*48271)%2147483647); b=b[q]; hs=hs[q]
    if gap:
        X=np.c_[xx[b],yy[b]].astype(float); t=cKDTree(X); dr=np.zeros(len(X),bool)
        for i in range(len(X)):
            if not dr[i]:
                for j in t.query_ball_point(X[i],gap):
                    if j!=i: dr[j]=True
        b=b[~dr]; hs=hs[~dr]
    return list(zip(xx[b].tolist(),yy[b].tolist(),hs.tolist()))
def put(stage,brush,mix,d,pts,pr=(.55,1,.45)):
    if len(pts)<2: return
    n=len(pts); s=[]
    for i,(a,b) in enumerate(pts):
        t=i/(n-1); p=pr[0]+(pr[1]-pr[0])*min(1,t*4) if t<.6 else pr[1]+(pr[2]-pr[1])*(t-.6)/.4
        s.append((a,b,p))
    S.append(dict(stage=stage,brush=brush,mix=mix,d=d,pts=s))
def dot(stage,mix,d,x,y): S.append(dict(stage=stage,brush='round',mix=mix,d=d,pts=[(x-.6,y,1),(x,y,1),(x+.6,y,1)]))
def rampmix(mn,v,j=.05): v+=R.gauss(0,j); return RAMP[mn][sum(v>t for t in STEPS)]
VS={mi:mblur(V,3,mat==mi) for mi in range(len(mats))}
def base(mi,mn,d0,dkf=None,mid=True,d1=20):
    m=mat==mi
    if mn=='skin': m=m&~FACEM
    if m.sum()<50: return
    edt=nd.distance_transform_edt(m); v=VS[mi]; dk=dkf or (lambda v:RAMP[mn][0 if v<.2 else 1 if v<.5 else 2])
    if mn=='skin': dk=lambda v:'sk_mid' if v<.30 else 'sk_lite'
    for px,py in seeds(m,max(3,int(d0*.42))):
        dd=min(d0,max(8,edt[py,px]*1.7)); put(0,'round',dk(v[py,px]),dd,trace(px,py,d0*2.4,edt>dd*.40),(.9,1,.8))
    de=min(15,d0*.6); E=(edt>de*.40)&(edt<=de*.40+2.2)
    for p in chains(E,14):
        q=smooth(p,5)
        for i in range(0,len(q)-1,10): sg=q[i:i+13]; a,b=sg[len(sg)//2]; put(0,'round',dk(v[min(H-1,int(b)),min(W-1,int(a))]),de,sg,(.95,1,.9))
    if mid:
        e2=np.where(FACEM,0,edt) if mn=='skin' else edt
        for px,py in seeds(m&(e2>0),max(3,int(d1*.55))):
            dd=min(d1,max(6,edt[py,px]*1.6+4)); put(R.choice((1,1.5)),'round',(dk(v[py,px]) if mn=='skin' else rampmix(mn,v[py,px])),dd*R.uniform(.8,1.15),trace(px,py,R.uniform(3,5.5)*d1,edt>dd*.22))
# ---------- shared: face, hands, drawing lines, edge light
def face():
    # soft skin: broad tones first, then wet strokes that melt into them; no loose marks
    # the throat lies in the shade of the jaw: a plane from the chin up to the ear
    cx,cy=warp(*((868+FDX,256+FDY) if FID=='mosaic' else (1094+FDX,340+FDY))); c0=rest[int(cy),int(cx)]; thr=c0[2]-.006+.40*np.clip(rest[...,1]-c0[1],0,.2); nk=nd.gaussian_filter((rest[...,2]<thr).astype(float),4); print('chin',c0)
    v=mblur((key*.95+rim*.25+sky*.42)*(1-.50*nk),5,FACEM); e=nd.distance_transform_edt(FACEM); T=(.17,.30,.46,1.02); C=('sk_deep','sk_dark','sk_mid','sk_lite','cream')
    # long strokes down the face, few and wide, so the paint lies flat; the tones overlap by a half step
    ax,ay=(.24,.97); u=lambda x,y:(x-FB[0])*ay-(y-FB[1])*ax
    def sweep(st,gap,d,L,sel=None,j=.0):
        pts=[(px,py) for px,py in seeds(FACEM,2)]; used=[]
        for px,py in pts:
            dd=min(d,e[py,px]*2.0)
            if dd<7: continue
            U=u(px,py); W_=px*ax+py*ay
            if any(abs(U-a_)<gap*dd/d and abs(W_-b_)<L*.55*dd/d for a_,b_ in used): continue
            q=v[py,px]+R.gauss(0,j)
            if sel and not sel(q): continue
            used.append((U,W_)); go=lambda s_:[(px+s_*ax*k,py+s_*ay*k) for k in range(4,int(L/2),4)]
            p=[]
            for s_ in(-1,1):
                g=[]
                for x,y in go(s_):
                    if not(0<=int(y)<H and 0<=int(x)<W) or e[int(y),int(x)]<dd*.46 or abs(v[int(y),int(x)]-v[py,px])>.10: break
                    g.append((x,y))
                p=g[::-1]+[(px,py)] if s_<0 else p+g
            if len(p)<2: p=[(px-1,py-1),(px,py),(px+1,py+1)]
            put(st,'round',C[sum(q>t for t in T)],dd,p,(1,1,1))
    sweep(1,9,24,60); sweep(1,6,11,26)
    sweep(3,8,18,46,j=.02)
    # clean outline of the face: one wet stroke along the edge, in the tone that is there
    for p in chains((e>4.2)&(e<=6.4),20):
        q=smooth(p,7)
        for i in range(0,len(q)-1,16): sg=q[i:i+20]; a,b=sg[len(sg)//2]; put(3,'round',C[sum(v[min(H-1,int(b)),min(W-1,int(a))]>t for t in T)],9,sg,(1,1,.95))
    f=lambda L:[warp(x+FDX,y+FDY) for x,y in L]
    if FID=='mosaic':
        F=[(3,'sk_mid',21,[(800,201),(820,206),(838,207)]),(3,'pink',10,[(810,204),(820,206),(828,207)]),(4,'cream',8,[(866,186),(872,196)]),
         # brows, heavy lids, lashes, iris
         (5,'umber',5.5,[(804,156),(818,147),(834,145),(848,150)]),(5,'umber',5,[(856,149),(864,143),(870,145)]),
         (5,'sk_dark',5.5,[(808,162),(820,155),(834,156),(842,163)]),(5,'cream',8,[(818,166),(828,167),(836,167)]),(5,'peacock',10,[(827,165),(828,168)]),(6,'peacock',8.5,[(827.5,165),(828,166)]),(6,'ink',3.6,[(828,164),(828.5,165)]),(5,'ink',6,[(812,167),(820,161),(830,159),(840,164),(845,168)]),(5,'sk_dark',4,[(818,173),(828,174),(838,171)]),
         (5,'cream',6,[(860,163),(866,164)]),(5,'peacock',6.5,[(864,162),(865,165)]),(5,'ink',5.5,[(857,163),(862,158),(868,158)]),
         # nose, mouth
         (5,'sk_dark',4.5,[(848,154),(848,164),(850,174)]),(5,'sk_dark',4,[(852,190),(850,198)]),(5,'sk_deep',4.5,[(853,202),(862,205),(872,203)]),(5,'cream',6,[(866,166),(873,180),(880,192)]),
         (5,'coralred',7,[(852,226),(864,221),(878,221)]),(5,'oxblood',4.5,[(850,228),(864,225),(880,225)]),(5,'coralred',8,[(858,232),(868,233),(878,231)]),(6,'pink',4,[(866,232),(874,231)]),(5,'sk_dark',4.5,[(860,241),(868,242),(876,240)]),
         (5,'sk_dark',4,[(776,246),(790,254),(806,261)]),(5,'umber',15,[(740,236),(740,239)]),(6,'gold_lt',10,[(740,236),(740,239)]),(5,'umber',14,[(740,252),(740,272)]),(6,'gold_lt',9,[(740,252),(740,262)]),(6,'peacock',9,[(740,268),(740,271)])]
    else:
        F=[(3,'sk_mid',22,[(1026,274),(1042,279),(1056,281)]),(4,'cream',8,[(1090,262),(1096,274)]),
         (5,'sienna',6.5,[(1040,238),(1052,232),(1066,232),(1078,237)]),(5,'sienna',6,[(1094,236),(1102,231),(1110,234)]),
         (5,'cream',9,[(1054,250),(1062,251),(1070,250)]),(5,'cobalt',10.5,[(1064,248),(1065,251)]),(6,'cobalt',9.5,[(1064.5,248.5),(1065,249.5)]),(6,'ink',4,[(1065,247.5),(1065.5,248.5)]),(5,'ink',6.5,[(1048,250),(1056,243),(1066,242),(1076,248)]),(5,'sk_dark',4,[(1054,257),(1064,258),(1074,254)]),(6,'cream',3,[(1061,246),(1062,247)]),
         (5,'cream',7,[(1100,250),(1106,251)]),(5,'cobalt',9,[(1104,248),(1105,251)]),(6,'ink',3.6,[(1105,247.5),(1105.5,248.5)]),(5,'ink',6,[(1097,247),(1103,243),(1111,245)]),
         (5,'sk_dark',4,[(1087,246),(1087,254),(1086,262)]),(5,'sk_deep',4.5,[(1083,284),(1092,287),(1102,286)]),(5,'cream',6,[(1096,266),(1102,274)]),
         (5,'coralred',6.5,[(1078,307),(1090,302),(1104,303)]),(5,'oxblood',4,[(1076,309),(1090,308),(1108,307)]),(5,'coralred',7.5,[(1082,314),(1094,316),(1104,313)]),(6,'pink',4,[(1090,314),(1100,313)]),(5,'sk_dark',5.5,[(1084,325),(1094,328),(1104,324)]),
         (5,'sk_dark',4,[(1034,326),(1046,336),(1060,343)]),(5,'navy',13,[(972,300),(972,303)]),(6,'yellow',9,[(972,300),(972,303)])]
    # knocked out: shut lids, mouth a little open. win: small smile
    if MOOD:
        x0,y0,x1,y1=(806,157,872,176) if FID=='mosaic' else (1044,240,1114,260); mx=[i for i,(st,c,w,p) in enumerate(F) if c in('oxblood','coralred')]; cx=lambda p:sum(q[0] for q in p)/len(p); cy=lambda p:sum(q[1] for q in p)/len(p)
        if MOOD=='shut':
            F=[(st,c,w+(3 if c=='oxblood' else 0),p) for st,c,w,p in F if not(x0<cx(p)<x1 and y0<cy(p)<y1) and p[0] not in((776,246),(1034,326))]
            F+=[(5,'sk_mid',9,[(816,163),(828,164),(840,164)]),(6,'ink',5.5,[(811,167),(820,171),(831,172),(845,168)]),(6,'ink',4.5,[(858,167),(866,167)])] if FID=='mosaic' else [(5,'sk_mid',9,[(1054,248),(1063,249),(1071,248)]),(6,'ink',5.5,[(1047,251),(1056,256),(1066,256),(1077,250)]),(6,'ink',4.5,[(1097,251),(1104,254),(1111,249)])]
        else:
            # corners of the mouth go up
            m0,m1=min(F[i][3][0][0] for i in mx),max(F[i][3][-1][0] for i in mx); lift=lambda x:-4.5*abs((x-(m0+m1)/2)/((m1-m0)/2))**2+1.5; F=[(st,c,w,[(x,y+lift(x)) for x,y in p]) if i in mx else (st,c,w,p) for i,(st,c,w,p) in enumerate(F)]
    for st,c,w,p in F: put(st,'round',c,w,curve(f(p)) if len(p)>2 else f(p),(.75,1,.4))
def hairline(cols,w=15):
    # smooth, soft line of hair over the edge of the forehead and temple
    hm=nd.binary_dilation(mat==mats.index('hair'),iterations=6); e=nd.distance_transform_edt(FACEM); E=(e>.5)&(e<=2.6)&hm; bx,by=warp(*((852+FDX,140+FDY) if FID=='mosaic' else (1090+FDX,228+FDY))); E[max(0,int(by)-14):,int(bx):]=False
    for p in chains(nd.binary_dilation(E),40):
        a=np.array(p,float); a=np.stack([nd.gaussian_filter1d(a[:,i],16,mode='nearest') for i in(0,1)],1)[::4]; i=0
        while i<len(a)-4:
            n=R.randint(9,18); put(5,'round',R.choice(cols),w*R.uniform(.8,1.1),[tuple(q) for q in a[i:i+n]],(.8,1,.5)); i+=max(4,n-5)
def hands():
    m=(mat==mats.index('skin'))&~FACEM; m[:int(FB[3])+10,FB[0]-40:FB[2]+10]=False; mn=nd.minimum_filter(np.where(fig,dep,99),3); L=(dep-mn>.0055)&nd.binary_erosion(m,iterations=2)
    for p in chains(nd.binary_dilation(L),12): put(5,'round','sk_deep',4.6,smooth(p,5),(.6,1,.4))
def pick(cols,x,y,cell=.022):
    # colour chosen by the place on the cloth, so the outline does not flicker from picture to picture
    q=np.floor(rest[min(H-1,int(y)),min(W-1,int(x))]/cell).astype(np.int64); return cols[int((q[0]*73856093^q[1]*19349663^q[2]*83492791)&0x7fffffff)%len(cols)]
def drawlines(col,w,skip=(),dots=None):
    mn=nd.minimum_filter(np.where(fig,dep,99),5); ins=nd.binary_erosion(fig,iterations=6); b=np.zeros((H,W),bool)
    for a in range(len(mats)): b|=nd.binary_dilation(mat==a,iterations=2)&(mat>a)
    L=nd.binary_dilation(((dep-mn>.035)&ins)|(b&ins),iterations=2)&fig&~nd.binary_dilation(FACEM,iterations=3)
    for s in skip: L&=mat!=mats.index(s)
    for p in chains(L,26):
        q=smooth(p); i=0
        while i<len(q)-4:
            if dots: x,y=q[i]; dot(5,pick(col,x,y),w*R.uniform(.8,1.15),x,y); i+=dots
            else: n=R.randint(16,46); put(5,'round',R.choice(col),w*R.uniform(.7,1.15),q[i:i+n],(.4,1,.25)); i+=n+R.randint(2,8)
def edgelight(warm,cool,wd=10,share=.8,dots=None):
    NEARF=nd.binary_dilation(FACEM,iterations=60); NEARF[:FB[3]-70]=nd.binary_dilation(FACEM,iterations=14)[:FB[3]-70]; NEARF|=nd.binary_dilation(mat==mats.index('skin'),iterations=16)
    e=nd.distance_transform_edt(fig); E=(e>wd*.35)&(e<wd*.35+3)
    for p in chains(E,40):
        q=smooth(p); i=0
        while i<len(q)-5:
            n=dots or R.randint(9,30); seg=q[i:i+n]; x,y=[int(v) for v in seg[len(seg)//2]]; b=slice(max(0,y-6),y+7),slice(max(0,x-6),x+7); k,r=key[b].max(),rim[b].max(); sk=mat[y,x]==mats.index('skin')
            if not sk and not NEARF[y,x] and R.random()<share+.3*(max(k,r)>.3):
                mix=pick(warm if k>.22 else cool,x,y)
                if dots: dot(6,mix,wd*R.uniform(.85,1.1),x,y)
                else: put(6,'round',mix,wd*R.uniform(.7,1.1),seg,(.4,1,.3))
            i+=n if dots else n+R.randint(3,11)
import importlib
if os.environ.get('FACEONLY'):
    CROP=(FB[0]-20,FB[1]-20,(FB[2]-FB[0]+40)//8*8,(FB[3]-FB[1]+40)//8*8); face()
else: importlib.import_module('mark_'+FID).run(globals())
# ---------- recording
XF={0:(0,1.8),1:(.04,1.7),1.5:(.02,1.8),1.7:(.30,.60),2:(0,1.9),3:(0,1.9),4:(0,1.9),5:(0,1.8),6:(0,1.9)}
DRY={0:9999,1:60,1.5:40,1.7:9999,2:60,3:60,4:40,5:40,6:30}
if FID=='dot': DRY.update({2:220,3:220,4:220})
S.sort(key=lambda s:s['stage']); ev=[{'type':'clear','surface':'canvas'}]; load={}; st=None; c_=0
for i,s in enumerate(S):
    c_+=1; k=int(s['stage']) if s['stage'] not in(1.5,1.7) else s['stage']
    if st is not None and (s['stage']!=st or c_>=DRY[k] and not s.get('wet')): ev.append({'type':'dry_canvas'}); c_=0
    st=s['stage']; b=s['brush']
    if load.get(b)!=s['mix']: ev+=[{'type':'set_mix','brush':b,'recipe':MIX[s['mix']][0],'clean':True},{'type':'auto_flow','brush':b,'enabled':True}]; load[b]=s['mix']
    pk,ld=XF[k]; e={'type':'stroke','id':f's{i}','group':f'f{st}','surface':'canvas','brush':b,'diameter':round(s['d'],1),'transfer':{'pickup':pk,'laydown':ld},'samples':[{'x':round(a-CROP[0],1),'y':round(c-CROP[1],1),'pressure':round(p,3),'timestamp_ms':16*k2} for k2,(a,c,p) in enumerate(s['pts'])]}
    if b=='round': e['round_pressure']=True
    ev.append(e)
json.dump(detail.wrap(ev,CROP[2],CROP[3]),open(f'{OUT}/rec.json','w')); cv2.imwrite(f'{OUT}/skin.png',(FACEM*255).astype('u1')[CROP[1]:CROP[1]+CROP[3],CROP[0]:CROP[0]+CROP[2]]); json.dump({'crop':CROP},open(f'{OUT}/crop.json','w'))
im=np.full((H,W,3),(90,96,104),'u1')
for s in S:
    c=np.array(MIX[s['mix']][1]); cc=tuple(int(v) for v in np.clip(c*(1+.06*RN.randn()),0,255)); pts=s['pts']
    for a,b in zip(pts[:-1],pts[1:]): cv2.line(im,(int(8*a[0]),int(8*a[1])),(int(8*b[0]),int(8*b[1])),cc,max(1,int(s['d']*(a[2]+b[2])/2)),cv2.LINE_AA,3)
cv2.imwrite(f'{OUT}/prev.png',im[CROP[1]:CROP[1]+CROP[3],CROP[0]:CROP[0]+CROP[2],::-1]); print('strokes',len(S))
