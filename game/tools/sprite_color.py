"""COLOR1: regrade painted move frames in moves7.js (originals untouched). Lab: deeper darks, more chroma, skin held.
Usage: python3 sprite_color.py <moves7.js> <out.js> swirl,grid"""
import sys, re, io, base64, numpy as np
from PIL import Image
from scipy import ndimage
from concurrent.futures import ProcessPoolExecutor
# ===================== CONFIG =====================
# per painter: chroma gain, black point in L (0-100) pulled to 0, chroma gain on skin hues
GRADE = {'swirl': (1.75, 14, 1.15), 'grid': (1.3, 8, 1.1), 'constellation': (1.35, 6, 1.1), 'mosaic': (1.3, 8, 1.1), 'wave': (1.4, 8, 1.1),
         # Wail (leo): the body stays dark and unchanged, only the outline is brighter
         'howl': (1, 0, 1), 'dot': (1.45, 8, 1.1)}
# outline ring: width in px at 200 px height, target L, and share pulled toward it (pixels with L above 30 only)
RING, RING_L, RING_K = 3, 88, .5
# Lab hue range (degrees) and chroma range treated as skin or cream
SKIN_H, SKIN_C = (20, 80), (8, 36)
M = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]); W = np.array([.9505, 1, 1.089]); MI = np.linalg.inv(M)
def to_lab(c):
    c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92); x = c @ M.T / W; f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return 116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])
def to_rgb(L, a, b):
    y = (L + 16) / 116; f = np.stack([y + a / 500, y, y - b / 200], -1); x = np.where(f > .2069, f ** 3, (f - 16 / 116) / 7.787) * W; c = np.clip(x @ MI.T, 0, 1)
    return np.where(c > .0031308, 1.055 * c ** (1 / 2.4) - .055, 12.92 * c)
def grade(job):
    pid, b64 = job; g, bp, gs = GRADE[pid]
    im = np.asarray(Image.open(io.BytesIO(base64.b64decode(b64))).convert('RGBA')).astype(float) / 255
    L, a, b = to_lab(im[..., :3]); C = np.hypot(a, b); h = np.degrees(np.arctan2(b, a)) % 360
    skin = (h > SKIN_H[0]) & (h < SKIN_H[1]) & (C > SKIN_C[0]) & (C < SKIN_C[1]) & (L > 45)
    # greys stay grey: the gain fades in with chroma
    k = np.where(skin, gs, 1 + (g - 1) * np.clip((C - 3) / 9, 0, 1))
    L2 = np.where(L < 60, np.maximum(0, (L - bp) * 60 / (60 - bp)), L)
    m = ndimage.binary_fill_holes(ndimage.binary_closing(np.pad(im[..., 3] > .5, 6), iterations=3))[6:-6, 6:-6]; r = max(1, round(RING * im.shape[0] / 200)); ring = m & ~ndimage.binary_erosion(m, iterations=r) & (L > 30) & ~skin
    L2 = np.where(ring & (L2 < RING_L), L2 + (RING_L - L2) * RING_K, L2)
    o = im.copy(); o[..., :3] = to_rgb(L2, a * k, b * k)
    f = io.BytesIO(); Image.fromarray((o * 255 + .5).astype(np.uint8), 'RGBA').save(f, 'WEBP', quality=88); return base64.b64encode(f.getvalue()).decode()
if __name__ == '__main__':
    s = open(sys.argv[1]).read(); ids = sys.argv[3].split(','); parts = re.split(r'(?m)^(  \w+: \{)$', s); jobs, where = [], []
    pre = 'data:image/webp;base64,'
    for i in range(1, len(parts), 2):
        pid = parts[i].strip().split(':')[0]
        if pid in ids:
            seg = re.split(r"(data:image/webp;base64,[^']+)", parts[i + 1])
            for j in range(1, len(seg), 2): jobs.append((pid, seg[j][len(pre):])); where.append((i + 1, j))
            parts[i + 1] = seg
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(grade, jobs, chunksize=4))
    for (i, j), r in zip(where, R): parts[i][j] = pre + r
    open(sys.argv[2], 'w').write(''.join(''.join(p) if isinstance(p, list) else p for p in parts)); print('graded', len(jobs))
