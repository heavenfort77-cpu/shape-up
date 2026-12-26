"""Shaded blockouts of the new poses in their costumes, with each move's attack picture (warning, then painted preview) at the hit position. Usage: draw_new.py JOINTS_DIR PREVIEW_DIR META OUT"""
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import ConvexHull
jd, pv, meta, out = sys.argv[1:5]; M = json.load(open(meta)); K = 2.0; CW, CH = 430, 400; SS = 2
MOV = {'mosaic': [('march', 'mosaic_march', 55, 60, 60, 90), ('snatch', 'mosaic_snatch', 48, 120, 118, 118), ('leaf', 'mosaic_leaf', 60, 7, 90, 14), ('fall', 'mosaic_fall', 75, 65, 100, 130), ('age', 'mosaic_age', 66, 62, 132, 132)],
       'dot': [('scatter', 'dot_step', -80, 34, 160, 44), ('drop', 'dot_drop', 60, 30, 70, 70), ('decoy', 'dot_decoy', 120, 55, 88, 88), ('spray', 'dot_spray', 85, 60, 120, 100), ('every', 'dot_every', 91, 68, 132, 136)]}
AIR = {'dropWind': 60, 'dropSwing': 48, 'dropHit': 24}
COL = {'mosaic': ((190, 142, 40), (120, 84, 22), (232, 190, 90)), 'dot': ((52, 116, 140), (28, 62, 84), (110, 170, 185))}; SK = (222, 178, 150)
def hull(P): P = np.array(P); return [tuple(P[i]) for i in ConvexHull(P).vertices]
def cap(a, b, ra, rb):
    n = np.linspace(0, 2 * math.pi, 14); return hull([(a[0] + ra * math.cos(t), a[1] + ra * math.sin(t)) for t in n] + [(b[0] + rb * math.cos(t), b[1] + rb * math.sin(t)) for t in n])
def fig(d, fid, p, J, st, ox, fy):
    sp = json.load(open(jd + f'/{fid}_joints.json')) if J is None else J; q = sp[p]; s0 = sp['stance']; fz = lambda t: min(t[k][1] for k in ('L_ToeBase', 'R_ToeBase', 'L_Foot', 'R_Foot'))
    u = 104 / (s0['top'][1] - min(s0['L_ToeBase'][1], s0['R_ToeBase'][1])); z0 = fz(q); hx = q['C_Hips'][0]; up = AIR.get(p, 0); T = lambda n: (ox + (q[n][0] - hx) * u * K * SS, fy - ((q[n][1] - z0) * u + up) * K * SS); k = K * SS; c, dk, lt = COL[fid]
    far = lambda a, b, r1, r2: d.polygon(cap(T(a), T(b), r1 * k, r2 * k), fill=dk)
    slv = (6, 10) if fid == 'mosaic' else (5, 4)
    d.polygon(cap(T('R_UpperArm'), T('R_LowerArm'), slv[0] * k, slv[0] * k), fill=dk); d.polygon(cap(T('R_LowerArm'), T('R_Hand'), slv[0] * k, slv[1] * k), fill=dk); d.polygon(cap(T('R_Hand'), T('Rh'), 3 * k, 2.5 * k), fill=SK)
    hip = T('C_Hips'); feet = [T(n) for n in ('L_Foot', 'R_Foot', 'L_ToeBase', 'R_ToeBase')]; kn = [T('L_LowerLeg'), T('R_LowerLeg')]
    for t in feet[2:]: d.ellipse([t[0] - 5 * k, t[1] - 3 * k, t[0] + 5 * k, t[1] + 2 * k], fill=(50, 40, 40))
    R = 13 if fid == 'mosaic' else 11; hem = 11 if fid == 'mosaic' else 15
    pts = [(hip[0] - R * k, hip[1]), (hip[0] + R * k, hip[1])] + [(x + s * r * k, y) for (x, y), r in zip(kn, (10, 10)) for s in (-1, 1)] + [(x + s * hem * k, min(y, fy - up * k) - 2 * k) for x, y in feet[:2] for s in (-1, 1)]
    h = hull(pts); d.polygon(h, fill=c); xs = [a for a, _ in h]; m = (min(xs) + max(xs)) / 2
    d.polygon(hull([hip, (hip[0] - R * k, hip[1])] + [a for a in h if a[0] < m]), fill=dk)
    if fid == 'dot': d.ellipse([hip[0] - 22 * k, hip[1] - 4 * k, hip[0] - 2 * k, hip[1] + 14 * k], fill=(150, 104, 150))
    for a in kn[:1]: d.line([hip, a, feet[0]], fill=lt, width=int(2 * k))
    ch, nk = T('C_Chest'), T('C_Neck'); W = 11 if fid == 'mosaic' else 8
    d.polygon(cap(hip, ch, (W + 1) * k, W * k), fill=c); d.polygon(cap(ch, nk, W * k, 7 * k), fill=c); d.line([hip, ch, nk], fill=lt, width=int(2 * k))
    hd = ((T('C_Head')[0] + T('top')[0]) / 2, (T('C_Head')[1] + T('top')[1]) / 2); r = 8.5 * k; d.ellipse([hd[0] - r, hd[1] - r, hd[0] + r, hd[1] + r], fill=SK)
    d.pieslice([hd[0] - r * 1.2, hd[1] - r * 1.2, hd[0] + r * 1.1, hd[1] + r * 1.2], 90, 330, fill=(90, 58, 34) if fid == 'mosaic' else (60, 48, 60))
    hw = 15 * k; d.ellipse([hd[0] - hw, hd[1] - 9 * k, hd[0] + hw, hd[1] - 4 * k], fill=lt if fid == 'dot' else dk); d.pieslice([hd[0] - 9 * k, hd[1] - 15 * k, hd[0] + 9 * k, hd[1] - 1 * k], 180, 360, fill=lt if fid == 'dot' else dk)
    d.polygon(cap(T('L_UpperArm'), T('L_LowerArm'), slv[0] * k, slv[0] * k), fill=lt); d.polygon(cap(T('L_LowerArm'), T('L_Hand'), slv[0] * k, slv[1] * k), fill=lt); d.polygon(cap(T('L_Hand'), T('Lh'), 3 * k, 2.5 * k), fill=SK)
    if fid == 'dot':
        H, e = np.array(T('Lh')), np.array(T('L_LowerArm')); v = H - e; v = v / np.hypot(*v)
        if p == 'dropWind': v = np.array([.35, .94])
        if p in ('dropHit', 'dropRec'): v = np.array([.45, .89])
        if p in ('scatterHit',): v = np.array([1, 0.])
        if p in ('decoyHit', 'decoyWind', 'decoySwing', 'decoyRec', 'sprayWind', 'dropWind', 'dropSwing', 'dropHit', 'dropRec', 'scatterWind', 'scatterSwing'): a, b = H - v * 12 * k, H + v * 34 * k; d.line([tuple(a), tuple(b)], fill=(120, 70, 50), width=int(2 * k)); n = np.array([-v[1], v[0]]); d.polygon([tuple(H + v * 6 * k + n * 5 * k), tuple(b), tuple(H + v * 6 * k - n * 5 * k)], fill=(226, 190, 110))
        else:
            b = H + v * 22 * k; d.line([tuple(H - v * 8 * k), tuple(b)], fill=(120, 70, 50), width=int(2 * k)); n = np.array([-v[1], v[0]]); arc = [tuple(b + v * 14 * k * math.sin(t) + n * 27 * k * math.cos(t)) for t in np.linspace(0, math.pi, 20)]; d.polygon(arc, fill=(226, 190, 110)); d.line(arc, fill=(180, 100, 70), width=int(1.5 * k))
W = Image.new('RGB', (CW * 4, CH * 5), (70, 84, 100))
for col, fid in enumerate(MOV):
    J = json.load(open(f'{jd}/{fid}_joints.json'))
    for i, (mv, pic, x, y, w, h) in enumerate(MOV[fid]):
        for j, ph in enumerate(('Wind', 'Hit')):
            c = Image.new('RGB', (CW * SS, CH * SS), (70, 84, 100) if fid == 'mosaic' else (92, 104, 84)); d = ImageDraw.Draw(c); fy = (CH - 26) * SS; d.rectangle([0, fy, CW * SS, CH * SS], fill=(44, 50, 58)); ox = (300 if mv == 'scatter' else 110) * SS; SUP = mv in ('fall', 'age', 'spray', 'every'); lay = Image.new('RGBA', c.size, (0, 0, 0, 0)); fig(ImageDraw.Draw(lay), fid, mv + ph, J, 0, ox, fy); lay = lay.resize((CW, CH), Image.LANCZOS); c = c.resize((CW, CH), Image.LANCZOS); (None if SUP else c.paste(lay, (0, 0), lay))
            f = 't' if j == 0 else '0'; m = M[f'{pic}_{f}']; a = Image.open(f'{pv}/{pic}_{f}.png').convert('RGBA'); a.putalpha(Image.open(f'{pv}/{pic}_{f}_mask.png').convert('L').resize(a.size)); aw, ah = m['W'] / m['u'] * w / m['w'] * K, m['H'] / m['u'] * h / m['h'] * K; a = a.resize((int(aw), int(ah)), Image.LANCZOS)
            c.paste(a, (int(ox / SS + x * K - aw / 2), int(CH - 26 - y * K - ah / 2)), a); (c.paste(lay, (0, 0), lay) if SUP else None); W.paste(c, ((col * 2 + j) * CW, i * CH))
W.save(out)
