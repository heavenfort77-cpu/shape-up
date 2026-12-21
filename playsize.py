"""Fighters at play size: crop each paint preview to its figure, scale to 200 px (desktop) and 120 px (phone) tall,
drop into a 960x540 game frame. Reference clip figure and the VRoid baseline at the same 200 px for comparison."""
import numpy as np, sys
from PIL import Image, ImageDraw
BG = (20, 21, 30)
def sprite(path, h, paper=False):
    im = Image.open(path).convert('RGB'); a = np.asarray(im).astype(int)
    ref = (244, 240, 230) if paper else BG
    # fix5: painted sprites use the paint coverage mask (keeps black paint); paper sketches use colour distance
    mp = path.replace('.png', '_mask.png')
    import os
    if not paper and os.path.exists(mp): m = np.asarray(Image.open(mp)) > 0
    else: m = np.abs(a - ref).sum(2) > 40
    ys, xs = np.where(m); box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    im = im.crop(box); m = Image.fromarray((m[box[1]:box[3], box[0]:box[2]] * 255).astype(np.uint8))
    s = h / im.height; size = (max(1, round(im.width * s)), h)
    return im.resize(size, Image.LANCZOS), m.resize(size, Image.LANCZOS)
F = [('Nocturne', 'p4/preview.png')] + [(n, f'pf/{f}/preview.png') for n, f in
     (('Quadra', 'grid'), ('Vektor', 'constellation'), ('Gilda', 'mosaic'), ('Namiko', 'wave'), ('Wail', 'howl'), ('Pointelle', 'dot'), ('Monolith', 'block'))]
# game frame 960x540: dusk stage stand-in, ground at y 478 (GDD camera), two fighters 200 px tall
g = Image.new('RGB', (960, 540), (34, 44, 78)); d = ImageDraw.Draw(g)
for y in range(0, 478): d.line([(0, y), (960, y)], fill=(int(30 + y * .08), int(40 + y * .06), int(80 + y * .05)))
d.rectangle([0, 478, 960, 540], fill=(52, 44, 40))
for (n, p), x in ((F[0], 300), (F[1], 560)):
    sp, m = sprite(p, 200); g.paste(sp, (x - sp.width // 2, 478 - 200), m)
d.rectangle([20, 16, 420, 34], outline=(240, 240, 240)); d.rectangle([540, 16, 940, 34], outline=(240, 240, 240))
g.save('play_frame.png')
# all 8 at 200 px and 120 px on the stage colour, plus references
row = Image.new('RGB', (8 * 130 + 2 * 150, 470), (34, 44, 78)); d = ImageDraw.Draw(row)
clip = Image.open('/mnt/project-files/art-study/reference/clip-vangogh-vs-mondrian/frames/f01.png').convert('RGB')
cf = clip.crop((40, 40, 470, 330)); cf = cf.resize((round(cf.width * 200 / cf.height), 200), Image.LANCZOS)
row.paste(cf.crop((0, 0, 140, 200)), (5, 30)); d.text((8, 8), 'clip @200', fill='white')
bs, bm = sprite('/mnt/project-files/art-study/fighters/nocturne/round2/sketch_three_quarter.png', 200, paper=True)
row.paste((244, 240, 230), (150, 30, 150 + bs.width, 230)); row.paste(bs, (150, 30), bm); d.text((152, 8), 'VRoid base @200', fill='white')
for k, (n, p) in enumerate(F):
    x = 300 + k * 130
    sp, m = sprite(p, 200); row.paste(sp, (x + 65 - sp.width // 2, 30), m)
    sp2, m2 = sprite(p, 120); row.paste(sp2, (x + 65 - sp2.width // 2, 300), m2)
    d.text((x + 4, 8), n, fill='white'); d.text((x + 4, 278), n + ' @120', fill='white')
row.save('play_row.png'); print('ok', g.size, row.size)
# fix5 read check at 200 px on the night stage colour: share of figure px whose luminance is within .06 of the stage
# (blends in), and share of the 2 px silhouette edge that differs from the stage by more than .15 (outline reads)
from scipy import ndimage
# fix10: also the neutral grey-umber stage (120,112,100), as in the real-render check
STAGES = (('night', (34, 44, 78)), ('neutral', (120, 112, 100)))
print('fighter  blend%  edge-read% night | neutral')
for n, p in F:
    sp, m = sprite(p, 200); a = np.asarray(sp) / 255; L = a @ [.2126, .7152, .0722]; mm = np.asarray(m) > 127
    hl, nh = ndimage.label(ndimage.binary_fill_holes(mm) & ~mm)
    if nh: mm |= np.isin(hl, 1 + np.nonzero(ndimage.sum(np.ones_like(hl), hl, range(1, nh + 1)) < 40)[0])
    ring = mm & ~ndimage.binary_erosion(mm, iterations=2); out = []
    for sn, c in STAGES:
        LS = (np.array(c) / 255) @ [.2126, .7152, .0722]
        out.append(f'{100 * (np.abs(L[mm] - LS) < .06).mean():5.0f} {100 * (np.abs(L[ring] - LS) > .15).mean():6.0f}')
    print(f'{n:10s} ' + ' | '.join(out))
