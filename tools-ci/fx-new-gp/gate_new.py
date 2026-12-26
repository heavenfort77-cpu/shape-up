"""Pose gate + shaded-line blockout for new_poses.py. Run inside a copy of roster/tools with girl.glb. Usage: gate_new.py fid OUTDIR [pose ...]"""
import os, sys, json, math
fid, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]; here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.getcwd(), here]; sys.argv = sys.argv[:1]
from new_poses import POSES, ARMS
import pose_check as pc, swirl_fighter as sf, bpy
from PIL import Image, ImageDraw
sf.MOVE_ARM_FIX.update(ARMS); a = math.radians(sf.CONFIG['VIEWS']['three_quarter']); dx, dy = -math.sin(a), -math.cos(a); right = (-dy, dx); pr = lambda v: (v.x * right[0] + v.y * right[1], v.z)
names = 'C_Hips C_Spine C_Chest C_Neck C_Head L_UpperLeg L_LowerLeg L_Foot L_ToeBase R_UpperLeg R_LowerLeg R_Foot R_ToeBase L_UpperArm L_LowerArm L_Hand R_UpperArm R_LowerArm R_Hand'.split()
def dseg(p, u, v):
    ax, ay = v[0] - u[0], v[1] - u[1]; t = max(0, min(1, ((p[0] - u[0]) * ax + (p[1] - u[1]) * ay) / (ax * ax + ay * ay or 1e-9))); return math.hypot(u[0] + t * ax - p[0], u[1] + t * ay - p[1])
J = {}; good = 0; todo = ['stance'] + (only or list(POSES[fid]))
for p in todo:
    os.environ['POSE'] = f'style:{fid}:{p}'; arm = sf.build('girl.glb', paint=False); bad = pc.judge(pc.measure(arm)); bpy.context.view_layer.update()
    W = lambda n, e='head': pr(arm.matrix_world @ getattr(arm.pose.bones['J_Bip_' + n], e)); J[p] = {n: W(n) for n in names}; J[p]['top'] = W('C_Head', 'tail'); J[p]['Lh'] = W('L_Hand', 'tail'); J[p]['Rh'] = W('R_Hand', 'tail')
    c = [(J[p]['C_Head'][i] + J[p]['top'][i]) / 2 for i in (0, 1)]; r = math.dist(J[p]['C_Head'], J[p]['top']); f = {S: round(min(dseg(c, J[p][f'{S}_UpperArm'], J[p][f'{S}_LowerArm']), dseg(c, J[p][f'{S}_LowerArm'], J[p][f'{S}_Hand'])) / r, 2) for S in 'LR'}
    if p == 'stance': continue
    ok = not bad and min(f.values()) >= 1; good += ok
    if not ok: print('FAIL', fid, p, 'arm to face', f, bad or 'joints ok', flush=True)
print(f'POSE GATE {fid}: {good} of {len(todo) - 1} PASS'); os.makedirs(out, exist_ok=True); json.dump(J, open(f'{out}/{fid}_joints.json', 'w'))
