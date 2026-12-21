"""Shared grading helpers (from best_round.py and grade.py)."""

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

SCREAM_MAP = [(0.00, (18, 26, 28)), (0.16, (30, 48, 55)), (0.26, (58, 65, 53)), (0.34, (193, 67, 15)), (0.50, (198, 100, 43)),
              (0.70, (206, 133, 70)), (0.86, (192, 157, 104)), (1.00, (236, 214, 160))]

def scream_map_rgb(rgb, keep):
    """gradient map by lightness onto The Scream's colours, range stretched on the unmasked pixels"""
    L = rgb @ [.2126, .7152, .0722]; lo, hi = np.percentile(L[~keep], [2, 98]); t = np.clip((L - lo) / (hi - lo), 0, 1)
    xs = [s[0] for s in SCREAM_MAP]
    return np.stack([np.interp(t, xs, [s[1][k] for s in SCREAM_MAP]) for k in range(3)], -1) / 255
