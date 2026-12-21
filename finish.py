"""After grade.py: thicken each sprite's outline in its style colour (so it is >= 2 px at 200 px tall), check play-size
edge read on night and neutral stages, and export the two cached LOD sizes (200 and 120 px tall)."""
import os, json, numpy as np
from PIL import Image
from scipy import ndimage
import paint_styles as ps, paint_nocturne as pn
IDS = ['nocturne', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot', 'block']
# extra outline px at full res (the painted outline is ~8 px; figure ~1430 px tall, so 2 px at 200 px = ~14 px)
OUT_EXTRA = 8
# read check uses the outer silhouette only (holes filled: Pointelle's gaps between dots are not an edge)
# stages for the read check: night and neutral grey-umber
STAGES = (('night', (34, 44, 78)), ('neutral', (120, 112, 100)))
OUTD = '/mnt/project-files/art-study/fighters/roster/final-r11-graded'; os.makedirs(OUTD, exist_ok=True)
lum = lambda a: a @ [.2126, .7152, .0722]
res = {}
for f in IDS:
    im = Image.open(f'graded/{f}.png').convert('RGBA'); a = np.asarray(im).astype(float)
    m = a[:, :, 3] > 100
    mm = ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=4))
    ring = ndimage.binary_dilation(mm, iterations=OUT_EXTRA) & ~mm
    lit = 'chrome' if f == 'nocturne' else ps.OUTLINE[f][0]
    col = pn.REAL.get(lit, [None])[:3] if lit in pn.REAL else pn._km(lit)
    if f == 'nocturne': col = (110, 170, 230)
    a[ring, :3] = col; a[ring, 3] = 255
    # soften the outer px
    edge = ndimage.binary_dilation(mm, iterations=OUT_EXTRA + 1) & ~ndimage.binary_dilation(mm, iterations=OUT_EXTRA)
    a[edge, :3] = col; a[edge, 3] = 128
    full = Image.fromarray(a.astype(np.uint8)); bb = full.getbbox(); full = full.crop(bb); full.save(f'{OUTD}/{f}_full.png')
    out = {}
    for h in (200, 120):
        sp = full.resize((round(full.width * h / full.height), h), Image.LANCZOS); sp.save(f'{OUTD}/{f}_{h}.png')
        if h == 200:
            b_ = np.asarray(sp).astype(float) / 255; mk = ndimage.binary_fill_holes(b_[:, :, 3] > .5); rg = mk & ~ndimage.binary_erosion(mk, iterations=2)
            for sn, c in STAGES:
                LS = lum(np.array(c) / 255); out[sn] = round(100 * float((np.abs(lum(b_[:, :, :3])[rg] - LS) > .15).mean()))
    res[f] = out; print(f, out)
json.dump(res, open(f'{OUTD}/playsize.json', 'w'))
