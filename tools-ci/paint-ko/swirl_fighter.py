# Shape Up: Swirl fighter sample, round 1. Original character inspired by
# swirl-brush night painting (technique only). Base body: LNY girl VRM (leo's model).
# Run: python3 swirl_fighter.py <model.glb> <out_dir>   (needs pip bpy)
import bpy, sys, math, os, mathutils

# ---------------- CONFIG ----------------
CONFIG = {
    # swirl coat ramp, dark to light (Starry Night k-means, measured 2026-12-20)
    'COAT': ['#1d1e2a', '#294165', '#33659b', '#4c92bc'],
    # crescent accent ramp (ribbons, belt, trim)
    'ACCENT': ['#7e9283', '#dfd985', '#f3ecb4'],
    # hair ramp
    'HAIR': ['#1d1e2a', '#294165', '#33659b'],
    # brush line colour and width (px at the 768 px showcase)
    'LINE': '#1d1e2a',
    'LINE_PX': 2.2,
    # swirl pattern: ring scale, distortion, noise scale
    'SWIRL_SCALE': 7.0,
    'SWIRL_DIST': 9.0,
    'NOISE_SCALE': 2.2,
    # impasto bump strength
    'BUMP': 0.35,
    # key light direction (euler, radians) and strength; fill strength
    'KEY_ROT': (0.75, 0.0, -0.9),
    'KEY_POWER': 3.2,
    'WORLD': 0.35,
    # background for showcase renders
    'BG': '#14151e',
    # guard pose, degrees in world axes
    'UPPER_ARM_DOWN': 68,
    'FOREARM_UP': 100,
    'FOREARM_IN': 55,
    'ELBOW_FWD': 30,
    'LEG_BACK': 16,
    'LEG_FRONT': -14,
    'KNEE': 18,
    # play size: fighter is 110 px tall in a 960 px arena (sim.js BODY_H)
    'PLAY_H_PX': 110,
    'PLAY_FRAME': 128,
    # views: name -> yaw degrees (90 = facing screen right)
    'VIEWS': {'front': 0, 'three_quarter': 50, 'side': 90},
    'SAMPLES': 24,
}
# outfit parts hidden (overlapping alternates in the kit model)
HIDE_PREFIX = ('P_s_', 'Icosphere', 'P_m_hands_hanfusleeve', 'P_m_body_knot', 'P_m_body_tassel')
# round 3 body-only line pass: hide the kit outfit and the long hair (the costume and hair are redrawn in klad)
if os.environ.get('BODY_ONLY') == '1': HIDE_PREFIX = HIDE_PREFIX + ('P_m_', 'Hair')
# FACE_ONLY=1: face-render for tracing, without the head buns, ribbons, pins and the mandarin collar
if os.environ.get('FACE_ONLY') == '1': HIDE_PREFIX = HIDE_PREFIX + ('P_m_head_', 'P_m_collar_', 'P_m_body', 'P_m_skirt', 'P_m_feet')
ACCENT_PARTS = ('ribbon', 'pin', 'rope', 'collar', 'bun', 'waist', 'shoes')
# ----------------------------------------

def hx(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1,)

def swirl_mat(name, ramp, seed):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial')
    bs = N.new('ShaderNodeBsdfPrincipled'); bs.inputs['Roughness'].default_value = 0.9
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = CONFIG['NOISE_SCALE']
    nz.noise_dimensions = '4D'; nz.inputs['W'].default_value = seed
    wv = N.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'; wv.rings_direction = 'SPHERICAL'
    wv.inputs['Scale'].default_value = CONFIG['SWIRL_SCALE']
    wv.inputs['Distortion'].default_value = CONFIG['SWIRL_DIST']
    wv.inputs['Detail'].default_value = 1.5
    mix = N.new('ShaderNodeMix'); mix.data_type = 'VECTOR'; mix.inputs['Factor'].default_value = 0.35
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    L.new(tc.outputs['Object'], mix.inputs[4]); L.new(nz.outputs['Color'], mix.inputs[5])
    L.new(mix.outputs[1], wv.inputs['Vector'])
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.interpolation = 'CONSTANT'
    els = cr.color_ramp.elements
    while len(els) < len(ramp): els.new(0.5)
    for i, h in enumerate(ramp):
        els[i].position = i / len(ramp); els[i].color = hx(h)
    # light value from shading is approximated by ramp on wave; key light does the rest
    L.new(wv.outputs['Factor'], cr.inputs['Fac'])
    L.new(cr.outputs['Color'], bs.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = CONFIG['BUMP']
    L.new(wv.outputs['Factor'], bp.inputs['Height']); L.new(bp.outputs['Normal'], bs.inputs['Normal'])
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return m

# helper bones (VRM aim/roll/tops) that must turn with a limb, rotated about the limb's head
FOLLOW = {
    'J_Bip_L_UpperArm': ['J_Aim_L_Shoulder', 'J_Aim_L_TopsUpperArm'],
    'J_Bip_R_UpperArm': ['J_Aim_R_Shoulder', 'J_Aim_R_TopsUpperArm'],
    'J_Bip_L_UpperLeg': ['J_Aim_L_UpperLeg'],
    'J_Bip_R_UpperLeg': ['J_Aim_R_UpperLeg'],
}

def rot_world(arm, bname, axis, deg):
    bpy.context.view_layer.update()
    p = arm.pose.bones[bname].head.copy()
    R = mathutils.Matrix.Rotation(math.radians(deg), 4, axis)
    T = mathutils.Matrix.Translation(p); Ti = mathutils.Matrix.Translation(-p)
    for n in [bname] + FOLLOW.get(bname, []):
        pb = arm.pose.bones[n]
        pb.matrix = T @ R @ Ti @ pb.matrix.copy()
        bpy.context.view_layer.update()

def build(path, paint=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    coat = swirl_mat('swirl_coat', CONFIG['COAT'], 1.0)
    acc = swirl_mat('swirl_accent', CONFIG['ACCENT'], 2.0)
    hair = swirl_mat('swirl_hair', CONFIG['HAIR'], 3.0)
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        if o.name.startswith(HIDE_PREFIX):
            o.hide_render = True; continue
        for i, s in enumerate(o.material_slots if paint else []):
            n = (s.material.name if s.material else '')
            if o.name.startswith('P_'):
                s.material = acc if any(k in o.name for k in ACCENT_PARTS) else coat
            elif 'HAIR' in n: s.material = hair
            elif 'CLOTH' in n: s.material = coat
    # guard pose
    c = CONFIG
    rot_world(arm, 'J_Bip_L_UpperArm', 'Y', c['UPPER_ARM_DOWN'])
    rot_world(arm, 'J_Bip_R_UpperArm', 'Y', -c['UPPER_ARM_DOWN'])
    rot_world(arm, 'J_Bip_L_UpperArm', 'X', -c['ELBOW_FWD'])
    rot_world(arm, 'J_Bip_R_UpperArm', 'X', -c['ELBOW_FWD'])
    rot_world(arm, 'J_Bip_L_LowerArm', 'X', -c['FOREARM_UP'])
    rot_world(arm, 'J_Bip_R_LowerArm', 'X', -c['FOREARM_UP'] * 0.85)
    rot_world(arm, 'J_Bip_L_LowerArm', 'Z', -c['FOREARM_IN'])
    rot_world(arm, 'J_Bip_R_LowerArm', 'Z', c['FOREARM_IN'])
    rot_world(arm, 'J_Bip_R_UpperLeg', 'X', c['LEG_BACK'])
    rot_world(arm, 'J_Bip_L_UpperLeg', 'X', c['LEG_FRONT'])
    rot_world(arm, 'J_Bip_L_LowerLeg', 'X', c['KNEE'])
    rot_world(arm, 'J_Bip_R_LowerLeg', 'X', c['KNEE'] * 0.6)
    if os.environ.get('POSE') == 'lunge': lunge(arm)
    elif os.environ.get('POSE') in FIGHTERS: fighter_pose(arm, FIGHTERS[os.environ['POSE']])
    elif os.environ.get('POSE', '').startswith('style:'): style_pose(arm, *os.environ['POSE'].split(':')[1:3])
    return arm

# low lunge (round 2 shape, clip-style): front leg bent forward, back leg long, torso leaning in,
# front arm reaching, back arm raised with the brush. Degrees, world axes; character faces -y.
LUNGE = [
    ('J_Bip_L_UpperLeg', 'X', -75), ('J_Bip_L_LowerLeg', 'X', 85), ('J_Bip_L_UpperLeg', 'Y', 8),
    ('J_Bip_R_UpperLeg', 'X', 28), ('J_Bip_R_LowerLeg', 'X', 25), ('J_Bip_R_UpperLeg', 'Y', -6),
    ('J_Bip_C_Spine', 'X', 22), ('J_Bip_C_Chest', 'X', 8), ('J_Bip_C_Neck', 'X', -18),
    ('J_Bip_L_UpperArm', 'Y', 78), ('J_Bip_L_UpperArm', 'X', -50), ('J_Bip_L_LowerArm', 'X', -75), ('J_Bip_L_Hand', 'X', -25),
    ('J_Bip_R_UpperArm', 'Y', -35), ('J_Bip_R_UpperArm', 'X', 55), ('J_Bip_R_LowerArm', 'Z', 60),
]

# back hand closes into a fist round the brush handle: curl per finger segment (deg), thumb wraps over
GRIP = {'1': 55, '2': 80, '3': 60}
GRIP_THUMB = (25, 40)

def grip(arm, side='R'):
    pb = arm.pose.bones
    def H(n): bpy.context.view_layer.update(); return pb[f'J_Bip_{side}_{n}'].head.copy()
    def T(n): bpy.context.view_layer.update(); return pb[f'J_Bip_{side}_{n}'].tail.copy()
    lat = (H('Little1') - H('Index1')).normalized()
    # one curl sign for the whole hand: the one that brings the middle fingertip toward the wrist
    d0 = (T('Middle3') - H('Thumb1')).length
    rot_world(arm, f'J_Bip_{side}_Middle1', lat, 30); sgn = 1 if (T('Middle3') - H('Thumb1')).length < d0 else -1
    rot_world(arm, f'J_Bip_{side}_Middle1', lat, -30)
    for f in ('Index', 'Middle', 'Ring', 'Little'):
        for seg in ('1', '2', '3'):
            rot_world(arm, f'J_Bip_{side}_{f}{seg}', lat, sgn * GRIP[seg])
    for seg, deg in zip(('2', '3'), GRIP_THUMB):
        rot_world(arm, f'J_Bip_{side}_Thumb{seg}', lat, sgn * deg)

from fighters_cfg import FIGHTERS

def fighter_pose(arm, f):
    """roster pose: bone scales, world rotations, fists, face expression, optional hair removal"""
    for b in arm.pose.bones: b.matrix_basis.identity()
    for n, s in f.get('scale', {}).items(): arm.pose.bones[n].scale = s
    bpy.context.view_layer.update()
    for name, ax, deg in f['pose']:
        if ax == 'FLEX': flex(arm, name, deg)
        else: rot_world(arm, name, ax, deg)
    if os.environ.get('NO_HINGE') != '1': fix_all_hinges(arm)
    for side in f.get('grip', ()): grip(arm, side)
    for side in f.get('claw', ()):
        g = dict(GRIP); GRIP.update({'1': 20, '2': 45, '3': 40}); grip(arm, side); GRIP.clear(); GRIP.update(g)
    face = bpy.data.objects.get('Face')
    if face and face.data.shape_keys:
        for k, v in f.get('expr', {}).items():
            kb = face.data.shape_keys.key_blocks.get('Face_Blendshape.' + k)
            if kb: kb.value = v
    if not f.get('hair', True) and os.environ.get('KEEP_HAIR') != '1':
        h = bpy.data.objects.get('Hair')
        if h: h.hide_render = True
        import bmesh
        body = bpy.data.objects.get('Body')
        idx = [i for i, s in enumerate(body.material_slots) if s.material and 'HAIR' in s.material.name]
        bm = bmesh.new(); bm.from_mesh(body.data)
        bmesh.ops.delete(bm, geom=[fc for fc in bm.faces if fc.material_index in idx], context='FACES')
        bm.to_mesh(body.data); bm.free()

# fix9 (leo 2026-12-20: "postures not humanly possible"): elbows and knees are hinges. After a pose is set with
# world rotations, each limb is rebuilt the anatomical way: keep where the wrist/ankle is, twist the upper arm/thigh
# about its own axis until its hinge plane holds the forearm/shin, then bend the hinge in that plane only.
# Hand and foot keep their world orientation. pose_check.py measures the result against joint limits.
def _hp(arm, n): bpy.context.view_layer.update(); return arm.pose.bones[n].head.copy()
def _bdir(arm, b, nxt):
    # segment direction from the bone's ROTATION (heads can be off when a child has a location offset)
    bpy.context.view_layer.update()
    B = arm.data.bones; P = arm.pose.bones[b].matrix.to_3x3().normalized(); R = B[b].matrix_local.to_3x3().normalized()
    return (P @ R.inverted() @ (B[nxt].head_local - B[b].head_local)).normalized()
def _seat(arm, end, rot_m):
    # put the hand/foot back on the wrist/ankle (location 0) with its saved world orientation
    pb = arm.pose.bones[end]; pb.location = (0, 0, 0); bpy.context.view_layer.update()
    cur = pb.matrix.copy(); m = rot_m.to_3x3().normalized().to_4x4(); m.translation = cur.translation
    pb.matrix = m; bpy.context.view_layer.update(); pb.location = (0, 0, 0); bpy.context.view_layer.update()
def fix_hinge(arm, upper, lower, end, flex_toward):
    pb = arm.pose.bones; B = arm.data.bones
    bpy.context.view_layer.update()
    end_m = pb[end].matrix.copy()
    u = _bdir(arm, upper, lower); f = _bdir(arm, lower, end)
    if u.cross(f).length < 1e-3: _seat(arm, end, end_m); return 0.0
    a_rest = (B[lower].head_local - B[upper].head_local).normalized()
    k_rest = a_rest.cross(flex_toward).normalized()
    Rr = B[upper].matrix_local.to_3x3().normalized(); Pr = pb[upper].matrix.to_3x3().normalized()
    h = (Pr @ Rr.inverted() @ k_rest).normalized()
    n = u.cross(f).normalized()
    h_p = (h - u * h.dot(u)).normalized()
    phi = math.degrees(math.atan2(u.dot(h_p.cross(n)), h_p.dot(n)))
    rot_world(arm, upper, u, phi)
    f2 = _bdir(arm, lower, end)
    # swing the forearm/shin straight back onto its old direction (it lies in the new hinge plane)
    ax = f2.cross(f)
    if ax.length > 1e-6: rot_world(arm, lower, ax.normalized(), math.degrees(f2.angle(f)))
    _seat(arm, end, end_m)
    return phi
def flex(arm, lower, deg):
    # bend an elbow/knee on its anatomical hinge (positive = elbow forward-flexed / knee bent back)
    B = arm.data.bones; pb = arm.pose.bones; upper = B[lower].parent.name
    U = (B['J_Bip_C_Head'].head_local - B['J_Bip_C_Hips'].head_local).normalized()
    lat = (B['J_Bip_L_UpperLeg'].head_local - B['J_Bip_R_UpperLeg'].head_local).normalized()
    F = U.cross(lat).normalized()
    if (B['J_Bip_L_ToeBase'].head_local - B['J_Bip_L_Foot'].head_local).dot(F) < 0: F = -F
    tow = -F if 'Leg' in lower else F
    a = (B[lower].head_local - B[upper].head_local).normalized(); k = a.cross(tow).normalized()
    bpy.context.view_layer.update()
    h = (pb[upper].matrix.to_3x3().normalized() @ B[upper].matrix_local.to_3x3().normalized().inverted() @ k).normalized()
    rot_world(arm, lower, h, deg)
def fix_all_hinges(arm):
    B = arm.data.bones
    U = (B['J_Bip_C_Head'].head_local - B['J_Bip_C_Hips'].head_local).normalized()
    lat = (B['J_Bip_L_UpperLeg'].head_local - B['J_Bip_R_UpperLeg'].head_local).normalized()
    F = U.cross(lat).normalized()
    if (B['J_Bip_L_ToeBase'].head_local - B['J_Bip_L_Foot'].head_local).dot(F) < 0: F = -F
    tw = {}
    for s in ('L', 'R'):
        tw[s + ' arm'] = fix_hinge(arm, f'J_Bip_{s}_UpperArm', f'J_Bip_{s}_LowerArm', f'J_Bip_{s}_Hand', F)
        tw[s + ' leg'] = fix_hinge(arm, f'J_Bip_{s}_UpperLeg', f'J_Bip_{s}_LowerLeg', f'J_Bip_{s}_Foot', -F)
    print('HINGE twist applied (deg):', {k: round(v) for k, v in tw.items()})

def lunge(arm):
    for b in arm.pose.bones: b.matrix_basis.identity()
    bpy.context.view_layer.update()
    for name, ax, deg in LUNGE: rot_world(arm, name, ax, deg)
    if os.environ.get('NO_HINGE') != '1': fix_all_hinges(arm)
    grip(arm, 'R')

def scene_setup():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = CONFIG['SAMPLES']
    # M7 laptop route: CYCLES_GPU=1 renders on the GPU (OPTIX, then CUDA) when one is there; CPU otherwise. Same scene and samples.
    if os.environ.get('CYCLES_GPU') == '1':
        pr = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP'):
            try:
                pr.compute_device_type = kind; pr.get_devices()
                if any(d.type == kind for d in pr.devices):
                    for d in pr.devices: d.use = d.type == kind
                    sc.cycles.device = 'GPU'; print('GPU', kind, flush=True); break
            except Exception: pass
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = CONFIG['WORLD']
    w.node_tree.nodes['Background'].inputs['Color'].default_value = hx('#9bc2b9')
    sun = bpy.data.objects.new('key', bpy.data.lights.new('key', 'SUN'))
    sun.data.energy = CONFIG['KEY_POWER']; sun.rotation_euler = CONFIG['KEY_ROT']
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'; cam.rotation_euler = (math.radians(90), 0, 0); sc.camera = cam
    sc.render.use_freestyle = True
    ls = sc.view_layers[0].freestyle_settings.linesets[0] if sc.view_layers[0].freestyle_settings.linesets else sc.view_layers[0].freestyle_settings.linesets.new('ls')
    if ls.linestyle is None: ls.linestyle = bpy.data.linestyles.new('brush')
    ls.linestyle.color = hx(CONFIG['LINE'])[:3]
    return sc, cam

def bounds():
    dg = bpy.context.evaluated_depsgraph_get(); lo = [1e9] * 3; hi = [-1e9] * 3
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.hide_render: continue
        e = o.evaluated_get(dg); me = e.to_mesh()
        for v in me.vertices:
            p = e.matrix_world @ v.co
            for i in range(3): lo[i] = min(lo[i], p[i]); hi[i] = max(hi[i], p[i])
        e.to_mesh_clear()
    return lo, hi

def cam_bounds():
    """moves: FIXED_CAM=<json> frames every pose of a fighter with one camera (union of all its poses' bounds),
    so the painted frames share one scale and ground line; otherwise the pose's own bounds"""
    if os.environ.get('FIXED_CAM'):
        import json as _j; d = _j.load(open(os.environ['FIXED_CAM'])); return d['lo'], d['hi']
    return bounds()

def sketch_mode(sc):
    m = bpy.data.materials.new('paper'); m.use_nodes = True
    N = m.node_tree.nodes; N.clear(); o = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = hx('#f4f0e6'); m.node_tree.links.new(e.outputs[0], o.inputs[0])
    sc.view_layers[0].material_override = m
    sc.render.film_transparent = False
    sc.world.node_tree.nodes['Background'].inputs['Color'].default_value = hx('#f4f0e6')
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0

def render(out_dir):
    arm = build(sys.argv[-2]); sc, cam = scene_setup()
    SKETCH = os.environ.get('SKETCH') == '1'
    if SKETCH: sketch_mode(sc)
    os.makedirs(out_dir, exist_ok=True)
    ls = sc.view_layers[0].freestyle_settings.linesets[0].linestyle
    for vname, yaw in CONFIG['VIEWS'].items():
        # VIEW_ONLY: render one view (the roster uses three_quarter)
        if os.environ.get('VIEW_ONLY') and vname != os.environ['VIEW_ONLY']: continue
        lo, hi = cam_bounds(); h = hi[2] - lo[2]
        cx, cy = (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2
        a = math.radians(yaw); dx, dy = -math.sin(a), -math.cos(a)
        cam.rotation_euler = (math.radians(90), 0, -a)
        # showcase 512x768, figure fills 88% of height
        cam.data.ortho_scale = h / 0.88 * 1.0
        cam.location = (cx + 6 * dx, cy + 6 * dy, lo[2] + h / 2 + h * 0.02)
        sc.render.resolution_x, sc.render.resolution_y = 512, 768
        cam.data.sensor_fit = 'VERTICAL'
        ls.thickness = CONFIG['LINE_PX']
        if SKETCH:
            sc.render.resolution_x, sc.render.resolution_y = int(os.environ.get('SKETCH_W', 1024)), 1536; ls.thickness = 3.0
            # SKETCH_PCT: render the sketch at this % for clean tracing (joints json stays in 100% pixels)
            sc.render.resolution_percentage = int(os.environ.get('SKETCH_PCT', 100))
            sc.render.filepath = f'{out_dir}/sketch_{vname}.png'; bpy.ops.render.render(write_still=True)
            from bpy_extras.object_utils import world_to_camera_view
            import json; J = {}
            for pb in arm.pose.bones:
                if 'Bip' in pb.name or pb.name.endswith('_end') and 'Hair' not in pb.name:
                    for k, p in (('h', pb.head), ('t', pb.tail)):
                        c = world_to_camera_view(sc, cam, arm.matrix_world @ p)
                        J[pb.name + '.' + k] = [round(c.x * sc.render.resolution_x, 1), round((1 - c.y) * 1536, 1)]
            json.dump(J, open(f'{out_dir}/joints_{vname}.json', 'w'), indent=0)
            print('VIEW', vname); continue
        sc.render.filepath = f'{out_dir}/{vname}_showcase.png'; bpy.ops.render.render(write_still=True)
        # play size: figure height = PLAY_H_PX inside a PLAY_FRAME square, feet 4 px above bottom
        F = CONFIG['PLAY_FRAME']; sc.render.resolution_x = sc.render.resolution_y = F
        cam.data.ortho_scale = h * F / CONFIG['PLAY_H_PX']
        cam.location = (cx + 6 * dx, cy + 6 * dy, lo[2] - 4 * h / CONFIG['PLAY_H_PX'] + cam.data.ortho_scale / 2)
        ls.thickness = 1.0
        sc.render.filepath = f'{out_dir}/{vname}_play.png'; bpy.ops.render.render(write_still=True)
        print('VIEW', vname, 'h_m', round(h, 3))

# part classes for the paint passes: id colour (exact RGB) per class
PART_IDS = {'bg': (0, 0, 0), 'skin': (255, 0, 0), 'hair': (0, 255, 0), 'coat': (0, 0, 255),
            'skirt': (255, 255, 0), 'sash': (255, 0, 255), 'legwear': (0, 255, 255),
            'shoes': (128, 0, 0), 'accent': (0, 128, 0), 'eyes': (0, 0, 128), 'facelines': (128, 128, 0)}

def part_class(obj, mat):
    n = obj.name; m = mat.name if mat else ''
    if n.startswith('P_m_'):
        if 'skirt' in n: return 'skirt'
        if 'sash' in n: return 'sash'
        if 'socks' in n: return 'legwear'
        if 'shoes' in n: return 'shoes'
        if 'head' in n: return 'accent'
        return 'coat'
    if 'HAIR' in m: return 'hair'
    if 'SKIN' in m: return 'skin'
    if 'Tops' in m: return 'coat'
    if 'Bottoms' in m: return 'skirt'
    if 'EYE' in m and 'Highlight' not in m: return 'eyes'
    if 'FACE' in m or 'Highlight' in m: return 'facelines'
    return 'coat'

def emis(name, rgb=None, node=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    N = m.node_tree.nodes; N.clear(); o = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission')
    if rgb: e.inputs['Color'].default_value = tuple(c / 255 for c in rgb) + (1,)
    m.node_tree.links.new(e.outputs[0], o.inputs[0])
    return m, m.node_tree, e

def passes(out_dir, view='three_quarter'):
    arm = build(sys.argv[-2], paint=False); sc, cam = scene_setup()
    os.makedirs(out_dir, exist_ok=True)
    yaw = CONFIG['VIEWS'][view]
    lo, hi = cam_bounds(); h = hi[2] - lo[2]
    cx, cy = (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2
    a = math.radians(yaw); dx, dy = -math.sin(a), -math.cos(a)
    cam.rotation_euler = (math.radians(90), 0, -a); cam.data.sensor_fit = 'VERTICAL'
    cam.data.ortho_scale = h / 0.88
    cam.location = (cx + 6 * dx, cy + 6 * dy, lo[2] + h / 2 + h * 0.02)
    # PASS_W: pass width; 1536 matches the SKETCH_W=1536 line renders (same framing) for the round 4 paint
    sc.render.resolution_x, sc.render.resolution_y = int(os.environ.get('PASS_W', 1024)), 1536
    sc.render.film_transparent = False
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0
    objs = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render]
    orig = {o.name: [s.material for s in o.material_slots] for o in objs}
    sc.render.use_freestyle = False
    # id pass
    ids = {k: emis('id_' + k, v)[0] for k, v in PART_IDS.items()}
    for o in objs:
        for s, m in zip(o.material_slots, orig[o.name]): s.material = ids[part_class(o, m)]
    sc.cycles.samples = 1; sc.cycles.filter_width = 0.01; sc.cycles.use_denoising = False
    sc.render.filepath = f'{out_dir}/id.png'; bpy.ops.render.render(write_still=True)
    # normal pass (camera space, 0.5 + 0.5 n)
    m, nt, e = emis('nrm')
    g = nt.nodes.new('ShaderNodeNewGeometry'); vt = nt.nodes.new('ShaderNodeVectorTransform')
    vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'
    mp = nt.nodes.new('ShaderNodeVectorMath'); mp.operation = 'MULTIPLY_ADD'
    mp.inputs[1].default_value = (0.5, 0.5, 0.5); mp.inputs[2].default_value = (0.5, 0.5, 0.5)
    nt.links.new(g.outputs['Normal'], vt.inputs[0]); nt.links.new(vt.outputs[0], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs['Color'])
    for o in objs:
        for s in o.material_slots: s.material = m
    sc.view_settings.view_transform = 'Raw' if 'Raw' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    sc.render.filepath = f'{out_dir}/normal.png'; bpy.ops.render.render(write_still=True)
    sc.view_settings.view_transform = 'Standard'
    # light pass: white diffuse, key light + a little sky
    lm = bpy.data.materials.new('light'); lm.use_nodes = True
    lm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1.0
    lm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
    for o in objs:
        for s in o.material_slots: s.material = lm
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.15
    sc.cycles.samples = 32; sc.cycles.filter_width = 1.5; sc.cycles.use_denoising = True
    sc.render.filepath = f'{out_dir}/light.png'; bpy.ops.render.render(write_still=True)
    print('PASSES done', out_dir)



# ---------------- moves (2026-12-21): leo-approved STYLE key poses from the game (style_poses.json) on the VRoid rig ----------------
# Puppet slots: lean, hip drop, near thigh, near knee, far thigh, far knee, near upper arm, near elbow, far upper arm, far elbow,
# head tilt, weapon. Limb angles in degrees from straight down, + toward the facing side; arms ride on the lean
# (arm = upper + lean, forearm = upper + elbow + lean); shin = thigh - knee. Near side = the character's left (faces screen right).
# arm and leg splay out to the side (deg) so limbs in the side plane still read in the three-quarter view
MOVE_ARM_SPLAY, MOVE_LEG_SPLAY = 14, 5
# share of the lean taken by the spine (rest by the chest)
MOVE_SPINE_SHARE = .6
# deepest thigh angle behind the body and deepest arm angle behind the body (degrees from straight down)
MOVE_HIP_EXT, MOVE_SH_EXT = -27, -40
# elbow bend (deg) under which the arm counts as straight (its roll is then free and reset to neutral)
MOVE_STRAIGHT_EL = 15
# deepest forward pitch of the head (lean + head tilt, deg) before the hair hides the face (Nocturne superHit, lean 26 + 10; 10 still hid it on special and super hit)
MOVE_FACE_DOWN = -5
SIM_ID = {'nocturne': 'swirl'}
# 3D-only arm fixes for key poses that break the shoulder twist limit on the rig (pose gate, 2026-12-21). (upper, elbow) per side.
# howl lightHit R was (140,130), twist 126: arm lowered 20, elbow +20, so the forearm keeps its direction (twist 88).
# dot def L was (170,20), twist 111: elbow straightened to 10, so the free upper-arm roll applies (twist 0).
# face read (face_read.py, 2026-12-21): Namiko's far arm crossed her face in the 3/4 view (arm to face 0.13-0.79 head lengths);
# splay 40 moves it beside the head (1.2-1.9), same up/elbow angles, pose gate still passes. (up, elbow, splay)
# M7 (face_search.py, 2026-12-21): Nocturne jumpUp, Gilda block, Namiko block/jumpUp, Wail walk/jumpUp/jumpDown far arm moved off the face (d 0.08-0.66 -> 1.05-2.35).
# M8 (face_search.py, m8_face_search.log): 11 new-move poses, far arm moved off the face (d 0.05-0.86 -> 1.0-2.01).
# Wail and Pointelle (face_search.py: closest hand position with arm >= 1.0 head length off the face and the gate passing):
# Wail hand moved 0.03-0.17 head lengths, Pointelle superWind 0.32. Wail lightHit R (120,150) replaced by the search result.
MOVE_HEAD_FIX = {}
MOVE_ARM_FIX = {('howl', 'stance'): {'R': (90, 120, 40)}, ('howl', 'lightWind'): {'R': (100, 110, 40)},
                ('howl', 'lightHit'): {'R': (70, 150, 30)}, ('howl', 'specWind'): {'R': (110, 120, 30)},
                ('howl', 'superWind'): {'R': (110, 100, 40)}, ('howl', 'superHit'): {'L': (130, 60, 0)},
                ('grid', 'block'): {'R': (90, 90, 40)},
                ('nocturne', 'jumpUp'): {'R': (100, 50, 40)}, ('mosaic', 'block'): {'R': (80, 40, 40)},
                ('wave', 'block'): {'R': (100, 30, 40)}, ('wave', 'jumpUp'): {'R': (160, 0, 20)},
                **{('howl', f'walk{i}'): {'R': (90, 120, 40)} for i in range(4)}, ('howl', 'jumpUp'): {'R': (150, 0, 20)}, ('howl', 'jumpDown'): {'R': (120, 30, 40)},
                ('nocturne', 'airWind'): {'R': (80, 50, 40)},
                # B1 (recordings study 12-22): heavy wind-up arm straight behind in a wide lunge (shoulder out to the side, pose gate PASS)
                ('nocturne', 'heavyWind'): {'L': (-80, 10, -20)}, ('howl', 'heavyWind'): {'L': (-80, 10, -20)}, ('dot', 'heavyWind'): {'L': (-70, 40, -30)}, ('nocturne', 'throwToss'): {'R': (100, 110, 0)},
                ('constellation', 'throwGrab'): {'R': (80, 80, 0)}, ('constellation', 'throwToss'): {'R': (120, 30, 10)},
                ('mosaic', 'crouch'): {'R': (80, 30, 40)},
                # B2 Gilda: Golden Embrace open = both arms out to the sides; Tree Rise = disc arm straight overhead
                ('mosaic', 'backWind'): {'L': (90, 0, 85), 'R': (90, 0, 85)}, ('mosaic', 'riseHit'): {'R': (120, 0, 10)}, ('mosaic', 'backHit'): {'L': (85, 20, -30), 'R': (85, 20, -30)}, ('mosaic', 'dash'): {'R': (60, 90, 30)}, ('mosaic', 'throwToss'): {'R': (160, 10, 20)},
                ('wave', 'airWind'): {'R': (160, 0, 20)}, ('wave', 'throwGrab'): {'R': (110, 0, 30)}, ('wave', 'throwToss'): {'R': (130, 10, 30)},
                ('dot', 'throwToss'): {'R': (110, 70, 0)},
                ('dot', 'superWind'): {'R': (170, 10, 20)}, ('dot', 'def'): {'L': (170, 10)},
                ('wave', 'specWind'): {'R': (150, 50, 40)}, ('wave', 'specHit'): {'R': (60, 60, 40)}, ('wave', 'def'): {'R': (100, 70, 40)},
                ('wave', 'superWind'): {'R': (170, 40, 40)}, ('wave', 'superHit'): {'R': (50, 70, 40)},
                # A1 (2026-12-23 smoother attacks, gate_a1.py): far arm off the face in the in-betweens
                **{('howl', f'walk{i}'): {'R': (90, 120, 40)} for i in range(4, 8)}, ('howl', 'idle1'): {'R': (86, 120, 40)}, ('nocturne', 'jumpTop'): {'R': (80, 50, 40)}, ('nocturne', 'guardIn'): {'R': (45, 90, 40)}, ('howl', 'jumpTop'): {'R': (130, 10, 30)}, ('howl', 'land'): {'R': (70, 100, 40)},
                ('howl', 'guardIn'): {'R': (75, 60, 40)}, ('wave', 'jumpTop'): {'R': (78, 30, 45)}, ('wave', 'guardIn'): {'R': (70, 50, 40)}, ('mosaic', 'land'): {'R': (45, 80, 40)},
                ('howl', 'heavySwing'): {'R': (90, 120, 40)}, ('howl', 'heavyRec'): {'R': (70, 130, 40)},
                ('howl', 'sweepSwing'): {'R': (40, 100, 40)}, ('howl', 'sweepRec'): {'R': (60, 110, 40)}, ('howl', 'riseRec'): {'R': (60, 110, 40)}, ('howl', 'backRec'): {'R': (70, 110, 40)},
                ('wave', 'heavySwing'): {'R': (70, 60, 40)}, ('wave', 'specSwing'): {'R': (100, 60, 40)}, ('mosaic', 'backRec'): {'L': (75, 55, -10), 'R': (75, 55, -10)},
                # R2 (2026-12-24, rising attack and super in-betweens): far arm off the face
                ('nocturne', 'superIn'): {'R': (80, 70, 40)}, ('mosaic', 'riseUp'): {'R': (95, 30, 40)}, ('mosaic', 'superIn'): {'R': (70, 60, 40)}, ('mosaic', 'superSwing'): {'R': (85, 10, 60)},
                ('wave', 'superIn'): {'R': (100, 40, 40)}, ('wave', 'superSwing'): {'R': (100, 60, 40)}, ('howl', 'superSwing'): {'R': (20, 80, 20)}, ('howl', 'riseIn'): {'R': (40, 90, 20)}}
def _frame(arm):
    B = arm.data.bones
    U = (B['J_Bip_C_Head'].head_local - B['J_Bip_C_Hips'].head_local).normalized()
    lat = (B['J_Bip_L_UpperLeg'].head_local - B['J_Bip_R_UpperLeg'].head_local).normalized()
    F = U.cross(lat).normalized()
    if (B['J_Bip_L_ToeBase'].head_local - B['J_Bip_L_Foot'].head_local).dot(F) < 0: F = -F
    return U, F, lat
def _aim(arm, bone, nxt, d):
    bpy.context.view_layer.update(); pb = arm.pose.bones
    cur = (pb[nxt].head - pb[bone].head).normalized(); q = cur.rotation_difference(d)
    p = pb[bone].head.copy(); T = mathutils.Matrix.Translation(p); Ti = mathutils.Matrix.Translation(-p); R = q.to_matrix().to_4x4()
    for n in [bone] + FOLLOW.get(bone, []):
        pb[n].matrix = T @ R @ Ti @ pb[n].matrix.copy(); bpy.context.view_layer.update()
def untwist_forearm(arm, S):
    """remove the forearm roll about its own axis relative to the upper arm (aiming by shortest arc rolls it); hand reseated"""
    bpy.context.view_layer.update(); B, P = arm.data.bones, arm.pose.bones
    up, lo, hand = f'J_Bip_{S}_UpperArm', f'J_Bip_{S}_LowerArm', f'J_Bip_{S}_Hand'
    keep = P[hand].matrix.copy()
    def tw():
        bpy.context.view_layer.update()
        Rp, Rc = B[up].matrix_local.to_3x3().normalized(), B[lo].matrix_local.to_3x3().normalized()
        Pp, Pc = P[up].matrix.to_3x3().normalized(), P[lo].matrix.to_3x3().normalized()
        q = ((Rp @ ((Pp.inverted() @ Pc) @ (Rp.inverted() @ Rc).inverted()) @ Rp.inverted())).to_quaternion()
        a = (B[hand].head_local - B[lo].head_local).normalized()
        return math.degrees(2 * math.atan2(mathutils.Vector(q[1:]).dot(a), q[0]))
    t0 = tw(); ax = (P[hand].head - P[lo].head).normalized()
    rot_world(arm, lo, ax, -t0)
    if abs(tw()) > abs(t0): rot_world(arm, lo, ax, 2 * t0)
    _seat(arm, hand, keep)
def untwist_upper(arm, S):
    """straight-ish arm: roll the upper arm about its own axis back to the anatomical neutral (arm hanging, no roll);
    the roll is free when the elbow is straight, so this only removes needless shoulder twist. Hand reseated."""
    bpy.context.view_layer.update(); B, P = arm.data.bones, arm.pose.bones
    up, lo, hand = f'J_Bip_{S}_UpperArm', f'J_Bip_{S}_LowerArm', f'J_Bip_{S}_Hand'
    U, F, lat = _frame(arm); keep = P[hand].matrix.copy()
    def tw():
        bpy.context.view_layer.update()
        Rp, Rc = B['J_Bip_C_UpperChest'].matrix_local.to_3x3().normalized(), B[up].matrix_local.to_3x3().normalized()
        Pp, Pc = P['J_Bip_C_UpperChest'].matrix.to_3x3().normalized(), P[up].matrix.to_3x3().normalized()
        q = ((Rp @ ((Pp.inverted() @ Pc) @ (Rp.inverted() @ Rc).inverted()) @ Rp.inverted())).to_quaternion()
        a = (B[lo].head_local - B[up].head_local).normalized(); q0 = a.rotation_difference(-U); Dh = q @ q0.inverted()
        return math.degrees(2 * math.atan2(mathutils.Vector(Dh[1:]).dot(-U), Dh[0]))
    t0 = tw(); ax = (P[lo].head - P[up].head).normalized()
    rot_world(arm, up, ax, -t0)
    if abs(tw()) > abs(t0): rot_world(arm, up, ax, 2 * t0)
    _seat(arm, hand, keep)
def style_pose(arm, fid, pose):
    import ko_poses as kp
    if (fid, pose) in kp.D: return kp.apply(sys.modules[__name__], arm, fid, pose)
    import json as _j
    v = _j.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'style_poses.json')))[SIM_ID.get(fid, fid)][pose]
    lean, drop, nt, nk, ft, fk, nu, ne, fu, fe, head, wpn = v
    # human limits the 2D puppet cannot see (pose gate on the 3D rig): hip extension and shoulder extension behind the body.
    # Thighs no further back than MOVE_HIP_EXT from straight down, arms (with the lean) no further back than MOVE_SH_EXT.
    nt, ft = max(nt, MOVE_HIP_EXT), max(ft, MOVE_HIP_EXT)
    nu, fu = max(nu, MOVE_SH_EXT - lean), max(fu, MOVE_SH_EXT - lean)
    fx = MOVE_ARM_FIX.get((fid, pose), {}); spl = {'L': MOVE_ARM_SPLAY, 'R': MOVE_ARM_SPLAY}
    if 'L' in fx: nu, ne = fx['L'][:2]; spl['L'] = fx['L'][2] if len(fx['L']) > 2 else MOVE_ARM_SPLAY
    if 'R' in fx: fu, fe = fx['R'][:2]; spl['R'] = fx['R'][2] if len(fx['R']) > 2 else MOVE_ARM_SPLAY
    for b in arm.pose.bones: b.matrix_basis.identity()
    extra = FIGHTERS.get(fid, {})
    for n, s_ in extra.get('scale', {}).items(): arm.pose.bones[n].scale = s_
    bpy.context.view_layer.update()
    U, F, lat = _frame(arm); k = U.cross(F).normalized()
    rot_world(arm, 'J_Bip_C_Spine', k, lean * MOVE_SPINE_SHARE); rot_world(arm, 'J_Bip_C_Chest', k, lean * (1 - MOVE_SPINE_SHARE))
    # face must read in the three-quarter view: the head never pitches further down than MOVE_FACE_DOWN (lean + tilt)
    head = MOVE_HEAD_FIX.get((fid, pose), head)
    rot_world(arm, 'J_Bip_C_Neck', k, min(head, MOVE_FACE_DOWN - lean))
    def d(a, side, splay):
        a = math.radians(a); s_ = math.radians(splay)
        return ((-U * math.cos(a) + F * math.sin(a)) * math.cos(s_) + side * math.sin(s_)).normalized()
    for S, th, kn, sd in (('L', nt, nk, lat), ('R', ft, fk, -lat)):
        _aim(arm, f'J_Bip_{S}_UpperLeg', f'J_Bip_{S}_LowerLeg', d(th, sd, MOVE_LEG_SPLAY))
        _aim(arm, f'J_Bip_{S}_LowerLeg', f'J_Bip_{S}_Foot', d(th - kn, sd, MOVE_LEG_SPLAY))
    for S, up, el, sd in (('L', nu, ne, lat), ('R', fu, fe, -lat)):
        _aim(arm, f'J_Bip_{S}_UpperArm', f'J_Bip_{S}_LowerArm', d(up + lean, sd, spl[S]))
        _aim(arm, f'J_Bip_{S}_LowerArm', f'J_Bip_{S}_Hand', d(up + el + lean, sd, spl[S]))
    if os.environ.get('NO_HINGE') != '1': fix_all_hinges(arm)
    for S in ('L', 'R'): untwist_forearm(arm, S)
    for S, el in (('L', ne), ('R', fe)):
        if abs(el) < MOVE_STRAIGHT_EL: untwist_upper(arm, S)
    if os.environ.get('MUT_TWIST'):
        # mutation test for the pose gate: twist the near upper arm about its own axis
        bpy.context.view_layer.update(); pb = arm.pose.bones
        rot_world(arm, 'J_Bip_L_UpperArm', (pb['J_Bip_L_LowerArm'].head - pb['J_Bip_L_UpperArm'].head).normalized(), float(os.environ['MUT_TWIST']))
    for side in extra.get('grip', ('R',) if fid == 'nocturne' else ()): grip(arm, side)
    face = bpy.data.objects.get('Face')
    if face and face.data.shape_keys:
        for kk, vv in extra.get('expr', {}).items():
            kb = face.data.shape_keys.key_blocks.get('Face_Blendshape.' + kk)
            if kb: kb.value = vv

if __name__ == '__main__':
    # absolute output folder: Blender resolves a relative render path against the drive root on Windows (laptop run M7 wrote to C:\mv)
    if os.environ.get('PASSES') == '1': passes(os.path.abspath(sys.argv[-1]))
    else: render(os.path.abspath(sys.argv[-1]))
