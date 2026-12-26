"""KO floor and win pictures at 400, 200 and 120 px from the Pigment paintings, finished exactly like the shipped ones; koFloor is turned onto the floor.
Was fin2x.py: Same steps as the shipped 200 px ones (finish_moves.py colour shift, lift,
outline; make_moves_js edge tint; sprite_color grade), only reduced to 400 px instead of 200. Usage: fin2x.py <fid> <raw dir> <out dir> [poses]
Writes <out>/<fid>_<pose>_<size>.png and ko_<fid>.json (w, h, ax, ay). TURN pictures (rising kicks painted upright) are turned by place2x.py."""
import os, sys
fid, raw, out = sys.argv[1:4]; want = sys.argv[4:]; G = '/home/user/shape-up/game'
M7 = 'stance lightWind lightHit specWind specHit def superWind superHit walk0 walk1 walk2 walk3 block jumpUp jumpDown hit'.split()
src = open('finish_moves.py').read(); cut = src.index("graded = {p: load(p)"); sys.argv = ['x', fid, raw]; os.environ['OUTD'] = out; os.environ['POSES'] = ' '.join(M7); exec(src[:cut])
import base64, io, glob
mj = open(f'{G}/tools/make_moves_js.py').read(); ns = {'__file__': f'{G}/tools/make_moves_js.py'}; exec(mj[:mj.index("out = ['// generated")], ns)
sc = {'__name__': 'sc'}; t = open(f'{G}/tools/sprite_color.py').read(); a = "'WEBP', quality=88)"; assert t.count(a) == 1; exec(t.replace(a, "'PNG')"), sc)
sid = SIM = {'nocturne': 'swirl'}.get(fid, fid)
# the lift is fitted on the 16 approved poses, one at a time (memory)
mets = {}
low = {}
for p in M7:
    g = load(p); mets[p] = lc(g)
    if not low or mets[p][0] < mets[low['L'][0]][0]: low['L'] = (p, g)
    if 'C' not in low or mets[p][1] < mets[low['C'][0]][1]: low['C'] = (p, g)
    if p == 'stance': stance = g
Lt, Ct = L0 + LIFT_L, max(C0, MIN_ACCENT_C) + LIFT_C; s_l, c_s = 1.0, 1.0
for _ in range(8):
    Lb = lc(brighten(low['L'][1], s_l, c_s))[0]; s_l = min(1.0, s_l * (100 - Lt) / max(1e-3, 100 - Lb))
    Cb = lc(brighten(low['C'][1], s_l, c_s))[1]; c_s = max(1.0, c_s * Ct / max(1e-3, Cb))
o = outline(brighten(stance, s_l, c_s)); k = STANCE_H / o.crop(o.getbbox()).height; print(fid, 'lift', round(s_l, 3), round(c_s, 3), 'scale', round(k, 4), flush=True)
import json, ko_poses as kp
R = {}
for p in want or ('koFloor', 'win'):
    a = outline(brighten(load(p), s_l, c_s)); bb = a.getbbox(); f = a.crop(bb); R[p] = {}
    J = json.load(open(f'mv/{fid}/{p}/body/joints_three_quarter.json')); hx, hy = J['J_Bip_C_Hips.h'][0] + 32, J['J_Bip_C_Hips.h'][1] + 20
    for h in (400, 200, 120):
        kk = k * h / 200
        if h == 400: w2, h2 = (max(1, round(v * k)) * 2 for v in f.size)
        else: w2, h2 = (max(1, round(v * kk)) for v in f.size)
        im = ns['trim'](f.resize((w2, h2), Image.LANCZOS), {400: ns['TRIM'][200] * 2, 200: ns['TRIM'][200], 120: ns['TRIM'][120]}[h], sid in ns['DOTTED']); b = io.BytesIO(); im.save(b, 'PNG')
        im = Image.open(io.BytesIO(base64.b64decode(sc['grade']((sid, base64.b64encode(b.getvalue()).decode()))))).convert('RGBA')
        if p == 'koFloor':
            # lying on the back: quarter turn, no pixel is resampled. Anchor = middle of the body on the floor line under the back (BACK raw px behind the hips)
            im = im.transpose(Image.ROTATE_90); ax, ay = (hy - bb[1]) * kk, im.height - 1 - (hx - kp.D[(fid, p)].get('back', 125) - bb[0]) * kk
        else:
            al = np.asarray(im)[:, :, 3] > 128; foot = np.nonzero(al.any(1))[0].max(); xs = np.nonzero(al[max(0, int(foot - FOOT_ROWS * im.height)):foot + 1])[1]; ax, ay = (np.percentile(xs, 2) + np.percentile(xs, 98)) / 2, foot
        im.save(f'{out}/{fid}_{p}_{h}.png'); R[p][str(h)] = dict(w=im.width, h=im.height, ax=int(round(ax)), ay=int(round(ay)))
    for a in ('w', 'h', 'ax', 'ay'): R[p]['400'][a] = 2 * R[p]['200'][a] if a in ('ax', 'ay') else R[p]['400'][a]
json.dump(R, open(f'{out}/ko_{fid}.json', 'w'), indent=1); print(R)
