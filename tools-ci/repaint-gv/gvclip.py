# python3.11 gvclip.py look ID CLIP OUT      all pictures of the loop as plain 3D (no cloth run), one strip, for judging the motion
# python3.11 gvclip.py sim ID CLIP I[,I..] OUT    one cloth run through two loops, guide pictures of the given pictures to OUT/<clip><i>/ps
import bpy,sys,math,os,json,time
mode,fid,clip=sys.argv[1:4]
# trousers in motion: cloth time per picture time, how strongly they follow the leg (the free cloth of the still picture tears at the knee)
TROUSER_TIME,TROUSER_PIN=2,.55; FRONT=.2
bpy.ops.wm.read_factory_settings(use_empty=True)
import gv_body,garment,gv_garment as gg,gv_motion as mo,swirl_fighter as sf,gv_props
from props import R_,U_,D_
ob,sh,arm=gv_body.build(fid); P,tr=mo.poses(sf,arm,fid,clip)
if mode=='gate': sys.exit()
for b in arm.pose.bones: b.matrix_basis.identity()
bpy.context.view_layer.update(); objs=gg.dress(ob,sh,arm,fid); sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; a=math.radians(50)
if mode=='look':
    out=sys.argv[4]; os.makedirs(out,exist_ok=True); [o.modifiers.remove(o.modifiers['cloth']) for o in objs if 'cloth' in o.modifiers]; F=mo.key(arm,P,clip,20,4); sc.cycles.samples=6; sc.cycles.use_denoising=True
    col={'Coat':(.8,.75,.65),'Shirt':(.15,.25,.7),'Trousers':(.35,.4,.6),'Boots':(.05,.05,.06),'Body':(.8,.5,.4)}
    for o in objs+(ob,): m=bpy.data.materials.new(o.name); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=col[o.name]+(1,); o.data.materials.clear(); o.data.materials.append(m)
    keep=set(bpy.data.objects); first=True
    for i,f in enumerate(F):
        sc.frame_set(f); gv_props.LAG=mo.lag(fid,clip,tr,i); gv_props.PHASE=(clip,mo.times(fid,clip)[i])
        if first: gv_props.finish(fid,True); first=False
        else:
            [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o not in keep and o.name.split('.')[0] in('Hair','Locks','Staff','Orbit')]; gv_props.hang(fid,ob,arm)
        cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=2.1; cam.location=R_*0+U_*.93+D_*6; sc.render.resolution_x=sc.render.resolution_y=420; sc.render.filepath=os.path.abspath(f'{out}/{clip}{i}.png'); bpy.ops.render.render(write_still=True)
else:
    clip=='walk' and gg.hold_front(FRONT); I=[int(k) for k in sys.argv[4].split(',')]; out=sys.argv[5]; sc.render.fps=mo.SIM_FPS; F=mo.key(arm,P,clip,garment.SIM_POSE+20,40); garment.SIM_END=F[max(I)]
    for o in objs:
        if 'cloth' in o.modifiers: o.modifiers['cloth'].point_cache.frame_end=garment.SIM_END
    # at real speed the bending knee tears through free trousers
    o_=bpy.data.objects['Trousers']; q=o_.modifiers['cloth'].settings; q.quality=9; gi=o_.vertex_groups['PIN']
    for v_ in o_.data.vertices:
        w_=gi.weight(v_.index); w_<TROUSER_PIN and gi.add([v_.index],TROUSER_PIN,'REPLACE')
    t0=garment.SIM_POSE+20+40
    for f,v in((1,1),(t0-12,1),(t0,TROUSER_TIME)): q.time_scale=v; q.keyframe_insert('time_scale',frame=f)
    base=os.path.abspath(f'{out}/{clip}.blend'); os.makedirs(out,exist_ok=True)
    # REUSE=1 keeps the cloth run already saved
    if not(os.environ.get('REUSE') and os.path.exists(base)): t=time.time(); gg.simulate(sc,fid); print('SIM s',round(time.time()-t)); bpy.ops.wm.save_as_mainfile(filepath=base)
    if mode=='cloth':
        # quick look at the clothes in motion, plain 3D
        for i in I:
            bpy.ops.wm.open_mainfile(filepath=base); sc=bpy.context.scene; sc.frame_set(F[i]); gv_props.LAG=mo.lag(fid,clip,tr,i); gv_props.PHASE=(clip,mo.times(fid,clip)[i]); gv_props.finish(fid); cam=sc.camera; sc.cycles.samples=6; sc.cycles.use_denoising=True
            cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=2.1; cam.location=R_*0+U_*.93+D_*6; sc.render.resolution_x=sc.render.resolution_y=420; sc.render.filepath=os.path.abspath(f'lk_{fid}/{clip}{i}.png'); bpy.ops.render.render(write_still=True)
        sys.exit()
    import passes; W,H,cx,cz={'grid':(1800,1780,.0,.90),'constellation':(2100,1860,.0,.955)}[fid]
    for i in I:
        bpy.ops.wm.open_mainfile(filepath=base); sc=bpy.context.scene; sc.frame_set(F[i]); gv_props.LAG=mo.lag(fid,clip,tr,i); gv_props.PHASE=(clip,mo.times(fid,clip)[i]); gv_props.finish(fid)
        d=f'{out}/{clip}{i}/ps'; os.makedirs(d,exist_ok=True); a_=bpy.data.objects['Arm']; b='J_Bip_C_Head'
        json.dump(dict(W=W,H=H,cx=cx,cz=cz,K=1600/1.72,R=list(R_),U=list(U_),D=list(D_),head=[list(r) for r in a_.matrix_world@a_.pose.bones[b].matrix@a_.data.bones[b].matrix_local.inverted()]),open(d+'/cam.json','w')); passes.run(d,W,H,1.72*max(W,H)/1600,cx,cz)
