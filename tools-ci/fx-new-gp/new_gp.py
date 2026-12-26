"""Attack pictures for the NEW moves of Gilda (mosaic) and Pointelle (dot), on the shared kit (fx-art/KIT.md).
Usage: new_gp.py OUTDIR [picture ...]"""
import math, sys
import numpy as np
sys.path.insert(0, '/mnt/project-files/fixes/fx-art/tools')
import attacks as A
# ---------------- CONFIG ----------------
# picture -> box w x h in game units (the hit shape), edge margin in units, px per unit
# sizes follow fixes/movelist2/SF6-GUIDE.md (leo 2026-12-26: supers smaller, Street Fighter as the reference): nothing over 132 x 138, loose drops at most 8 units outside
SPEC = {
    'mosaic_march': (60, 90, 10, 8), 'mosaic_snatch': (120, 120, 12, 7), 'mosaic_leaf': (90, 14, 8, 8), 'mosaic_fall': (100, 130, 15, 6.1), 'mosaic_age': (132, 132, 10, 6.7),
    'dot_step': (160, 44, 10, 5.6), 'dot_drop': (70, 70, 12, 8), 'dot_decoy': (88, 88, 14, 8), 'dot_spray': (120, 100, 12, 7), 'dot_every': (132, 136, 10, 6.5),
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
    # the robe thrown forward by the palm: courses of tiles curve round the hand like cloth in the wind, flat at her side, bulging ahead; the eye sits at the palm
    px, py = -P.hw + 5, -17
    def edge(y):
        v = y / P.hh; return P.hw * (.30 + .70 * max(0, 1 - abs((v + .12 - P.ph * .1) / 1.13) ** 2.6) ** .6)
    ys = np.linspace(-P.hh, P.hh, 34); E = [(-P.hw + 1.5 * math.sin(y * .12), y) for y in ys[::-1]] + [(edge(y), y) for y in ys]
    if P.t:
        P.line(E + [E[0]], "gold_lt", 1.9, 0, thick=True); P.line(A.spiral(px + 13, py, 11, 1.8, 0), "gold_lt", 1.9, 0, thick=True)
        for q in (30, 46): P.line([z for z in A.circ(px, py, q, -1.3, 1.45, 30) if z[0] < edge(z[1]) and z[1] > -P.hh], "gold", 1.4, 0, thick=True)
        return
    m = P.poly(E); P.fill(m, P.turn(px, py, 0), 3, 30, 5, "hair_brn", 0, brush='flat'); q = 3; j = 0
    while q < 92:
        h = (8.5, 6.5, 10)[j % 3]; w = (6.5, 9, 5.5)[j % 3]; q += h / 2; a = -2.9 + (j % 2) * .1 + P.ph * .05
        while a < 2.9:
            x, y = px + q * math.cos(a), py + q * math.sin(a)
            if -P.hw - .5 < x < edge(y) - 1.5 and abs(y) < P.hh - 1:
                fold = .5 + .5 * math.sin(a * 6 + .5 * j + P.ph * 2); mix = gmix(.18 + .52 * fold + .30 * x / P.hw + R.uniform(-.1, .1))
                if j % 3 == 2 and R.random() < .6: mix = wpick([("black", .5), ("white", .5)])
                tile(P, x, y, h - .8, w - .8, a, mix)
            a += w / q
        q += h / 2; j += 1
    P.line([(edge(y) - .5, y) for y in ys], "black", 5, 2, thick=True); P.line([(edge(y) - .5, y) for y in ys], "gold_lt", 3.2, 3, thick=True)
    coil(P, px + 9, py, 13, 4, turns=2.1); coil(P, 6, 22, 7.5, 4, k=-1)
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
        t = (P.hh - y) / P.h; a = .10 + .22 * t * t + P.ph * .05; return x + 11 * t * t - 6 * t + 2, y + (x + P.hw) * a * .22 * t, a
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
        t = R.random(); px, py = P.hw + R.uniform(0, 5), -P.hh + 8 + t * 74; tile(P, px, py, R.uniform(4, 7), R.uniform(3.5, 6), R.uniform(-1, 1), ("gold_lt", "gold", "white")[i % 3], 1)
    for i, (x, y, r) in enumerate(((8, -30, 17), (-24, 6, 11), (18, 28, 13), (-26, -44, 8))): cx, cy, _ = warp(x, y); coil(P, cx, cy, r, 3, k=1 if i % 2 == 0 else -1, turns=2.1)
    P.line([(warp(P.hw - 5, y)[0] + 1, warp(P.hw - 5, y)[1]) for y in np.linspace(-P.hh + 40, P.hh, 12)], "gold_lt", 2.6, 2, thick=True)
def mosaic_age(P):
    # the golden robe folding shut round the rival, compact: two wings of cloth with an almond left open for the bodies. Left wing: upright black, white and gold bars and coils;
    # right wing: round flowers; the rim breaks into eight branches that end in spirals
    r = P.hw; aw, ah = 23, 45; rr = np.hypot(P.X, P.Y); al = np.hypot(P.X / aw, P.Y / ah); alm = lambda k: [(aw * k * math.cos(a), ah * k * math.sin(a)) for a in np.linspace(0, tau, 54)]
    if P.t:
        P.line(A.circ(0, 0, r - 1, m=60), "gold_lt", 2.2, 0, thick=True); P.line(alm(1), "gold_lt", 2.2, 0, thick=True)
        for i in range(6): a = i * tau / 6 + .52; P.line(A.spiral((r - 17) * math.cos(a), (r - 17) * math.sin(a), 10, 1.6, a), "gold", 1.8, 0, thick=True)
        return
    q0 = r - 7; P.fill((rr < q0) & (al > 1), P.turn(0, 0, 0), 4, 30, 6.5, "hair_brn", 0, brush='flat'); K = 5
    for j in range(K):
        t = (j + .5) / K; X = lambda a: (aw * 1.04 * (1 - t) + (q0 - 1) * t) * math.cos(a); Y = lambda a: (ah * 1.02 * (1 - t) + (q0 - 1) * t) * math.sin(a); a = R.random() * .1 + P.ph * .05; end = a + tau
        while a < end:
            x, y = X(a), Y(a); x2, y2 = X(a + .02), Y(a + .02); sp = math.hypot(x2 - x, y2 - y) / .02; rad = math.hypot((q0 - aw) * math.cos(a), (q0 - ah) * math.sin(a)) / K; left = math.cos(a) < 0; w = R.choice((6, 8)) if left else 7
            fold = .5 + .5 * math.sin(a * 6 + .2 * j); mix = gmix(.34 + .46 * fold - .24 * math.sin(a + .6) + R.uniform(-.1, .1))
            if left and j % 3 == 1: mix = wpick([("black", .46), ("white", .34), ("gold_lt", .2)])
            if rad > 2.2: tile(P, x, y, w - .7, rad - .7, math.atan2(y2 - y, x2 - x), mix, 1)
            a += w / sp
    for i, (x, y, q) in enumerate(((39, -24, 9.5), (45, 8, 8), (32, 38, 8.5))):
        P.dot(x, y, q * 2, ("red_dk", "teal", "mblue_dk")[i % 3], 3, True)
        for p_ in range(6): b = p_ * tau / 6 + P.ph; P.dot(x + q * .66 * math.cos(b), y + q * .66 * math.sin(b), q * .62, ("gold_lt", "white")[i % 2], 4, True)
        P.dot(x, y, q * .75, "gold", 5, True)
    for i, (x, y, q) in enumerate(((-41, -20, 11.5), (-43, 14, 9), (-29, 41, 8.5))): coil(P, x, y, q, 3, k=1 if i % 2 else -1, turns=1.9)
    for i in range(8):
        a = i * tau / 8 + .31 + P.ph * .12; b = a - .55; tail = [((r - 7 + 9 * t) * math.cos(b + (a - b) * t), (r - 7 + 9 * t) * math.sin(b + (a - b) * t)) for t in np.linspace(0, .95, 10)]
        goldspiral(P, (r - 7) * math.cos(a), (r - 7) * math.sin(a), 9.5, 6, -a - 1.4 * tau, -1, 1.4, 3.8, tail)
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
        for k in range(2 if i % 2 else 1): P.dot((r + 1 + k * 4.4) * math.cos(a), (r + 1 + k * 4.4) * math.sin(a), 4.6 - k * .9, wpick(LOC['blue' if i % 3 else 'gold'][1]), 1, True)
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
    # colour thrown from the open parasol: a fan, narrow at the canopy and full height ahead; each arc one colour, white heat at the parasol to deep blue at the front, furrows of shade run outward
    ox, oy = -P.hw - 12, 2; D = lambda x, y: math.hypot(x - ox, y - oy)
    def half(x): t = (x + P.hw) / P.w; return P.hh * min(1, .50 + .62 * max(0, t) ** .55)
    front = lambda y: P.hw * (1 - .20 * abs(y / P.hh) ** 2.4)
    def G(x, y): d = D(x, y) + 9 * math.sin(math.atan2(y - oy, x - ox) * 9 + 1) + R.uniform(-5, 5); return 'gold' if d < 44 else 'warm' if d < 72 else 'rose' if d < 98 else 'blue'
    def L(x, y): a = math.atan2(y - oy, x - ox); return .60 + .32 * math.sin(a * 9 + P.ph * 2.6) - .16 * (y / P.hh) - .10 * (D(x, y) - 70) / 70
    edge = lambda x, y: -P.hw - 1 < x < front(y) + 2 * math.sin(y * .5 + P.ph * 4) and abs(y) < half(x) + 1.5 * math.sin(x * .4 + P.ph * 3)
    if P.t:
        for q in (30, 62, 94): sparse(P, [z for z in A.circ(ox, oy, q, -1.2, 1.2, 60) if edge(*z)], 9, 3.4)
        xs = np.linspace(-P.hw, front(P.hh), 20); sparse(P, [(x, -half(x)) for x in xs] + [(front(y), y) for y in np.linspace(-P.hh, P.hh, 14)] + [(x, half(x)) for x in xs[::-1]], 9, 3); return
    xs = np.linspace(-P.hw, front(P.hh), 20); m = P.poly([(x, -half(x) + 2) for x in xs] + [(front(y) - 2, y * .97) for y in np.linspace(-P.hh, P.hh, 20)] + [(x, half(x) - 2) for x in xs[::-1]]); under2(P, m, P.turn(ox, oy, 0), G, L, 6.5); q = 13; j = 0
    while q < 140: row(P, A.circ(ox, oy, q, -1.4, 1.4, 70), 5.5 if q < 80 else 6.2, 5.6 if q < 80 else 6.4, G, L, 1, (j % 2) * .5, edge); q += 5.2; j += 1
    for i in range(9): y = -P.hh * .7 + i * P.hh * .175; P.dot(front(y) + R.uniform(2, 6), y, R.uniform(3, 4.6), ("mblue", "yellow", "coral", "white")[i % 4], 1, True)
def dot_every(P):
    # the whole picture in one round burst that rolls forward: low sun with rings of light, one tree on the near side, the river with the sun's path, a lawn with the tree's shadow
    sx, sy = 14, -22; hor = 17; bank = lambda x: 39 + 4 * math.sin(x * .05 + 1); C = [(-44, -16, 21, 34)]
    rim = lambda t: 1 + .035 * math.sin(11 * t + P.ph * 5); q_ = lambda x, y: (abs(x / P.hw) ** 2.7 + abs(y / P.hh) ** 2.7) ** (1 / 2.7)
    E = lambda x, y: q_(x, y) < rim(math.atan2(y, x)) - .02; sun = lambda x, y: math.hypot(x - sx, y - sy)
    def crown(x, y): cx, cy, a, b = C[0]; t = math.atan2(y - cy, x - cx); return ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 < (1 + .10 * math.sin(6 * t)) ** 2
    trunk = lambda x, y: abs(x + 42) < 3.6 and 10 < y < 46
    def G(x, y):
        if trunk(x, y): return 'rose'
        if crown(x, y): return 'lawn'
        if y < hor: d = sun(x, y); return 'gold' if d < 24 else 'warm' if d < 38 else 'rose' if d < 52 else 'blue'
        if y < bank(x): return 'gold' if abs(x - sx) < 11 + 4 * math.sin(y * .9 + P.ph * 3) else 'blue'
        return 'lawn'
    def L(x, y):
        if trunk(x, y): return .2 + (.4 if x > -42 else 0)
        if crown(x, y): cx, cy, a, b = C[0]; return .42 + .44 * (x - cx) / a - .26 * (y - cy) / b
        if y < hor: return .92 - .005 * sun(x, y) + .22 * math.sin(sun(x, y) * .45 - P.ph * 6.28)
        if y < bank(x): return (.95 if abs(x - sx) < 13 else .40) + .28 * math.sin(y * .9 + P.ph * 6.28)
        return .82 - .66 * math.exp(-((x + 48 + (y - 40) * .4) / 15) ** 2) - .12 * (y - 40) / 28
    ring = [(P.hw * c * k, P.hh * s_ * k) for t in np.linspace(0, tau, 60) for c, s_ in [(math.cos(t), math.sin(t))] for k in [1 / max(1e-6, (abs(c) ** 2.7 + abs(s_) ** 2.7) ** (1 / 2.7))]]
    if P.t:
        sparse(P, [(x * .98, y * .98) for x, y in ring], 9, 3.4)
        for q in (11, 26, 42): sparse(P, A.circ(sx, sy, q, m=50), 9, 3.4)
        sparse(P, [(x, bank(x)) for x in np.linspace(-58, 58, 20)], 9, 3.2, ("yellow", "grass")); return
    m = np.vectorize(lambda v: v)((np.abs(P.X / P.hw) ** 2.7 + np.abs(P.Y / P.hh) ** 2.7) < .90); a = np.hypot(P.X - sx, P.Y - sy) + 1e-6; sky = P.Y < hor; Fx = np.where(sky, -(P.Y - sy) / a, 1.); Fy = np.where(sky, (P.X - sx) / a, 0.)
    under2(P, m, (Fx, Fy), G, L, 6); d, pit = 5.5, 5.3; openair = lambda x, y: E(x, y) and not crown(x, y) and not trunk(x, y); q = 8; j = 0
    while q < 100: row(P, A.circ(sx, sy, q, .1 * j, tau + .1 * j - pit / q * .8, m=90), pit, d, G, L, 1, 0, lambda x, y: openair(x, y) and y < hor); q += 4.9; j += 1
    y = hor + 2
    while y < P.hh + 2: row(P, [(x, y + 1.5 * math.sin(x * .07 + y)) for x in np.linspace(-P.hw - 2, P.hw + 2, 40)], pit + .3, d, G, L, 1, (int(y) % 2) * .5, lambda x, y: openair(x, y) and y >= hor); y += 4.8
    cx, cy, ca, cb = C[0]
    for k in range(1, 7): f = k / 6; row(P, [(cx + ca * f * (1 + .10 * math.sin(6 * t)) * math.cos(t), cy + cb * f * (1 + .10 * math.sin(6 * t)) * math.sin(t)) for t in np.linspace(0, tau, 50)], pit, d, 'lawn', L, 2, 0, E)
    for o in (-2.4, 2.2): row(P, [(-42 + o, 14), (-42 + o * 1.5, 46)], 4.6, 4.8, 'rose', L, 3)
    P.dot(sx, sy, 14, "white", 4, True)
    for i in range(12): t = -1.0 + i * .18; c, s_ = math.cos(t), math.sin(t); k = 1 / (abs(c) ** 2.7 + abs(s_) ** 2.7) ** (1 / 2.7); o = R.uniform(2, 6); P.dot(P.hw * c * k + o, P.hh * s_ * k, R.uniform(3, 4.6), ("yellow", "white", "coral", "mblue")[i % 4], 1, True)
def main(out, only):
    A.SPEC.clear(); A.SPEC.update({k: v for k, v in SPEC.items() if not only or k in only})
    for k in A.SPEC: setattr(A, k, globals()[k])
    A.main(out, [])
if __name__ == "__main__": main(sys.argv[1], sys.argv[2:])
