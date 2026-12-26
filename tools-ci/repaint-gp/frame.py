"""load(fid,mot,k): open the moving file at picture k with its cloth, props added"""
import bpy,os,sys,numpy as np
def load(fid,mot,k,quick=False):
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f'm_{fid}_{mot}.blend')); sc=bpy.context.scene; Z=np.load(f'm_{fid}_{mot}.npz'); sc.frame_set(int(Z['frames'][k])); O=bpy.data.objects
    for n in Z.files:
        if n.endswith(f'_{k}'):
            o=O[n[:-2]]
            for md in list(o.modifiers): o.modifiers.remove(md) if md.type in('ARMATURE','CLOTH') else 0
            o.data.vertices.foreach_set('co',Z[n].ravel()); o.data.update()
    import fix,gprops
    if fid=='dot': fix.fist(O['Arm'])
    gprops.MOT=(k/8,mot); gprops.add(fid,O['Arm'],O['Body']); return sc,O
