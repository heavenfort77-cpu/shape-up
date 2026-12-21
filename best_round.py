"""Which real render round is closest to each fighter's reference: Lab palette distance (ref clusters to figure clusters)."""
import numpy as np, json
from PIL import Image, ImageDraw
from skimage.color import rgb2lab
from scipy.cluster.vq import kmeans2
R = '/mnt/project-files/art-study/fighters/roster/'; REF = '/mnt/project-files/art-study/reference/'
ROUNDS = ['pigment-r5', 'pigment-r9', 'pigment-r10', 'pigment-r11']
IDS = ['nocturne', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot', 'block']
NAMES = ['Nocturne', 'Quadra', 'Vektor', 'Gilda', 'Namiko', 'Wail', 'Pointelle', 'Monolith']
hexp = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
REFS = {'nocturne': 'starry_night.jpg', 'grid': None, 'constellation': 'c_kandinsky.jpg', 'wave': 'wave.jpg', 'howl': 'the_scream.jpg'}
# palettes from knowledge where no reference file (style study): Klimt as in the study; Mondrian primaries (the fighter
# is the classic red/yellow/blue grid); Seurat Grande Jatte; Malevich suprematism
KNOW = {'mosaic': ['#2a1d0e', '#7a5410', '#c9962b', '#e8c35a', '#f4e3a1', '#3b6e4a'],
        'grid': ['#f2efe6', '#111111', '#d32b1e', '#f3d33b', '#1f4e9e', '#d9d6cc'],
        'dot': ['#2e5a88', '#6c9a4a', '#e9d9a6', '#d98a4a', '#9a7fb0', '#f2ead6'],
        'block': ['#f3efe4', '#111111', '#c8261d', '#2a3f8f', '#e0b43a', '#6d8a3c']}
def clusters(px, k):
    px = px[np.random.default_rng(0).choice(len(px), min(len(px), 20000), replace=False)].astype(float)
    c, l = kmeans2(px, k, seed=1, minit='++'); w = np.bincount(l, minlength=k) / len(l); return c, w
lab = lambda c: rgb2lab(np.clip(np.array(c, float) / 255, 0, 1).reshape(-1, 1, 3)).reshape(-1, 3)
def refpal(fid):
    if fid in KNOW: c = np.array([hexp(h) for h in KNOW[fid]]); return lab(c), np.ones(len(c)) / len(c)
    im = np.asarray(Image.open(REF + REFS[fid]).convert('RGB').resize((300, 300))).reshape(-1, 3); c, w = clusters(im, 6); return lab(c), w
def tiles(rnd):
    a = np.asarray(Image.open(R + rnd + '/lineup-pigment.png').convert('RGB')); col = (a[30:] == 255).all(2).all(0); segs = []; s = None
    for x, c in enumerate(col):
        if not c and s is None: s = x
        if c and s is not None: segs.append((s, x)); s = None
    if s is not None: segs.append((s, len(col)))
    return [a[30:, x0:x1] for x0, x1 in segs if x1 - x0 > 40]
res = {}; T = {r: tiles(r) for r in ROUNDS}
for i, f in enumerate(IDS):
    rl, rw = refpal(f); res[f] = {}
    for r in ROUNDS:
        t = T[r][i].reshape(-1, 3).astype(int); bg = t[0]; fig = t[np.abs(t - bg).sum(1) > 40]
        c, w = clusters(fig, 8); fl = lab(c)
        d = np.sqrt(((rl[:, None] - fl[None]) ** 2).sum(2)).min(1)
        res[f][r] = round(float((d * rw).sum()), 1)
    print(f'{NAMES[i]:10s}', res[f])
json.dump(res, open('best_round.json', 'w'), indent=1)
# sheet: per fighter, the 4 rounds side by side, best one framed in green
H = 260; sheet = []
for i, f in enumerate(IDS):
    best = min(res[f], key=res[f].get); row = []
    for r in ROUNDS:
        t = Image.fromarray(T[r][i]); t = t.resize((round(t.width * H / t.height), H))
        c = Image.new('RGB', (t.width + 8, H + 24), 'white'); c.paste(t, (4, 20)); d = ImageDraw.Draw(c)
        d.text((4, 4), f'{r[-3:].replace("-", "")} d={res[f][r]}', fill='black')
        if r == best: d.rectangle([0, 18, c.width - 1, c.height - 1], outline=(0, 160, 0), width=4)
        row.append(c)
    w = sum(c.width for c in row); rowim = Image.new('RGB', (w + 110, H + 24), 'white'); ImageDraw.Draw(rowim).text((4, H // 2), NAMES[i], fill='black'); x = 110
    for c in row: rowim.paste(c, (x, 0)); x += c.width
    sheet.append(rowim)
W = max(s.width for s in sheet); half = (len(sheet) + 1) // 2
cols = [sheet[:half], sheet[half:]]
out = Image.new('RGB', (W * 2, half * (H + 24)), 'white')
for ci, colrows in enumerate(cols):
    for ri, s in enumerate(colrows): out.paste(s, (ci * W, ri * (H + 24)))
out.save(R + 'best-round-per-fighter.png'); print(out.size)
