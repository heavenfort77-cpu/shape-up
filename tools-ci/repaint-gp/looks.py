"""Gilda and Pointelle on the Nocturne repaint method: own body, own face, own clothes, own stance."""
import bpy,bmesh,math,mathutils,numpy as np
import body,garment as G,swirl_fighter as sf
V=mathutils.Vector
# ---------------- CONFIG ----------------
BODY={
 # Gilda: tall, full and calm
 'mosaic':{'macrodetails/caucasian-female-young':.8,'macrodetails/asian-female-young':.2,'macrodetails/universal-female-young-averagemuscle-averageweight':.75,
  'macrodetails/universal-female-young-averagemuscle-maxweight':.10,'macrodetails/universal-female-young-averagemuscle-minweight':.15,'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions':.7,'macrodetails/height/female-young-averagemuscle-averageweight-maxheight':.05},
 # Pointelle: slight and light
 'dot':{'macrodetails/caucasian-female-young':.6,'macrodetails/african-female-young':.4,'macrodetails/universal-female-young-averagemuscle-averageweight':.40,
  'macrodetails/universal-female-young-averagemuscle-minweight':.60,'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions':.9,'macrodetails/height/female-young-averagemuscle-averageweight-minheight':.09},
}
FACE={
 # soft oval, heavy lids, long straight nose, full mouth
 'mosaic':{'head/head-oval':.7,'head/head-age-decr':.45,'head/head-scale-horiz-decr':.10,'cheek/l-cheek-volume-incr':.35,'cheek/r-cheek-volume-incr':.35,'chin/chin-width-decr':.45,'chin/chin-bones-decr':.7,'chin/chin-prominent-decr':.3,'nose/nose-greek-incr':.25,'nose/nose-scale-horiz-decr':.4,'nose/nose-scale-depth-decr':.25,'mouth/mouth-upperlip-volume-incr':.6,'mouth/mouth-lowerlip-volume-incr':.6,'mouth/mouth-scale-horiz-decr':.15,
  'eyes/l-eye-height2-decr':.15,'eyes/r-eye-height2-decr':.15,'eyes/l-eye-scale-incr':.9,'eyes/r-eye-scale-incr':.9,'eyebrows/eyebrows-trans-up':.4,'forehead/forehead-scale-vert-decr':.5,'neck/measure-neck-height-incr':.4,'neck/measure-neck-circ-decr':.7},
 # small round face, short upturned nose, small pointed chin
 'dot':{'head/head-round':.5,'head/head-age-decr':.6,'nose/nose-point-up':.6,'nose/nose-scale-vert-decr':.35,'nose/nose-scale-horiz-decr':.3,'nose/nose-scale-depth-decr':.3,'nose/nose-curve-concave':.5,'chin/chin-triangle':.5,'chin/chin-bones-decr':.7,'chin/chin-width-decr':.45,'chin/chin-height-decr':.35,'mouth/mouth-scale-horiz-decr':.25,'mouth/mouth-angles-up':.5,
  'eyes/l-eye-scale-incr':1.0,'eyes/r-eye-scale-incr':1.0,'cheek/l-cheek-volume-incr':.5,'cheek/r-cheek-volume-incr':.5,'neck/measure-neck-circ-decr':.7},
}
C={'robe':1,'lining':2,'band':3,'jacket':4,'skirt':5,'shoe':6,'hair':9,'collar':10,'stick':11,'canopy':12,'canopy_in':13,'orn':14,'disc':15,'hat':16,'ribbon':17}
# ----------------------------------------
# boots up to below the knee (m), so a raised skirt shows a leg and not a gap
BOOT=.44
M={}
def measure(arm):
    b=arm.data.bones; h=lambda n:b['J_Bip_'+n].head_local; M.update(hand_x=h('L_Hand').x,arm_z=h('L_LowerArm').z,sh_x=h('L_UpperArm').x,neck_z=h('C_Neck').z,head_z=h('C_Head').z,hip_z=h('L_UpperLeg').z); print('GATE measure',{k:round(v,3) for k,v in M.items()})
def start(o):
    bm=bmesh.new(); bm.from_mesh(o.data); return bm,bm.faces.layers.int.new('cls')
def done(o,bm,sub): bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); G.subdiv(o,sub) if sub else None; return o
def skirt_from(bm,lay,z,z1,n,cls,shape):
    e=G.ring_edges(bm,lambda c:abs(c.z-z)<.02 and abs(c.x)<.35)
    def fn(b,k):
        t=k/n; r=V((b.x,b.y+.02,0)); r.normalize(); o=shape(t,r); return V((b.x+r.x*o[0],b.y+r.y*o[1]+o[2],z+(z1-z)*t))
    G.extrude(bm,e,fn,n,cls,lay)
def robe(sh):
    HX,AZ,SX=M['hand_x'],M['arm_z'],M['sh_x']
    o=G.dup(sh,'Coat'); bm,lay=start(o); W=M['hip_z']+.115
    G.cut(bm,(0,0,W),(0,0,-1),True); G.cut(bm,(0,0,M['neck_z']+(.055 if o.name=='Coat' else .03)),(0,0,1),True)
    for s in(1,-1): G.cut(bm,(s*(HX-.045),0,0),(s,0,0),True)
    for f in bm.faces: f[lay]=C['robe']
    G.inflate(bm,lambda c:.016+.006*max(0,min(1,(1.1-c.z)/.1)))
    # wide hanging sleeves
    for v in bm.verts:
        a=abs(v.co.x)
        if a>SX+.04:
            t=min(1,(a-SX-.04)/(HX-.045-SX-.04)); low=max(0,min(1,(AZ-v.co.z)/.045+.45)); v.co.z-=.30*t**1.15*low; v.co.y+=(1 if v.co.y>.03 else -1)*.022*t; v.co.z+=.012*t*(1-low)
    skirt_from(bm,lay,W,.012,30,C['robe'],lambda t,r:(.05*min(1,t*5)+.17*t,.05*min(1,t*5)+(.30 if r.y>0 else .15)*t,.16*t**2.2 if r.y>0 else 0))
    return done(o,bm,1)
def jacket(sh):
    HX,AZ,SX=M['hand_x'],M['arm_z'],M['sh_x']
    o=G.dup(sh,'Jacket'); bm,lay=start(o); W=M['hip_z']+.11
    G.cut(bm,(0,0,W),(0,0,-1),True); G.cut(bm,(0,0,M['neck_z']+(.055 if o.name=='Coat' else .03)),(0,0,1),True)
    for s in(1,-1): G.cut(bm,(s*(HX-.012),0,0),(s,0,0),True)
    for f in bm.faces: f[lay]=C['jacket']
    def e(c):
        a=abs(c.x); return .011+.030*math.exp(-((a-SX-.05)/.045)**2)*(1 if c.z>AZ else .5)-.004*math.exp(-((c.z-1.03)/.05)**2)
    G.inflate(bm,e)
    skirt_from(bm,lay,W,.865,5,C['jacket'],lambda t,r:(.012+.078*t,.016+.085*t+(.075*t if r.y>0 else 0),0))
    return done(o,bm,1)
def skirt(sh):
    o=G.dup(sh,'Coat'); bm,lay=start(o); W=M['hip_z']+.085
    G.cut(bm,(0,0,W),(0,0,-1),True); G.cut(bm,(0,0,W+.035),(0,0,1),True)
    for f in bm.faces: f[lay]=C['skirt']
    G.inflate(bm,lambda c:.006)
    def sh_(t,r):
        bell=.17*(1-(1-min(1,t*1.4))**2)+.10*t; b=max(0,r.y); return (bell,bell*.95,b*(.17*math.exp(-((t-.20)/.17)**2)+.10*t))
    skirt_from(bm,lay,W,.085,30,C['skirt'],sh_)
    return done(o,bm,1)
def shoes(sh):
    o=G.dup(sh,'Boots'); bm,lay=start(o); G.cut(bm,(0,0,BOOT),(0,0,1),True)
    for f in bm.faces: f[lay]=C['shoe']
    G.inflate(bm,lambda c:.007)
    return done(o,bm,2)
def cloth(o,arm,pinf,mass,bend,stiff,coll):
    G.pin(o,pinf); G.cloth(o,arm,mass,bend,.0); s=o.modifiers['cloth'].settings; s.tension_stiffness=s.compression_stiffness=stiff; o.modifiers['cloth'].collision_settings.collection=coll
def weld(sh): bm=bmesh.new(); bm.from_mesh(sh.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0015); bm.to_mesh(sh.data); bm.free()
def dress(fid,ob,sh,arm):
    weld(sh); measure(arm); B=shoes(sh); objs=[B]
    coll=bpy.data.collections.new('col'); bpy.context.scene.collection.children.link(coll); [coll.objects.link(x) for x in(ob,B)]
    if fid=='mosaic': K=robe(sh); objs.append(K)
    else: K=skirt(sh); J=jacket(sh); objs+=[K,J]
    for o in objs: G.keep_rest(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]
    G.keep_rest(ob)
    if fid=='mosaic':
        def pf(c):
            a=abs(c.x)
            if c.z>M['arm_z'] and a<M['sh_x']+.01: return 1
            if a>M['sh_x']+.05: return max(0,1-(a-M['sh_x']-.05)/.10)*.6+((.55 if c.z>M['arm_z']+.012 else .03) if c.x>0 else .06)
            if c.z>1.0: return .22
            return .03 if c.z>.80 else 0
        cloth(K,arm,pf,.35,.9,16,coll); show=M['hand_x']-.09
    else:
        # crinoline: stiff frame, follows the hips
        cloth(K,arm,lambda c:1 if c.z>M['hip_z']+.065 else .10+.35*max(0,(c.z-.58)/.34),.28,3.5,30,coll); show=M['hand_x']-.03
        m=J.modifiers.new('arm','ARMATURE'); m.object=arm
    m=B.modifiers.new('arm','ARMATURE'); m.object=arm
    ob.modifiers.new('col','COLLISION'); ob.collision.thickness_outer=.008; ob.collision.cloth_friction=6
    B.modifiers.new('col','COLLISION'); B.collision.thickness_outer=.012
    sh.hide_render=True; g=ob.vertex_groups.new(name='SHOW')
    for v in ob.data.vertices:
        if v.co.z>M['neck_z']-.03 and abs(v.co.x)<.12 or abs(v.co.x)>show: g.add([v.index],1,'REPLACE')
    m=ob.modifiers.new('mask','MASK'); m.vertex_group='SHOW'
    return objs
def stance(fid,arm):
    R=lambda b,ax,d: sf.rot_world(arm,'J_Bip_'+b,ax,d); A=lambda b,n,d: sf._aim(arm,'J_Bip_'+b,'J_Bip_'+n,V(d).normalized())
    for b in arm.pose.bones: b.matrix_basis.identity()
    if fid=='mosaic':
        # regal S-curve: weight on the back leg, front knee pushing the robe, chest open, one palm out, the other hand folded at the breast
        L=[('L_UpperLeg','X',-25),('L_LowerLeg','X',12),('L_UpperLeg','Y',6),('L_Foot','X',14),('R_UpperLeg','X',12),('R_LowerLeg','X',4),('R_UpperLeg','Y',-6),('R_Foot','X',-12),
           ('C_Hips','Z',-8),('C_Hips','X',-4),('C_Spine','X',-8),('C_Chest','X',-6),('C_UpperChest','X',-2),('C_Chest','Y',4),('C_Chest','Z',-6),('C_Neck','Z',10),('C_Neck','X',7),('C_Head','X',-3),('C_Head','Z',6),('C_Head','Y',-5)]
        for t in L: R(*t)
        A('L_UpperArm','L_LowerArm',(.42,-.88,.02)); A('L_LowerArm','L_Hand',(.12,-.90,.42)); A('L_Hand','L_Middle1',(.05,-.25,.97))
        A('R_UpperArm','R_LowerArm',(-.90,-.05,-.30)); A('R_LowerArm','R_Hand',(.42,-.80,.38)); A('R_Hand','R_Middle1',(.55,-.62,-.22))
    else:
        # promenade turned fencer: up on the toes, body leaning into the step, front hand flicking, parasol back over the shoulder
        L=[('L_UpperLeg','X',-52),('L_LowerLeg','X',36),('L_UpperLeg','Y',5),('L_Foot','X',16),('R_UpperLeg','X',27),('R_LowerLeg','X',24),('R_UpperLeg','Y',-5),('R_Foot','X',18),
           ('C_Hips','Z',-6),('C_Hips','X',6),('C_Spine','X',9),('C_Chest','X',6),('C_UpperChest','X',-2),('C_Chest','Z',-10),('C_UpperChest','Z',-6),('C_Neck','Z',10),('C_Head','Z',8),('C_Neck','X',-11),('C_Head','X',-8)]
        for t in L: R(*t)
        A('L_UpperArm','L_LowerArm',(.35,-.93,-.10)); A('L_LowerArm','L_Hand',(.05,-.93,.30)); A('L_Hand','L_Middle1',(.0,-.97,.0))
        A('R_UpperArm','R_LowerArm',(-.62,.10,-.78)); A('R_LowerArm','R_Hand',(-.10,-.55,.83)); A('R_Hand','R_Middle1',(-.05,-.35,.93))
    sf.fix_all_hinges(arm)
    for S in 'LR': sf.untwist_forearm(arm,S)
    # both feet on the ground: bend the back knee until the soles are level
    P=arm.pose.bones; up=lambda:bpy.context.view_layer.update()
    lo=lambda S:min(P[f'J_Bip_{S}_ToeBase'].head.z,P[f'J_Bip_{S}_ToeBase'].tail.z)
    for k in range(60):
        up(); d=lo('L')-lo('R')
        if abs(d)<.006 or fid=='mosaic' and d>0 and d<.03: break
        a=max(-3,min(3,d*60)); R('R_LowerLeg','X',a); R('R_Foot','X',-a*(.5 if fid=='dot' else 1))
    up(); print('GATE feet z',round(lo('L'),3),round(lo('R'),3),k)
