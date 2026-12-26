"""quick shaded picture of a draped pose on a fixed floor point: cprev.py BLEND OUT.png"""
import bpy,sys,os,math; sys.path.insert(0,os.getcwd())
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
import props,fix,moves; from props import R_,U_,D_; O=bpy.data.objects; arm=O['Arm']; fix.fist(arm); fix.smooth(); fix.trim_shirt(); H=[props.hair(O['Body'],arm),props.scarf(arm)]+list(props.brush(arm))
C={'Coat':(.05,.12,.5),'Shirt':(.8,.7,.4),'Trousers':(.1,.12,.35),'Boots':(.2,.1,.05),'Body':(.8,.5,.4),'Hair':(.02,.03,.12)}
def mat(c): m=bpy.data.materials.new('q'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=c+(1,); return m
for o in O:
    if o.type=='MESH' and not o.hide_render: o.data.materials.clear(); o.data.materials.append(mat(C.get(o.name.split('.')[0],(.9,.55,.08))))
p=arm['pose']; st=moves.STEP.get(p,(0,0,0,0)); hp=arm.pose.bones['J_Bip_C_Hips'].head; tz=min(arm.pose.bones['J_Bip_%s_ToeBase'%s].head.z for s in 'LR'); fl=hp.z-.617-st[3] if p in moves.STEP else tz
a=math.radians(50); cam=sc.camera; cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=2.4; cam.location=R_*(hp.dot(R_)-st[2]*.766)+U_*(fl+.95)+D_*6
sc.render.use_freestyle=False; sc.cycles.samples=6; sc.cycles.use_denoising=True; sc.render.resolution_x=sc.render.resolution_y=480; sc.render.resolution_percentage=100; sc.render.film_transparent=True; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=os.path.abspath(sys.argv[2]); bpy.ops.render.render(write_still=True)
