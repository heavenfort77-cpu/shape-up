"""Quadra: stiff square tabard over long sleeves, straight trousers, block boots. Vektor: short flared tunic, tight sleeves, tapered trousers, pointed boots."""
import bpy,bmesh,math,mathutils,numpy as np
import garment as G
V=mathutils.Vector
# ---------------- CONFIG (metres, rest pose) ----------------
CFG={
 # hem height, waist seam, neck height, armhole x, ease, skirt flare, cloth stiffness, bend stiffness, sleeve ease, trouser ease (top, hem)
 'grid':dict(hem=.73,waist=.93,neck=1.345,arm=.205,ease=.032,flare=.03,box=(.180,.128,.0),cone=.0,sq=5,stiff=40,bend=25,sleeve=.017,leg=(.024,.040),wind=0),
 'constellation':dict(hem=.765,waist=.95,neck=1.34,arm=.182,ease=.016,flare=.36,box=(.158,.134,.0),cone=.12,sq=2.4,stiff=22,bend=4,sleeve=.010,leg=(.014,.010),wind=40),
}
CLS=dict(tunic=1,collar=2,cuff=3,sleeve=4,trousers=5,boot=6,sole=7,belt=8)
# ------------------------------------------------------------
def tunic(sh,c):
    o=G.dup(sh,'Coat'); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int.new('cls')
    G.cut(bm,(0,0,c['waist']),(0,0,-1),True); G.cut(bm,(0,0,c['neck']),(0,0,1),True); G.cut(bm,(c['arm'],0,0),(1,0,0),True); G.cut(bm,(-c['arm'],0,0),(-1,0,0),True)
    for f in bm.faces: f[lay]=1
    G.inflate(bm,lambda p:c['ease']*(1+.6*max(0,(1.1-p.z)/.2)))
    # chest and waist hang as one plane from the shoulders: a box for Quadra, a cone for Vektor
    bx,by,cy=c['box']
    for v in bm.verts:
        p=v.co; t=max(0,min(1,(1.27-p.z)/.10)); a=math.atan2(p.x,-(p.y-cy))
        if t<=0 or abs(p.x)>.19 and p.z>1.15: continue
        g=1+c['cone']*(1.27-p.z); q=c['sq']; r=(abs(math.sin(a)/(bx*g))**q+abs(math.cos(a)/(by*g))**q)**(-1/q); r=max(r,math.hypot(p.x,p.y-cy)); p.x+=t*(math.sin(a)*r-p.x); p.y+=t*(cy-math.cos(a)*r-p.y)
    hem=G.ring_edges(bm,lambda p:p.z<c['waist']+.04 and abs(p.x)<.3); n=12; dz=(c['waist']-c['hem'])/n
    def fn(b,k):
        r=V((b.x,b.y+.01,0)); r.normalize(); out=c['flare']*dz*k+.006*min(k,3); return V((b.x+r.x*out,b.y+r.y*out,b.z-dz*k))
    G.extrude(bm,hem,fn,n,1,lay)
    ce=[e for e in bm.edges if e.is_boundary and all(v.co.z>c['neck']-.02 and abs(v.co.x)<.14 for v in e.verts)]
    G.extrude(bm,ce,lambda b,k:V((b.x*(1-.05*k),b.y*(1-.05*k),b.z+.017*k)),2,2,lay)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0005); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); G.subdiv(o,1); return o
def sleeves(sh,c):
    o=G.dup(sh,'Shirt'); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int.new('cls')
    G.cut(bm,(0,0,1.0),(0,0,-1),True); G.cut(bm,(0,0,1.375),(0,0,1),True); G.cut(bm,(.575,0,0),(1,0,0),True); G.cut(bm,(-.575,0,0),(-1,0,0),True)
    for f in bm.faces: f[lay]=3 if abs(f.calc_center_median().x)>.548 else 4
    G.inflate(bm,lambda p:c['sleeve']*(1 if abs(p.x)>.16 else .35)*(1.35 if abs(p.x)>.548 else 1))
    bm.to_mesh(o.data); bm.free(); G.subdiv(o,2); return o
def trousers(sh,c):
    o=G.dup(sh,'Trousers'); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int.new('cls')
    G.cut(bm,(0,0,.98),(0,0,1),True); G.cut(bm,(0,0,.105),(0,0,-1),True)
    for f in bm.faces: f[lay]=5
    a,b=c['leg']
    def e(p): t=min(1,max(0,(p.z-.1)/.8)); return (a*t+b*(1-t)+.012*math.sin(math.pi*t))*(1 if abs(p.x)>.05 or p.z>.8 else .35)
    G.inflate(bm,e); bm.to_mesh(o.data); bm.free(); G.subdiv(o,2); return o
def boots(sh,fid):
    o=G.dup(sh,'Boots'); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int.new('cls')
    G.cut(bm,(0,0,.19 if fid=='grid' else .23),(0,0,1),True)
    for f in bm.faces: f[lay]=6
    G.inflate(bm,lambda p:.014 if fid=='grid' or p.z<.12 else .024)
    ys=[v.co.y for v in bm.verts]; y0,y1=min(ys),max(ys)
    for v in bm.verts:
        p=v.co; cx=.10*(1 if p.x>0 else -1)
        if fid=='grid':
            # block toe: push out to a box
            t=max(0,min(1,(-.03-p.y)/.08)); w=.052
            if p.z<.12 and t>0: p.x+=t*.55*((cx+math.copysign(w,p.x-cx))-p.x)*(1 if abs(p.x-cx)>.012 else 0); p.y+=t*.35*((y0-.006)-p.y)*max(0,(-.09-p.y)/.06) if p.y<-.09 else 0
        else:
            # pointed toe
            t=max(0,min(1,(-.05-p.y)/(-.05-y0)));
            if p.z<.13: p.x+=(cx*1.05-p.x)*.94*t**1.3; p.y-=.12*t**2.0; p.z+=.018*t**2
        if p.z<.004+.018*(0 if fid=='grid' else t**2): p.z=-.024 if fid=='grid' else -.014+.018*t**2
    for f in bm.faces:
        if f.calc_center_median().z<.001: f[lay]=7
    bm.to_mesh(o.data); bm.free(); G.subdiv(o,2 if fid!='grid' else 1); return o
def dress(ob,sh,arm,fid):
    c=CFG[fid]; bm=bmesh.new(); bm.from_mesh(sh.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0015); bm.to_mesh(sh.data); bm.free()
    C,S,T,B=tunic(sh,c),sleeves(sh,c),trousers(sh,c),boots(sh,fid)
    for o in(C,S,T,B): G.keep_rest(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]
    G.keep_rest(ob)
    G.pin(C,lambda p:1 if p.z>1.30 or p.z>1.2 and abs(p.x)>c['arm']-.035 else .5 if p.z>1.24 else .22 if p.z>1.0 else .08 if p.z>c['waist'] else 0)
    G.pin(S,lambda p:1 if abs(p.x)<.17 or abs(p.x)>.54 else .22); G.pin(T,lambda p:1 if p.z>.915 else .95 if p.z<.12 else .4 if p.z<.18 else .10)
    for o,m,sk in((C,.35,.0),(T,.3,.05)): G.cloth(o,arm,m,c['bend'] if o is C else 1.0,sk)
    s=C.modifiers['cloth'].settings; s.tension_stiffness=s.compression_stiffness=c['stiff']; s.shear_stiffness=c['stiff']*.5
    
    # sleeves follow the arm without cloth (the fine mesh crumpled); the painted planes make their folds
    for o in(B,S): m=o.modifiers.new('arm','ARMATURE'); m.object=arm
    for n,l in(('colC',(ob,T,S)),('colT',(ob,)),('colS',(ob,))): k=bpy.data.collections.new(n); bpy.context.scene.collection.children.link(k); [k.objects.link(o) for o in l]
    for o,n in((C,'colC'),(T,'colT')): o.modifiers['cloth'].collision_settings.collection=bpy.data.collections[n]
    for o,t in((ob,.004),(T,.004),(S,.005)): o.modifiers.new('col','COLLISION'); o.collision.thickness_outer=t; o.collision.cloth_friction=8
    sh.hide_render=True; g=ob.vertex_groups.new(name='SHOW')
    for v in ob.data.vertices:
        if v.co.z>1.27 and abs(v.co.x)<.12 or abs(v.co.x)>.55: g.add([v.index],1,'REPLACE')
    m=ob.modifiers.new('mask','MASK'); m.vertex_group='SHOW'; G.WIND=(0,1.,.2); return C,S,T,B
def hold_front(k,rest=0):
    """the coat front follows the body more strongly, so a knee does not throw it out; the back is held by rest"""
    o=bpy.data.objects['Coat']; g=o.vertex_groups['PIN']; a=o.data.attributes['rest'].data
    for v in o.data.vertices:
        q=k if a[v.index].vector.y<-.02 else rest
        try: w=g.weight(v.index)
        except RuntimeError: w=0
        if w<q: g.add([v.index],q,'REPLACE')
def simulate(sc,fid):
    import time; w=CFG[fid]['wind']
    if w:
        o=bpy.data.objects.new('wind',None); sc.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.location=(0,-2,1); o.rotation_euler=V((0,1,.2)).to_track_quat('Z','Y').to_euler(); o.select_set(True); bpy.ops.object.forcefield_toggle(); o.field.type='WIND'; o.field.strength=w; o.field.noise=1; o.field.seed=4
    t=time.time()
    for f in range(1,G.SIM_END+1):
        sc.frame_set(f)
        if f%20==0: print('SIM f',f,round(time.time()-t),flush=True)
