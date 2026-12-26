"""Second pass: Quadra's Yellow Square, Blue Block, Three Panels, Full Grid with weight and direction. Flat primaries and black lines as before, but set in motion. Usage: second_grid.py OUTDIR [picture ...]"""
import math, sys
import numpy as np
sys.path[:0] = ['/mnt/project-files/fixes/fx-art/tools', '/mnt/project-files/fixes/fx-new-gv/tools']
import new_gv as V
from new_gv import A
# ---------------- CONFIG ----------------
SPEC = {'grid_yellow': (70, 70, 12, 8), 'grid_block': (70, 70, 9, 8), 'grid_panels': (132, 70, 10, 6.6), 'grid_full': (132, 136, 9, 6.4)}
# ----------------------------------------
def plate(P, q, c, w=4, z=0, a=None):
    """one flat cell with any four corners and its black outline (w = line width, 0 = none)"""
    if P.t:
        P.line(q + [q[0]], "white", 1.8, 0, thick=True); return
    if a is None: a = math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0])
    m = P.poly(q); P.fill(m, P.flat(a), 3, 40, 5.4, c, z, brush='round', thick=True); P.fill(m, P.flat(a), 3, 40, 5.4, c, z + .02, brush='round', thick=True)
    if w: [P.line([q[i], q[(i + 1) % len(q)]], "black", w, z + 3, thick=True) for i in range(len(q))]
def bar(P, a, b, w, z=3): P.line([a, b], "white" if P.t else "black", 1.8 if P.t else w, 0 if P.t else z, thick=True)
def grid_yellow(P):
    # the square swung like a hammer: tipped forward on its corner, thinner and thinner slices of itself left behind on two long lines
    a = -.24 + .30 * P.ph * 2 * .5; c, s = math.cos(a), math.sin(a); r = lambda x, y: (6 + c * x - s * y, c * y + s * x); q = lambda x0, y0, x1, y1: [r(x0, y0), r(x1, y0), r(x1, y1), r(x0, y1)]; h = 27
    if P.t: plate(P, q(-h, -h, h, h), 0); bar(P, r(-44, -h), r(-h, -h), 0); bar(P, r(-44, h), r(-h, h), 0); return
    for x0, x1, k, y in ((-35, -30.5, "yellow", 20), (-42, -39, "white", 15), (-49.5, -45.5, "red", 10)): plate(P, q(x0, -y, x1, y), k, 2.2, 0, a + math.pi / 2)
    plate(P, q(-h, -h, h, h), "yellow", 6.5, 0, a); plate(P, q(h - 15, h - 15, h, h), "red", 4.5, 4, a); plate(P, q(h - 15, -h, h, -h + 11), "white", 4.5, 4, a)
    bar(P, r(-46, -h), r(h + 6, -h), 5, 8); bar(P, r(-40, h), r(h + 6, h), 5, 8); bar(P, r(h, -h - 6), r(h, h + 6), 6.5, 8)
    for x, y, k in ((h + 8.5, 4, "yellow"),): plate(P, q(x - 3.6, y - 3.6, x + 3.6, y + 3.6), k, 2.2, 0, a)
def grid_block(P):
    # a heavy solid block stamped on the floor: blue front, white top, red side; the floor line cracks out in steps on both sides, a small square runs round the front
    y = P.hh - 2; x0, x1, t, d = -32, 19, y - 47, 14
    if P.t: plate(P, [(x0, t), (x1, t), (x1, y), (x0, y)], 0); P.line([(x0, t), (x0 + d, t - d), (x1 + d, t - d), (x1 + d, y - d), (x1, y)], "white", 1.8, 0, thick=True); P.line([(x1, t), (x1 + d, t - d)], "white", 1.8, 0, thick=True); return
    plate(P, [(x0, t), (x0 + d, t - d), (x1 + d, t - d), (x1, t)], "white", 5, 0, 0); plate(P, [(x1, t), (x1 + d, t - d), (x1 + d, y - d), (x1, y)], "red", 5, 0, math.pi / 2)
    plate(P, [(x0, t), (x1, t), (x1, y), (x0, y)], "mblue", 7, 4, math.pi / 2)
    n = [(-24, t + 8), (4, y - 14)][int(P.ph * 2)]; plate(P, [(n[0], n[1]), (n[0] + 9, n[1]), (n[0] + 9, n[1] + 9), (n[0], n[1] + 9)], "yellow", 3.2, 9, 0)
    for p in ([(x1 + 3, y), (P.hw + 4, y)], [(x0 - 3, y), (-P.hw - 5, y)]): bar(P, *p, 5, 8)
def grid_panels(P):
    # slam, slam, slam: three panels, each taller, wider and leaning harder into the push, long black lines behind them, chips flying off the front one
    s = 4 * P.ph; y = P.hh - 3; J = [(-62, -46, 46, 5, "mblue"), (-37 + s, -12 + s, 54, 11, "yellow"), (-1 + s, 44 + s, 64, 17, "red")]
    for i, (a, b, h, l, c) in enumerate(J):
        q = [(a + l, y - h), (b + l, y - h), (b, y), (a, y)]; plate(P, q, c, 7 if i == 2 else 5.5, i * .1)
        if P.t: continue
        if i == 2: k = .70; plate(P, [(a + l + (b - a) * k, y - h), (b + l, y - h), (b + l * .55, y - h * .55), (a + l * .55 + (b - a) * k, y - h * .55)], "white", 5, 4)
    if P.t: return
    for x0, x1, v in ((-66, -37 + s, -8), (-46, -1 + s, 12), (-34, 4 + s, -18)): bar(P, (x0 + (y - v) / 54 * 8, v), (x1 + (y - v) / 54 * 13, v), 4, 2)
    for x, v, d, c in ((60 + s * .5, 4, 4.5, "yellow"), (58 + s, 20, 3.5, "mblue")): plate(P, [(x - d + 1.5, v - d), (x + d + 1.5, v - d), (x + d - 1.5, v + d), (x - d - 1.5, v + d)], c, 2.6, 0)
def grid_full(P):
    # the whole painting bursting out of the ruler's cut: every line runs from her hand and spreads, cells grow toward the rival, the front ones break loose in steps
    ax, ay = -128, 6; s = 3 * P.ph; F = [-66, -37, 14, 41, 65]; Y = lambda j, x: ay + (F[j] - ay) * (x - ax) / (62 - ax); lean = .10
    C = [-62, -42, -8, 34, 60]; pt = lambda x, j: (x - lean * (Y(j, x) - ay), Y(j, x))
    K = [["white", "yellow", "yellow", "white"], ["red", "white", "red", "red"], ["white", "mblue", "white", "mblue"], ["mblue", "white", "yellow", "yellow"]]; step = [(3, 4), (0, 1), (6, 2), (-2, 3)]
    if P.t:
        for j in (0, 1, 2, 4): P.line([pt(-62, j), pt(60, j)], "white", 2, 0, thick=True)
        for x in (-62, -8, 60): P.line([pt(x, 0), pt(x, 4)], "white", 2, 0, thick=True)
        return
    for j in range(4):
        for i in range(4):
            if j == 1 and i == 3: continue
            x0, x1 = C[i], C[i + 1] + (step[j][0] - s if i == 3 else 0); x1 = C[4] if (j == 1 and i == 2) else x1; plate(P, [pt(x0, j), pt(x1, j), pt(x1, j + 1), pt(x0, j + 1)], K[j][i], 0, 0)
    for j in range(5):
        for i in range(4): bar(P, pt(C[i], j), pt(C[i + 1] + (6 if i == 3 else 0), j), 4 + i * 1.4, 5)
    for i, x in enumerate(C):
        for j in range(4):
            if j == 1 and i == 3: continue
            if i == 4: x = C[4] + (step[j][0] - s if j != 1 else 0)
            bar(P, pt(x, j), pt(x, j + 1), 4 + i * 1.1, 5)
    for x, j, o, c in ((-24 + 3 * s, 1, 0, "white"), (18 - 3 * s, 2, 0, "yellow"), (44, 3, 0, "red")): u, v = pt(x, j); d = 6.5; plate(P, [(u - d, v - d), (u + d, v - d), (u + d, v + d), (u - d, v + d)], c, 3.4, 9, 0)
def main(out, only):
    A.SPEC.clear(); A.SPEC.update({k: v for k, v in SPEC.items() if not only or k in only})
    for k in A.SPEC: setattr(A, k, V.twice(globals()[k]))
    A.main(out, [])
if __name__ == "__main__": main(sys.argv[1], sys.argv[2:])
