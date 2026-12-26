"""Puts each double-size picture on exactly twice the frame of its shipped 200 px picture (same anchor), found by comparing the two, and proves the match.
Rising kicks are turned like the shipped ones; props whose top was painted separately are joined. Usage: place2x.py <sid> ; writes fit/<sid>_<pose>.png + fit/<sid>.json"""
import json, os, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
sid = sys.argv[1]; F = {'swirl': 'nocturne'}.get(sid, sid); only = sys.argv[2:]; T = json.load(open('ship/t.json'))[sid]; os.makedirs('fit', exist_ok=True)
PM = lambda a: np.dstack([a[..., :3] * (a[..., 3:] / 255), a[..., 3:]]).astype(np.float32)
arr = lambda im: np.asarray(im.convert('RGBA')).astype(np.float32)
hi = lambda p: Image.open(f'hi/{F}_{p}.png').convert('RGBA')
# picture -> (source picture, turns to try)
TURN = {'constellation': (45, 'sweepHit'), 'wave': (40, 'sweepHit'), 'howl': (45, 'sweepHit'), 'grid': (30, 'heavyHit')}
HALF = {'grid': 15, 'constellation': 22.5, 'wave': 20, 'howl': 22.5}
def sources(p):
    if p == 'superHit' and os.path.exists(f'hi/{F}_superHit2.png'): return [('superHit2', 0), ('superHit', 0)]
    if p == 'riseHit': return [('riseHit', 0)] + ([(TURN[sid][1], TURN[sid][0]), ('riseHit', TURN[sid][0])] if sid in TURN else [])
    if p in ('riseUp', 'riseFall') and sid in HALF: return [(p, HALF[sid]), (p, 0)]
    return [(p, 0)]
def place(im, w, h, x, y):
    c = Image.new('RGBA', (w, h)); c.paste(im, (x, y)); return c
def err(big, S, m=None):
    """mean error on the shipped size, over the shipped silhouette or mask m"""
    d = np.abs(PM(arr(big.resize((S.shape[1], S.shape[0]), Image.BOX))) - PM(S)).mean(-1); m = (S[..., 3] > 128) if m is None else m; return float(d[m].mean())
def fit(im, S, r=6, start=None, m=None):
    """best place (2x pixels) of im on the double frame: coarse by correlation of the silhouettes and colours at 1x, then fine at 2x"""
    H, W = S.shape[:2]; a = PM(arr(im.resize(((im.width + 1) // 2, (im.height + 1) // 2), Image.BOX))); b = PM(S) if m is None else PM(S) * m[..., None]
    if start is None:
        sh = (a.shape[0] + H, a.shape[1] + W); c = 0
        for k in range(4): c = c + np.fft.irfft2(np.fft.rfft2(b[..., k], sh) * np.conj(np.fft.rfft2(a[..., k], sh)), sh)
        # best overlap also has to pay for the paint that sticks out
        y, x = np.unravel_index(np.argmax(c), c.shape); y = y - sh[0] if y >= H else y; x = x - sh[1] if x >= W else x; start = (2 * x, 2 * y)
    best = None; X, Y = start; step = 2
    while step:
        moved = True
        while moved:
            moved = False
            for dx in (-step, 0, step):
                for dy in (-step, 0, step):
                    if best and dx == dy == 0: continue
                    e = err(place(im, 2 * W, 2 * H, X + dx, Y + dy), S, m)
                    if best is None or e < best[0] - 1e-4: best = (e, X + dx, Y + dy); moved = True
            X, Y = best[1:]
        step //= 2
    return best
R = {}
if os.environ.get('HAVE'): T = {p: T[p] for p in T if os.path.exists(f'hi/{F}_{p}.png')}
for p in only or T:
    S = arr(Image.open(f'ship/{sid}_{p}.webp')); H, W = S.shape[:2]; res = None
    for src, turn in sources(p):
        im = hi(src)
        if turn: im = im.rotate(turn, resample=Image.BICUBIC, expand=True); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
        f = (err(im, S), 0, 0) if im.size == (2 * W, 2 * H) else fit(im, S)
        if im.size == (2 * W, 2 * H) and f[0] > 12: f = min(f, fit(im, S))
        if res is None or f[0] < res[0][0]: res = (f, src, turn, im)
        if res[0][0] < 9: break
    (e, x, y), src, turn, im = res; big = place(im, 2 * W, 2 * H, x, y)
    # paint the shipped picture has and this one lacks: a prop top painted separately
    miss = (S[..., 3] > 128) & (np.asarray(big.resize((W, H), Image.BOX))[..., 3] < 60); miss = nd.binary_opening(miss, iterations=1); joined = ''
    if miss.sum() > 25:
        don = [d for d in (f'{p}_top', 'ruler' if sid == 'grid' else None) if d and os.path.exists(f'hi/{F}_{d}.png')]; best = None
        near = nd.binary_dilation(miss, iterations=8)
        for d in don:
            q = fit(hi(d), S) if d.endswith('_top') else None
            if q: q = (err(place(hi(d), 2 * W, 2 * H, q[1], q[2]), S, near), q[1], q[2])
            else:
                # a ruler from another picture: only its own column matters
                g = fit(hi(d), S, m=near); q = g
            if best is None or q[0] < best[0]: best = (*q, d)
        if best:
            dn = place(hi(best[3]), 2 * W, 2 * H, best[1], best[2]); rows = np.nonzero(miss.any(1))[0]; seam = 2 * (rows.max() + 2) if sid != 'grid' else 2 * max(40, rows.max() + 2)
            cols = miss.any(0); miss[:seam // 2] |= (cols & (sid == 'grid'));  mk = np.zeros((2 * H, 2 * W), bool); mk[:seam] = np.repeat(np.repeat(nd.binary_dilation(miss, iterations=5), 2, 0), 2, 1)[:seam]
            B = np.array(big); D = np.array(dn); lim = np.asarray(Image.fromarray(S[..., 3].astype(np.uint8)).resize((2 * W, 2 * H), Image.BICUBIC)); D[..., 3] = np.minimum(D[..., 3], np.where(lim > 90, 255, np.clip(lim * 2.8, 0, 255)).astype(np.uint8)); B[mk] = D[mk]; big = Image.fromarray(B); joined = f'{best[3]} {best[0]:.1f}'
    e0 = err(big, S)
    # colour of the shipped picture: the difference left after reducing is added back softly, so the reduced picture equals the shipped one and only the fine paint is new
    B = arr(big); sm = S[..., 3:] / 255
    for _ in range(3):
        L = arr(Image.fromarray(B.clip(0, 255).astype(np.uint8)).resize((W, H), Image.BOX)); g = (S[..., :3] - L[..., :3]); ok = (S[..., 3] > 60) & (L[..., 3] > 60)
        i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); g = g[i[0], i[1]]
        B[..., :3] = (B[..., :3] + np.dstack([np.asarray(Image.fromarray(g[..., k].astype(np.float32)).resize((2 * W, 2 * H), Image.BILINEAR)) for k in range(3)])).clip(0, 255)
    big = Image.fromarray(B.astype(np.uint8)); e = err(big, S); lo = np.asarray(big.resize((W, H), Image.BOX))[..., 3]; al = S[..., 3] > 128
    gap = 100 * float((al & (lo < 60)).sum()) / al.sum(); extra = 100 * float(((S[..., 3] < 10) & (lo > 128)).sum()) / al.sum()
    big.save(f'fit/{sid}_{p}.png'); R[p] = dict(src=src, turn=turn, err=round(e, 1), before=round(e0, 1), missing=round(gap, 2), extra=round(extra, 2), join=joined, off=[int(x), int(y)], same=im.size == (2 * W, 2 * H))
    if e > 6 or gap > .4 or extra > .4 or joined: print(sid, p, R[p], flush=True)
json.dump(R, open(f'fit/{sid}.json', 'w'), indent=0); v = [r['err'] for r in R.values()]
print(sid, len(R), 'pictures, error median', np.median(v), 'max', max(v), 'missing max', max(r['missing'] for r in R.values()))
