"""After the cloth run: close the fist round the brush, smooth small cloth jaggies."""
import bpy,mathutils,math
# finger curl per joint in degrees: knuckle, middle, tip
CURL=(72,88,48)
# smoothing passes on the simulated cloth
SMOOTH={'Coat':4,'Trousers':5}
def fist(arm,S='R'):
    import swirl_fighter as sf
    P=arm.pose.bones; H=lambda n:P[f'J_Bip_{S}_{n}'].head.copy(); up=lambda:bpy.context.view_layer.update()
    names=[f'{f}{s}' for f in('Index','Middle','Ring','Little','Thumb') for s in'123' if f'J_Bip_{S}_{f}{s}' in P]
    for n in names:
        if 'Thumb' not in n: P[f'J_Bip_{S}_{n}'].rotation_quaternion=(1,0,0,0)
    up(); w=P[f'J_Bip_{S}_Hand'].head.copy(); lat=(H('Little1')-H('Index1')).normalized(); f=(H('Middle1')-w).normalized()
    # palm side = where the thumb tip lies
    pn=lat.cross(f).normalized(); t=P[f'J_Bip_{S}_Thumb3'].tail-w; pn=pn if t.dot(pn)>0 else -pn
    s=1 if f.cross(pn).dot(lat)>0 else -1
    for k,g in enumerate(('Index','Middle','Ring','Little')):
        for j in range(3): sf.rot_world(arm,f'J_Bip_{S}_{g}{j+1}','XYZ' if False else lat,s*(CURL[j]+(-6+4*k if j==0 else 0)))
    up()
    # thumb closes over the fingers: aim its two outer bones across the index middle joint
    tgt=(H('Index2')+H('Middle2'))/2+pn*.012
    for j in(2,3): sf._aim(arm,f'J_Bip_{S}_Thumb{j}',f'J_Bip_{S}_Thumb{j+1}' if f'J_Bip_{S}_Thumb{j+1}' in P else None,(tgt-H(f'Thumb{j}')).normalized()) if j<3 else None
    fr=bpy.context.scene.frame_current
    for n in names: b=P[f'J_Bip_{S}_{n}']; b.rotation_mode='QUATERNION'; b.keyframe_insert('rotation_quaternion',frame=fr)
    tip=P[f'J_Bip_{S}_Middle3'].tail; print('GATE fist tip to palm cm',round((tip-(H('Middle1')+w)/2).length*100,1))
def smooth():
    for n,i in SMOOTH.items():
        o=bpy.data.objects[n]; m=o.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=i
        m=o.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=1
def trim_shirt():
    # shirt under the coat shoulders is never seen: cut it so it can not poke through
    import bmesh; o=bpy.data.objects['Shirt']; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if abs(f.calc_center_median().x)>.115],context='FACES'); bm.to_mesh(o.data); bm.free()

# pictures where the coat's far front panel hangs as a loose strip between the legs: its lower part (rest height below the value, metres) is not drawn
CUT_FLAP={'dash':.80,'sweepSwing':.80}
def cut_flap(name):
    if name not in CUT_FLAP: return
    C=bpy.data.objects['Coat']; g=C.vertex_groups.new(name='FARFLAP'); g.add([v.index for v in C.data.vertices if v.co.x>0 and v.co.y<.03 and v.co.z<CUT_FLAP[name]],1,'REPLACE')
    m=C.modifiers.new('cut','MASK'); m.vertex_group='FARFLAP'; m.invert_vertex_group=True
