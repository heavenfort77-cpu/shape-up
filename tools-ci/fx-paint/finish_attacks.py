"""Pigment renders of attacks.py -> one or two picture sheets per painter (webp, full and half size) and the picture table in fxart.js.
Colours stay as they came out of Pigment (leo 2026-12-26). Usage: finish_attacks.py RENDER_DIR META_JSON GAME_DIR"""
import multiprocessing, glob, hashlib, json, os, re, sys
import numpy as np
from PIL import Image
# ---------------- CONFIG ----------------
# paint thinner than the first alpha is dropped, thicker than the second is made solid (Pigment leaves whites see-through)
SOLID = (.08, .30)
# most px per game unit in the sheets (2x canvas at zoom 1.82), sheet size, gap between pictures, webp quality
UMAX, SIDE, GAP, Q = 3.64, 1024, 4, 86
# the warning sketches are kept at this share of the painted pictures' sharpness
TELL = .6
# ----------------------------------------
IDS = ['swirl', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot']
def clean(p):
    a = np.asarray(Image.open(p).convert('RGBA')).astype(float); m = p[:-4] + '_mask.png'
    if os.path.exists(m): a[..., 3] = np.asarray(Image.open(m).convert('L').resize((a.shape[1], a.shape[0]))).astype(float)
    al = np.clip((a[..., 3] / 255 - SOLID[0]) / (SOLID[1] - SOLID[0]), 0, 1); a[..., 3] = 255 * al * al * (3 - 2 * al); return Image.fromarray(a.round().astype(np.uint8))
def shelves(R, n):
    """R = [(key, w, h)]: rows of pictures, tallest first; None when they do not fit n sheets"""
    pos = {}; s = x = y = row = 0
    for key, w, h in sorted(R, key=lambda r: -r[2]):
        if w > SIDE: return None
        if x + w > SIDE: x = 0; y += row + GAP; row = 0
        if y + h > SIDE: s += 1; x = y = row = 0
        if s >= n: return None
        pos[key] = (s, x, y); x += w + GAP; row = max(row, h)
    return pos
def pack(job):
    """one painter: all sources in order, returns its PIC and SH entries"""
    pid, srcs, game = job; PIC = {}; SH = {}
    for src, M in srcs:
        im = {}
        for n in [n for n in M if n.split('_')[0] == pid]:
            c = clean(f'{src}/{n}.png'); b = c.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox(); m = M[n]; k = m['W'] / m['u'] / c.width; im[n] = (c.crop(b), (b[0] - c.width / 2) * k, (b[1] - c.height / 2) * k, k)
        if not im: continue
        fit = None; SH.setdefault(pid, [[], []]); base = len(SH[pid][0])
        for n in (1, 2, 3, 4):
            for u in np.arange(UMAX, 2.4 if n < 4 else 1.5, -.08):
                R = [(q, max(2, round(v[0].width * v[3] * u * (TELL if q.endswith('_t') else 1))), max(2, round(v[0].height * v[3] * u * (TELL if q.endswith('_t') else 1)))) for q, v in im.items()]; fit = shelves(R, n)
                if fit: break
            if fit: break
        used = [1] * n; hs = [max(fit[q][2] + h for q, w, h in R if fit[q][0] == i) for i in range(n)]; S = [Image.new('RGBA', (SIDE, (h + 7) // 8 * 8)) for h in hs]
        for q, w, h in R:
            s, x, y = fit[q]; c, ox, oy, k = im[q]; a = np.asarray(c).astype(float); al = a[..., 3:] / 255; P = Image.merge('RGBA', [Image.fromarray(ch).resize((w, h), Image.LANCZOS) if 0 else Image.fromarray(np.clip(np.asarray(Image.fromarray(ch.astype(np.float32)).resize((w, h), Image.LANCZOS)), 0, 255).astype(np.uint8)) for ch in (a[..., 0] * al[..., 0], a[..., 1] * al[..., 0], a[..., 2] * al[..., 0], a[..., 3])])
            p = np.asarray(P).astype(float); A = np.maximum(p[..., 3:] / 255, 1e-3); p[..., :3] = np.clip(p[..., :3] / A, 0, 255); S[s].paste(Image.fromarray(p.round().astype(np.uint8)), (x, y))
            name, fr = q.rsplit('_', 1); e = PIC.setdefault(name, dict(w=M[q]['w'], h=M[q]['h'], p=[None] * 3)); e['p'][2 if fr == 't' else int(fr)] = [base + s, x, y, w, h, round(ox, 2), round(oy, 2), round(c.width * k, 2), round(c.height * k, 2)]
        kb = 0
        for i, im_ in enumerate(S):
            for j, tag in enumerate(('', 's')):
                o = im_ if not j else im_.resize((im_.width // 2, im_.height // 2), Image.LANCZOS); t = f'{game}/fx/tmp_{pid}.webp'; o.save(t, quality=Q, method=6); f = f'{pid}_sheet{base + i}{tag}_{hashlib.sha256(open(t, "rb").read()).hexdigest()[:8]}.webp'; os.replace(t, f'{game}/fx/{f}'); SH[pid][j].append(f); kb += os.path.getsize(f'{game}/fx/{f}') // 1024 if not j else 0
        print(pid, 'sheets', [s.size for s in S], 'px per unit', round(float(u), 2), kb, 'KB')
    return PIC, SH
def main(src, meta, game, *more):
    """more = SRC2 META2 of the new moves: packed into sheets of their own, so the first sheets never change"""
    PIC = {}; SH = {}; os.makedirs(f'{game}/fx', exist_ok=True)
    for old in glob.glob(f'{game}/fx/*_sheet*.webp'): os.remove(old)
    srcs = [(a, json.load(open(b))) for a, b in [(src, meta)] + list(zip(more[::2], more[1::2]))]
    with multiprocessing.Pool(3) as po:
        for p, h in po.imap(pack, [(pid, srcs, game) for pid in IDS]): PIC.update(p); SH.update(h)
    s = open(f'{game}/fxart.js').read(); js = lambda o: json.dumps(o, separators=(',', ':')).replace('"', "'")
    s, a = re.subn(r'(// SHEETS\n    SHEETS: ).*', lambda m: m[1] + js(SH) + ',', s); s, b = re.subn(r'(// PIC\n    PIC: ).*', lambda m: m[1] + js(PIC) + ',', s); assert a == b == 1; open(f'{game}/fxart.js', 'w').write(s)
if __name__ == '__main__': main(*sys.argv[1:])
