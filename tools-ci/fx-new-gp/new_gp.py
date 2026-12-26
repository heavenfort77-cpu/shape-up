"""Attack pictures for the NEW moves of Gilda (mosaic) and Pointelle (dot), on the shared kit (fx-art/KIT.md).
Usage: new_gp.py OUTDIR [picture ...]"""
import math, sys
import numpy as np
sys.path.insert(0, '/mnt/project-files/fixes/fx-art/tools')
import attacks as A
# ---------------- CONFIG ----------------
# picture -> box w x h in game units (the hit shape), edge margin in units, px per unit
SPEC = {
    'mosaic_march': (60, 90, 10, 8), 'mosaic_snatch': (120, 120, 12, 7), 'mosaic_leaf': (90, 14, 8, 8), 'mosaic_fall': (100, 130, 16, 6), 'mosaic_age': (180, 180, 14, 4.9),
    'dot_step': (160, 44, 10, 5.6), 'dot_drop': (70, 70, 12, 8), 'dot_decoy': (88, 88, 14, 8), 'dot_spray': (120, 100, 12, 7), 'dot_every': (240, 200, 10, 3.9),
}
# ----------------------------------------
R, tau = A.R, 2 * math.pi
def wpick(ws):
    t = R.uniform(0, sum(w for _, w in ws))
    for m, w in ws:
        t -= w
        if t <= 0: return m
    return ws[-1][0]
def inside(P, m, x, y):
    i, j = int(y * P.u + P.H / 2), int(x * P.u + P.W / 2); return 0 <= i < P.H and 0 <= j < P.W and bool(m[i, j])
# ================= Gilda =================
# gold by light: shade, half light, full light
GOLD = ([("gold_dk", .50), ("rust", .10), ("gold", .26), ("black", .06), ("teal", .04), ("red_dk", .04)],
        [("gold", .52), ("gold_dk", .16), ("gold_lt", .14), ("teal", .07), ("white", .05), ("red_dk", .06)],
        [("gold_lt", .56), ("gold", .28), ("white", .13), ("teal", .03)])
def gmix(l): return wpick(GOLD[0 if l < .33 else 1 if l < .68 else 2])
def tile(P, x, y, w, h, a, mix, z=1):
    """one laid tile: strokes side by side along its long edge, dark ground left showing round it"""
    if h > w: w, h, a = h, w, a + math.pi / 2
    n = 2 if h > 3.4 else 1; d = h * .95 / n; c, s = math.cos(a), math.sin(a); e = max(.2, w / 2 - d * .42 - .1); a2 = R.uniform(-.05, .05)
    for k in range(n):
        o = (k - (n - 1) / 2) * d
        P.line([(x - c * e - s * o, y - s * e + c * o), (x + c * e - s * o + a2, y + s * e + c * o + a2)], mix, d * 1.04, z, brush='flat', thick=True)
def coil(P, x, y, r, z, turns=1.9, rot=.5, k=1, ground="white", ink="gold_dk"):
    """a spiral disc: dark rim, pale ground, thick coil"""
    P.dot(x, y, r * 2, ground, z, True); P.line(A.circ(x, y, r), "black", r * .2, z + 1, thick=True); P.line(A.spiral(x, y, r * .74, turns, rot + P.ph * .5, k), ink, r * .24, z + 1, thick=True)
def goldspiral(P, x, y, r, z, rot, k=1, turns=1.7, w=None, tail=()):
    q = list(tail) + A.spiral(x, y, r, turns, rot, k)[::-1]; w = w or r * .26
    P.line(q, "black", w * 1.7, z, thick=True); P.line(q, "gold_lt", w, z + 1, thick=True)
def ground(P, m, a=0.): P.fill(m, P.flat(a), 3, 30, 5, "hair_brn", 0, brush='flat')
def mosaic_march(P):
    # the robe as a walking wall: upright folds of tiles, each fold round (dark, light, dark), a heavy hem that swings forward, an eye at the palm
    sway = lambda y: 3.4 * math.sin((y / P.h + .5) * 2.4 + P.ph * 2.2)
    edge = lambda y, s: s * (P.hw - 1 + 3 * max(0, y / P.hh - .55)) + (sway(y) * .6 if s > 0 else sway(y) * .5)
    ys = np.linspace(-P.hh, P.hh, 26)
    if P.t:
        P.line([(edge(y, -1), y) for y in ys] + [(edge(y, 1), y) for y in ys[::-1]] + [(edge(-P.hh, -1), -P.hh)], "gold_lt", 1.9, 0, thick=True)
        for f in (-.33, .33): P.line([(f * P.hw + sway(y) * .5, y) for y in ys], "gold", 1.4, 0, thick=True)
        P.line(A.spiral(9, -16, 11, 1.8, 0), "gold_lt", 1.9, 0, thick=True); return
    m = P.poly([(edge(y, -1), y) for y in ys] + [(edge(y, 1), y) for y in ys[::-1]]); ground(P, m, math.pi / 2)
    F, cols = 3, 3; fw = P.w / F
    for f in range(F):
        for c in range(cols):
            u = (c + .5) / cols; l = (.42, .95, .10)[c] * (.75 + .25 * (f + 1) / F); w = fw / cols; y = -P.hh + 1; first = True
            while y < P.hh - 2:
                h = R.choice((7, 10, 13)) if f == 1 else 6.4; h = min(h, P.hh - y); x = -P.hw + (f + u) * fw; yy = y + h / 2; x = x * (1 + .05 * max(0, yy / P.hh)) + sway(yy) * .55
                mix = gmix(l + R.uniform(-.12, .12))
                if f == 1 and c != 1: mix = wpick([("black", .36), ("white", .34), (mix, .30)])
                tile(P, x, yy, w - .7, h - .7, 0, mix); y += h
    for i in range(8): x = -P.hw + 4 + i * 7.6 + sway(P.hh) * .5; P.line([(x - 3, P.hh - 1.5), (x, P.hh - 8), (x + 3, P.hh - 1.5)], "teal" if i % 2 else "red_dk", 2.4, 2, thick=True)
    for q in ((-1), (1)): P.line([(edge(y, q), y) for y in ys], "gold_lt", 2.6, 2, thick=True)
    coil(P, 10 + sway(-16) * .5, -16, 12.5, 3); coil(P, -13 + sway(16) * .5, 14, 8, 3, k=-1); coil(P, 14 + sway(26) * .5, 26, 5.5, 3)
def mosaic_snatch(P):
    # a ring of golden branches closing from outside in: tile band round the rim, six coils turning inward like fingers
    r = P.hw; n = 6; k0 = P.ph * .35
    tips = [(i * tau / n + k0 - .2) for i in range(n)]
    def branch(a):
        cx, cy = (r - 21) * math.cos(a), (r - 21) * math.sin(a); return cx, cy
    if P.t:
        P.line(A.circ(0, 0, r - 2), "gold_lt", 1.9, 0, thick=True)
        for a in tips[::1]: x, y = branch(a); P.line(A.spiral(x, y, 9, 1.5, a), "gold", 1.6, 0, thick=True)
        return
    rr = np.hypot(P.X, P.Y); m = (rr < r + .5) & (rr > r - 13); P.fill(m, P.turn(0, 0, 0), 3, 26, 5, "hair_brn", 0, brush='flat')
    for j, (q, th, na) in enumerate(((r - 2.8, 5.2, 46), (r - 9, 6.0, 34))):
        for i in range(na):
            a = (i + .5 * j) * tau / na + k0; l = .5 - .5 * math.sin(a + .7); tile(P, q * math.cos(a), q * math.sin(a), tau * q / na - .7, th, a + math.pi / 2, gmix(l * .9 + .05 + R.uniform(-.1, .1)))
    for i, a in enumerate(tips):
        x, y = branch(a); tail = [((r - 6 - 3.5 * t) * math.cos(a - .62 * (1 - t)), (r - 6 - 3.5 * t) * math.sin(a - .62 * (1 - t))) for t in np.linspace(0, .93, 10)]
        goldspiral(P, x, y, 11.5, 3, -a - 1.6 * tau, -1, 1.6, 3.6, tail)
        b = a + tau / n / 2; tile(P, (r - 17.5) * math.cos(b), (r - 17.5) * math.sin(b), 5.5, 5.5, b, "teal" if i % 2 else "red_dk", 3)
    P.line(A.circ(0, 0, r - .6), "gold_lt", 2, 4, thick=True)
def mosaic_leaf(P):
    # loose sheets of gold leaf lying on the floor, seen flat from the side: overlapping leaning squares, edges lifting
    n = 9; X = np.linspace(-P.hw + 7, P.hw - 7, n)
    if P.t:
        P.line([(-P.hw, P.hh), (P.hw, P.hh)], "gold_lt", 1.7, 0, thick=True)
        for x in X[::2]: P.line([(x - 6, P.hh - 1), (x - 3, -P.hh + 3), (x + 9, -P.hh + 3)], "gold", 1.4, 0, thick=True)
        return
    ground(P, (np.abs(P.X) < P.hw) & (np.abs(P.Y) < P.hh - 1))
    for i in range(16):
        tile(P, -P.hw + 3 + i * 5.7, P.hh - 3.2, 5.2, 5, 0, gmix(.35 + .3 * (i % 3 == 0)))
    for i, x in enumerate(X):
        lift = 2.4 * math.sin(i * 2.3 + P.ph * 3); q = [(x - 7, 3.4), (x - 3.4, -4.6 - lift * .4), (x + 6.6, -4.8 - lift), (x + 3, 3.4)]
        mix = ("gold_lt", "gold", "gold_dk")[i % 3]; m = P.poly(q); P.line(q + [q[0]], "black", 2.6, 1 + i * .1, thick=True); P.fill(m, P.flat(-.08), 2.2, 9, 3, mix, 1.05 + i * .1, brush='flat')
        P.line(q[1:3], "white" if i % 3 != 2 else "gold_lt", 1.5, 1.08 + i * .1, thick=True)
    for x, d in ((-24, 1), (22, -1)): goldspiral(P, x, -1.0, 6, 3, .4 + P.ph, d, 1.5, 1.5)
def mosaic_fall(P):
    # a leaning wall of big tiles going over: courses tilt more toward the top, joints open, the front edge breaks into single tiles
    def warp(x, y):
        t = (P.hh - y) / P.h; a = .10 + .22 * t * t + P.ph * .05; return x + 15 * t * t - 6 * t + 3, y + (x + P.hw) * a * .22 * t, a
    if P.t:
        E = [warp(-P.hw + 2, y)[:2] for y in np.linspace(P.hh, -P.hh, 16)] + [warp(P.hw - 5, y)[:2] for y in np.linspace(-P.hh, P.hh, 16)]
        P.line(E + [E[0]], "gold_lt", 2.1, 0, thick=True)
        for y in (-30, 5, 38): P.line([warp(x, y)[:2] for x in np.linspace(-P.hw + 3, P.hw - 6, 10)], "gold", 1.4, 0, thick=True)
        P.line(A.spiral(6, -28, 15, 1.8, 0), "gold_lt", 2, 0, thick=True); return
    E = [warp(-P.hw, y)[:2] for y in np.linspace(P.hh, -P.hh, 20)] + [warp(P.hw - 7, y)[:2] for y in np.linspace(-P.hh, P.hh, 20)]
    ground(P, P.poly(E), .1); y = P.hh; row = 0
    while y > -P.hh + 1:
        h = (11, 7, 9, 13)[row % 4]; y -= h; x = -P.hw - (row % 2) * 4; row += 1
        while x < P.hw - 3:
            w = R.choice((7, 9.5, 12, 15)); w = min(w, P.hw + 1 - x); cx, cy, a = warp(x + w / 2, y + h / 2); t = (P.hh - cy) / P.h; fr = (x + w / 2) / P.hw; loose = max(0, fr - .35) * t * 1.5
            l = .25 + .55 * t + .25 * fr + R.uniform(-.2, .2); mix = gmix(l)
            if R.random() < .10: mix = wpick([("black", .4), ("white", .35), ("teal", .25)])
            if w > 5: tile(P, cx + loose * 5, cy + loose * R.uniform(-3, 4), w - 1.1 - loose, h - 1.1 - loose, a + loose * R.uniform(-.35, .5), mix, 1)
            x += w
    for i in range(9):
        t = R.random(); px, py = P.hw + R.uniform(0, 10), -P.hh + 8 + t * 74; tile(P, px, py, R.uniform(4, 7), R.uniform(3.5, 6), R.uniform(-1, 1), ("gold_lt", "gold", "white")[i % 3], 1)
    for i, (x, y, r) in enumerate(((8, -30, 17), (-24, 6, 11), (18, 28, 13), (-26, -44, 8))): cx, cy, _ = warp(x, y); coil(P, cx, cy, r, 3, k=1 if i % 2 == 0 else -1, turns=2.1)
    P.line([(warp(P.hw - 5, y)[0] + 1, warp(P.hw - 5, y)[1]) for y in np.linspace(-P.hh + 40, P.hh, 12)], "gold_lt", 2.6, 2, thick=True)
def mosaic_age(P):
    # the golden robe folding shut round the rival: two wings of cloth meeting at top and floor, an almond left open in the middle.
    # left wing: upright black, white and gold bars; right wing: round flowers and coils; outside: a halo of small tiles and branches that end in spirals
    r = P.hw; aw, ah = 34, 62; rr = np.hypot(P.X, P.Y); al = np.hypot(P.X / aw, P.Y / ah); th = np.arctan2(P.Y, P.X)
    alm = lambda k, a0=0, a1=tau, n=54: [(aw * k * math.cos(a), ah * k * math.sin(a)) for a in np.linspace(a0, a1, n)]
    if P.t:
        P.line(A.circ(0, 0, r - 2, m=60), "gold_lt", 2.4, 0, thick=True); P.line(alm(1), "gold_lt", 2.4, 0, thick=True)
        for i in range(8): a = i * tau / 8 + .39; P.line(A.spiral((r - 24) * math.cos(a), (r - 24) * math.sin(a), 13, 1.6, a), "gold", 1.9, 0, thick=True)
        return
    m = (rr < r - 7) & (al > 1); P.fill(m, P.turn(0, 0, 0), 4.4, 34, 7.5, "hair_brn", 0, brush='flat')
    # cloth: tiles in rings that change from the almond to the circle, light at the upper left, dark in the folds
    K = 7
    for j in range(K):
        t = (j + .5) / K; X = lambda a: (aw * 1.03 * (1 - t) + (r - 9) * t) * math.cos(a); Y = lambda a: (ah * 1.02 * (1 - t) + (r - 9) * t) * math.sin(a); a = R.random() * .1 + P.ph * .05; end = a + tau
        while a < end:
            x, y = X(a), Y(a); x2, y2 = X(a + .02), Y(a + .02); sp = math.hypot(x2 - x, y2 - y) / .02; rad = math.hypot((r - 9) * math.cos(a) - aw * math.cos(a), (r - 9) * math.sin(a) - ah * math.sin(a)) / K
            left = math.cos(a) < 0; w = (R.choice((7, 9.5)) if left else 8.5); da = w / sp; fold = .5 + .5 * math.sin(a * 6 + .5 * j * .35); l = .34 + .46 * fold + .24 * (-math.sin(a + .6)) + R.uniform(-.1, .1); mix = gmix(l)
            if left and j % 3 == 1: mix = wpick([("black", .46), ("white", .34), ("gold_lt", .2)])
            tile(P, x, y, w - .8, rad - .8, math.atan2(y2 - y, x2 - x), mix, 1); a += da
    # flowers on the right wing
    for i, (x, y, q) in enumerate(((52, -40, 11), (66, -8, 8.5), (56, 24, 12), (40, 58, 8), (74, 30, 6), (36, -66, 7))):
        P.dot(x, y, q * 2, ("red_dk", "teal", "mblue_dk")[i % 3], 3, True)
        for p in range(7): b = p * tau / 7 + P.ph; P.dot(x + q * .66 * math.cos(b), y + q * .66 * math.sin(b), q * .56, ("gold_lt", "white")[i % 2], 4, True)
        P.dot(x, y, q * .7, "gold", 5, True)
    # coils on the left wing
    for i, (x, y, q) in enumerate(((-58, -34, 15), (-66, 8, 10), (-52, 42, 14), (-34, -66, 9))): coil(P, x, y, q, 3, k=1 if i % 2 else -1, turns=2.2)
    # halo: branches running along the rim, each ends in a coil; sparks of leaf between them
    for i in range(10):
        a = i * tau / 10 + .31 + P.ph * .12; b = a - .46; tail = [((r - 9 + 15 * t) * math.cos(b + (a - b) * t), (r - 9 + 15 * t) * math.sin(b + (a - b) * t)) for t in np.linspace(0, .95, 10)]
        goldspiral(P, (r - 5) * math.cos(a), (r - 5) * math.sin(a), 11, 6, -a - 1.5 * tau, -1, 1.5, 4, tail)
        c = a + tau / 20 + .1; tile(P, (r + 4) * math.cos(c), (r + 4) * math.sin(c), 11, 8, c, ("gold_lt", "white")[i % 2], 6)
    P.line(alm(1.0), "black", 5, 5, thick=True); P.line(alm(1.0), "gold_lt", 3.2, 6, thick=True)
# ================= Pointelle =================
# local colours: shade, half light, full light. Dots stay unmixed; opposites sit in every group as accents
LOC = {
    'blue': ([("navy", .5), ("mblue", .3), ("violet", .14), ("orange", .06)], [("mblue", .56), ("indigo_lt", .2), ("lilac", .14), ("orange", .10)], [("indigo_lt", .42), ("white", .34), ("lilac", .14), ("yellow", .10)]),
    'warm': ([("violet", .34), ("blood", .36), ("mblue", .22), ("orange", .08)], [("orange", .48), ("coral", .28), ("yellow", .14), ("mblue", .10)], [("yellow", .52), ("white", .26), ("coral", .16), ("lilac", .06)]),
    'gold': ([("orange", .46), ("violet", .30), ("coral", .24)], [("yellow", .56), ("orange", .24), ("coral", .10), ("lilac", .10)], [("yellow", .50), ("white", .44), ("indigo_lt", .06)]),
    'rose': ([("violet", .46), ("blood", .22), ("mblue", .32)], [("coral", .52), ("lilac", .26), ("orange", .12), ("indigo_lt", .10)], [("pink", .40), ("white", .36), ("yellow", .16), ("lilac", .08)]),
    'lawn': ([("navy", .28), ("leafdk", .46), ("mblue", .16), ("blood", .10)], [("leafdk", .26), ("grass", .46), ("yellow", .18), ("orange", .10)], [("yellow", .52), ("grass", .32), ("white", .12), ("coral", .04)]),
}
BASE = {'blue': ("navy", "mblue", "indigo_lt"), 'warm': ("violet_dk", "rust", "orange"), 'gold': ("rust", "orange", "yellow_dk"), 'rose': ("violet_dk", "violet", "coral"), 'lawn': ("navy", "leafdk", "grass")}
def lv(l): return 0 if l < .34 else 1 if l < .68 else 2
def dab(P, x, y, d, g, l, z): P.dot(x, y, d * R.uniform(.86, 1.12), wpick(LOC[g][lv(l + R.uniform(-.13, .13))]), z, True)
def row(P, pts, pit, d, g, L, z, off=0., keep=None, dl=None):
    """dabs laid one after another along a line that follows the form; g = colour group (or function), L = light at (x, y)"""
    q = np.array(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; t = off * pit
    while t <= s[-1]:
        x, y = np.interp(t, s, q[:, 0]) + R.uniform(-.09, .09) * pit, np.interp(t, s, q[:, 1]) + R.uniform(-.09, .09) * pit
        if keep is None or keep(x, y): dab(P, x, y, d if dl is None else dl(x, y), g(x, y) if callable(g) else g, L(x, y), z)
        t += pit
def under(P, m, F, g, L, d=5):
    """thin ground in the local colour, so the dots stand on tone and no hole shows"""
    P.fill(m, F, d * .62, d * 2.4, d, lambda x, y: BASE[g(x, y) if callable(g) else g][lv(L(x, y))], 0)
def fixmix(P, f):
    """fill() hands canvas px to its colour function; give it game units"""
    return lambda x, y: f((x - P.W / 2) / P.u, (y - P.H / 2) / P.u)
def under2(P, m, F, g, L, d=5):
    f = fixmix(P, lambda x, y: BASE[g(x, y) if callable(g) else g][lv(L(x, y))]); P.fill(m, F, d * .62, d * 2.4, d, f, 0)
def sparse(P, pts, pit=7, d=3.2, mix=("yellow", "white")):
    q = np.array(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    for i, t in enumerate(np.arange(0, s[-1] + .1, pit)): P.dot(np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1]), d, mix[i % 2], 0, True)
def ell(cx, cy, rx, ry, a0=0, a1=tau, n=40): return [(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in np.linspace(a0, a1, n)]
def dot_step(P):
    # her body going past as dots: rows bend like a pulled ribbon, close together and lit at the front, opening into single dots behind
    n = 9
    def path(j): v = (j + .5) / n * 2 - 1; return [(x, v * P.hh * (.52 + .46 * math.sin((x / P.w + .5) * 2.7 + .3)) + 2.6 * math.sin(x * .045 + v * 1.3 + P.ph * 3)) for x in np.linspace(-P.hw + 2, P.hw - 2, 44)]
    if P.t:
        for j in (0, 4, 8): sparse(P, path(j), 9, 3.2)
        return
    L = lambda x, y: .52 - .5 * y / P.hh + .18 * x / P.hw
    for j in range(n):
        g = ('rose', 'rose', 'warm', 'gold', 'gold', 'blue', 'blue', 'blue', 'blue')[j]; q = path(j)
        def keep(x, y, j=j): t = x / P.w + .5; return R.random() < min(1, .22 + t * 1.25)
        row(P, q, 5.0, 5.2, g, L, 1, (j % 2) * .5, keep, lambda x, y: 3.0 + 2.6 * min(1, x / P.w + .75))
def dot_drop(P):
    # the shut parasol stabbed down and forward: a slim leaning cone with its crook handle sticking out behind, dot rows wound round it, lit from the left;
    # where the point lands the dots are thrown back up in rays
    r = P.hw; ln = 74; A0 = .50; tip = (17, r - 5); ca, sa = math.cos(A0), math.sin(A0)
    at = lambda u, v: (tip[0] - sa * u + ca * v, tip[1] - ca * u - sa * v)
    wd = lambda u: 14.5 * min(1, u / 44) ** .85 * (1 if u < 46 else max(.18, 1 - (u - 46) / 13))
    crook = [at(u, 0) for u in np.linspace(56, 72, 5)] + [at(72 + 6 * math.sin(a), -6 + 6 * math.cos(a)) for a in np.linspace(.3, 3.3, 9)]
    if P.t: sparse(P, A.circ(0, 0, r - 1, m=60), 7.4, 3.2); sparse(P, [at(u, wd(u)) for u in np.linspace(56, 0, 12)] + [at(u, -wd(u)) for u in np.linspace(0, 56, 12)], 7, 3); return
    rr = np.hypot(P.X, P.Y); m = rr < r - 1; ang = lambda x, y: math.atan2(y - tip[1], x - tip[0]); dist = lambda x, y: math.hypot(x - tip[0], y - tip[1])
    G = lambda x, y: 'warm' if dist(x, y) < 20 else 'rose' if dist(x, y) < 34 else 'blue'
    La = lambda x, y: .40 + .30 * math.sin(ang(x, y) * 10 + P.ph * 3) + (.25 if dist(x, y) < 14 else 0) - .12 * x / r
    under2(P, m, P.turn(tip[0], tip[1], 0), G, La, 5); q = 5; k = 0
    while q < 2 * r + 12: row(P, A.circ(tip[0], tip[1], q, -math.pi - .9, .9, 70), 4.7, 4.9, G, La, 1, (k % 2) * .5, lambda x, y: math.hypot(x, y) < r - .5); q += 4.6; k += 1
    for i in range(18):
        a = i * tau / 18 + P.ph * .2
        for k in range(1 + i % 2): P.dot((r + 2.5 + 4.4 * k) * math.cos(a), (r + 2.5 + 4.4 * k) * math.sin(a), 4 - k, ("mblue", "yellow", "coral")[i % 3], 1, True)
    P.line(crook, "navy", 5.4, 2, thick=True); P.line(crook, "orange", 3, 3, thick=True)
    cone = [at(u, wd(u)) for u in np.linspace(59, 0, 26)] + [at(u, -wd(u)) for u in np.linspace(0, 59, 26)]; Lc = lambda x, y: .74 - .034 * ((x - tip[0]) * ca - (y - tip[1]) * sa)
    P.line(cone + [cone[0]], "navy", 3.6, 4, thick=True); under2(P, P.poly(cone), P.flat(math.pi / 2 + .5), 'gold', Lc, 4.5)
    u = 57
    while u > 3: h = wd(u); row(P, [at(u + 1.8, -h), at(u - 2, 0), at(u + 1.8, h)], 4.0, 4.4, 'gold', Lc, 5, (int(u) % 2) * .4); u -= 3.5
    P.line([at(44, -10), at(3, 0)], "orange", 1.3, 6, thick=True); P.line([at(44, 5), at(3, 0)], "blood", 1.3, 6, thick=True)
    P.dot(*tip, 7, "white", 7, True)
def figure(P, fn):
    """the stand-in: hat, head, bodice, bustle and bell skirt, own parasol; fn(group, mask-lines) per part"""
    s = .86
    skirt = [[(x * s, y * s) for x, y in ell(0, 6 + k * 6.4, 9 + k * 3.1 + (3 if k > 1 else 0), 3.2, math.pi, 0, 16)] for k in range(8)]
    body = [[(x * s, y * s) for x, y in ell(1, -14 + k * 4.4, 8 - (1.2 if k == 3 else 0), 2, math.pi, 0, 9)] for k in range(5)]
    head = [[(x * s, y * s) for x, y in ell(2, -24, 1.5 + k * 2.6, 1.5 + k * 2.6, 0, tau * .9, 10)] for k in range(2)]
    hat = [[(x * s, y * s) for x, y in ell(2, -30 - k * 3, 9 - k * 2.6, 2, math.pi, 0, 9)] for k in range(2)]
    para = [[(x * s, y * s) for x, y in ell(-2, -34, 32 - k * 6.2, 17 - k * 3.4, math.pi, tau, 26)] for k in range(5)]
    for g, S in (('blue', skirt), ('rose', body), ('gold', head), ('warm', hat), ('warm', para)): fn(g, S)
def dot_decoy(P):
    # warning: her dot figure standing there. Painted: the figure lights up, solid with dots, and the dots around it fly off in rings
    r = P.hw; e = 1.0 + P.ph * .06; sc = lambda q: [(x * e, y * e) for x, y in q]
    if P.t:
        figure(P, lambda g, S: [sparse(P, q, 5.2, 3.0, {"blue": ("white", "indigo_lt"), "rose": ("white", "yellow")}.get(g, ("yellow", "white"))) for q in S[::2]]); sparse(P, A.circ(0, 0, r - 1, m=60), 11.4, 2.6); return
    rr = np.hypot(P.X, P.Y); G = lambda x, y: 'blue'
    La = lambda x, y: .06 + .60 * (math.hypot(x, y) / r) ** 2.4 + .14 * math.sin(9 * math.atan2(y, x) + math.hypot(x, y) * .12 + P.ph * 3)
    under2(P, rr < r * .95, P.turn(0, 0, 0), G, La, 5.5)
    for j in range(2, 10): q = r * j / 9.3; row(P, A.circ(0, 0, q, .13 * j, tau + .13 * j - 4.6 / q, m=60), 5.0, 5.0, G, La, 1)
    for i in range(26):
        a = i * tau / 26 + P.ph * .1
        for k in range(3 if i % 2 else 2): P.dot((r + 1 + k * 4.4) * math.cos(a), (r + 1 + k * 4.4) * math.sin(a), 4.6 - k * .9, wpick(LOC['blue' if i % 3 else 'gold'][1]), 1, True)
    # silhouette: canopy, stick, hat, head, bodice, bell skirt with the bustle behind
    canopy = [(-32, -29)] + [(-2 + 30 * math.cos(a), -28 + 15 * math.sin(a)) for a in np.linspace(math.pi, tau, 22)] + [(28, -29), (18, -31), (8, -28), (-2, -31), (-12, -28), (-22, -31)]
    bell = [(-4, -5), (5, -5), (8, 2), (14, 16), (21, 36), (-24, 36), (-22, 20), (-19, 8), (-13, 0)]; chest = [(-5, -5), (-7, -13), (-4, -17), (4, -17), (8, -12), (5, -5)]
    P.line(sc([(9, -30), (11, -8)]), "white", 2, 3, thick=True); P.line(sc([(5, -14), (11, -9)]), "coral", 4, 3, thick=True)
    for g, sh, y0, y1, c0, L in (('gold', bell, -5, 36, 0, lambda x, y: .84 - .026 * x - .004 * y), ('warm', chest, -17, -5, 1, lambda x, y: .60 - .05 * x), ('gold', canopy, -44, -28, -2, lambda x, y: .78 - .022 * (x + 2))):
        q = sc(sh); m = P.poly(q); P.line(q + [q[0]], "navy", 3.4, 2, thick=True); f = fixmix(P, lambda x, y: BASE[g][lv(L(x, y))]); P.fill(m, P.flat(), 3, 11, 4.6, f, 3); y = y0 * e + 1
        while y < y1 * e:
            row(P, [(x, y + 2.2 * (1 - ((x - c0) / 26) ** 2)) for x in np.linspace(-34, 32, 30)], 4.3, 4.5, g, L, 4, (int(y) % 2) * .5, lambda x, y: inside(P, m, x, y)); y += 3.8
    P.dot(1 * e, -21.5 * e, 8.5, "pink", 5, True); P.line(sc([(-6, -24.5), (8, -24.5)]), "orange", 3.6, 6, thick=True); P.line(sc([(-2, -27), (4, -27)]), "yellow", 4, 6, thick=True)
def dot_spray(P):
    # colour thrown from the open parasol: arcs of dots leaving it, each arc one colour, white heat at the parasol to deep blue at the far edge; furrows of shade run outward
    ox, oy = -P.hw - 12, 4; far = 150; D = lambda x, y: math.hypot(x - ox, y - oy)
    def G(x, y): d = D(x, y) + 9 * math.sin(math.atan2(y - oy, x - ox) * 9 + 1) + R.uniform(-5, 5); return 'gold' if d < 44 else 'warm' if d < 72 else 'rose' if d < 98 else 'blue'
    def L(x, y): a = math.atan2(y - oy, x - ox); return .60 + .30 * math.sin(a * 11 + P.ph * 2.6) - .20 * (y / P.hh) - .10 * (D(x, y) - 70) / 70
    edge = lambda x, y: abs(y) < P.hh - 1 + 2.5 * math.sin(x * .3 + P.ph * 3) and -P.hw < x < P.hw - 2 + 3 * math.cos(y * .28)
    if P.t:
        for q in (30, 62, 94, 126): sparse(P, [p for p in A.circ(ox, oy, q, -1.1, 1.1, 50) if edge(*p)], 9, 3.4)
        sparse(P, [(-P.hw + 2, -P.hh + 2), (P.hw - 2, -P.hh + 2), (P.hw - 2, P.hh - 2), (-P.hw + 2, P.hh - 2)], 10, 2.8); return
    m = (np.abs(P.X) < P.hw - 1) & (np.abs(P.Y) < P.hh - 1); under2(P, m, P.turn(ox, oy, 0), G, L, 6.5); q = 13; j = 0
    while q < far:
        row(P, A.circ(ox, oy, q, -1.35, 1.35, 70), 5.6 if q < 90 else 6.1, 5.5 if q < 90 else 6.1, G, L, 1, (j % 2) * .5, edge); q += 5.1; j += 1
    for i in range(14): a = -.40 + i * .06; q = 134 + R.uniform(0, 9); P.dot(ox + q * math.cos(a), oy + q * math.sin(a), R.uniform(3, 5), ("mblue", "yellow", "coral", "white")[i % 4], 1, True)
def dot_every(P):
    # the whole picture at once: a river afternoon in dots. Low sun, rings of light across the sky, water with the sun's path, trees with lit and dark sides, lawn with long shadows
    sx, sy = 34, -46; hor = 6; bank = lambda x: 40 + 9 * math.sin(x * .018 + 1); C = [(-88, -34, 40, 44), (-54, -58, 26, 26), (100, -22, 27, 36)]
    E = lambda x, y: abs(x) < P.hw - 1.5 + 2.5 * math.sin(y * .21 + P.ph * 3) and abs(y) < P.hh - 1.5 + 2.5 * math.sin(x * .19 + 1 + P.ph * 3)
    def crown(x, y):
        for i, (cx, cy, a, b) in enumerate(C):
            q = ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2; t = math.atan2(y - cy, x - cx)
            if q < (1 + .09 * math.sin(7 * t + i)) ** 2: return i
        return -1
    trunk = lambda x, y: (abs(x + 84 + .06 * y) < 5 and 0 < y < 62) or (abs(x - 101) < 3.6 and 8 < y < 52)
    sun = lambda x, y: math.hypot(x - sx, y - sy)
    def G(x, y):
        if trunk(x, y): return 'rose'
        if crown(x, y) >= 0: return 'lawn'
        if y < hor: d = sun(x, y); return 'gold' if d < 34 else 'warm' if d < 54 else 'rose' if d < 74 else 'blue'
        if y < bank(x): return 'gold' if abs(x - sx) < 13 + 5 * math.sin(y * .9 + P.ph * 3) else 'blue'
        return 'lawn'
    def L(x, y):
        c = crown(x, y)
        if trunk(x, y): return .2 + (.35 if (x + 84 > 1 and x < 0) or 0 < x < 101 else 0)
        if c >= 0: cx, cy, a, b = C[c]; s = 1 if sx > cx else -1; return .40 + .40 * s * (x - cx) / a - .30 * (y - cy) / b
        if y < hor: return .92 - .0032 * sun(x, y) + .20 * math.sin(sun(x, y) * .36 - P.ph * 6.28)
        if y < bank(x): return (.95 if abs(x - sx) < 16 else .42) + .28 * math.sin(y * .8 + math.sin(x * .05) * 2 + P.ph * 6.28)
        d = y - bank(x); sh = max(math.exp(-((x + 96 + d * .5) / 24) ** 2), math.exp(-((x - 106 - d * .4) / 15) ** 2)); return .80 - .66 * sh - .22 * (d / 60) + .08 * math.sin(x * .16)
    if P.t:
        sparse(P, [(-P.hw + 3, -P.hh + 3), (P.hw - 3, -P.hh + 3), (P.hw - 3, P.hh - 3), (-P.hw + 3, P.hh - 3), (-P.hw + 3, -P.hh + 3)], 11, 4)
        for q in (14, 36, 58): sparse(P, A.circ(sx, sy, q, m=50), 10, 4)
        sparse(P, [(x, hor) for x in (-112, 112)], 11, 3.6, ("white", "indigo_lt")); sparse(P, [(x, bank(x)) for x in np.linspace(-112, 112, 20)], 11, 3.6, ("yellow", "grass"))
        for cx, cy, a, b in C: sparse(P, ell(cx, cy, a, b), 11, 3.6, ("grass", "yellow"))
        return
    xs, ys = P.X, P.Y; a = np.hypot(xs - sx, ys - sy) + 1e-6; sky = ys < hor; Fx = np.where(sky, -(ys - sy) / a, 1.); Fy = np.where(sky, (xs - sx) / a, 0.)
    under2(P, (np.abs(xs) < P.hw - 3) & (np.abs(ys) < P.hh - 3), (Fx, Fy), G, L, 7); d, pit = 5.6, 5.5
    openair = lambda x, y: E(x, y) and crown(x, y) < 0 and not trunk(x, y)
    q = 3; j = 0
    while q < 190: row(P, A.circ(sx, sy, q, .1 * j, tau + .1 * j - pit / q * .8, m=90), pit, d, G, L, 1, 0, lambda x, y: openair(x, y) and y < hor); q += 5.0; j += 1
    y = hor + 2.2
    while y < P.hh + 2: row(P, [(x, y + (1.5 * math.sin(x * .05 + y) if y < 44 else 9 * math.sin(x * .018 + 1) * .6)) for x in np.linspace(-P.hw - 2, P.hw + 2, 50)], pit + .5, d + .2, G, L, 1, (int(y) % 2) * .5, lambda x, y: openair(x, y) and y >= hor); y += 4.9
    for i, (cx, cy, a, b) in enumerate(C):
        for k in range(1, 10):
            f = k / 8.6
            if a * f < 3: continue
            row(P, [(cx + a * f * (1 + .09 * math.sin(7 * t + i)) * math.cos(t), cy + b * f * (1 + .09 * math.sin(7 * t + i)) * math.sin(t)) for t in np.linspace(0, tau, 60)], pit, d, 'lawn', L, 2, 0, lambda x, y, i=i: E(x, y) and crown(x, y) in (i, -1))
    for x0, y0, y1, w in ((-85, 4, 60, 4), (101, 12, 50, 2)):
        for o in np.arange(-w, w + .1, 4): row(P, [(x0 + o, y0), (x0 + o - .06 * (y1 - y0), y1)], 5, 5, 'rose', L, 3)
    P.dot(sx, sy, 17, "white", 4, True); row(P, A.circ(sx, sy, 11.5), 5, 5.2, 'gold', lambda x, y: .9, 5)
def main(out, only):
    A.SPEC.clear(); A.SPEC.update({k: v for k, v in SPEC.items() if not only or k in only})
    for k in A.SPEC: setattr(A, k, globals()[k])
    A.main(out, [])
if __name__ == "__main__": main(sys.argv[1], sys.argv[2:])
