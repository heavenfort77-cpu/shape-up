"""line.py FID LINE [q]: one action with its cloth run (stance -> wind-up -> swing -> hit -> recovery) -> l_FID_LINE.blend + .npz. q = no cloth run"""
import bpy,sys,math,os,time,io,contextlib,json,numpy as np
fid,line=sys.argv[1:3]; quick='q' in sys.argv[3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
import body,garment as G,swirl_fighter as sf,pose_check as pc,looks,motion as m,acts; from props import R_,U_,D_
# ---------------- CONFIG ----------------
# still frames in the first pose; cloth: steps per frame, collision steps, bending and air of Pointelle's skirt frame, share of the front of the skirt that follows the legs
HOLD=14; QUALITY,COLL=9,8; CRIN=(14,3.5); FRONT={'mosaic':.10,'dot':.16}
# share of Gilda's sleeve that follows the arm
SLEEVE=.7
# game frames to reach a picture (for the speed that hair and ribbon feel)
GF={'In':5,'Wind':8,'Swing':3,'Hit':2,'Fall':5,'Rec':8,'End':7,'Grab':4,'Toss':8}
# speed of the whole body in the game (m/s: forward, up), on top of the pose
RUN={'dash':(6,0),'jumpUp':(0,6),'jumpTop':(0,1),'jumpDown':(0,-6),'land':(0,-3),'airWind':(1,0),'airHit':(2,-4),'hit':(-3,0),'knockdown':(-4,-2),'sp2Swing':(3,0),'sp2Hit':(4,0),'riseHit':(0,2),'back2Swing':(-3,0) if fid=='dot' else (0,0)}
# speed at which loose ends stream fully, share of the speed before that still pushes
V_FULL,CARRY=5.0,.5
# ----------------------------------------
end=lambda n,T,d:next((v for e,v in T.items() if n.endswith(e)),d)
body.MACRO=looks.BODY[fid]; body.FACES[fid]=looks.FACE[fid]
ob,sh,arm=body.build(fid); objs=looks.dress(fid,ob,sh,arm); S0=G.SIM_POSE; t=time.time(); P=arm.pose.bones; K=acts.K[fid]; names=acts.LINES[line]; shots=acts.shots(line)
for b in P: b.rotation_mode='QUATERNION'; b.location=(0,0,0); b.rotation_quaternion=(1,0,0,0)
MODS=[x for o in bpy.data.objects for x in o.modifiers]; [setattr(x,'show_viewport',False) for x in MODS]
m.key(arm,1); f=S0; F=[]; head=[]; bad=0
def pose(k):
    with contextlib.redirect_stdout(io.StringIO()): acts.make(fid,arm,k)
for i,n in enumerate(names):
    if i==1: f+=HOLD
    if i:
        # two poses on the way, so arms swing round the body and not through it
        d=end(n,acts.T,acts.T0); ka,kb=K[names[i-1]],K[n]
        for u in((.33,.67) if d>=10 else (.5,)): e=u*u*(3-2*u); pose(acts.mix(ka,kb,e)); m.key(arm,f+round(d*u))
        f+=d
    pose(K[n]); m.key(arm,f); j=pc.judge(pc.measure(arm)); bad+=bool(j); F.append(f); h=P['J_Bip_C_Head'].head; head.append((h.dot(R_),h.z)); print('GATE',n,'frame',f,j or 'PASS',flush=True)
    if i==0: m.key(arm,f+HOLD)
[setattr(x,'show_viewport',True) for x in MODS]
flow=[]; v0=(0,0)
for i,n in enumerate(names):
    g=end(n,GF,6)/60; r=RUN.get(n,(0,0)); v=tuple((head[i][k]-head[i-1][k])/g+r[k] if i else 0 for k in(0,1)); q=[-v[k]+CARRY*v0[k] for k in(0,1)]; s=math.hypot(*q); a=math.tanh(s/V_FULL)/max(s,1e-6); flow.append((q[0]*a-.12,q[1]*a,.9*i)); v0=v
END=f; print('POSES s',round(time.time()-t)); sc,cam=sf.scene_setup(); sc.render.use_freestyle=False
bpy.ops.mesh.primitive_plane_add(size=8,location=(0,0,-.005)); fl=bpy.context.object; fl.name='Floor'; fl.hide_render=True; fl.modifiers.new('col','COLLISION'); bpy.data.collections['col'].objects.link(fl)
sc.frame_end=END; C=[o for o in objs if 'cloth' in o.modifiers]; t=time.time(); OUT={}; pics=[F[names.index(n)] for n in shots]
if quick:
    for o in C: o.modifiers.remove(o.modifiers['cloth'])
else:
    bpy.data.objects['Boots'].collision.thickness_outer=m.SHOE_GAP
    for o in C: s=o.modifiers['cloth'].settings; s.time_scale=acts.TSCALE; s.quality=QUALITY; k=o.modifiers['cloth'].collision_settings; k.collision_quality=COLL; k.distance_min=.008; o.modifiers['cloth'].point_cache.frame_end=END
    # the front of the skirt goes with the legs a little, so a knee does not throw it aside; the back is free
    vg=C[0].vertex_groups['PIN']; hz=looks.M['hip_z']
    if fid=='dot':
        s=C[0].modifiers['cloth'].settings; s.bending_stiffness,s.air_damping=CRIN
        for v in C[0].data.vertices: z=v.co.z; vg.add([v.index],1 if z>hz+.065 else .07+.40*max(0,(z-.20)/.72)**1.3+(FRONT[fid] if v.co.y<-.05 and z<hz else 0),'REPLACE')
    else:
        for v in C[0].data.vertices:
            if v.co.z<.80 and v.co.y<-.05 and abs(v.co.x)<.4: vg.add([v.index],FRONT[fid]*min(1,(.80-v.co.z)/.2),'REPLACE')
        # the upper side of both sleeves goes with the arm, so a fast arm does not slip out of its sleeve; the bell hangs free
        for v in C[0].data.vertices:
            r=v.co; sx=abs(r.x)-looks.M['sh_x']-.05
            if sx>0 and r.z>1.0: vg.add([v.index],SLEEVE if r.z>looks.M['arm_z']-.005 else max(.06,SLEEVE*(1-sx/.16)),'REPLACE')
    w=bpy.data.objects.new('wind',None); sc.collection.objects.link(w); w.location=(0,-2,1); bpy.context.view_layer.objects.active=w; w.select_set(True); w.rotation_mode='QUATERNION'; bpy.ops.object.forcefield_toggle(); w.field.type='WIND'; w.field.noise=0
    for a,(fx,fz,_) in zip(F,flow):
        d=R_*fx+U_*fz; w.rotation_quaternion=d.normalized().to_track_quat('Z','Y'); w.field.strength=25+260*d.length; w.keyframe_insert('rotation_quaternion',frame=a); w.field.keyframe_insert('strength',frame=a)
    for g in range(1,END+1):
        sc.frame_set(g)
        if g in pics:
            dg=bpy.context.evaluated_depsgraph_get()
            for o in C: e=o.evaluated_get(dg); a=np.empty(len(e.data.vertices)*3,'f'); e.data.vertices.foreach_get('co',a); OUT[f'{o.name}_{pics.index(g)}']=a.reshape(-1,3)
        if g%20==0: print('SIM f',g,'of',END,round(time.time()-t),flush=True)
    for o in C: o.modifiers.remove(o.modifiers['cloth'])
    bpy.data.objects.remove(w)
OUT.update(frames=np.array(pics),names=np.array(shots),flow=np.array([flow[names.index(n)] for n in shots]),pa=np.array([tuple(acts.w(K[n]['pa'])) for n in shots]),op=np.array([K[n]['op'] for n in shots],float))
np.savez_compressed(f'l_{fid}_{line}.npz',**OUT); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'l_{fid}_{line}.blend'),compress=True); print('BAD joints',bad); print('DONE')
