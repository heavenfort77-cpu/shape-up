"""Real-frame separation: fighters' 3 px edge against the stage directly outside it. Mean Lab distance and share of edge with distance > 20."""
import sys, glob, os, numpy as np
from PIL import Image
from scipy import ndimage
from measure import lab
for d in sys.argv[1:]:
    print(d)
    for p in sorted(glob.glob(d + '/*_f2.png')):
        a = np.asarray(Image.open(p).convert('RGB')).astype(float); s = np.asarray(Image.open(p.replace('.png', '_stage.png')).convert('RGB')).astype(float)
        m = np.abs(a - s).max(-1) > 10; m[:120] = False; m[476:] = False; m = ndimage.binary_opening(ndimage.binary_fill_holes(m), iterations=1)
        lb, n = ndimage.label(m); sz = ndimage.sum(m, lb, range(1, n + 1)); top = sorted(np.argsort(sz)[-2:] + 1, key=lambda i: ndimage.center_of_mass(lb == i)[1]); out = []
        A, S = lab(a), lab(s)
        for i in top:
            q = lb == i; ring = q & ~ndimage.binary_erosion(q, iterations=3); dE = np.sqrt(((A - S) ** 2).sum(-1))[ring]; out.append('%5.1f %3.0f%%' % (dE.mean(), (dE > 20).mean() * 100))
        print('  %-24s p1 %s | cpu %s' % (os.path.basename(p)[:-7], *out))
