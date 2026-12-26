"""load(fid,mot,k): open the moving file at picture k with its cloth, props added"""
import bpy,os,sys,numpy as np
# how much thinner (m)
SHAFT=.012
def load(fid,mot,k,quick=False):
    p='m' if os.path.exists(f'm_{fid}_{mot}.blend') else 'l'; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f'{p}_{fid}_{mot}.blend')); sc=bpy.context.scene; Z=np.load(f'{p}_{fid}_{mot}.npz'); sc.frame_set(int(Z['frames'][k])); O=bpy.data.objects
    for n in Z.files:
        if n.endswith(f'_{k}'):
            o=O[n[:-2]]
            for md in list(o.modifiers): o.modifiers.remove(md) if md.type in('ARMATURE','CLOTH') else 0
            o.data.vertices.foreach_set('co',Z[n].ravel()); o.data.update()
    # boot shafts a little thinner, so they never show through the skirt
    B=O['Boots']; me=B.data; n=np.empty(len(me.vertices)*3); me.vertices.foreach_get('normal',n); c=np.empty(len(n)); me.vertices.foreach_get('co',c); c=c.reshape(-1,3); n=n.reshape(-1,3)
    if p=='l': c-=n*(SHAFT*np.clip((c[:,2]-.10)/.08,0,1))[:,None]; me.vertices.foreach_set('co',c.ravel()); me.update()
    import fix,gprops
    if fid=='dot': fix.fist(O['Arm'])
    if p=='m': gprops.MOT=(k/6,'idle') if mot=='idle6' else (k/8,mot)
    else: gprops.FLOW=tuple(Z['flow'][k]); gprops.PAR=(__import__('mathutils').Vector(Z['pa'][k]),float(Z['op'][k]))
    gprops.add(fid,O['Arm'],O['Body']); return sc,O
