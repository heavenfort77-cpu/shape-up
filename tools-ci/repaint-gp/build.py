import bpy,sys,math,os,time
fid=sys.argv[1]; quick='q' in sys.argv[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
import body,garment as G,swirl_fighter as sf,pose_check as pc,looks
body.MACRO=looks.BODY[fid]; body.FACES[fid]=looks.FACE[fid]
ob,sh,arm=body.build(fid); print('GATE height',round(max(v.co.z for v in ob.data.vertices),3)); objs=looks.dress(fid,ob,sh,arm)
print('GATE verts',[(o.name,len(o.data.vertices)) for o in objs])
if quick: [o.modifiers.remove(o.modifiers['cloth']) for o in objs if 'cloth' in o.modifiers]
looks.stance(fid,arm); print('GATE pose',pc.judge(pc.measure(arm)) or 'PASS'); G.key_pose(arm)
sc,cam=sf.scene_setup(); sc.render.use_freestyle=False
P=arm.pose.bones; low=min(P[f'J_Bip_{s}_{b}'].tail.z for s in 'LR' for b in('Foot','ToeBase')); print('GATE floor',round(low,3))
bpy.ops.mesh.primitive_plane_add(size=8,location=(0,0,min(low-.03,0))); fl=bpy.context.object; fl.name='Floor'; fl.hide_render=True; fl.modifiers.new('col','COLLISION'); bpy.data.collections['col'].objects.link(fl)
sc.frame_end=G.SIM_END
t=time.time(); G.WIND=(.15,1.0,.10) if fid=='mosaic' else (0,1,.15)
if quick: sc.frame_set(G.SIM_POSE)
else: G.simulate(sc)
print('SIM s',round(time.time()-t)); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'{fid}{"_q" if quick else ""}.blend'))
