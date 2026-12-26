"""Stages 5 and 6: dark broken drawing lines, face and hands, thin broken edge light."""
import numpy as np,cv2,math
from scipy import ndimage as nd
# light on the edge: width px, share of the edge that is painted
RIM_W=(10,.80)
# dark drawing line inside the figure: width px
LINE_W=9
# side hair hanging in front of the cheek (rest head space, metres): no edge light on it
def ON_FACE(p): return p[0]>.085 and p[1]<-.045 and 1.47<p[2]<1.55
def chains(mask,minlen):
    """thin mask -> ordered pixel paths"""
    from skimage.morphology import skeletonize
    sk=skeletonize(mask); H,W=sk.shape; ys,xs=np.where(sk); left=set(zip(ys.tolist(),xs.tolist())); out=[]
    nb=[(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
    while left:
        s=left.pop(); pa=[s]
        for end in(0,1):
            cur=s
            while True:
                nx=[(cur[0]+a,cur[1]+b) for a,b in nb if (cur[0]+a,cur[1]+b) in left]
                if not nx: break
                cur=nx[0]; left.discard(cur); pa.append(cur) if end==0 else pa.insert(0,cur)
        if len(pa)>=minlen: out.append([(x,y) for y,x in pa])
    return out
def smooth(p,k=9):
    a=np.array(p,float)
    if len(a)<5: return p
    b=np.stack([nd.uniform_filter1d(a[:,i],k,mode='nearest') for i in(0,1)],1)[::4]; return [tuple(q) for q in b]
def run(g):
    R,put,mats,mat,fig,key,rim,dep,cls,H,W=[g[k] for k in('R','put','mats','mat','fig','key','rim','dep','cls','H','W')]
    d=np.where(fig,dep,np.nan); mn=nd.minimum_filter(np.where(fig,dep,99),5); mx=nd.maximum_filter(np.where(fig,dep,-99),5)
    inside=nd.binary_erosion(fig,iterations=6)
    step=(dep-mn>.035)&inside
    bound=np.zeros((H,W),bool)
    for a,b in(('coat','shirt'),('coat','trousers'),('shirt','trousers'),('coat','skin'),('scarf','coat'),('trousers','boot'),('hair','skin')):
        bound|=nd.binary_dilation(mat==mats.index(a),iterations=3)&(mat==mats.index(b))
    L=nd.binary_dilation((step|(bound&inside)),iterations=2)&fig&(mat!=mats.index('hair'))
    for p in chains(L,26):
        q=smooth(p); i=0
        while i<len(q)-4:
            n=R.randint(16,46); put(5,'round','ink',LINE_W*R.uniform(.7,1.15),q[i:i+n],(.4,1,.25)); i+=n+R.randint(2,8)
    # thin edge light, painted just inside the silhouette, broken, warm where the lamp hits, cool behind
    # pinholes in the class picture are not an edge
    lb,n=nd.label(~fig); sz=np.bincount(lb.ravel()); solid=fig|(sz[lb]<900)
    e=nd.distance_transform_edt(solid); E=(e>RIM_W[0]*.35)&(e<RIM_W[0]*.35+3)
    for p in chains(E,40):
        q=smooth(p); i=0
        while i<len(q)-5:
            n=R.randint(9,30); seg=q[i:i+n]; x,y=[int(v) for v in seg[len(seg)//2]]; b=slice(max(0,y-6),y+7),slice(max(0,x-6),x+7)
            k,r=key[b].max(),rim[b].max(); mm=mats[mat[y,x]] if mat[y,x]>=0 else ''
            if mm=='hair' and ON_FACE(g['HL'][y,x]): i+=n; continue
            if mm in('coat','trousers','hair','boot') and R.random()<RIM_W[1]+.3*(max(k,r)>.3):
                mix=('lemon' if R.random()<.35 else 'chrome') if k>.22 else ('moon' if r>.10 else 'sky')
                put(6,'round',mix,RIM_W[0]*R.uniform(.7,1.1),seg,(.4,1,.3))
            i+=n+R.randint(3,11)
    face(g); hands(g); costume(g)
def wrap(ev,W,H): return {'format':'pigment-studio-recording-v3','canvas_width':W,'canvas_height':H,'events':ev,'lighting':{'enabled':True,'impasto_depth':2.6,'canvas_weave':.0,'specular_sheen':.10,'light_angle_deg':45.0,'light_elevation_deg':50.0,'neural_gloss':False}}

# ---- face, boots, shirt line: marks tied to the body, moved with the bone or found again on the cloth
# numbers of the open-eye marks in marks.json
SHUT_SKIP=range(11,18)
def facemask(g): return g['FACEZ']
def placed(g,q,how):
    """marks in rest space -> picture points; hidden points split the stroke"""
    dep,cls,H,W=g['dep'],g['cls'],g['H'],g['W']; out=[[]]
    if how=='rest':
        ok=cls==4; ys,xs=np.where(ok)
        if len(ys)==0: return []
        for p in q:
            d=((g['rest'][ys,xs]-np.array(p))**2).sum(-1); k=d.argmin(); out[-1].append((float(xs[k]),float(ys[k]))) if d[k]<.012**2 else out.append([])
    else:
        M=g['BM']['C_Head' if how in('skin','lock') else how]
        for p in q:
            x,y,z=g['to_px'](M[:3,:3]@np.array(p)+M[:3,3]); i,j=int(y),int(x); b=dep[max(0,i-4):i+5,max(0,j-4):j+5]
            vis=0<=i<H and 0<=j<W and b.size and z<b.max()+.012 and (b[cls[max(0,i-4):i+5,max(0,j-4):j+5]>0].max(initial=0)>z-.03 or how=='lock')
            out[-1].append((x,y)) if vis else out.append([])
    n=sum(len(o) for o in out)
    return [o for o in out if len(o)>1] if n>=max(2,len(q)*.6) else []
def marks(g,name):
    M=g['META']
    for i,(st,c,w,q,how) in enumerate(g['MARKS'][name]):
        if name=='face' and M.get('shut'):
            # knocked out: no open eye, one lash line, parted lips
            if i in SHUT_SKIP: continue
            if i==18: c,w='ink',6
            if i==19: w=9
        if name=='face' and M.get('smile') and i in(19,20,21): q=[(x,y,z+(.0045 if k in(0,len(q)-1) else 0)) for k,(x,y,z) in enumerate(q)]
        for p in placed(g,q,how): g['put'](st,'round',c,w,curve(p) if len(p)>1 else p,(.75,1,.4))
def curve(pts,n=16):
    from scipy.interpolate import splprep,splev
    a=np.array(pts,float); a=a[np.r_[True,np.hypot(*np.diff(a,axis=0).T)>.05]]
    # a mark seen edge-on folds onto one point
    if len(a)<2: return [tuple(a[0])]
    k=min(3,len(a)-1); t,_=splprep(a.T,k=k,s=0); return list(zip(*splev(np.linspace(0,1,n),t)))
def face(g):
    R,put,seeds,trace,FM,key,rim,sky=[g[k] for k in('R','put','seeds','trace','FACEM','key','rim','sky')]
    v=nd.gaussian_filter(np.where(FM,key*1.3+rim*.6+sky*.25,.4),2.5); e=nd.distance_transform_edt(FM)
    T=(.20,.34,.54,.98); C=('sk_deep','sk_dark','sk_mid','sk_lite','cream')
    for gap,d,st,L in((7,13,1,34),(6,8.5,3,30)):
        for px,py in seeds(FM,gap):
            q=v[py,px]+R.gauss(0,.035); m=C[sum(q>t for t in T)]
            if m=='sk_dark' and R.random()<.16: m='sk_cool'
            put(st,'round',m,d*R.uniform(.8,1.1),trace(px,py,L*R.uniform(.7,1.3),e>d*.25),(.6,1,.5))
    marks(g,'face')
def hands(g):
    """finger lines from depth steps too small for the figure drawing lines"""
    put,R,dep,mat,mats,FM,fig=[g[k] for k in('put','R','dep','mat','mats','FACEM','fig')]
    m=(mat==mats.index('skin'))&~FM
    mn=nd.minimum_filter(np.where(fig,dep,99),3); L=(dep-mn>.0055)&nd.binary_erosion(m,iterations=2)
    for p in chains(nd.binary_dilation(L),12): put(5,'round','sk_deep',4.6,smooth(p,5),(.6,1,.4))
def costume(g): marks(g,'boot'); marks(g,'shirt')
