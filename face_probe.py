import os, sys, json, math
fid, pose = sys.argv[1], sys.argv[2]; tries = json.loads(sys.argv[3]); sys.argv = sys.argv[:1]
import pose_check as pc, swirl_fighter as sf, bpy
a = math.radians(sf.CONFIG['VIEWS']['three_quarter']); dx, dy = -math.sin(a), -math.cos(a)
right = (-dy, dx)
def proj(v): return (v.x * right[0] + v.y * right[1], -v.z)
def dseg(p, a_, b):
    ax, ay = b[0] - a_[0], b[1] - a_[1]; L = ax * ax + ay * ay or 1e-9
    t = max(0, min(1, ((p[0] - a_[0]) * ax + (p[1] - a_[1]) * ay) / L)); return math.hypot(a_[0] + t * ax - p[0], a_[1] + t * ay - p[1])
os.environ['POSE'] = f'style:{fid}:{pose}'
for tr in tries:
    if tr: sf.MOVE_ARM_FIX[(fid, pose)] = {k: tuple(v) for k, v in tr.items()}
    else: sf.MOVE_ARM_FIX.pop((fid, pose), None)
    arm = sf.build('girl.glb', paint=False); bad = pc.judge(pc.measure(arm)); bpy.context.view_layer.update()
    W = lambda n, e='head': arm.matrix_world @ getattr(arm.pose.bones[n], e)
    h, t = proj(W('J_Bip_C_Head')), proj(W('J_Bip_C_Head', 'tail')); c = ((h[0] + t[0]) / 2, (h[1] + t[1]) / 2); r = math.dist(h, t)
    d = {}
    for S in 'LR':
        pts = [proj(W(f'J_Bip_{S}_{n}')) for n in ('UpperArm', 'LowerArm', 'Hand')] + [proj(W(f'J_Bip_{S}_Hand', 'tail'))]
        d[S] = round(min(dseg(c, pts[i], pts[i + 1]) for i in range(3)) / r, 2)
    print('RES', json.dumps(tr), d, 'GATE', 'PASS' if not bad else bad, flush=True)
