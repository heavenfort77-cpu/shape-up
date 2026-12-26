"""body + clothes + pose + cloth run: drape.py POSE OUT.blend"""
import bpy,sys,math,os,time
bpy.ops.wm.read_factory_settings(use_empty=True)
import body,garment,swirl_fighter as sf,pose_check as pc,poses
ob,sh,arm=body.build(); objs=garment.dress(ob,sh,arm)
poses.make(sf,arm,sys.argv[1]); bpy.context.view_layer.update(); r=pc.judge(pc.measure(arm)); print('GATE pose',sys.argv[1],r or 'PASS'); arm['pose']=sys.argv[1]; end=garment.key_chain(arm,sf,sys.argv[1])
sc,cam=sf.scene_setup(); sc.render.use_freestyle=False
t=time.time(); garment.simulate(sc,end); print('SIM s',round(time.time()-t))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[2]))
