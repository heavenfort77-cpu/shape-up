# python3.11 gvpass.py grid|constellation OUT   guide pictures, same scale as the kit: 1600 px over 1.72 m, wider canvas when a prop needs it
import bpy,sys,os
fid,out=sys.argv[1:3]; W,H,cx,cz={'grid':(1600,1700,.0,.86),'constellation':(2000,1860,-.02,.955)}[fid]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(fid+'.blend')); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
import gv_props,passes; gv_props.finish(fid)
passes.run(out,W,H,1.72*max(W,H)/1600,cx,cz)
