"""apose.py FID [names..]: every action pose without a cloth run: joint gate, feet gate, reach, small clay pictures, sheet ap_FID.png"""
import bpy,sys,io,os,math,contextlib,numpy as np
fid=sys.argv[1]; Q='q' in sys.argv[2:]; names=[n for n in sys.argv[2:] if n!='q']; import body,garment as G,swirl_fighter as sf,pose_check as pc,looks,motion as m,acts,gprops,fix; from props import R_,U_,D_
bpy.ops.wm.read_factory_settings(use_empty=True); body.MACRO=looks.BODY[fid]; body.FACES[fid]=looks.FACE[fid]
with contextlib.redirect_stdout(io.StringIO()):
    ob,sh,arm=body.build(fid); objs=looks.dress(fid,ob,sh,arm)
    for o in objs:
        if 'cloth' in o.modifiers: o.modifiers.remove(o.modifiers['cloth'])
    for b in arm.pose.bones: b.rotation_mode='QUATERNION'
    sc,cam=sf.scene_setup(); sc.render.use_freestyle=False
MODS=[x for o in bpy.data.objects for x in getattr(o,'modifiers',[])]
def mods(v):
    for x in MODS: x.show_viewport=v
P=arm.pose.bones; K=acts.K[fid]; names=names or [n for n in K]; keep=set(bpy.data.objects); os.makedirs('ap',exist_ok=True)
src=open('clay.py').read().split('\n'); body_='\n'.join(src[4:]).replace('=900','=340'); first=True; px=acts.PXM[fid]; bad=0
for n in names:
    with contextlib.redirect_stdout(io.StringIO()):
        mods(False); inf=acts.make(fid,arm,K[n]); j=pc.judge(pc.measure(arm)); mods(True); gprops.PAR=(acts.w(K[n]['pa']),K[n]['op']); gprops.FLOW=(-.2,0,0)
        if fid=='dot': fix.fist(arm)
        gprops.add(fid,arm,ob)
    m.up(); new=[o for o in bpy.data.objects if o not in keep]; hx=max(P[f'J_Bip_{S}_Middle1'].head.dot(R_) for S in 'LR'); root=V0=0
    tip=max([hx]+[max((o.matrix_world@v.co).dot(R_) for v in o.data.vertices) for o in new if o.name.split('.')[0] in('Disc','Stick','Canopy')]); shoe=max(P[f'J_Bip_{S}_ToeBase'].tail.dot(R_) for S in 'LR'); low=min(P[f'J_Bip_{S}_ToeBase'].tail.z for S in 'LR')
    bad+=bool(j); print(f'{n:11s} hand+prop {tip*px:4.0f} foot {shoe*px:4.0f} px  toe z {low:.2f}',inf,j if j else '',flush=True)
    if Q:
        [bpy.data.objects.remove(o) for o in new]; continue
    sys.argv=['clay',None,f'ap/{fid}_{n}.png']; g={'bpy':bpy,'sys':sys,'os':os,'math':math,'mathutils':__import__('mathutils'),'sc':sc}
    with contextlib.redirect_stdout(io.StringIO()): exec(body_,g)
    for o in list(bpy.data.objects):
        if o not in keep: bpy.data.objects.remove(o)
print('BAD',bad,'of',len(names))
