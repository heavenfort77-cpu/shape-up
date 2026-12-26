"""PNG -> WebP and the proof: each double-size layer reduced to 1x beside the shipped one, whole picture and floor band. Usage: pack_stage.py <png dir> <webp dir>"""
import sys, numpy as np
from PIL import Image
A, B = sys.argv[1:3]; G = '/home/user/shape-up/game/stages'
for f, s in (('nocturne', 'swirl'), ('grid', 'grid'), ('constellation', 'constellation'), ('mosaic', 'mosaic'), ('wave', 'wave'), ('howl', 'howl'), ('dot', 'dot')):
    for l in ('far', 'near'):
        im = Image.open(f'{A}/{f}_{l}_2x.png'); p = f'{B}/{s}_c_{l}_2x.webp'; im.save(p, 'WEBP', quality=88, method=6)
        a = np.asarray(Image.open(p).convert('RGBA').resize((im.width // 2, im.height // 2), Image.BOX)).astype(float); b = np.asarray(Image.open(f'{G}/{s}_c_{l}.webp').convert('RGBA')).astype(float); m = (a[..., 3] > 200) & (b[..., 3] > 200)
        d = a[..., :3] - b[..., :3]; rms = lambda q, k: np.sqrt((q[k] ** 2).mean()) if k.any() else 0; r = np.zeros_like(m); r[-170:] = 1
        print(f'{s:14}{l:5} rms {rms(d, m):5.1f}  floor {rms(d, m & r):5.1f}  mean gap {np.abs(d[m].mean(0)).max():4.2f}  {im.size}')
