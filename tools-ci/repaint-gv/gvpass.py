# python3.11 gvpass.py grid|constellation OUT   guide pictures, same scale as the kit: 1600 px over 1.72 m, wider canvas when a prop needs it
import bpy,sys,os
fid,out=sys.argv[1:3]; W,H,cx,cz={'grid':(1600,1700,.0,.86),'constellation':(2000,1860,-.02,.955)}[fid]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(fid+'.blend')); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
import gv_props,passes; gv_props.finish(fid)
import json; from props import R_,U_,D_
a=bpy.data.objects['Arm']; b='J_Bip_C_Head'; os.makedirs(out,exist_ok=True)
json.dump(dict(W=W,H=H,cx=cx,cz=cz,K=1600/1.72,R=list(R_),U=list(U_),D=list(D_),head=[list(r) for r in a.matrix_world@a.pose.bones[b].matrix@a.data.bones[b].matrix_local.inverted()]),open(out+'/cam.json','w'))
passes.run(out,W,H,1.72*max(W,H)/1600,cx,cz)
