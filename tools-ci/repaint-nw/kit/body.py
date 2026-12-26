"""Realistic posed base figure (MakeHuman base mesh + targets, CC0) with VRoid bone names, so every existing pose and pose_check work."""
import bpy, json, gzip, math, os, numpy as np, mathutils
D=__import__('os').environ.get('MPFB_DATA','/home/user/mpfb/src/mpfb/data/')
# ---------------- CONFIG ----------------
MACRO={ # target file: weight
 'macrodetails/caucasian-female-young':.55,'macrodetails/asian-female-young':.45,
 'macrodetails/universal-female-young-maxmuscle-averageweight':.35,'macrodetails/universal-female-young-averagemuscle-averageweight':.35,
 'macrodetails/universal-female-young-averagemuscle-minweight':.30,
 'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions':.8}
# Nocturne's own face: long bridge with a bump, high cheekbones, lean cheeks, narrow strong chin, low slanted brow
FACES={'nocturne':{'nose/nose-scale-vert-incr':.45,'nose/nose-hump-incr':.7,'nose/nose-scale-depth-incr':.65,'nose/nose-width1-decr':.3,
 'nose/nose-point-down':.25,'cheek/l-cheek-bones-incr':.4,'cheek/r-cheek-bones-incr':.4,'cheek/l-cheek-volume-decr':.55,'cheek/r-cheek-volume-decr':.55,
 'chin/chin-triangle':.5,'chin/chin-prominent-incr':.45,'chin/chin-height-incr':.35,'head/head-invertedtriangular':.35,
 'eyebrows/eyebrows-angle-down':.8,'eyebrows/eyebrows-trans-down':.3,'eyes/l-eye-corner2-up':.6,'eyes/r-eye-corner2-up':.6,
 'eyes/l-eye-height2-decr':.2,'eyes/r-eye-height2-decr':.2,'mouth/mouth-scale-horiz-incr':.25,'mouth/mouth-angles-down':.15}}
HEAD_SCALE=1.10
HAND_SCALE=1.08
# ----------------------------------------
MAP={'Hips':'C_Hips','Spine':'C_Spine','Spine1':'C_Chest','Spine2':'C_UpperChest','Neck':'C_Neck','Head':'C_Head'}
for S,s in (('Left','L'),('Right','R')):
    for a,b in (('Shoulder','Shoulder'),('Arm','UpperArm'),('ForeArm','LowerArm'),('Hand','Hand'),('UpLeg','UpperLeg'),('Leg','LowerLeg'),('Foot','Foot'),('ToeBase','ToeBase')): MAP[S+a]=f'{s}_{b}'
    for f,g in (('Thumb','Thumb'),('Index','Index'),('Middle','Middle'),('Ring','Ring'),('Pinky','Little')):
        for i in '123': MAP[f'{S}Hand{f}{i}']=f'{s}_{g}{i}'
bn=lambda m:'J_Bip_'+MAP[m.split(':')[1]]
def load(face='nocturne'):
    V=[];F=[];FG=[];G={};g=None
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f':
            f=[int(q.split('/')[0])-1 for q in p[1:]]; F.append(f); FG.append(g); G.setdefault(g,set()).update(f)
    V=np.array(V)
    def add(t,w):
        for l in gzip.open(D+'targets/'+t+'.target.gz','rt'):
            q=l.split()
            if len(q)==4 and q[0][0]!='#': V[int(q[0])]+=w*np.array([float(x) for x in q[1:]])
    for t,w in MACRO.items(): add(t,w)
    for t,w in FACES[face].items(): add(t,w)
    V=np.stack([V[:,0],-V[:,2],V[:,1]],1)*.1
    return V,F,FG,G
def build(face='nocturne'):
    V,F,FG,G=load(face)
    rig=json.load(open(D+'rigs/standard/rig.mixamo.json'))['bones']; W=json.load(open(D+'rigs/standard/weights.mixamo.json'))['weights']
    def pt(d):
        if d['strategy']=='CUBE': return V[sorted(G[d['cube_name']])].mean(0)
        return V[d['vertex_indices']].mean(0)
    keep=[i for i,g in enumerate(FG) if g in('body','helper-l-eye','helper-r-eye')]
    V[:,2]-=V[[v for i in keep for v in F[i]],2].min()
    head_c=pt(rig['mixamorig:Head']['head'])
    J={bn(k):(pt(b['head']),pt(b['tail']),b['roll'],b['parent']) for k,b in rig.items()}
    # scale head and hands about their joints, blended by skin weight
    for k,sc in (('mixamorig:Head',HEAD_SCALE),):
        for i,w in W[k]: V[i]=V[i]+(V[i]-head_c)*(sc-1)*w
    for S in ('Left','Right'):
        c=J[bn('m:'+S+'Hand')][0]; ws={}
        for k in W:
            if (S+'Hand') in k:
                for i,w in W[k]: ws[i]=ws.get(i,0)+w
        for i,w in ws.items(): V[i]=V[i]+(V[i]-c)*(HAND_SCALE-1)*min(1,w)
        for k in list(J):
            if k.startswith(f'J_Bip_{S[0]}_') and k[8:].startswith(('Thumb','Index','Middle','Ring','Little')):
                h,t,r,p=J[k]; J[k]=(h+(h-c)*(HAND_SCALE-1),t+(t-c)*(HAND_SCALE-1),r,p)
    me=bpy.data.meshes.new('Body'); me.from_pydata(V.tolist(),[],[F[i] for i in keep]); me.update()
    ob=bpy.data.objects.new('Body',me); bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth=True
    ob['ngroups']=0
    eye=ob.vertex_groups.new(name='EYES'); eye.add(sorted(G['helper-l-eye']|G['helper-r-eye']),1,'REPLACE')
    ad=bpy.data.armatures.new('Arm'); arm=bpy.data.objects.new('Arm',ad); bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT')
    for n,(h,t,r,p) in J.items():
        b=ad.edit_bones.new(n); b.head=h; b.tail=t; b.roll=r
    for n,(h,t,r,p) in J.items():
        if p: ad.edit_bones[n].parent=ad.edit_bones[bn(p)]
    bpy.ops.object.mode_set(mode='OBJECT')
    for k,l in W.items():
        vg=ob.vertex_groups.new(name=bn(k))
        for i,w in l: vg.add([i],w,'REPLACE')
    head=ob.vertex_groups[bn('m:Head')]; head.add(sorted(G['helper-l-eye']|G['helper-r-eye']),1,'REPLACE')
    import bmesh
    # smooth full-body shell (MakeHuman tights helper) = pattern for every garment
    tf=[F[i] for i,g in enumerate(FG) if g=='helper-tights']; ids=sorted({v for f in tf for v in f}); ix={v:i for i,v in enumerate(ids)}
    tm=bpy.data.meshes.new('Shell'); tm.from_pydata(V[ids].tolist(),[],[[ix[v] for v in f] for f in tf]); tm.update()
    sh=bpy.data.objects.new('Shell',tm); bpy.context.scene.collection.objects.link(sh)
    for k,l in W.items():
        vg=sh.vertex_groups.new(name=bn(k))
        for i,w in l:
            if i in ix: vg.add([ix[i]],w,'REPLACE')
    # loose vertices out (helpers, joints)
    used=set(v for i in keep for v in F[i])
    bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); ol=bm.verts.layers.int.new('oid')
    for v in bm.verts: v[ol]=v.index
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.index not in used],context='VERTS'); bm.to_mesh(me); bm.free()
    for o in (ob,sh): m=o.modifiers.new('arm','ARMATURE'); m.object=arm
    tpose((ob,sh),arm)
    return ob,sh,arm
def tpose(obs,arm):
    """rest pose = arms straight out, legs straight down (the VRoid rest all poses are written against)"""
    import swirl_fighter as sf
    sf.FOLLOW.clear()
    V=mathutils.Vector; pb=arm.pose.bones
    def aim(b,n,d):
        bpy.context.view_layer.update(); u=(pb[n].head-pb[b].head).normalized(); ax=u.cross(V(d))
        if ax.length>1e-5: sf.rot_world(arm,b,ax.normalized(),math.degrees(u.angle(V(d))))
    for s,x in (('L',1),('R',-1)):
        aim(f'J_Bip_{s}_UpperArm',f'J_Bip_{s}_LowerArm',(x,0,0)); aim(f'J_Bip_{s}_LowerArm',f'J_Bip_{s}_Hand',(x,0,0)); aim(f'J_Bip_{s}_Hand',f'J_Bip_{s}_Middle1',(x,0,0))
        aim(f'J_Bip_{s}_UpperLeg',f'J_Bip_{s}_LowerLeg',(0,0,-1)); aim(f'J_Bip_{s}_LowerLeg',f'J_Bip_{s}_Foot',(0,.0,-1))
    bpy.context.view_layer.update()
    for ob in obs: bpy.context.view_layer.objects.active=ob; bpy.ops.object.modifier_apply(modifier='arm')
    bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
    for ob in obs: m=ob.modifiers.new('arm','ARMATURE'); m.object=arm
