"""Gilda's mark: gold ground, a panel of upright tiles, eye discs, coils, triangle hem. Every ornament is placed on the cloth (rest position), then found in the picture."""
import numpy as np,math,random
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from detail import chains,smooth
PPM=1600/1.72
# ---------------- CONFIG (degrees round the body from the front, height m, radius m) ----------------
PANEL=(-34,8,4)                # tile panel: from, to, columns
EYES=[(-56,.80,.050,0),(-52,.63,.066,1),(-83,.70,.050,2),(-58,.44,.074,0),(-88,.52,.062,1),(-51,.25,.066,2),(-76,.31,.072,0),(-104,.36,.062,1),(-68,.155,.052,1),(-94,.18,.056,2),(-114,.60,.050,0),(-118,.20,.056,0),(20,.66,.045,1),(20,.42,.055,0),(20,.20,.062,2),(-128,.42,.055,2)]
COILS=[(-70,.92,.036,1),(-46,.93,.030,-1),(-40,.745,.03,1),(-42,.53,.034,-1),(-72,.60,.034,1),(-74,.41,.03,-1),(-41,.34,.034,1),(-90,.24,.034,-1),(-60,.185,.03,1),(-40,.12,.035,-1),(-110,.27,.034,1),(-101,.61,.03,-1),(-106,.48,.034,1),(-98,.80,.034,-1),(24,.30,.035,1),(24,.54,.035,-1)]
# ----------------------------------------
GOLDL=('gold_dk','gold_lt','leaf'); BLACK=('ink','ink','umber'); WHITE=('silver','cream','cream'); BRONZE=('umber','bronze','bronze'); TEAL=('peacock','peacock','peacock'); RED=('oxblood','oxblood','coralred'); COLS=(TEAL,RED,BLACK)
def run(g):
    put,base,mats,mat,cls,rest,V,VS,R,H,W,seeds,trace,key,dot=[g[k] for k in('put','base','mats','mat','cls','rest','V','VS','R','H','W','seeds','trace','key','dot')]
    rb=mats.index('robe'); v=VS[rb]
    base(rb,'robe',44,d1=22); base(mats.index('hair'),'hair',30,d1=16); base(mats.index('skin'),'skin',14,d1=11); base(mats.index('shoe'),'shoe',22,d1=14); base(mats.index('orn'),'orn',12,d1=9); base(mats.index('disc'),'disc',34,d1=20)
    x,y,z=rest[...,0],rest[...,1],rest[...,2]; sx=.205; body=(mat==rb)&(np.abs(x)<sx)|((mat==rb)&(z<1.0)&(np.abs(x)<.6)&(np.hypot(x,y)<.6)&(z<.93)); slv=(mat==rb)&~body
    yc=.02; rad=np.hypot(x,y-yc); ang=np.arctan2(x,-(y-yc)); zb=np.linspace(0,1.45,59); idx=np.clip(np.digitize(z,zb)-1,0,57); rho=np.array([np.median(rad[body&(idx==i)]) if (body&(idx==i)).sum()>30 else np.nan for i in range(58)]); rho=np.where(np.isnan(rho),np.nanmedian(rho),rho); rho=nd.gaussian_filter1d(rho,1.5)
    Rz=lambda q:np.interp(q,(zb[:-1]+zb[1:])/2,rho)
    by,bx=np.where(body); T=cKDTree(np.c_[ang[body]*Rz(z[body]),z[body]]); sy,sxx=np.where(slv); Ts=cKDTree(np.c_[x[slv],z[slv],(y[slv]>.03)*9.]) if slv.sum() else None
    def find(P,sleeve=False,tol=.010):
        """points on the cloth -> visible runs in the picture"""
        if not len(P): return []
        if sleeve: d,i=Ts.query(np.array(P)); X,Y=sxx[i],sy[i]
        else: q=np.array(P,float); d,i=T.query(np.c_[np.radians(q[:,0])*Rz(q[:,1]),q[:,1]]); X,Y=bx[i],by[i]
        out=[];c=[]
        for k in range(len(P)):
            if d[k]<tol and (not c or math.hypot(X[k]-c[-1][0],Y[k]-c[-1][1])<30): c.append((float(X[k]),float(Y[k])))
            else:
                if len(c)>1: out.append(c)
                c=[(float(X[k]),float(Y[k]))] if d[k]<tol else []
        if len(c)>1: out.append(c)
        return out
    def ink(stage,tri,d,segs,sm=3,pr=(.85,1,.75)):
        for s in segs:
            a=np.array(s); 
            if len(a)>4: a=np.stack([nd.uniform_filter1d(a[:,i],sm,mode='nearest') for i in(0,1)],1)
            c=[0 if v[int(q[1]),int(q[0])]<.30 else 1 if v[int(q[1]),int(q[0])]<.66 else 2 for q in a]; k=0
            while k<len(a)-1:
                e=k+1
                while e<len(a)-1 and tri[c[e]]==tri[c[k]]: e+=1
                put(stage,'round',tri[c[k]],d,[tuple(q) for q in a[k:e+1]],pr); k=e
    deg=lambda a0,z0,r,t:(a0+math.degrees(r*math.cos(t)/Rz(z0)),z0+r*math.sin(t))
    circ=lambda a0,z0,r,n=44:[deg(a0,z0,r,2*math.pi*k/n) for k in range(n+1)]
    def spiral(a0,z0,r,turns,sg,rot=.6): return [deg(a0,z0,r*(1-.90*k/70),sg*(rot+turns*2*math.pi*k/70)) for k in range(71)]
    def full(stage,tri,a0,z0,r):
        d=.017
        for q in np.arange(d*.35,r,d*.62): ink(stage,tri,d*PPM,find(circ(a0,z0,max(.002,r-q),40)))
        ink(stage,tri,d*PPM,find([deg(a0,z0,.004,t) for t in(0,2,4)]))
    def tile(stage,tri,a,z0,w,h):
        """upright tile, w and h in m"""
        n=max(1,round(w/.014)); da=math.degrees(w/Rz(z0)); d=w/n
        for i in range(n): u=a+da*((i+.5)/n-.5); ink(stage,tri,d*PPM*1.12,find([(u,z0-h/2+d*.45+(h-d*.9)*t) for t in np.linspace(0,1,max(3,int(h/.006)))]),pr=(1,1,1))
    # tiles
    # own random stream per column, so a tile keeps its colour in every picture
    a0,a1,nc=PANEL; st=(a1-a0)/nc
    for c in range(nc):
        zz=.095; Rt=random.Random(900+c)
        while zz<1.22:
            top=zz>.93; h=Rt.uniform(.045,.115)*(.62 if top else 1); a=a0+(c+.5)*st; w=math.radians(st)*Rz(zz)*.80; mid=zz+h/2
            tri=Rt.choices((BLACK,WHITE,GOLDL,BRONZE,TEAL,RED),(.30,.29,.20,.13,.04,.04))[0]; tile(2,tri,a,mid,w,h*.88)
            if tri is BLACK and h>.055 and not top: full(3,WHITE if Rt.random()<.5 else GOLDL,a,mid,min(w*.26,.012))
            if tri is WHITE and h>.07 and not top and Rt.random()<.6: tile(3,BLACK,a,mid,w*.35,h*.45)
            zz+=h
    for a in(a0-1.5,a1+1.5): ink(3,('bronze','umber','umber'),9,find([(a,q) for q in np.linspace(.09,1.22,190)])); ink(3,GOLDL,6,find([(a+(-1.8 if a<a0 else 1.8),q) for q in np.linspace(.09,1.22,190)]))
    # eye discs: dark rim, pale ring, coloured heart with a gold coil or dot
    for a,q,r,k in EYES:
        full(2,WHITE if k!=2 else BLACK,a,q,r*.93); ink(3,('ink','umber','umber'),12,find(circ(a,q,r)))
        if k==0: full(3,TEAL,a,q,r*.52); ink(3.5,GOLDL,8,find(spiral(a,q,r*.46,1.4,1)))
        elif k==1: ink(3,BLACK,11,find(spiral(a,q,r*.74,2.1,-1)))
        else: ink(3,GOLDL,11,find(spiral(a,q,r*.76,2.1,1)))
        ink(4,GOLDL,6,find(circ(a,q,r+.011)))
    near=lambda a,q,r,E:any(math.hypot(math.radians(a-e[0])*Rz(q),q-e[1])<r+e[2]+.012 for e in E)
    for a,q,r,s in COILS:
        if near(a,q,r,EYES): continue
        ink(2,('umber','bronze','bronze'),13,find(spiral(a,q,r,1.7,s))); ink(3,('gold','leaf','leaf'),6.5,find(spiral(a,q,r*.98,1.7,s,.75)))
    # hem: triangles between two dark lines
    import os
    if os.environ.get('HEM'):
        # walk: the lowest cloth lies flat on the floor in some pictures, so the border follows the edge that is seen
        low=body&(z<.6); cnt=low.sum(0); xs_=np.where(cnt>70)[0]; X0,X1=int(xs_.min()),int(xs_.max()); XX=np.arange(X0,X1+1)
        yb=np.array([np.where(low[:,c])[0].max() if cnt[c]>70 else np.nan for c in XX],float); ok_=~np.isnan(yb); yb=nd.gaussian_filter1d(np.interp(XX,XX[ok_],yb[ok_]),5)
        ry=np.clip(yb-.10*PPM,0,H-1).astype(int); AA=np.where(low[ry,XX],np.degrees(ang[ry,XX]),np.nan); g_=~np.isnan(AA); AA=np.degrees(np.unwrap(np.radians(np.interp(XX,XX[g_],AA[g_])))); AA=np.maximum.accumulate(nd.gaussian_filter1d(AA,8))+np.arange(len(XX))*1e-4
        def hem(P):
            o=[]
            for a_,q_ in P:
                if AA[0]<=a_<=AA[-1]: px=float(np.interp(a_,AA,XX)); o.append((px,float(np.interp(px,XX,yb))-q_*PPM))
            return [o] if len(o)>1 else []
        row=lambda q_:[[(float(c),float(yb[c-X0])-q_*PPM) for c in range(X0+3,X1-2,6)]]
        for q_ in(.016,.030,.042): ink(4.1,GOLDL,17,row(q_),pr=(1,1,1))
        n=46
        for i in range(-n//2,n+n//2):
            a_=-180+360*(i+.5)/n
            for t in np.linspace(.06,.94,6): hw=180/n*(1-t)*.95; ink(4.2,BLACK if i%2 else TEAL,8,hem([(a_-hw+2*hw*u,  .015+.031*t) for u in np.linspace(0,1,8)]))
        for q_,d_,tri in((.007,9,BLACK),(.053,8,BLACK),(.061,6,GOLDL)): ink(4.3,tri,d_,row(q_))
    else:
        n=46
        for i in range(n):
            a=-180+360*(i+.5)/n; w=math.radians(360/n)*Rz(.05); 
            for t in np.linspace(.12,1,5): hw=180/n*(1-t)*.92; ink(2,BLACK if i%2 else TEAL,11,find([(a-hw+2*hw*u,.022+.045*t) for u in np.linspace(0,1,8)]))
        for q,d,tri in((.012,10,BLACK),(.078,9,BLACK),(.088,6,GOLDL)): ink(3,tri,d,find([(a,q) for a in np.linspace(-180,180,320)]))
    # collar and yoke: small tiles in rows
    for q,h,nn in((1.415,.020,20),(1.390,.022,22),(1.362,.022,24)):
        for i in range(nn): a=-180+360*(i+.5)/nn; tile(2,(WHITE,BLACK,TEAL,GOLDL,RED)[(i*2+int(q*1000))%5],a,q,math.radians(360/nn)*Rz(q)*.74,h*.80)
    for q in(1.427,1.402,1.376,1.348): ink(3,BLACK if q in(1.427,1.348) else GOLDL,6,find([(a,q) for a in np.linspace(-180,180,220)]))
    # sleeves: cuff band of tiles, coils in the wide part
    if Ts is not None:
        zt=lambda X:rest[slv&(np.abs(x-X)<.012)][:,2]
        for s in(1,-1):
            xs=np.abs(x[slv&(x*s>0)]); xe=np.percentile(xs,99.7)
            for sd in(0,9.):
                for r0,wd in((xe-.020,.030),):
                    zc=zt(s*r0); 
                    if len(zc)<20: continue
                    lo,hi=zc.min(),zc.max(); k=0; q=lo
                    while q<hi: 
                        h=.030; tri=(BLACK,WHITE,GOLDL,WHITE)[k%4]; [ink(2,tri,13,find([(s*(r0-wd/2+wd*u),q+h*f,sd) for u in np.linspace(0,1,7)],True),pr=(1,1,1)) for f in(.22,.55)]; q+=h; k+=1
                    ink(3,BRONZE,8,find([(s*(r0-.024),t,sd) for t in np.linspace(lo,hi,90)],True)); ink(3,GOLDL,7,find([(s*(r0+.016),t,sd) for t in np.linspace(lo,hi,90)],True))
                for f,fz,r in((.80,.62,.042),(.62,.45,.034),(.84,.27,.036),(.44,.5,.030)):
                    X=s*(sx+(xe-sx)*f-.012); zc=zt(X)
                    if len(zc)<20: continue
                    zz=zc.min()+(zc.max()-zc.min())*fz; sp=lambda rr,ro:[(X+rr*(1-.9*k/60)*math.cos(ro+1.8*2*math.pi*k/60),zz+rr*(1-.9*k/60)*math.sin(ro+1.8*2*math.pi*k/60),sd) for k in range(61)]
                    ink(2,('umber','bronze','bronze'),13,find(sp(r,.6),True)); ink(3,('gold','leaf','leaf'),6.5,find(sp(r*.98,.75),True))
    # gold leaf flecks on the ridges between the ornaments
    busy=np.zeros((H,W),bool)
    for q in g['S']:
        if 2<=q['stage']<4:
            for a,b,_ in q['pts'][::2]: busy[int(b),int(a)]=True
    busy=nd.distance_transform_edt(~busy)<12; ridge=v-nd.gaussian_filter(np.where(mat==rb,V,.4),14)
    inn=nd.distance_transform_edt(mat==rb)>17
    for px,py,hs in g['clothpts']((mat==rb)&~busy&inn,rest,.021,5):
        q=v[py,px]; Rf=random.Random(hs); L=Rf.uniform(7,13); dy=Rf.uniform(-2,2); w_=7*Rf.uniform(.8,1.2); u_=Rf.random()
        if q>.40: put(3,'round','leaf' if q>.62 else 'gold_lt',w_,[(px-L/2,py),(px+L/2,py+dy)],(1,1,1))
        elif u_<.5: put(3,'round','gold_dk' if q>.2 else 'bronze',7,[(px-L/2,py),(px+L/2,py)],(1,1,1))
    # disc: coil in the prop's own space, tile rim
    m=mat==mats.index('disc'); dy,dx=np.where(m); TD=cKDTree(np.c_[x[m],y[m]]); RD=np.hypot(x[m],y[m]).max()
    def fd(P): d,i=TD.query(np.array(P)); return [[(float(dx[k]),float(dy[k])) for k,e in zip(i,d) if e<.008]]
    v0=v; v=VS[mats.index('disc')]; ps=lambda r,t:(r*math.cos(t),r*math.sin(t))
    for i in range(26): t=2*math.pi*i/26; [ink(2,(BLACK,WHITE,TEAL,WHITE)[i%4],12,fd([ps(RD*.90,t+u*.17+o) for u in np.linspace(0,1,5)]),pr=(1,1,1)) for o in(0,)]; 
    ink(3,BRONZE,8,fd([ps(RD*.80,t) for t in np.linspace(0,6.3,80)])); ink(3,GOLDL,8,fd([ps(RD*.985,t) for t in np.linspace(0,6.3,90)]))
    for w_,tri,ro in((17,('umber','umber','umber'),0),(8,('leaf','leaf','leaf'),.28)): ink(3,tri,w_,fd([ps(RD*.68*(1-.93*k/110),ro+3.1*2*math.pi*k/110) for k in range(111)]))
    # the light coil goes into the dark one while it is wet, in every picture (else the disc flashes when a drying step falls between them)
    g['S'][-1]['wet']=True
    v=v0
    # hair: dark waves with gold flecks; ornaments get a dark ring and a heart
    hm=mat==mats.index('hair'); e=nd.distance_transform_edt(hm); hv=VS[mats.index('hair')]
    for px,py in seeds(hm&(hv>.42),26): put(3,'round','sienna' if hv[py,px]<.7 else 'gold_dk',7*R.uniform(.8,1.2),trace(px,py,R.uniform(40,90),hm&(e>3)),(.4,1,.3))
    for px,py in seeds(hm&(hv>.62),58): put(4,'round','gold',5.5,trace(px,py,R.uniform(25,55),hm&(e>4)),(.4,1,.3))
    lab,n=nd.label(mat==mats.index('orn'))
    for i in range(1,n+1):
        yy,xx=np.where(lab==i)
        if len(yy)<150: continue
        cx,cy=xx.mean(),yy.mean(); a,b=(xx.max()-xx.min())/2,(yy.max()-yy.min())/2; E=lambda f:[(cx+a*f*math.cos(t),cy+b*f*math.sin(t)) for t in np.linspace(0,6.3,26)]
        put(5,'round','umber',5,E(.98),(1,1,1)); put(5,'round',('peacock','oxblood','cream')[i%3],max(6,a*.75),[(cx-1,cy),(cx+1,cy)],(1,1,1)); put(5,'round','leaf',4,E(.68)[8:18],(.6,1,.6))
    g['face'](); g['hairline'](['umber','bronze','sienna']); g['hands'](); g['drawlines'](['umber'],7,skip=('hair',)); g['edgelight'](['leaf','gold_lt'],['gold_lt','leaf','silver','mint'],11,1.)
