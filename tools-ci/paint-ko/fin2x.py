"""Double-size fighter pictures from the kept 1600 px Pigment paintings. Same steps as the shipped 200 px ones (finish_moves.py colour shift, lift,
outline; make_moves_js edge tint; sprite_color grade), only reduced to 400 px instead of 200. Usage: fin2x.py <fid> <raw dir> <out dir> [poses]
Writes <out>/<fid>_<pose>.png. TURN pictures (rising kicks painted upright) are turned by place2x.py."""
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
poses = want or sorted(os.path.basename(f)[len(fid) + 1:-4] for f in glob.glob(f'{raw}/{fid}_*.png'))
for p in poses:
    if os.path.exists(f'{out}/{fid}_{p}.png') and not want: continue
    f = outline(brighten(load(p), s_l, c_s)); f = f.crop(f.getbbox()); w, h = max(1, round(f.width * k)), max(1, round(f.height * k))
    im = ns['trim'](f.resize((w * 2, h * 2), Image.LANCZOS), ns['TRIM'][200] * 2, sid in ns['DOTTED']); b = io.BytesIO(); im.save(b, 'PNG')
    b = base64.b64decode(sc['grade']((sid, base64.b64encode(b.getvalue()).decode()))); open(f'{out}/{fid}_{p}.png', 'wb').write(b)
print('done', fid, len(poses))
