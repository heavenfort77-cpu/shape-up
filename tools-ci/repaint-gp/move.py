"""move.py FID idle|walk [q]: body, clothes, looped motion, cloth run over WARM+1 loops -> m_FID_MOT.blend and the cloth of the 8 picture frames (npz). q = no cloth run"""
import bpy,sys,math,os,time,io,contextlib,numpy as np
SLEEVE=.7
fid,mot=sys.argv[1:3]; quick='q' in sys.argv[3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
import body,garment as G,swirl_fighter as sf,pose_check as pc,looks,motion as m
body.MACRO=looks.BODY[fid]; body.FACES[fid]=looks.FACE[fid]
# 6 pictures for the breathing loop of the game: move.py FID idle 6 -> m_FID_idle6
SIX='6' in sys.argv[3:]; m.PICS=6 if SIX else m.PICS; TAG=mot+('6' if SIX else '')
ob,sh,arm=body.build(fid); objs=looks.dress(fid,ob,sh,arm); n=m.N[mot]; S0=G.SIM_POSE; t=time.time()
for b in arm.pose.bones: b.rotation_mode='QUATERNION'; b.location=(0,0,0); b.rotation_quaternion=(1,0,0,0)
m.key(arm,1); Q={}; bad=[]; P=arm.pose.bones; hip=[]
for i in range(n):
    with contextlib.redirect_stdout(io.StringIO()): m.pose(fid,mot,i/n,arm)
    Q[i]={b.name:(b.location.copy(),b.rotation_quaternion.copy()) for b in P}; hip.append(P['J_Bip_C_Hips'].head.z)
    if i%(n//m.PICS)==0:
        j=pc.judge(pc.measure(arm)); fz={s:(round(P[f'J_Bip_{s}_Foot'].head.y,3),round(P[f'J_Bip_{s}_ToeBase'].head.z,3)) for s in 'LR'}; print('GATE',i//(n//m.PICS),'joints',j or 'PASS','feet y,toe z',fz,'hip',round(hip[-1],3))
def put(q):
    for b in P: b.location,b.rotation_quaternion=q[b.name][0],q[b.name][1].copy()
END=S0+n*(m.WARM+1)
for f in range(S0,END+1): put(Q[(f-S0)%n]); m.key(arm,f)
print('POSES s',round(time.time()-t)); sc,cam=sf.scene_setup(); sc.render.use_freestyle=False
bpy.ops.mesh.primitive_plane_add(size=8,location=(0,0,-.005)); fl=bpy.context.object; fl.name='Floor'; fl.hide_render=True; fl.modifiers.new('col','COLLISION'); bpy.data.collections['col'].objects.link(fl)
sc.frame_end=END; C=[o for o in objs if 'cloth' in o.modifiers]; t=time.time(); OUT={}; pics=[S0+n*m.WARM+k*n//m.PICS for k in range(m.PICS)]
if quick:
    for o in C: o.modifiers.remove(o.modifiers['cloth'])
else:
    bpy.data.objects['Boots'].collision.thickness_outer=m.SHOE_GAP
    for o in C: s=o.modifiers['cloth'].settings; s.time_scale=m.TSCALE[mot]; s.quality=m.QUALITY[mot]; k=o.modifiers['cloth'].collision_settings; k.collision_quality=m.COLL[mot]; k.distance_min=.008; o.modifiers['cloth'].point_cache.frame_end=END
    if fid=='dot' and mot=='walk':
        # crinoline: the frame keeps its bell, the hem still swings
        k_=C[0].modifiers['cloth'].settings; k_.bending_stiffness=14; k_.air_damping=3; vg=C[0].vertex_groups['PIN']
        for v in C[0].data.vertices: z=v.co.z; vg.add([v.index],1 if z>looks.M['hip_z']+.065 else .10+.42*max(0,(z-.20)/.72)**1.3,'REPLACE')
    if fid=='mosaic':
        # same as line.py: the upper side of both sleeves goes with the arm, so the arm never slips out of its sleeve; the bell hangs free
        vg=C[0].vertex_groups['PIN']
        for v in C[0].data.vertices:
            r=v.co; sx=abs(r.x)-looks.M['sh_x']-.05
            if sx>0 and r.z>1.0: vg.add([v.index],SLEEVE if r.z>looks.M['arm_z']-.005 else max(.06,SLEEVE*(1-sx/.16)),'REPLACE')
    w=bpy.data.objects.new('wind',None); sc.collection.objects.link(w); w.location=(0,-2,1); w.rotation_euler=m.V((.05,1,.10) if mot=='walk' else (.1,.6,.1)).to_track_quat('Z','Y').to_euler()
    bpy.context.view_layer.objects.active=w; w.select_set(True); bpy.ops.object.forcefield_toggle(); w.field.type='WIND'; w.field.strength=70 if mot=='walk' else 35; w.field.noise=0
    for f in range(1,END+1):
        sc.frame_set(f)
        if f in pics or f==END:
            dg=bpy.context.evaluated_depsgraph_get()
            for o in C: e=o.evaluated_get(dg); a=np.empty(len(e.data.vertices)*3,'f'); e.data.vertices.foreach_get('co',a); OUT[f'{o.name}_{pics.index(f) if f in pics else "end"}']=a.reshape(-1,3)
        if f%20==0: print('SIM f',f,'of',END,round(time.time()-t),flush=True)
    for o in C:
        a,b=OUT[o.name+'_0'],OUT.pop(o.name+'_end'); print('GATE loop',o.name,'mean gap cm',round(float(np.linalg.norm(a-b,axis=1).mean())*100,2),'swing cm',round(float(np.linalg.norm(a-OUT[o.name+'_4'],axis=1).mean())*100,2)); o.modifiers.remove(o.modifiers['cloth'])
    bpy.data.objects.remove(w)
OUT['frames']=np.array(pics); np.savez_compressed(f'm_{fid}_{TAG}.npz',**OUT); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'm_{fid}_{TAG}.blend'),compress=True); print('DONE')
