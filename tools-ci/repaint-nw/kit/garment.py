"""Coat, shirt, trousers, boots cut from the smooth body shell in the rest pose, then draped with cloth simulation into the pose."""
import bpy, bmesh, math, mathutils, numpy as np
V=mathutils.Vector
# ---------------- CONFIG (metres, body 1.58 m) ----------------
HEM_Z=.57            # coat hem height
WAIST_Z=.93          # where the coat skirt starts
FLARE=.30            # coat skirt flare (outward per metre of drop)
SLEEVE_X=.50         # rolled sleeve ends here (elbow .38, wrist .59)
EASE={'coat':.024,'shirt':.009,'trousers':.030}
SIM_POSE=52          # frames from rest to pose
SIM_END=84           # frames until the cloth has settled
WIND=(.0,1.0,.25)    # trailing wind (the fighter faces -y)
# ---------------------------------------------------------------
def dup(sh,name):
    o=sh.copy(); o.data=sh.data.copy(); o.name=name; bpy.context.scene.collection.objects.link(o); o.modifiers.clear(); return o
def cut(bm,co,no,inner):
    """bisect; remove the side the normal points to when inner"""
    g=bm.verts[:]+bm.edges[:]+bm.faces[:]
    bmesh.ops.bisect_plane(bm,geom=g,plane_co=co,plane_no=no,clear_outer=inner)
def subdiv(o,n=1):
    m=o.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=n; m.subdivision_type='CATMULL_CLARK'
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='s')
def inflate(bm,f):
    bm.normal_update()
    d=[(v,v.normal*f(v.co)) for v in bm.verts]
    for v,x in d: v.co+=x
def ring_edges(bm,pred): return [e for e in bm.edges if e.is_boundary and all(pred(v.co) for v in e.verts)]
def extrude(bm,edges,fn,steps,cls=None,lay=None):
    """extrude an edge loop step by step; fn(co0,k)->new position"""
    base={}
    for k in range(1,steps+1):
        r=bmesh.ops.extrude_edge_only(bm,edges=edges)['geom']
        nv=[g for g in r if isinstance(g,bmesh.types.BMVert)]; edges=[g for g in r if isinstance(g,bmesh.types.BMEdge) and all(v in nv for v in g.verts)] if 0 else [g for g in r if isinstance(g,bmesh.types.BMEdge)]
        nb={}
        for v in nv:
            # source vertex = the linked vertex that is not new
            src=[e.other_vert(v) for e in v.link_edges if e.other_vert(v) not in nv]
            s=src[0]; b0=base.get(s,s.co.copy()); nb[v]=b0; v.co=fn(b0,k)
        base=nb
        if lay is not None:
            for g in r:
                if isinstance(g,bmesh.types.BMFace): g[lay]=cls
    return edges
CLS={'coat':1,'lapel':2,'cuff':3,'shirt':4,'trousers':5,'boot':6,'sole':7,'belt':8}
def coat(sh):
    o=dup(sh,'Coat'); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int.new('cls')
    cut(bm,(0,0,WAIST_Z),(0,0,-1),True); cut(bm,(0,0,1.345),(0,0,1),True)
    cut(bm,(SLEEVE_X,0,0),(1,0,0),True); cut(bm,(-SLEEVE_X,0,0),(-1,0,0),True)
    # open front: two slanted cuts from the hem to the collar
    for s in(1,-1):
        d=V((s*.050,0,.42)).normalized(); no=V((d.z*s,0,-d.x*s))
        g=[f for f in bm.faces if f.calc_center_median().y<-.03 and abs(f.calc_center_median().x)<.16]
        gg=set(g); [gg.update(f.edges) for f in g]; [gg.update(f.verts) for f in g]
        bmesh.ops.bisect_plane(bm,geom=list(gg),plane_co=(s*.030,0,WAIST_Z),plane_no=no)
    kill=[]
    for f in bm.faces:
        c=f.calc_center_median()
        if c.y<-.02 and abs(c.x)<.030+(c.z-WAIST_Z)*.050/.42-1e-4: kill.append(f)
    bmesh.ops.delete(bm,geom=kill,context='FACES')
    for f in bm.faces: f[lay]=CLS['coat']
    ea=EASE['coat']
    inflate(bm,lambda c: ea*(1- .25*min(1,max(0,(abs(c.x)-.36)/.14))+ .8*max(0,(1.1-c.z)/.2)))
    # skirt of the coat
    hem=ring_edges(bm,lambda c:c.z<WAIST_Z+.035 and abs(c.x)<.3)
    n=12; dz=(WAIST_Z-HEM_Z)/n
    def fn(b,k):
        r=V((b.x,b.y+.02,0)); r.normalize(); out=FLARE*dz*k*(1.2 if b.y>0 else .8)+.012*min(k,3)
        return V((b.x+r.x*out*1.0,b.y+r.y*out,b.z-dz*k-(.10*k/n if b.y>0 else 0)))
    extrude(bm,hem,fn,n,CLS['coat'],lay)
    # lapels: folded back from the front edge, above the belt
    for s in(1,-1):
        fe=[e for e in bm.edges if e.is_boundary and all(v.co.y<-.0 and v.co.z>1.0 and 0<v.co.x*s<.14 for v in e.verts)]
        def fl(b,k,s=s):
            t=max(0,min(1,(b.z-1.0)/.25)); w=(.014+.060*math.sin(math.pi*min(1,t*.95+.05))**.8)
            return V((b.x+s*w*k/3,b.y-.016-.004*k+.35*w*k/3*.35,b.z+.012*k*t))
        extrude(bm,fe,fl,3,CLS['lapel'],lay)
    # standing collar round the back of the neck
    ce=[e for e in bm.edges if e.is_boundary and all(v.co.z>1.33 and abs(v.co.x)<.13 for v in e.verts)]
    extrude(bm,ce,lambda b,k:V((b.x*(1+.05*k),b.y*(1+.0*k)+.004*k*(1 if b.y>0 else -1),b.z+.016*k)),3,CLS['lapel'],lay)
    # rolled cuffs
    for s in(1,-1):
        cu=[e for e in bm.edges if e.is_boundary and all(v.co.x*s>SLEEVE_X-.01 for v in e.verts)]
        cv=set(v for e in cu for v in e.verts); c0=sum((v.co for v in cv),V())/len(cv)
        def fc(b,k,s=s,c0=c0):
            r=b-c0; r.x=0; q=[(.004,.007),(-.004,.012),(-.034,.014),(-.050,.008)][k-1]
            return V((b.x+s*q[0],b.y,b.z))+r.normalized()*q[1]
        extrude(bm,cu,fc,4,CLS['cuff'],lay)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0005); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); subdiv(o,1); return o
def shirt(sh):
    o=dup(sh,'Shirt'); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int.new('cls')
    cut(bm,(0,0,.925),(0,0,-1),True); cut(bm,(0,0,1.375),(0,0,1),True); cut(bm,(.2,0,0),(1,0,0),True); cut(bm,(-.2,0,0),(-1,0,0),True)
    for f in bm.faces: f[lay]=CLS['shirt']
    # open neck
    kill=[f for f in bm.faces if f.calc_center_median().y<-.02 and f.calc_center_median().z>1.235 and abs(f.calc_center_median().x)<(f.calc_center_median().z-1.235)*.45]
    bmesh.ops.delete(bm,geom=kill,context='FACES')
    inflate(bm,lambda c:EASE['shirt']+.012*math.exp(-((c.z-1.0)/.06)**2))
    bm.to_mesh(o.data); bm.free(); subdiv(o,1); return o
def trousers(sh):
    o=dup(sh,'Trousers'); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int.new('cls')
    cut(bm,(0,0,.965),(0,0,1),True); cut(bm,(0,0,.105),(0,0,-1),True)
    for f in bm.faces: f[lay]=CLS['belt'] if f.calc_center_median().z>.915 else CLS['trousers']
    def e(c):
        if c.z>.9: return .016
        t=(c.z-.1)/.8; return .018+EASE['trousers']*(math.sin(math.pi*min(1,max(0,t))**.8)*.6+.55*(1-t))
    # keep the two legs apart at the inner thigh
    inflate(bm,lambda c:e(c)*(1 if abs(c.x)>.05 or c.z>.8 else .35))
    bm.to_mesh(o.data); bm.free(); subdiv(o,2); return o
def boots(sh):
    o=dup(sh,'Boots'); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int.new('cls')
    cut(bm,(0,0,.17),(0,0,1),True)
    for f in bm.faces: f[lay]=CLS['boot']
    inflate(bm,lambda c:.013+.004*(c.z<.05))
    for v in bm.verts:
        if v.co.z<.004: v.co.z=-.022
    for f in bm.faces:
        if f.calc_center_median().z<.002: f[lay]=CLS['sole']
    bm.to_mesh(o.data); bm.free(); subdiv(o,2); return o
def pin(o,f):
    g=o.vertex_groups.new(name='PIN')
    for v in o.data.vertices: g.add([v.index],max(0,min(1,f(v.co))),'REPLACE')
def cloth(o,arm,mass,bend,shrink,selfc=False):
    # exact rest position kept as an attribute: pattern and strokes stick to the cloth in every pose
    m=o.modifiers.new('arm','ARMATURE'); m.object=arm
    c=o.modifiers.new('cloth','CLOTH'); s=c.settings; s.quality=5; s.mass=mass; s.vertex_group_mass='PIN'; s.pin_stiffness=1.5
    s.tension_stiffness=s.compression_stiffness=18; s.shear_stiffness=6; s.bending_stiffness=bend; s.air_damping=1.2
    s.tension_damping=s.compression_damping=8; s.shear_damping=5; s.shrink_min=-shrink; s.effector_weights.gravity=1
    k=c.collision_settings; k.collision_quality=4; k.distance_min=.004; k.use_self_collision=selfc; k.self_distance_min=.004
    c.point_cache.frame_start=1; c.point_cache.frame_end=SIM_END
def keep_rest(o):
    a=o.data.attributes.new('rest','FLOAT_VECTOR','POINT'); co=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',co); a.data.foreach_set('vector',co)
def dress(ob,sh,arm):
    bm=bmesh.new(); bm.from_mesh(sh.data); n0=len(bm.verts); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0015); print('GATE welded',n0-len(bm.verts),'open edges',sum(e.is_boundary for e in bm.edges)); bm.to_mesh(sh.data); bm.free()
    C=coat(sh); S=shirt(sh); T=trousers(sh); B=boots(sh)
    for o in(C,S,T,B): keep_rest(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]
    keep_rest(ob)
    def pc(c):
        ax=abs(c.x)
        if c.z>1.33: return 1
        if ax>SLEEVE_X-.06: return .5
        if c.z>1.22 and ax<.19: return .25+.6*max(0,(c.z-1.26)/.07)
        if ax>.19: return .10
        if c.z>WAIST_Z: return .05
        return 0
    pin(C,pc); pin(S,lambda c:1 if c.z<.95 or c.z>1.3 or abs(c.x)>.15 else .1)
    pin(T,lambda c:1 if c.z>.915 else .95 if c.z<.12 else .4 if c.z<.17 else .09)
    cloth(C,arm,.35,1.2,.05,False); cloth(T,arm,.3,.8,.07)
    for o in(B,S): m=o.modifiers.new('arm','ARMATURE'); m.object=arm
    for n,l in(('colC',(ob,T,S)),('colT',(ob,))):
        c=bpy.data.collections.new(n); bpy.context.scene.collection.children.link(c); [c.objects.link(o) for o in l]
    C.modifiers['cloth'].collision_settings.collection=bpy.data.collections['colC']; T.modifiers['cloth'].collision_settings.collection=bpy.data.collections['colT']
    for o,t in((ob,.006),(T,.004),(S,.006)):
        c=o.modifiers.new('col','COLLISION'); o.collision.thickness_outer=t; o.collision.cloth_friction=8
    sh.hide_render=True
    # only skin that shows is drawn: head, neck, forearms, hands
    g=ob.vertex_groups.new(name='SHOW')
    for v in ob.data.vertices:
        if v.co.z>1.24 and abs(v.co.x)<.12 or abs(v.co.x)>SLEEVE_X-.05: g.add([v.index],1,'REPLACE')
    m=ob.modifiers.new('mask','MASK'); m.vertex_group='SHOW'
    return C,S,T,B
def key_pose(arm):
    """take the pose now on the rig, key it at SIM_POSE, rest at 1"""
    q={}
    for b in arm.pose.bones:
        b.rotation_mode='QUATERNION'; q[b.name]=(b.location.copy(),b.rotation_quaternion.copy())
    for b in arm.pose.bones:
        b.location=(0,0,0); b.rotation_quaternion=(1,0,0,0); b.keyframe_insert('location',frame=1); b.keyframe_insert('rotation_quaternion',frame=1)
        l,r=q[b.name]
        if r.w<0: r=-r
        b.location=l; b.rotation_quaternion=r; b.keyframe_insert('location',frame=SIM_POSE); b.keyframe_insert('rotation_quaternion',frame=SIM_POSE)
def simulate(sc):
    w=bpy.data.objects.new('wind',None); sc.collection.objects.link(w)
    bpy.context.view_layer.objects.active=w; w.location=(0,-2,1); w.rotation_euler=V((WIND)).to_track_quat('Z','Y').to_euler()
    w.select_set(True); bpy.ops.object.forcefield_toggle(); w.field.type='WIND'; w.field.strength=55; w.field.noise=1.5; w.field.seed=4
    import time
    t=time.time()
    for f in range(1,SIM_END+1):
        sc.frame_set(f)
        if f%10==0: print('SIM f',f,round(time.time()-t),flush=True)
