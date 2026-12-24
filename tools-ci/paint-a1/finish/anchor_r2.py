"""R2: turn the airborne in-betweens (r2_air.json: degrees, lift in sim px, like the approved turned kicks) and place each new picture so the
body's middle (centre of the silhouette) sits half way between the two pictures around it. Usage: anchor_r2.py <finished dir> <sid ...>"""
import json, sys, numpy as np
from PIL import Image
D = sys.argv[1]; M = '/mnt/project-files/art-study/fighters/roster/moves'; B = json.load(open(f'{M}/anchors.json')); AIR = json.load(open('r2_air.json'))
from add_poses_r2 import CUTS
N = json.load(open('r2_poses.json')); f = lambda s: 'nocturne' if s == 'swirl' else s
def mid(im, an): a = np.asarray(im)[:, :, 3] > 128; return float(np.nonzero(a)[1].mean()) - an['ax']
for s in sys.argv[2:]:
    d = f'{D}/{f(s)}'; A = json.load(open(f'{d}/anchors.json')); R = {}
    for p in N[s]:
        a, b = [q if q in B[s] else 'superHit' for q in CUTS[p][:2]]; R[p] = {}
        for h in ('200', '120'):
            an = dict(A[s][p][h]); im = Image.open(f'{d}/{f(s)}_{p}_{h}.png').convert('RGBA')
            if s in AIR.get(p, {}):
                ang, lift = AIR[p][s]; al = np.asarray(im)[:, :, 3] > 128; k = B[s]['stance'][h]['h'] / 110
                # back foot = the opaque pixels of the lowest rows, left end
                xs = np.nonzero(al[-max(4, int(8 * k / 1.8)):].any(0))[0]; cx, cy = float(xs.min() + 8 * k / 1.8), an['ay']; pad = sum(im.size)
                big = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad)); big.paste(im, (pad, pad))
                r = big.rotate(ang, resample=Image.BICUBIC, center=(cx + pad, cy + pad)); l, t, rr, bt = r.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
                im = r.crop((l, t, rr, bt + round(lift * k))); an = {'w': im.width, 'h': im.height, 'ax': round(cx + pad - l), 'ay': im.height - 1}
            o = [mid(Image.open(f'{M}/{f(s)}_{q}_{h}.png').convert('RGBA'), B[s][q][h]) for q in (a, b)]
            was = mid(im, an); an['ax'] = round(an['ax'] + was - sum(o) / 2); R[p][h] = an; im.save(f'{D}/all/{f(s)}_{p}_{h}.png')
            if h == '200': print(s, p, f'middle {was:.0f} > {sum(o)/2:.0f} (between {o[0]:.0f} and {o[1]:.0f})', an)
    json.dump(R, open(f'{D}/all/r2_{s}.json', 'w'), indent=1)
