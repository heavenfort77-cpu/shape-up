import bpy,sys,math,os
"""contact sheet of poses on the new body, no cloth run: psheet.py out.png pose,pose,... """
bpy.ops.wm.read_factory_settings(use_empty=True)
import body,garment,swirl_fighter as sf,pose_check as pc,poses,props,fix; from props import R_,U_,D_
ob,sh,arm=body.build(); objs=garment.dress(ob,sh,arm); [o.modifiers.remove(o.modifiers['cloth']) for o in objs if 'cloth' in o.modifiers]
sc,cam=sf.scene_setup(); sc.render.use_freestyle=False; sc.cycles.samples=4; sc.cycles.use_denoising=False
cols={'Coat':(.05,.12,.5),'Shirt':(.8,.7,.4),'Trousers':(.1,.12,.35),'Boots':(.2,.1,.05),'Body':(.8,.5,.4)}
def mat(n,c): m=bpy.data.materials.new(n); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=c+(1,); return m
for o in objs+(ob,): o.data.materials.clear(); o.data.materials.append(mat(o.name,cols[o.name]))
yel=mat('y',(.9,.6,.1))
a=math.radians(50); cam.rotation_euler=(math.radians(90),0,-a); cam.data.ortho_scale=2.3; cam.location=R_*0+U_*.95+D_*6; n=300; sc.render.resolution_x=sc.render.resolution_y=n
from PIL import Image,ImageDraw
L=sys.argv[2].split(','); C=10; S=Image.new('RGB',(C*n,-(-len(L)//C)*n))
for i,p in enumerate(L):
    poses.make(sf,arm,p); r=pc.judge(pc.measure(arm))
    b=props.brush(arm); [o.data.materials.append(yel) for o in b]
    bpy.context.view_layer.update(); low=min(( arm.matrix_world@arm.pose.bones[x].tail).z for x in('J_Bip_L_ToeBase','J_Bip_R_ToeBase','J_Bip_L_Foot','J_Bip_R_Foot'))
    sc.render.filepath=os.path.abspath('/tmp/ps%d.png'%os.getpid()+''); bpy.ops.render.render(write_still=True)
    im=Image.open('/tmp/ps%d.png'%os.getpid()+'').convert('RGB'); ImageDraw.Draw(im).text((5,5),p,fill=(255,255,0)); ImageDraw.Draw(im).text((5,280),str(r or 'ok')[:60],fill=(255,90,90) if r else (90,255,90)); S.paste(im,(i%C*n,i//C*n)); [bpy.data.objects.remove(o) for o in b]
    print('GATE',p,r or 'PASS',flush=True)
S.save(sys.argv[1])
