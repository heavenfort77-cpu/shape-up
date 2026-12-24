"""A1 gate: joint limits (pose_check) and arm to face distance (>= 1.0 head length) for every new pose; prints FAIL lines only.
Usage: gate_a1.py fid [pose ...]"""
import os, sys, json, math
fid, only = sys.argv[1], sys.argv[2:]; sys.argv = sys.argv[:1]
sid = 'swirl' if fid == 'nocturne' else fid
import pose_check as pc, swirl_fighter as sf, bpy
a = math.radians(sf.CONFIG['VIEWS']['three_quarter']); dx, dy = -math.sin(a), -math.cos(a); right = (-dy, dx)
proj = lambda v: (v.x * right[0] + v.y * right[1], v.z)
def dseg(p, a_, b):
    ax, ay = b[0] - a_[0], b[1] - a_[1]; L = ax * ax + ay * ay or 1e-9
    t = max(0, min(1, ((p[0] - a_[0]) * ax + (p[1] - a_[1]) * ay) / L)); return math.hypot(a_[0] + t * ax - p[0], a_[1] + t * ay - p[1])
J = {}; bad_n = 0; poses = only or json.load(open(os.environ.get('POSEF','a1_poses.json')))[sid]
names = [n for n in ('C_Hips C_Head L_UpperLeg L_LowerLeg L_Foot L_ToeBase R_UpperLeg R_LowerLeg R_Foot R_ToeBase L_UpperArm L_LowerArm L_Hand R_UpperArm R_LowerArm R_Hand').split()]
for p in poses + ([] if only else 'stance crouch walk0 walk1 walk2 walk3 lightHit heavyWind heavyHit sweepWind sweepHit specWind specHit riseWind riseHit backWind backHit superWind superHit lowHit'.split()):
    os.environ['POSE'] = f'style:{fid}:{p}'
    arm = sf.build('girl.glb', paint=False); bad = pc.judge(pc.measure(arm)); bpy.context.view_layer.update()
    W = lambda n, e='head': arm.matrix_world @ getattr(arm.pose.bones['J_Bip_' + n], e)
    J[p] = {n: proj(W(n)) for n in names}
    if p not in poses: continue
    h, t = proj(W('C_Head')), proj(W('C_Head', 'tail')); c = ((h[0] + t[0]) / 2, (h[1] + t[1]) / 2); r = math.dist(h, t); d = {}
    for S in 'LR':
        q = [proj(W(f'{S}_{n}')) for n in ('UpperArm', 'LowerArm', 'Hand')] + [proj(W(f'{S}_Hand', 'tail'))]
        d[S] = round(min(dseg(c, q[i], q[i + 1]) for i in range(3)) / r, 2)
    ok = not bad and min(d.values()) >= 1.0; bad_n += not ok
    if not ok: print('FAIL', fid, p, 'face', d, 'gate', bad or 'ok', flush=True)
if not only: json.dump(J, open(f'{os.environ.get("JP","a1")}_joints_{sid}.json', 'w'))
print(f'A1 GATE {fid}: {len(poses) - bad_n} of {len(poses)} PASS')
