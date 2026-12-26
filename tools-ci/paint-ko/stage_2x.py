"""Double-size arenas: the same painting run as stage_color.py (same seed, same strokes, same decisions), with every brush stroke also laid on a
canvas twice as large. Nothing is upscaled. Usage: stage_2x.py <stage> <out dir>; writes <stage>_{far,near}_2x.png and the 1x pair to compare."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
import paint_stage as PS
K = 2
def sc(p): return [tuple(v * K for v in q) if isinstance(q, (tuple, list)) else q * K for q in p]
class Dual:
    """an ImageDraw pair: 1x as before, 2x with the same coordinates and widths times K"""
    def __init__(s, a, b): s.a, s.b = ImageDraw.Draw(a), ImageDraw.Draw(b)
    def __getattr__(s, n):
        fa, fb = getattr(s.a, n), getattr(s.b, n)
        def f(xy, *p, **k): fa(xy, *p, **k); k2 = dict(k); (k2.update(width=k.get('width', 1) * K) if 'width' in k or n in ('line', 'arc') else None); fb(sc(xy), *p, **k2)
        return f
class Img:
    def __init__(s, a, b): s.a, s.b = a, b
    def copy(s): return Img(s.a.copy(), s.b.copy())
class Layer(PS.Layer):
    def __init__(s, w, h, rgba):
        super().__init__(w, h, rgba); s.big = {n: Image.new(getattr(s, n).mode, (w * K, h * K), getattr(s, n).getpixel((0, 0))) for n in ('base', 'flow', 'mask', 'reg')}
        for d, n in (('bd', 'base'), ('fd', 'flow'), ('md', 'mask'), ('rd', 'reg')): setattr(s, d, Dual(getattr(s, n), s.big[n]))
BIG = []
src = open(PS.__file__).read(); a = src.index('def paint(L, st'); b = src.index('def build_nocturne'); body = src[a:b]
def rep(o, n):
    global body
    assert body.count(o) == 1, o; body = body.replace(o, n)
rep("(lambda im: (im, ImageDraw.Draw(im)))(L.base.copy())", "(lambda im: (im, Dual(im.a, im.b)))(Img(L.base, L.big['base']).copy())")
rep("hgt = Image.new('L', (L.w, L.h), 128); hd = ImageDraw.Draw(hgt)", "hgt = Image.new('L', (L.w, L.h), 128); hgt2 = Image.new('L', (L.w * K, L.h * K), 128); hd = Dual(hgt, hgt2)")
i = body.index('    # relief: gradient'); tail = body[i:]; body = body[:i]
rep("    return img", "    return img") if "    return img" in body else None
body += '''    out = []
    for k, hg, bs, rg, mk in ((1, hgt, L.base, reg, L.mask), (K, hgt2, L.big['base'], np.asarray(L.big['reg']), L.big['mask'])):
        hm = np.asarray(hg.filter(ImageFilter.GaussianBlur(1.2 * k))).astype(float) / 255; gy, gx = np.gradient(hm); lx, ly = CONFIG['LIGHT']
        shade = -(gx * lx + gy * ly) * 12 * k * st.get('relief', CONFIG['RELIEF']); o = np.asarray(bs).astype(float) / 255
        for gi, (im, _d) in canv.items():
            m = rg == gi; o[m] = np.asarray(im.a if k == 1 else im.b).astype(float)[m] / 255
        img = Image.fromarray((np.clip(o + shade[..., None], 0, 1) * 255).astype(np.uint8))
        if L.rgba: img = img.convert('RGBA'); img.putalpha(mk)
        out.append(img)
    BIG.append(out[1]); return out[0]
'''
PS.Layer = Layer; PS.__dict__.update(K=K, Dual=Dual, Img=Img, BIG=BIG); exec(body, PS.__dict__)
sid, out = sys.argv[1], sys.argv[2]
code = open(PS.__file__.replace('paint_stage', 'stage_color')).read(); code = code[:code.index('PS.main()')]; exec(code)
st['_id'] = sid; PS.RNG = np.random.default_rng(st['seed']); far, near = {'nocturne': PS.build_nocturne}.get(sid, PS.build_generic)(st)
# stage_color's light fall-off on the near layer, in world units, at both sizes
def fall(im, z):
    if 'fall' not in c: return im
    im = np.asarray(im).astype(float).copy(); y0, y1, k = c['fall']; y = np.arange(im.shape[0]) / z + PS.CONFIG['TOP']; t = np.clip((y - y0) / (y1 - y0), 0, 1); t = t * t * (3 - 2 * t)
    g = 1 - (1 - k) * t; g[y >= 414] = 1; im[:, :int(c['fall_x'] * z), :3] *= g[:, None, None]; return Image.fromarray(im.astype(np.uint8), 'RGBA')
Z = PS.CONFIG['Z']; far.save(f'{out}/{sid}_far.png'); fall(near, Z).save(f'{out}/{sid}_near.png'); BIG[0].save(f'{out}/{sid}_far_2x.png'); fall(BIG[1], Z * K).save(f'{out}/{sid}_near_2x.png')
print(sid, far.size, BIG[0].size, BIG[1].size)
