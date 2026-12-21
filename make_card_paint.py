"""Select-screen cards, painted (leo approved the Stage 0 line cards 2026-12-20): one Pigment Studio recording per card.
Background painted in the art style's own technique and palette (stages 0-2, each left to dry), then the fighter's own
paint strokes (the round 11 sprite recording) scaled into the card (stages 3+). Colour is graded in code afterwards
(route A, grade_cards.py). Usage: make_card_paint.py OUTDIR [ids...]"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage, spatial
import paint_nocturne as pn
import paint_nocturne_r4 as r4
import paint_fighter as pf
import paint_styles as ps
import make_cards as mc

# ---------------- CONFIG ----------------
# card canvas px (in-game card 195x170, so about 4x)
CW, CH = mc.CW, mc.CH
# fighter height share of the card, fighter centre x share, feet y px (same as the approved Stage 0 cards)
FIG_H, FIG_X, GROUND = mc.FIG_H, mc.FIG_X, mc.GROUND
# smallest brush px after scaling the fighter down into the card
MIN_D = 2.5
# base coat: stroke spacing, length, brush px
BASE_GAP, BASE_LEN, BASE_D = 20, 120, 34
# texture pass: stroke spacing, length, brush px
TEX_GAP, TEX_LEN, TEX_D = 11, 70, 12
# pointillist dots: pitch and size px
DOT_PITCH, DOT_D = 9, 10
# motif line width multiplier (Stage 0 line width -> brush px)
LINE_K = 1.7
# random seed so every run gives the same card
SEED = 11
# ----------------------------------------

R = random.Random(SEED)
MIX = dict(ps.MIX)
MIX.update({
    # card greens (the 'green' recipe dried grey-violet (152,126,153) in round 5): Hansa yellow + phthalo, sienna to warm
    "leafdk": [.30, .25, 0, 0, 0, .20, 0, .25],
    "grass": [.62, .18, 0, .12, 0, .08, 0, 0],
})
pn.MIX = r4.MIX = pf.MIX = MIX
yy, xx = np.mgrid[0:CH, 0:CW]

def pick(weights):
    """weights: list of (mix, share) -> a mix chooser for strokes_in"""
    tot = sum(w for _, w in weights)
    def f(x, y):
        r = R.random() * tot
        for m, w in weights:
            if r < w: return m
            r -= w
        return weights[-1][0]
    return f
def const(m): return lambda x, y: m
def polym(pts):
    im = Image.new("L", (CW, CH), 0); ImageDraw.Draw(im).polygon([tuple(map(float, p[:2])) for p in pts], fill=1); return np.asarray(im) > 0
def disc(cx, cy, r, ry=None): return np.hypot((xx - cx) / r, (yy - cy) / (ry or r)) < 1
def field_h(): return np.ones((CH, CW)), np.zeros((CH, CW))
def field_angle(a): return np.full((CH, CW), math.cos(a)), np.full((CH, CW), math.sin(a))
def field_swirl(centres, flow=(1.0, 0.0)):
    tx = np.full((CH, CW), float(flow[0])); ty = np.full((CH, CW), float(flow[1]))
    for cx, cy, r, k in centres:
        dx, dy = xx - cx, yy - cy; d = np.hypot(dx, dy) + 1e-3; w = k * np.exp(-(d / r) ** 2) * 3
        tx += -dy / d * w; ty += dx / d * w
    n = np.hypot(tx, ty) + 1e-6; return tx / n, ty / n
def fill(mask, F, gap, length, diam, mixf, frame, brush="filbert", wobble=0):
    return pf.strokes_in(mask, F, gap, length, diam, mixf, frame, brush=brush, wobble=wobble)
def dots(mask, mixf, frame, pitch=DOT_PITCH, d=DOT_D):
    return [r4.S("round", mixf(x, y), d * R.uniform(.8, 1.15), [(x, y, .9)], frame, round_pressure=True) for x, y in pf.seeds(mask, pitch)]
def line(p, mix, frame, brush="round", k=LINE_K):
    kw = {"round_pressure": True} if brush == "round" else {}
    return r4.S(brush, mix, max(MIN_D, p["w"] * k), [(float(a), float(b), .9) for a, b, _ in p["pts"]], frame, **kw)
def lines(ps_, mix, frame, occ, brush="round", k=LINE_K):
    return [line(p, mix, frame, brush, k) for p in mc.clip(ps_, occ)]
ALL = np.ones((CH, CW), bool)

# ---------------- backgrounds, one per art style ----------------
def bg_nocturne(occ):
    """swirling night sky, crescent moon and haloed stars, flame cypress at the left, sleeping village below"""
    S = []; sky = yy < 540; town = ~sky
    F = field_swirl([(180, 170, 120, 1.2), (420, 110, 80, 1.0), (80, 360, 70, .9), (300, 280, 140, -.5)])
    S += fill(sky, F, BASE_GAP, BASE_LEN, BASE_D, const("deepblue"), 0)
    S += fill(town, field_h(), BASE_GAP, BASE_LEN, BASE_D, const("night"), 0)
    S += fill(sky, F, TEX_GAP, TEX_LEN, TEX_D, pick([("deepblue", .25), ("cobalt", .35), ("sky", .28), ("moonsky", .12)]), 1)
    S += fill(sky & (yy > 430), field_h(), 14, 90, 14, pick([("cobalt", .5), ("night", .3), ("sky", .2)]), 1)
    S += fill(town, field_h(), 13, 50, 12, pick([("night", .4), ("umber", .3), ("cobalt", .3)]), 1)
    moon = disc(680, 110, 55) & ~disc(705, 95, 46)
    stars = [(x, y) for x, y in mc.R.uniform([20, 20], [CW - 20, 330], (9, 2))]
    for x, y in stars:
        S += fill(disc(x, y, 30) & ~disc(x, y, 12), field_swirl([(x, y, 40, 3)], (0, 0)), 6, 40, 6, pick([("streakgold", .5), ("moonsky", .5)]), 1)
    # spirals laid with the knife in pale blue, moon and stars in chrome and yellow
    sp = [mc.spiral(180, 170, 8, 90, 2.2, 4.5), mc.spiral(420, 110, 6, 60, 1.8), mc.spiral(80, 360, 6, 50, 1.5)]
    S += lines(sp, "moonsky", 2, occ, k=2.2) + lines(sp, "sky", 2, occ, k=1.0)
    S += fill(moon, field_swirl([(680, 110, 60, 3)], (0, 0)), 6, 40, 9, pick([("chrome", .6), ("yellow", .4)]), 2)
    for x, y in stars: S += fill(disc(x, y, 11), field_swirl([(x, y, 12, 3)], (0, 0)), 5, 20, 7, pick([("chrome", .5), ("yellow", .5)]), 2)
    # cypress: dark flame, vertical wavy strokes
    cyp = polym([(60 + 30 * math.sin(t * 7) + 34 * (1 - t), 690 - 560 * t) for t in np.linspace(0, 1, 30)] +
                [(60 + 30 * math.sin(t * 7) - 34 * (1 - t), 690 - 560 * t) for t in np.linspace(1, 0, 30)]) & ~occ
    S += fill(cyp, field_angle(-math.pi / 2), 7, 60, 9, pick([("hair_blk", .5), ("leafdk", .3), ("umber", .2)]), 2, wobble=4)
    roofs = [mc.poly([(0, 600), (90, 560), (150, 600), (240, 550), (330, 600), (420, 570)], 4)]
    S += lines(roofs, "cobalt", 2, occ)
    for x in range(30, 420, 60): S.append(r4.S("flat", "chrome", 6, [(x, 625, .9), (x + 6, 625, .9)], 2))
    return S

def bg_grid(occ):
    """Mondrian: off-white field, primary cells, black bars painted flat and left to dry"""
    S = []; X = [20, 90, 260, 520, 700, 780]; Y = [20, 150, 420, 590, 680]
    S += fill(ALL, field_h(), 16, 140, 26, pick([("white", .7), ("white_sh", .3)]), 0, brush="flat")
    cells = {("red"): [(1, 1)], ("mblue"): [(0, 2), (4, 3)], ("yellow"): [(3, 0)], ("black"): [(4, 0)]}
    for mix, cs in cells.items():
        for i, j in cs:
            m = (xx > X[i]) & (xx < X[i + 1]) & (yy > Y[j]) & (yy < Y[j + 1])
            S += fill(m, field_h(), 10, 160, 18, const(mix), 1, brush="flat")
    xs, ys = [90, 260, 520, 700], [150, 420, 590]
    P = [mc.poly([(x, 10), (x, CH - 10)], w) for x, w in zip(xs, (8, 5, 11, 8))] + [mc.poly([(10, y), (CW - 10, y)], w) for y, w in zip(ys, (11, 8, 5))]
    P += [mc.poly([(170, 420), (170, 590)], 6), mc.poly([(380, 10), (380, 150)], 6), mc.poly([(610, 590), (610, CH - 10)], 6)]
    S += lines(P, "black", 2, occ, brush="flat", k=1.5)
    return S

def bg_constellation(occ):
    """Kandinsky: warm cream ground with a cool upper wash, coloured circles inside black rings, triangles, black lines"""
    S = []
    S += fill(ALL, field_angle(.35), BASE_GAP, BASE_LEN, BASE_D, const("paper"), 0)
    S += fill(yy < 260, field_angle(.35), 14, 80, 18, pick([("white_sh", .6), ("paper", .4)]), 1)
    circ = [((150, 140, 70), "violet", "mblue"), ((620, 120, 45), "yellow", "red"), ((110, 480, 40), "mblue", "yellow"), ((700, 560, 55), "red", "violet")]
    for (cx, cy, r), a, b in circ:
        S += fill(disc(cx, cy, r) & ~disc(cx, cy, r * .55) & ~occ, field_swirl([(cx, cy, r, 3)], (0, 0)), 8, 50, 12, const(a), 1)
        S += fill(disc(cx, cy, r * .55) & ~occ, field_swirl([(cx, cy, r, 3)], (0, 0)), 7, 40, 10, const(b), 1)
    tris = [((300, 90, 50, .3), "yellow"), ((520, 300, 40, 1.4), "red"), ((60, 640, 35, 2.2), "mblue"), ((380, 600, 30, .9), "violet")]
    for (cx, cy, r, rot), mix in tris:
        S += fill(polym(mc.tri(cx, cy, r, rot)["pts"]) & ~occ, field_angle(rot), 7, 60, 10, const(mix), 1, brush="flat")
    P = [mc.circle(cx, cy, r, 4) for (cx, cy, r), _, _ in circ] + [mc.tri(*t[0]) for t in tris]
    P += [mc.poly([(0, 40), (CW, 420)], 3), mc.poly([(40, CH), (520, 0)], 3), mc.poly([(250, CH), (CW, 200)], 2.5), mc.poly([(0, 300), (300, 330)], 5)]
    P += [mc.poly([(x, 380), (x + 10, 380)], 4) for x in range(20, 200, 22)]
    S += lines(P, "black", 2, occ, k=1.3)
    return S

def bg_mosaic(occ):
    """Klimt: gold-leaf mosaic of black, white and gold tiles at the left, speckled dark-gold field with gold spirals"""
    S = []; left = xx < 330
    # c2: dark bronze field (was gold_dk: Gilda's gold dress melted into it at card size)
    S += fill(ALL, field_angle(-1.2), BASE_GAP, BASE_LEN, BASE_D, const("rust"), 0)
    S += dots(~left, pick([("gold_dk", .45), ("hair_brn", .35), ("gold", .2)]), 1, pitch=18, d=6)
    tile = pick([("gold", .32), ("gold_lt", .22), ("white", .12), ("black", .18), ("red_dk", .06), ("mblue", .05), ("teal", .05)])
    for y in range(30, CH - 30, 34):
        for x in range(30, 330, 34):
            if mc.R.random() < .75 and not occ[min(CH - 1, y + 12), min(CW - 1, x + 12)]:
                m = tile(x, y)
                for k in range(3): S.append(r4.S("flat", m, 9, [(x + 2, y + 4 + 8 * k, .9), (x + 22, y + 4 + 8 * k, .9)], 1))
    P = [mc.spiral(560, 140, 4, 40, 2.5, 4), mc.spiral(700, 330, 4, 32, 2.2, 4), mc.spiral(140, 380, 4, 36, 2.3, 4.5),
         mc.spiral(620, 520, 6, 70, 1.6, 4, 1.0), mc.spiral(470, 300, 5, 55, 1.4, 4, 2.0)]
    S += lines(P, "gold_lt", 2, occ, k=1.8)
    S += lines([mc.poly([(560, CH - 20), (560, 200)], 5), mc.circle(140, 380, 52, 3), mc.circle(560, 140, 56, 3)], "black", 2, occ)
    return S

def bg_wave(occ):
    """Hokusai woodblock: flat paper sky, the great indigo wave curling over at the left with clawed foam, small peak"""
    S = []
    def bez(P, n=40):
        P = np.array(P, float); t = np.linspace(0, 1, n)[:, None]
        return [tuple(q) for q in (1 - t) ** 3 * P[0] + 3 * (1 - t) ** 2 * t * P[1] + 3 * (1 - t) * t ** 2 * P[2] + t ** 3 * P[3]]
    outer = bez([(20, 660), (30, 380), (80, 140), (210, 90)]); hook = bez([(210, 90), (300, 80), (330, 160), (280, 215)], 24)
    inner = bez([(200, 660), (205, 520), (225, 400), (280, 330)])
    body = polym([(0, CH), (0, 660)] + outer + hook[1:] + [(280, 330)] + inner[::-1] + [(200, CH)])
    sea = yy > 630; sky = ~body & ~sea
    S += fill(sky, field_h(), BASE_GAP, 160, BASE_D, const("paper"), 0, brush="flat")
    S += fill(sky & (yy < 110), field_h(), 12, 160, 16, const("white_sh"), 1, brush="flat")
    S += fill(body | sea, field_h(), BASE_GAP, BASE_LEN, BASE_D, const("indigo"), 0, brush="flat")
    # wave stripes follow the crest curve: direction = tangent of the nearest point on the outer curve
    C = np.array(outer + hook[1:]); T = np.gradient(C, axis=0); T /= np.hypot(T[:, 0], T[:, 1])[:, None] + 1e-6
    _, ix = spatial.cKDTree(C).query(np.c_[xx.ravel(), yy.ravel()]); tx = T[ix, 0].reshape(CH, CW); ty = T[ix, 1].reshape(CH, CW)
    S += fill(body, (tx, ty), 9, 90, 9, pick([("indigo_dk", .35), ("indigo", .25), ("indigo_lt", .3), ("paper", .1)]), 1, brush="flat")
    S += fill(sea, field_h(), 9, 90, 9, pick([("indigo_dk", .3), ("indigo", .4), ("indigo_lt", .3)]), 1, brush="flat")
    peak = polym([(600, 600), (680, 500), (760, 600)]) & ~occ; cap = polym([(651, 540), (680, 500), (708, 540)]) & ~occ
    S += fill(peak & ~cap, field_h(), 6, 40, 8, const("indigo_lt"), 1, brush="flat") + fill(cap, field_h(), 5, 30, 6, const("white"), 2, brush="flat")
    # crest outline, foam claws and snow-flecks in white
    S += lines([mc.poly(outer + hook[1:], 6)], "indigo_dk", 2, occ, k=1.4)
    claws = []
    for k in range(4, 22, 3):
        x, y = hook[k]; claws += [mc.poly([(x, y), (x + 10, y + 22), (x + 2, y + 14), (x - 4, y + 26)], 3)]
    for k in range(28, 38, 3):
        x, y = outer[k]; a0 = math.atan2(outer[k + 1][1] - y, outer[k + 1][0] - x) - math.pi / 2
        claws += [mc.poly([(x + 26 * math.cos(a0 + d), y + 26 * math.sin(a0 + d)) for d in np.linspace(-.9, .9, 6)] + [(x, y)], 3)]
    # c2: white foam along the crest so the top reads as a curling wave, not a pillar
    crest = mc.poly(outer[24:] + hook[1:], 6)
    S += lines([crest], "white", 2, occ, k=3.0) + lines([crest], "indigo_lt", 2, occ, k=1.2)
    S += lines(claws, "white", 2, occ, k=2.2)
    S += lines([mc.wavy(0, CW, 650 + 16 * k, 8, 90, 3, k) for k in range(2)], "white", 2, occ)
    for x, y in mc.R.uniform([360, 60], [520, 300], (10, 2)):
        if not occ[int(y), int(x)]: S.append(r4.S("round", "white", 9, [(x, y, .9)], 2, round_pressure=True))
    return S

def bg_howl(occ):
    """Munch: blood-orange and ochre sky bands, swirling blue-black fjord, the bridge railing running down to the left"""
    S = []
    rail = lambda k, x: CH - 40 - 60 * k + ((260 - 20 * k) - (CH - 40 - 60 * k)) * x / CW
    deck = yy > rail(2, xx)
    horizon = 300 + 26 * np.sin(xx / 90)
    sky = ~deck & (yy < horizon); fjord = ~deck & ~sky
    band = lambda x, y: ["blood", "scream_or", "scream_och", "yellow", "scream_or", "blood", "scream_och"][int((y + 18 * math.sin(x / 50)) // 42) % 7]
    S += fill(sky, field_h(), BASE_GAP, BASE_LEN, BASE_D, const("scream_or"), 0, brush="round")
    S += fill(fjord, field_swirl([(200, 420, 120, 1.5), (520, 360, 120, -1.0)]), BASE_GAP, BASE_LEN, BASE_D, const("fjord"), 0)
    S += fill(deck, field_angle(math.atan2(rail(0, CW) - rail(0, 0), CW)), BASE_GAP, BASE_LEN, BASE_D, const("rust"), 0)
    S += fill(sky, field_h(), 10, 160, 13, band, 1, brush="round", wobble=7)
    S += fill(fjord, field_swirl([(200, 420, 120, 1.5), (520, 360, 120, -1.0)]), 10, 110, 12, pick([("fjord_dk", .45), ("fjord", .3), ("mblue_dk", .15), ("navy", .1)]), 1, brush="round")
    S += fill(deck, field_angle(math.atan2(rail(0, CW) - rail(0, 0), CW)), 10, 140, 12, pick([("rust", .35), ("hair_brn", .3), ("sienna", .2), ("scream_och", .15)]), 1, brush="round")
    P = [mc.poly([(0, rail(k, 0)), (CW, rail(k, CW))], 4) for k in range(3)]
    P += [mc.poly([(x, rail(0, x)), (x, rail(2, x))], 4) for x in range(60, CW, 120)]
    S += lines(P, "hair_brn", 2, occ, k=1.8)
    return S

def bg_dot(occ):
    """Seurat: a sunny park by the river, all in small separate dots over a thin dried underlayer"""
    S = []; sky = yy < 292 + xx * -15 / CW; water = ~sky & (yy < 360 + 6 * np.sin(xx / 25)); grass = ~sky & ~water
    trees = np.zeros((CH, CW), bool)
    for cx, cy, r in ((120, 170, 90), (330, 140, 70), (700, 190, 80)): trees |= disc(cx, cy, r, r * .8)
    shade = grass & (xx < 380) & (yy > 470)
    S += fill(sky & ~trees, field_h(), BASE_GAP, BASE_LEN, BASE_D, const("white_sh"), 0)
    S += fill(trees, field_h(), BASE_GAP, BASE_LEN, BASE_D, const("leafdk"), 0)
    S += fill(water, field_h(), BASE_GAP, BASE_LEN, BASE_D, const("teal"), 0)
    S += fill(grass, field_h(), BASE_GAP, BASE_LEN, BASE_D, const("grass"), 0)
    S += dots(sky & ~trees, pick([("white", .3), ("moonsky", .25), ("lilac", .15), ("yellow", .12), ("paper", .18)]), 1)
    S += dots(trees, pick([("navy", .25), ("sick", .3), ("leafdk", .25), ("teal", .1), ("yellow", .1)]), 1)
    S += dots(water, pick([("teal", .35), ("mblue", .25), ("white", .2), ("lilac", .1), ("orange", .1)]), 1)
    S += dots(grass & ~shade, pick([("grass", .35), ("sick", .2), ("yellow", .25), ("orange", .1), ("teal", .1)]), 1)
    S += dots(shade, pick([("navy", .3), ("sick", .25), ("lilac", .2), ("mblue", .15), ("orange", .1)]), 1)
    for cx, cy, r in ((120, 170, 90), (330, 140, 70), (700, 190, 80)):
        S += lines([mc.poly([(cx, cy + r * .8), (cx + 6, 300)], 5)], "hair_brn", 2, occ)
    par = (disc(600, 380, 60) & (yy < 380)) & ~occ
    S += dots(par, pick([("red", .5), ("navy", .3), ("orange", .2)]), 2, pitch=7, d=8)
    S += lines([mc.poly([(600, 380), (600, 470)], 3)], "navy", 2, occ)
    return S

BG = {'nocturne': bg_nocturne, 'grid': bg_grid, 'constellation': bg_constellation, 'mosaic': bg_mosaic,
      'wave': bg_wave, 'howl': bg_howl, 'dot': bg_dot}

# ---------------- the fighter, scaled from the round 11 sprite recording ----------------
XF = {}
def fighter(fid):
    pn.MEDIUM = ps.MEDIUM[fid]
    if fid == 'nocturne': st = r4.paint('ps4', 's3')[0]
    else: st = pf.paint(fid, f'r/{fid}/ps', f's/{fid}')
    P = np.concatenate([np.array([p[:2] for p in s["samples"]]) for s in st])
    x0, y0 = np.percentile(P, .2, 0); x1, y1 = np.percentile(P, 99.8, 0)
    s = FIG_H * CH / (y1 - y0); tx = FIG_X * CW - s * (x0 + x1) / 2; ty = GROUND - s * y1
    XF[fid] = (float(s), float(tx), float(ty))
    out = []
    for q in st:
        q = dict(q); q["samples"] = [(x * s + tx, y * s + ty, p) for x, y, p in q["samples"]]
        q["diameter"] = max(MIN_D, q["diameter"] * s); q["frame"] = q["frame"] + 3; out.append(q)
    return out

def occluder(fig):
    im = Image.new("L", (CW, CH), 0); dr = ImageDraw.Draw(im)
    for q in fig:
        pts = [p[:2] for p in q["samples"]]
        if len(pts) > 1: dr.line(pts, fill=255, width=int(q["diameter"]) + 2)
        else: x, y = pts[0]; r = q["diameter"] / 2; dr.ellipse([x - r, y - r, x + r, y + r], fill=255)
    m = np.asarray(im) > 0; m = ndimage.binary_closing(m, iterations=6); m = ndimage.binary_fill_holes(m)
    return ndimage.binary_dilation(m, iterations=3)

def main(out, ids):
    os.makedirs(f"{out}/rec", exist_ok=True); os.makedirs(f"{out}/expect", exist_ok=True); jobs = []; info = {}
    for fid in ids:
        R.seed(SEED); pf.R.seed(SEED); mc.R = np.random.default_rng(7)
        fig = fighter(fid); occ = occluder(fig)
        pn.W, pn.H = CW, CH; pn.MEDIUM = ps.MEDIUM[fid]
        bg = BG[fid](occ); strokes = bg + fig
        rec = {"format": "pigment-studio-recording-v3", "canvas_width": CW, "canvas_height": CH,
               "lighting": pn.lighting(), "events": pn.events_for(strokes)}
        json.dump(rec, open(f"{out}/rec/card_{fid}.json", "w"))
        pn.write_expect(strokes, 99, f"{out}/expect/card_{fid}.txt")
        pn.preview(strokes, f"{out}/preview_{fid}.png")
        jobs.append({"recording": f"rec/card_{fid}.json", "out": f"out/color/card_{fid}.png", "mode": "color"})
        info[fid] = {"bg": len(bg), "fighter": len(fig)}; print(fid, info[fid], flush=True)
    json.dump({"format": "pigment-studio-batch-v1", "jobs": jobs}, open(f"{out}/manifest.json", "w"), indent=1)
    json.dump(info, open(f"{out}/info.json", "w"))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:] or list(BG))
