"""guide pictures of koFloor and win: passes_ko.py POSE OUT.blend OUTDIR. koFloor is painted upright and turned 90 degrees at the end, so its two suns are turned the other way here"""
import bpy,os,sys,json
pose,blend,out=sys.argv[1:4]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend)); sc=bpy.context.scene; sc.frame_set(sc.frame_current)
import props_ko,passes; from props import R_,U_,D_
props_ko.add(pose)
if pose=='koFloor':
    s0=passes.sun; passes.sun=lambda n,d,e,a: s0(n,(-U_*.75+R_*.80+D_*.55) if n=='key' else (U_*.85+R_*.45-D_*.60),e,a)
passes.run(out); m=json.load(open(f'{out}/meta.json')); m['shut']=m['turn']=pose=='koFloor'; m['smile']=pose=='win'; json.dump(m,open(f'{out}/meta.json','w'))
