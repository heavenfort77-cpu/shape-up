"""Second pass (leo 2026-12-26: Gold Leaf reads as nothing, the others can improve): Gilda's Gold Leaf, Mosaic March, Tile Fall, Pointelle's Colour Spray, Every Dot At Once.
Open shapes with one clear direction, like Namiko's waves. Usage: second_gp.py OUTDIR [picture ...]"""
import math, sys
import numpy as np
sys.path.insert(0, '/mnt/project-files/fixes/fx-new-gilda-pointelle/tools')
import new_gp as G
from new_gp import A, R, tau, tile, coil, ribbon, goldspiral, ground, gmix, wpick, sparse, row, LOC, dab
# ---------------- CONFIG ----------------
# picture -> box w x h in game units, edge margin, px per unit. mosaic_leaf, mosaic_leafb = four steps of one throw (0, 1, b0, b1); they stand on the floor and hit nobody
SPEC = {'mosaic_leaf': (130, 100, 8, 6.4), 'mosaic_leafb': (130, 100, 8, 6.4), 'mosaic_march': (60, 90, 12, 8), 'mosaic_fall': (100, 130, 12, 6.3), 'dot_spray': (120, 100, 12, 7), 'dot_every': (132, 132, 12, 6.4)}
# half width of the floor Gold Leaf paints: 3 stage tiles of 30
LAID = 45
# ----------------------------------------
def bez(*p, n=60):
    p = np.array(p, float); t = np.linspace(0, 1, n)[:, None]
    return ((1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t ** 3 * p[3])
def strip(P, pts, wf, rows, light, z=1, tl=7.5, accent=.12):
    """a band of laid tiles along a path; wf(t) = width, light(t, o) = 0..1"""
    q = np.array(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; S = s[-1]; at = lambda t: np.array([np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])])
    def nrm(t): d = at(min(S, t + .7)) - at(max(0, t - .7)); d /= np.hypot(*d) + 1e-6; return d, np.array([-d[1], d[0]])
    ts = np.linspace(0, S, 50); E = [[tuple(at(t) + k * nrm(t)[1] * wf(t / S) / 2) for t in ts] for k in (1, -1)]
    if P.t: return E
    ground(P, P.poly(E[0] + E[1][::-1]))
    for r in range(rows):
        o = (r + .5) / rows - .5; t = tl * (.3 + .5 * (r % 2))
        while t < S - 1:
            w = wf(t / S); d, n = nrm(t); c = at(t) + n * o * w; mix = gmix(light(t / S, o) + R.uniform(-.12, .12))
            if R.random() < accent: mix = wpick([("black", .3), ("foamw", .4), ("teal", .3)])
            if w / rows > 2.4: tile(P, c[0], c[1], tl - .8, w / rows - .8, math.atan2(d[1], d[0]), mix, z)
            t += tl
    for e in E: ribbon(P, e, 2.4, z + 1)
    return E
def leaf(P, x, y, s, a, curl, z):
    """one loose sheet of gold leaf: a thin square bent by the air, its lit half and its turned-up corner"""
    c, n = math.cos(a), math.sin(a); rot = lambda u, v: (x + c * u - n * v * curl, y + n * u + c * v * curl); h = s / 2
    q = [rot(-h, -h), rot(0, -h * 1.25), rot(h, -h), rot(h * .86, 0), rot(h, h), rot(0, h * .75), rot(-h, h), rot(-h * 1.1, 0)]; m = P.poly(q); up = P.poly([q[0], q[1], q[2], q[3]])
    for k in range(3): P.fill(m, P.flat(a), 2, 7, 2.8, "gold_lt", z + k * .01, thick=True)
    P.fill(m & ~up, P.flat(a), 2.6, 7, 2.4, "amber", z + .1, thick=True); P.line([q[0], q[1], q[2]], "foamw", 1.9, z + .2, thick=True); P.line(q + [q[0]], "hair_brn", 1.0, z + .3, thick=True)
def leafstep(P, k):
    # k = 0..3: the palm hits the floor and sheets of gold leaf leap up on both sides, spread, flutter down and lie as a shining gold floor
    f = P.hh; w = (26, LAID, LAID, LAID)[k]
    if P.t:
        P.line([(-LAID, f - 1), (-LAID, f - 13), (LAID, f - 13), (LAID, f - 1), (-LAID, f - 1)], "gold_lt", 1.9, 0, thick=True)
        for x in (-15, 15): P.line([(x, f - 13), (x, f - 1)], "gold", 1.5, 0, thick=True)
        for x, y, a in ((-48, 14, .5), (46, 6, -.4), (-40, -14, -.3), (52, -22, .6)): h = 6; P.line([(x + h * 1.4 * math.cos(a + i * tau / 4 + .78), y + h * 1.4 * math.sin(a + i * tau / 4 + .78)) for i in range(5)], "gold_lt", 1.6, 0, thick=True)
        return
    y0 = f - 14; ground(P, (np.abs(P.X) < w) & (P.Y > y0) & (P.Y < f))
    n = int(round(w * 2 / 7.5)); tw = 2 * w / n
    for j, (y, h) in enumerate(((y0 + 3, 5), (y0 + 10, 7.4))):
        for i in range(n + (j % 2)):
            x = -w + (i + .5 - .5 * (j % 2)) * tw
            if abs(x) < w - 1: tile(P, x, y, tw - .8, h - .5, 0, ("gold_lt" if (i * 3 + j + k) % 4 else "foamw") if k > 1 else gmix(.7 + .25 * math.sin(i + j)), 1)
    ribbon(P, [(-w, y0), (w, y0)], 2.4, 2)
    if k: 
        for x, d in ((-34, 1), (34, -1), (0, 1)): goldspiral(P, x, y0 + 7.5, 6.2, 3, .4, d, 1.5, 1.9)
    ribbon(P, [(-w, y0), (-w, f)], 2.4, 2); ribbon(P, [(w, y0), (w, f)], 2.4, 2)
    # sheets fly in a fan: angle over the floor (degrees), reach, size; each step moves them out, then down. The middle stays open for her body
    J = [(18, 50, 15), (33, 58, 17), (46, 72, 19), (57, 88, 17), (66, 70, 16), (40, 47, 14), (24, 66, 15), (54, 58, 13), (70, 96, 15)]
    for i in range(18):
        a0, rg, sz = J[(i // 2) % 9]; sd = 1 if i % 2 else -1; a0 = math.radians(a0 + (4 if sd > 0 else -3)); g = (.52, 1.0, 1.02, 1.0)[k]; x = sd * min(60, rg * g * math.cos(a0) + (9, 6, 12, 14)[k]); up = rg * g * math.sin(a0) + (12, 10, 0, 0)[k]
        if k == 2: up = up * .62 + 10
        if k == 3: up = 17 + 13 * ((i * .37) % 1)
        if (k == 0 and i > 11) or (k == 3 and i % 3 != 0) or (k == 2 and i in (4, 11, 13)): continue
        y = f - min(up, 93); a = sd * (1.2 - a0) + ((i * .61) % 1 - .5) * 1.1 + k * .6 * (-1) ** (i // 2); leaf(P, x, y, sz * (.9, 1.05, 1, .9)[k], a, (.95, .85, .62, .45)[k], 5 + i * .5)
    if k in (1, 3):
        for x, y, q in (((-54, -30, 6), (56, -12, 5), (-28, -40, 4)) if k == 1 else ((-38, 26, 6), (30, 24, 7), (52, 30, 4))):
            P.line([(x - q, y), (x + q, y)], "foamw", 1.7, 14, thick=True); P.line([(x, y - q), (x, y + q)], "foamw", 1.7, 14, thick=True)
def mosaic_leaf(P): leafstep(P, 0 if P.t or not P.ph else 1)
def mosaic_leafb(P): leafstep(P, 2 if P.t or not P.ph else 3)
def mosaic_march(P):
    # the robe flung forward from the palm: three streams of tiles, air between them, each rolling up into a golden eye at its end
    o = (-P.hw + 1, -15); s = P.ph * 5
    J = [(bez(o, (-12, -42), (10, -46 - s), (15, -29 + s * .4)), 19, (13, -27, 11.5), 1), (bez(o, (-14, -14), (0, 6 + s), (18, 6)), 20, (17, 6, 12), -1), (bez((o[0], -8), (-28, 22), (-14, 40), (8, 34 + s * .6)), 21, (11, 31, 13), 1)]
    if P.t:
        for q, w, (x, y, r), k in J: P.line([tuple(v) for v in q], "gold_lt", 2, 0, thick=True); P.line(A.spiral(x, y, r, 1.7, 0, k), "gold", 1.7, 0, thick=True)
        return
    P.holes = [J[1][2]]
    for i, (q, w, e, k) in enumerate(J): strip(P, q, lambda t, w=w: w * (.5 + .5 * min(1, t * 2.2)) * (1 if t < .8 else 1 - (t - .8) * 1.6), 3, lambda t, o: .25 + .55 * t - .5 * o, 1 + i * 2, 6.5)
    # outer streams roll up into golden branches, the middle one carries the eye
    for i in (0, 2): (x, y, r), k = J[i][2:]; [P.dot(x, y, r * 1.9, "gold_lt", 8 + c * .01, True) for c in range(2)]; goldspiral(P, x, y, r + 1, 9, (2.6, -2.6)[i // 2] + P.ph * .4, k, 1.8, 4.4)
    x, y, r = J[1][2]; coil(P, x, y, r, 8, 2.0, .5, -1)
    for x, y, a in ((27, -40, .4), (32, -14 + s, .9), (31, 20 - s, .2), (28, 43, .6)): tile(P, x, y, 6, 5, a + P.ph, "gold_lt", 9)
def mosaic_fall(P):
    # a tower of tiles going over: it stands behind her hands, bends at the top and breaks forward; its head is a great golden eye, loose tiles rain down in front
    s = P.ph * 5; hd = (20 + s, -28 + s, 20)
    a = np.vstack([bez((-26, P.hh), (-44, 20), (-46, -44), (-10, -50), n=50), bez((-10, -50), (12, -54), (36 + s, -50), (37 + s, -22 + s), n=30)[1:]]); wf = lambda t: 46 - 24 * t ** .8
    if P.t:
        for e in strip(P, a, wf, 5, None): P.line(e, "gold_lt", 2.2, 0, thick=True)
        P.line(A.spiral(*hd, 1.9, 0), "gold", 2, 0, thick=True)
        for x, y in ((40, 14), (20, 30), (42, 50)): P.line([(x + 9 * math.cos(i * tau / 4 + .5), y + 9 * math.sin(i * tau / 4 + .5)) for i in range(5)], "gold_lt", 1.8, 0, thick=True)
        return
    P.holes = [hd, (-22, 34, 11), (-29, 2, 8)]
    strip(P, a, wf, 5, lambda t, o: .15 + .6 * t + .4 * o, 3, 8.5); coil(P, *hd, 8, 2.3); coil(P, -22, 34, 11, 8, 1.9, .5, -1); coil(P, -29, 2, 8, 8, 1.8)
    # the tiles that broke off: big ones under the crest, smaller ones ahead, all falling forward
    for i, (x, y, z) in enumerate(((14, 6, 13), (31, 6, 12), (46, 0, 10), (8, 24, 12), (25, 22, 14), (42, 20, 13), (16, 40, 13), (34, 38, 13), (49, 36, 10), (10, 56, 11), (26, 56, 13), (43, 54, 12), (50, -20, 8), (52, -38, 7))):
        tile(P, x + P.ph * 2, y + P.ph * 6, z, z * .78, (.7, -.4, .2, -.8, .4, .9, -.3, .6, -.6, .3, -.5, .8, .5, -.4)[i] + P.ph * .5, ("gold_lt", "amber", "gold_lt", "foamw", "gold_lt", "rust", "amber", "gold_lt", "teal", "gold_lt", "foamw", "amber", "gold_lt", "foamw")[i], 6)
def dot_spray(P):
    # five plumes thrown from the open parasol, one colour each, air between them; each is round: lit along its back, cool at its edge
    o = (-P.hw - 2, 3); J = [(-.66, 98, 'blue'), (-.33, 116, 'rose'), (0, 121, 'gold'), (.33, 116, 'warm'), (.66, 98, 'blue')]; s = P.ph * 4
    for i, (a, ln, g) in enumerate(J):
        ln += (s if i % 2 else -s) - 2; c, n = math.cos(a), math.sin(a); bend = -7 * math.sin(a * 2)
        at = lambda u, v: (o[0] + c * u - n * (v + bend * (u / ln) ** 2), o[1] + n * u + c * (v + bend * (u / ln) ** 2))
        wd = lambda u: 2.6 + 8.6 * min(1, (u / ln) / .72) ** 1.15 if u < ln * .8 else 11.2 * math.sqrt(max(0, 1 - ((u - ln * .8) / (ln * .2)) ** 2))
        if P.t: sparse(P, [at(u, wd(u)) for u in np.linspace(24, ln, 18)] + [at(u, -wd(u)) for u in np.linspace(ln, 24, 18)], 9, 3.2); continue
        k = -4
        while k <= 4:
            v0 = k * 3.3; us = [u for u in np.linspace(5, ln, 60) if abs(v0) < wd(u) - 1]
            if len(us) > 3: row(P, [at(u, v0) for u in us], 3.4, 3.5, g, lambda x, y, k=k: .72 if k == -1 else .50 - .10 * abs(k), 1, (k % 2) * .5)
            k += 1
        for j, (du, v) in enumerate(((5, -3), (9, 4), (14, 0))): x, y = at(ln + du, v); P.dot(x, y, 3.9 - j * .6, LOC[g][1][0][0] if j != 1 else "foamw", 1, True)
def dot_every(P):
    # her parasol seen from the front, wide open and rolling at the rival (it spins): eight gores warm and cool, dark air as ribs, a white scalloped rim, dots thrown off in eight tails
    r = P.hw - 1; n = 8; seg = tau / n; rim = lambda t: r * (.90 + .10 * abs(math.sin(t * n / 2)))
    if P.t:
        sparse(P, [(rim(t) * math.cos(t), rim(t) * math.sin(t)) for t in np.linspace(0, tau, 120)], 9, 3.6); [sparse(P, [(u * math.cos(i * seg), u * math.sin(i * seg)) for u in (16, r * .86)], 9, 3) for i in range(n)]; return
    q = 14; j = 0
    while q < r - 3:
        for i in range(n):
            gap = 2.5 / q; g = ('gold', 'blue', 'warm', 'blue')[i % 4]
            pts = [(rad * math.cos(t), rad * math.sin(t)) for t in np.linspace(i * seg + gap, (i + 1) * seg - gap, 16) for rad in [q * rim(t) / r]]
            row(P, pts, 3.4, 3.5, g, lambda x, y, i=i: .16 + .44 * math.sin(((math.atan2(y, x) - i * seg) % tau) / seg * math.pi) + (.12 if q > r * .8 else 0), 1, ((j + i) % 2) * .5 * P.ph)
        q += 3.3; j += 1
    row(P, [(rim(t) * math.cos(t), rim(t) * math.sin(t)) for t in np.linspace(0, tau, 160)], 4.3, 4.4, 'blue', lambda x, y: 2, 3)
    for k in range(2): P.dot(0, 0, 17, "foamw", 4 + k * .01, True)
    P.line(A.circ(0, 0, 9.5), "coral", 2.6, 5, thick=True)
    for i in range(n):
        for k in range(3): t = i * seg + .2 + k * .11; P.dot((r + 3 + k * 2.8) * math.cos(t), (r + 3 + k * 2.8) * math.sin(t), 4 - k * .7, ("yellow", "mblue", "coral", "foamw")[i % 4], 1, True)
def main(out, only):
    A.SPEC.clear(); A.SPEC.update({k: v for k, v in SPEC.items() if not only or k in only})
    for k in A.SPEC: setattr(A, k, globals()[k])
    A.main(out, [])
if __name__ == "__main__": main(sys.argv[1], sys.argv[2:])
