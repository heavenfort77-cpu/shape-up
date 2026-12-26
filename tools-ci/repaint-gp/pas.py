import bpy,sys,os
fid=sys.argv[1]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(os.environ.get('BL',fid+'.blend'))); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
import passes,fix,gprops
O=bpy.data.objects
if fid=='dot': fix.fist(O['Arm'])
for n,i in(('Coat',5),):
    o=O[n]; m=o.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=i; m=o.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=1
gprops.add(fid,O['Arm'],O['Body'])
def landmarks(res,scale,cx,cz):
    bpy.context.view_layer.update()
    # where every body point lands in the picture, so the painted face follows the body
    import numpy as np,math
    ob=O['Body'].evaluated_get(bpy.context.evaluated_depsgraph_get()); me=ob.to_mesh(); n=len(me.vertices); co=np.empty(n*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)@np.array(ob.matrix_world)[:3,:3].T+np.array(ob.matrix_world)[:3,3]
    oid=np.empty(n,'f' if me.attributes['oid'].data_type=='FLOAT' else 'i'); me.attributes['oid'].data.foreach_get('value',oid); c=sc.camera; M=np.array(c.matrix_world.inverted()); q=co@M[:3,:3].T+M[:3,3]
    np.savez(outdir+'/body.npz',oid=oid.astype(int),x=res/2+q[:,0]/scale*res,y=res/2-q[:,1]/scale*res,d=-q[:,2])
outdir=sys.argv[2] if len(sys.argv)>2 else 'ps_'+fid
if '--lm' in sys.argv: passes.SKIP=True
passes.run(outdir,1760,1760,1.892,-.05,.93)
landmarks(1760,1.892,-.05,.93)
