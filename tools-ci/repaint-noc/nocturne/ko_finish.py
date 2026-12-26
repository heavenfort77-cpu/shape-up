"""koFloor and win: game sizes and anchors. The 400 picture is exactly twice the 200 one in w, h, ax, ay (the game's double-size table needs that).
Usage: ko_finish.py <set dir> <out dir>"""
import sys, json, numpy as np
from PIL import Image
sys.path.insert(0, '/mnt/project-files/art-study/fighters/repaint-kit/v2')
import finish as F
S, O = sys.argv[1:3]; Y = np.radians(50); R = np.array((np.cos(Y), -np.sin(Y), 0)); FLOOR = .085; LIFT = 80; out = {}
for p in ('koFloor', 'win'):
    m = json.load(open(f'{S}/{p}/meta.json')); im = Image.open(f'{S}/{p}/fig.png').convert('RGBA'); assert im.size == (m['W'], m['H']); j = m['joints']
    
    if p == 'koFloor':
        # if the brush was painted apart from him (props_ko before 12-26 13:40): slide it nearer, partly under the hand, so it stays on the cobbles (picture px, upright: left = nearer to the viewer)
        from scipy import ndimage as nd
        a = np.asarray(im); lab, n = nd.label(a[..., 3] > 8); sz = nd.sum(a[..., 3] > 8, lab, range(1, n + 1)); k = np.argsort(sz)[::-1][:2] + 1; print('PIECES', sz[k - 1]); br = lab == (k[1] if len(k) > 1 and sz[k[1] - 1] > 10000 else -1)
        body = a.copy(); body[br] = 0; bru = a.copy(); bru[~br] = 0; DX, DY = 112, 90; c = Image.new('RGBA', im.size); c.paste(Image.fromarray(bru), (DX, DY)); c.alpha_composite(Image.fromarray(body)); im = c
    up = lambda q: (F.px(m, q), m['H'] / 2 - (q[2] - m['cz']) * m['ppm'])
    if p == 'koFloor':
        # the point of the floor right under the hips, turned with the picture
        x, y = up((j['C_Hips'][0], FLOOR, j['C_Hips'][2])); im = im.transpose(Image.ROTATE_90); ax, ay = y, m['W'] - x + LIFT
    else: ax, ay = (F.px(m, j['L_Foot']) + F.px(m, j['R_Foot'])) / 2, None
    def size(im, w, h):
        a = np.asarray(im).astype('f4'); a[..., :3] *= a[..., 3:] / 255; c = np.stack([np.asarray(Image.fromarray(a[..., k]).resize((w, h), Image.LANCZOS)) for k in range(4)], -1); A = np.clip(c[..., 3:], 0, 255)
        return Image.fromarray(np.dstack([np.clip(c[..., :3] * 255 / np.maximum(A, 1), 0, 255), A]).round().astype('u1'), 'RGBA')
    box = lambda g: g.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox(); out[p] = {}
    w, h = round(im.width * F.K200), round(im.height * F.K200); g4 = size(im, 2 * w, 2 * h); b = box(g4); b = (b[0] // 2, b[1] // 2, -(-b[2] // 2), -(-b[3] // 2))
    g2 = size(im, w, h).crop(b); g4 = g4.crop([2 * v for v in b]); g1 = size(im, round(im.width * F.K200 * .6), round(im.height * F.K200 * .6)); b1 = box(g1); g1 = g1.crop(b1)
    A = lambda s, b: (round(ax * s - b[0]), round(ay * s - b[1]) if ay else None)
    a2, a1 = A(F.K200, b), A(F.K200 * .6, b1); a2 = (a2[0], a2[1] if ay else g2.height - 1); a1 = (a1[0], a1[1] if ay else g1.height - 1)
    for n, g, a in (('400', g4, (2 * a2[0], 2 * a2[1])), ('200', g2, a2), ('120', g1, a1)): g.save(f'{O}/{p}_{n}.png'); out[p][n] = [g.width, g.height, *a]
json.dump(out, open(f'{O}/ko-anchors.json', 'w'), indent=1); print(out)
