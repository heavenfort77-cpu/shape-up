"""Pigment renders -> game pictures. Pulls each paint colour toward the painter's bright attack colours (VIEW.COLOR_FX), keeps the brush marks,
writes <id>_super<k>_<hash>.webp at full and half size and the file lists into fxart.js. Usage: finish_fx.py RENDER_DIR GAME_DIR"""
import glob, hashlib, os, re, sys
import numpy as np
from PIL import Image
from skimage.color import rgb2lab, lab2rgb
# ---------------- CONFIG ----------------
# measured Pigment colour of each mix -> target colour for Namiko's attacks (COLOR_FX.wave: ink, blue, white, light blue)
MAP = [((35, 50, 62), (12, 31, 74)), ((44, 110, 163), (47, 111, 214)), ((43, 103, 129), (31, 88, 176)), ((34, 86, 98), (24, 66, 140)),
       ((99, 177, 218), (99, 180, 240)), ((242, 232, 199), (250, 248, 238)), ((254, 243, 217), (255, 255, 250)),
       # colours these mixes really dried to in this picture (round 3)
       ((25, 158, 196), (99, 180, 240)), ((20, 120, 175), (47, 111, 214)), ((8, 92, 110), (31, 88, 176)),
       ((200, 210, 203), (246, 250, 252))]
# paint thinner than the first alpha is dropped, thicker than the second is made solid (thin paint must not let the arena through)
SOLID = (.08, .30)
# leo 2026-12-26 (card): "Yes, but Pigment's own teal" = PULL 0, the colours stay as they came out of Pigment (1 = the bright COLOR_FX blue)
# share of the way to the target, softness of the colour neighbourhood in Lab units, webp quality
PULL, SOFT, Q = 0.0, 9.0, 86
# the foam strip for the wind-up: top row and height in the picture (same as FY and FH in fxart.js)
FY, FH = 672, 160
# ----------------------------------------
lab = lambda c: rgb2lab(np.array(c, float).reshape(-1, 1, 3) / 255).reshape(-1, 3)
def grade(im):
    a = np.asarray(im.convert('RGBA')).astype(float) / 255; P = rgb2lab(a[..., :3]).reshape(-1, 3)
    A = lab([m[0] for m in MAP]); T = lab([m[1] for m in MAP]); out = P.copy()
    for i in range(0, len(P), 100000):
        d = np.sqrt(((P[i:i + 100000, None] - A[None]) ** 2).sum(2)); d -= d.min(1, keepdims=True); w = np.exp(-d / SOFT); w /= w.sum(1, keepdims=True)
        out[i:i + 100000] += PULL * (w @ (T - A))
    al = np.clip((a[..., 3] - SOLID[0]) / (SOLID[1] - SOLID[0]), 0, 1); a[..., 3] = al * al * (3 - 2 * al)
    return Image.fromarray((np.clip(np.dstack([lab2rgb(out.reshape(a.shape[0], a.shape[1], 3)), a[..., 3]]), 0, 1) * 255).round().astype(np.uint8))
def main(src, game):
    os.makedirs(f'{game}/fx', exist_ok=True); big, small = [], []
    for old in glob.glob(f'{game}/fx/wave_super*.webp'): os.remove(old)
    for k in range(4):
        im = grade(Image.open(f'{src}/wave_super_{k}.png'))
        for size, L, tag in ((1, big, ''), (.5, small, 's')):
            q = im if size == 1 else im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
            t = f'{game}/fx/tmp.webp'; q.save(t, quality=Q, method=6); n = f'wave_super{k}{tag}_{hashlib.sha256(open(t, "rb").read()).hexdigest()[:8]}.webp'; os.replace(t, f'{game}/fx/{n}'); L.append(n)
            print(n, q.size, os.path.getsize(f'{game}/fx/{n}') // 1024, 'KB')
    # foam strip: the first picture with only the foam at the foot kept (outline from the painting plan, great_wave.py)
    import great_wave as gw, paint_nocturne as pn
    pn.W, pn.H = gw.CW, gw.CH; pn.MIX = dict(gw.ps.MIX, foamw=gw.FOAM_MIX); pn.preview([s for s in gw.paint(0) if s['frame'] > 5.5], '/tmp/foot.png')
    from scipy import ndimage
    m = ndimage.gaussian_filter(ndimage.binary_dilation(np.asarray(Image.open('/tmp/foot_mask.png')) > 0, iterations=3).astype(float), 1.2)
    f = np.asarray(grade(Image.open(f'{src}/wave_super_0.png'))).copy(); f[..., 3] = (f[..., 3] * m).astype(np.uint8); im = Image.fromarray(f).crop((0, FY, gw.CW, FY + FH))
    for size, L, tag in ((1, big, ''), (.5, small, 's')):
        q = im if size == 1 else im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
        t = f'{game}/fx/tmp.webp'; q.save(t, quality=Q, method=6); n = f'wave_superfoot{tag}_{hashlib.sha256(open(t, "rb").read()).hexdigest()[:8]}.webp'; os.replace(t, f'{game}/fx/{n}'); L.append(n); print(n, q.size)
    s = open(f'{game}/fxart.js').read()
    s = re.sub(r"FILES: \[[^\]]*\], SMALL: \[[^\]]*\]", f"FILES: {big}, SMALL: {small}", s); open(f'{game}/fxart.js', 'w').write(s)
main(*sys.argv[1:])
