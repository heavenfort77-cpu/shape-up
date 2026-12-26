"""Stages 5 and 6: dark broken drawing lines, face and hands, thin broken edge light."""
import numpy as np,cv2,math
from scipy import ndimage as nd
# light on the edge: width px, share of the edge that is painted
RIM_W=(10,.80)
# dark drawing line inside the figure: width px
LINE_W=9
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
    e=nd.distance_transform_edt(fig); E=(e>RIM_W[0]*.35)&(e<RIM_W[0]*.35+3)
    for p in chains(E,40):
        q=smooth(p); i=0
        while i<len(q)-5:
            n=R.randint(9,30); seg=q[i:i+n]; x,y=[int(v) for v in seg[len(seg)//2]]; b=slice(max(0,y-6),y+7),slice(max(0,x-6),x+7)
            k,r=key[b].max(),rim[b].max(); mm=mats[mat[y,x]] if mat[y,x]>=0 else ''
            if mm=='hair' and x>1095 and y>215: i+=n; continue
            if mm in('coat','trousers','hair','boot') and R.random()<RIM_W[1]+.3*(max(k,r)>.3):
                mix=('lemon' if R.random()<.35 else 'chrome') if k>.22 else ('moon' if r>.10 else 'sky')
                put(6,'round',mix,RIM_W[0]*R.uniform(.7,1.1),seg,(.4,1,.3))
            i+=n+R.randint(3,11)
    face(g); hands(g); costume(g)
def wrap(ev,W,H): return {'format':'pigment-studio-recording-v3','canvas_width':W,'canvas_height':H,'events':ev,'lighting':{'enabled':True,'impasto_depth':2.6,'canvas_weave':.0,'specular_sheen':.10,'light_angle_deg':45.0,'light_elevation_deg':50.0,'neural_gloss':False}}

# ---- face: drawn by hand on the head of the stance picture (px), kept as strokes per feature
FACE_BOX=(965,195,1132,402)
def facemask(g):
    m=np.zeros((g['H'],g['W']),bool); x0,y0,x1,y1=FACE_BOX; m[y0:y1,x0:x1]=True; return m&(g['mat']==g['mats'].index('skin'))
def curve(pts,n=16):
    from scipy.interpolate import splprep,splev
    a=np.array(pts,float); k=min(3,len(a)-1); t,_=splprep(a.T,k=k,s=0); return list(zip(*splev(np.linspace(0,1,n),t)))
def face(g):
    R,put,seeds,trace,FM,key,rim,sky=[g[k] for k in('R','put','seeds','trace','FACEM','key','rim','sky')]
    v=nd.gaussian_filter(np.where(FM,key*1.3+rim*.6+sky*.25,.4),2.5); e=nd.distance_transform_edt(FM)
    T=(.20,.34,.54,.98); C=('sk_deep','sk_dark','sk_mid','sk_lite','cream')
    for gap,d,st,L in((7,13,1,34),(6,8.5,3,30)):
        for px,py in seeds(FM,gap):
            q=v[py,px]+R.gauss(0,.035); m=C[sum(q>t for t in T)]
            if m=='sk_dark' and R.random()<.16: m='sk_cool'
            put(st,'round',m,d*R.uniform(.8,1.1),trace(px,py,L*R.uniform(.7,1.3),e>d*.25),(.6,1,.5))
    F=[ # stage, colour, width, points
     (4,'sk_dark',11,[(1012,318),(1034,336),(1058,352)]),(4,'sk_cool',9,[(1022,338),(1044,358),(1066,374)]),(4,'sk_deep',9,[(1002,336),(1018,362),(1046,384),(1078,398)]),
     (4,'sk_lite',9,[(1048,303),(1062,309),(1078,313)]),(4,'cream',8,[(1072,222),(1090,216),(1104,226)]),(4,'cream',7,[(1078,244),(1098,240),(1114,250)]),
     (5,'sk_dark',9,[(1090,293),(1088,306),(1087,322),(1094,333)]),(5,'sk_deep',7,[(1090,331),(1100,335),(1112,336)]),(5,'cream',6.5,[(1106,290),(1108,304),(1113,324)]),
     (5,'ink',8.5,[(1050,284),(1062,276),(1078,275),(1094,284)]),(5,'ink',7.5,[(1106,283),(1116,275),(1125,272)]),
     (5,'ink',6,[(1058,291),(1068,286),(1080,287),(1086,291)]),(5,'ink',5.5,[(1109,288),(1116,284),(1124,284)]),
     (5,'ink',7,[(1072,289),(1074,292)]),(5,'ink',6,[(1117,286),(1118,289)]),
     (5,'moon',4,[(1062,292),(1066,293)]),(6,'chrome',3.6,[(1072,290),(1074,291)]),(6,'chrome',3.2,[(1117,287),(1118,288)]),
     (5,'sk_dark',5,[(1060,298),(1072,301),(1084,298)]),
     (5,'ink',5.5,[(1080,353),(1090,350),(1102,350),(1114,347)]),(5,'rose',6,[(1084,355),(1098,355),(1112,352)]),(5,'rose',6.5,[(1086,359),(1098,360),(1110,356)]),(5,'sk_dark',6,[(1088,367),(1098,369),(1108,365)]),
     (5,'cream',6,[(1092,379),(1100,382),(1106,378)]),
     (5,'sk_deep',6,[(973,300),(972,286),(980,279),(990,284),(992,300)]),(5,'sk_deep',5,[(977,308),(984,300),(986,312)]),(5,'sk_lite',5,[(976,292),(980,284),(986,286)]),
     (5,'ink',7,[(996,330),(1006,352),(1024,374),(1050,390)]),(5,'ink',6,[(1062,396),(1084,402),(1106,396)]),
     # locks over the forehead
     (6,'ink',11,[(1062,196),(1050,212),(1032,226),(1016,248),(1004,270)]),(6,'ink',9,[(1096,190),(1104,204),(1104,222),(1097,236)]),(6,'deep',6,[(1068,192),(1054,208),(1036,222),(1022,240)]),(6,'cobalt',4.5,[(1098,190),(1107,206),(1107,222)]),
    ]
    for st,c,w,p in F: put(st,'round',c,w,curve(p),(.75,1,.4))
def hands(g):
    """finger lines from depth steps too small for the figure drawing lines"""
    put,R,dep,mat,mats,FM,fig=[g[k] for k in('put','R','dep','mat','mats','FACEM','fig')]
    m=(mat==mats.index('skin'))&~FM; m[395:470,980:1080]=False
    mn=nd.minimum_filter(np.where(fig,dep,99),3); L=(dep-mn>.0055)&nd.binary_erosion(m,iterations=2)
    for p in chains(nd.binary_dilation(L),12): put(5,'round','sk_deep',4.6,smooth(p,5),(.6,1,.4))
def costume(g):
    put=g['put']
    F=[(5,'linen_dk',6,[(1046,480),(1040,540),(1034,610),(1026,690),(1022,730)]),(5,'ink',7,[(1056,520),(1058,523)]),(5,'ink',7,[(1050,585),(1052,588)]),(5,'ink',7,[(1044,650),(1046,653)]),
       (5,'ink',8,[(1048,1372),(1100,1378),(1160,1380),(1214,1376)]),(5,'ink',8,[(440,1346),(490,1378),(540,1402),(584,1422)]),
       (5,'ink',6,[(1100,1290),(1118,1284),(1134,1290)]),(5,'ink',6,[(1108,1308),(1128,1300),(1146,1306)]),(6,'chrome',5,[(1104,1284),(1120,1278),(1132,1282)]),(6,'chrome',5,[(1112,1300),(1130,1293),(1144,1298)]),
       (5,'ink',6,[(505,1310),(518,1326),(522,1344)]),(5,'ink',6,[(530,1312),(542,1330),(546,1350)])]
    for st,c,w,p in F: put(st,'round',c,w,curve(p),(.7,1,.4))
