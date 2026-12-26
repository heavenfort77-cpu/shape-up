"""Cloth run for koFloor / win on the shared Nocturne body. koFloor: gravity points to the back of the body, a floor plane comes up under the back, no wind.
Usage: sim_ko.py <pose>; writes <pose>.blend"""
import bpy, sys, os, mathutils
pose = sys.argv[1]; bpy.ops.wm.read_factory_settings(use_empty=True)
import body, garment, swirl_fighter as sf, pose_check as pc, ko_poses as kp
X = 'expression/units/caucasian/'
# MakeHuman CC0 expression targets on top of Nocturne's own face
EXPR = {'koFloor': {'eye-left-closure': 1, 'eye-right-closure': 1, 'mouth-open': .22, 'eyebrows-left-inner-up': .7, 'eyebrows-right-inner-up': .7},
        'win': {'mouth-corner-puller': .75, 'eye-left-slit': .25, 'eye-right-slit': .25}}
body.FACES['nocturne'].update({X + k: v for k, v in EXPR[pose].items()})
ob, sh, arm = body.build(); objs = garment.dress(ob, sh, arm); kp.apply(sf, arm, 'nocturne', pose); print('GATE', pose, pc.judge(pc.measure(arm)) or 'PASS'); garment.key_pose(arm)
sc, cam = sf.scene_setup(); sc.render.use_freestyle = False
if pose == 'koFloor':
    # floor = lowest point of the back (skin of hips, chest and skull) in the final pose
    sc.frame_set(garment.SIM_POSE); M = arm.pose.bones['J_Bip_C_Chest'].matrix @ arm.data.bones['J_Bip_C_Chest'].matrix_local.inverted()
    fl = max((M @ v.co).y for v in ob.data.vertices if abs(v.co.x) < .16 and .95 < v.co.z < 1.3) + .022; print('FLOOR y', round(fl, 3)); sc.frame_set(1)
    # gravity keeps pulling the skirt toward the feet while the body goes down, so it lies flat instead of riding up; then it settles onto the floor
    for fr, g in ((1, (0, 2, -9.4)), (30, (0, 6, -7.5)), (garment.SIM_POSE, (0, 9.4, -3)), (garment.SIM_END, (0, 9.8, -1))): sc.gravity = g; sc.keyframe_insert('gravity', frame=fr)
    garment.WIND = (0, 1, 0)
    me = bpy.data.meshes.new('Floor'); s = 2.5; me.from_pydata([(-s, 0, -s + .8), (s, 0, -s + .8), (s, 0, s + .8), (-s, 0, s + .8)], [], [(0, 1, 2, 3)]); f = bpy.data.objects.new('Floor', me); sc.collection.objects.link(f); f.hide_render = True
    f.location.y = fl + .75; f.keyframe_insert('location', frame=1); f.location.y = fl; f.keyframe_insert('location', frame=garment.SIM_POSE - 4)
    f.modifiers.new('col', 'COLLISION'); f.collision.thickness_outer = .006; f.collision.cloth_friction = 15
    for c in ('colC', 'colT'): bpy.data.collections[c].objects.link(f)
    sc['floor'] = fl
    ff = bpy.ops.object.forcefield_toggle
_sim = garment.simulate
if pose == 'koFloor':
    import types; src = open('garment.py').read(); a = src.index('def simulate(sc):'); ns = dict(garment.__dict__); exec(src[a:].replace('w.field.strength=55', 'w.field.strength=0'), ns); _sim = ns['simulate']
_sim(sc); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(pose + '.blend'))
