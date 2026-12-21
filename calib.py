"""Measure the real Pigment colour of every mix: rebuild which recipe painted each pixel last (stroke order), keep
pixels well inside a stroke (eroded), take the median real colour there. Writes mix_real.json {mix: [r, g, b, px]}."""
import json, numpy as np
from PIL import Image, ImageDraw
from paint_styles import MIX
import paint_nocturne_r4 as r4
ALL = dict(r4.MIX); ALL.update(MIX)
key = lambda rc: tuple(round(v, 3) for v in rc)
NAME = {key(v): k for k, v in ALL.items()}
SRC = '/mnt/user-data/uploads/claude-build/fighters-all/out/color'
acc = {}
for fid in ['nocturne', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot', 'block']:
    rec = json.load(open('p4/rec/nocturne_f6.json' if fid == 'nocturne' else f'pf/{fid}/rec/{fid}_f6.json'))
    W, H = rec['canvas_width'], rec['canvas_height']
    idm = Image.new('I', (W, H), 0); d = ImageDraw.Draw(idm); names = ['none']; cur = 0
    for e in rec['events']:
        if e['type'] == 'set_mix':
            n = NAME.get(key(e['recipe']), 'unknown')
            if n not in names: names.append(n)
            cur = names.index(n)
        elif e['type'] == 'stroke':
            pts = [(s['x'], s['y']) for s in e['samples']]; w = max(1, int(e['diameter'] * .9))
            if len(pts) == 1: x, y = pts[0]; d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=cur)
            else: d.line(pts, fill=cur, width=w)
    ida = np.asarray(idm); real = np.asarray(Image.open(f'{SRC}/{fid}_f6.png').convert('RGB')).reshape(-1, 3)
    from scipy import ndimage
    for i, n in enumerate(names):
        if i == 0: continue
        m = ndimage.binary_erosion(ida == i, iterations=2).ravel()
        if m.sum() < 30: continue
        acc.setdefault(n, []).append(real[m])
out = {n: [*np.median(np.concatenate(v), 0).astype(int).tolist(), int(sum(len(x) for x in v))] for n, v in acc.items()}
json.dump(out, open('mix_real.json', 'w'), indent=0)
import paint_nocturne as pn
for n, v in sorted(out.items()):
    if n in ALL: print(f'{n:11s} real {tuple(v[:3])}  preview {pn.mix_rgb(ALL[n])}  px {v[3]}')
