"""All other attack shapes, painted in Pigment Studio, 7 painters: medium, brush and mixes of each painted fighter (paint_styles / card backgrounds).
Every picture maps its box (w x h game units, facing right) onto the hit shape; frames 0 and 1 are the painted attack, frame t is the warning: only the sketch lines.
Usage: attacks.py OUTDIR [painter ...]"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, '/mnt/project-files/art-study/fighters/roster/tools'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paint_nocturne as pn, paint_styles as ps, paint_fighter as pf
import make_card_paint as mcp
# ---------------- CONFIG ----------------
# picture -> painter, box w x h in game units, edge margin in units, px per unit
SPEC = {
    'swirl_strip': (78, 28, 12, 8), 'swirl_disc': (60, 60, 8, 8), 'swirl_ring': (120, 120, 12, 6),
    'grid_strip': (78, 28, 6, 8), 'grid_bar': (132, 18, 5, 7), 'grid_square': (100, 100, 8, 6), 'grid_tall': (60, 200, 6, 4.6), 'grid_wall': (44, 110, 6, 7),
    'constellation_strip': (78, 28, 14, 8), 'constellation_tri': (54, 54, 26, 8), 'constellation_orb': (90, 90, 10, 7), 'constellation_ring': (120, 120, 24, 5.5),
    'mosaic_strip': (78, 28, 6, 8), 'mosaic_disc': (60, 60, 6, 9), 'mosaic_block': (54, 54, 6, 9), 'mosaic_tall': (70, 130, 6, 6),
    'wave_strip': (80, 28, 14, 8), 'wave_curl': (90, 90, 16, 7), 'wave_wall': (60, 110, 14, 6.5),
    'howl_strip': (78, 28, 8, 8), 'howl_ripple': (40, 40, 6, 12), 'howl_storm': (160, 135, 10, 5), 'howl_wall': (64, 100, 10, 7),
    'dot_strip': (78, 28, 6, 8), 'dot_cloud': (146, 110, 8, 5.5), 'dot_field': (120, 18, 6, 7), 'dot_dome': (80, 80, 8, 8), 'dot_ring': (120, 120, 8, 6),
}
SEED = 21
# ----------------------------------------
tau = 2 * math.pi; R = pf.R
class Pic:
    def __init__(s, name, fr):
        s.name, s.fr = name, fr; s.w, s.h, s.m, s.u = SPEC[name]; s.W = int(round((s.w + 2 * s.m) * s.u / 8)) * 8; s.H = int(round((s.h + 2 * s.m) * s.u / 8)) * 8
        s.out = []; s.yy, s.xx = np.mgrid[0:s.H, 0:s.W]; s.X = (s.xx - s.W / 2) / s.u; s.Y = (s.yy - s.H / 2) / s.u; s.t = fr == 't'; s.ph = 0 if s.t else fr / 2
        s.hw, s.hh = s.w / 2, s.h / 2
    def px(s, p): return (s.W / 2 + p[0] * s.u, s.H / 2 + p[1] * s.u)
    def line(s, pts, mix, d, z, brush='round', prs=None, thick=False):
        n = len(pts); prs = prs or (lambda t: .9); kw = {"round_pressure": True} if brush == 'round' else ({"filbert_sweep": True} if brush == 'filbert' else {})
        q = pn.S(brush, mix, max(3, d * s.u), [(*s.px(p), prs(i / max(1, n - 1))) for i, p in enumerate(pts)], z, **kw)
        if thick: q["outline"] = True
        s.out.append(q)
    def dot(s, x, y, d, mix, z, thick=False): s.line([(x, y)], mix, d, z, thick=thick)
    def fill(s, mask, field, gap, ln, d, mix, z, brush='filbert', wob=0, thick=False):
        mf = mix if callable(mix) else (lambda x, y: mix)
        q = pf.strokes_in(mask, field, max(3, gap * s.u), ln * s.u, d * s.u, mf, z, brush=brush, wobble=wob)
        if thick:
            for k in q: k["outline"] = True
        s.out += q
    def poly(s, pts):
        im = Image.new('L', (s.W, s.H), 0); ImageDraw.Draw(im).polygon([tuple(s.px(p)) for p in pts], fill=1); return np.asarray(im) > 0
    def flat(s, a=0.): return np.full((s.H, s.W), math.cos(a)), np.full((s.H, s.W), math.sin(a))
    def turn(s, cx=0, cy=0, inn=.25, k=1):
        dx, dy = s.X - cx, s.Y - cy; tx, ty = -dy * k - inn * dx, dx * k - inn * dy; n = np.hypot(tx, ty) + 1e-6; return tx / n, ty / n
pick = mcp.pick
def spiral(cx, cy, r, n, rot, k=1, m=46): return [(cx + r * t * math.cos(k * (rot + t * n * tau)), cy + r * t * math.sin(k * (rot + t * n * tau))) for t in np.linspace(.04, 1, m)]
def circ(cx, cy, r, a0=0, a1=tau, m=40): return [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in np.linspace(a0, a1, m)]
def wavy(x0, x1, y, h, ph, per=1.0, m=26): return [(x0 + (x1 - x0) * t, y + h * math.sin(ph + t * per * tau)) for t in np.linspace(0, 1, m)]
def capsule(P, x0, x1, hh, back=.35):
    """box with a ragged tapered tail and a round nose"""
    ln = x1 - x0; t = np.clip((P.X - x0) / (back * ln), 0, 1); half = hh * (.45 + .55 * np.sqrt(t)); nx = np.clip((P.X - (x1 - hh)) / hh, 0, 1); half = half * np.sqrt(np.clip(1 - nx ** 2 * .8, 0, 1))
    return (np.abs(P.Y) < half) & (P.X > x0) & (P.X < x1)
# ---------------- Nocturne: loaded impasto strokes riding a turning flow ----------------
NB = [("deepblue", .16), ("cobalt", .30), ("sky", .30), ("moonsky", .14), ("chrome", .10)]
def swirl_strip(P):
    cx = P.hw - 15; g = np.exp(-np.hypot(P.X - cx, P.Y) / 9) * 3.2; a, b = P.turn(cx, 0, .1); c = np.cos(P.X * .09 + 1) * .28
    tx, ty = 1 + g * a, c + g * b; n = np.hypot(tx, ty); F = (tx / n, ty / n); m = capsule(P, -P.hw, P.hw, P.hh)
    sp = spiral(cx, 0, 13, 1.8, 2.4 + P.ph); tl = [wavy(-P.hw + 4 + 9 * i, cx - 5, -9 + 9 * i, 2.6, 1 + i + P.ph * 1.5, .8) for i in range(3)]
    if P.t:
        for q in tl: P.line(q, "moonsky", 1.7, 0, thick=True)
        P.line(sp, "chrome", 2, 1, thick=True); return
    P.fill(m, F, 3.2, 16, 6, "deepblue", 0); P.fill(m, F, 2.3, 13, 3.4, pick(NB), 1); P.fill(m, F, 5.5, 15, 2.5, pick([("chrome", .55), ("streakgold", .2), ("moonsky", .25)]), 2)
    P.line(sp, "deepblue", 4.6, 3, thick=True); P.line(sp, "chrome", 2.9, 4, thick=True)
def swirl_disc(P):
    r = P.hw; rr = np.hypot(P.X, P.Y); ang = np.arctan2(P.Y, P.X); m = rr < r * (1 + .05 * np.sin(ang * 7)); F = P.turn(0, 0, .30)
    arm = np.sin(2 * ang - rr * .30) > .35
    if P.t: P.line(spiral(0, 0, r - 2, 2.2, 0), "chrome", 2, 1, thick=True); [P.line(circ(0, 0, r, i * .8, i * .8 + .5, 7), "moonsky", 2, 0, thick=True) for i in range(8)]; return
    P.fill(m, F, 3.4, 16, 6.5, "deepblue", 0); P.fill(m & ~arm, F, 2.4, 14, 3.6, pick([("cobalt", .4), ("sky", .4), ("moonsky", .2)]), 1); P.fill(m & arm, F, 2.4, 14, 3.4, pick([("chrome", .55), ("streakgold", .25), ("yellow", .2)]), 2)
    P.line(spiral(0, 0, 11, 1.6, 0), "yellow", 3.2, 3, thick=True)
def swirl_ring(P):
    rr = np.hypot(P.X, P.Y); r = P.hw; m = np.abs(rr - r + 5) < 7.5; F = P.turn(0, 0, .04)
    if P.t: [P.line(circ(0, 0, r - 5, i * .628, i * .628 + .42, 8), "moonsky" if i % 2 else "chrome", 2.4, 0, thick=True) for i in range(10)]; return
    P.fill(m, F, 4, 22, 6.5, "deepblue", 0); P.fill(m, F, 2.8, 20, 3.8, pick([("cobalt", .3), ("sky", .34), ("moonsky", .16), ("chrome", .2)]), 1)
    for i in range(5): P.line(circ(0, 0, r - 5 + 3 * math.sin(i * 2.1), i * 1.257, i * 1.257 + .75, 12), "chrome", 3.4, 2, thick=True, prs=lambda t: .95 - .6 * abs(2 * t - 1))
    for i in range(4): a = i * 1.571 + .5; P.line(spiral((r - 5) * math.cos(a), (r - 5) * math.sin(a), 7.5, 1.5, a), "yellow", 2.2, 3, thick=True)
# ---------------- Quadra: flat primaries left to dry, black bars ----------------
def grid(P, cols, rows, col, bar, skip=()):
    X = [-P.hw + P.w * c for c in cols]; Y = [-P.hh + P.h * c for c in rows]
    lines = [[(x, -P.hh), (x, P.hh)] for x in X] + [[(-P.hw, y), (P.hw, y)] for y in Y]
    if P.t: [P.line([tuple(np.add(q, (R.uniform(-.4, .4), 0))) for q in l], "white", bar * .5, 0, thick=True) for l in lines]; return
    k = 0
    for j in range(len(Y) - 1):
        for i in range(len(X) - 1):
            m = (P.X > X[i]) & (P.X < X[i + 1]) & (P.Y > Y[j]) & (P.Y < Y[j + 1]); c = col[(k) % len(col)]; k += 1; v = (X[i + 1] - X[i]) < (Y[j + 1] - Y[j]); ff = P.flat(math.pi / 2 if v else 0)
            P.fill(m, ff, 3, 60, 5.5, c, 0, brush='flat'); P.fill(m, ff, 3.4, 26, 3.2, pick([(c, .86), ({"red": "blood", "mblue": "mblue_dk", "yellow": "yellow", "white": "white_sh", "black": "black"}[c], .14)]), 1, brush='flat')
    for l in lines: P.line(l, "black", bar, 2, brush='flat', thick=True)
def grid_strip(P): grid(P, (0, .26, .62, .84, 1), (0, 1), ["red", "yellow", "mblue", "white"], 3.6)
def grid_bar(P): grid(P, (0, .30, .42, .66, .76, 1), (0, 1), ["red", "white", "mblue", "yellow", "red"], 3.4)
def grid_square(P): grid(P, (0, .28, .74, 1), (0, .34, .72, 1), ["white", "red", "mblue", "yellow", "white", "red", "mblue", "white", "yellow"], 4.6)
def grid_tall(P): grid(P, (0, .62, 1), (0, .2, .5, .68, 1), ["red", "white", "yellow", "mblue", "white", "red", "mblue", "yellow"], 4.4)
def grid_wall(P): grid(P, (0, 1), (0, .25, .5, .75, 1), ["red", "yellow", "mblue", "white"], 4.4)
# ---------------- Vektor: clean flat triangles and discs, thin black compass lines ----------------
def tri(P, pts, mixes, z=0):
    m = P.poly(pts); a = math.atan2(pts[0][1] - pts[1][1], pts[0][0] - pts[1][0]); F = P.flat(a); P.fill(m, F, 3, 26, 5, mixes[0], z, brush='flat')
    P.fill(m, F, 3, 18, 3, pick([(mixes[0], .45), (mixes[1], .55)]), z + 1, brush='flat'); P.line(pts + [pts[0]], "black", 1.5, z + 2, thick=True)
def disc(P, x, y, r, a, b, z):
    rr = np.hypot(P.X - x, P.Y - y); F = P.turn(x, y, 0); P.fill(rr < r, F, 2.6, 14, 4, a, z); P.fill(rr < r * .58, F, 2.4, 10, 3.4, b, z + 1); P.line(circ(x, y, r), "black", 1.5, z + 2, thick=True)
def constellation_strip(P):
    T = [(P.hw, 0), (-P.hw, -P.hh), (-P.hw, P.hh)]
    if P.t: P.line(T + [T[0]], "yellow", 1.5, 0, thick=True); P.line([(-P.hw - 8, 0), (-P.hw + 22, 0)], "lilac", 1.2, 0, thick=True); return
    tri(P, T, ("red", "orange")); T2 = [(P.hw - 22, 0), (-P.hw + 14, -7.5), (-P.hw + 14, 7.5)]; m = P.poly(T2); P.fill(m, P.flat(), 2.6, 16, 3.4, "yellow", 3, brush='flat')
    disc(P, -P.hw + 6, 0, 9.5 + P.ph, "violet", "yellow", 4); P.line([(-P.hw - 10, 0 + P.ph), (P.hw + 11, 0)], "black", 1.4, 8, thick=True); P.line([(-14, -P.hh - 4), (4, P.hh + 4)], "black", 1.2, 8, thick=True)
def constellation_tri(P):
    r = P.hw; T = [(r, 0), (-r * .5, -r * .87), (-r * .5, r * .87)]; tl = [[(-r * .5, y), (-P.hw - 24, y * (1.7 + P.ph * .3))] for y in (-10, 0, 10)]
    if P.t: P.line(T + [T[0]], "yellow", 2, 0, thick=True); [P.line(q, "lilac", 1.4, 0, thick=True) for q in tl]; return
    for q in tl: P.line(q, "lilac", 2.6, 0, thick=True); P.line(q, "violet", 1.3, 1, thick=True)
    tri(P, T, ("red", "orange"), 2); disc(P, -1, 0, 9.5, "yellow", "mblue", 5)
def constellation_orb(P):
    r = P.hw
    if P.t: P.line(circ(0, 0, r - 1), "yellow", 2, 0, thick=True); P.line(circ(0, 0, r * .55), "lilac", 1.6, 0, thick=True); P.line([(-r - 7, 6), (r + 7, -6)], "lilac", 1.4, 0, thick=True); return
    rr = np.hypot(P.X, P.Y); F = P.turn(0, 0, 0)
    for a, b, c, c2 in ((.80, 1.0, "violet", "lilac"), (.52, .80, "yellow", "yellow"), (.26, .52, "red", "orange"), (0, .26, "mblue", "sky")): P.fill((rr >= a * r) & (rr < b * r), F, 2.8, 20, 4, pick([(c, .7), (c2, .3)]), 0 if a > .5 else 1)
    for q in (1, .80, .52, .26): P.line(circ(0, 0, r * q), "black", 1.5, 2, thick=True)
    for i in range(3): a = i * tau / 3 + .5 + P.ph * .25; c, s_ = math.cos(a), math.sin(a); tri(P, [(c * r * 1.12, s_ * r * 1.12), (c * r * .6 - s_ * 9, s_ * r * .6 + c * 9), (c * r * .6 + s_ * 9, s_ * r * .6 - c * 9)], ("orange", "yellow"), 3)
    P.line([(-r - 8, 6), (r + 8, -6)], "black", 1.3, 6, thick=True)
def constellation_ring(P):
    r = P.hw
    P.line(circ(0, 0, r), "yellow" if P.t else "paper", 3.6 if not P.t else 1.8, 0, thick=True)
    if not P.t: P.line(circ(0, 0, r), "black", 1.7, 1, thick=True)
    for i in range(3):
        a = i * tau / 3; b = a + tau / 6; c, s_ = math.cos(b), math.sin(b); T = [(c * (r + 17), s_ * (r + 17)), (c * (r - 7) - s_ * 11, s_ * (r - 7) + c * 11), (c * (r - 7) + s_ * 11, s_ * (r - 7) - c * 11)]
        if P.t: P.line(circ(r * math.cos(a), r * math.sin(a), 13), "lilac", 1.8, 0, thick=True); P.line(T + [T[0]], "yellow", 1.8, 0, thick=True); continue
        disc(P, r * math.cos(a), r * math.sin(a), 14, *(("red", "yellow"), ("mblue", "orange"), ("violet", "lilac"))[i], 2); tri(P, T, (("orange", "yellow"), ("red", "orange"), ("yellow", "orange"))[i], 2)
# ---------------- Gilda: gold tiles laid one by one, never blended ----------------
# Pigment's paint is see-through over dark paint (batch 1: gold on brown dried olive, white on it vanished), so the ground is gold, tiles lie thick and the dark joints come last
GT = [("amber", .40), ("gold_lt", .24), ("gold", .10), ("foamw", .08), ("rust", .08), ("teal", .05), ("red_dk", .05)]
def tiles(P, mask, s, z=1):
    f = pick(GT); nx, ny = max(1, round(P.w / s)), max(1, round(P.h / s)); sx, sy = P.w / nx, P.h / ny
    at = lambda x, y: mask[min(max(int(y * P.u + P.H / 2), 0), P.H - 1), min(max(int(x * P.u + P.W / 2), 0), P.W - 1)]
    for j in range(ny):
        for i in range(nx):
            x, y = -P.hw + (i + .5) * sx, -P.hh + (j + .5) * sy
            if not at(x, y): continue
            m = f(x, y)
            for c in range(2):
                for k in (-.25, .25): P.line([(x - sx * .34, y + k * sy), (x + sx * .34, y + k * sy)], m, sy * .52, z + c * .01, brush='flat', thick=True)
    for a, b, n, d in ((-P.hw, sx, nx, 0), (-P.hh, sy, ny, 1)):
        for i in range(n + 1):
            v = a + i * b; run = []; half = P.hh if d == 0 else P.hw
            for q in list(np.arange(-half, half + .01, 1.)) + [9e3]:
                p = (v, q) if d == 0 else (q, v); e = .5 if i == 0 else (-.5 if i == n else 0); t = (v + e, q) if d == 0 else (q, v + e)
                if q < 9e2 and at(*t): run.append(p)
                elif run:
                    if len(run) > 2: P.line([run[0], run[-1]], "hair_brn", 1.0, z + .5, thick=True)
                    run = []
def eye(P, x, y, r, z):
    for k in range(3): P.dot(x, y, r * 2, "foamw", z + k * .01, True)
    P.line(circ(x, y, r), "black", r * .22, z + 1, thick=True); P.line(spiral(x, y, r * .72, 1.8, .5 + P.ph * .4), "rust", r * .22, z + 1, thick=True)
def gframe(P, mask, s, eyes, tell, inner=None):
    if P.t:
        for q in tell: P.line(q, "gold_lt", 1.9, 0, thick=True)
        return
    for x, y, r in eyes: mask = mask & (np.hypot(P.X - x, P.Y - y) > r * .9)
    P.fill(mask, P.flat(), 3, 30, 5, "gold_lt", 0, brush='flat', thick=True); tiles(P, mask if inner is None else mask & inner, s)
    for x, y, r in eyes: eye(P, x, y, r, 2)
box = lambda P: [(-P.hw, -P.hh), (P.hw, -P.hh), (P.hw, P.hh), (-P.hw, P.hh), (-P.hw, -P.hh)]
def mosaic_strip(P): gframe(P, capsule(P, -P.hw, P.hw, P.hh, .02), 5.6, [(P.hw - 13, 0, 11)], [box(P), spiral(P.hw - 14, 0, 10, 1.8, 0)])
def mosaic_disc(P):
    m = np.hypot(P.X, P.Y) < P.hw; gframe(P, m, 5.4, [(0, 0, 13)], [circ(0, 0, P.hw), spiral(0, 0, 13, 2, 0)], np.hypot(P.X, P.Y) < P.hw - 4)
    if not P.t: P.line(circ(0, 0, P.hw - 1), "gold_lt", 2.6, 3, thick=True)
def mosaic_block(P): gframe(P, np.abs(P.X) + 0 * P.Y < P.hw, 6, [(6, -5, 12), (-14, 14, 7)], [box(P), spiral(6, -5, 12, 1.8, 0)]) if P.t else gframe(P, (np.abs(P.X) < P.hw) & (np.abs(P.Y) < P.hh), 6, [(6, -5, 12), (-14, 14, 7)], [])
def mosaic_tall(P): gframe(P, (np.abs(P.X) < P.hw) & (np.abs(P.Y) < P.hh), 7, [(0, -38, 15), (-10, 4, 10), (8, 40, 13)], [box(P), spiral(0, -38, 14, 1.8, 0), spiral(8, 40, 12, 1.8, 0)])
# ---------------- Namiko: the Great Wave's packed strokes, ink line and claw foam ----------------
# lines laid thick on top, so the strokes stay apart as in the approved Great Wave
WL = [("indigo_lt", .5), ("indigo_dk", .28), ("mblue", .12), ("paper", .10)]
WB = [("indigo_dk", .18), ("indigo", .24), ("mblue", .28), ("indigo_lt", .24), ("paper", .06)]
def claws(P, roots, ln, w, z):
    """roots: (x, y, heading). ink under, foam over, one light hook each"""
    C = []
    for n, (x, y, a) in enumerate(roots):
        for d, l, c in ((.75, .8, 1.3), (.15, 1.1, 1.9), (-.4, .8, 1.5)):
            q = [(x, y)]; h = a - d + .12 * math.sin(tau * (P.ph + n * .3))
            for i in range(8): b = h + c * (i / 8) ** 1.4; q.append((q[-1][0] + ln * l / 8 * math.cos(b), q[-1][1] + ln * l / 8 * math.sin(b)))
            C.append(q)
    rt = lambda t: .98 - .8 * t ** 1.2
    for q in C: P.line(q, "indigo_dk", w + 2, z, prs=rt, thick=True)
    for k in range(3):
        for q in C: P.line(q, "foamw", w, z + 1 + k * .01, prs=rt, thick=True)
    for q in C[1::3]: P.line(q[1:6], "indigo_lt", w * .28, z + 2, prs=lambda t: .9 - .4 * t)
def foam(P, pts, w, z):
    P.line(pts, "indigo_dk", w + 2.2, z, thick=True)
    for k in range(3): P.line(pts, "foamw", w, z + 1 + k * .01, thick=True)
def wave_strip(P):
    top = [(x, -P.hh + 5 + 1.8 * math.sin(x * .13 + P.ph * tau)) for x in np.linspace(-P.hw + 6, P.hw - 6, 24)]; nose = [(P.hw - 6 + 5 * math.sin(t * math.pi), -P.hh + 5 + t * (P.h - 9)) for t in np.linspace(0, 1, 10)]
    if P.t: P.line(top + nose, "foamw", 2, 0, thick=True); P.line(wavy(-P.hw + 6, P.hw - 6, 4, 2.4, 1, 1.4), "indigo_lt", 1.6, 0, thick=True); return
    m = capsule(P, -P.hw, P.hw, P.hh, .3); F = (np.ones((P.H, P.W)) * .985, .17 * np.cos(P.X * .13 + P.ph * tau))
    P.fill(m, F, 3.2, 24, 6, "indigo_dk", 0, brush='flat'); P.fill(m, F, 2.1, 15, 3.2, pick(WB), 1); P.fill(m, F, 5, 17, 1.7, pick(WL), 1.5, thick=True); P.line(wavy(-P.hw + 5, P.hw - 6, P.hh - 1.5, 1, 1), "indigo_dk", 2, 2, thick=True)
    foam(P, top, 4.6, 3); foam(P, nose, 4.6, 3); claws(P, [(-14, -P.hh + 5, -.9), (8, -P.hh + 5, -.8), (27, -P.hh + 5, -.7), (P.hw - 2, -4, -.1), (P.hw - 3, 8, .5)], 11, 4.4, 3)
def wave_curl(P):
    r = P.hw; cr = circ(0, 0, r - 5, -2.9, 1.15, 40); inn = spiral(2, 2, r * .52, 1.25, 1.4)
    if P.t: P.line(cr, "foamw", 2.4, 0, thick=True); P.line(inn, "indigo_lt", 2, 0, thick=True); return
    rr = np.hypot(P.X, P.Y); m = rr < r; F = P.turn(0, 0, .22); P.fill(m, F, 4, 24, 7, "indigo_dk", 0, brush='flat'); P.fill(m, F, 2.5, 19, 4, pick(WB), 1); P.fill(m, F, 6, 24, 2, pick(WL), 1.5, thick=True); P.fill(rr < r * .26, F, 2.6, 8, 4, "indigo_dk", 2)
    P.line(circ(0, 0, r - .5), "indigo_dk", 2.2, 2, thick=True); foam(P, inn[14:], 4.4, 3)
    foam(P, cr, 7.5, 5); claws(P, [((r - 4) * math.cos(a), (r - 4) * math.sin(a), a + .35) for a in np.linspace(-2.5, 1.0, 9)], 15, 6.2, 5)
def wave_wall(P):
    B = [(-P.hw + 2 + 16 * (1 - t) ** 2 * 0 + 6 * math.sin(t * 2.6), P.hh - t * (P.h - 24)) for t in np.linspace(0, 1, 26)]; tp = [(B[-1][0] + 26 * (1 - math.cos(a)), B[-1][1] - 23 * math.sin(a)) for a in np.linspace(0, 3.75, 20)]
    if P.t: P.line(B + tp, "foamw", 2.2, 0, thick=True); [P.line([(x + 6 * math.sin(t * 2.6), P.hh - t * 80) for t in np.linspace(0, 1, 12)], "indigo_lt", 1.6, 0, thick=True) for x in (-10, 6)]; return
    m = P.poly(B + tp[:18] + [(P.hw - 13, -P.hh + 40), (P.hw - 14, 5), (P.hw - 9, 34), (P.hw, P.hh)]); s = P.Y / P.hh; F0 = .35 * np.cos((1 - s) * 1.3); n = np.hypot(F0, 1); F = (F0 / n, -1 / n)
    P.fill(m, F, 3.6, 34, 6.5, "indigo_dk", 0, brush='flat'); P.fill(m, F, 2.3, 20, 3.6, pick(WB), 1); P.fill(m, F, 6, 26, 1.9, pick(WL), 1.5, thick=True); P.line(B, "indigo_dk", 2.4, 2, thick=True)
    foam(P, B[17:] + tp, 6.5, 3); claws(P, [(*tp[i], a) for i, a in ((1, -2.0), (6, -1.4), (11, -.8), (15, -.1), (19, .8))], 13, 5.4, 3)
    for i, x in enumerate(np.linspace(-P.hw + 3, P.hw - 3, 6)): foam(P, circ(x, P.hh - 3, 5 + 1.4 * math.sin(tau * P.ph + i), math.pi, tau, 8), 4.2, 6 + i * .1)
# ---------------- Wail: thin wavy bands of orange, ochre and fjord ----------------
HB = ["blood", "scream_or", "scream_och", "fjord", "mblue_dk", "scream_or", "blood", "scream_och"]
def bands(P, mask, wave, n, z=0):
    """wave(x) = band offset; bands stacked over the mask, edges following the same wave"""
    v = (P.Y - wave(P.X, P.Y)) / P.h + .5; d = np.gradient(wave(P.X, P.Y), axis=1) * P.u / P.u; dn = np.hypot(1, d * 1); F = (1 / dn, d / dn)
    for i in range(n):
        a, b = (i / n - (.2 if i == 0 else 0)), ((i + 1) / n + (.2 if i == n - 1 else 0)); m = mask & (v >= a) & (v < b); c = HB[i % len(HB)]
        P.fill(m, F, 3, 34, 5, c, z); P.fill(m, F, 2.6, 22, 2.2, pick([(c, .62), (HB[(i + 1) % len(HB)], .23), ("scream_och", .15)]), z + 1)
def ribbons(P, rows, amp, per):
    """separate wavy ribbons of sound, pointed at both ends, reaching forward by different lengths: (height, tail x, tip x, thickness, colour, second colour, phase)"""
    for y, a, b, th, c, c2, ph in rows:
        x = np.linspace(a, b, 40); cy = lambda q: y + amp * np.sin(q * per + ph + P.ph * math.pi)
        if P.t: P.line([(q, cy(q)) for q in x], {"blood": "scream_or", "fjord_dk": "scream_och"}.get(c, c), 1.8, 0, thick=True); continue
        t = np.clip((P.X - a) / (b - a), 0, 1); half = th / 2 * np.minimum(1, np.minimum(t * 5, (1 - t) * 3.2)) ** .7; m = (np.abs(P.Y - cy(P.X)) < half) & (P.X > a) & (P.X < b)
        d = amp * per * np.cos(P.X * per + ph + P.ph * math.pi); n = np.hypot(1, d); F = (1 / n, d / n)
        P.fill(m, F, 2, 24, 3.6, c, 0); P.fill(m, F, 2, 17, 1.9, pick([(c, .6), (c2, .4)]), 1)
def howl_strip(P): ribbons(P, [r for k, r in enumerate(((-9.5, -36, 31, 7.5, "blood", "scream_or", 0), (-3.4, -39, 39, 7, "scream_or", "scream_och", .35), (2.6, -31, 34, 6.4, "fjord_dk", "fjord", .7), (8.4, -38, 38, 7.5, "scream_or", "blood", 1.05), (13, -26, 26, 4.5, "scream_och", "yellow", 1.4))) if not P.t or k in (0, 1, 3)], 3.4, .15)
def howl_ripple(P):
    """a scream running along the ground: nested bowed bands, open at the back, the front one highest"""
    for k, (r, th, c, c2) in enumerate(((37, 7.5, "blood", "scream_or"), (28.5, 6.5, "scream_or", "scream_och"), (20.5, 6, "fjord_dk", "fjord"), (12.5, 6, "scream_or", "blood"))):
        w = lambda a: r + 1.3 * math.sin(a * 7 + P.ph * tau * .5 + k); pt = [(-P.hw + w(a) * math.cos(a), P.hh - 1 + min(0, w(a) * math.sin(a))) for a in np.linspace(-math.pi * .5, 0, 26)]
        if P.t:
            if k != 2: P.line(pt, "yellow" if k == 0 else c, 1.8, 0, thick=True)
            continue
        dx, dy = P.X + P.hw, P.Y - P.hh; rr = np.hypot(dx, dy) - 1.3 * np.sin(np.arctan2(dy, dx) * 7 + P.ph * tau * .5 + k); m = (np.abs(rr - r) < th / 2) & (dx > -1) & (dy < 0); F = P.turn(-P.hw, P.hh, 0)
        P.fill(m, F, 2, 20, 3.4, c, 0); P.fill(m, F, 2, 14, 1.8, pick([(c, .6), (c2, .4)]), 1)
def howl_storm(P):
    ang = np.arctan2(P.Y / P.hh, P.X / P.hw); rr = np.hypot(P.X / P.hw, P.Y / P.hh) * (1 + .045 * np.sin(ang * 7 + P.ph * tau * .5)); rx = lambda q, a: q / (1 + .045 * math.sin(a * 7 + P.ph * tau * .5)); ring = lambda q: [(P.hw * rx(q, a) * math.cos(a), P.hh * rx(q, a) * math.sin(a)) for a in np.linspace(-math.pi, math.pi, 64)]
    if P.t: [P.line(ring(q), c, 2.2, 0, thick=True) for q, c in ((.95, "yellow"), (.68, "scream_or"), (.4, "scream_och"))]; return
    gy, gx = np.gradient(rr); n = np.hypot(gx, gy) + 1e-9; F = (-gy / n, gx / n); N = 7
    for i in range(N): m = (rr >= i / N) & (rr < (i + 1) / N) & (rr > .06); c = ["fjord_dk", "blood", "scream_or", "scream_och", "fjord_dk", "scream_or", "blood"][i]; P.fill(m, F, 3.6, 34, 6, c, 0); P.fill(m, F, 3.4, 26, 2.8, pick([(c, .66), ("scream_och", .16), ("yellow", .06), ("scream_or", .12)]), 1)
    for q in (.44, .72, .97): P.line(ring(q), "yellow", 2, 3, thick=True)
    P.dot(0, 0, 13, "fjord_dk", 3, True)
def howl_wall(P):
    w = lambda X, Y: 4 * np.sin(X * .11 + P.ph * tau * .5); rail = [[(-P.hw - 3, P.hh - y), (P.hw + 3, P.hh - 34 - y)] for y in (6, 30, 54)]
    if P.t: [P.line(wavy(-P.hw, P.hw, y, 4, i, 1.1), c, 2, 0, thick=True) for i, (y, c) in enumerate(((-32, "yellow"), (-8, "scream_or"), (18, "scream_och")))]; P.line(rail[1], "skull", 2, 0, thick=True); return
    bands(P, (np.abs(P.X) < P.hw - 2 + 2.5 * np.sin(P.Y * .25)) & (np.abs(P.Y) < P.hh), w, 8)
    for q in rail: P.line(q, "fjord_dk", 6.4, 3, brush='flat', thick=True); P.line([(x, y - 1.6) for x, y in q], "scream_och", 1.3, 4, thick=True)
# ---------------- Pointelle: unmixed dots side by side ----------------
# one layer of dots side by side, nothing dark under them (paint over dark paint dried dull and mostly blue in batch 1).
# Small dots sorted by light, warm in the middle and cool at the rim: large evenly mixed ones looked like sweets
DW = [("yellow", .40), ("foamw", .18), ("orange", .22), ("coral", .20)]
DC = [("mblue", .46), ("lilac", .24), ("sky", .14), ("coral", .10), ("yellow", .06)]
def lit(hot):
    w, c = pick(DW), pick(DC)
    return lambda x, y: (w if R.random() < hot(x, y) else c)(x, y)
def dots(P, mask, pit, d, mixes, z, jit=.28):
    f = mixes if callable(mixes) else pick(mixes); y = -P.hh - pit; r = 0
    while y < P.hh + pit:
        x = -P.hw - pit + (pit / 2 if r % 2 else 0)
        while x < P.hw + pit:
            a, b = x + R.uniform(-jit, jit) * pit, y + R.uniform(-jit, jit) * pit; i, j = int(b * P.u + P.H / 2), int(a * P.u + P.W / 2)
            if 0 <= i < P.H and 0 <= j < P.W and mask[i, j]: P.dot(a, b, d * R.uniform(.8, 1.15), f(a, b), z, True)
            x += pit
        y += pit * .87; r += 1
def dset(P, mask, pit=4.6, d=4.4, edge=None, hot=None):
    if P.t: dots(P, edge if edge is not None else mask, pit * 1.7, d * .7, [("yellow", .5), ("white", .5)], 0, .1); return
    k = 3.5 if P.w * P.h > 9000 else 3.1; dots(P, mask, k, k, lit(hot or (lambda x, y: min(.95, max(.04, 1.25 - 1.3 * math.hypot(x / P.hw, y / P.hh))))), 0, .16)
def dot_strip(P): dset(P, capsule(P, -P.hw, P.hw, P.hh + 1, .5), hot=lambda x, y: min(.95, max(.04, .5 + x / P.w * 1.1 - (y / P.hh) ** 2 * .3)))
def dot_cloud(P): a = np.arctan2(P.Y / P.hh, P.X / P.hw); rr = np.hypot(P.X / P.hw, P.Y / P.hh); m = (np.abs(P.X / P.hw) ** 3 + np.abs(P.Y / P.hh) ** 3) < 1 + .1 * np.sin(5 * a); dset(P, m, 6, 5.6)
def dot_field(P): dset(P, (np.abs(P.Y) < P.hh) & (np.abs(P.X) < P.hw), 4.8, 4.6, hot=lambda x, y: .5 - .45 * y / P.hh)
def dot_dome(P): rr = np.hypot(P.X, P.Y); a = np.arctan2(P.Y, P.X); dset(P, rr < P.hw * (1 + .06 * np.cos(8 * a)), 5, 4.8)
def dot_ring(P): rr = np.hypot(P.X, P.Y); dset(P, (np.abs(rr - P.hw + 6) < 7) | ((rr < P.hw) & (P.Y < -P.hh * .55)), 5.2, 5, hot=lambda x, y: min(.95, max(.05, .4 - .6 * y / P.hh)))
def main(out, only):
    for d in ("rec", "expect", "preview"): os.makedirs(f"{out}/{d}", exist_ok=True)
    jobs = []; meta = {}; MIX = dict(mcp.MIX, foamw=[.004, 0, 0, .986, .01, 0, 0, 0], amber=[.84, 0, 0, .02, 0, .14, 0, 0]); pn.MIX = pf.MIX = MIX; pn.REAL['foamw'] = [230, 236, 232]; pn.REAL['amber'] = [228, 160, 20]
    for name in SPEC:
        pid = name.split('_')[0]
        if only and pid not in only: continue
        for fr in (0, 1, 't'):
            R.seed(f"{SEED}{name}{fr}"); P = Pic(name, fr); pn.W, pn.H = P.W, P.H; pn.MEDIUM = ps.MEDIUM['nocturne' if pid == 'swirl' else pid]; globals()[name](P)
            st = sorted(P.out, key=lambda s: s['frame']); n = f"{name}_{fr}"
            for q in st:
                if len(q["samples"]) == 0: raise SystemExit(n + ' empty stroke')
            rec = {"format": "pigment-studio-recording-v3", "canvas_width": P.W, "canvas_height": P.H, "lighting": pn.lighting(), "events": pn.events_for(st)}
            json.dump(rec, open(f"{out}/rec/{n}.json", "w")); pn.write_expect(st, 99, f"{out}/expect/{n}.txt"); pn.preview(st, f"{out}/preview/{n}.png"); meta[n] = dict(w=P.w, h=P.h, W=P.W, H=P.H, u=P.u, strokes=len(st))
            jobs.append({"recording": f"rec/{n}.json", "out": f"out/transparent/{n}.png", "mode": "transparent"})
        print(name, P.W, P.H, [meta[f"{name}_{f}"]["strokes"] for f in (0, 1, 't')], flush=True)
    json.dump({"format": "pigment-studio-batch-v1", "jobs": jobs}, open(f"{out}/manifest{'_' + only[0] if only else ''}.json", "w"), indent=1); json.dump(meta, open(f"{out}/meta{'_' + only[0] if only else ''}.json", "w"))
if __name__ == "__main__": main(sys.argv[1], sys.argv[2:])
