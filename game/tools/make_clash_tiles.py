# COMFORT: Namiko's floor tiles for the match against Nocturne: the same wave stamps, blue on print paper (the navy ground of both sets is one colour).
# Usage: python3 tools/make_clash_tiles.py  (reads stages/tiles_wave.webp, writes stages/tiles_wave_paper.webp)
import os
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(__file__), '..', 'stages')
# luminance -> colour: the navy ground becomes paper, the mid blue of the curls stays blue, the white foam becomes ink blue
STOPS = [(0, (236, 224, 190)), (62, (241, 231, 200)), (150, (79, 131, 189)), (215, (31, 63, 124)), (255, (24, 48, 100))]
im = Image.open(os.path.join(D, 'tiles_wave.webp')).convert('RGBA')
a = np.asarray(im).astype(float)
lum = a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114
out = a.copy()
for c in range(3):
    out[..., c] = np.interp(lum, [s[0] for s in STOPS], [s[1][c] for s in STOPS])
Image.fromarray(out.round().astype('uint8'), 'RGBA').save(os.path.join(D, 'tiles_wave_paper.webp'), lossless=True)
