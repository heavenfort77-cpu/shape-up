"""Game sizes and anchors of a painted koFloor or win. kw_finish.py FID POSE fig.png cam.json K OUT [x,y]   (x,y = where a cropped fig.png sits on the canvas; K = fixed size number of the fighter)
400 is exactly twice 200 in w, h, ax, ay. koFloor is turned 90 degrees counter-clockwise; anchor = floor under the hips, LIFT px lower so the body lies on the cobbles. win: between the feet, bottom row."""
import sys, json, os, numpy as np
from PIL import Image
fid, pose, fig, cam, K, OUT = sys.argv[1:7]; K = float(K); c = json.load(open(cam)); im = Image.open(fig).convert('RGBA'); 
if len(sys.argv) > 7: t = Image.new('RGBA', (c['W'], c['H'])); t.paste(im, tuple(int(v) for v in sys.argv[7].split(',')[:2])); im = t
assert im.size == (c['W'], c['H']), (im.size, c['W'], c['H']); B = c['bones']; R = np.array(c['R'])
# picture px at 1600 px = 1.72 m
LIFT = 80
px = lambda p: c['W'] / 2 + (float(R @ np.array(p)) - c['cx']) * c['K']; py = lambda p: c['H'] / 2 - (p[2] - c['cz']) * c['K']
if pose == 'koFloor': h = B['J_Bip_C_Hips']; q = (h[0], c['floor'], h[2]); im = im.transpose(Image.ROTATE_90); ax, ay = py(q), c['W'] - px(q) + LIFT
else: ax, ay = (px(B['J_Bip_L_Foot']) + px(B['J_Bip_R_Foot'])) / 2, None
if (fid, pose) == ('wave', 'win'): ax = px(B['J_Bip_R_Foot'])
def size(w, h):
    a = np.asarray(im).astype('f4'); a[..., :3] *= a[..., 3:] / 255; g = np.stack([np.asarray(Image.fromarray(a[..., k]).resize((w, h), Image.LANCZOS)) for k in range(4)], -1); A = np.clip(g[..., 3:], 0, 255)
    return Image.fromarray(np.dstack([np.clip(g[..., :3] * 255 / np.maximum(A, 1), 0, 255), A]).round().astype('u1'), 'RGBA')
box = lambda g: g.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
w, h = round(im.width * K), round(im.height * K); g4 = size(2 * w, 2 * h); b = box(g4); b = (b[0] // 2, b[1] // 2, -(-b[2] // 2), -(-b[3] // 2)); g2 = size(w, h).crop(b); g4 = g4.crop([2 * v for v in b]); g1 = size(round(im.width * K * .6), round(im.height * K * .6)); b1 = box(g1); g1 = g1.crop(b1)
A = lambda s, b, g: [round(ax * s - b[0]), round(ay * s - b[1]) if ay else g.height - 1]; a2 = A(K, b, g2); a1 = A(K * .6, b1, g1); os.makedirs(OUT, exist_ok=True); o = {}
for n, g, a in (('400', g4, [2 * v for v in a2]), ('200', g2, a2), ('120', g1, a1)): g.save(f'{OUT}/g{n}.png'); o[n] = [g.width, g.height, *a]
json.dump(o, open(f'{OUT}/anchor.json', 'w')); print(fid, pose, o)
