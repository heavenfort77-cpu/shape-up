"""kwboots.py: Pointelle on the floor again with tall boots: the shaft between shoe and skirt is taken from her own leg"""
import bpy,json,bmesh,numpy as np
bpy.ops.wm.open_mainfile(filepath='/home/user/gp/kw/dot_koFloor_ready.blend'); O=bpy.data.objects; b=O['Body']; o=b.copy(); o.data=b.data.copy(); o.name='Shaft'; bpy.context.scene.collection.objects.link(o)
for m in list(o.modifiers):
    if m.type!='ARMATURE': o.modifiers.remove(m)
bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not .06<v.co.z<.46 or abs(v.co.x)>.3],context='VERTS')
for v in bm.verts: v.co+=v.normal*.006
bm.to_mesh(o.data); a=o.data.attributes['cls'].data; a.foreach_set('value',np.full(len(a),6,'i'))
c=json.load(open('kw/dot_koFloor/cam.json')); src=open('passes.py').read(); src=src[:src.index('if __name__')] if 'if __name__' in src else src
for p,n in (('R_*.75+U_*.80+D_*.55','-U_*.75+R_*.80+D_*.55'),('-R_*.85+U_*.45-D_*.60','U_*.85+R_*.45-D_*.60')): assert src.count(p)==1; src=src.replace(p,n)
ns={'__name__':'p'}; exec(src,ns); ns['run']('kw/dot_koFloor',c['W'],c['H'],1.72*max(c['W'],c['H'])/1600,c['cx'],c['cz']); print('OK')
