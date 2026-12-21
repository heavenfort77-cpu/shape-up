"""Brightness gate (leo 2026-12-21: moves brighter than the muted arenas, in each artist's colour): per finished 200 px frame,
median Lab lightness and 90th-percentile chroma (the colour accents) of the painted body vs the approved sprite (final-r11-graded/<fid>_200.png).
PASS if L >= approved L - TOL and chroma >= approved chroma - TOL, and chroma >= ARENA_C + MIN_GAP (arena fighter zone chroma < 8, so accents at least 30)."""
import sys, numpy as np
from PIL import Image
from skimage.color import rgb2lab
TOL, ARENA_C, MIN_GAP = 2.0, 8.0, 22.0
P = ['stance', 'lightWind', 'lightHit', 'specWind', 'specHit', 'def', 'superWind', 'superHit']
M = '/mnt/project-files/art-study/fighters/roster'
def lc(path):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(float) / 255; m = a[:, :, 3] > .5
    lab = rgb2lab(a[:, :, :3])[m]; return np.median(lab[:, 0]), np.percentile(np.hypot(lab[:, 1], lab[:, 2]), 90)
nf = 0; n = 0
for f in sys.argv[1:]:
    L0, C0 = lc(f'{M}/final-r11-graded/{f}_200.png'); row = []
    for p in P:
        L, C = lc(f'{M}/moves/{f}_{p}_200.png'); ok = L >= L0 - TOL and C >= C0 - TOL and C >= ARENA_C + MIN_GAP
        n += 1; nf += not ok; row.append(f'{p} L{L:.0f} C{C:.0f}{"" if ok else " FAIL"}')
    print(f'{f} approved L{L0:.0f} C{C0:.0f} |', ', '.join(row))
print(f'BRIGHT GATE {n - nf} of {n} PASS'); sys.exit(1 if nf else 0)
