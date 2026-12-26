"""Nocturne round 2, Stage 0 line drawing. Pose from Blender (joints_three_quarter.json, low lunge on leo's VRM),
costume designed over it in the clip's shape language: loose jacket and wide trousers in long curving folds,
coat tails, scarf and hair ending in spiral curls, a big brush. Writes strokes.json for klad and a PIL preview.
Usage: python3 stage0_nocturne.py joints.json outdir"""
import json, math, sys, os
import numpy as np
from PIL import Image, ImageDraw

# ---------------- CONFIG ----------------
# canvas px (2x of the delivery size, owner's painting method)
CW, CH = 1600, 1600
# shift from the Blender render (1024x1536) into this canvas
SHIFT = (32, 20)
# Blender line render of the VRoid body in the same pose and camera (BODY_ONLY=1 POSE=lunge SKETCH=1 swirl_fighter.py)
BODY_LINES = sys.argv[3] if len(sys.argv) > 3 else 'lb/sketch_three_quarter.png'
# Blender line render of the full VRoid outfit, same pose and camera (POSE=lunge SKETCH=1 SKETCH_W=1536); face and hair come from it
FACE_LINES = sys.argv[4] if len(sys.argv) > 4 else 'lgx/sketch_three_quarter.png'
# FACE_LINES render scale (SKETCH_PCT=200 gives 2: traced at 2x, drawn at 1x, so the eyes stay clean)
FACE_SCALE = 2
# width of the traced VRoid lines px (baseline clarity: match the costume weight)
W_BODY = 7
# width of the traced face and hair lines px (finer than the costume so eyes stay open)
W_FACE = 5
# regions kept from FACE_LINES (offset from the head joint, radius px): face, then the long hair falling down the back
FACE_REGIONS = [((20, -50), 175), ((-50, 170), 150), ((-70, 330), 130)]
# draw my own wind-swept hair mass (False = keep the VRoid hair, the clarity baseline)
HAIR_MASS = False
# front sleeve rolled up to this share of the forearm (the clip's rolled sleeves; bare forearm below)
ROLL = .45
# line colour (blue-black) and paper
INK = '#1d2238'
PAPER = '#f4f0e6'
# line widths px: contour, inner folds, details
W_OUT, W_FOLD, W_DET = 9, 4, 3
# sleeve and trouser half-widths px along each limb (start, mid, end)
SLEEVE = (40, 36, 30)
TROUSER = (66, 58, 48)
# head: centre offset from the head joint, radii, tilt (deg)
HEAD_OFF, HEAD_R, HEAD_TILT = (34, -92), (78, 90), -12
# ground line y
GROUND = 1470
# ----------------------------------------

# KO floor and win pictures (2026-12-26): mv/nocturne/<pose>/body/joints...json names the pose
POSE = os.path.basename(os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[1]))))
KO, WIN = POSE == 'koFloor', POSE == 'win'
J = {k: np.array(v) + SHIFT for k, v in json.load(open(sys.argv[1])).items()}
def P(n, k='h'): return J[f'J_Bip_{n}.{k}']
strokes = []
# paint regions for the Pigment pass: (class, polygon, z); z = DEPTH index of the owning part + a fraction
PAINT = []
PARTS = []          # (name, first stroke index, last+1, polygon or None), in drawing order far -> near

def part(name, poly=None, start=None, extra=()):
    # extra: more polygons that hide lines behind this part (boots); painted through PAINT, not CLS.
    # fix9: leg + boot were one concatenated polygon, which painted a wedge between the legs (leo, 2026-12-20)
    PARTS.append([name, start, len(strokes), [tuple(map(float, q)) for q in poly] if poly is not None else None,
                  [[tuple(map(float, q)) for q in e] for e in extra]])

def mark(): return len(strokes)

def add(pts, w=W_OUT, p0=.5, p1=.5, pmid=1.0):
    pts = [tuple(map(float, q)) for q in pts]
    n = len(pts)
    out = []
    for i, (x, y) in enumerate(pts):
        t = i / max(1, n - 1)
        pr = (p0 + (pmid - p0) * (t / .5)) if t < .5 else (pmid + (p1 - pmid) * ((t - .5) / .5))
        out.append((round(x, 1), round(y, 1), round(max(.05, pr), 3)))
    strokes.append({'w': w, 'pts': out})

def cr(points, n=10):
    """Catmull-Rom spline through points."""
    p = [np.array(points[0])] + [np.array(q) for q in points] + [np.array(points[-1])]
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
            out.append(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    out.append(np.array(points[-1]))
    return out

def normals(path):
    path = np.array(path); d = np.gradient(path, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
    return path, np.stack([-d[:, 1], d[:, 0]], 1)

def tube(chain, widths, folds=2, fold_seed=0, closed_end=True, bulge=None):
    """Loose cloth tube along a joint chain: two edge lines, an end cuff, spiral-drifting fold lines."""
    path = cr(chain, 14); path, nrm = normals(path)
    n = len(path); w = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(widths)), widths)
    if bulge is not None: w = w + bulge * np.sin(np.linspace(0, math.pi, n))
    left, right = path + nrm * w[:, None], path - nrm * w[:, None]
    add(left, W_OUT, .4, .6); add(right, W_OUT, .4, .6)
    if closed_end: add(cr([left[-1], path[-1] + (path[-1] - path[-4]) * .25, right[-1]], 6), W_OUT, .6, .6)
    rng = np.random.default_rng(fold_seed)
    for k in range(folds):
        a0, a1 = rng.uniform(-.7, -.2), rng.uniform(.2, .7)
        s0, s1 = int(n * rng.uniform(.05, .3)), int(n * rng.uniform(.6, .95))
        idx = np.arange(s0, s1); f = np.linspace(a0, a1, len(idx)) * (1 if k % 2 else -1)
        add(path[idx] + nrm[idx] * (w[idx] * f)[:, None], W_FOLD, .1, .15, .8)
    return path, nrm, w, list(left) + list(right[::-1])

def spiral(cx, cy, r0, r1, turns, a0=0, w=W_FOLD, squash=1.0, rot=0.0, cw=1):
    pts = []
    for t in np.linspace(0, 1, int(30 * turns) + 4):
        a = a0 + cw * t * turns * 2 * math.pi; r = r0 + (r1 - r0) * t
        x, y = r * math.cos(a), r * math.sin(a) * squash
        pts.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
    add(pts, w, .2, .9)
    return pts

def ellipse_pts(c, r, tilt, a0=0, a1=2 * math.pi, n=40):
    t = math.radians(tilt)
    return [(c[0] + r[0] * math.cos(a) * math.cos(t) - r[1] * math.sin(a) * math.sin(t),
             c[1] + r[0] * math.cos(a) * math.sin(t) + r[1] * math.sin(a) * math.cos(t)) for a in np.linspace(a0, a1, n)]

def cuff(el, ha, t, w=SLEEVE[2] + 8, depth=16):
    """rolled sleeve cuff: a band across the forearm at share t from the elbow to the hand"""
    d = (ha - el) / np.linalg.norm(ha - el); n = np.array([-d[1], d[0]]); c = el + (ha - el) * t
    add([c + n * w, c + d * 4 + n * (w + 2), c + d * depth + n * w, c + d * depth - n * w, c + d * 4 - n * (w + 2), c - n * w], W_OUT, .6, .6)
    add([c + d * (depth * .5) + n * (w - 6), c + d * (depth * .5) - n * (w - 6)], W_DET, .4, .4)

# ---------------- the figure ----------------
hips, neck, head = P('C_Hips'), P('C_Neck'), P('C_Head')
shF, elF, haF = P('L_UpperArm'), P('L_LowerArm'), P('L_Hand')   # front arm from the Blender pose (bent, reaching)
shB, elB, haB = P('R_UpperArm'), P('R_LowerArm'), P('R_Hand')   # back arm (brush)
hipF, knF, ftF, toF = P('L_UpperLeg'), P('L_LowerLeg'), P('L_Foot'), P('L_ToeBase_end')
hipB, knB, ftB, toB = P('R_UpperLeg'), P('R_LowerLeg'), P('R_Foot'), P('R_ToeBase')

# VRoid body lines (head, face, ears, neck, hands): the clarity baseline, traced from Blender's line render
from skimage.morphology import skeletonize, binary_dilation, disk
def trace(path, w, regions, off=(0, 0), min_len=8, scale=1, join=3):
    """VRoid line render -> strokes: skeleton walked BOTH ways from each start, straightest neighbour first,
    then end points closer than `join` px (render px) chained, so eyes and strands come out unbroken"""
    sk = np.asarray(Image.open(path).convert('L')) < 140
    skel = skeletonize(sk); pix = set(zip(*np.where(skel))); seen = set()
    nb = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    deg = lambda p: sum((p[0] + a, p[1] + b) in pix for a, b in nb)
    def walk(cur, prev):
        out = []
        while True:
            nx = [(cur[0] + a, cur[1] + b) for a, b in nb if (cur[0] + a, cur[1] + b) in pix and (cur[0] + a, cur[1] + b) not in seen]
            if not nx: return out
            if prev is not None:
                d = (cur[0] - prev[0], cur[1] - prev[1])
                nx.sort(key=lambda q: -((q[0] - cur[0]) * d[0] + (q[1] - cur[1]) * d[1]) / math.hypot(q[0] - cur[0], q[1] - cur[1]))
            else: nx.sort(key=lambda q: abs(q[0] - cur[0]) + abs(q[1] - cur[1]))
            prev, cur = cur, nx[0]; seen.add(cur); out.append(cur)
    paths = []
    for st in sorted(pix, key=deg):
        if st in seen: continue
        seen.add(st); fwd = walk(st, None)
        back = walk(st, fwd[0] if fwd else None)
        paths.append(back[::-1] + [st] + fwd)
    # chain paths whose ends touch (gaps left at skeleton junctions)
    paths = [p for p in paths if len(p) >= 2]
    merged = True
    while merged:
        merged = False
        ends = {}
        for i, p in enumerate(paths):
            for e, pt in ((0, p[0]), (1, p[-1])): ends.setdefault((pt[0] // join, pt[1] // join), []).append((i, e))
        used = set(); newp = []
        for i, p in enumerate(paths):
            if i in used: continue
            tail = p[-1]; hit = None
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    for j, e in ends.get((tail[0] // join + dy, tail[1] // join + dx), []):
                        if j != i and j not in used and math.dist(tail, paths[j][-1 if e else 0]) <= join: hit = (j, e)
            used.add(i)
            if hit:
                j, e = hit; used.add(j); q = paths[j][::-1] if e else paths[j]
                newp.append(p + q); merged = True
            else: newp.append(p)
        paths = newp
    for path_ in paths:
        if len(path_) < min_len: continue
        path_ = [(y / scale + off[1], x / scale + off[0]) for y, x in path_]
        ys_, xs_ = np.array([p[0] for p in path_]) + SHIFT[1], np.array([p[1] for p in path_]) + SHIFT[0]
        inside = np.zeros(len(xs_), bool)
        for c, r in regions: inside |= np.hypot(xs_ - c[0], ys_ - c[1]) < r
        # keep a stroke when most of it lies inside the union of the regions
        if inside.mean() <= .5: continue
        step = max(1, int(2 * scale))
        add([(x + SHIFT[0], y + SHIFT[1]) for y, x in path_[::step]] + [(path_[-1][1] + SHIFT[0], path_[-1][0] + SHIFT[1])], w, .7, .7, .8)
        strokes[-1]['trace'] = 1
m0 = mark()
# the full-outfit render is framed slightly differently: align it on the head joint
_jf = json.load(open(os.path.join(os.path.dirname(FACE_LINES), 'joints_three_quarter.json')))['J_Bip_C_Head.h']
_off = (P('C_Head') - SHIFT) - np.array(_jf)
trace(FACE_LINES, W_FACE, [(P('C_Head') + o, r) for o, r in FACE_REGIONS], off=_off, min_len=8, scale=FACE_SCALE)
# hands plus the bare forearms below the rolled sleeves
trace(BODY_LINES, W_BODY, [(P('L_Hand') + (40, -10), 120)]
      + [(P('L_LowerArm') + (P('L_Hand') - P('L_LowerArm')) * t, 75) for t in (.1, .25, .4, .55, .7, .85)])
part('vroid body', None, m0)

BREF, FREF = np.array((42., 73.)), np.array((100., 40.))
def boot(ft, to, ref, pts):
    """boot outline given for a foot that points along ref (standing): turned to where this foot points"""
    if not KO: return [(ft if k == 'f' else to) + o for k, o in pts]
    v = to - ft; a = math.atan2(v[1], v[0]) - math.atan2(ref[1], ref[0]); c, s_ = math.cos(a), math.sin(a); n = np.hypot(*ref)
    t2 = ft + v / np.linalg.norm(v) * n
    return [(ft if k == 'f' else t2) + (o[0] * c - o[1] * s_, o[0] * s_ + o[1] * c) for k, o in pts]
# back leg first (far side), then the brush behind the body
m0 = mark(); *_, polyLB = tube([hipB, knB, ftB], TROUSER, folds=6, fold_seed=1)
spiral(*(knB + (8, -6)), 6, 34, 1.4, a0=1, squash=.8, rot=.5)
bootB = boot(ftB, toB, BREF, [('f', (-30, -22)), ('f', (-58, 30)), ('t', (-40, 52)), ('t', (40, 60)), ('t', (52, 28)), ('f', (30, 26)), ('f', (34, -18))])
PAINT.append(('boot', cr(bootB, 8), 'back leg'))
add(cr(bootB, 8), W_OUT, .5, .5)
part('back leg', polyLB, m0, [cr(bootB, 8)])
m0 = mark()
# coat tails behind the hips, curling into a spiral at the tip
tail0 = hips + (-40, 40); tailE = hips + ((-170, 400) if KO else (-300, 300))
tail_top = cr([hips + (-30, -20), hips + (-130, 60), hips + (-180, 220), tailE] if KO else [hips + (-30, -20), hips + (-150, 60), hips + (-240, 170), tailE], 12)
tail_bot = cr([hips + (20, 130), hips + (-40, 260), hips + (-90, 370), tailE + (30, 40)] if KO else [hips + (20, 130), hips + (-90, 230), hips + (-200, 300), tailE + (14, 44)], 12)
add(tail_top, W_OUT, .5, .3); add(tail_bot, W_OUT, .5, .3)
spiral(*(tailE + (-6, 30)), 4, 44, 1.6, a0=-1.2, squash=.9, cw=-1)
add(cr([hips + (-60, 60), hips + ((-120, 200) if KO else (-170, 110)), tailE + (-10, 20)], 10), W_FOLD, .1, .2, .8)
part('coat tails', list(tail_top) + list(tail_bot[::-1]), m0)
m0 = mark()

# brush: long handle from the back hand up and back, ferrule, big bristle tuft curling into a spiral
# the handle runs through the closed fist, along the knuckle line (Blender grip pose), tip up and back
fist = (P('R_Index1') + P('R_Little1') + P('R_Middle3')) / 3
hdir = P('R_Index1') - P('R_Little1'); hdir = hdir / np.linalg.norm(hdir)
if hdir[1] > 0: hdir = -hdir
H0, H1 = -200, 330
if KO:
    # the brush has rolled out of the open hand and lies on the floor along the body, tuft toward the feet
    hdir = np.array([-.10, .995]); hdir /= np.linalg.norm(hdir); palm = haB + (P('R_Middle1') - haB) * 1.2; fist = palm + (-34, 40); H0, H1 = -150, 330
if WIN:
    # the brush rests on the back shoulder, tuft up and back
    hdir = np.array([-.80, -.60]); H0, H1 = -110, 300
h0, h1 = fist + hdir * H0, fist + hdir * H1
hn = np.array([-hdir[1], hdir[0]])
add([h0 + hn * 9, h1 + hn * 8], W_OUT, .7, .7); add([h0 - hn * 9, h1 - hn * 8], W_OUT, .7, .7)
fer0, fer1 = h1, h1 + hdir * 46
add([fer0 + hn * 14, fer1 + hn * 18, fer1 - hn * 18, fer0 - hn * 14, fer0 + hn * 14], W_OUT, .7, .7)
tip = fer1 + hdir * 150 + hn * 40
PAINT.append(('wood', [h0 + hn * 9, h1 + hn * 8, h1 - hn * 8, h0 - hn * 9], 'brush'))
PAINT.append(('metal', [fer0 + hn * 14, fer1 + hn * 18, fer1 - hn * 18, fer0 - hn * 14], 'brush'))
PAINT.append(('bristle', list(cr([fer1 + hn * 18, fer1 + hdir * 60 + hn * 50, fer1 + hdir * 120 + hn * 70, tip], 10)) + list(cr([fer1 - hn * 18, fer1 + hdir * 70 - hn * 20, fer1 + hdir * 130 + hn * 10, tip], 10))[::-1], 'brush'))
add(cr([fer1 + hn * 18, fer1 + hdir * 60 + hn * 50, fer1 + hdir * 120 + hn * 70, tip], 10), W_OUT, .6, .2)
add(cr([fer1 - hn * 18, fer1 + hdir * 70 - hn * 20, fer1 + hdir * 130 + hn * 10, tip], 10), W_OUT, .6, .2)
spiral(*(tip + hn * -6 + hdir * 18), 3, 30, 1.3, a0=2.6, cw=1)
for k in (-8, 4, 14): add(cr([fer1 + hn * k + hdir * 10, fer1 + hdir * 80 + hn * (k * 1.5 + 25), tip - hdir * 20], 8), W_DET, .2, .1, .7)

part('brush', None, m0)
# back hand: the VRoid fist traced over the handle; its outline hides the handle where the fingers wrap
m0 = mark()
trace(BODY_LINES, W_BODY, [(palm, 95), (haB, 60)] if KO else [(fist, 75), (haB, 60)])
from scipy.spatial import ConvexHull
_pts = np.array([q[:2] for st in strokes[m0:] for q in st['pts'] if math.dist(q[:2], palm if KO else fist) < (95 if KO else 75)])
part('back hand', _pts[ConvexHull(_pts).vertices] if len(_pts) > 3 else None, m0)
# back sleeve and gripping hand
m0 = mark(); *_, polyAB = tube([shB, elB, haB - (haB - elB) * .14], SLEEVE, folds=4, fold_seed=2)
cuff(elB, haB, .80)
part('back arm', polyAB, m0)

# front leg (near side): trousers with a knee swirl, planted work boot
m0 = mark(); *_, polyLF = tube([hipF, knF, ftF], TROUSER, folds=6, fold_seed=3)
spiral(*(knF + (-10, 4)), 6, 40, 1.5, a0=3.2, squash=.85, rot=-.3, cw=-1)
bootF = boot(ftF, toF, FREF, [('f', (-46, -20)), ('f', (-56, 50)), ('t', (-60, 46)), ('t', (40, 44)), ('t', (50, 14)), ('t', (-10, -6)), ('f', (40, -10))])
PAINT.append(('boot', cr(bootF, 8), 'front leg'))
add(cr(bootF, 8), W_OUT, .5, .5)
if not KO: add([toF + (-120, 46), toF + (48, 46)], W_OUT, .7, .7)
part('front leg', polyLF, m0, [cr(bootF, 8)])
m0 = mark()

# jacket: loose work jacket hanging OPEN over a light shirt (the clip's shape): wide lapels, shirt collar points,
# a waistband showing in the opening, hem flaring below the hips, long parallel fold ribbons swept toward the back hip
ax = hips - neck; L_t = np.linalg.norm(ax); dn = ax / L_t; rt = np.array([-dn[1], dn[0]])
if rt[0] < 0: rt = -rt
def T(u, v):
    """torso-local: u along the torso from the neck (0) to the hips (1), v to the face side in px"""
    return neck + dn * (u * L_t) + rt * v
# outer contour
back_edge = cr([shB + (-34, -4), T(.30, -150), T(.62, -128), T(.95, -112), T(1.22, -128)], 12)
front_edge = cr([shF + (22, 6), T(.30, 150), T(.62, 140), T(.92, 150), T(1.20, 176)], 12)
hem = cr([T(1.20, 176), T(1.26, 100), T(1.30, 20), T(1.27, -60), T(1.22, -128)], 10)
shoulder = cr([shB + (-34, -4), T(.02, -60), T(-.02, 10), T(.03, 70), shF + (22, 6)], 10)
add(back_edge, W_OUT, .5, .5); add(front_edge, W_OUT, .5, .5); add(hem, W_OUT, .5, .5); add(shoulder, W_OUT, .5, .5)
# shirt: open collar points and V neckline, placket, the panel seen between the open fronts, waistband and belt
add(cr([T(.0, -26), T(.10, -8), T(.20, 14)], 8), W_FOLD, .6, .6)
add(cr([T(.0, 40), T(.10, 30), T(.20, 14)], 8), W_FOLD, .6, .6)
add([T(.02, -28), T(.16, -56), T(.12, -14)], W_OUT, .6, .6)
add([T(.02, 42), T(.15, 74), T(.12, 34)], W_OUT, .6, .6)
add(cr([T(.20, 14), T(.55, 20), T(.92, 26)], 10), W_DET, .5, .5)
for u in (.36, .56, .76): add(ellipse_pts(T(u, 30), (6, 6), 0), W_DET, .6, .6)
add(cr([T(.30, 4), T(.55, -6), T(.80, 8)], 8), W_DET, .1, .1, .6)
add(cr([T(.95, -34), T(.97, 30), T(.99, 92)], 8), W_OUT, .5, .5)
add(cr([T(1.04, -34), T(1.06, 30), T(1.08, 92)], 8), W_OUT, .5, .5)
add([T(.995, 30) + (-12, -14), T(.995, 30) + (12, -14), T(1.03, 30) + (12, 6), T(1.03, 30) + (-12, 6), T(.995, 30) + (-12, -14)], W_DET, .6, .6)
# far front panel: narrow strip left of the shirt, with its lapel
add(cr([T(.18, -40), T(.55, -50), T(.95, -46), T(1.25, -40)], 12), W_OUT, .5, .5)
add([T(.0, -64), T(.28, -96), T(.40, -48)], W_OUT, .5, .5)
# near front panel: wide notched lapel folded back, then the front edge hanging open
lap = [T(.0, 74), T(.04, 118), T(.10, 108), T(.14, 150), T(.46, 112), T(.52, 92)]
PAINT.append(('shirt', [T(.0, -40), T(.0, 74), T(.52, 92), T(.80, 100), T(1.0, 112), T(1.0, -46), T(.55, -50), T(.18, -40)], 'jacket'))
PAINT.append(('skin', [T(-.02, -24), T(-.02, 38), T(.20, 14)], 'jacket'))
PAINT.append(('belt', [T(.95, -46), T(.95, 112), T(1.08, 112), T(1.08, -46)], 'jacket'))
PAINT.append(('coat', list(cr(lap, 6)) + [T(.52, 70), T(.0, 60)], 'jacket'))
add(cr(lap, 6), W_OUT, .5, .5)
add(cr([T(.52, 92), T(.80, 100), T(1.0, 112), T(1.27, 128)], 12), W_OUT, .5, .5)
add(cr([T(.08, 82), T(.30, 96), T(.48, 92)], 8), W_DET, .2, .2, .7)
# pocket flap on the near panel
add([T(.86, 120), T(.90, 154), T(.97, 154), T(.94, 120), T(.86, 120)], W_DET, .6, .6)
# fold ribbons: long parallel curves from the front shoulder down to the back hip (the clip's swept folds)
for k in range(6):
    add(cr([T(.10 + k * .10, -58), T(.30 + k * .10, -90), T(.55 + k * .09, -116), T(.80 + k * .07, -124)], 10), W_FOLD, .1, .2, .9)
for k in range(3):
    add(cr([T(.30 + k * .12, 132), T(.55 + k * .12, 124), T(.80 + k * .12, 140)], 8), W_FOLD, .1, .1, .8)
spiral(*T(.48, -100), 5, 32, 1.3, a0=0.5, squash=.8, rot=.4, cw=-1, w=W_FOLD)
part('jacket', list(shoulder) + list(front_edge) + list(hem) + list(back_edge[::-1]), m0)
m0 = mark()

# scarf: two long tails trailing back, ending in curls, then a band round the neck
m0 = mark()
sA = cr([neck + q for q in ([(-40, 10), (-120, 0), (-170, -90), (-150, -190), (-200, -280)] if KO else [(-40, 20), (-150, 40), (-260, 10), (-360, 50), (-430, 20)])], 10)
sB = cr([neck + q for q in ([(-40, 50), (-160, 40), (-226, -80), (-204, -184), (-250, -262)] if KO else [(-40, 44), (-150, 80), (-250, 60), (-340, 100), (-400, 84)])], 10)
add(sA, W_OUT, .5, .2); add(sB, W_OUT, .5, .2)
spiral(*(neck + ((-232, -290) if KO else (-440, 52))), 3, 34, 1.5, a0=-1.4, cw=-1)
add(cr([neck + q for q in ([(-60, 28), (-190, -40), (-176, -180)] if KO else [(-60, 32), (-200, 54), (-330, 70)])], 8), W_FOLD, .1, .1, .7)
part('scarf', list(sA) + list(sB[::-1]), m0)
m0 = mark()
part('scarf band', None, m0)
m0 = mark()

# neck

# neck: two clean lines from under the jaw into the open collar; the polygon hides the VRoid choker lines
add(cr([neck + (8, -26), neck + (4, -6), neck + (-6, 14)], 6), W_FOLD, .5, .5)
add(cr([neck + (52, -34), neck + (50, -10), neck + (40, 12)], 6), W_FOLD, .5, .5)
part('neck', [neck + (-34, -24), neck + (64, -34), neck + (64, 40), neck + (-34, 40)], m0)
m0 = mark()
# head: cranium, jaw and face turned three-quarter to the right
hc = head + HEAD_OFF
t = math.radians(HEAD_TILT)
def H(u, v):
    """head-local units: u to the right (face side), v down; 1 = head radius"""
    x, y = u * HEAD_R[0], v * HEAD_R[1]
    return hc + (x * math.cos(t) - y * math.sin(t), x * math.sin(t) + y * math.cos(t))
part('head', None, m0)
m0 = mark()
if HAIR_MASS:
  # hair: one wind-swept mass over the crown, flowing back into a big curl; strand lines follow the flow
  hair = cr([H(.98, -.30), H(.70, -.92), H(.05, -1.18), H(-.75, -1.02), H(-1.6, -.80), H(-2.5, -.55), H(-3.1, -.10),
             H(-2.95, .30), H(-2.5, .28), H(-2.6, .02), H(-2.2, -.05), H(-1.6, .05), H(-1.05, .32), H(-.55, .30),
             H(-.20, -.05), H(.30, -.38), H(.75, -.30), H(.98, -.30)], 8)
  add(hair, W_OUT, .6, .6)
  spiral(*H(-2.72, .05), 4, 30, 1.4, a0=-2.4, cw=-1, w=W_FOLD)
  for k, (a, b, c) in enumerate([((.6, -.75), (-.8, -.92), (-2.2, -.55)), ((.2, -.6), (-.9, -.62), (-1.9, -.32)),
                                 ((-.3, -.4), (-1.1, -.35), (-1.7, -.05)), ((.8, -.5), (.1, -.9), (-.9, -.98))]):
      add(cr([H(*a), H(*b), H(*c)], 10), W_FOLD, .1, .2, .9)
  part('hair', hair, m0)
# front sleeve (nearest), open reaching hand with spread fingers
m0 = mark(); *_, polyAF = tube([shF, elF, elF + (haF - elF) * ROLL], SLEEVE, folds=4, fold_seed=4, bulge=8)
cuff(elF, haF, ROLL)
spiral(*(elF + (-6, -4)), 4, 26, 1.2, a0=0, squash=.8, cw=1)
part('front arm', polyAF, m0)
m0 = mark()
if WIN:
    # her last star: a small whorl of night sky turning above the open palm
    m0 = mark(); sc_ = haF + (76, -172)
    disc = ellipse_pts(sc_, (92, 92), 0); PAINT.append(('coat', disc, 'star')); PAINT.append(('scarf', ellipse_pts(sc_, (64, 64), 0), 'star')); PAINT.append(('bristle', ellipse_pts(sc_, (34, 34), 0), 'star'))
    add(disc, W_OUT, .7, .7); spiral(*sc_, 10, 78, 2.2, a0=.6, cw=1)
    part('star', disc, m0); m0 = mark()
# ground contact
if not KO: add([toB + (-140, 80), toB + (40, 80)], W_DET, .2, .2)
if not KO: add([toF + (-160, 60), toF + (140, 60)], W_DET, .2, .2)

part('ground', None, m0)

# ---------------- hidden lines: nearer parts hide the lines of farther parts ----------------
def hide(strokes, parts):
    occ = Image.new('L', (CW, CH), 0); od = ImageDraw.Draw(occ); keep = []
    for name, a, b, poly, extra in reversed(parts):
        M = np.asarray(occ) > 0
        for s in strokes[a:b]:
            run = []
            for (x0, y0, p0), (x1, y1, p1) in zip(s['pts'], s['pts'][1:] + [s['pts'][-1]]):
                # sample every ~4 px so long straight strokes (brush handle) clip exactly at a part's edge
                for t in np.linspace(0, 1, max(4, int(math.hypot(x1 - x0, y1 - y0) / 4)), endpoint=False):
                    x, y, p = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, p0 + (p1 - p0) * t
                    inside = 0 <= int(x) < CW and 0 <= int(y) < CH and M[int(y), int(x)]
                    if inside:
                        if len(run) > 2: keep.append({**s, 'pts': run})
                        run = []
                    else: run.append((round(x, 1), round(y, 1), round(p, 3)))
            if len(run) > 2: keep.append({**s, 'pts': run[::max(2, len(run) // 60)] + [run[-1]] if len(run) > 6 else run})
        if poly: od.polygon(poly, fill=255)
        for e in extra: od.polygon(e, fill=255)
    return keep[::-1]
DEPTH = ['vroid body', 'neck', 'scarf', 'back leg', 'coat tails', 'back arm', 'brush', 'back hand', 'front leg', 'jacket', 'scarf band', 'head', 'hair', 'front arm', 'ground']
if KO: DEPTH = ['scarf', 'coat tails', 'vroid body', 'neck', 'front leg', 'back leg', 'jacket', 'scarf band', 'head', 'hair', 'front arm', 'back arm', 'back hand', 'brush', 'ground']
DEPTH = DEPTH + ['star']
PARTS.sort(key=lambda p: DEPTH.index(p[0]))
if os.environ.get("DBG"):
    for nm, a_, b_, pl, ex_ in PARTS:
        if pl:
            _im = Image.new('L', (CW, CH), 0); ImageDraw.Draw(_im).polygon([tuple(q) for q in pl], fill=1)
            print(nm, [t for t in range(-200, 330, 20) if _im.getpixel(tuple(int(v) for v in fist + hdir * t + hn * 9))])
strokes = hide(strokes, PARTS)

# ---------------- output ----------------
out = sys.argv[2]; os.makedirs(out, exist_ok=True)
# costume regions for the paint: parts (class from the part name) far -> near, then the PAINT extras over their owner
CLS = {'neck': 'skin', 'scarf': 'scarf', 'back leg': 'trousers', 'coat tails': 'coat', 'back arm': 'coat', 'back hand': 'skin',
       'front leg': 'trousers', 'jacket': 'coat', 'front arm': 'coat'}
regs = [(CLS[n], [list(map(float, q)) for q in pl], DEPTH.index(n)) for n, a_, b_, pl, ex_ in PARTS if pl and CLS.get(n)]
regs += [(c, [list(map(float, q)) for q in pl], DEPTH.index(own) + .5) for c, pl, own in PAINT]
regs.sort(key=lambda r: r[2])
json.dump({'canvas': [CW, CH], 'shift': list(map(float, SHIFT)), 'face_off': list(map(float, _off)),
           'regions': regs, 'head': list(map(float, head)), 'hands': [list(map(float, P('L_Hand'))), list(map(float, palm if KO else fist))],
           'forearm': [list(map(float, elF + (haF - elF) * ROLL)), list(map(float, haF))]}, open(f'{out}/paint_regions.json', 'w'))
json.dump({'canvas': [CW, CH], 'ink': INK, 'paper': PAPER, 'strokes': strokes}, open(f'{out}/strokes.json', 'w'))
im = Image.new('RGB', (CW, CH), PAPER); d = ImageDraw.Draw(im)
for s in strokes:
    pts = s['pts']
    for (x0, y0, p0), (x1, y1, p1) in zip(pts, pts[1:]):
        w = max(1, int(s['w'] * (p0 + p1) / 2 * 1.2)); d.line([x0, y0, x1, y1], fill=INK, width=w)
im.save(f'{out}/preview.png'); print('strokes', len(strokes))
