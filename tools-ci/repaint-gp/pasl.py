"""pasl.py FID LINE K OUT: guide pictures of one action picture. The picture is as large as the figure needs, always 930.2 px per metre; meta.json says where the floor point under the fighter lies"""
import bpy,sys,os,json,math,numpy as np
fid,line,k,out=sys.argv[1:5]; import frame; from props import R_,U_
sc,O=frame.load(fid,line,int(k)); import passes
o=O['Coat']; m=o.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=5; m=o.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=1
# the parasol throws no shadow on her: a whole body gone dark for one picture reads as a flash
for q in bpy.data.objects:
    if q.name.split('.')[0] in('Canopy','CanopyIn','Ribs','Stick','Crook'): q.visible_shadow=False
PPM=1760/1.892; dg=bpy.context.evaluated_depsgraph_get(); lo=[9,9]; hi=[-9,-9]
for q in bpy.data.objects:
    if q.type!='MESH' or q.hide_render: continue
    e=q.evaluated_get(dg); me=e.to_mesh(); a=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',a); a=a.reshape(-1,3)@np.array(q.matrix_world)[:3,:3].T+np.array(q.matrix_world)[:3,3]
    if len(a):
        x=a@np.array(R_); z=a[:,2]; lo=[min(lo[0],x.min()),min(lo[1],z.min())]; hi=[max(hi[0],x.max()),max(hi[1],z.max())]
    e.to_mesh_clear()
pad=48/PPM; W,H=[int(math.ceil(((hi[i]-lo[i])+2*pad)*PPM/16)*16) for i in(0,1)]; cx,cz=[(hi[i]+lo[i])/2 for i in(0,1)]; S=max(W,H)/PPM; print('PICTURE',W,H,round(cx,3),round(cz,3))
src=open('pas.py').read(); a=src.index('def landmarks'); b=src.index('outdir='); lm=src[a:b].replace('x=res/2+q[:,0]/scale*res,y=res/2-q[:,1]/scale*res','x=W/2+q[:,0]*PPM,y=H/2-q[:,1]*PPM'); outdir=out; exec(lm)
passes.run(out,W,H,S,cx,cz); landmarks(max(W,H),S,cx,cz)
json.dump(dict(root=[W/2-cx*PPM,H/2+cz*PPM],W=W,H=H),open(out+'/meta.json','w'))
