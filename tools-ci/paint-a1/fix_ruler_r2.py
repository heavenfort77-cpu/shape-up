"""Quadra superIn and superSwing: the ruler was cut by the picture's top edge. Puts the top of the same painted ruler (from superFall) back on,
aligned on the yellow end; the picture grows upward, the anchor follows. Run once after anchor_r2.py. Usage: fix_ruler_r2.py <finished dir>"""
import json, sys, numpy as np
from PIL import Image
D = sys.argv[1] + '/all'; R = json.load(open(f'{D}/r2_grid.json'))
def yel(a):
    a = a.astype(int); y, x = np.nonzero((a[..., 0] > 200) & (a[..., 1] > 180) & (a[..., 2] < 90) & (a[..., 3] > 60) & (np.arange(a.shape[1]) >= a.shape[1] * .6)); return y.max(), (x.min() + x.max()) / 2
for h in ('200', '120'):
    s = np.array(Image.open(f'{D}/grid_superFall_{h}.png').convert('RGBA')); sy, sx = yel(s); s = np.pad(s, ((0, 0), (0, 20), (0, 0))); k = int(h) / 200; w, n = round(12 * k), round(40 * k)
    for p in ('superIn', 'superSwing'):
        a = np.array(Image.open(f'{D}/grid_{p}_{h}.png').convert('RGBA')); assert R[p][h]['h'] == a.shape[0], 'already fixed'
        y, x = yel(a); up = sy - y; dx = round(x - sx); c = round(sx); assert 0 < up < 50
        b = np.zeros((a.shape[0] + up, a.shape[1] + w, 4), np.uint8); b[up:, :a.shape[1]] = a
        z = lambda q: q.astype(int) * (q[..., 3:] > 60); m = round(5 * k)
        dx = min(range(dx - 3, dx + 4), key=lambda j: np.abs(z(b[up + 1:n, c + j - m:c + j + m + 1]) - z(s[up + 1:n, c - m:c + m + 1])).sum())
        b[:n, c - w + dx:c + w + dx + 1] = s[:n, c - w:c + w + 1]
        im = Image.fromarray(b); l, t, r, bt = im.getchannel('A').getbbox(); im = im.crop((0, 0, r, b.shape[0])); im.save(f'{D}/grid_{p}_{h}.png')
        R[p][h].update(w=im.width, h=im.height, ay=int(R[p][h]['ay'] + up)); print(p, h, 'taller by', up, 'top row', t)
json.dump(R, open(f'{D}/r2_grid.json', 'w'), indent=1)
