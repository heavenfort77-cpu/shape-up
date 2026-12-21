"""Roster Stage 0 line drawing (same method as Nocturne round 4b): pose, face and hands from Blender renders of the
VRoid base (traced), costume drawn per fighter in its art style's shape language (costume_<id>.py, run in this namespace).
Usage: python3 stage0_fighter.py <id> joints.json outdir body_lines.png face_lines.png
Writes strokes.json (klad), paint_regions.json (Pigment pass) and preview.png."""
import json, math, sys, os
import numpy as np
from PIL import Image, ImageDraw

# ---------------- CONFIG ----------------
# canvas px (2x of the delivery size, owner's painting method)
CW, CH = 1600, 1600
# shift from the Blender render (1024x1536) into this canvas
SHIFT = tuple(int(v) for v in os.environ.get('S0_SHIFT', '32,20').split(','))
# Blender line render of the VRoid body in the same pose and camera (BODY_ONLY=1 POSE=lunge SKETCH=1 swirl_fighter.py)
BODY_LINES = sys.argv[4]
# Blender line render of the full VRoid outfit, same pose and camera (POSE=lunge SKETCH=1 SKETCH_W=1536); face and hair come from it
FACE_LINES = sys.argv[5]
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
# skull box: largest share a move frame's head box may differ from the stance box before the stance box is used
HEAD_TOL = .10
# fighters whose costume draws a hair cap from the skull box (Namiko's crest); others keep their measured box
HEAD_RIGID = ('wave',)
# ground line y
GROUND = 1470
# ----------------------------------------

J = {k: np.array(v) + SHIFT for k, v in json.load(open(sys.argv[2])).items()}
def P(n, k='h'): return J[f'J_Bip_{n}.{k}']
strokes = []
# paint regions for the Pigment pass: (class, polygon, z); z = DEPTH index of the owning part + a fraction
PAINT = []
PARTS = []          # (name, first stroke index, last+1, polygon or None), in drawing order far -> near

def part(name, poly=None, start=None, extra=()):
    # extra: more polygons that hide lines behind this part (boots, cuffs, flaps); painted through PAINT, not CLS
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
# ---------------- the figure ----------------
hips, neck, head = P('C_Hips'), P('C_Neck'), P('C_Head')
shF, elF, haF = P('L_UpperArm'), P('L_LowerArm'), P('L_Hand')
shB, elB, haB = P('R_UpperArm'), P('R_LowerArm'), P('R_Hand')
hipF, knF, ftF, toF = P('L_UpperLeg'), P('L_LowerLeg'), P('L_Foot'), P('L_ToeBase_end')
hipB, knB, ftB, toB = P('R_UpperLeg'), P('R_LowerLeg'), P('R_Foot'), P('R_ToeBase')
_jf = json.load(open(os.path.join(os.path.dirname(FACE_LINES), 'joints_three_quarter.json')))['J_Bip_C_Head.h']
_off = (P('C_Head') - SHIFT) - np.array(_jf)
ax_ = hips - neck; L_t = np.linalg.norm(ax_); dn = ax_ / L_t; rt = np.array([-dn[1], dn[0]])
if rt[0] < 0: rt = -rt
def T(u, v):
    """torso-local: u along the torso from the neck (0) to the hips (1), v toward the face side in px"""
    return neck + dn * (u * L_t) + rt * v
def fist_of(side):
    return (P(f'{side}_Index1') + P(f'{side}_Little1') + P(f'{side}_Middle3')) / 3
def trace_face(regions):
    m0 = mark(); trace(FACE_LINES, W_FACE, [(head + np.array(o), r) for o, r in regions], off=_off, min_len=8, scale=FACE_SCALE)
    return m0
def trace_hand(side, roll=None, r=120, off=(0, 0)):
    """VRoid hand (and bare forearm below a sleeve ending at share `roll` of the forearm)"""
    el, ha = P(f'{side}_LowerArm'), P(f'{side}_Hand')
    regs = [(ha + np.array(off), r)]
    if roll is not None: regs += [(el + (ha - el) * t, 70) for t in np.linspace(roll, .9, 5)]
    trace(BODY_LINES, W_BODY, regs)
def trace_fist(side, r=80):
    """VRoid closed hand: kept round the fist centre and the wrist"""
    trace(BODY_LINES, W_BODY, [(fist_of(side), r), (P(f'{side}_Hand'), 60)])
def hull_part(name, m0, centre, r):
    from scipy.spatial import ConvexHull
    pts = np.array([q[:2] for st in strokes[m0:] for q in st['pts'] if math.dist(q[:2], centre) < r])
    part(name, pts[ConvexHull(pts).vertices] if len(pts) > 3 else None, m0)
def head_frame(m0):
    """skull box from the traced bald VRoid head: centre and half sizes; H(u, v) maps head-local units (u to the face side)"""
    pts = np.array([q[:2] for st in strokes[m0:] for q in st['pts'] if math.dist(q[:2], head + (20, -70)) < 150 and q[1] < neck[1] - 6])
    lo, hi = pts.min(0), pts.max(0); c = (lo + hi) / 2; r = (hi - lo) / 2
    # m6 (2026-12-21): the skull is rigid. In move frames, a box more than HEAD_TOL off the stance box (raised arms or hair
    # traced into it; Namiko specWind 143x115 vs 124x108 slid the hair cap over her eyes) is replaced by the stance box at
    # the same offset from the head joint. Poses within HEAD_TOL keep their own box (unchanged).
    pose_ = os.path.basename(os.path.dirname(os.path.abspath(sys.argv[3]))); hb = f'mv/{sys.argv[1]}/headbox_stance.json'
    if pose_ == 'stance': json.dump({'off': (c - head).tolist(), 'r': r.tolist()}, open(hb, 'w'))
    elif sys.argv[1] in HEAD_RIGID and os.path.exists(hb):
        st = json.load(open(hb)); rs = np.array(st['r'])
        if np.abs(r / rs - 1).max() > HEAD_TOL:
            print('HEADBOX FIXED', pose_, r.round().tolist(), '->', rs.round().tolist(), flush=True); c = head + np.array(st['off']); r = rs
    return c, r, (lambda u, v: c + np.array([u * r[0], v * r[1]]))
def blob(pts, n=8, w=None):
    """closed smooth outline through pts (Catmull-Rom), drawn as a contour; returns the polygon"""
    poly = cr(list(pts) + [pts[0]], n); add(poly, w or W_OUT, .5, .5); return poly
def limb(name, chain, widths, folds=0, seed=0, closed=True, bulge=None):
    """one cloth tube as its own part; returns its polygon"""
    m0 = mark(); *_, pl = tube(chain, widths, folds=folds, fold_seed=seed, closed_end=closed, bulge=bulge); part(name, pl, m0); return pl
def circle(c, r, w=None, n=48):
    pts = ellipse_pts(c, (r, r), 0, n=n); add(pts, w or W_OUT, .6, .6); return pts
def poly_line(pts, w=None, closed=True):
    pts = [np.array(p, float) for p in pts]; add(pts + ([pts[0]] if closed else []), w or W_OUT, .6, .6); return pts
def ground():
    m0 = mark()
    add([toB + (-140, 80), toB + (40, 80)], W_DET, .2, .2); add([toF + (-160, 60), toF + (140, 60)], W_DET, .2, .2)
    part('ground', None, m0)

FID = sys.argv[1]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'costume_{FID}.py')).read())

# ---------------- hidden lines: nearer parts hide the lines of farther parts ----------------
def hide(strokes, parts):
    occ = Image.new('L', (CW, CH), 0); od = ImageDraw.Draw(occ); keep = []
    for name, a, b, poly, extra in reversed(parts):
        M = np.asarray(occ) > 0
        for s in strokes[a:b]:
            # ground lines are tagged so the paint pass leaves them out (they are not part of the sprite)
            if name == 'ground': s = {**s, 'ground': 1}
            run = []
            for (x0, y0, p0), (x1, y1, p1) in zip(s['pts'], s['pts'][1:] + [s['pts'][-1]]):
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
PARTS.sort(key=lambda p: DEPTH.index(p[0]))
strokes = hide(strokes, PARTS)

# ---------------- output ----------------
out = sys.argv[3]; os.makedirs(out, exist_ok=True)
regs = [(CLS[n], [list(map(float, q)) for q in pl], DEPTH.index(n)) for n, a_, b_, pl, ex_ in PARTS if pl and CLS.get(n)]
regs += [(c, [list(map(float, q)) for q in pl], DEPTH.index(own) + .5) for c, pl, own in PAINT]
regs.sort(key=lambda r: r[2])
json.dump({'canvas': [CW, CH], 'shift': list(map(float, SHIFT)), 'face_off': list(map(float, _off)), 'regions': regs,
           'head': list(map(float, head)), 'face_regions': FACE_REGIONS,
           'skin_spots': [[list(map(float, c)), float(r)] for c, r in SKIN_SPOTS]}, open(f'{out}/paint_regions.json', 'w'))
json.dump({'canvas': [CW, CH], 'ink': INK, 'paper': PAPER, 'strokes': strokes}, open(f'{out}/strokes.json', 'w'))
im = Image.new('RGB', (CW, CH), PAPER); d = ImageDraw.Draw(im)
for s in strokes:
    pts = s['pts']
    for (x0, y0, p0), (x1, y1, p1) in zip(pts, pts[1:]):
        w = max(1, int(s['w'] * (p0 + p1) / 2 * 1.2)); d.line([x0, y0, x1, y1], fill=INK, width=w)
im.save(f'{out}/preview.png'); print(FID, 'strokes', len(strokes))
