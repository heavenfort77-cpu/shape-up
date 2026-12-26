"""Shared stroke tools for Namiko and Wail: guide passes -> strokes -> Pigment recording. Look settings live in wave.py and howl.py."""
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np,json,random,math,sys
from scipy import ndimage as nd
from scipy.interpolate import splprep,splev
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from detail import chains,smooth,wrap
# pictures with the eyes shut
SHUT=('koFloor','knockdown','hit')
HERE=os.path.dirname(os.path.abspath(__file__))
def curve(pts,n=18):
    a=np.array(pts,float); k=min(3,len(a)-1); t,_=splprep(a.T,k=k,s=0); return [(float(x),float(y)) for x,y in zip(*splev(np.linspace(0,1,n),t))]
class Painter:
    # value = key light, cool back light, open sky
    W=(1.25,1.0,.30)
    # medium per stage: old paint picked up, thickness
    XF={0:(0,1.8),1:(.04,1.7),1.5:(.02,1.8)}
    DRY={0:9999,1:60,1.5:40,2:25,3:40,4:20,5:25,6:20,7:25,8:12}
    def __init__(s,P,who,mix,ramp,cls,steps,crop,seed):
        s.R=random.Random(seed); s.RN=np.random.RandomState(seed); s.P=P; s.crop=crop; s.steps=steps; s.shut=any(k in P for k in SHUT); s.smile=who=='wave' and 'win' in os.path.basename(P.rstrip('/')).lower().split('_')[-1:]; s.EYE=(920,480) if who=='wave' else (956,243); s.ramp=ramp; s.who=who
        tp=f'{HERE}/tuned_{who}.json'; T=json.load(open(tp)) if os.path.exists(tp) else {}
        s.mix={k:(T[k]['r'] if k in T else v[0],v[1]) for k,v in mix.items()}
        rd=lambda n:cv2.imread(f'{P}/{n}.exr',-1)[...,:3][...,::-1]
        s.cls=np.round(rd('cls')[...,0]).astype(int); s.H,s.Wd=s.cls.shape; s.rest=rd('rest'); s.nrm=rd('normal'); s.dep=rd('depth')[...,0]
        s.key,s.rim,s.sky=[rd(n)[...,0] for n in('key','rim','sky')]; s.patch(who); s.fig=s.cls>0; s.geo=json.load(open(f'{P}/geo.json'))
        s.V=np.clip(s.W[0]*s.key+s.W[1]*s.rim+s.W[2]*s.sky,0,1.2); s.S=[]; s.cells={}; s.calls=0; s.D=np.zeros(2); s.RS=-1; s.mat=np.full((s.H,s.Wd),'',dtype='U10')
        for k,m in cls.items(): s.mat[s.cls==k]=m
        s.gy,s.gx=np.mgrid[0:s.H,0:s.Wd]; s.Q=np.zeros((s.H,s.Wd),complex); s.vs=s.V.copy()
    def patch(s,name):
        """a knee that shows through the robe as a small island is painted as robe"""
        s.quiet=np.zeros(s.cls.shape,bool)
        if name!='howl': return
        hy=json.load(open(f'{s.P}/geo.json'))['bones']['J_Bip_C_Hips'][1]
        lab,n=nd.label(np.isin(s.cls,(2,3,5,6,7,20,21))&(s.gy_()>hy+50)&(s.gy_()<hy+480))
        for i in range(1,n+1):
            q=lab==i
            if q.sum()>6000: continue
            ring=nd.binary_dilation(q,iterations=6)&~q
            if (np.isin(s.cls[ring],(15,0))).mean()<.98 or (s.cls[ring]==15).mean()<.5: continue
            z=nd.binary_dilation(q,iterations=14)&(s.cls>0)&~np.isin(s.cls,(5,6,7))|q; w=~z&(s.cls==15); ix=nd.distance_transform_edt(~w,return_distances=False,return_indices=True)
            for a in(s.cls,s.rest,s.nrm,s.dep,s.key,s.rim,s.sky): a[z]=a[ix[0],ix[1]][z]
            ys,xs=np.where(z); b=slice(ys.min()-2,ys.max()+3),slice(max(0,xs.min()-2),xs.max()+3); Z=z[b]; F=(w|z)[b].astype(float)
            # smooth membrane over the island, fixed at its rim
            for a in[s.dep]+[g[...,c] for g in(s.rest,s.nrm) for c in range(3)]+[s.key,s.rim,s.sky]:
                A=a[b].astype(float)
                for _ in range(2500): B=np.pad(A*F,1); G=np.pad(F,1); A[Z]=((B[2:,1:-1]+B[:-2,1:-1]+B[1:-1,2:]+B[1:-1,:-2])/np.maximum(G[2:,1:-1]+G[:-2,1:-1]+G[1:-1,2:]+G[1:-1,:-2],1))[Z]
                a[b]=A
            s.quiet|=nd.binary_dilation(z,iterations=12)
            print('knee patched',int(q.sum()))
    def gy_(s): return np.mgrid[0:s.cls.shape[0],0:s.cls.shape[1]][0]
    def mblur(s,a,k,m): return nd.gaussian_filter(np.where(m,a,0),k)/np.maximum(nd.gaussian_filter(m.astype(float),k),1e-3)
    def lines(s,chs,m,k):
        Jx=Jy=Jz=0; e=nd.binary_erosion(m,iterations=2)
        for c in chs: gx,gy=nd.sobel(c,1)/8*e,nd.sobel(c,0)/8*e; Jx=Jx+gx*gx; Jy=Jy+gy*gy; Jz=Jz+gx*gy
        a,b,c=[nd.gaussian_filter(v,k) for v in(Jx,Jy,Jz)]; t=np.sqrt((a-b)**2+4*c*c)+1e-12; return -(a-b)/t-1j*(2*c)/t,t/(a+b+1e-9)
    def flow(s,m,ph=None,wph=1.,wn=.4,kp=5,kn=10):
        """stroke direction: along the lines of the phase picture, a little along the folds"""
        q=0
        if ph is not None: Z=np.exp(2j*np.pi*ph); a,c=s.lines([Z.real,Z.imag],m,kp); q=q+a*wph*c
        if wn: a,c=s.lines([s.nrm[...,i] for i in range(3)],m,kn); q=q+a*c*wn
        s.setq(m,q)
    def setq(s,m,q,k=4):
        q=np.where(m,q,0); q=nd.gaussian_filter(q.real,k)+1j*nd.gaussian_filter(q.imag,k); q=q/(np.abs(q)+1e-9); s.Q=np.where(m,q,s.Q)
    def ready(s): a=np.angle(s.Q)/2; s.DX,s.DY=np.cos(a),np.sin(a)
    def trace(s,px,py,L,ok,step=5):
        H,W=s.H,s.Wd
        def go(sg):
            q=[];cx,cy=px,py;dx,dy=s.DX[int(cy),int(cx)]*sg,s.DY[int(cy),int(cx)]*sg;l=0
            while l<L/2:
                cx+=dx*step;cy+=dy*step;l+=step;i,j=int(cy),int(cx)
                if not(0<=i<H and 0<=j<W) or not ok[i,j]: break
                nx,ny=s.DX[i,j],s.DY[i,j]
                if nx*dx+ny*dy<0: nx,ny=-nx,-ny
                dx,dy=.5*dx+.5*nx,.5*dy+.5*ny; n=math.hypot(dx,dy)+1e-9;dx/=n;dy/=n;q.append((cx,cy))
            return q
        return go(-1)[::-1]+[(px,py)]+go(1)
    # hair, scarf and wave ponytail are measured as (strand, along, around): their length and girth in metres
    TUBE={9:(.45,.10),10:(.86,.12),16:(1.2,.40)}
    def cell(s,g):
        """rest position in units of g metres"""
        if g not in s.cells:
            C=s.rest/g
            for k,(le,gi) in s.TUBE.items(): q=s.cls==k; C[q]=np.stack([s.rest[q][:,0]+.5,s.rest[q][:,1]*le/g,s.rest[q][:,2]*gi/g],1)
            s.cells[g]=C
        return s.cells[g]
    def seeds(s,m,gap):
        """strokes start from places on the cloth and carry their own chance numbers, so the paint moves with the body"""
        s.calls+=1; g=int(gap)*1.72/930; ys,xs=np.where(m)
        if len(ys)==0: return
        c=s.cell(g)[ys,xs]; k=np.floor(c).astype(np.int64)+5000; f=c-np.floor(c); h=((k[:,0]*73856093)^(k[:,1]*19349663)^(k[:,2]*83492791)^(s.calls*2654435761)^(s.cls[ys,xs]*15485863))&0x7fffffffffff
        jt=np.stack([((h//p)%1009)/1009*.7+.15 for p in(1,1013,1033)],1); d=((f-jt)**2).sum(1); o=np.lexsort((d,h)); hh=h[o]; first=o[np.r_[True,hh[1:]!=hh[:-1]]]
        first=first[np.argsort((h[first]*2654435761)&0xffffffff,kind='stable')]
        for q in first: s.R.seed(int(h[q])); yield int(xs[q]),int(ys[q])
    def refer(s,ref,box,hand=False):
        """marks were placed on the approved stance (ref): carry them over by their place on the head and on the near hand"""
        rd=lambda n:cv2.imread(f'{ref}/{n}.exr',-1)[...,:3][...,::-1]
        ys,xs=np.where(s.fig); x0,y0=max(0,xs.min()-100),max(0,ys.min()-90); s.crop=(int(x0),int(y0),int(min(s.Wd,xs.max()+100)-x0),int(min(s.H,ys.max()+50)-y0))
        r0=rd('rest'); c0=np.round(rd('cls')[...,0]).astype(int); s.ref={}
        for nm in('head','hand'):
            sel=lambda r,c:np.isin(c,(20,21))&((r[...,2]>1.36)&(np.abs(r[...,0])<.11) if nm=='head' else (np.abs(r[...,0])>.60)&(np.sign(r[...,0])==s.RS))
            a,b=sel(r0,c0),sel(s.rest,s.cls)
            if a.sum()<300 or b.sum()<300: continue
            fit=lambda r,q:np.linalg.lstsq(np.c_[r[q],np.ones(q.sum())],np.argwhere(q)[:,::-1].astype(float),rcond=None)[0]
            from scipy.spatial import cKDTree
            p=np.argwhere(a)[:,::-1]; s.ref[nm]=(cKDTree(p),p,r0[a],fit(s.rest,b),fit(r0,a))
        c=np.array([[(box[0]+box[2])/2,(box[1]+box[3])/2]]); s.D=(s.warp(c)-c)[0]
    def warp(s,pts,nm='head'):
        if not getattr(s,'ref',None) or nm not in s.ref: return np.array(pts,float)
        t,p,r,A1,A0=s.ref[nm]; q=np.array(pts,float); _,i=t.query(q); h=np.c_[r[i],np.ones(len(q))]; return h@A1+(q-h@A0)
    def turned(s,lim=.17):
        """has the head turned or tipped away from the approved view? then the face is placed on the head itself"""
        if 'head' not in (getattr(s,'ref',None) or {}): return False
        # a hand in front of the face: only marks that are really in sight may be painted
        w=np.round(s.warp(s.ref['head'][1][::7])).astype(int); w=w[(w[:,0]>=0)&(w[:,0]<s.Wd)&(w[:,1]>=0)&(w[:,1]<s.H)]
        if (np.isin(s.cls[w[:,1],w[:,0]],(1,3,15,20))&(np.abs(s.rest[w[:,1],w[:,0],0])>.3)).mean()>.12: return True
        A1,A0=s.ref['head'][3:5]; return np.abs(A1[:3]-A0[:3]).max()/930>lim
    def spots(s,pts,kind):
        """stance marks as places on the head: near = as they are, far = mirrored to the other side, mid = corner, middle, other corner, ridge = on the middle line"""
        t,p,r,A1,A0=s.ref['head']; _,i=t.query(np.array(pts,float)); h=r[i].copy()
        if kind=='far': h[:,0]*=-1
        # both eyes look the same way
        if kind=='gazefar': cx=r[t.query(np.array([s.EYE],float))[1][0]][0]; h[:,0]=-cx+(h[:,0]-cx)
        if kind in('mid','ridge'):
            m=np.abs(r[:,0])<.004; M=r[m]; mz=lambda z:M[np.argmin(np.abs(M[:,2]-z)*4+M[:,1])]
            if kind=='ridge': h=np.array([mz(q[2]) for q in h])
            else: a=h[0] if abs(h[0][0])>abs(h[-1][0]) else h[-1]; c=mz(h[len(h)//2][2]); b=a.copy(); b[0]*=-1; h=np.array([a,(a+c)/2+(0,-.002,0),c,(b+c)/2+(0,-.002,0),b]); h[:,2]+=np.array([1,.2,-.3,.2,1])*(.008 if s.smile else 0)
        from scipy.spatial import cKDTree
        if not hasattr(s,'skt'): q=np.argwhere(np.isin(s.cls,(20,21))&(s.rest[...,2]>1.33)); s.skt=(cKDTree(s.rest[q[:,0],q[:,1]]),q[:,::-1])
        d,j=s.skt[0].query(h); o=[]
        for a,b,k in zip(h,d,j):
            if b>.013: continue
            x,y=s.skt[1][k]; o.append(tuple(np.array([x,y])+(a-s.rest[y,x])@A1[:3]))
        return o
    def marks3(s,F,pr=(.75,1,.4)):
        """F = (stage, colour, width, stance points, kind); a stroke that lies on the hidden side is left out"""
        for st,c,w,p,k in F:
            for kk in(('near','far') if k=='both' else ('near','gazefar') if k=='gaze' else (k,)):
                q=s.spots(p,kk)
                if len(q)>1: s.put(st,'round',c,w,curve(q),pr)
    def put(s,st,brush,mix,d,pts,pr=(.55,1,.45)):
        n=len(pts)
        if n<2: return
        q=[]
        for i,(a,b) in enumerate(pts): t=i/(n-1); q.append((a,b,pr[0]+(pr[1]-pr[0])*min(1,t*4) if t<.6 else pr[1]+(pr[2]-pr[1])*(t-.6)/.4))
        s.S.append(dict(stage=st,brush=brush,mix=mix,d=d,pts=q))
    def rm(s,mn,v,j=.05): return s.ramp[mn][sum(v+s.R.gauss(0,j)>t for t in s.steps)]
    def base(s,mn,d0,d1,L=(3.2,6),dens=.55,mask=None):
        """dark opaque mass with a sharp edge, then middle tones along the flow"""
        m=(s.mat==mn) if mask is None else mask
        if m.sum()<50: return
        edt=nd.distance_transform_edt(m); R=s.R; dk=lambda v:s.ramp[mn][0 if v<.18 else 1 if v<.5 else 2]
        for px,py in s.seeds(m,d0*.42): dd=min(d0,max(8,edt[py,px]*1.7)); s.put(0,'round',dk(s.vs[py,px]),dd,s.trace(px,py,d0*2.4,edt>dd*.40),(.9,1,.8))
        de=min(15,d0*.6); E=(edt>de*.40)&(edt<=de*.40+2.2)
        for p in chains(E,14):
            q=smooth(p,5)
            for i in range(0,len(q)-1,10): sg=q[i:i+13]; a,b=sg[len(sg)//2]; s.put(0,'round',dk(s.vs[min(s.H-1,int(b)),min(s.Wd-1,int(a))]),de,sg,(.95,1,.9))
        for px,py in s.seeds(m,d1*dens): dd=min(d1,max(6,edt[py,px]*1.6+4)); s.put(R.choice((1,1.5)),'filbert' if dd>12 else 'round',s.rm(mn,s.vs[py,px]),dd*R.uniform(.8,1.15),s.trace(px,py,R.uniform(*L)*d1,edt>dd*.22))
    def rides(s,st,mn,zone,ok,mixf,d,gap,L,pr=(.5,1,.3)):
        for px,py in s.seeds(zone,gap): s.put(st,'round',mixf(px,py),d*s.R.uniform(.8,1.15),s.trace(px,py,s.R.uniform(*L),ok),pr)
    def drawing(s,pairs,mix,w,seg=(16,46),gap=(2,8),skip=(),depth=.035,minlen=26):
        d=s.dep; mn=nd.minimum_filter(np.where(s.fig,d,99),5); ins=nd.binary_erosion(s.fig,iterations=6); b=np.zeros_like(ins)
        for a,c in pairs: b|=nd.binary_dilation(s.mat==a,iterations=3)&(s.mat==c)
        L=nd.binary_dilation(((d-mn>depth)|b)&ins,iterations=2)&s.fig&~s.quiet
        for k in skip: L&=s.mat!=k
        for p in chains(L,minlen):
            q=smooth(p); i=0
            while i<len(q)-4: n=s.R.randint(*seg); s.put(5,'round',mix,w*s.R.uniform(.7,1.2),q[i:i+n],(.35,1,.2)); i+=n+s.R.randint(*gap)
    def edge(s,w,share,pick,seg=(9,30),gap=(3,11),stage=6,near=None):
        """thin broken light just inside the silhouette"""
        e=nd.distance_transform_edt(s.fig); E=(e>w*.35)&(e<w*.35+3)
        for p in chains(E,40):
            q=smooth(p); i=0
            while i<len(q)-5:
                n=s.R.randint(*seg); sg=q[i:i+n]; cut=[j for j,(u,v) in enumerate(sg) if near is not None and near[int(v),int(u)]]; sg=sg[:cut[0]] if cut else sg
                if len(sg)<6: i+=(cut[0]+3 if cut else n); continue
                x,y=[int(v) for v in sg[len(sg)//2]]; b=slice(max(0,y-6),y+7),slice(max(0,x-6),x+7)
                k,r=s.key[b].max(),s.rim[b].max(); s.R.seed(int(np.dot(np.floor(s.rest[y,x]/.07),(73,1009,9176)))*31+int(s.cls[y,x])); c=pick(s.mat[y,x],k,r,x,y)
                if c and s.R.random()<share+.3*(max(k,r)>.3): s.put(stage,'round',c,w*s.R.uniform(.7,1.1),sg,(.4,1,.3))
                i+=n+s.R.randint(*gap)
    def face(s,box,T,C,d=(13,8.5),gain=(1.3,.6,.25)):
        x0,y0,x1,y1=box; x0+=s.D[0]; x1+=s.D[0]; y0+=s.D[1]; y1+=s.D[1]; FM=(s.mat=='skin')&(s.gx>=x0)&(s.gx<x1)&(s.gy>=y0)&(s.gy<y1); s.FM=FM
        v=nd.gaussian_filter(np.where(FM,s.key*gain[0]+s.rim*gain[1]+s.sky*gain[2],.4),2.5); e=nd.distance_transform_edt(FM)
        for gap,dd,st,L in((7,d[0],1,34),(6,d[1],3,30)):
            for px,py in s.seeds(FM,gap): q=v[py,px]+s.R.gauss(0,.035); s.put(st,'round',C[sum(q>t for t in T)],dd*s.R.uniform(.8,1.1),s.trace(px,py,L*s.R.uniform(.7,1.3),e>dd*.25),(.6,1,.5))
    def marks(s,F,pr=(.75,1,.4),on='head'):
        for st,c,w,p in F: s.put(st,'round',c,w,curve(s.warp(p,on)),pr)
    def fingers(s,mix,w=4.6,cut=None):
        m=(s.mat=='skin')&~s.FM
        if cut is not None: m&=~cut
        mn=nd.minimum_filter(np.where(s.fig,s.dep,99),3); L=(s.dep-mn>.0055)&nd.binary_erosion(m,iterations=2)
        for p in chains(nd.binary_dilation(L),12): s.put(5,'round',mix,w,smooth(p,5),(.6,1,.4))
    def save(s,OUT):
        os.makedirs(OUT,exist_ok=True); s.S.sort(key=lambda q:q['stage']); ev=[{'type':'clear','surface':'canvas'}]; load={}; st=None; nd_=0
        for i,q in enumerate(s.S):
            nd_+=1
            if st is not None and(q['stage']!=st or nd_>=s.DRY[st]): ev.append({'type':'dry_canvas'}); nd_=0
            st=q['stage']; b=q['brush']
            if load.get(b)!=q['mix']: ev+=[{'type':'set_mix','brush':b,'recipe':s.mix[q['mix']][0],'clean':True},{'type':'auto_flow','brush':b,'enabled':True}]; load[b]=q['mix']
            pk,ld=s.XF.get(st,(0,1.9)); e={'type':'stroke','id':f's{i}','group':f'f{st}','surface':'canvas','brush':b,'diameter':round(q['d'],1),'transfer':{'pickup':pk,'laydown':ld},
              'samples':[{'x':round(a-s.crop[0],1),'y':round(c-s.crop[1],1),'pressure':round(p,3),'timestamp_ms':16*k} for k,(a,c,p) in enumerate(q['pts'])]}
            if b=='round': e['round_pressure']=True
            else: e['filbert_sweep']=True; e['auto_follow']=True
            ev.append(e)
        json.dump(wrap(ev,s.crop[2],s.crop[3]),open(f'{OUT}/rec.json','w')); X,Y,W,H=s.crop; cv2.imwrite(f'{OUT}/mask.png',(s.cls>0)[Y:Y+H,X:X+W].astype('u1')*255); json.dump({'crop':s.crop,'floor':s.geo.get('floor'),'root':s.geo.get('root')},open(f'{OUT}/meta.json','w'))
        im=np.full((s.H,s.Wd,3),(90,90,90),'u1')
        for q in s.S:
            c=np.array(s.mix[q['mix']][1]); n=4
            for k in range(n):
                o=(k-(n-1)/2)*q['d']/n; cc=tuple(int(v) for v in np.clip(c*(1+.10*s.RN.randn()),0,255))
                for a,b in zip(q['pts'][:-1],q['pts'][1:]):
                    dx,dy=b[0]-a[0],b[1]-a[1]; l=math.hypot(dx,dy)+1e-6; nx,ny=-dy/l,dx/l; z=(a[2]+b[2])/2
                    cv2.line(im,(int(8*(a[0]+nx*o*z)),int(8*(a[1]+ny*o*z))),(int(8*(b[0]+nx*o*z)),int(8*(b[1]+ny*o*z))),cc,max(1,int(q['d']*z/n+1)),cv2.LINE_AA,3)
        cv2.imwrite(f'{OUT}/prev.png',im[...,::-1]); print(s.who,'strokes',len(s.S))
