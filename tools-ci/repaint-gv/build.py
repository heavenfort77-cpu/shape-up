# python3.11 build.py grid|constellation [quick]   -> <id>.blend, <id>_c.png
import bpy,sys,math,os,time
fid=sys.argv[1]; quick=len(sys.argv)>2
bpy.ops.wm.read_factory_settings(use_empty=True)
import gv_body,garment,gv_garment as gg,gv_poses,swirl_fighter as sf,pose_check as pc
ob,sh,arm=gv_body.build(fid); objs=gg.dress(ob,sh,arm,fid)
if quick: [o.modifiers.remove(o.modifiers['cloth']) for o in objs if 'cloth' in o.modifiers]
gv_poses.stance(sf,arm,fid); gv_poses.soles(sf,arm,fid); print('GATE',pc.judge(pc.measure(arm)) or 'PASS'); garment.key_pose(arm)
sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; sc.cycles.samples=12; sc.cycles.use_denoising=True
if quick: sc.frame_set(garment.SIM_POSE)
else: gg.simulate(sc,fid)
cols={'grid':{'Coat':(.8,.75,.65),'Shirt':(.05,.15,.6),'Trousers':(.4,.43,.5),'Boots':(.05,.05,.06),'Body':(.8,.5,.4)},'constellation':{'Coat':(.8,.75,.6),'Shirt':(.3,.1,.5),'Trousers':(.1,.2,.5),'Boots':(.05,.05,.06),'Body':(.7,.42,.3)}}[fid]
for o in objs+(ob,):
    m=bpy.data.materials.new(o.name); m.use_nodes=True; n=m.node_tree.nodes['Principled BSDF'].inputs; n[0].default_value=cols[o.name]+(1,); n['Roughness'].default_value=.9; o.data.materials.clear(); o.data.materials.append(m)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(fid+('_q' if quick else '')+'.blend'))
import gv_props; gv_props.finish(fid,quick)
from props import R_,U_,D_
for i,(s,cx,cz) in enumerate(((1.9,-.02,.86),(.46,.06,1.42))):
    if i: h=arm.pose.bones['J_Bip_C_Head'].head; cx,cz=h.dot(R_)+.03,h.dot(U_)+.07
    a=math.radians(50); cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=s; cam.location=R_*cx+U_*cz+D_*6
    sc.render.resolution_x=sc.render.resolution_y=900; sc.render.filepath=os.path.abspath(f'{fid}_c{i}.png'); bpy.ops.render.render(write_still=True)
