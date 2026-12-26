"""Namiko and Wail in the Nocturne repaint method: own face, pose, clothes, hair. Usage (python3.11): cast2.py wave|howl quick|sim OUT.blend"""
import bpy,sys,math,os,time,bmesh,mathutils,random,numpy as np
import body,garment as g,swirl_fighter as sf,pose_check as pc
V=mathutils.Vector
# ---------------- CONFIG ----------------
# faces: target file -> weight
L2=lambda n,w:{n.format('l'):w,n.format('r'):w}
body.FACES['wave']={'head/head-round':.55,'head/head-fat-incr':.25,'nose/nose-scale-vert-decr':.35,'nose/nose-curve-concave':.45,'nose/nose-scale-depth-decr':.2,'nose/nose-point-up':.25,
 'chin/chin-width-decr':.25,'chin/chin-height-decr':.35,'mouth/mouth-cupidsbow-incr':.5,'mouth/mouth-scale-horiz-decr':.25,'eyebrows/eyebrows-angle-up':-.0,'eyebrows/eyebrows-angle-down':.55,
 **L2('eyes/{}-eye-epicanthus-in',.6),**L2('eyes/{}-eye-corner2-up',.7),**L2('eyes/{}-eye-height2-decr',.25),**L2('cheek/{}-cheek-volume-incr',.25)}
# young and frightened: round wide eyes, smooth cheeks, small nose, open mouth
body.FACES['howl']={'head/head-oval':.6,'head/head-scale-vert-incr':.10,'head/head-scale-horiz-decr':.30,'head/head-age-decr':.55,'nose/nose-width1-decr':.4,'nose/nose-scale-vert-decr':.15,'nose/nose-scale-depth-decr':.25,'nose/nose-scale-horiz-decr':.3,
 'chin/chin-width-decr':.45,'expression/units/caucasian/mouth-open':.85,'eyebrows/eyebrows-angle-up':.9,'eyebrows/eyebrows-trans-up':.35,'mouth/mouth-scale-horiz-decr':.6,
 **L2('eyes/{}-eye-height2-incr',1.0),**L2('eyes/{}-eye-height1-incr',.7),**L2('eyes/{}-eye-height3-incr',.6),**L2('eyes/{}-eye-scale-incr',1.0),**L2('eyes/{}-eye-bag-decr',.6),**L2('cheek/{}-cheek-volume-decr',.25),**L2('cheek/{}-cheek-bones-incr',.2)}
# class numbers in the guide: 1 sleeve, 2 collar band, 3 sleeve edge, 4 vest, 5 trousers, 6 boot, 7 sole, 8 sash, 14 leg wrap, 15 robe
CL=dict(sleeve=1,collar=2,edge=3,vest=4,trousers=5,boot=6,sole=7,sash=8,wrap=14,robe=15)
# ----------------------------------------
def T_(a,b,x): t=max(0,min(1,(x-a)/(b-a))); return t*t*(3-2*t)
def curl(arm,S,k1,k2,k3,th=14):
    q=dict(sf.GRIP); t=sf.GRIP_THUMB; sf.GRIP.update({'1':k1,'2':k2,'3':k3}); sf.GRIP_THUMB=(th,th); sf.grip(arm,S); sf.GRIP.clear(); sf.GRIP.update(q); sf.GRIP_THUMB=t
def tools(arm):
    R=lambda b,ax,d: sf.rot_world(arm,'J_Bip_'+b,ax,d); A=lambda b,n,d: sf._aim(arm,'J_Bip_'+b,'J_Bip_'+n,V(d).normalized()); H=lambda b:(bpy.context.view_layer.update(),arm.pose.bones['J_Bip_'+b].head.copy())[1]
    return R,A,H
def ik(arm,S,target,hint):
    """put the wrist on a point, elbow towards the hint"""
    R,A,H=tools(arm); s=H(f'{S}_UpperArm'); a=(H(f'{S}_LowerArm')-s).length; b=(H(f'{S}_Hand')-H(f'{S}_LowerArm')).length; d=target-s; l=min(d.length,(a+b)*.995); u=d.normalized(); h=V(hint); h=(h-u*h.dot(u)).normalized()
    c=(a*a+l*l-b*b)/(2*a*l); e=s+u*a*c+h*a*math.sqrt(max(0,1-c*c)); A(f'{S}_UpperArm',f'{S}_LowerArm',e-s); A(f'{S}_LowerArm',f'{S}_Hand',s+u*l-e)
def roll(arm,S,want,share=.6):
    """roll forearm and hand until the back of the hand looks towards want"""
    R,A,H=tools(arm)
    for b,k in((f'{S}_LowerArm',share),(f'{S}_Hand',1)):
        f=(H(f'{S}_Middle1')-H(f'{S}_Hand')).normalized() if 'Hand' in b else (H(f'{S}_Hand')-H(f'{S}_LowerArm')).normalized(); n=(H(f'{S}_Index1')-H(f'{S}_Little1')).cross(f)*(-1 if S=='R' else 1); n=(n-f*n.dot(f)).normalized(); w=V(want); w=(w-f*w.dot(f)).normalized(); a=math.degrees(math.atan2(f.dot(n.cross(w)),n.dot(w))); print('roll',b,round(a)); R(b,f,a*k)
def ad(v,d,k): return tuple(a+b*k for a,b in zip(v,d))
def pose_wave(arm,X=(),aL=(0,0,0),aR=(0,0,0)):
    """the boatman under the wave: very low and wide, chest over the front knee, front hand clawing forward, back arm sweeping up behind"""
    R,A,H=tools(arm)
    for b in arm.pose.bones: b.matrix_basis.identity()
    for b,ax,d in [('C_Hips','X',20),('L_UpperLeg','X',-106),('L_LowerLeg','X',84),('L_UpperLeg','Y',14),('L_UpperLeg','Z',10),('L_Foot','X',2),('R_UpperLeg','X',4),('R_LowerLeg','X',64),('R_UpperLeg','Y',-16),('R_Foot','X',-28),
      ('C_Spine','X',12),('C_Chest','X',10),('C_UpperChest','X',4),('C_Spine','Z',-8),('C_Chest','Z',-9),('C_UpperChest','Z',-8),('C_Neck','X',-26),('C_Head','X',-16),('C_Neck','Z',10),('C_Head','Z',8)]+list(X): R(b,ax,d)
    A('L_UpperArm','L_LowerArm',ad((.42,-.85,-.30),aL,0.5)); A('L_LowerArm','L_Hand',ad((-.05,-.95,.30),aL,1.0)); A('L_Hand','L_Middle1',ad((-.05,-.95,.25),aL,1.25))
    A('R_UpperArm','R_LowerArm',ad((-.70,.66,.22),aR,0.5)); A('R_LowerArm','R_Hand',ad((-.72,.60,.30),aR,1.0)); A('R_Hand','R_Middle1',ad((-.70,.55,.25),aR,1.25))
    sf.fix_all_hinges(arm); [sf.untwist_forearm(arm,S) for S in 'LR']; sf.untwist_upper(arm,'R'); A('R_LowerArm','R_Hand',ad((-.72,.60,.30),aR,1.0)); sf.untwist_forearm(arm,'R'); A('R_Hand','R_Middle1',ad((-.70,.55,.25),aR,1.25)); roll(arm,'L',(.3,-.1,1)); roll(arm,'R',(-.3,0,1)); curl(arm,'L',18,52,44); curl(arm,'R',16,48,40)
def pose_howl(arm,X=(),aL=(0,0,0),aR=(0,0,0)):
    """the cry: the body bends like the bands, hips forward, chest falling back, one hand on the cheek, the other pushing the air away"""
    R,A,H=tools(arm)
    for b in arm.pose.bones: b.matrix_basis.identity()
    for b,ax,d in [('C_Hips','X',-14),('L_UpperLeg','X',-15),('L_LowerLeg','X',8),('L_UpperLeg','Y',6),('R_UpperLeg','X',26),('R_LowerLeg','X',32),('R_UpperLeg','Y',-6),('R_Foot','X',-14),('L_Foot','X',14),
      ('C_Spine','X',-12),('C_Chest','X',10),('C_UpperChest','X',24),('C_Spine','Z',-5),('C_Chest','Z',-8),('C_UpperChest','Z',-8),('C_Neck','X',4),('C_Head','X',-12),('C_Neck','Y',-6),('C_Head','Y',-8),('C_Neck','Z',8),('C_Head','Z',6)]+list(X): R(b,ax,d)
    A('L_UpperArm','L_LowerArm',ad((.42,-.80,-.42),aL,0.5)); A('L_LowerArm','L_Hand',ad((.02,-.72,.68),aL,1.0)); A('L_Hand','L_Middle1',ad((-.02,-.30,.95),aL,1.25))
    h=H('C_Head'); ik(arm,'R',h+V((-.129,-.034,-.088)),(-.55,-.35,-1)); A('R_Hand','R_Middle1',ad((.10,-.12,1),aR,1.25))
    sf.fix_all_hinges(arm); [sf.untwist_forearm(arm,S) for S in 'LR']; roll(arm,'R',(-1,-.1,.1)); roll(arm,'L',(.35,.9,.2)); curl(arm,'L',4,14,12,4); curl(arm,'R',-14,-6,-4,2)
# ---------------- clothes ----------------
def new(sh,n): o=g.dup(sh,n); bm=bmesh.new(); bm.from_mesh(o.data); return o,bm,bm.faces.layers.int.new('cls')
def done(o,bm,k): bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); g.subdiv(o,k); return o
def happi(sh):
    """short boatman's jacket: cream body crossed left over right, wide indigo sleeves that hang"""
    o,bm,lay=new(sh,'Coat'); W=.93
    g.cut(bm,(0,0,W),(0,0,-1),True); g.cut(bm,(0,0,1.36),(0,0,1),True); [g.cut(bm,(s*.47,0,0),(s,0,0),True) for s in(1,-1)]
    # crossed neck: a deep V
    for s in(1,-1):
        no=V((s*.92,0,-.39)).normalized(); fs=[f for f in bm.faces if f.calc_center_median().y<-.01 and abs(f.calc_center_median().x)<.2 and f.calc_center_median().z>1.1]; gg=set(fs); [gg.update(f.edges) for f in fs]; [gg.update(f.verts) for f in fs]
        bmesh.ops.bisect_plane(bm,geom=list(gg),plane_co=(0,0,1.165),plane_no=no)
    kill=[f for f in bm.faces if (lambda c:c.y<-.01 and c.z>1.165 and abs(c.x)<(c.z-1.165)*.424-1e-4)(f.calc_center_median())]; bmesh.ops.delete(bm,geom=kill,context='FACES')
    for f in bm.faces: f[lay]=CL['sleeve'] if abs(f.calc_center_median().x)>.165 else CL['vest']
    bm.normal_update(); N={v:v.normal.copy() for v in bm.verts}
    for v in bm.verts:
        ax=abs(v.co.x); t=T_(.16,.47,ax); n=N[v]; v.co+=n*(.016+.036*t)
        if n.z<0 and ax>.2: v.co.z-=.15*T_(.22,.45,ax)*(-n.z)**.7
    hem=g.ring_edges(bm,lambda c:c.z<W+.04 and abs(c.x)<.3)
    def fn(b,k): r=V((b.x,b.y+.02,0)).normalized(); return V((b.x+r.x*.013*k,b.y+r.y*.013*k,b.z-.024*k))
    g.extrude(bm,hem,fn,8,CL['vest'],lay)
    # collar band along the V and round the neck
    ce=[e for e in bm.edges if e.is_boundary and all(v.co.z>1.13 and abs(v.co.x)<.14 for v in e.verts)]
    bm.normal_update(); nn={}
    def fc(b,k): 
        r=V((b.x*.9,-1 if b.y<.0 else 1,.1)).normalized(); s=1 if b.x>0 else -1
        return b+r*(.006 if k<3 else .001)*min(k,2)+V((-s*.010*k if b.y<0 else 0,0,.008*k))
    g.extrude(bm,ce,fc,3,CL['collar'],lay)
    for s in(1,-1):
        cu=[e for e in bm.edges if e.is_boundary and all(v.co.x*s>.45 for v in e.verts)]; g.extrude(bm,cu,lambda b,k,s=s:V((b.x+s*.014*k,b.y,b.z)),2,CL['edge'],lay)
    return done(o,bm,1)
def robe(sh):
    """floor-long narrow robe, closed, long sleeves; the hem flares and waves"""
    o,bm,lay=new(sh,'Coat'); W=.93; HZ=.17
    g.cut(bm,(0,0,W),(0,0,-1),True); g.cut(bm,(0,0,1.375),(0,0,1),True); [g.cut(bm,(s*.545,0,0),(s,0,0),True) for s in(1,-1)]
    for f in bm.faces: f[lay]=CL['robe']
    g.inflate(bm,lambda c:.017+.022*T_(.36,.54,abs(c.x))-.006*(abs(c.x)>.2)*(abs(c.x)<.36)+.018*max(0,(1.12-c.z)/.2)*(abs(c.x)<.2))
    hem=g.ring_edges(bm,lambda c:c.z<W+.04 and abs(c.x)<.3); n=22; dz=(W-HZ)/n
    def fn(b,k): r=V((b.x,b.y+.02,0)).normalized(); a=math.atan2(r.x,-r.y); t=k/n; q=(.013*min(k,4)+.17*dz*k)*(1.15 if b.y>0 else .9)+.030*t*t*math.sin(a*7); return V((b.x+r.x*q,b.y+r.y*q,b.z-dz*k+(.035*t*t*math.sin(a*3.0+1))))
    g.extrude(bm,hem,fn,n,CL['robe'],lay)
    ce=[e for e in bm.edges if e.is_boundary and all(v.co.z>1.35 and abs(v.co.x)<.12 for v in e.verts)]; g.extrude(bm,ce,lambda b,k:V((b.x*(1+.03*k),b.y+.001*k,b.z+.010*k)),3,CL['collar'],lay)
    for s in(1,-1):
        cu=[e for e in bm.edges if e.is_boundary and all(v.co.x*s>.53 for v in e.verts)]; g.extrude(bm,cu,lambda b,k,s=s:V((b.x+s*.012*k,b.y*(1+.10*k)+.002*k,1.234+(b.z-1.234)*(1+.10*k))),2,CL['edge'],lay)
    return done(o,bm,1)
def layer(sh,n,z0,z1,cls,ease,sub=2,xmax=None,extra=None):
    o,bm,lay=new(sh,n); g.cut(bm,(0,0,z0),(0,0,-1),True); g.cut(bm,(0,0,z1),(0,0,1),True)
    if xmax: [g.cut(bm,(s*xmax,0,0),(s,0,0),True) for s in(1,-1)]
    for f in bm.faces: f[lay]=cls
    g.inflate(bm,ease)
    if extra: extra(bm,lay)
    return done(o,bm,sub)
def feet(bm,lay):
    for v in bm.verts:
        if v.co.z<.004: v.co.z=-.022
    for f in bm.faces:
        if f.calc_center_median().z<.002: f[lay]=CL['sole']
# how firmly the jacket's skirt follows the hips; the walk needs some hold or the thighs push it under the sash
SKIRT=0
# how firmly the lower half of the wide sleeves follows the arm
SLEEVE=.02
# from where on the bare arm is drawn under Namiko's sleeve (m from the middle); .38 = elbow
ARM_X=.20
# the same under Wail's narrow sleeve: past the wrist, so a hand never ends in a cut edge
HAND_X=.42
# Wail: below this height (m, rest pose) the coat does not touch the rear leg
CALF=.55
# only in these moves; the others passed with the leg as it is
CALF_IN=('super','sup3')
# how far the wave of hair leans back and down (degrees), for low poses
TILT=0
def ride(C,ob):
    """the jacket's skirt takes the bone weights of the thighs under it, smoothed, so it lifts with a raised leg"""
    from mathutils import kdtree
    B=[v for v in ob.data.vertices if .55<v.co.z<1.0 and abs(v.co.x)<.3]; kd=kdtree.KDTree(len(B)); [kd.insert(v.co,i) for i,v in enumerate(B)]; kd.balance()
    nm={g_.index:g_.name for g_ in ob.vertex_groups}; arm_={n for n in nm.values() if n.startswith('J_')}; W={}
    for v in C.data.vertices:
        if v.co.z>.93 or abs(v.co.x)>.3: continue
        w={}
        for co,i,d in kd.find_n(v.co,24):
            for e in B[i].groups:
                n=nm[e.group]
                if n in arm_: w[n]=w.get(n,0)+e.weight/(d+.03)
        s=sum(w.values()) or 1; t=min(1,(.93-v.co.z)/.06); W[v.index]=({n:x/s for n,x in w.items()},t)
    for i,(w,t) in W.items():
        old={C.vertex_groups[e.group].name:e.weight for e in C.data.vertices[i].groups if C.vertex_groups[e.group].name in arm_}
        for n in set(old)|set(w):
            q=C.vertex_groups.get(n) or C.vertex_groups.new(name=n); q.add([i],old.get(n,0)*(1-t)+w.get(n,0)*t,'REPLACE')
    print('skirt rides on the thighs',len(W))
# where the head was a little earlier, for hair, crest and scarf that come after it: (offset near the root, in the middle, at the tip) in metres
LAG=None
def trail(o,c,r0,r1,k=1.0):
    """bend finished hair or scarf by LAG: nothing at the root, all of it at the tip"""
    if not LAG: return
    me=o.data; n=len(me.vertices); co=np.empty(n*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); off=lambda P: (lambda s: np.stack([np.interp(s,[0,.4,.7,1],[0]+[l[a]*w_ for l,w_ in zip(LAG,(.4,.7,1))]) for a in range(3)],1)*k)(np.clip((np.linalg.norm(P-np.array(c),axis=1)-r0)/(r1-r0),0,1))
    me.vertices.foreach_set('co',(co+off(co)).ravel()); me.update()
    if 'path' in o: p=np.array(o['path']).reshape(-1,3); o['path']=[float(x) for x in (p+off(p)).ravel()]
def freeze(d,names=('Coat','Trousers')):
    """the finished cloth of one picture as plain meshes, kept on disk so a picture can be made again without the cloth run"""
    for m in list(bpy.data.meshes):
        if m.name.startswith('F_'): m.name='old'
    dg=bpy.context.evaluated_depsgraph_get(); M=[]
    for n in names: m=bpy.data.meshes.new_from_object(bpy.data.objects[n].evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); m.name='F_'+n; M.append(m)
    import os; os.makedirs(d,exist_ok=True); bpy.data.libraries.write(d+'/cloth.blend',set(M),compress=True); return M
def thaw(d,names=('Coat','Trousers')):
    with bpy.data.libraries.load(d+'/cloth.blend') as (a,b): b.meshes=[next(x for x in a.meshes if x.startswith('F_'+n)) for n in names]
    return list(b.meshes)
def stand_in(M,names=('Coat','Trousers')):
    L=[]
    for n,m in zip(names,M): o=bpy.data.objects.new('S_'+n,m); bpy.context.scene.collection.objects.link(o); bpy.data.objects[n].hide_render=True; L.append(o)
    return L
# trousers under the jacket lie close to the body from here up, and puff out from here down (rest height, m)
TUCK=(.70,.79)
# how far skirt and sash come towards the camera so the trousers never show in front of them (m)
FRONT=.28
# how much the skirt hangs straight from the hips (1) or lies on the thighs (0)
HANG=0
# how far the hands come towards the camera so a sleeve never hides them (m)
HANDS=.20
def over(m,t,ob):
    """the jacket's skirt always lies on top: the full trousers lie flat on the hips where the skirt covers them, and the skirt keeps its distance from the hips. Both know the skin point under them at rest."""
    import numpy as np; from mathutils import kdtree
    def g3(d,a): x=np.empty(len(d)*3,'f'); d.foreach_get(a,x); return x.reshape(-1,3)
    hid=[x for x in ob.modifiers if x.type in('MASK','SUBSURF','SOLIDIFY') and x.show_viewport]; [setattr(x,'show_viewport',False) for x in hid]; bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); e=ob.evaluated_get(dg); b=e.to_mesh(); BP=g3(b.vertices,'co'); BN=g3(b.vertices,'normal'); br=g3(ob.data.attributes['rest'].data,'vector') if 'rest' in ob.data.attributes else g3(ob.data.vertices,'co'); e.to_mesh_clear(); [setattr(x,'show_viewport',True) for x in hid]; assert len(BP)==len(br)
    J=np.where((br[:,2]>.5)&(br[:,2]<1.05)&(np.abs(br[:,0])<.30))[0]; kd=kdtree.KDTree(len(J)); [kd.insert(br[a],int(a)) for a in J]; kd.balance()
    def on(r,I):
        A=np.zeros((len(I),3)); N=np.zeros((len(I),3))
        for c,a in enumerate(I):
            f=kd.find_n(r[a],8); w=np.array([1/(x[2]+.004) for x in f]); w/=w.sum(); k=[x[1] for x in f]; A[c]=(BP[k]*w[:,None]).sum(0); v=(BN[k]*w[:,None]).sum(0); N[c]=v/(np.linalg.norm(v)+1e-9)
        return A,N
    def even(me,P,I,rounds,keep):
        """smooth a region a little so the joint does not crease"""
        n=len(P); q=np.zeros(n,bool); q[I]=True; ed=np.empty(len(me.edges)*2,'i'); me.edges.foreach_get('vertices',ed); ed=ed.reshape(-1,2); ed=ed[q[ed].any(1)]; dg_=np.maximum(np.bincount(ed.ravel(),minlength=n),1)[:,None]
        for _ in range(rounds): A=np.zeros_like(P); np.add.at(A,ed[:,0],P[ed[:,1]]); np.add.at(A,ed[:,1],P[ed[:,0]]); A/=dg_; P[I]=P[I]*keep+A[I]*(1-keep)
        return P
    q=g3(t.attributes['rest'].data,'vector'); Q=g3(t.vertices,'co').astype(float); I=np.where(q[:,2]>TUCK[0])[0]; A,N=on(q,I); w=np.clip((q[I,2]-TUCK[0])/(TUCK[1]-TUCK[0]),0,1); w=(w*w*(3-2*w))[:,None]; Q[I]=Q[I]*(1-w)+(A+N*.007)*w; Q=even(t,Q,I,4,.5); t.vertices.foreach_set('co',Q.ravel()); t.update()
    r=g3(m.attributes['rest'].data,'vector'); P=g3(m.vertices,'co').astype(float); K=np.where((r[:,2]<.97)&(np.abs(r[:,0])<.32))[0]; A,N=on(r,K); gap=.020+.020*np.clip((.90-r[K,2])/.15,0,1)
    for _ in range(2): z=((P[K]-A)*N).sum(1); P[K]+=N*np.maximum(0,gap-z)[:,None]; P=even(m,P,K[r[K,2]<.92],3,.5)
    m.vertices.foreach_set('co',P.ravel()); m.update(); print('SKIRT lifted at most cm',round(100*float((gap-z).max()),1))
    if HANG:
        # the skirt hangs straight down from the waist in its own shape instead of riding on the raised thighs, so the hem looks the same in every step
        b_=bpy.data.objects['Arm'].pose.bones['J_Bip_C_Hips']; M_=np.array(b_.matrix@b_.bone.matrix_local.inverted()); rm=(b_.matrix@b_.bone.matrix_local.inverted()).to_3x3(); ax_=rm@mathutils.Vector((1,0,0)); ya=math.atan2(ax_.y,ax_.x); Z_=np.array(mathutils.Matrix.Rotation(ya,3,'Z')); w0=np.array((0,-.03,.93)); H_=(r-w0)@Z_.T+(M_[:3,:3]@w0+M_[:3,3]); w=HANG*(np.clip((.94-r[:,2])/.05,0,1)*(np.abs(r[:,0])<.32))[:,None]; P=P*(1-w)+H_*w; P=even(m,P,np.where(w[:,0]>0)[0],2,.5)
    # a raised thigh crumples the trousers up over the hem. The camera has no perspective: the near side of the skirt, and the sash, move towards it and are drawn on top while their outline stays the same
    import props; D=np.array(props.D_); NM=g3(m.vertices,'normal'); f=np.clip((NM@D+.35)/.45,0,1) if not HANG else np.clip(((P-(M_[:3,:3]@w0+M_[:3,3]))@D+.06)/.05,0,1); f=f*np.clip((.905-r[:,2])/.05,0,1)*(np.abs(r[:,0])<.32); f=even(m,np.repeat(f[:,None],3,1),np.arange(len(f)),4,.5); m.vertices.foreach_set('co',(P+D[None,:]*f*FRONT).ravel()); m.update()
    s=bpy.data.objects['Sash']; sm=bpy.data.meshes.new_from_object(s.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); so=bpy.data.objects.new('S_Sash',sm); so.location=D*.20; bpy.context.scene.collection.objects.link(so); s.hide_render=True
    # the hands come towards the camera in the same way, so a wide sleeve that slid over them never hides them
    if 'cls' not in ob.data.attributes:
        at=ob.data.attributes.new('cls','INT','FACE'); gi=ob.vertex_groups['EYES'].index; ey={v.index for v in ob.data.vertices if any(q_.group==gi for q_ in v.groups)}; at.data.foreach_set('value',[21 if p.vertices[0] in ey else 20 for p in ob.data.polygons])
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); bm_=bpy.data.meshes.new_from_object(ob.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); X0=np.abs(g3(bm_.attributes['rest'].data,'vector')[:,0]); wr=abs(bpy.data.objects['Arm'].data.bones['J_Bip_L_Hand'].head_local.x); f=np.clip((X0-(wr-.09))/.10,0,1); bm_.vertices.foreach_set('co',(g3(bm_.vertices,'co')+D[None,:]*f[:,None]*HANDS).ravel()); bm_.update(); bo=bpy.data.objects.new('S_Body',bm_); bpy.context.scene.collection.objects.link(bo); ob.hide_render=True
    return [so,bo]
# how far Wail's legs move away from the camera so they stay behind the front of the coat (m)
BEHIND=.09
def legs_behind():
    """a leg that has slipped through the front of the coat is drawn behind it; the outline stays the same"""
    import props; D=V(props.D_); dg=bpy.context.evaluated_depsgraph_get(); L=[]
    for n in('S_Trousers','Boots'):
        s=bpy.data.objects.get(n)
        if n=='S_Trousers' and s: s.location-=D*BEHIND; continue
        o=bpy.data.objects.new('S_'+n,bpy.data.meshes.new_from_object(s.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)); o.location=-D*BEHIND; bpy.context.scene.collection.objects.link(o); s.hide_render=True; L.append(o)
    return L
def dress(who,ob,sh,arm):
    bm=bmesh.new(); bm.from_mesh(sh.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0015); bm.to_mesh(sh.data); bm.free(); pin=g.pin
    if who=='wave':
        C=happi(sh); X=[layer(sh,'Shirt',1.13,1.30,CL['vest'],lambda c:.004,1,.07)]
        def e(c): t=T_(.97,.62,c.z); return .014+.075*t*(1-.62*T_(.42,.27,c.z))
        T=layer(sh,'Trousers',.27,.965,CL['trousers'],lambda c:e(c)*(1 if abs(c.x)>.05 or c.z>.8 else .3))
        X+=[layer(sh,'Wrap',.12,.32,CL['wrap'],lambda c:.004+.003*math.sin(c.z*140)),layer(sh,'Boots',-.1,.16,CL['boot'],lambda c:.010,2,None,feet),layer(sh,'Sash',.905,1.015,CL['sash'],lambda c:.034+.008*math.sin((c.z-.905)/.11*math.pi),1)]
        pin(C,lambda c:1 if c.z>1.33 and abs(c.x)<.15 else .9 if .90<c.z<1.02 and abs(c.x)<.2 else .35 if c.z>1.02 and abs(c.x)<.17 else .16 if c.z>1.19 and abs(c.x)>.17 else SLEEVE if abs(c.x)>.2 else SKIRT)
        if SKIRT: ride(C,ob)
        # under the jacket's skirt the trousers stay close to the leg, so the skirt always lies on top
        pin(T,lambda c:1 if c.z>(.80 if SKIRT else .90) else .95 if c.z<.285 else .05); hide=lambda c:c.z>1.10 and abs(c.x)<.16 or abs(c.x)>ARM_X
    else:
        C=robe(sh); X=[layer(sh,'Boots',-.1,.16,CL['boot'],lambda c:.008,2,None,feet)]
        T=layer(sh,'Trousers',.105,.965,CL['trousers'],lambda c:.014)
        # both arms thrown high and dropped again: the chest of the coat is held, or it rides up over the chin
        hold='sup3' in sys.argv
        pin(C,lambda c:max(.35,min(1,.35+.65*(c.z-1.02)/.16)) if hold and c.z>1.02 and abs(c.x)<.19 else 1 if c.z>1.33 and abs(c.x)<.15 else .95 if abs(c.x)>.53 else .75 if abs(c.x)>.22 else .3+.6*max(0,(c.z-1.26)/.07) if c.z>1.22 and abs(c.x)<.19 else .10 if abs(c.x)>.19 else .10 if c.z>.95 else 0)
        pin(T,lambda c:1); hide=lambda c:c.z>1.24 and abs(c.x)<.12 or abs(c.x)>HAND_X
    for o in[C,T]+X: g.keep_rest(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]
    g.keep_rest(ob); g.cloth(C,arm,.35 if who=='wave' else .4,.9 if who=='wave' else .5,.02,False)
    if who=='wave': g.cloth(T,arm,.3,.8,.0)
    else: T.modifiers.new('arm','ARMATURE').object=arm
    for o in X: o.modifiers.new('arm','ARMATURE').object=arm
    c1=bpy.data.collections.new('colC'); c2=bpy.data.collections.new('colT'); [bpy.context.scene.collection.children.link(c) for c in(c1,c2)]; [c1.objects.link(o) for o in((ob,) if SKIRT else (ob,T))]; c2.objects.link(ob)
    C.modifiers['cloth'].collision_settings.collection=c1
    if who=='wave': T.modifiers['cloth'].collision_settings.collection=c2
    else: k_=C.modifiers['cloth'].collision_settings; k_.collision_quality=8; k_.distance_min=.006
    for o,t in((ob,.006),(T,.004 if who=='wave' else .014)): o.modifiers.new('col','COLLISION'); o.collision.thickness_outer=t; o.collision.cloth_friction=8
    if who=='howl' and any(a in CALF_IN for a in sys.argv):
        # the coat must not hook behind the rear calf: it meets stand-ins without that calf, and legs_behind() draws the leg behind it
        for o in(ob,T):
            q=o.copy(); q.data=o.data.copy(); q.name='Col'+o.name; bpy.context.scene.collection.objects.link(q); b_=bmesh.new(); b_.from_mesh(q.data); bmesh.ops.delete(b_,geom=[v for v in b_.verts if v.co.x<0 and v.co.z<CALF],context='VERTS'); b_.to_mesh(q.data); b_.free()
            q.hide_render=True; c1.objects.unlink(o); c1.objects.link(q); o.modifiers.remove(o.modifiers['col'])
    sh.hide_render=True; vg=ob.vertex_groups.new(name='SHOW'); vg.add([v.index for v in ob.data.vertices if hide(v.co)],1,'REPLACE'); ob.modifiers.new('mask','MASK').vertex_group='SHOW'
    return [C,T]+X
COL={'Coat':(.06,.14,.30),'Trousers':(.05,.1,.25),'Shirt':(.8,.7,.5),'Wrap':(.8,.75,.6),'Boots':(.8,.8,.75),'Sash':(.7,.15,.03),'Body':(.8,.5,.4)}
def look(sc,cam,ob,f,yaw=50,scale=1.75,cz=.78,cx=0,res=1000):
    a=math.radians(yaw); cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=scale; cam.location=(-6*math.sin(a)+cx*math.cos(a),-6*math.cos(a)-cx*math.sin(a),cz); sc.render.resolution_x=sc.render.resolution_y=res; sc.render.filepath=os.path.abspath(f); bpy.ops.render.render(write_still=True)
# ---------------- hair, scarf ----------------
def head_frame(ob,arm):
    hb=arm.data.bones['J_Bip_C_Head']; M=arm.pose.bones['J_Bip_C_Head'].matrix@hb.matrix_local.inverted(); gi=ob.vertex_groups['J_Bip_C_Head'].index
    H=np.array([v.co for v in ob.data.vertices if any(q.group==gi and q.weight>.95 for q in v.groups)]); top=H[:,2].max(); up=H[H[:,2]>top-.13]; c=V((0,(up[:,1].min()+up[:,1].max())/2,top-.095)); ax=V((up[:,0].max(),(up[:,1].max()-up[:,1].min())/2,.095)); return M,c,ax
def bob(ob,arm,ph=0,am=0):
    """straight black bob: locks fall from the crown, blunt at the jaw, cut fringe"""
    import props; rnd=random.Random(3); M,c,ax=head_frame(ob,arm); P=[]
    for lay in range(3):
        for i in range(46):
            az=2*math.pi*(i+.33*lay)/46+rnd.gauss(0,.03); a=abs(math.degrees((az+math.pi)%(2*math.pi)-math.pi)); fr=a<52; th1=math.radians(56+rnd.uniform(-2,4) if fr else 96); pts=[]
            for k in range(14): th=.12+(th1-.12)*k/13; q=V((math.sin(th)*math.sin(az),-math.sin(th)*math.cos(az),math.cos(th))); o=.010+.004*lay+.010*math.sin(th); pts.append(V((c.x+q.x*(ax.x+o),c.y+q.y*(ax.y+o),c.z+q.z*(ax.z+o))))
            if not fr:
                b=pts[-1]; dn=.105+.022*(a/180)+rnd.uniform(-.006,.006)
                for k in range(1,9): t=k/8; r=V((b.x-c.x,b.y-c.y,0)).normalized(); pts.append(b+V((0,0,-dn*t))+r*(.012*math.sin(t*2.6)-.010*t)+V((0,1,0))*(am*.045*t*t*math.sin(ph-1.1-t*.8)))
            n=len(pts); P.append(([M@p for p in pts],[.017*min(1,.45+k*.15) if k<n-2 else .013 for k in range(n)],.30,[(M.to_3x3()@V((p.x-c.x,p.y-c.y,.4*(p.z-c.z)))).normalized() for p in pts]))
    return props.tube('Hair',P,9)
def crest(ob,arm,ph=0,am=0):
    """the ponytail is a breaking wave: rises from the crown, arches back, curls in"""
    import props; from props import R_,U_,D_; M,c,ax=head_frame(ob,arm); b=M@V((c.x,c.y+ax.y*.55,c.z+ax.z*.80)); o0=lambda x,y:b+R_*x+U_*y
    from scipy.interpolate import splprep,splev
    K=np.array([(0,0),(-.035,.075),(-.125,.165),(-.265,.195),(-.385,.120),(-.420,-.010),(-.355,-.105),(-.265,-.095),(-.250,-.030)]); t,_=splprep(K.T,s=0,k=3); x,y=splev(np.linspace(0,1,44),t); W=[float(np.interp(i/43,[0,.12,.35,.6,.8,1],[.032,.058,.082,.078,.056,.034])) for i in range(44)]; W=[max(.012,w) for w in W]
    # the swell runs out along the wave: every part turns a little later and a little more than the part before it
    if am:
        q=[(x[0],y[0])]; 
        for i in range(1,len(x)):
            s_=i/43; a=am*(.05+.30*s_)*math.sin(ph-.6-2.2*s_); dx,dy=x[i]-x[i-1],y[i]-y[i-1]; q.append((q[-1][0]+dx*math.cos(a)-dy*math.sin(a),q[-1][1]+dx*math.sin(a)+dy*math.cos(a)))
        x,y=zip(*q)
    if TILT: ca,sa=math.cos(math.radians(TILT)),math.sin(math.radians(TILT)); x,y=zip(*[(a*ca-d*sa,a*sa+d*ca) for a,d in zip(x,y)])
    P=[o0(a,d) for a,d in zip(x,y)]; tie=[M@V((c.x,c.y+ax.y*(.42+.0*k),c.z+ax.z*(.84)))+ (P[1]-P[0]).normalized()*(.010*k) for k in range(5)]
    o=props.tube('Crest',[(P,W,.62,[D_]*44)],16,14); props.tube('Tie',[(tie,[.034]*5,1,[D_]*5)],8,12); o['path']=[v for p in P for v in p]; o['w']=W; return o
def howl_hair(ob,arm,ph=0,am=0):
    import props; props.SEED=11; props.HAIRLINE=[36,33,20,2,-14,-34,-44]; props.HAIR_N=130; props.CURLS=[(.36,.55,.62,.05,1.1,1,.0),(.42,.55,.40,.05,1.1,1,.5),(.44,.55,.14,.05,1.1,1,1.0),(.34,.5,-.16,.05,1.1,1,1.5)]; C=props.CURLS; props.CURLS=[(a,b,w+am*.22*math.sin(ph-.5-i*.35),d,e,f,g_+(ph if am==1 else 1.1*math.sin(ph)*(am>0))) for i,(a,b,w,d,e,f,g_) in enumerate(C)]; o=props.hair(ob,arm); props.CURLS=C; return o
def howl_scarf(arm,ph=0,am=0):
    import props; from props import R_,U_,D_
    nk=arm.pose.bones['J_Bip_C_Neck']; h=nk.head.copy(); t=arm.pose.bones['J_Bip_C_Head'].head.copy(); axis=(t-h).normalized(); c=h.lerp(t,.15); s=axis.cross(V((0,1,0))).normalized(); f=s.cross(axis).normalized(); wr=[]
    for k in range(2): wr.append(([c+axis*(.012*math.sin(a+k*2)+.020*k-.010)+s*math.cos(a)*(.082+.008*k)+f*math.sin(a)*(.086+.008*k) for a in np.linspace(0,2*math.pi,30)],[.024]*30,.55,[axis]*30))
    b=c-R_*.08-U_*.012+D_*.0
    tl=[props.ribbon('t',[b.copy()]+props.spiral_path(b,-R_*.9+U_*.1,.86,110,1.0,(-1,.16+am*.16*math.sin(ph-1.2)),.06,1.1,1,bias=.2+(ph if am==1 else 1.1*math.sin(ph)*(am>0))),.046,10),props.ribbon('t',[b.copy()]+props.spiral_path(b-U_*.02,-R_*.8-U_*.4,.66,90,.95,(-1,-.34+am*.18*math.sin(ph-1.7)),.05,1.1,1,bias=.7+(ph if am==1 else 1.1*math.sin(ph)*(am>0))),.036,10)]
    return props.tube('Scarf',wr+tl,10,10)
def finish(who):
    O=bpy.data.objects
    for n,i in(('Coat',5),('Trousers',5)):
        o=O[n]
        if 'cloth' in o.modifiers or 1: m=o.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=i; m=o.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=1
    if who=='wave': bob(O['Body'],O['Arm']); crest(O['Body'],O['Arm'])
    else: howl_hair(O['Body'],O['Arm']); howl_scarf(O['Arm'])
if __name__=='__main__' and sys.argv[2]=='props':
    who=sys.argv[1]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[3])); sc=bpy.context.scene; sc.frame_set(sc.frame_current); finish(who)
    for n,c in(('Hair',(.03,.03,.05) if who=='wave' else (.12,.04,.02)),('Crest',(.05,.2,.4)),('Tie',(.7,.15,.03)),('Scarf',(.7,.2,.03))):
        if n in bpy.data.objects: m=bpy.data.materials.new(n); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=c+(1,); bpy.data.objects[n].data.materials.append(m)
    look(sc,sc.camera,None,f'c_{who}.png',50,2.0,.92); look(sc,sc.camera,None,f'c_{who}_face.png',50,.62,bpy.data.objects['Arm'].pose.bones['J_Bip_C_Head'].head.z+.09,bpy.data.objects['Arm'].pose.bones['J_Bip_C_Head'].head.dot(__import__('props').R_),600)
    if len(sys.argv)>4:
        import passes; from props import R_,U_; cx,cz=(.10,1.0) if who=='wave' else (-.16,.82); O=bpy.data.objects
        dg=bpy.context.evaluated_depsgraph_get(); q=lambda p:(800+(p.dot(R_)-cx)*1600/1.72,800-(p.z-cz)*1600/1.72)
        j={'bones':{b.name:q(b.head) for b in O['Arm'].pose.bones}}
        if who=='wave': pa=O['Crest']['path']; j['crest']=[q(V(pa[i:i+3])) for i in range(0,len(pa),3)]; j['w']=[w*1600/1.72 for w in O['Crest']['w']]
        os.makedirs(sys.argv[4],exist_ok=True); __import__('json').dump(j,open(sys.argv[4]+'/geo.json','w')); passes.run(sys.argv[4],1600,1600,1.72,cx,cz)
elif __name__=='__main__':
    who,mode,out=sys.argv[1:4]; bpy.ops.wm.read_factory_settings(use_empty=True)
    if who=='howl': body.HEAD_SCALE=1.06
    ob,sh,arm=body.build(who); objs=dress(who,ob,sh,arm); {'wave':pose_wave,'howl':pose_howl}[who](arm); print('GATE',pc.judge(pc.measure(arm)) or 'PASS'); z=min((arm.pose.bones[f'J_Bip_{s}_ToeBase'].head.z,s) for s in'LR'); print('feet',[round(arm.pose.bones[f'J_Bip_{s}_{b}'].head.z,3) for s in'LR' for b in('Foot','ToeBase')])
    if mode=='quick': [o.modifiers.remove(o.modifiers['cloth']) for o in objs if 'cloth' in o.modifiers]
    g.key_pose(arm); sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; sc.cycles.samples=12; sc.cycles.use_denoising=True; t=time.time()
    g.simulate(sc) if mode=='sim' else sc.frame_set(g.SIM_POSE); print('SIM s',round(time.time()-t))
    for o in objs+[ob]:
        m=bpy.data.materials.new(o.name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs[0].default_value=(COL[o.name] if who=='wave' or o.name=='Body' else (.05,.06,.08))+(1,); b.inputs['Roughness'].default_value=.9; o.data.materials.clear(); o.data.materials.append(m)
    look(sc,cam,ob,f'c_{who}.png'); h=arm.pose.bones['J_Bip_C_Head'].head; R_=V((math.cos(math.radians(50)),-math.sin(math.radians(50)),0)); look(sc,cam,ob,f'c_{who}_face.png',50,.42,h.z+.09,h.dot(R_)+.02,600); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))
