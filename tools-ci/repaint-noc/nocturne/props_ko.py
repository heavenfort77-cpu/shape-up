"""Hair, scarf and brush for koFloor and win. koFloor: the picture is turned 90 degrees when finished, so the picture axes used here are the finished ones:
right = -U_, up = R_. Hair and scarf then flow along the floor of the finished picture; the brush lies on the floor plane, rolled out of the open hand."""
import bpy, math, mathutils, props, fix, numpy as np
V = mathutils.Vector
# camera: height of view in metres, centre right, centre up (upright picture)
CAM = {'koFloor': (2.15, -.06, .92), 'win': (2.15, .02, 1.02)}
# hair on the floor: length, wave, slope of flow, curl radius, where the curl starts, turn, phase
CURLS_FLOOR = [(.40, .30, -.05, .044, .50, 1, .2), (.50, .30, -.22, .058, .50, -1, 1.0), (.42, .30, -.55, .042, .48, 1, .4), (.34, .25, -1.0, .036, .45, -1, 1.4)]
# brush on the floor: offset of the middle of the handle from the hand (x, z) and direction to the tuft (x, z), metres
BRUSH_FLOOR = dict(at=(.087, -.257), dir=(-.20, -1))
def trim_shirt():
    # wider than fix.trim_shirt: the coat hangs open here, so the shirt side shows
    import bmesh; o = bpy.data.objects['Shirt']; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.calc_center_median().x) > (.115 if f.calc_center_median().z > 1.22 else .175)], context='FACES'); bm.to_mesh(o.data); bm.free()
def brush_at(c, ax):
    """same brush as props.brush, laid along ax through c"""
    D_ = props.D_; a0 = c - ax * .26; a1 = c + ax * .24; n = 20
    handle = ([a0.lerp(a1, i / (n - 1)) for i in range(n)], [.006 + .0045 * math.sin(math.pi * min(1, i / n * 1.2)) for i in range(n)], 1, [D_] * n)
    fP = [a1 + ax * (.012 * i) for i in range(8)]; fer = (fP, [.013 + .0012 * i for i in range(8)], 1, [D_] * 8)
    b = fP[-1]; side = V((ax.z, 0, -ax.x)); tP = []; tW = []
    for i in range(18):
        t = i / 17; tP.append(b + ax * (.24 * t) + side * (.085 * t ** 3)); tW.append(.021 + .026 * math.sin(math.pi * min(1, t * 1.25)) ** .9 * (1 - t * .3) if t < .75 else max(.002, .040 * (1 - t) / .25 * .8))
    props.tube('BrushHandle', [handle], 11, 12); props.tube('BrushFerrule', [fer], 12, 12); props.tube('BrushTuft', [(tP, tW, .75, [D_] * 18)], 13, 16)
def scarf_floor(arm):
    nk = arm.pose.bones['J_Bip_C_Neck']; h = nk.head.copy(); t = arm.pose.bones['J_Bip_C_Head'].head.copy(); axis = (t - h).normalized(); c = h.lerp(t, .35)
    s = axis.cross(V((0, 1, 0))).normalized(); f = s.cross(axis).normalized(); wraps = []
    for k in range(2):
        P = [c + axis * (.012 * math.sin(a + k * 2) + .018 * k - .012) + s * math.cos(a) * (.072 + .008 * k) + f * math.sin(a) * (.078 + .008 * k) for a in np.linspace(0, 2 * math.pi, 30)]; wraps.append((P, [.022] * 30, .55, [axis] * 30))
    # the tails leave the neck on the near side and run out over the floor
    R, U = props.R_, props.U_; b = c - U * .07
    return props.tube('Scarf', wraps + [props.ribbon('t', [b.copy()] + props.spiral_path(b, -U + R * .1, .66, 60, .45, (-.10, -1), .062, .52, 1, bias=.3), .038, 10),
        props.ribbon('t', [b.copy()] + props.spiral_path(b, -U + R * .5, .46, 50, .40, (.45, -1), .044, .55, -1, bias=1.6), .030, 10)], 10, 10)
def add(pose):
    O = bpy.data.objects; arm = O['Arm']
    if pose == 'win':
        fix.fist(arm); fix.smooth(); trim_shirt(); props.hair(O['Body'], arm); props.scarf(arm); props.brush(arm); return
    fix.smooth(); trim_shirt(); R, U = props.R_, props.U_; cu = props.CURLS
    props.R_, props.U_, props.CURLS = -U, R, CURLS_FLOOR
    try: props.hair(O['Body'], arm); scarf_floor(arm)
    finally: props.R_, props.U_, props.CURLS = R, U, cu
    h = arm.pose.bones['J_Bip_R_Middle1'].head; B = BRUSH_FLOOR; fl = bpy.context.scene['floor']
    brush_at(V((h.x + B['at'][0], fl - .03, h.z + B['at'][1])), V((B['dir'][0], 0, B['dir'][1])).normalized())
