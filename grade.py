"""Option A prototype: keep Pigment's real sprite (round 11) and move its colours toward the painting's palette in Lab.
Each sprite colour cluster is pulled ALPHA of the way to its nearest reference colour; pixels keep their own offset from
their cluster centre, so brush texture and impasto shading stay. Writes graded/<id>.png."""
import os, numpy as np
from PIL import Image
from skimage.color import rgb2lab, lab2rgb
import best_round as b
ALPHA = {'nocturne': .7, 'grid': .4, 'constellation': .5, 'mosaic': .9, 'wave': .5, 'howl': .9, 'dot': .5, 'block': .5}
# Lab distance from a skin colour: below SKIN_D0 untouched, above SKIN_D1 fully graded
SKIN_D0, SKIN_D1 = 14, 26
SRC = '/mnt/project-files/art-study/fighters/roster/pigment-r11/f6/transparent'; os.makedirs('graded', exist_ok=True)
def grade(fid):
    im = np.asarray(Image.open(f'{SRC}/{fid}_f6.png').convert('RGBA')).astype(float) / 255
    m = im[:, :, 3] > .05; L = rgb2lab(im[:, :, :3]); px = L[m]
    rl, rw = b.refpal(fid)
    from scipy.cluster.vq import kmeans2
    smp = px[np.random.default_rng(0).choice(len(px), min(len(px), 30000), replace=False)]
    c, _ = kmeans2(smp, 10, seed=1, minit='++')
    tgt = rl[np.sqrt(((c[:, None] - rl[None]) ** 2).sum(2)).argmin(1)]
    d = np.sqrt(((px[:, None] - c[None]) ** 2).sum(2)); wgt = np.exp(-d / 8); wgt /= wgt.sum(1, keepdims=True)
    shift = wgt @ (tgt - c) * ALPHA[fid]
    # skin, eyes and face lines keep their colour: pixels near the measured skin mixes are not pulled
    skin = b.lab([[240, 189, 173], [233, 170, 152], [227, 156, 132], [222, 185, 128]])
    ds = np.sqrt(((px[:, None] - skin[None]) ** 2).sum(2)).min(1)
    # Wail keeps no skin: The Scream's face is a pale ochre skull, so her face is graded with the rest (leo: match The Scream)
    if fid != 'howl': shift *= np.clip((ds - SKIN_D0) / (SKIN_D1 - SKIN_D0), 0, 1)[:, None]
    out = L.copy(); out[m] = px + shift
    rgb = np.clip(lab2rgb(out), 0, 1); res = np.dstack([rgb, im[:, :, 3]])
    Image.fromarray((res * 255).astype(np.uint8)).save(f'graded/{fid}.png')
for f in b.IDS: grade(f); print('graded', f)

# Wail (leo: "wail color should match scream"): gradient map by lightness onto The Scream's own measured colours,
# dark = blue-green-black water and robe, mid = blood-orange sky, light = yellow-ochre sky and the pale skull face.
# Texture stays because each pixel keeps its own lightness position.
SCREAM_MAP = [(0.00, (18, 26, 28)), (0.16, (30, 48, 55)), (0.26, (58, 65, 53)), (0.34, (193, 67, 15)), (0.50, (198, 100, 43)),
              (0.70, (206, 133, 70)), (0.86, (192, 157, 104)), (1.00, (236, 214, 160))]
def scream_map():
    im = np.asarray(Image.open(f'{SRC}/howl_f6.png').convert('RGBA')).astype(float) / 255
    L = im[:, :, :3] @ [.2126, .7152, .0722]; m = im[:, :, 3] > .05
    # stretch the sprite's own lightness range to 0..1 so the darkest robe px reach the water black
    lo, hi = np.percentile(L[m], [2, 98]); t = np.clip((L - lo) / (hi - lo), 0, 1)
    xs = [s[0] for s in SCREAM_MAP]; out = np.stack([np.interp(t, xs, [s[1][k] for s in SCREAM_MAP]) for k in range(3)], -1) / 255
    res = np.dstack([np.where(m[..., None], out, im[:, :, :3]), im[:, :, 3]])
    Image.fromarray((res * 255).astype(np.uint8)).save('graded/howl.png'); print('graded howl (Scream map)')
scream_map()
