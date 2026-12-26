import bpy,sys,io,contextlib
import body,looks,motion as m,acts,pose_check as pc,swirl_fighter as sf
fid='dot'; bpy.ops.wm.read_factory_settings(use_empty=True); body.MACRO=looks.BODY[fid]; body.FACES[fid]=looks.FACE[fid]
with contextlib.redirect_stdout(io.StringIO()):
    ob,sh,arm=body.build(fid)
    for b in arm.pose.bones: b.rotation_mode='QUATERNION'
    for x in ob.modifiers: x.show_viewport=False
    acts.make(fid,arm,acts.K[fid]['lightHit'])
S='L'; a=[acts.w(v).normalized() for v in acts.K[fid]['lightHit']['la']]
for e in range(0,361,30):
    j=pc.measure(arm); print(e,round(j['L shoulder']['shoulder_twist']),{k:round(v) for k,v in j['L elbow'].items()},round(j['L shoulder']['shoulder_behind']))
    sf.rot_world(arm,'J_Bip_L_UpperArm',a[0],30); sf._aim(arm,'J_Bip_L_LowerArm','J_Bip_L_Hand',a[1]); m.up()
