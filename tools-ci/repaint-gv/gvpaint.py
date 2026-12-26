"""Quadra and Vektor: guide pictures -> Pigment strokes. Quadra in ruled flat planes with black bars, Vektor in hard facets, discs and wedges.
python3.11 gvpaint.py grid|constellation PASSDIR OUTDIR   writes rec.json, prev.png"""
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np,sys,json,random,math
from scipy import ndimage as nd
import detail
# ---------------- CONFIG ----------------
SEED=7
STEPS=(.10,.24,.42,.62,.82)
W_KEY,W_RIM,W_SKY=1.25,1.0,.30
# share of the facet's flat value against the soft light
FACET=.72
# edge light px and share painted; drawing line px
RIM_W=(11,.80); LINE_W={'grid':9,'constellation':7}
# lighter paint on the cloth beside the rim: amount, width px
EDGE_LIFT=(.40,20)
# warm and cool edge light
EDGE={'grid':(('paper',),('gr_lt','mb_lt')),'constellation':(('yel','yel','lemon'),('vi_lt','sky'))}
RAMP={'red':['red_dk','red_dk','red_md','red','red','red_lt'],'yel':['gold_dk','yel_md','yel','yel','yel','lemon'],'blue':['mb_dk','mb_dk','mb','mb','mb_lt','sky'],
 'white':['wh_dk','wh_md','wh_md','wh','paper','paper'],'bar':['blk','blk','blk','blk','gr_dk','gr_md'],'sleeve':['mb_dk','mb','mb','mb_lt','mb_lt','sky'],'legw':['gr_md','wh_dk','wh_md','wh','paper','paper'],'grey':['gr_dk','gr_md','gr_md','gr','gr_lt','wh'],
 'dark':['blk','blk','gr_dk','gr_dk','gr_md','gr'],'char':['blk','gr_dk','gr_dk','gr_md','gr','gr_lt'],'steel':['gr_dk','gr_dk','gr_md','gr_md','gr','gr_lt'],
 'violet':['vi_dk','vi_dk','vi_md','vi_md','vi','vi_lt'],'cream':['wh_dk','wh_md','linen','cream','paper','paper'],'night':['blk','vi_dk','vi_dk','night','vi_md','vi'],'vboot':['blk','blk','vi_dk','night','gr_md','vi_lt'],
 'skin':['sk_deep','sk_deep','sk_dark','sk_mid','sk_lite','sk_lite']}
SHIFT={'legw':(1.0,.02),'char':(.80,-.04),'night':(.80,-.04),'dark':(.8,0),'vboot':(.8,0),'white':(.98,-.05),'cream':(.98,-.08),'yel':(.80,.03),'red':(.80,-.02),'blue':(.80,-.02),'skin':(.95,.10),'grey':(.95,.10),'violet':(.95,.12),'sleeve':(1,.05)}
if len(__import__('sys').argv)>1 and __import__('sys').argv[1]!='grid': SHIFT['blue']=(.92,.10)
# ----------------------------------------
fid=sys.argv[1]; P=sys.argv[2]; OUT=sys.argv[3]; os.makedirs(OUT,exist_ok=True); GRID=fid=='grid'
R=random.Random(SEED); RN=np.random.RandomState(SEED)
MIX={}
for f in('tuned.json','tuned_gv.json'): MIX.update({k:(v['r'],tuple(v['c'])) for k,v in json.load(open(f)).items()})
rd=lambda n:cv2.imread(f'{P}/{n}.exr',-1)[...,:3][...,::-1]
cls=np.round(rd('cls')[...,0]).astype(int); H,W=cls.shape; CROP=(0,0,W,H)
rest=rd('rest'); nrm=rd('normal'); dep=rd('depth')[...,0]; key=rd('key')[...,0]; rim=rd('rim')[...,0]; sky=rd('sky')[...,0]
fig=cls>0; mats=list(RAMP); mat=np.full((H,W),-1); gy_,gx_=np.mgrid[0:H,0:W]
def sm(m,n): mat[m]=mats.index(n)
V=np.clip(W_KEY*key+W_RIM*rim+W_SKY*sky,0,1.2)
def mblur(a,s,m): return nd.gaussian_filter(np.where(m,a,0),s)/np.maximum(nd.gaussian_filter(m.astype(float),s),1e-3)
# ---- pattern space on the cloth (rest pose): u across, v along, metres
x,y,z=rest[...,0],rest[...,1],rest[...,2]; ax=np.abs(x); TUN=cls==1; SLV=(cls==4)|(cls==3); LEG=cls==5; BOOT=(cls==6)|(cls==7); HAIR=cls==9
aT=np.degrees(np.arctan2(x,-y)); aL=np.degrees(np.arctan2((ax-.10)*np.sign(x),-y)); aA=np.degrees(np.arctan2(z-1.33,-y))
u=np.where(TUN,aT*.0033,np.where(LEG|BOOT,aL*.0014,np.where(SLV,aA*.0009,0))); v=np.where(SLV,ax,z)
F1,F2=v.copy(),u.copy()      # strokes run along lines of constant F; F1 = across, F2 = along the limb
FLD=np.zeros((H,W),int); FLD[LEG|SLV|BOOT]=1       # 0 = F1, 1 = F2, 2 = own field
OWN=np.zeros((H,W)); THIN=np.zeros((H,W),bool)
fac=np.zeros((H,W),int)      # facet number
if GRID:
    b=.0115                                          # half width of a black bar
    sm(TUN,'white'); BA=[-140,-95,-50,6,58]          # column bars, degrees round the body
    bars=[(-95,.60,1.45),(-50,.60,1.45),(6,.60,1.45),(58,.60,1.45),(-140,.60,1.45)]
    rows=[(-50,6,1.175),(6,58,1.19),(6,58,1.0),(-50,6,.885),(-95,-50,1.13),(-95,-50,.90),(6,58,.86),(-180,-95,1.02),(-180,-95,.84),(58,180,1.0)]
    cells=[(-95,-50,1.13,1.5,'red'),(6,58,1.0,1.19,'yel'),(-50,6,.4,.885,'blue'),(-95,-50,.4,.90,'yel'),(6,58,.4,.86,'red'),(-180,-95,.4,.84,'blue')]
    for a0,a1,z0,z1,c in cells: k=TUN&(aT>a0)&(aT<=a1)&(z>z0)&(z<=z1); sm(k,c)
    hz=[r[2] for r in rows]
    for i,(a0,a1) in enumerate(((-180,-140),(-140,-95),(-95,-50),(-50,6),(6,58),(58,180))):
        for j,zc in enumerate(sorted({q[2] for q in rows if q[0]<=a0 and q[1]>=a1}|{0})): k=TUN&(aT>a0)&(aT<=a1)&(z>zc); fac[k]=1+i*10+j; FLD[k]=(i+j)%2
    bm=np.zeros((H,W),bool)
    for a,z0,z1 in bars: bm|=TUN&(np.abs(aT-a)*.0033<b)
    for a0,a1,zc in rows: bm|=TUN&(aT>a0-3)&(aT<a1+3)&(np.abs(z-zc)<b)
    lowest=np.where(TUN,z,9).min(); bm|=TUN&(z<lowest+.017)|(cls==2)
    sm(cls==2,'white'); sm(bm,'bar'); BM=bm
    sm(SLV,'sleeve'); sm(cls==3,'bar'); sm(LEG,'legw'); sm(BOOT,'dark'); sm(HAIR,'char'); sm(cls==11,'steel'); sm(cls==12,'red'); sm(cls==13,'yel'); sm(cls==14,'bar')
    # ruled planes on the limbs: six flats round, blocks along
    for m,n,L,o in((SLV,(aA+180)//60,.105,400),(BOOT,(aL+180)//60,.07,700)): fac[m]=o+(n*20+(v+.03*(n%2))//L)[m].astype(int)
    # trousers like the tunic: columns -150 -60 20 100 degrees round each leg, cross bars per column, a red and a yellow block in front, a blue one behind
    LC=[-150,-60,20,100]; col=np.digitize(aL,LC)%4                 # 1 = -150..-60, 2 = -60..20, 3 = 20..100, 0 = back
    LZ={(1,0):(.70,.34),(1,1):(.62,.27),(1,2):(.56,.40,.24),(1,3):(.66,.33),(-1,0):(.58,.30),(-1,1):(.64,.42,.24),(-1,2):(.50,.30),(-1,3):(.60,.36)}
    BL={(1,2,1):'red',(1,1,2):'blue',(-1,1,1):'yel',(-1,2,2):'blue'}; lb=LEG&(z<.135); sm(lb,'bar'); LB=lb.copy()
    for (sd,c),zs in LZ.items():
        m=LEG&(np.sign(x)==sd)&(col==c); row=sum((z<q).astype(int) for q in zs)
        for r_ in range(len(zs)+1):
            k=m&(row==r_)&~lb; fac[k]=100+(0 if sd>0 else 40)+c*8+r_; FLD[k]=(c+r_)%2; n_=BL.get((sd,c,r_)); n_ and sm(k,n_)
        for q in zs: LB|=m&(np.abs(z-q)<.0085)
    for a_ in LC: LB|=LEG&(np.abs(aL-a_)*.0014<.0075)
    sm(LB&LEG,'bar')
    fac[HAIR]=800+(np.floor(x*0+np.where(rest[...,0]>=0,rest[...,0],0)/3)%90)[HAIR].astype(int); FLD[HAIR]=2; OWN[HAIR]=0
else:
    sm(TUN|(cls==2),'cream'); sm(SLV&(x>0),'violet'); sm(SLV&(x<=0),'blue'); sm(LEG&(x>0),'blue'); sm(LEG&(x<=0),'violet'); sm(cls==3,'yel'); sm(BOOT,'vboot'); sm(HAIR,'night')
    # hard facets: diamonds cut by the two diagonals
    for m,s,o in((TUN|(cls==2),.19,1000),(LEG,.17,3000),(SLV,.135,5000),(BOOT,.14,7000)):
        p,q=np.floor((v+u*1.3)/s),np.floor((v-u*2.1)/s*.9+.3); fac[m]=(o+(p%30)*30+q%30)[m].astype(int); FLD[m]=2; OWN[m]=np.where((p+q)%2==0,v+u*1.4,v-u*1.4)[m]
    LOCK=HAIR&(rest[...,1]>=0)&(rest[...,1]<=1)&(np.abs(rest[...,0]-np.round(rest[...,0]))<1e-3)
    nz=np.round(nrm*6); fac[HAIR]=(9000+nz[...,0]*169+nz[...,1]*13+nz[...,2])[HAIR].astype(int); FLD[HAIR]=2; fac[LOCK]=(12000+rest[...,0])[LOCK].round().astype(int)
    DISC=[ # group, side, u, v, rings outer to inner (radius m, colour)
     ('T',0,-.075,1.175,((.074,'bar'),(.064,'red'),(.040,'yel'),(.014,'bar'))),('T',0,-.205,1.015,((.060,'bar'),(.052,'violet'),(.026,'yel'))),('T',0,.035,.985,((.044,'bar'),(.036,'blue'),(.016,'cream'))),
     ('T',0,-.085,.835,((.056,'bar'),(.048,'red'),(.022,'bar'))),('T',0,.085,1.14,((.032,'bar'),(.025,'yel'))),('T',0,-.27,.80,((.046,'bar'),(.038,'yel'),(.018,'red'))),
     ('L',1,-.045,.50,((.052,'bar'),(.044,'yel'),(.022,'red'))),('L',1,-.03,.30,((.028,'bar'),(.021,'red'))),('L',-1,-.03,.62,((.032,'bar'),(.025,'yel'))),('L',-1,-.04,.42,((.050,'bar'),(.042,'red'),(.018,'yel'))),('L',-1,-.03,.25,((.024,'bar'),(.018,'blue')))]
    TRI=[('T',((-.30,1.16),(-.16,.90),(-.32,.90)),'violet'),('T',((-.02,.90),(.09,.78),(-.05,.72)),'red'),('T',((.03,1.26),(.12,1.02),(.13,1.22)),'blue'),('T',((-.21,.86),(-.13,.70),(-.24,.72)),'blue')]
    def tri(P3,gu,gv):
        s=[(P3[(i+1)%3][0]-P3[i][0])*(gv-P3[i][1])-(P3[(i+1)%3][1]-P3[i][1])*(gu-P3[i][0]) for i in range(3)]; ln=[math.dist(P3[i],P3[(i+1)%3]) for i in range(3)]; sg=1 if s[0][0,0]*0+((P3[1][0]-P3[0][0])*(P3[2][1]-P3[0][1])-(P3[1][1]-P3[0][1])*(P3[2][0]-P3[0][0]))>0 else -1
        return np.min([sg*a/l for a,l in zip(s,ln)],0)
    BM=np.zeros((H,W),bool); nf=20000
    for g,P3,c in TRI:
        d=tri(P3,u,v); k=TUN&(d>-.004); sm(k,'bar'); k=TUN&(d>.004); sm(k,c); fac[k]=nf; nf+=1; e=P3[1][0]-P3[0][0],P3[1][1]-P3[0][1]; FLD[k]=2; OWN[k]=(u*e[1]-v*e[0])[k]
    for g,sd,cu,cv_,rg in DISC:
        m=TUN if g=='T' else LEG&(np.sign(x)==sd); d=np.hypot(u-cu,v-cv_)
        for r_,c in rg: k=m&(d<r_); sm(k,c); fac[k]=nf; nf+=1; FLD[k]=2; OWN[k]=d[k]
    # long compass lines over the tunic
    for (a,b_),(c_,d_) in (((-.33,.74),(.10,1.27)),((-.13,1.30),(.03,.70)),((-.34,1.00),(.14,.93))):
        n=math.hypot(c_-a,d_-b_); THIN|=TUN&(np.abs((u-a)*(d_-b_)-(v-b_)*(c_-a))/n<.0032)
    for k,c in((30,'red'),(31,'yel'),(32,'blue'),(33,'violet'),(34,'bar'),(35,'cream')): sm(cls==k,c)
    k=cls>=30; fac[k]=(30000+np.round(rest[...,0])*7+np.round(nrm[...,0]*3)+cls)[k].astype(int); FLD[k]=2; OWN[k]=np.hypot(rest[...,1],rest[...,2]-0)[k]; OWN[k&(np.isin(cls,(30,32)))]=(rest[...,1]*.4+rest[...,2])[k&(np.isin(cls,(30,32)))]
sm((cls==20)|(cls==21),'skin')
# ---- value: one flat tone per facet, soft light on top; on the tunic the front lamp leads, so its planes turn from light to shadow
VT=np.clip(1.25*key+.40*rim+.28*sky,0,1.2); V=np.where(TUN|(cls==2),VT,V); VS=V.copy()
for mi,mn in enumerate(mats):
    m=mat==mi
    if m.sum()<30: continue
    a,b_=SHIFT.get(mn,(1,0)); VS[m]=(mblur(V,3,m)*a+b_)[m]
k=(fac!=0)&(mat>=0)&(mat!=mats.index('skin')); ids,inv=np.unique(fac[k]*40+mat[k],return_inverse=True); mean=np.bincount(inv,VS[k])/np.bincount(inv)
# neighbouring facets get a small step so each plane reads
jit=np.random.RandomState(3).uniform(-.09,.09,len(ids)); w_=np.where(np.isin(mat[k],[mats.index(n) for n in('white','legw','red','yel','blue')])&(TUN|LEG)[k],.35,FACET) if GRID else FACET
VS[k]=w_*(mean[inv]+jit[inv])+(1-w_)*VS[k]
ef=nd.distance_transform_edt(cls>0); VS=np.where(~np.isin(mat,[mats.index('skin'),mats.index('bar')])&~((cls>=11)&(cls<=14)),VS+EDGE_LIFT[0]*np.where(np.isin(mat,[mats.index(n) for n in('dark','vboot','char','night')]),1.6,1)*np.exp(-(ef/EDGE_LIFT[1])**2),VS)
# ---- stroke direction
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

FB=json.load(open(os.environ.get('MARKS') or 'marks_'+fid+'.json')); CAM=json.load(open(P+'/cam.json')); R3,U3,D3=[np.array(CAM[k]) for k in 'RUD']; HM=np.array(CAM['head']); HI=np.linalg.inv(HM); SKIN=mat==mats.index('skin')
def unproj(x,y,d): return R3*((x-W/2)/CAM['K']+CAM['cx'])[:,None]+U3*((H/2-y)/CAM['K']+CAM['cz'])[:,None]+D3*(6-d)[:,None]
def project(p):
    # head marks into this picture; None where hair or a hand is in front
    o=[]
    for q in p:
        w=HM[:3,:3]@np.array(q)+HM[:3,3]; a,b_=(w@R3-CAM['cx'])*CAM['K']+W/2,H/2-(w@U3-CAM['cz'])*CAM['K']; i_,j_=int(min(H-1,max(0,b_))),int(min(W-1,max(0,a))); o.append((a,b_) if SKIN[i_,j_] and abs(6-w@D3-dep[i_,j_])<.03 else None)
    return o
# the face = skin of the head above the chin, on the head bone, so it follows any pose
ys,xs=np.where(SKIN); lc=unproj(xs,ys,dep[ys,xs])@HI[:3,:3].T+HI[:3,3]; ch=np.array(FB['chin']); k=(np.abs(lc[:,0])<.10)&(lc[:,2]>ch[2]-.004+.45*np.maximum(0,lc[:,1]-ch[1]))&(lc[:,2]<ch[2]+.30)&(np.abs(lc[:,1]-ch[1])<.22); FACEM=np.zeros((H,W),bool); FACEM[ys[k],xs[k]]=True
Q=np.zeros((H,W),complex)
for mi,mn in enumerate(mats):
    m=mat==mi
    if m.sum()<30: continue
    parts=[(m&(FLD==j)&(fac!=0),[F1,F2,OWN][j]) for j in range(3)]+[(m&(fac==0),None)]
    if mn in('char','night') or (cls[m].min()>=11 and cls[m].max()<=14): parts=[(m,None)]
    for pm,f in parts:
        if pm.sum()<30: continue
        chs=[nrm[...,i] for i in range(3)] if f is None else [f*20]
        qn,cn=lines(tensor(chs,pm,4 if f is not None else 7)); q=np.where(pm,qn,0); q=nd.gaussian_filter(q.real,3)+1j*nd.gaussian_filter(q.imag,3); Q=np.where(pm,q,Q)
# straight things are ruled straight: staff, hair ribbons, bars
if GRID: Q[np.isin(cls,(11,12,13,14))]=-1+0j; Q[HAIR]=np.where(gy_[HAIR]>np.where(HAIR,gy_,9999).min()+150,-1+0j,Q[HAIR])
f_=np.where(FACEM,1.,0)
if FB: fq=nd.gaussian_filter(np.where(FACEM,Q.real,0),16)+1j*nd.gaussian_filter(np.where(FACEM,Q.imag,0),16); Q=np.where(FACEM,fq/(np.abs(fq)+1e-9)+.5*Q,Q)
Q/=np.abs(Q)+1e-9; ang=np.angle(Q)/2; DX,DY=np.cos(ang),np.sin(ang)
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
# place on the cloth in picture pixels; hair ribbons count along and around the strand
RP=rest*CAM['K']; tb=HAIR&(np.abs(rest[...,0]-np.round(rest[...,0]))<1e-3)&(rest[...,1]>=0)&(rest[...,1]<=1)&(rest[...,2]<=1)&(rest[...,2]>=0)
RP[tb]=np.stack([rest[...,0]*1000,rest[...,1]*(300 if GRID else 480),rest[...,2]*70],-1)[tb]; RP=RP+(cls*7777)[...,None]*np.array([1,0,0])
def hsh(c,k):
    c=c.astype(np.int64); h=(c[...,0]*73856093)^(c[...,1]*19349663)^(c[...,2]*83492791)^(int(k)*2654435761%2147483647); h=(h^(h>>13))*1274126177&0x7fffffff; h=(h^(h>>16))*668265263&0x7fffffff; return (h^(h>>11))&0x7fffffff
def seeds(m,gap,_n=[0]):
    _n[0]+=1; g=gap*1.6; ys,xs=np.where(m)
    if not len(ys): return []
    q=RP[ys,xs]/g; c=np.floor(q); j=np.stack([hsh(c,k+3)%1000/1000 for k in(1,2,3)],-1)*.7+.15; d=((q-c-j)**2).sum(-1); h=hsh(c,gap+_n[0]*31)
    _,g_=np.unique(c.astype(np.int64),axis=0,return_inverse=True); g_=g_.ravel(); o=np.lexsort((d,g_)); first=np.r_[True,g_[o][1:]!=g_[o][:-1]]; o=o[first]; o=o[np.argsort(h[o],kind='stable')]
    def it():
        for i in o: R.seed(int(h[i])); yield int(xs[i]),int(ys[i])
    return it()
def seeds_old(m,gap):
    ys,xs=np.mgrid[0:H:gap,0:W:gap]; ys=(ys+RN.randint(0,gap,ys.shape)).ravel(); xs=(xs+RN.randint(0,gap,xs.shape)).ravel()
    k=(ys<H)&(xs<W); ys,xs=ys[k],xs[k]; k=m[ys,xs]; p=list(zip(xs[k].tolist(),ys[k].tolist())); R.shuffle(p); return p
def put(stage,brush,mix,d,pts,pr=(.55,1,.45),**ex):
    if len(pts)<2: return
    n=len(pts); s=[]
    for i,(a,b) in enumerate(pts):
        t=i/(n-1); p=pr[0]+(pr[1]-pr[0])*min(1,t*4) if t<.6 else pr[1]+(pr[2]-pr[1])*(t-.6)/.4
        s.append((a,b,p))
    S.append(dict(stage=stage,brush=brush,mix=mix,d=d,pts=s,ex=ex))
def rampmix(mn,v_,j=.03): v_+=R.gauss(0,j); return RAMP[mn][sum(v_>t for t in STEPS)]
if GRID:
    # one straight band of shine round the bob
    yt=np.where(HAIR.any(1))[0].min(); VS=np.where(HAIR,VS+.34*np.exp(-((gy_-yt-52)/15.)**2)-.05,VS)
# regions = one colour and one facet: strokes stop at the plane's edge
reg=np.where(mat>=0,fac*40+mat,-1); soft=np.isin(mat,[mats.index('skin')])
for mi,mn in enumerate(mats):
    m=mat==mi
    if m.sum()<30: continue
    small=mn=='skin'; edt=nd.distance_transform_edt(m)
    # stage 0: solid ground of the shape in its middle tone, then one ruled pass along the edge
    d0=14 if small else 24; base=lambda q:RAMP[mn][min(3,max(1,sum(q>t for t in STEPS)))] if mn in('white','legw','cream','yel','red') else RAMP[mn][0 if q<.18 else 1 if q<.5 else 2]
    for px,py in seeds(m,int(d0*.40)):
        dd=min(d0,max(6,edt[py,px]*1.7)); put(0,'round',base(VS[py,px]),dd,trace(px,py,d0*2.6,edt>dd*.42),(.9,1,.85))
    de=min(12,d0*.6); E=(edt>de*.42)&(edt<=de*.42+2.2)
    for p in detail.chains(E,12):
        q=detail.smooth(p,3)
        for i in range(0,len(q)-1,10): sg=q[i:i+13]; a,b_=sg[len(sg)//2]; put(0,'round',base(VS[min(H-1,int(b_)),min(W-1,int(a))]),de,sg,(.95,1,.9))
    if mn=='skin':
        e2=np.where(FACEM,0,edt)
        for px,py in seeds(m&~FACEM,6): dd=min(11,max(6,e2[py,px]*1.6+4)); put(R.choice((1,1.5)),'filbert' if dd>12 else 'round',rampmix(mn,VS[py,px]),dd*R.uniform(.8,1.15),trace(px,py,R.uniform(3.2,6)*11,e2>dd*.22))
        continue
    if mn=='bar': continue
    # stage 1: every plane filled flat with a flat brush, edge to edge
    lab=np.where(m,reg,-1); ed=(nd.maximum_filter(lab,3)!=nd.minimum_filter(np.where(m,reg,1<<40),3))
    er=nd.distance_transform_edt(m&~ed); d1=17
    for st,gap,f in((1,10,1.),(1.5,13,.8)):
        for px,py in seeds(m&(er>2),gap):
            dd=min(d1,max(5,er[py,px]*1.9))*f; r0=reg[py,px]; put(st,'flat' if dd>8 else 'round',rampmix(mn,VS[py,px]),dd,trace(px,py,R.uniform(4,9)*d1,(reg==r0)&(er>dd*.45)),(.95,1,.8))
    # clean ruled edge between two planes, in the lighter plane's tone
    for p in detail.chains(m&(er>2)&(er<4.2),14):
        q=detail.smooth(p,3)
        for i in range(0,len(q)-1,12): sg=q[i:i+15]; a,b_=sg[len(sg)//2]; put(1.7,'round',rampmix(mn,VS[min(H-1,int(b_)),min(W-1,int(a))],.01),6,sg,(.9,1,.8))
    # stage 3: lights and darks where the cloth folds
    big=np.isin(mn,('white','legw','cream','grey','blue','violet','sleeve','char','night','red','yel')); rg=V-mblur(V,16,m)
    if big:
        gk=1.6 if mn in('grey','legw','white','cream') else 1
        for sgn,off,gap in((1,.20,int(17*gk)),(-1,-.20,int(19*gk))):
            for px,py in seeds(m&(rg*sgn>.05)&(edt>5),gap): put(3,'flat',rampmix(mn,VS[py,px]+off,.03),8*R.uniform(.8,1.2),trace(px,py,R.uniform(30,80),m&(edt>4)&(rg*sgn>.0)),(.7,1,.4))
# ---- black bars: one ruled stroke of full width along the middle, then a thin light where the lamp hits
bm=mat==mats.index('bar'); eb=nd.distance_transform_edt(bm)
for p in detail.chains(bm,14):
    q=detail.smooth(p,9)
    for i in range(0,len(q)-1,14):
        sg=q[i:i+18]; w_=float(np.median([eb[min(H-1,int(b_)),min(W-1,int(a))] for a,b_ in sg]))*2; put(4,'round','blk',max(4,min(26,w_)),sg,(1,1,1))
        a,b_=sg[len(sg)//2]
        if key[min(H-1,int(b_)),min(W-1,int(a))]>.30 and w_>9 and R.random()<.55: put(4.5,'round','gr_md',3.2,[(c_-w_*.18,d_-w_*.18) for c_,d_ in sg[2:-2]],(.5,.9,.3))
if THIN.any():
    ok=nd.binary_dilation(THIN)&fig
    for p in detail.chains(ok,20):
        q=detail.smooth(p,9); [put(4,'round','blk',4.6,q[i:i+26],(.9,1,.8)) for i in range(0,len(q)-1,22)]
# ---- drawing lines where one form passes in front of another
d=np.where(fig,dep,np.nan); mn_=nd.minimum_filter(np.where(fig,dep,99),5); inside=nd.binary_erosion(fig,iterations=6); step=(dep-mn_>.035)&inside; bound=np.zeros((H,W),bool)
grp=np.select([TUN|(cls==2),SLV,LEG,BOOT,HAIR,cls==20,cls>=11],[1,2,3,4,5,6,7],0)
bound=(nd.maximum_filter(grp,5)!=grp)&inside&(grp>0)&~np.isin(grp,(7,))
Ln=nd.binary_dilation(step|bound,iterations=2)&fig&~HAIR&~FACEM
SK=nd.binary_dilation(cls==20,iterations=9)
for p in detail.chains(Ln,26):
    q=detail.smooth(p); i=0
    while i<len(q)-4: n=R.randint(24,60); a_,c_=q[min(len(q)-1,i+n//2)]; near=SK[int(c_),int(a_)]; put(5,'round','sk_deep' if near else 'blk',5 if near else LINE_W[fid]*R.uniform(.8,1.1),q[i:i+n],(.6,1,.4)); i+=n+R.randint(1,4)
# hair: dark ruled gaps
if GRID:
    hb=nd.binary_dilation((dep-nd.minimum_filter(np.where(HAIR,dep,99),3)>.004)&HAIR)&HAIR
    for p in detail.chains(hb,30): put(5,'round','blk',4.5,detail.smooth(p),(.7,1,.4))
else:
    hf=np.where(HAIR,fac,0); hb=(nd.maximum_filter(hf,3)!=nd.minimum_filter(hf,3))&HAIR
    for p in detail.chains(hb,30): put(5,'round',R.choice(['blk','blk','vi']),4,detail.smooth(p),(.8,1,.4))
# edge light just inside the outline: straight, longer pieces than Nocturne's
e=nd.distance_transform_edt(fig); E=(e>RIM_W[0]*.35)&(e<RIM_W[0]*.35+3); warm,cool=EDGE[fid]; SKE=nd.binary_dilation(cls==20,iterations=5)
for p in detail.chains(E,40):
    q=detail.smooth(p); i=0
    while i<len(q)-5:
        # gaps and colours sit on the cloth too: 1 in 5 patches of the edge stays bare
        def ck(pt): xx,yy=min(W-1,int(pt[0])),min(H-1,int(pt[1])); return hsh(np.floor(RP[yy,xx]/46),5)
        h0=ck(q[i]); n=1
        while i+n<len(q) and n<56 and ck(q[i+n])==h0: n+=1
        seg=q[i:i+n+2]; i+=n; R.seed(int(h0))
        if h0%1000<(1-RIM_W[1])*1000: continue
        # keep the edge light off the skin: cut the piece where it runs onto face or hand
        run=[]
        for pt in seg+[None]:
            if pt is not None:
                xx,yy=min(W-1,int(pt[0])),min(H-1,int(pt[1])); bad=SKE[yy,xx]
            if pt is None or bad:
                if len(run)>3:
                    xx,yy=[int(t) for t in run[len(run)//2]]; b_=slice(max(0,yy-6),yy+7),slice(max(0,xx-6),xx+7); kk,rr=key[b_].max(),rim[b_].max(); prop=cls[yy,xx]>=30
                    mix='yel' if prop else R.choice(warm) if kk>.22 else R.choice(cool)
                    put(6,'round',mix,(7 if 11<=cls[yy,xx]<=14 else RIM_W[0])*R.uniform(.85,1.05),run,(.8,1,.7))
                run=[]
            else: run.append(pt)
# ---- face and hands
g=globals(); g['mix']=MIX
hm=SKIN&~FACEM
L_=(dep-nd.minimum_filter(np.where(fig,dep,99),3)>.0055)&nd.binary_erosion(hm,iterations=2)
for p in detail.chains(nd.binary_dilation(L_),12): put(5,'round','sk_deep',4.6,detail.smooth(p,5),(.6,1,.4))
if FB:
    v_=nd.gaussian_filter(np.where(FACEM,key*1.2+rim*.6+sky*FB.get('sky',.4),.4),2.5); e=nd.distance_transform_edt(FACEM); T=FB['T']; C=('sk_deep','sk_dark','sk_mid','sk_lite','cream')
    for gap,dd,st,L in((7,13,1,34),(6,8.5,3,30)):
        for px,py in seeds(FACEM,gap): q=v_[py,px]+R.gauss(0,.03); put(st,'round',C[sum(q>t for t in T)],dd*R.uniform(.8,1.1),trace(px,py,L*R.uniform(.7,1.3),e>dd*.25),(.6,1,.5))
    lost=0
    for st,c,w,p in FB['strokes']:
        q=project(p)
        if None in q: lost+=1; continue
        put(st,'round',c,w,detail.curve(q),(.8,1,.6))
    print('face marks hidden',lost,'of',len(FB['strokes']))
# ---- write recording
S.sort(key=lambda s:s['stage'])
# medium: how much old paint the brush picks up and how thick it lays, per stage
XF={0:(0,1.8),1:(.04,1.7),1.5:(.02,1.8),1.7:(.0,1.8),5.5:(.0,1.8),4.5:(.0,1.9),2:(.0,1.8),3:(.0,1.9),4:(.0,1.9),5:(.0,1.8),6:(.0,1.9)}
# strokes between two dryings: fewer = marks stay separate, more = wet paint melts together
DRY_EVERY={0:9999,1:60,1.5:40,1.7:50,5.5:20,4.5:40,2:25,3:40,4:20,5:25,6:20}
nd_=0
ev=[{'type':'clear','surface':'canvas'}]; load={}; st=None
for i,s in enumerate(S):
    nd_+=1
    if st is not None and (s['stage']!=st or nd_>=DRY_EVERY[st]): ev.append({'type':'dry_canvas'}); nd_=0
    st=s['stage']; b=s['brush']
    if load.get(b)!=s['mix']:
        ev+=[{'type':'set_mix','brush':b,'recipe':MIX[s['mix']][0],'clean':True},{'type':'auto_flow','brush':b,'enabled':True}]; load[b]=s['mix']
    pk,ld=XF[st]; e={'type':'stroke','id':f's{i}','group':f'f{st}','surface':'canvas','brush':b,'diameter':round(s['d'],1),'transfer':{'pickup':pk,'laydown':ld},
      'samples':[{'x':round(a-CROP[0],1),'y':round(c-CROP[1],1),'pressure':round(p,3),'timestamp_ms':16*k} for k,(a,c,p) in enumerate(s['pts'])]}
    if b=='round': e['round_pressure']=True
    if b=='flat': e['auto_follow']=True
    if b=='filbert': e['filbert_sweep']=True; e['auto_follow']=True
    ev.append(e)
rec=detail.wrap(ev,CROP[2],CROP[3]); json.dump(rec,open(f'{OUT}/rec.json','w'))
json.dump({'format':'pigment-studio-batch-v1','jobs':[{'recording':'rec.json','out':'paint_{mode}.png','mode':'color,transparent'}]},open(f'{OUT}/manifest.json','w'))
# ---- quick preview
im=np.full((H,W,3),(90,90,90),'u1')
for s in S:
    c=np.array(MIX[s['mix']][1]); n=4
    for k in range(n):
        o=(k-(n-1)/2)*s['d']/n; cc=tuple(int(v) for v in np.clip(c*(1+.13*RN.randn()),0,255)); pts=s['pts']
        for a,b in zip(pts[:-1],pts[1:]):
            dx,dy=b[0]-a[0],b[1]-a[1]; l=math.hypot(dx,dy)+1e-6; nx,ny=-dy/l,dx/l; q=(a[2]+b[2])/2
            cv2.line(im,(int(8*(a[0]+nx*o*q)),int(8*(a[1]+ny*o*q))),(int(8*(b[0]+nx*o*q)),int(8*(b[1]+ny*o*q))),cc,max(1,int(s['d']*q/n+1)),cv2.LINE_AA,3)
cv2.imwrite(f'{OUT}/prev.png',im[...,::-1]); print('strokes',len(S),{k:sum(s['stage']==k for s in S) for k in (0,1,1.5,1.7,3,4,4.5,5,6)})
