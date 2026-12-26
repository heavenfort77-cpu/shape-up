"""one time per fighter: ties the face strokes, placed by hand on the stance picture (face_<id>.json), to the head bone.
python3.11 gvmarks.py id ps_id -> marks_<id>.json. gvpaint.py projects them for any pose, so the full set can follow."""
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,json,sys,numpy as np
fid,P=sys.argv[1:3]; C=json.load(open(P+'/cam.json')); rd=lambda n:cv2.imread(f'{P}/{n}.exr',-1)[...,2]
cls=np.round(rd('cls')).astype(int); dep=rd('depth'); ok=np.isin(cls,(20,21)); R_,U_,D_=[np.array(C[k]) for k in 'RUD']; Mi=np.linalg.inv(np.array(C['head']))
def un(x,y,d): return R_*((x-C['W']/2)/C['K']+C['cx'])+U_*((C['H']/2-y)/C['K']+C['cz'])+D_*(6-d)
def depth(x,y):
    for r in(4,8,14):
        s=slice(int(y)-r,int(y)+r+1),slice(int(x)-r,int(x)+r+1); k=ok[s]
        if k.any(): return float(np.median(dep[s][k]))
    raise SystemExit(f'mark off the face {x} {y}')
def loc(p):
    d=np.array([depth(*q) for q in p]); t=np.arange(len(p))
    if len(p)>2: d=np.polyval(np.polyfit(t,d,min(2,len(p)-2)),t)          # a crease must not bend the mark when the head turns
    return [[round(float(v),5) for v in Mi[:3,:3]@un(x,y,q)+Mi[:3,3]] for (x,y),q in zip(p,d)]
F=json.load(open(f'face_{fid}.json')); out={'sky':F['sky'],'T':F['T'],'chin':loc([F['chin']])[0],'strokes':[[s,c,w,loc(p)] for s,c,w,p in F['strokes']]}
json.dump(out,open(f'marks_{fid}.json','w')); print(fid,'marks',len(out['strokes']))
