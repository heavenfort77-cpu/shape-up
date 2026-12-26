"""pasf.py FID MOT K OUT: guide pictures of one loop frame"""
import bpy,sys,os
fid,mot,k,out=sys.argv[1:5]; import frame
sc,O=frame.load(fid,mot,int(k)); import passes
o=O['Coat']; m=o.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=5; m=o.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=1
src=open('pas.py').read(); a=src.index('def landmarks'); b=src.index('outdir='); outdir=out; exec(src[a:b])
passes.run(out,1760,1760,1.892,-.05,.93); landmarks(1760,1.892,-.05,.93)
