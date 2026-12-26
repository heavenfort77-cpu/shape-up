"""fast look: gate + workbench-like render of one pose (full model lines off). quick.py fid pose out.png"""
import os,sys
fid,pose,out=sys.argv[1:4]; sys.argv=sys.argv[:1]
os.environ['POSE']=f'style:{fid}:{pose}'; os.environ['FIXED_CAM']=f'mv/{fid}/cam.json'
import bpy,math,json,pose_check as pc,swirl_fighter as sf
arm=sf.build('girl.glb',paint=False); m=pc.measure(arm); bad=pc.judge(m); print('GATE',fid,pose,bad or 'PASS')
sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; sc.cycles.samples=12; sc.cycles.use_denoising=True
lo,hi=sf.cam_bounds(); h=hi[2]-lo[2]; cx,cy=(lo[0]+hi[0])/2,(lo[1]+hi[1])/2; a=math.radians(50); dx,dy=-math.sin(a),-math.cos(a)
cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=h/.88; cam.location=(cx+6*dx,cy+6*dy,lo[2]+h/2+h*.02)
sc.render.resolution_x=sc.render.resolution_y=640; sc.render.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
