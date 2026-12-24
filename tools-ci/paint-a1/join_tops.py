"""Joins the missing prop tops to the approved pictures. The tops were painted from the same scene with the camera raised (<fid>_<pose>_top.png, 1600 px).
Finishes that painting like the others (same colour shift, lift and scale), finds its place by the outline and colours it shares with the approved
picture, and takes only the prop above a seam from it; every approved pixel below the seam stays as it is. Usage: join_tops.py <raw dir> <out dir> <fid> <pose ...>"""
import json, os, subprocess, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
RAW, OUT, F, *P = sys.argv[1:]; M = '/mnt/project-files/art-study/fighters/roster/moves'; S = {'nocturne': 'swirl'}.get(F, F)
A = json.load(open(f'{M}/anchors.json'))[S]; M7 = 'stance lightWind lightHit specWind specHit def superWind superHit walk0 walk1 walk2 walk3 block jumpUp jumpDown hit'
T = f'{OUT}/fin_{F}'; os.makedirs(T, exist_ok=True); W = f'{OUT}/raw_{F}'; os.makedirs(W, exist_ok=True)
for p in M7.split():
    if not os.path.exists(f'{W}/{F}_{p}.png'): os.symlink(os.path.abspath(f'raw_a1/{F}_{p}.png'), f'{W}/{F}_{p}.png')
for p in P:
    if os.path.lexists(f'{W}/{F}_{p}_top.png'): os.remove(f'{W}/{F}_{p}_top.png')
    os.symlink(os.path.abspath(f'{RAW}/{F}_{p}_top.png'), f'{W}/{F}_{p}_top.png')
r = subprocess.run([sys.executable, 'finish_moves.py', F, W], env={**os.environ, 'OUTD': T, 'POSES': M7 + ' ' + ' '.join(p + '_top' for p in P), 'LIFT_POSES': M7}, capture_output=True, text=True); assert r.returncode == 0, r.stderr[-600:]
R = {}
for p in P:
    R[p] = {}
    for h in ('200', '120'):
        k = int(h) / 200; o = np.array(Image.open(f'{M}/{F}_{p}_{h}.png').convert('RGBA')); n = np.array(Image.open(f'{T}/{F}_{p}_top_{h}.png').convert('RGBA'))
        z = lambda q: np.dstack([q[..., :3].astype(float) * (q[..., 3:] > 100), (q[..., 3] > 100) * 255.])
        # place: old (0, 0) = new (up, dx); compared on the upper 60 % of the approved picture, without its first rows (the cut)
        H = int(o.shape[0] * .6); y0 = round(10 * k); best = None; pad = round(60 * k); nz = np.pad(z(n), ((0, pad), (pad, pad), (0, 0))); oz = z(o)[y0:H]
        def cost(u, d): 
            q = nz[u + y0:u + H, d + pad:d + pad + o.shape[1]]; return 1e9 if q.shape != oz.shape else np.abs(q - oz).mean()
        c = [(cost(u, d), u, d) for u in range(0, round(90 * k)) for d in range(-pad, pad)]; e, up, dx = min(c)
        l = max(0, dx); b = np.zeros((o.shape[0] + up, max(l + o.shape[1], n.shape[1] - dx + l), 4), np.uint8); b[up:, l:l + o.shape[1]] = o; N = np.zeros_like(b)
        # new picture on the same grid: column j of new sits at j - dx + l
        for j in range(n.shape[1]):
            t = j - dx + l
            if 0 <= t < b.shape[1]: m = min(n.shape[0], b.shape[0]); N[:m, t] = n[:m, j]
        # only what hangs together with the part above the cut, down to a few rows under it
        seam = up + round(6 * k); keep = np.zeros(b.shape[:2], bool); keep[:up] = N[:up, :, 3] > 0
        band = np.zeros_like(keep); band[:seam] = N[:seam, :, 3] > 0; lab, cnt = nd.label(band, np.ones((3, 3))); ids = set(np.unique(lab[max(0, up - 1)])) - {0}; keep |= np.isin(lab, list(ids)) & band
        b[keep] = N[keep]
        im = Image.fromarray(b); bb = im.getchannel('A').getbbox(); im = im.crop((bb[0], bb[1], bb[2], b.shape[0])); im.save(f'{OUT}/{F}_{p}_{h}.png')
        an = dict(A[p][h]); an.update(w=im.width, h=im.height, ax=an['ax'] + l - bb[0], ay=an['ay'] + up - bb[1]); R[p][h] = an
        print(F, p, h, f'up {up} side {dx} colour gap {e:.1f}', an)
json.dump(R, open(f'{OUT}/top_{S}.json', 'w'), indent=1)
