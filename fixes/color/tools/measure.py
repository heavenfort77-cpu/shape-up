"""Color measure per screen: share of the screen that reads as colour (Lab chroma > 25), mean chroma and luminance, for stage only and fighters+effects,
plus edge read (2 px ring outside the changed pixels vs the drawn pixels, luminance or chroma difference)."""
import sys, glob, os, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
def lab(a):
    c = a / 255.; c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
    M = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]); x = c @ M.T / [.9505, 1, 1.089]
    f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116); return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def one(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(float); s = np.asarray(Image.open(p.replace('.png', '_stage.png')).convert('RGB')).astype(float)
    A, B = lab(a), lab(s); CA, CB = np.hypot(A[..., 1], A[..., 2]), np.hypot(B[..., 1], B[..., 2])
    m = np.abs(a - s).max(-1) > 12; m[:80] = False; z = slice(278, 478)
    return os.path.basename(p)[:-4], (CA > 25).mean() * 100, CA.mean(), A[..., 0].mean(), CB[80:478].mean(), B[80:278, :, 0].mean(), CB[z].mean(), B[z][..., 0].mean(), m.mean() * 100, CA[m].mean(), A[..., 0][m].mean()
if __name__ == '__main__':
    fs = sorted(f for f in glob.glob(sys.argv[1] + '/*_f*.png') if not f.endswith('_stage.png'))
    print('%-34s %s' % ('shot', 'colour%  C   L | stageC skyL zoneC zoneL | fig%  figC figL'))
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(one, fs))
    for r in R: print('%-34s %5.1f %5.1f %4.0f | %5.1f %4.0f %5.1f %4.0f | %4.1f %5.1f %4.0f' % r)
    v = np.array([r[1:] for r in R]); print('%-34s %5.1f %5.1f %4.0f | %5.1f %4.0f %5.1f %4.0f | %4.1f %5.1f %4.0f' % (('MEAN',) + tuple(v.mean(0))))
