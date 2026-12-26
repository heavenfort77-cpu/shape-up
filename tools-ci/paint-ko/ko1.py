"""Fast pose look on the new body, no cloth run: gate + one shaded picture (floor pose turned like the finished one). ko1.py <pose> <out.png>"""
import bpy,sys,math,os
pose,out=sys.argv[1:3]; bpy.ops.wm.read_factory_settings(use_empty=True)
import body,garment,swirl_fighter as sf,pose_check as pc,ko_poses as kp
ob,sh,arm=body.build(); objs=garment.dress(ob,sh,arm)
for o in objs:
    if 'cloth' in o.modifiers: o.modifiers.remove(o.modifiers['cloth'])
kp.apply(sf,arm,'nocturne',pose); print('GATE',pose,pc.judge(pc.measure(arm)) or 'PASS')
P=arm.pose.bones; bpy.context.view_layer.update(); print('BACK y',[(n,round(P['J_Bip_'+n].head.y,3)) for n in('C_Hips','C_Chest','C_Head','L_Hand','R_Hand','L_LowerArm','R_LowerArm','L_Foot','R_Foot','R_LowerLeg')])
sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; sc.cycles.samples=12; sc.cycles.use_denoising=True
cols={'Coat':(.05,.12,.5),'Shirt':(.8,.7,.4),'Trousers':(.05,.06,.2),'Boots':(.2,.1,.05),'Body':(.8,.5,.4)}
for o in objs+(ob,):
    m=bpy.data.materials.new(o.name); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=cols[o.name]+(1,); o.data.materials.clear(); o.data.materials.append(m)
a=math.radians(50); cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=2.1; cam.location=(-6*math.sin(a),-6*math.cos(a),.88)
sc.render.resolution_x=sc.render.resolution_y=700; sc.render.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
if pose=='koFloor':
    from PIL import Image; Image.open(out).transpose(Image.ROTATE_90).save(out)
