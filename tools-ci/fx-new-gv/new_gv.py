"""New specials and supers of Quadra and Vektor (move list: fixes/movelist2/MOVES.md), painted with the attacks.py kit.
Same picture rules: box = hit shape, facing right; 0 and 1 painted, t = warning sketch. Usage: new_gv.py OUTDIR"""
import math, sys
import numpy as np
from scipy import ndimage
import attacks as A
from attacks import circ, disc, tri, pick, R, tau
# ---------------- CONFIG ----------------
# picture -> box w x h in game units, edge margin in units, px per unit
# sizes after leo 2026-12-26 "super should not take up such large space": nothing over 132 x 138, few thick shapes, at most about 8 units outside the hit shape
A.SPEC = {
    'grid_line': (132, 18, 8, 7), 'grid_yellow': (70, 70, 8, 8), 'grid_block': (70, 70, 6, 8), 'grid_panels': (132, 70, 7, 6.8), 'grid_full': (132, 136, 7, 6.6),
    'constellation_return': (44, 44, 10, 11), 'constellation_acute': (70, 138, 9, 6.4), 'constellation_falling': (68, 68, 12, 9), 'constellation_tangent': (132, 22, 10, 6.6), 'constellation_origin': (130, 130, 9, 6.6),
}
GROW = 0
INSET = 1.0
SH = {"red": "blood", "mblue": "mblue_dk", "yellow": "yellow", "white": "white_sh", "black": "black", "violet": "lilac"}
# ----------------------------------------
# Pigment paint is see-through over dark paint (measured on the first batch 2026-12-26), so nothing bright lies on another colour:
# every picture is planned twice, and in the second plan each fill and line leaves out what a later shape will cover
class Pic(A.Pic):
    def __init__(s, name, fr): super().__init__(name, fr); s.seen, s.over = [], None
    def later(s, z, mask=None):
        c = np.zeros((s.H, s.W), bool)
        for m, q in s.over: c |= m if q > z and not (mask is not None and np.array_equal(m, mask)) else False
        return c
    def fill(s, mask, field, gap, ln, d, mix, z, both=True, **k):
        if s.over is None: s.seen.append((mask, z)); return
        if both: mask_in = mask & ndimage.binary_erosion(np.any([q for q, _ in s.over], axis=0), iterations=max(1, int(INSET * s.u)))
        else: mask_in = mask
        m = mask_in & ~ndimage.binary_erosion(s.later(z, mask), iterations=max(1, int(.9 * s.u))); super().fill(m, field, gap, ln, d, mix, z, **k)
        # paint stops INSET units short of the whole picture's outer edge (under the black outline), so no bristle ends show past the outline
        # ground coats run both ways, so the ragged start of one way lies under the other
        if both and isinstance(mix, str): super().fill(m, (-field[0], -field[1]), gap, ln, d, mix, z + .01, **k)
    def line(s, pts, mix, d, z, brush='round', prs=None, thick=False):
        if s.over is None: return
        if s.t or len(pts) == 1: return super().line(pts, mix, d, z, brush, prs, thick)
        c = s.later(z); q = [pts[0]]
        for a, b in zip(pts, pts[1:]): n = max(1, int(math.dist(a, b))); q += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
        run = []
        for p in q + [None]:
            if p is not None: x, y = s.px(p); i, j = min(s.H - 1, max(0, int(y))), min(s.W - 1, max(0, int(x)))
            if p is None or c[i, j]:
                if len(run) > 1: super().line(run if len(run) < 4 or len(pts) > 2 else [run[0], run[-1]], mix, d, z, brush, prs, thick)
                run = []
            else: run.append(p)
A_Pic = A.Pic; A.Pic = Pic
def twice(f):
    def g(P):
        st = R.getstate(); P.over = None; f(P); R.setstate(st); P.over = P.seen; f(P)
    return g
def cell(P, x0, y0, x1, y1, c, z=0, k=1.0):
    """one flat primary cell; k = brush scale"""
    # Pigment starts a flat stroke ragged, so the paint begins GROW units early, under the black bar, and a second coat runs the other way
    v = x1 - x0 < y1 - y0; g = GROW * k ** .5; m = (P.X > x0 - (0 if v else g)) & (P.X < x1) & (P.Y > y0 - (g if v else 0)) & (P.Y < y1); F = P.flat(math.pi / 2 if v else 0)
    P.fill(m, F, 3 * k, 60, 5.5 * k, c, z, brush='flat', both=False); P.fill(m, (-F[0], -F[1]), 3 * k, 60, 5.5 * k, c, z + .01, brush='flat', both=False); P.fill(m, F, 3.4 * k, 26, 3.2 * k, pick([(c, .88), (SH[c], .12)]), z + 1, brush='flat', both=False)
def bar(P, a, b, w, z=3, c="black"): P.line([a, b], "white" if P.t else c, 1.8 if P.t else w, 0 if P.t else z, brush='round' if P.t else 'flat', thick=True)
def rect(P, x0, y0, x1, y1, w, z=3, e=0):
    for a, b in (((x0 - e, y0), (x1 + e, y0)), ((x0 - e, y1), (x1 + e, y1)), ((x0, y0 - e), (x0, y1 + e)), ((x1, y0 - e), (x1, y1 + e))): bar(P, a, b, w, z)
# ---------------- Quadra ----------------
def grid_line(P):
    # one thick black line ruled along the floor, white paper edge round it, two blocks sitting in it
    if P.t: bar(P, (-P.hw - 3, 0), (P.hw + 5, 0), 0); [bar(P, (x, -P.hh), (x, P.hh), 0) for x in (-P.hw, P.hw)]; return
    s = 4 * P.ph; cell(P, -P.hw, -P.hh, P.hw, P.hh, "white"); bar(P, (-P.hw - 2, 0), (P.hw + 5, 0), 11)
    for x, w, c in ((-38 + s, 20, "red"), (22 + s, 14, "yellow")): cell(P, x, -P.hh, x + w, P.hh, c, 4); [bar(P, (q, -P.hh), (q, P.hh), 4, 7) for q in (x, x + w)]
def grid_yellow(P):
    # one big yellow square; its four lines cross and run past the corners
    h = P.hw - 3
    if P.t: rect(P, -h, -h, h, h, 0, 0, 7); return
    cell(P, -h, -h, h, h, "yellow", 0, 1.3); cell(P, h - 19, h - 19, h, h, "red", 2); cell(P, h - 19, -h, h, h - 19, "white", 2)
    bar(P, (h - 19, -h), (h - 19, h), 4, 5); bar(P, (h - 19, h - 19), (h, h - 19), 4, 5); rect(P, -h, -h, h, h, 7, 6, 6 + 2 * P.ph)
def grid_block(P):
    # solid blue block standing on the floor: double frame, lid of white and red
    h = P.hw - 2.5
    if P.t: rect(P, -h, -h, h, h, 0); bar(P, (-h, -h + 15), (h, -h + 15), 0); return
    cell(P, -h, -h + 15, h, h, "mblue", 0, 1.3); cell(P, -h, -h, 12, -h + 15, "white"); cell(P, 12, -h, h, -h + 15, "red")
    bar(P, (12, -h), (12, -h + 15), 4); bar(P, (-h, -h + 15), (h, -h + 15), 5); rect(P, -h, -h, h, h, 6.4, 4)
    cell(P, -h + 9, h - 17, -h + 21, h - 6, "yellow", 5); rect(P, -h + 9, h - 17, -h + 21, h - 6, 3, 7)
def grid_panels(P):
    # three separate full-height panels, one primary each, every next one wider: slammed out one after the other
    g = 1.5 * P.ph; X = [(-66, -36 - g), (-29 - g, 8 - g), (15 - g, 66)]; C = ("mblue", "yellow", "red"); h = P.hh - 3; S = (-.45, .45, -.6)
    for i, (a, b) in enumerate(X):
        a += 3; b -= 3; y = S[i] * h
        if P.t: rect(P, a, -h, b, h, 0); continue
        cell(P, a, -h, b, h, C[i], 0, 1.3); cell(P, a, -h if S[i] < 0 else y, b, y if S[i] < 0 else h, "white", 2, 1.2); bar(P, (a, y), (b, y), 5.4, 5); rect(P, a, -h, b, h, 7, 6)
def sq(P, x, y, c, s=6.5):
    """a block sitting in a line: black under it, one flat colour"""
    cell(P, x - 5, y - 6, x + 6, y + 6, c, 5, .8)
    for a, b in (((x - 5, y - 6), (x - 5, y + 6)), ((x + 6, y - 6), (x + 6, y + 6)), ((x - 5, y - 6), (x + 6, y - 6)), ((x - 5, y + 6), (x + 6, y + 6))): P.line([a, b], "black", 3.4, 8, thick=True)
def grid_full(P):
    # the whole painting in one block: a huge red cell, a double line, few other cells, blocks running along the lines (they move between 0 and 1)
    w, h = P.hw - 4, P.hh - 4; a, b, c, d = -w + 25, w - 21, -h + 24, h - 32
    if P.t: rect(P, -w, -h, w, h, 0); bar(P, (a, -h), (a, h), 0); bar(P, (-w, d), (w, d), 0); bar(P, (-w, c), (w, c), 0); return
    for q in ((-w, -h, a, c, "white"), (a, -h, w, c, "yellow"), (-w, c, a, d, "mblue"), (a, c, b, d, "red"), (b, c, w, d, "white"), (-w, d, 6, h, "white"), (6, d, w, h, "mblue"), (b, d, w, h, "yellow")): cell(P, *q, 2 if q[0] == b and q[1] == d else 0, 1.5)
    bar(P, (a, -h), (a, h), 7.5, 4); bar(P, (b, c), (b, h), 6, 4); bar(P, (6, d), (6, h), 6, 4); bar(P, (-w, c), (w, c), 7.5, 4); bar(P, (-w, d), (w, d), 7.5, 4); bar(P, (a, c - 9), (w, c - 9), 4, 4); rect(P, -w, -h, w, h, 8.5, 5)
    o = 14 * P.ph
    for x, y, k in ((-10 + o, c, "white"), (a, 8 - o, "yellow"), (20 - o, d, "red"), (b, -6 + o, "mblue")): sq(P, x, y, k)
# ---------------- Vektor ----------------
def thin(P, a, b, w=1.6, z=8, c="black"): P.line([a, b], "lilac" if P.t else c, w, 0 if P.t else z, thick=True)
def constellation_return(P):
    # violet disc with one big yellow slice and a red circle off its middle: the slice shows the spin
    r = P.hw; w = (-.25, 1.5); tip = lambda a: (r * math.cos(a), r * math.sin(a))
    if P.t: P.line(circ(0, 0, r - 1), "yellow", 1.8, 0, thick=True); [P.line([(0, 0), tip(a)], "lilac", 1.4, 0, thick=True) for a in w]; return
    rr = np.hypot(P.X, P.Y); an = np.arctan2(P.Y, P.X); sl = (an > w[0]) & (an < w[1]); F = P.turn(0, 0, 0)
    P.fill((rr < r) & ~sl, F, 2.4, 14, 3.6, "violet", 0); P.fill((rr < r) & ~sl, F, 2.8, 12, 2.4, pick([("violet", .7), ("lilac", .3)]), 1); P.fill((rr < r) & sl, F, 2.2, 12, 3.4, "yellow", 1)
    P.line(circ(0, 0, r - .8), "black", 2, 2, thick=True); [P.line([(0, 0), tip(a)], "black", 1.8, 2, thick=True) for a in w]
    disc(P, -7.5, -6.5, 8, "red", "orange", 4); P.line([(-r * .75 - 5, r * .62 + 4), (r * .75 + 5, -r * .62 - 4)], "black", 1.6, 7, thick=True); disc(P, r * .8 + 2, -r * .62 - 2, 5, "mblue", "sky", 8)
def constellation_acute(P):
    # one steep wedge standing on its base, a violet one behind it, the ringed point at its tip
    T = [(6, -P.hh), (-P.hw, P.hh), (P.hw - 6, P.hh)]; T2 = [(P.hw - 2, -P.hh + 32), (-6, P.hh), (P.hw, P.hh)]
    if P.t: P.line(T + [T[0]], "yellow", 2, 0, thick=True); P.line([(-11, P.hh + 5), (10, -P.hh - 6)], "lilac", 1.6, 0, thick=True); P.line(circ(6, -P.hh + 15, 15), "lilac", 1.8, 0, thick=True); return
    tri(P, T2, ("violet", "lilac")); tri(P, T, ("red", "orange"), 3); tri(P, [(5, -P.hh + 44), (-15, P.hh - 7), (11, P.hh - 7)], ("yellow", "yellow"), 6)
    for q in (T, T2): P.line(q + [q[0]], "black", 2.2, 5 if q is T else 2.5, thick=True)
    disc(P, 6, -P.hh + 15, 15, "mblue", "yellow", 9); thin(P, (-11, P.hh + 5), (10, -P.hh - 6), 2, 12)
def constellation_falling(P):
    # a wedge on its point, a ringed circle in it, two bars over it, the upper one shorter
    r = P.hw; T = [(0, r + 3), (-r, -r * .66), (r, -r * .66)]; y0 = -r * .66; B = [(r * .72, y0 - 9.5, "violet"), (r * .36, y0 - 17.5 - P.ph, "yellow")]
    if P.t: P.line(T + [T[0]], "yellow", 2, 0, thick=True); [P.line([(-w, y), (w, y)], "lilac", 1.8, 0, thick=True) for w, y, c in B]; return
    tri(P, T, ("mblue", "sky"), 2); P.line(T + [T[0]], "black", 2.6, 4.5, thick=True); tri(P, [(0, r - 9), (-r * .30, 3), (r * .30, 3)], ("red", "orange"), 5); disc(P, 0, -6, 13, "yellow", "red", 8)
    for w, y, c in B: cell(P, -w, y - 2.6, w, y + 2.6, c, 10, .8); rect(P, -w, y - 2.6, w, y + 2.6, 2.2, 12)
def constellation_tangent(P):
    # one dead straight line: a needle wedge along it, a ringed circle at the hand, two circles touching the line from above and below
    s = 5 * P.ph; D = [(-P.hw + 14, 0, 16, "violet", "yellow"), (-14 + s, -8.5, 8.5, "mblue", "sky"), (18 + s, 8, 8, "yellow", "orange")]; N = [(P.hw + 6, 0), (-P.hw + 8, -P.hh), (-P.hw + 8, P.hh)]
    if P.t: P.line(N + [N[0]], "yellow", 2, 0, thick=True); P.line(circ(*D[0][:3]), "lilac", 2, 0, thick=True); return
    tri(P, N, ("red", "orange")); P.line(N + [N[0]], "black", 2, 2.5, thick=True)
    for i, (x, y, r, a, b) in enumerate(D): disc(P, x, y, r, a, b, 4 + 3 * i); P.line(circ(x, y, r), "black", 2, 6.5 + 3 * i, thick=True)
    P.line([(-P.hw - 5, 0), (P.hw + 7, 0)], "black", 2.8, 20, thick=True)
def constellation_origin(P):
    # one great, one middle and one small circle, every rim runs through the same point; where two overlap the colour changes; three needles drive in to it
    r = P.hw; b = .10 * P.ph; O = []
    for a, q in ((-2.05 - b, .50 * r), (.30 + b, .42 * r), (1.75 + b, .31 * r)): O.append((q * .93 * math.cos(a), q * .93 * math.sin(a), q))
    pt = lambda a, d, s=0: (d * math.cos(a) - s * math.sin(a), d * math.sin(a) + s * math.cos(a)); N = [(-.62, 9), (2.62, 11)]
    if P.t:
        P.line(circ(0, 0, r - 1, m=60), "yellow", 2.6, 0, thick=True); [P.line(circ(x, y, q), "lilac", 1.8, 0, thick=True) for x, y, q in O]; [P.line([pt(a, r + 6), pt(a, 6)], "yellow", 2, 0, thick=True) for a, w in N]; return
    rr = np.hypot(P.X, P.Y); F = P.turn(0, 0, 0); M = [np.hypot(P.X - x, P.Y - y) < q for x, y, q in O]; n = sum(m.astype(int) for m in M)
    P.fill((rr < r) & (n == 0), F, 3.6, 24, 6, "violet", 0); P.fill((rr < r) & (n == 0), F, 4.4, 18, 3.2, pick([("violet", .8), ("lilac", .2)]), 1)
    for i, (c, d) in enumerate((("red", "orange"), ("mblue", "sky"), ("yellow", "yellow"))): G = P.turn(O[i][0], O[i][1], 0); P.fill(M[i] & (n == 1), G, 3.2, 22, 5, c, 0); P.fill(M[i] & (n == 1), G, 3.8, 16, 3.2, pick([(c, .8), (d, .2)]), 1)
    P.fill(M[0] & M[1], P.flat(-.9), 2.8, 16, 4, "orange", 2); P.fill(M[1] & M[2], P.flat(1), 2.8, 16, 4, "white", 2); P.fill(M[0] & M[2], P.flat(0), 2.8, 16, 4, "black", 2)
    P.line(circ(0, 0, r - 1, m=60), "black", 3.6, 4, thick=True); P.line(circ(0, 0, r - 5.5, m=60), "lilac", 3, 3, thick=True)
    for x, y, q in O: P.line(circ(x, y, q, m=50), "black", 2.4, 4, thick=True)
    disc(P, O[0][0] * 1.12, O[0][1] * 1.12, 15, "black", "yellow", 5)
    for (a, w), c in zip(N, (("yellow", "orange"), ("orange", "red"), ("sky", "lilac"))): tri(P, [pt(a, 8), pt(a, r + 5, -w), pt(a, r + 5, w)], c, 8)
    disc(P, 0, 0, 12, "white", "white", 12); P.dot(0, 0, 12, "black", 15, True)
for n in A.SPEC: setattr(A, n, twice(globals()[n]))
if __name__ == "__main__":
    A.main(sys.argv[1], sys.argv[2:])
