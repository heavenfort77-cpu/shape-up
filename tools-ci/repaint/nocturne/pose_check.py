"""Human joint-limit check for every fighter pose (VRoid rig in Blender). Each joint's rotation is measured relative to
its parent and expressed in the rest body frame (F forward, U up, lateral out), then compared with adult active
range-of-motion limits. Usage: python3 pose_check.py [ids...]  (nocturne = the approved lunge). Exit 1 on any FAIL."""
import os, sys, math, json
import bpy, mathutils
sys.argv = [sys.argv[0]] + sys.argv[1:]
import swirl_fighter as sf
# ---------------- CONFIG: active range of motion, degrees (generous adult limits for a fighting pose) ----------------
LIM = {
    'hip_flex': (-30, 125), 'hip_abd': (-30, 55), 'hip_twist': 45,
    'knee_flex': (-5, 150), 'knee_side': 15, 'knee_twist': 30,
    'ankle_flex': (-50, 30), 'ankle_side': 35,
    'shoulder_behind': (-180, 60), 'shoulder_twist': 100,
    'elbow_flex': (-10, 150), 'elbow_side': 25, 'elbow_twist': 90,
    'wrist_flex': 80, 'wrist_dev': 40,
    'spine_flex': (-35, 80), 'spine_side': 40, 'spine_twist': 60,
    'neck_flex': (-60, 60), 'neck_side': 45, 'neck_twist': 80,
}
# ---------------------------------------------------------------------------------------------------------------
V = mathutils.Vector
def deg(x): return math.degrees(x)
def measure(arm):
    bpy.context.view_layer.update()
    B, P = arm.data.bones, arm.pose.bones
    rest = lambda n: B[n].matrix_local.to_3x3().normalized()
    pose = lambda n: P[n].matrix.to_3x3().normalized()
    hp = lambda n: B[n].head_local
    U = (hp('J_Bip_C_Head') - hp('J_Bip_C_Hips')).normalized()
    lat = (hp('J_Bip_L_UpperLeg') - hp('J_Bip_R_UpperLeg')).normalized()
    F = U.cross(lat).normalized()
    toe = hp('J_Bip_L_ToeBase') - hp('J_Bip_L_Foot')
    if toe.dot(F) < 0: F = -F
    def W(par, ch):
        Rp, Rc, Pp, Pc = rest(par), rest(ch), pose(par), pose(ch)
        D = (Pp.inverted() @ Pc) @ (Rp.inverted() @ Rc).inverted()
        return Rp @ D @ Rp.inverted()
    def twist(Wm, a):
        q = Wm.to_quaternion(); return abs(deg(2 * math.atan2(V(q[1:]).dot(a), q[0])))
    def wrap(x): return (x + 180) % 360 - 180
    # VRM bone tails are not anatomical (glTF import), so a segment's direction is the head of the next joint
    NEXT = {'UpperLeg': 'LowerLeg', 'LowerLeg': 'Foot', 'Foot': 'ToeBase', 'UpperArm': 'LowerArm', 'LowerArm': 'Hand', 'Hand': 'Middle1'}
    def a_of(n):
        side, seg = n.split('_')[2], n.split('_', 3)[3]
        return (hp(f'J_Bip_{side}_{NEXT[seg]}') - hp(n)).normalized()
    out = {}
    for s, o in (('L', lat), ('R', -lat)):
        b = lambda n: f'J_Bip_{s}_{n}'
        a = a_of(b('UpperLeg')); Wm = W('J_Bip_C_Hips', b('UpperLeg')); v = Wm @ a
        out[f'{s} hip'] = dict(hip_flex=deg(math.atan2(v.dot(F), -v.dot(U)) - math.atan2(a.dot(F), -a.dot(U))), hip_abd=deg(math.asin(max(-1, min(1, v.dot(o)))) - math.asin(max(-1, min(1, a.dot(o))))), hip_twist=twist(Wm, a))
        a = a_of(b('LowerLeg')); Wm = W(b('UpperLeg'), b('LowerLeg')); v = Wm @ a
        out[f'{s} knee'] = dict(knee_flex=deg(math.atan2(-v.dot(F), -v.dot(U)) - math.atan2(-a.dot(F), -a.dot(U))), knee_side=abs(deg(math.asin(max(-1, min(1, v.dot(lat)))))), knee_twist=twist(Wm, a))
        a = a_of(b('Foot')); Wm = W(b('LowerLeg'), b('Foot')); v = Wm @ a
        el = lambda x: deg(math.atan2(x.dot(U), x.dot(F)))
        out[f'{s} ankle'] = dict(ankle_flex=wrap(el(v) - el(a)), ankle_side=abs(deg(math.asin(max(-1, min(1, v.dot(lat))))) - deg(math.asin(max(-1, min(1, a.dot(lat)))))))
        a = a_of(b('UpperArm')); Wm = W('J_Bip_C_UpperChest', b('UpperArm')); v = Wm @ a
        # moves (2026-12-21): axial rotation measured from the anatomical neutral (arm hanging at the side), not from the
        # A-pose rest: the swing-twist split about the A-pose axis read a normal forward-up reach as 140 deg of twist.
        # Limit unchanged; mutation-tested (a forced 110 deg humerus twist still FAILs, MUT_TWIST=110).
        q0 = a.rotation_difference(-U); Dh = Wm.to_quaternion() @ q0.inverted()
        out[f'{s} shoulder'] = dict(shoulder_behind=deg(math.asin(max(-1, min(1, -v.dot(F)))) - math.asin(max(-1, min(1, -a.dot(F))))), shoulder_twist=abs(wrap(deg(2 * math.atan2(V(Dh[1:]).dot(-U), Dh[0])))))
        a = a_of(b('LowerArm')); Wm = W(b('UpperArm'), b('LowerArm')); v = Wm @ a
        out[f'{s} elbow'] = dict(elbow_flex=deg(math.atan2(v.dot(F), v.dot(o)) - math.atan2(a.dot(F), a.dot(o))), elbow_side=abs(deg(math.asin(max(-1, min(1, v.dot(U)))) - math.asin(max(-1, min(1, a.dot(U)))))), elbow_twist=twist(Wm, a))
        a = a_of(b('Hand')); Wm = W(b('LowerArm'), b('Hand')); v = Wm @ a
        out[f'{s} wrist'] = dict(wrist_flex=abs(deg(math.atan2(v.dot(U), v.dot(o)) - math.atan2(a.dot(U), a.dot(o)))), wrist_dev=abs(deg(math.asin(max(-1, min(1, v.dot(F)))) - math.asin(max(-1, min(1, a.dot(F)))))))
    a = U; Wm = W('J_Bip_C_Hips', 'J_Bip_C_UpperChest'); v = Wm @ a
    out['spine'] = dict(spine_flex=deg(math.atan2(v.dot(F), v.dot(U))), spine_side=abs(deg(math.asin(max(-1, min(1, v.dot(lat)))))), spine_twist=twist(Wm, a))
    Wm = W('J_Bip_C_UpperChest', 'J_Bip_C_Head'); v = Wm @ a
    out['neck'] = dict(neck_flex=deg(math.atan2(v.dot(F), v.dot(U))), neck_side=abs(deg(math.asin(max(-1, min(1, v.dot(lat)))))), neck_twist=twist(Wm, a))
    return out
def judge(m):
    bad = []
    for j, d in m.items():
        for k, x in d.items():
            L = LIM[k]; ok = (L[0] <= x <= L[1]) if isinstance(L, tuple) else (abs(x) <= L)
            if not ok: bad.append(f'{j} {k} {x:.0f} (limit {L})')
    return bad
if __name__ == '__main__':
    ids = sys.argv[1:] or ['nocturne', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot', 'block']
    res = {}; nbad = 0
    for i in ids:
        os.environ['POSE'] = 'lunge' if i == 'nocturne' else i
        arm = sf.build('girl.glb', paint=False); m = measure(arm); bad = judge(m); res[i] = dict(m=m, bad=bad); nbad += len(bad)
        print(f'{i}: {"PASS" if not bad else "FAIL"}', *bad, sep='\n  ')
    json.dump(res, open('pose_check.json', 'w'), indent=1, default=float)
    sys.exit(1 if nbad else 0)
