"""Quadra pictures whose ruler was cut by the render's top edge: puts the missing top of the same painted ruler (superFall picture) back,
aligned on the yellow end. Only the prop is touched, the picture grows upward and the anchor follows. Writes to <out dir>. Usage: ruler_tops.py <out>"""
import json, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
M = '/mnt/project-files/art-study/fighters/roster/moves'; O = sys.argv[1]; A = json.load(open(f'{M}/anchors.json'))['grid']; R = {}
def ends(a, k):
    a = a.astype(int); y = (a[..., 0] > 190) & (a[..., 1] > 170) & (a[..., 2] < 110) & (a[..., 3] > 60); lab, n = nd.label(y); out = []
    for i, s in enumerate(nd.find_objects(lab)):
        h, w = s[0].stop - s[0].start, s[1].stop - s[1].start
        if 5 * k <= h <= 11 * k and 4 * k <= w <= 9 * k and s[1].start > a.shape[1] * .35: out.append((s[0].stop, (s[1].start + s[1].stop - 1) / 2))
    return out
for h in ('200', '120'):
    k = int(h) / 200; s = np.array(Image.open(f'{M}/grid_superFall_{h}.png').convert('RGBA')); (sy, sx), = ends(s, k)[:1]; w = round(12 * k); s = np.pad(s, ((0, 0), (0, 20), (0, 0)))
    for p in ('def', 'superWind', 'block', 'jumpUp', 'washSoak', 'throwToss'):
        a = np.array(Image.open(f'{M}/grid_{p}_{h}.png').convert('RGBA')); e = ends(a, k); top = np.nonzero(a[0, :, 3] > 100)[0]
        # the ruler is the column that touches the top edge
        cx = (top.min() + top.max()) / 2; e = [q for q in e if abs(q[1] - cx) < 5]
        if not e: print(p, h, 'no yellow end', ends(a, k), cx, len(top)); continue
        y, x = e[0]; up = sy - y; n = up + round(4 * k); b = np.pad(a, ((up, 0), (0, w), (0, 0))); c = round(sx); t = round(cx)
        # the seam: the side step (px) with the smallest colour difference on the rows both pictures have
        z = lambda q: q.astype(int) * (q[..., 3:] > 60)
        r = round(5 * k); m = round(5 * k); t = min(range(t - 3, t + 4), key=lambda j: np.abs(z(b[up:n, j - m:j + m + 1]) - z(s[up:n, c - m:c + m + 1])).sum())
        b[:n, t - w:t + w + 1] = s[:n, c - w:c + w + 1]
        im = Image.fromarray(b); im = im.crop((0, 0, im.getchannel('A').getbbox()[2], b.shape[0])); im.save(f'{O}/grid_{p}_{h}.png'); an = dict(A[p][h]); an.update(w=im.width, h=im.height, ay=an['ay'] + up); R.setdefault(p, {})[h] = an
        print(p, h, 'up', up, 'cap width', len(top))
json.dump(R, open(f'{O}/top_grid.json', 'w'), indent=1)
