# python3.11 gvmove.py gate ID LINE,..|all            joints, hands and reach only
# python3.11 gvmove.py look ID LINE,..|all OUT        plain 3D of every picture, no cloth run
# python3.11 gvmove.py cloth ID LINE OUT              cloth run + plain 3D
# python3.11 gvmove.py sim ID LINE OUT [names]        cloth run + guide pictures to OUT/<picture>/ps
import bpy,sys,math,os,json,time
mode,fid,line=sys.argv[1:4]; TROUSER_TIME,TROUSER_PIN=2,.55; HOLD={'grid':(.42,.42),'constellation':(.25,.25)}
bpy.ops.wm.read_factory_settings(use_empty=True)
import gv_body,garment,gv_garment as gg,gv_motion as mo,gv_moves as mv,swirl_fighter as sf,gv_props
from props import R_,U_,D_
L=list(mv.LINES) if line=='all' else line.split(','); ob,sh,arm=gv_body.build(fid)
hid=[o for o in bpy.data.objects if o.type=='MESH' and not o.hide_viewport]; [setattr(o,'hide_viewport',True) for o in hid]
RUN={l:mv.run(sf,arm,fid,l) for l in L}
if mode=='gate': sys.exit()
[setattr(o,'hide_viewport',False) for o in hid]
for b in arm.pose.bones: b.matrix_basis.identity()
bpy.context.view_layer.update(); objs=gg.dress(ob,sh,arm,fid); sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; a=math.radians(50); own=lambda l,n:n!='stance' and (l,n) not in mv.OWN
def plain(sc,cam,f,px=300,span=2.7):
    cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=span; cam.location=R_*.12+U_*(span/2-.06)+D_*6; sc.render.resolution_x=sc.render.resolution_y=px; sc.render.filepath=os.path.abspath(f); sc.cycles.samples=5; sc.cycles.use_denoising=True; bpy.ops.render.render(write_still=True)
if mode=='look':
    out=sys.argv[4]; os.makedirs(out,exist_ok=True); [o.modifiers.remove(o.modifiers['cloth']) for o in objs if 'cloth' in o.modifiers]
    col={'Coat':(.8,.75,.65),'Shirt':(.15,.25,.7),'Trousers':(.35,.4,.6),'Boots':(.05,.05,.06),'Body':(.8,.5,.4)}
    for o in objs+(ob,): m=bpy.data.materials.new(o.name); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=col[o.name]+(1,); o.data.materials.clear(); o.data.materials.append(m)
    keep=set(bpy.data.objects); first=True
    for l in L:
        N,P,tr=RUN[l]
        for i,n in enumerate(N):
            if not own(l,n): continue
            for b in arm.pose.bones: b.matrix_basis=P[i][b.name]
            bpy.context.view_layer.update(); mv.props(fid,n); gv_props.LAG=mv.lag(fid,N,tr,i); gv_props.PHASE=('move',0)
            if first: gv_props.finish(fid,True); first=False
            else: [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o not in keep and o.name.split('.')[0] in('Hair','Locks','Staff','Orbit')]; gv_props.hang(fid,ob,arm)
            plain(sc,cam,f'{out}/{n}.png')
    sys.exit()
out=sys.argv[4]; os.makedirs(out,exist_ok=True); N,P,tr=RUN[L[0]]; sc.render.fps=mo.SIM_FPS; F=mv.key(arm,N,P,garment.SIM_POSE+20,30); want=sys.argv[5].split(',') if len(sys.argv)>5 else [n for n in N if own(L[0],n)]; garment.SIM_END=max(F[N.index(n)] for n in want)
for o in objs:
    if 'cloth' in o.modifiers: o.modifiers['cloth'].point_cache.frame_end=garment.SIM_END
gg.hold_front(*HOLD[fid]); o_=bpy.data.objects['Trousers']; q=o_.modifiers['cloth'].settings; q.quality=9; gi=o_.vertex_groups['PIN']
for v_ in o_.data.vertices:
    if gi.weight(v_.index)<TROUSER_PIN: gi.add([v_.index],TROUSER_PIN,'REPLACE')
t0=F[0]
for f,v in((1,1),(t0-12,1),(t0,TROUSER_TIME)): q.time_scale=v; q.keyframe_insert('time_scale',frame=f)
base=os.path.abspath(f'{out}/{L[0]}.blend')
if not(os.environ.get('REUSE') and os.path.exists(base)): t=time.time(); gg.simulate(sc,fid); print('SIM s',round(time.time()-t)); bpy.ops.wm.save_as_mainfile(filepath=base)
import passes,numpy as np
for n in want:
    i=N.index(n); bpy.ops.wm.open_mainfile(filepath=base); sc=bpy.context.scene; sc.frame_set(F[i]); mv.props(fid,n); gv_props.LAG=mv.lag(fid,N,tr,i); gv_props.PHASE=('move',0); gv_props.finish(fid)
    if mode=='cloth': plain(sc,sc.camera,f'{out}/{n}.png',420); continue
    # frame: everything visible plus a margin
    dg=bpy.context.evaluated_depsgraph_get(); lo=np.array([9.,9.]); hi=-lo
    for o in bpy.data.objects:
        if o.type!='MESH' or o.hide_render: continue
        e=o.evaluated_get(dg); c=np.empty(len(e.data.vertices)*3,'f'); e.data.vertices.foreach_get('co',c); c=c.reshape(-1,3)@np.array(o.matrix_world.to_3x3()).T+np.array(o.matrix_world.translation); q2=np.stack([c@np.array(R_),c[:,2]],1); lo=np.minimum(lo,q2.min(0)); hi=np.maximum(hi,q2.max(0))
    K=1600/1.72; W,H=[int(math.ceil(((hi-lo)[k]*K+110)/20)*20) for k in(0,1)]; cx,cz=[float(v) for v in (lo+hi)/2]; print('GATE frame',n,W,H)
    d=f'{out}/{n}/ps'; os.makedirs(d,exist_ok=True); a_=bpy.data.objects['Arm']; b='J_Bip_C_Head'; soles=min(float(a_.pose.bones['J_Bip_%s_ToeBase'%S].head.z-a_.data.bones['J_Bip_%s_ToeBase'%S].head_local.z) for S in'LR')
    json.dump(dict(W=W,H=H,cx=cx,cz=cz,K=K,org=[0,soles if n.startswith(mv.AIR) or n+'_'+fid in mv.AIR else 0],R=list(R_),U=list(U_),D=list(D_),head=[list(r) for r in a_.matrix_world@a_.pose.bones[b].matrix@a_.data.bones[b].matrix_local.inverted()]),open(d+'/cam.json','w')); passes.run(d,W,H,max(W,H)/K,cx,cz)
