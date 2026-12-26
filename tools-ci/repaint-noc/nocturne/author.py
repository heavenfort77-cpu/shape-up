"""one time: ties the hand-placed stance marks (face, boots, shirt) and the swirls to the body. author.py stance.blend ps1 -> marks.json"""
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import bpy,cv2,sys,json,ast,re,math,random,numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree as KD
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
from props import R_,U_,D_; R_,U_,D_=[np.array(v) for v in(R_,U_,D_)]
arm=bpy.data.objects['Arm']; M={n:np.array(arm.matrix_world@arm.pose.bones['J_Bip_'+n].matrix@arm.data.bones['J_Bip_'+n].matrix_local.inverted()) for n in('C_Head','L_Foot','R_Foot')}
rd=lambda n:cv2.imread(f'{sys.argv[2]}/{n}.exr',-1)[...,:3][...,::-1]
cls=np.round(rd('cls')[...,0]).astype(int); dep=rd('depth')[...,0]; rest=rd('rest'); K=1600/1.72
idx=nd.distance_transform_edt(cls==0,return_distances=False,return_indices=True)
def unproj(x,y,d): return R_*((x-800)/K-.10)+U_*((800-y)/K+.84)+D_*(6-d)
def depth(x,y,ok,r=5):
    i,j=int(y),int(x); k=ok[i-r:i+r+1,j-r:j+r+1]
    if not k.any(): r=10; k=ok[i-r:i+r+1,j-r:j+r+1]
    return float(np.median(dep[i-r:i+r+1,j-r:j+r+1][k])) if k.any() else None
def locs(b,pts,ok,deg=None):
    """picture points of one mark -> bone space; depth along the mark is smoothed so creases do not bend it when the head turns"""
    d=[depth(x,y,ok) for x,y in pts]
    if None in d: return [None]
    if len(pts)>2: t=np.arange(len(pts)); dg=deg or min(2,len(pts)-2); d=np.polyval(np.polyfit(t,d,dg),t)
    Mi=np.linalg.inv(M[b]); return [[round(float(v),5) for v in (Mi@np.append(unproj(x,y,q),1))[:3]] for (x,y),q in zip(pts,d)]
src=open('../detail.py').read()
def grab(fn): i=src.index('F=[',src.index('def '+fn)); j=src.index('\n    ]' if fn=='face' else ')])]',i); t=src[i+2:j]+(']' if fn=='face' else ')])]'); t=re.sub(r'#.*','',t); return ast.literal_eval(t.strip())
out={'face':[],'boot':[],'shirt':[]}; head=np.isin(cls,(9,20,21)); skin=(cls==20)
for st,c,w,p in grab('face'):
    lock=min(q[1] for q in p)<215 and st==6; q=locs('C_Head',p,head if lock else skin|(cls==21),1 if 340<p[0][1]<372 and p[0][0]>1070 else None); assert all(q),(st,c,p); out['face'].append([st,c,w,q,'lock' if lock else 'skin'])
for st,c,w,p in grab('costume'):
    if p[0][1]>1200: b='L_Foot' if p[0][0]>800 else 'R_Foot'; q=locs(b,p,np.isin(cls,(6,7))); assert all(q),(c,p); out['boot'].append([st,c,w,q,b])
    else: q=[[round(float(v),5) for v in rest[int(y),int(x)]] for x,y in p]; print('shirt cls',[cls[y,x] for x,y in p]); out['shirt'].append([st,c,w,q,'rest'])
# ---- swirls: the six of the stance stay, the unseen sides of coat and trousers are filled the same way
SW=[(765,880,.165,.058,1),(790,505,.085,.045,-1),(1262,540,.075,.040,1),(1085,905,.115,.052,-1),(600,1115,.105,.050,1),(772,1098,.075,.040,-1)]
sw=[]
for cx,cy,rad,bw,sg in SW:
    c0=rest[cy,cx]; m0=cls[cy,cx]; g='coat' if m0 in(1,2) else 'trousers'; near=(np.isin(cls,(1,2)) if g=='coat' else cls==m0)&(((rest-c0)**2).sum(-1)<(rad*.8)**2)
    q=rest[near]-c0; vt=np.linalg.svd(q-q.mean(0),full_matrices=False)[2]; s=sg*(1 if np.cross(vt[0],vt[1])@np.array([-.77,-.64,0])>0 else -1); sw.append(dict(g=g,c=c0.tolist(),r=rad,bw=bw,e1=vt[0].tolist(),e2=vt[1].tolist(),s=s))
rnd=random.Random(3)
for g,name,cl in(('coat','Coat',(1,)),('trousers','Trousers',(5,))):
    o=bpy.data.objects[name]; n=len(o.data.vertices); a=np.empty(n*3,'f'); o.data.attributes['rest'].data.foreach_get('vector',a); a=a.reshape(-1,3)
    fc=np.empty(len(o.data.polygons),'i'); o.data.attributes['cls'].data.foreach_get('value',fc); keep=np.zeros(n,bool)
    for p in o.data.polygons:
        if fc[p.index] in cl: keep[list(p.vertices)]=True
    a=a[keep]; t=KD(a); order=list(range(len(a))); rnd.shuffle(order); sg=1
    for rad in(.150,.115,.090,.070,.055):
        for i in order:
            c=a[i]; slv=abs(c[0])>.20 and g=='coat'
            if slv and rad>.09: continue
            if g=='trousers' and rad>.115: continue
            if any(q['g']==g and np.linalg.norm(c-np.array(q['c']))<.93*(rad+q['r']) for q in sw): continue
            q=a[t.query_ball_point(c,rad*.8)]; 
            if len(q)<12: continue
            # a centre near a free edge would be cut: the patch must be round
            if np.linalg.norm(q.mean(0)-c)>rad*.22: continue
            vt=np.linalg.svd(q-q.mean(0),full_matrices=False)[2]; sg=-sg; sw.append(dict(g=g,c=c.tolist(),r=rad,bw=.034+.15*rad,e1=vt[0].tolist(),e2=vt[1].tolist(),s=sg))
out['swirls']=sw; json.dump(out,open('marks.json','w')); print('marks',{k:len(v) for k,v in out.items()},{g:sum(q['g']==g for q in sw) for g in('coat','trousers')})
# hair that hangs over the face: where it is on the head
HL=[]; ys,xs=np.where((cls==9)); k=(xs>1095)&(ys>215); Mi=np.linalg.inv(M['C_Head'])
P=np.stack([unproj(x,y,dep[y,x]) for x,y in zip(xs[k][::9],ys[k][::9])]); L=P@Mi[:3,:3].T+Mi[:3,3]; print('locks',L.min(0),L.max(0)); k=~k; P=np.stack([unproj(x,y,dep[y,x]) for x,y in zip(xs[k][::99],ys[k][::99])]); L2=P@Mi[:3,:3].T+Mi[:3,3]; print('rest hair y pct',np.percentile(L2[:,1],[0,2,10,50]))
