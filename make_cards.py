"""Select-screen cards, Stage 0 (line sketch in klad): each card is a small painting of the fighter in their own style.
Fighter = that fighter's approved-pose Stage 0 strokes; background = the style's motif, drawn behind the fighter.
Usage: make_cards.py <id>  -> cards/<id>/strokes.json (then run_cards.sh renders it in klad)."""
import json, math, sys, os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
# card canvas px (in-game card 195x170, so 4x)
CW, CH = 800, 700
# fighter height share of the card, fighter centre x share, ground y px
FIG_H, FIG_X, GROUND = .86, .60, 680
# background motif line width px, frame width px
BG_W, FRAME_W = 3.5, 6
SRC = {'nocturne': 's3/strokes.json'}
R = np.random.default_rng(7)
def poly(pts, w=BG_W, p=.8): return {'w': w, 'pts': [(float(x), float(y), p) for x, y in pts]}
def circle(cx, cy, r, w=BG_W, a0=0, a1=360, n=None):
    n = n or max(12, int(r * abs(a1 - a0) / 40)); return poly([(cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)], w)
def spiral(cx, cy, r0, r1, turns, w=BG_W, rot=0):
    n = int(60 * turns); return poly([(cx + (r0 + (r1 - r0) * t) * math.cos(rot + 2 * math.pi * turns * t), cy + (r0 + (r1 - r0) * t) * math.sin(rot + 2 * math.pi * turns * t)) for t in np.linspace(0, 1, n)], w)
def wavy(x0, x1, y, amp, per, w=BG_W, ph=0): return poly([(x, y + amp * math.sin(ph + 2 * math.pi * x / per)) for x in np.arange(x0, x1, 6)], w)
def tri(cx, cy, r, rot, w=BG_W): return poly([(cx + r * math.cos(rot + k * 2 * math.pi / 3), cy + r * math.sin(rot + k * 2 * math.pi / 3)) for k in range(4)], w)
def motif(fid):
    S = []
    if fid == 'nocturne':
        S += [spiral(180, 170, 8, 90, 2.2, 4.5), spiral(420, 110, 6, 60, 1.8), spiral(80, 360, 6, 50, 1.5)]
        S += [wavy(0, CW, 260 + 40 * k, 14, 260, ph=k) for k in range(2)]
        S += [circle(680, 110, 55, 5, 40, 320), circle(700, 100, 45, 4, 60, 300)]
        for x, y in R.uniform([20, 20], [CW - 20, 330], (9, 2)): S += [circle(x, y, 9, 3)] + [poly([(x + 14 * math.cos(a), y + 14 * math.sin(a)), (x + 24 * math.cos(a), y + 24 * math.sin(a))], 2.5) for a in np.linspace(0, 2 * math.pi, 7)[:-1]]
        S += [poly([(60 + 14 * math.sin(t * 7), 680 - 520 * t) for t in np.linspace(0, 1, 40)], 4)]
        S += [poly([(0, 600), (90, 560), (150, 600), (240, 550), (330, 600), (420, 570)], 4)]
    elif fid == 'grid':
        xs = [90, 260, 520, 700]; ys = [150, 420, 590]
        S += [poly([(x, 20), (x, CH - 20)], float(R.choice([5, 8, 11]))) for x in xs] + [poly([(20, y), (CW - 20, y)], float(R.choice([5, 8, 11]))) for y in ys]
        S += [poly([(170, 420), (170, 590)], 6), poly([(380, 20), (380, 150)], 6), poly([(610, 590), (610, CH - 20)], 6)]
    elif fid == 'constellation':
        for cx, cy, r in ((150, 140, 70), (620, 120, 45), (110, 480, 40), (700, 560, 55)): S += [circle(cx, cy, r, 4), circle(cx, cy, r * .55, 3)]
        S += [tri(300, 90, 50, .3), tri(520, 300, 40, 1.4), tri(60, 640, 35, 2.2), tri(380, 600, 30, .9)]
        S += [poly([(0, 40), (CW, 420)], 3), poly([(40, CH), (520, 0)], 3), poly([(250, CH), (CW, 200)], 2.5), poly([(0, 300), (300, 330)], 5)]
        S += [poly([(x, 380), (x + 10, 380)], 4) for x in range(20, 200, 22)]
    elif fid == 'mosaic':
        for y in range(30, CH - 30, 34):
            for x in range(30, 330, 34):
                if R.random() < .75: S.append(poly([(x, y), (x + 24, y), (x + 24, y + 24), (x, y + 24), (x, y)], 2.5))
        S += [spiral(560, 140, 4, 40, 2.5, 4), spiral(700, 330, 4, 32, 2.2, 4), spiral(140, 380, 4, 36, 2.3, 4.5)]
        S += [spiral(620, 520, 6, 70, 1.6, 4, 1.0), spiral(470, 300, 5, 55, 1.4, 4, 2.0)]
        S += [poly([(560, CH - 20), (560, 200)], 5), circle(140, 380, 52, 3), circle(560, 140, 56, 3)]
    elif fid == 'wave':
        # great curl: body rises from the bottom left, the crest rolls over to the right and curls inward
        def bez(P, n=40):
            P = np.array(P, float); t = np.linspace(0, 1, n)[:, None]
            return list(map(tuple, (1 - t) ** 3 * P[0] + 3 * (1 - t) ** 2 * t * P[1] + 3 * (1 - t) * t ** 2 * P[2] + t ** 3 * P[3]))
        outer = bez([(20, 660), (30, 380), (80, 140), (210, 90)])
        # the crest rolls over and breaks downward into a hook (open, never a closed circle)
        hook = bez([(210, 90), (300, 80), (330, 160), (280, 215)], 24)
        S += [poly(outer + hook[1:], 6), poly(bez([(280, 215), (250, 200), (245, 170), (268, 152)], 10), 4)]
        for k in range(4, 22, 3):
            x, y = hook[k]; S += [poly([(x, y), (x + 10, y + 22), (x + 2, y + 14), (x - 4, y + 26)], 3)]
        S += [poly(bez([(110, 660), (110, 480), (140, 300), (220, 250)]), 4), poly(bez([(200, 660), (205, 520), (225, 400), (280, 330)]), 3)]
        for k in range(28, 38, 3):
            x, y = outer[k]; a0 = math.atan2(outer[k + 1][1] - y, outer[k + 1][0] - x) - math.pi / 2
            S += [poly([(x + 26 * math.cos(a0 + d) , y + 26 * math.sin(a0 + d)) for d in np.linspace(-.9, .9, 6)] + [(x, y)], 3)]
        S += [poly([(600, 600), (680, 500), (760, 600)], 4), poly([(651, 540), (664, 552), (676, 536), (690, 552), (708, 540)], 3)]
        S += [wavy(0, CW, 650 + 16 * k, 8, 90, 3, k) for k in range(2)]
        S += [circle(x, y, 4, 2.5) for x, y in R.uniform([360, 60], [520, 300], (10, 2))]
    elif fid == 'howl':
        S += [wavy(0, CW, 40 + 42 * k, 18 + 4 * (k % 2), 300 + 30 * k, 5 if k % 2 else 3.5, k * .8) for k in range(7)]
        S += [poly([(0, CH - 40 - 60 * k), (CW, 260 - 20 * k)], 4) for k in range(3)]
        S += [poly([(x, CH - 40 - (CH - 300) * x / CW), (x, CH - 160 - (CH - 300) * x / CW)], 4) for x in range(60, CW, 120)]
        S += [wavy(0, 380, 360 + 30 * k, 16, 200, 3, 2 * k) for k in range(3)]
    elif fid == 'dot':
        S += [poly([(0, 300), (CW, 285)], 3), wavy(0, CW, 360, 6, 160, 3), wavy(0, CW, 420, 5, 140, 3, 1)]
        for cx, cy, r in ((120, 170, 90), (330, 140, 70), (700, 190, 80)):
            S += [poly([(cx, cy + r * .8), (cx + 6, 300)], 5)]
            S += [circle(cx + r * math.cos(a) * (1 + .1 * R.standard_normal()), cy + r * .8 * math.sin(a), 3, 3) for a in np.linspace(0, 2 * math.pi, 46)]
        S += [circle(x, y, 2.5, 3) for x, y in R.uniform([10, 440], [CW - 10, CH - 20], (90, 2))]
        S += [circle(600, 380, 60, 3, 190, 350), poly([(600, 380), (600, 470)], 3)]
    return S
def fit(fid):
    d = json.load(open(SRC.get(fid, f's/{fid}/strokes.json')))
    P = np.concatenate([np.array([p[:2] for p in s['pts']]) for s in d['strokes'] if s['pts']])
    x0, y0 = np.percentile(P, .2, 0); x1, y1 = np.percentile(P, 99.8, 0)
    s = FIG_H * CH / (y1 - y0); tx = FIG_X * CW - s * (x0 + x1) / 2; ty = GROUND - s * y1
    out = [{'w': float(max(2.5, st['w'] * s * 1.3)), 'pts': [(x * s + tx, y * s + ty, p) for x, y, p in st['pts']], **({'trace': 1} if st.get('trace') else {})} for st in d['strokes'] if len(st['pts']) > 1]
    return out, d
def occluder(fig):
    im = Image.new('L', (CW, CH), 0); dr = ImageDraw.Draw(im)
    for s in fig: dr.line([p[:2] for p in s['pts']], fill=255, width=int(s['w'] + 8))
    m = np.asarray(im) > 0; m = ndimage.binary_closing(m, iterations=14); m = ndimage.binary_fill_holes(m)
    return ndimage.binary_dilation(m, iterations=6)
def clip(strokes, m):
    out = []
    for s in strokes:
        pts = s['pts']; dense = []
        for a, b in zip(pts, pts[1:]):
            n = max(1, int(math.dist(a[:2], b[:2]) / 3))
            dense += [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]) for t in np.linspace(0, 1, n, endpoint=False)]
        dense.append(pts[-1]); run = []
        for p in dense:
            x, y = int(p[0]), int(p[1]); inside = 0 <= x < CW and 0 <= y < CH and not m[y, x] and 14 < x < CW - 14 and 14 < y < CH - 14
            if inside: run.append(p)
            elif len(run) > 1: out.append({'w': float(s['w']), 'pts': [tuple(map(float, q)) for q in run]}); run = []
            else: run = []
        if len(run) > 1: out.append({'w': float(s['w']), 'pts': [tuple(map(float, q)) for q in run]})
    return out
if __name__ == '__main__':
    fid = sys.argv[1]; fig, d = fit(fid); bg = clip(motif(fid), occluder(fig))
    frame = [poly([(10, 10), (CW - 10, 10), (CW - 10, CH - 10), (10, CH - 10), (10, 10)], FRAME_W)]
    os.makedirs(f'cards/{fid}', exist_ok=True)
    json.dump({'canvas': [CW, CH], 'ink': d['ink'], 'paper': d['paper'], 'strokes': bg + fig + frame}, open(f'cards/{fid}/strokes.json', 'w'))
    print(fid, 'bg', len(bg), 'fig', len(fig))
