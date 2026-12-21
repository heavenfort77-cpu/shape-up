"""Search one arm's (up, elbow, splay) so the face reads (arm >= MIN_D head lengths from the face) and the pose gate passes,
keeping the hand as close as possible to where the style pose put it. Usage: face_search.py fid pose side"""
import os, sys, json, math
fid, pose, S = sys.argv[1:4]; sys.argv = sys.argv[:1]
MIN_D = 1.0
import pose_check as pc, swirl_fighter as sf, bpy
a = math.radians(sf.CONFIG['VIEWS']['three_quarter']); dx, dy = -math.sin(a), -math.cos(a); right = (-dy, dx)
proj = lambda v: (v.x * right[0] + v.y * right[1], -v.z)
def dseg(p, a_, b):
    ax, ay = b[0] - a_[0], b[1] - a_[1]; L = ax * ax + ay * ay or 1e-9
    t = max(0, min(1, ((p[0] - a_[0]) * ax + (p[1] - a_[1]) * ay) / L)); return math.hypot(a_[0] + t * ax - p[0], a_[1] + t * ay - p[1])
os.environ['POSE'] = f'style:{fid}:{pose}'
def ev(fx):
    if fx: sf.MOVE_ARM_FIX[(fid, pose)] = fx
    else: sf.MOVE_ARM_FIX.pop((fid, pose), None)
    arm = sf.build('girl.glb', paint=False); bad = pc.judge(pc.measure(arm)); bpy.context.view_layer.update()
    W = lambda n, e='head': arm.matrix_world @ getattr(arm.pose.bones[n], e)
    h, t = proj(W('J_Bip_C_Head')), proj(W('J_Bip_C_Head', 'tail')); c = ((h[0] + t[0]) / 2, (h[1] + t[1]) / 2); r = math.dist(h, t)
    pts = [proj(W(f'J_Bip_{S}_{n}')) for n in ('UpperArm', 'LowerArm', 'Hand')] + [proj(W(f'J_Bip_{S}_Hand', 'tail'))]
    d = min(dseg(c, pts[i], pts[i + 1]) for i in range(3)) / r
    return d, bad, pts[3], r
base = dict(sf.MOVE_ARM_FIX.get((fid, pose), {}))
d0, _, hand0, r = ev(base); best = None
for up in range(40, 181, 10):
    for el in range(0, 151, 10):
        for sp in (0, 10, 20, 30, 40):
            fx = dict(base); fx[S] = (up, el, sp)
            d, bad, hand, _ = ev(fx)
            if bad or d < MIN_D: continue
            mv = math.dist(hand, hand0) / r
            if best is None or mv < best[0]: best = (mv, up, el, sp, round(d, 2))
print('BEST', fid, pose, S, 'was d', round(d0, 2), '->', best, flush=True)
