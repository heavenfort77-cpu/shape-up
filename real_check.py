"""Real Pigment renders (fix round 5): line-up, paint build-up GIF, play-size check on a night and a neutral stage."""
import os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
SRC = '/mnt/user-data/uploads/claude-build/fighters-all/out'; OUT = '/mnt/project-files/art-study/fighters/roster/pigment-r5'
IDS = [('Nocturne', 'nocturne'), ('Quadra', 'grid'), ('Vektor', 'constellation'), ('Gilda', 'mosaic'), ('Namiko', 'wave'),
       ('Wail', 'howl'), ('Pointelle', 'dot'), ('Monolith', 'block')]
def bbox(fid):
    a = np.asarray(Image.open(f'{SRC}/transparent/{fid}_f6.png'))[:, :, 3] > 20
    ys, xs = np.where(a); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
BB = {f: bbox(f) for _, f in IDS}
def frame(fid, k):
    while k >= 0 and not os.path.exists(f'{SRC}/color/{fid}_f{k}.png'): k -= 1
    return Image.open(f'{SRC}/color/{fid}_f{k}.png').convert('RGB')
# line-up of final colour renders, each cropped to its figure, 400 px tall
tiles = []
for n, f in IDS:
    im = frame(f, 6).crop(BB[f]); im = im.resize((round(im.width * 400 / im.height), 400), Image.LANCZOS); tiles.append(im)
W = sum(t.width for t in tiles) + 10 * len(tiles); L = Image.new('RGB', (W, 430), 'white'); d = ImageDraw.Draw(L); x = 0
for (n, _), t in zip(IDS, tiles): L.paste(t, (x, 30)); d.text((x + 4, 8), n, fill='black'); x += t.width + 10
L.save(f'{OUT}/lineup-pigment.png')
# build-up GIF: 4x2 grid, each cell one fighter, stages 0..6 then hold
cell = 300; frames = []
for k in list(range(7)) + [6, 6, 6]:
    g = Image.new('RGB', (cell * 4, cell * 2 + 20), 'white'); d = ImageDraw.Draw(g)
    for i, (n, f) in enumerate(IDS):
        im = frame(f, k).crop(BB[f]); s = (cell - 24) / max(im.width, im.height); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        cx, cy = (i % 4) * cell, (i // 4) * cell + 20; g.paste(im, (cx + (cell - im.width) // 2, cy + 18)); d.text((cx + 4, cy + 2), n, fill='black')
    d.text((4, 2), f'stage {min(k, 6)} of 6', fill='black'); frames.append(g.convert('P', palette=Image.ADAPTIVE))
frames[0].save(f'{OUT}/paint-buildup.gif', save_all=True, append_images=frames[1:], duration=[700] * 7 + [700] * 3, loop=0)
# play-size on two stages: night (34,44,78) and neutral grey-umber (120,112,100)
def sprite(f, h):
    im = Image.open(f'{SRC}/transparent/{f}_f6.png').crop(BB[f]); return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
lum = lambda a: a @ [.2126, .7152, .0722]
row = Image.new('RGB', (8 * 130, 2 * 240), 'black'); d = ImageDraw.Draw(row); print('stage      fighter    edge-read%')
for j, (sname, col) in enumerate((('night', (34, 44, 78)), ('neutral', (120, 112, 100)))):
    row.paste(col, (0, j * 240, 8 * 130, (j + 1) * 240)); LS = lum(np.array(col) / 255)
    for i, (n, f) in enumerate(IDS):
        sp = sprite(f, 200); x = i * 130 + 65 - sp.width // 2; row.paste(sp, (x, j * 240 + 30), sp)
        a = np.asarray(sp).astype(float) / 255; mm = a[:, :, 3] > .5
        ring = mm & ~ndimage.binary_erosion(mm, iterations=2)
        print(f'{sname:10s} {n:10s} {100 * (np.abs(lum(a[:, :, :3])[ring] - LS) > .15).mean():6.0f}')
        d.text((i * 130 + 4, j * 240 + 8), f'{n} ({sname})', fill='white')
row.save(f'{OUT}/playsize-pigment.png')
# Nocturne blue darkness, real render vs clip (blue px L percentiles)
a = np.asarray(Image.open(f'{SRC}/transparent/nocturne_f6.png').convert('RGBA')).reshape(-1, 4) / 255
rgb = a[:, :3]; hsv = np.asarray(Image.open(f'{SRC}/transparent/nocturne_f6.png').convert('RGB').convert('HSV')).reshape(-1, 3) / 255
m = (a[:, 3] > .5) & (hsv[:, 0] * 360 > 200) & (hsv[:, 0] * 360 < 250) & (hsv[:, 1] > .25)
print('Nocturne real blue L p10/p50/p90', np.percentile(lum(rgb[m]), [10, 50, 90]).round(3), '(clip .07/.143/.278)')
