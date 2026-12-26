"""Blockout poses for the new specials and supers of Nocturne, Namiko and Wail (no painted frames yet).
Order of the numbers: lean, drop, near thigh, near knee, far thigh, far knee, near upper arm, near elbow, far upper arm, far elbow, head, weapon.
Per move: Wind (tell), Swing (on the way), Hit (active), Rec (home); Out = the answer of a stance move.
Usage: poses_nnw.py RIG_DIR OUT_DIR   (RIG_DIR = render-kit files with swirl_fighter.py, pose_check.py, girl.glb)"""
import json, math, os, sys
POSES = {
 'swirl': {
  # Falling Moon: scoops low behind, throws the moon up and over, front knee floats up with it
  'sp2Wind': [26,26,58,88,-20,60,-66,20,40,90,4,0], 'sp2Swing': [6,12,40,50,-24,20,48,35,-10,60,0,0], 'sp2Hit': [-20,0,74,96,-8,4,178,6,-14,50,-14,0], 'sp2Rec': [-4,6,30,34,-18,14,140,95,10,90,-4,0],
  # Cypress Flame: brush planted on the floor ahead, then the whole body follows it straight up
  'rise2Wind': [38,34,84,112,8,122,34,10,-20,70,6,0], 'rise2Swing': [22,24,66,72,-10,70,60,20,-20,60,4,0], 'rise2Hit': [-12,0,14,4,-16,4,176,4,150,30,-12,0], 'rise2Rec': [2,8,24,26,-16,16,120,80,60,90,0,0],
  # Whirl Away: coils tight, then is blown backwards, arms and feet trailing in front
  'back2Wind': [18,18,40,56,-14,40,60,135,50,130,4,0], 'back2Hit': [24,4,58,14,34,26,86,8,70,16,2,0], 'back2Rec': [8,14,36,44,-18,26,60,80,30,100,4,0],
  # Crescent Stroke: both arms far behind, one half-moon at chest height out of a deep lunge
  'sup1Wind': [-16,14,44,30,-22,34,-78,8,60,90,-6,0], 'sup1Swing': [10,20,60,54,-26,14,10,12,10,80,2,0], 'sup1Hit': [40,24,64,60,-27,4,56,4,-78,8,6,0], 'sup1Rec': [16,16,54,48,-24,10,128,70,-30,40,4,0],
  # Endless Night: gathers the dark low, opens to the sky with head back, then pulls it shut
  'sup3Wind': [30,28,60,92,-14,72,30,90,20,100,6,0], 'sup3Swing': [4,10,32,34,-20,16,110,40,100,50,-2,0], 'sup3Hit': [-26,2,20,16,-20,12,176,6,162,10,-22,0], 'sup3Rec': [24,20,48,52,-24,20,60,70,45,80,6,0]},
 'wave': {
  # Breaker Kick: tucks at the top of the jump, leg swings up, heel crashes down in front
  'sp2Wind': [-10,0,84,112,46,104,150,40,130,50,-6,0], 'sp2Swing': [-16,0,118,16,10,70,120,30,100,40,-8,0], 'sp2Hit': [22,0,66,2,-10,96,-20,40,-30,50,10,0], 'sp2Rec': [26,30,66,98,-12,84,30,50,10,60,10,0],
  # Foam Burst: from the floor into a spin, one knee high, sleeves thrown to the top
  'rise2Wind': [30,34,80,120,-8,96,-20,50,-30,60,8,0], 'rise2Swing': [6,12,60,70,-16,30,90,60,70,70,2,0], 'rise2Hit': [-12,0,96,118,-10,2,178,4,166,12,-12,0], 'rise2Rec': [16,20,50,72,-20,46,80,70,60,70,8,0],
  # Rip Current: throws both claws far out, then sits back and drags them to the hip
  'back2Wind': [-6,16,36,50,-20,36,150,50,130,60,-4,0], 'back2Swing': [48,20,62,48,-27,4,46,2,34,8,8,0], 'back2Hit': [-16,24,66,24,2,82,-22,100,-26,104,-8,0], 'back2Rec': [4,20,46,56,-14,50,30,90,20,90,2,0],
  # Twin Crest: running dive, one claw high, one claw low
  'sup1Wind': [-10,18,40,56,-20,44,-50,70,-40,80,-4,0], 'sup1Swing': [22,8,88,92,-24,20,40,60,-30,60,6,0], 'sup1Hit': [52,14,66,58,-27,2,84,8,20,6,10,0], 'sup1Rec': [26,24,56,76,-26,34,40,50,20,60,10,0],
  # Mountain Of Water: sinks into a wide stance, lifts the sea over her head, throws the whole body after it
  'sup3Wind': [20,34,78,92,-20,80,24,20,14,24,8,0], 'sup3Swing': [-20,8,32,24,-24,20,176,16,164,24,-16,0], 'sup3Hit': [53,28,66,60,-27,6,52,6,36,10,12,0], 'sup3Rec': [28,30,64,88,-24,60,20,50,4,60,10,0]},
 'howl': {
  # Bridge Kick: knee pulled to the chest, straight leg out, torso falls away like someone leaning off a railing
  'sp2Wind': [-6,2,106,128,-6,10,120,120,110,120,-4,0], 'sp2Hit': [-34,0,82,0,-14,4,110,110,60,60,-14,0], 'sp2Rec': [4,8,44,50,-14,14,100,100,90,110,0,0],
  # Hollow Cry: folds round the breath, then arches right back with the hands on the cheeks
  'rise2Wind': [34,26,58,88,-10,70,60,140,50,140,8,0], 'rise2Swing': [4,10,30,36,-16,22,110,130,105,130,-4,0], 'rise2Hit': [-32,8,30,44,-22,30,132,132,128,132,-26,0], 'rise2Rec': [2,8,20,24,-14,14,120,120,110,125,-2,0],
  # Swallowed Echo: chest hollow, arms wide open round the hole; then everything goes out forward
  'back2Wind': [-14,8,22,26,-20,18,80,70,70,70,-8,0], 'back2Hit': [18,16,42,54,-20,34,70,50,70,50,4,0], 'back2Out': [54,16,56,44,-27,6,-60,10,-66,10,14,0], 'back2Rec': [10,10,28,30,-18,16,60,90,50,100,2,0],
  # Silent Scream: small, bowed, hands over the ears; then the scream throws the body open
  'sup1Wind': [12,14,34,46,-12,36,120,130,110,130,6,0], 'sup1Hit': [36,28,58,92,-6,80,116,140,112,140,16,0], 'sup1Out': [-28,4,38,18,-27,8,130,8,20,4,-24,0], 'sup1Rec': [6,8,22,20,-16,10,70,90,40,90,2,0],
  # Blood Red Sky: curled up tight, then stands wide open and the wind takes the arms
  'sup3Wind': [38,34,66,110,-4,98,70,140,60,140,10,0], 'sup3Swing': [8,14,40,44,-22,24,60,60,50,60,2,0], 'sup3Hit': [-24,6,40,20,-27,10,100,4,100,4,-22,0], 'sup3Rec': [8,10,28,26,-20,12,60,70,40,80,4,0]},
}
# 3D-only arm changes: (upper, elbow, splay out to the side)
FIX = {
 ('howl','sup1Hit'): {'R': (64, 142, 14)}, ('howl','sup1Out'): {'L': (110, 4, 50), 'R': (60, 4, 66)},
 ('howl','back2Hit'): {'L': (72, 44, 62), 'R': (72, 44, 62)}, ('howl','back2Wind'): {'L': (80, 40, 50), 'R': (80, 40, 50)}, ('howl','sup3Hit'): {'L': (100, 4, 72), 'R': (100, 4, 72)}, ('howl','sup3Swing'): {'L': (60, 40, 50), 'R': (60, 40, 50)},
}
# drawn height over the floor while in the air, game units
AIR = {('wave','sp2Wind'): 40, ('wave','sp2Swing'): 46, ('wave','sp2Hit'): 22}
FID = {'swirl': 'nocturne', 'wave': 'wave', 'howl': 'howl'}
NAMES = {'swirl': ['Falling Moon','Cypress Flame','Whirl Away','Crescent Stroke','Endless Night'], 'wave': ['Breaker Kick','Foam Burst','Rip Current','Twin Crest','Mountain Of Water'], 'howl': ['Bridge Kick','Hollow Cry','Swallowed Echo','Silent Scream','Blood Red Sky']}
COL = {'swirl': ((52,96,158),(236,196,96)), 'wave': ((52,120,150),(226,232,226)), 'howl': ((58,62,70),(214,120,46))}
# poses with one foot off the floor on purpose; in all others both feet are planted (the knees are solved for it)
LIFT = {'swirl.sp2Hit', 'swirl.back2Hit', 'wave.sp2Wind', 'wave.sp2Swing', 'wave.sp2Hit', 'wave.rise2Hit', 'howl.sp2Wind', 'howl.sp2Hit'}
def plant(v):
    """bend the far knee (or straighten the near one) until both ankles stand at one height"""
    c = lambda a: math.cos(math.radians(a)); nt, nk, ft, fk = v[2:6]; q = c(nt) + c(nt - nk) - c(max(ft, -27)); v = list(v)
    if q <= 1: v[5] = round(ft + math.degrees(math.acos(max(-.5, q))), 1)
    if q > 1 or v[5] < 4:
        v[5] = 4; q = max(-1, min(1, c(max(ft, -27)) + c(ft - 4) - c(nt))); v[3] = round(nt + math.degrees(math.acos(q)) * (1 if nk > nt or nt - math.degrees(math.acos(q)) < 0 else -1), 1)
    return v
def main(rig, out):
    rig, out = os.path.abspath(rig), os.path.abspath(out); os.makedirs(out, exist_ok=True); sys.path.insert(0, rig); os.chdir(rig); sys.argv = sys.argv[:1]
    S = json.load(open('style_poses.json'))
    for f, d in POSES.items():
        for p in d: d[p] = d[p] if f'{f}.{p}' in LIFT else plant(d[p])
        S[f].update(d)
    json.dump(S, open('style_poses.json', 'w'), indent=1)
    import bpy, contextlib, io
    import swirl_fighter as sf, pose_check as pc
    from PIL import Image, ImageDraw, ImageFont
    sf.MOVE_ARM_FIX.update({(FID[f], p): v for (f, p), v in FIX.items()})
    a = math.radians(sf.CONFIG['VIEWS']['three_quarter']); dx, dy = -math.sin(a), -math.cos(a); right = (-dy, dx)
    res = {}; pics = {}; total = bad_n = 0
    def get(f, p):
        nonlocal total, bad_n
        os.environ['POSE'] = f'style:{FID[f]}:{p}'
        for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
        with contextlib.redirect_stdout(io.StringIO()): arm = sf.build('girl.glb', paint=False); m = pc.measure(arm)
        bad = pc.judge(m); total += 1; bad_n += bool(bad); res[f'{f}.{p}'] = bad
        if bad: print('FAIL', f, p, '; '.join(bad))
        bpy.context.view_layer.update(); mw = arm.matrix_world; P = {}
        for b in arm.pose.bones:
            v = mw @ b.head; P[b.name] = (v.x * right[0] + v.y * right[1], v.z, v.x * dx + v.y * dy)
        return P
    ref = get('swirl', 'stance'); fl = min(ref[f'J_Bip_{s}_ToeBase'][1] for s in 'LR'); U = 110 / (ref['J_Bip_C_Head'][1] - fl + .16)
    B = lambda n: ('J_Bip_C_' if n in ('Hips','Spine','Chest','UpperChest','Neck','Head') else 'J_Bip_') + n
    def draw(f, p):
        P = get(f, p); k = 1.7; W, H = 400, 330; im = Image.new('RGBA', (W, H)); D = ImageDraw.Draw(im); g = lambda n: P[B(n)]
        z0 = min(g(f'{s}_{q}')[1] for s in 'LR' for q in ('ToeBase','Foot')); x0 = g('Hips')[0]; air = AIR.get((f, p), 0)
        T = lambda q: (130 + (q[0] - x0) * U * k, H - 34 - ((q[1] - z0) * U + air) * k)
        c, c2 = COL[f]; segs = []
        for s in 'LR':
            for x, y, r in (('UpperLeg','LowerLeg',9), ('LowerLeg','Foot',7), ('Foot','ToeBase',5.5), ('UpperArm','LowerArm',6), ('LowerArm','Hand',5)): segs.append((f'{s}_{x}', f'{s}_{y}', r, s))
        segs += [('Hips','Chest',13,'C'), ('Chest','Neck',14,'C'), ('Neck','Head',5,'C'), ('L_UpperLeg','R_UpperLeg',10,'C'), ('L_UpperArm','R_UpperArm',8,'C')]
        for x, y, r, s in sorted(segs, key=lambda q: -(g(q[0])[2] + g(q[1])[2]) if q[3] != 'C' else -(2 * g('Chest')[2])):
            q, w = T(g(x)), T(g(y)); base = c if s != 'R' else tuple(int(v * .62) for v in c)
            for e, col in ((2.4, (24, 26, 34)), (0, base), (-.45 * r, tuple(min(255, int(v * 1.25 + 14)) for v in base))):
                R = (r + e) * k * .62; o = (-.18 * r * k * .6 if e < 0 else 0); a_, b_ = (q[0] + o, q[1] + o), (w[0] + o, w[1] + o); D.line([a_, b_], fill=col, width=max(1, int(2 * R)))
                for t in (a_, b_): D.ellipse([t[0] - R, t[1] - R, t[0] + R, t[1] + R], fill=col)
        h = T((g('Head')[0], g('Head')[1] + .09, 0)); R = 15 * k * .75; D.ellipse([h[0] - R - 2, h[1] - R - 2, h[0] + R + 2, h[1] + R + 2], fill=(24, 26, 34)); D.ellipse([h[0] - R, h[1] - R, h[0] + R, h[1] + R], fill=c2)
        for s in 'LR': q = T(g(s + '_Hand')); R = 6 * k * .7; D.ellipse([q[0] - R, q[1] - R, q[0] + R, q[1] + R], fill=c2 if s == 'L' else tuple(int(v * .7) for v in c2))
        return im, dict(hand=[((g(s + '_Hand')[0] - x0) * U, (g(s + '_Hand')[1] - z0) * U + air) for s in 'LR'], foot=[((g(s + '_Foot')[0] - x0) * U, (g(s + '_Foot')[1] - z0) * U + air) for s in 'LR'])
    F = ImageFont.load_default(22); reach = {}
    for f, d in POSES.items():
        M = ['sp2', 'rise2', 'back2', 'sup1', 'sup3']; sh = Image.new('RGB', (400 * 4, 356 * 5), (250, 248, 240)); D = ImageDraw.Draw(sh)
        for r, m in enumerate(M):
            for c, p in enumerate([p for p in d if p.startswith(m)]): im, reach[f'{f}.{p}'] = draw(f, p); im.save(f'{out}/cut-{f}.{p}.png'); D.line([(400 * c, 356 * r + 328), (400 * c + 390, 356 * r + 328)], fill=(150, 150, 150), width=2); sh.paste(im, (400 * c, 356 * r + 26), im); D.text((400 * c + 10, 356 * r + 4), f'{NAMES[f][r]}: {p[len(m):]}', font=F, fill=(20, 20, 20))
        sh.save(f'{out}/poses-{f}.png')
    json.dump(res, open(f'{out}/pose_check.json', 'w'), indent=1); json.dump(reach, open(f'{out}/reach.json', 'w')); slip = [(n, round(abs(v['foot'][0][1] - v['foot'][1][1]), 1)) for n, v in reach.items() if n not in LIFT and abs(v['foot'][0][1] - v['foot'][1][1]) > 5]; print('FEET NOT LEVEL:', slip or 'none'); print(f'POSE GATE: {total - 1 - bad_n} of {total - 1} PASS')
main(*sys.argv[1:3])
