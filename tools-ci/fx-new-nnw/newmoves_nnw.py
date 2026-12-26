"""New specials and supers of Nocturne, Namiko and Wail, painted in Pigment Studio: 15 attacks x 3 pictures.
Uses the approved attack generator (fixes/fx-art/tools/attacks.py) unchanged. Usage: newmoves_nnw.py OUTDIR [picture ...]"""
import math, sys
import numpy as np
sys.path.insert(0, '/mnt/project-files/fixes/fx-art/tools')
import attacks as A
from attacks import pick, spiral, circ, wavy, claws, foam, tau, NB, WB
# ---------------- CONFIG ----------------
# picture -> hit box w x h in game units (from movelist2/moves.json), edge margin in units, px per unit
SPEC = {
    'swirl_moon': (48, 48, 14, 9), 'swirl_cypress': (92, 92, 26, 6.5), 'swirl_away': (160, 44, 12, 5.4), 'swirl_crescent': (130, 130, 14, 6), 'swirl_night': (180, 180, 26, 4.4),
    'wave_breaker': (76, 90, 18, 7), 'wave_burst': (70, 150, 18, 5), 'wave_rip': (170, 40, 16, 5), 'wave_twin': (110, 120, 18, 6), 'wave_mountain': (260, 220, 18, 3.4),
    'howl_rail': (110, 30, 12, 7), 'howl_rings': (170, 170, 10, 5.2), 'howl_echo': (140, 140, 10, 6), 'howl_silent': (140, 140, 10, 6), 'howl_sky': (440, 180, 12, 2.2),
}
# dark leaf greens of the cypress, share of each mix
CY = [("umber", .24), ("deepblue", .24), ("leafdk", .34), ("leaf", .18)]
# the night sky super: share of each mix
SKY = [("deepblue", .20), ("cobalt", .34), ("sky", .28), ("moonsky", .12), ("streakgold", .06)]
# ----------------------------------------
PI = math.pi
taper = lambda t: .95 - .6 * abs(2 * t - 1)
tail = lambda t: .95 - .7 * t
G = lambda P, cx, cy, s: np.exp(-(np.hypot(P.X - cx, P.Y - cy) / s) ** 2)
def norm(a, b): n = np.hypot(a, b) + 1e-6; return a / n, b / n
def vortices(P, base, L):
    """base flow plus turning flow round each (x, y, radius, turn sense)"""
    a, b = base
    for x, y, s, k in L: u, v = P.turn(x, y, .12, k); g = 3.4 * G(P, x, y, s * 1.15); a = a + g * u; b = b + g * v
    return norm(a, b)
def star(P, x, y, r, z, core="yellow", k=1):
    """a Nocturne star: broken halo rings of loaded strokes round a coiled core"""
    F = P.turn(x, y, .02, k); rr = np.hypot(P.X - x, P.Y - y)
    P.fill(rr < r, F, 2.6, 9, 3.6, "cobalt", z); P.fill((rr < r) & (rr > r * .62), F, 3.4, 9, 3, pick([("moonsky", .6), ("chrome", .4)]), z + .1); P.fill(rr <= r * .62, F, 2.4, 8, 3, "chrome", z + .2)
    P.line(spiral(x, y, r * .5, 1.5, P.ph + x, k), core, max(2, r * .17), z + .3, thick=True)
# ================= Nocturne =================
def swirl_moon(P):
    r = P.hw; mo = circ(1, 0, r * .60, -2.25 + .2, 2.25 - .2, 26)
    if P.t: P.line(circ(0, 0, r - 1), "moonsky", 1.7, 0, thick=True); P.line(circ(0, 0, r * .62, -2, 2, 18), "chrome", 2.2, 0, thick=True); return
    rr = np.hypot(P.X, P.Y); F = P.turn(0, 0, .03)
    P.fill(rr < r, F, 2.8, 12, 5, "deepblue", 0); P.fill(rr < r, F, 2.3, 10, 3, pick([("cobalt", .45), ("sky", .55)]), 1)
    for i in range(9): a = i * tau / 9 + P.ph * .7; P.line(circ(0, 0, r - 2.2, a, a + .46, 7), "chrome" if i % 2 else "moonsky", 3.4, 2, thick=True)
    m = (rr < r * .74) & (np.hypot(P.X + 8.5, P.Y) > r * .58); P.fill(m, F, 2, 12, 3.6, "chrome", 3); P.fill(m, F, 3, 9, 2.2, pick([("yellow", .6), ("streakgold", .4)]), 4)
    P.line(spiral(-5.5, 0, 6.5, 1.5, 1 + P.ph), "moonsky", 2.2, 4, thick=True)
    for i, y in enumerate((-9, 1, 10)): P.line(wavy(-P.hw - 11, -P.hw + 4, y, 1.8, i + P.ph * 3, .7, 10), "moonsky" if i != 1 else "chrome", 2.6, 2, thick=True, prs=lambda t: .3 + .6 * t)
def swirl_cypress(P):
    foot = P.hh + 23; ph = P.ph * PI
    def tongue(cx, w, top, lean, q):
        """one flame tongue: a waving outline from the floor to a licking tip"""
        L, C, Rr = [], [], []
        for t in np.linspace(0, 1, 46):
            y = foot + (top - foot) * t; b = w * (.80 + .34 * math.sin(PI * t * .9)) * (1 - t) ** .62 * (1 + .13 * math.sin(t * 15 + q)); x = cx + lean * t ** 2 + (2 + 9 * t) * math.sin(t * 7.5 + q + ph * .6) * min(1, t * 3)
            L.append((x - b, y)); C.append((x, y)); Rr.append((x + b, y))
        return L, C, Rr
    T = [tongue(-25, 23, -36, -14, 0), tongue(27, 22, -24, 15, 2.6), tongue(0, 31, -P.hh - 24, 3, 1.2)]
    if P.t:
        for i, (L, C, r) in enumerate(T): P.line(L + r[::-1], "chrome" if i == 2 else "moonsky", 2, 0, thick=True)
        return
    rr = np.hypot(P.X, P.Y); F = P.turn(0, 0, .03); m0 = rr < P.hw
    P.fill(m0, F, 3.2, 15, 5.5, "deepblue", 0); P.fill(m0, F, 2.7, 14, 3.4, pick([("cobalt", .30), ("sky", .34), ("moonsky", .22), ("chrome", .14)]), 1)
    for n, (L, C, r) in enumerate(T):
        m = P.poly(L + r[::-1]); F = norm(.62 * np.cos((foot - P.Y) * .075 + (0, 2.6, 1.2)[n] + ph * .6), -np.ones_like(P.Y)); z = 2 + n
        P.fill(m, F, 3, 20, 5.5, "leafdk", z, brush='flat'); P.fill(m, F, 2.2, 17, 3.2, pick(CY), z + .2); P.fill(m, F, 5.5, 14, 2, pick([("leaf", .6), ("chrome", .4)]), z + .3)
        for g, w, c in ((r, 3, "deepblue"), (L, 3, "deepblue")): P.line(g, c, w, z + .4, thick=True)
        P.line([(x + 2.4, y) for x, y in L[4:-6]], "chrome", 2, z + .5, thick=True, prs=taper)
    for x, y, r, k in ((-37, -38, 13, 1), (37, -36, 12, -1)): star(P, x, y, r, 1.5, k=k)
    P.line(spiral(-3, 26, 13, 1.8, P.ph + .5), "chrome", 3, 5, thick=True); P.line(spiral(5, -12, 8.5, 1.6, P.ph + 3, -1), "chrome", 2.4, 5, thick=True); P.line(spiral(-27, 34, 7.5, 1.5, P.ph + 2, -1), "moonsky", 2.2, 5, thick=True); P.line(spiral(28, 38, 8, 1.5, P.ph), "moonsky", 2.2, 5, thick=True)
def swirl_away(P):
    S = [(-60, 6, 11), (-27, -8, 14), (12, 6, 16), (52, -4, 18)]
    if P.t: [P.line(spiral(x, y, r, 1.7, P.ph + i, -1), "moonsky", 1.7, 0, thick=True) for i, (x, y, r) in enumerate(S)]; return
    # open coils blown off the coat: air between them, so it reads as a trace and not as a hit
    for i, (x, y, r) in enumerate(S):
        for q, (c, w) in enumerate((("deepblue", 5.6), ("sky", 3.8))): P.line(spiral(x, y, r + 2, 2.0, P.ph + i, -1), c, w * (.7 + r / 40), 1 + q, thick=True, prs=lambda t: .45 + .5 * t)
        P.line(spiral(x, y, r * .72, 1.5, P.ph + i + .5, -1), "chrome", 2.2, 3, thick=True)
        for k in range(3): yy = y - 12 + k * 12; P.line(wavy(x - 22 - 6 * k, x + 8, yy, 2.6, k + i + P.ph * 3, .7, 12), ("moonsky", "cobalt", "sky")[k], 3, .5, thick=True, prs=lambda t: .25 + .6 * t)
def swirl_crescent(P):
    r = P.hw; rr = np.hypot(P.X, P.Y); inn = np.hypot(P.X + 27, P.Y); m = (rr < r + 4) & (inn > r * .86); a0 = 2.02
    out = circ(0, 0, r + 3, -a0, a0, 44); hol = circ(-27, 0, r * .86, -1.42, 1.42, 34)
    if P.t: P.line(out, "chrome", 2.6, 0, thick=True); P.line(hol, "chrome", 2, 0, thick=True); P.line(circ(0, 0, r - 2, a0 + .25, tau - a0 - .25, 16), "moonsky", 1.8, 0, thick=True); P.line(spiral(-20, 0, 20, 1.6, 0), "moonsky", 1.8, 0, thick=True); return
    h = (rr < r) & ~m; F = P.turn(-22, 0, .12); P.fill(h, F, 3.6, 20, 6.5, "deepblue", 0); P.fill(h, F, 2.7, 17, 3.8, pick([("deepblue", .2), ("cobalt", .36), ("sky", .32), ("moonsky", .12)]), 1)
    P.line(spiral(-22, 0, 28, 1.9, 1 + P.ph), "moonsky", 3.6, 2, thick=True, prs=lambda t: .95 - .4 * t)
    F = P.turn(0, 0, .0); P.fill(m, F, 3.2, 26, 6.5, "streakgold", 3); P.fill(m, F, 2.4, 22, 3.8, pick([("chrome", .62), ("yellow", .26), ("streakgold", .12)]), 4); P.fill(m, F, 8, 20, 2.6, pick([("sky", .5), ("cobalt", .5)]), 5)
    P.line(out, "deepblue", 3.6, 6, thick=True, prs=taper); P.line(hol, "deepblue", 3, 6, thick=True, prs=taper)
    for i in range(5): a = -1.5 + i * .7 + P.ph * .5; P.line(circ(0, 0, r + 9, a, a + .42, 8), "moonsky", 3, 6, thick=True, prs=taper)
def swirl_night(P):
    # one huge double swirl fills the sky, stars and a sickle moon ride on it, comets are drawn in from outside: the night closes on the rival
    r = P.hw; rr = np.hypot(P.X, P.Y); V = [(-24, 8, 48, 1), (50, 34, 27, -1)]; ST = [(-50, -54, 15), (-8, -68, 12), (-58, 60, 11), (16, 72, 13), (76, -8, 9)]; MO = (40, -44, 26)
    if P.t:
        P.line(circ(0, 0, r), "chrome", 2.8, 0, thick=True); P.line(spiral(-24, 8, 47, 2, 0), "moonsky", 2.4, 0, thick=True); P.line(spiral(50, 34, 26, 1.8, 2, -1), "moonsky", 2.4, 0, thick=True)
        for x, y, q in ST + [MO]: P.line(circ(x, y, q), "chrome", 1.8, 0, thick=True)
        return
    for i in range(8):
        q = [((r + 24 - 34 * t) * math.cos(i * tau / 8 + 1.05 * t + P.ph * .4), (r + 24 - 34 * t) * math.sin(i * tau / 8 + 1.05 * t + P.ph * .4)) for t in np.linspace(0, 1, 22)]
        P.line(q, "deepblue", 12, 0, thick=True, prs=lambda t: .2 + .75 * t); P.line(q, ("sky", "chrome", "moonsky", "cobalt")[i % 4], 7.5, .5, thick=True, prs=lambda t: .15 + .8 * t)
    m = rr < r * (1 + .025 * np.sin(np.arctan2(P.Y, P.X) * 11 + P.ph * PI)); u, v = P.turn(0, 0, .05); F = vortices(P, (.5 * u, .5 * v), V + [(x, y, q * 1.1, 1) for x, y, q in ST + [MO]])
    P.fill(m, F, 4.4, 24, 8, "deepblue", 1); P.fill(m, F, 3.3, 22, 4.6, pick(SKY), 2)
    for x, y, q, k in V:
        sp = lambda f, o, turns=2.1: spiral(x, y, q * f, turns, P.ph * .8 + o, k, 70)
        P.line(sp(1, 0), "deepblue", 14, 3, thick=True, prs=lambda t: .5 + .45 * math.sin(PI * min(1, t * 1.2))); P.line(sp(1, 0), "moonsky", 9.5, 3.5, thick=True, prs=lambda t: .5 + .45 * math.sin(PI * min(1, t * 1.2)))
        P.line(sp(.86, -.45, 1.6), "sky", 6, 4, thick=True, prs=taper); P.line(sp(.80, .30, 1.7), "chrome", 4.6, 4.5, thick=True, prs=lambda t: .95 - .75 * t ** 3)
    for x, y, q in ST: star(P, x, y, q, 6)
    for i in range(4): P.line([(-20 + 74 * t, 40 + 5 * i - 26 * math.sin(PI * (t * 1.05)) * (1 - .1 * i) + 9 * t) for t in np.linspace(.12, .92, 24)], ("deepblue", "chrome", "moonsky", "sky")[i], 5, 4.6 + i * .1, thick=True, prs=taper)
    x, y, q = MO; F = P.turn(x, y, 0); d = np.hypot(P.X - x, P.Y - y); P.fill(d < q, F, 2.8, 12, 5, "cobalt", 6); P.fill((d < q) & (d > q * .74), F, 3, 12, 4, pick([("chrome", .6), ("moonsky", .4)]), 7); mm = (d < q * .7) & (np.hypot(P.X - x + 9, P.Y - y - 5) > q * .52)
    P.fill(mm, F, 2.4, 12, 4.4, "yellow", 8); P.fill(mm, F, 4, 9, 2.4, "streakgold", 9)
    for i in range(12): a = i * tau / 12 + P.ph * .26; P.line(circ(0, 0, r - 1, a, a + .38, 9), "chrome" if i % 3 == 0 else "moonsky", 5, 9, thick=True, prs=taper)
# ================= Namiko =================
def water(P, m, F, z=0, d=1.):
    P.fill(m, F, 3.8, 26, 6.5 * d, "indigo_dk", z, brush='flat'); P.fill(m, F, 2.4, 18, 3.8 * d, pick(WB), z + 1)
def wave_breaker(P):
    # the wave is thrown over and lands claws first, like the heel
    sp = [(-P.hw - 4, P.hh * .1), (-P.hw + 6, -P.hh * .55), (-6, -P.hh + 2), (P.hw * .62, -P.hh * .66), (P.hw - 2, -P.hh * .1), (P.hw * .86, P.hh * .5), (P.hw * .42, P.hh - 4)]
    t = np.linspace(0, 6, 7); tt = np.linspace(0, 6, 44); from_ = __import__('scipy.interpolate', fromlist=['x']).CubicSpline(t, np.array(sp)); cr = [tuple(p) for p in from_(tt)]
    hol = [(P.hw * .30, P.hh - 6), (P.hw * .42, P.hh * .3), (P.hw * .22, -P.hh * .16), (-8, -P.hh * .10), (-P.hw * .62, P.hh * .42), (-P.hw - 4, P.hh * .62)]
    hol = [tuple(p) for p in __import__('scipy.interpolate', fromlist=['x']).CubicSpline(range(6), np.array(hol))(np.linspace(0, 5, 34))]
    if P.t: P.line(cr, "foamw", 2.2, 0, thick=True); P.line(hol, "indigo_lt", 1.8, 0, thick=True); P.line([(-P.hw, P.hh), (P.hw, P.hh)], "indigo_lt", 1.6, 0, thick=True); return
    F = P.turn(-6, P.hh * .5, .05); low = (np.abs(P.X) < P.hw) & (P.Y > -P.hh * .1) & (P.Y < P.hh) & (np.hypot(P.X / P.hw, P.Y / P.hh) < 1.06)
    P.fill(low, F, 3.4, 20, 6, "indigo_dk", 0, brush='flat'); P.fill(low, F, 3, 15, 3.4, pick([("indigo_dk", .45), ("indigo", .35), ("mblue", .2)]), .5)
    water(P, P.poly(cr + hol), F, 1); P.line(hol[:28], "indigo_dk", 2.6, 3, thick=True); foam(P, cr[6:], 7, 4)
    claws(P, [(*cr[i], a) for i, a in ((12, -1.7), (18, -1.1), (24, -.5), (30, .2), (35, .9), (39, 1.4), (43, 1.9))], 15, 6, 4)
    for i, x in enumerate(np.linspace(-P.hw + 6, P.hw - 4, 6)): foam(P, circ(x, P.hh - 2, 6 + 1.6 * math.sin(tau * P.ph + i * 1.9), PI, tau, 8), 5, 7 + i * .1)
    claws(P, [(P.hw - 2, P.hh - 6, -.5), (P.hw * .5, P.hh - 10, -.9)], 12, 5, 8)
def wave_burst(P):
    B = [(0, 47, 27), (4, 2, 24), (-2, -44, 21)]
    if P.t: P.line([(-P.hw, P.hh)] + [(-P.hw + 3, y) for y in range(60, -70, -20)], "indigo_lt", 1.6, 0, thick=True); [P.line(circ(x, y, r + 6, -PI - .3, .3, 22), "foamw", 2.2, 0, thick=True) for x, y, r in B]; P.line([(P.hw - 3, y) for y in range(-60, 75, 20)], "indigo_lt", 1.6, 0, thick=True); return
    F = norm(.35 * np.sin(P.Y * .07 + P.ph * PI), -np.ones_like(P.Y)); w = 27 + 5 * np.cos((P.Y - 4) * .134); water(P, (np.abs(P.X - 1) < w) & (P.Y < P.hh) & (P.Y > -P.hh + 24), F)
    for n, (x, y, r) in enumerate(B):
        z = 3 + n * 3; g = r + 3 * math.sin(tau * (P.ph + n / 3)); m = (np.hypot(P.X - x, P.Y - y) < g); water(P, m, P.turn(x, y, .25, 1 if n % 2 else -1), z, .85)
        foam(P, circ(x, y, g, -PI - .35, .35, 26), 7, z + 1.5); foam(P, spiral(x, y + 2, g * .5, 1.2, n + P.ph), 3.6, z + 1.4)
        claws(P, [(x + g * math.cos(a), y + g * math.sin(a), a) for a in np.linspace(-PI - .2, .2, 7)], 16, 5.6, z + 1.5)
    for i in range(12): a = -PI * (i + .5) / 12; d = 34 + 9 * math.sin(i * 2.4 + P.ph * PI); P.dot(-2 + d * math.cos(a) * .95, -46 + d * .98 * math.sin(a), 3.4, "foamw", 13, True)
def wave_rip(P):
    # the current runs back to Namiko: claws open towards her at the far end, streaks thin out on the way
    ph = P.ph * tau
    if P.t: [P.line(wavy(-P.hw, P.hw, y, 3, i + ph * .5, 1.6), c, 1.9, 0, thick=True) for i, (y, c) in enumerate(((-14, "foamw"), (0, "indigo_lt"), (14, "foamw")))]; P.line(circ(P.hw - 10, 0, 17, -1.4, 1.4, 14), "foamw", 2.2, 0, thick=True); return
    half = P.hh * (.62 + .38 * np.clip((P.X + P.hw) / P.w, 0, 1)) + 1.5 * np.sin(P.X * .12 + ph); d = .3 * np.cos(P.X * .085 + ph * .5); F = norm(-np.ones_like(P.X), -d)
    water(P, (np.abs(P.Y) < half) & (P.X > -P.hw) & (P.X < P.hw - 4), F, 0, .95)
    for i, y in enumerate((-15, -6, 3, 12)):
        for k in range(3): x0 = P.hw - 8 - 52 * k - 13 * i % 30 - 10 * P.ph; q = [(x0 - 30 * t, y * (.72 + .28 * (x0 - 30 * t + P.hw) / P.w) + 2.4 * math.sin((x0 - 30 * t) * .085 + ph * .5)) for t in np.linspace(0, 1, 12)]; P.line(q, "foamw", 3.2, 2.5, thick=True, prs=lambda t: .95 - .75 * t)
    for x, y, k in ((-52, 2, 1), (-4, -4, -1), (40, 3, 1)): P.line(spiral(x, y, 11, 1.5, P.ph + x, k), "indigo_dk", 4.6, 3, thick=True); P.line(spiral(x, y, 10, 1.5, P.ph + x, k), "indigo_lt", 2.6, 3.1, thick=True)
    foam(P, circ(P.hw - 14, 0, 19, -1.75, 1.75, 20), 7, 4)
    # claw fingers point back towards her
    for (x, y, a, c) in ((P.hw - 12, -20, -2.3, -1.3), (P.hw + 1, -13, -2.5, -1.1), (P.hw + 5, 0, PI, 0), (P.hw + 1, 13, 2.5, 1.1), (P.hw - 12, 20, 2.3, 1.3)):
        for l, da in ((1, 0), (.75, .45 if y > 0 else -.45)):
            q = [(x, y)]; h = a + da
            for i in range(9): b = h + c * (i / 9); q.append((q[-1][0] + 40 * l / 9 * math.cos(b), q[-1][1] + 34 * l / 9 * math.sin(b)))
            P.line(q, "indigo_dk", 9.4, 5, thick=True, prs=lambda t: .98 - .75 * t); [P.line(q, "foamw", 6.6, 6 + j * .01, thick=True, prs=lambda t: .98 - .8 * t) for j in range(3)]
def crest(P, x0, h, w, z, cl, foot=None, hollow=True):
    """one standing wave: back on the left, crest curling over to the right. x0 = foot middle"""
    y0 = P.hh if foot is None else foot; b = lambda *p: [tuple(q) for q in __import__('great_wave').bez([(x0 + a * w, y0 - c * h) for a, c in p], 26)]
    back = b((-.55, 0), (-.50, .55), (-.30, .98), (.10, .99)); lip = b((.10, .99), (.42, 1.0), (.62, .80), (.52, .52)); face = b((.34, 0), (.02, .25), (.02, .72), (.52, .52))
    m = P.poly(back + lip + face[::-1]); F = P.turn(x0 + .22 * w, y0 - .45 * h, 0); s = np.clip((y0 - P.Y) / h, 0, 1); F = norm(F[0] * s + .25 * (1 - s), F[1] * s - (1 - s))
    if hollow: h_ = P.poly(face + [(x0 + .60 * w, y0 - .30 * h), (x0 + .56 * w, y0)]); P.fill(h_, F, 3.4, 20, 6, "indigo_dk", z, brush='flat'); P.fill(h_, F, 3.6, 16, 3.4, pick([("indigo_dk", .5), ("indigo", .3), ("mblue", .2)]), z + .5)
    water(P, m, F, z + .6); P.line(back, "indigo_dk", 3, z + 2, thick=True); P.line(face, "indigo_dk", 2.4, z + 2, thick=True)
    C = back[14:] + lip[1:]; foam(P, C, 7, z + 2.2); n = len(C)
    claws(P, [(*C[i], math.atan2(C[min(n - 1, i + 1)][1] - C[max(0, i - 1)][1], C[min(n - 1, i + 1)][0] - C[max(0, i - 1)][0]) - .1) for i in np.linspace(3, n - 1, cl).astype(int)], 15, 5.8, z + 2.2)
    return back, lip, face
def feet(P, z, n, r, x0=None, x1=None):
    for i, x in enumerate(np.linspace(-P.hw + 5 if x0 is None else x0, P.hw - 5 if x1 is None else x1, n)): foam(P, circ(x, P.hh - 2 - r * .55, r * (1 + .25 * math.sin(tau * P.ph + i * 2.1)), PI, tau, 8), r * 1.45, z + i * .1)
def wave_twin(P):
    W2 = ((-20, 122, 74), (18, 84, 74))
    if P.t:
        for x0, h, w in W2:
            b = lambda *p: [tuple(q) for q in __import__('great_wave').bez([(x0 + a * w, P.hh - c * h) for a, c in p], 22)]; P.line(b((-.55, 0), (-.50, .55), (-.30, .98), (.10, .99)) + b((.10, .99), (.42, 1.0), (.62, .80), (.52, .52)), "foamw", 2.2, 0, thick=True)
        P.line([(-P.hw, P.hh - 1), (P.hw, P.hh - 1)], "indigo_lt", 1.8, 0, thick=True); return
    s = .97 + .06 * P.ph; (a, h1, w1), (b, h2, w2) = W2
    crest(P, a, h1 * s, w1, 1, 7); crest(P, b, h2 / s, w2, 6, 7); m = (P.X > b - w2 * .5) & (P.X < P.hw) & (P.Y > P.hh - 16); P.fill(m, P.flat(), 3, 20, 5, "indigo_dk", 5.9, brush='flat'); feet(P, 11, 8, 7.5)
def wave_mountain(P):
    # a mountain of water: one peak, foam for snow, fingers of foam running down it, small crests at its foot
    pk = (14, -P.hh + 6); L = [(-P.hw - 2 + (pk[0] + P.hw + 2) * t, P.hh - (P.h - 6) * (.80 * t + .20 * t ** 3) - 4 * math.sin(t * 17 + P.ph * tau) * math.sin(PI * t)) for t in np.linspace(0, 1, 44)]
    Rr = [(pk[0] + (P.hw + 2 - pk[0]) * t, pk[1] + (P.h - 6) * (1 - (1 - t) ** 1.25) - 4 * math.sin(t * 15 - P.ph * tau) * math.sin(PI * t)) for t in np.linspace(0, 1, 44)]
    snow = [(-52, -8), (-38, -30), (-27, 4), (-12, -28), (1, 22), (13, -24), (27, 12), (38, -26), (50, 2), (58, -20)]; snow = [(x + 8, y - 2 + 4 * math.sin(i * 2 + P.ph * tau)) for i, (x, y) in enumerate(snow)]
    if P.t:
        P.line(L, "foamw", 3, 0, thick=True); P.line(Rr, "foamw", 3, 0, thick=True); P.line(snow, "indigo_lt", 2.4, 0, thick=True)
        for x, y, r in ((-84, 24, 42), (78, 10, 48)): P.line(circ(x, y, r, -PI, .6, 20), "foamw", 2.4, 0, thick=True)
        return
    m = P.poly(L + Rr); full = (np.abs(P.X) < P.hw) & (np.abs(P.Y) < P.hh)
    # water running up both slopes to the peak
    dx, dy = pk[0] - P.X, (pk[1] - 30) - P.Y; F = norm(dx + 26 * np.sin(P.Y * .055 + P.X * .03 + P.ph * PI), dy); P.fill(m, F, 5, 40, 10, "indigo_dk", 0, brush='flat'); P.fill(m, F, 3.6, 30, 5.6, pick(WB), 1)
    # spray hanging in the corners of the hit box beside the peak
    for i in range(46):
        s_ = -1 if i % 2 else 1; t = A.R.random() ** .8; q = (L[::-1] if s_ < 0 else Rr)[int(t * 34)]; d = 10 + 40 * A.R.random(); x, y = q[0] + s_ * d * .8, q[1] - d * .75 - 6 * P.ph
        if abs(x) < P.hw + 6 and y > -P.hh - 8: r = A.R.uniform(4, 9) * (1.2 - d / 60); P.dot(x, y, r + 2.6, "indigo_dk", 2, True); P.dot(x, y, r, "foamw", 2.5, True)
    P.line(L, "indigo_dk", 6, 3, thick=True); P.line(Rr, "indigo_dk", 6, 3, thick=True)
    cap = P.poly(L[-17:] + Rr[:17] + snow[::-1]); P.line([L[-17]] + snow + [Rr[16]], "indigo_dk", 6, 3, thick=True); [P.fill(cap, F, 3.4, 22, 6.4, "foamw", 4 + j * .1) for j in range(3)]; P.fill(cap, F, 11, 15, 2.6, "indigo_lt", 5)
    roots = [(*L[i], math.atan2(L[i + 1][1] - L[i - 1][1], L[i + 1][0] - L[i - 1][0]) - .35) for i in range(8, 42, 5)]; claws(P, roots, 25, 9.5, 5.5)
    # right slope: mirrored heading, so the claws hang forward over the rival
    claws(P, [(*Rr[i], math.atan2(Rr[i + 1][1] - Rr[i - 1][1], Rr[i + 1][0] - Rr[i - 1][0]) - .2) for i in range(2, 24, 5)], 27, 10, 5.5)
    foam(P, L[20:] + Rr[:26], 8, 5.6)
    crest(P, -84, 128, 92, 7, 7); crest(P, 76, 146, 104, 11, 8); crest(P, -8, 78, 86, 15, 6); feet(P, 20, 13, 13)
# ================= Wail =================
def band(P, pts, th, c, c2, z, sharp=False):
    """one painted ribbon along a line: an even base, then thin streaks of a second colour that follow it"""
    P.line(pts, c, th, z, thick=True, prs=(lambda t: .95 - .85 * abs(2 * t - 1) ** 3) if sharp else (lambda t: .95)); n = len(pts); Q = np.array(pts, float); T = np.gradient(Q, axis=0); T /= np.hypot(*T.T)[:, None] + 1e-6; N = np.c_[-T[:, 1], T[:, 0]]; k = max(2, int(th / 1.9))
    for i in range(k):
        o = (i + .5) / k - .5; a = 0
        while a < n - 3:
            b = min(n - 1, a + int(n * A.R.uniform(.12, .3)) + 2); P.line([tuple(q) for q in (Q + N * o * th * .82)[a:b]], A.R.choice((c, c2, c2, "scream_och") if c != "fjord_dk" else (c, c2, "mblue_dk")), max(1.1, th * .17), z + .5, prs=lambda t: .9 - .5 * t); a = b + A.R.randint(0, 2)
def howl_rail(P):
    # three planks of the bridge railing rushing to one far point, a cry of bands blown along between them
    e = (P.hw + 10, -2); rail = [((-P.hw - 6, y), (e[0], e[1] + y * .55), w) for y, w in ((-15, 6.5), (0, 5.5), (15, 6.5))]
    if P.t: [P.line([a, b], "skull" if i == 1 else "scream_och", 2, 0, thick=True) for i, (a, b, w) in enumerate(rail)]; return
    for i, y in enumerate((-8, 7.5)):
        for j, (o, c, c2) in enumerate(((-2.8, "blood", "scream_or"), (2.6, ("scream_or", "mblue_dk")[i], ("yellow", "fjord")[i]))): band(P, [(x, (y + o) * (1 - .42 * (x + P.hw) / P.w) + 2.6 * math.sin(x * .15 + i + P.ph * PI) - 1.5 * (x + P.hw) / P.w) for x in np.linspace(-P.hw + 2 + 5 * i, P.hw + 3 - 6 * j, 40)], 7.6, c, c2, j * .2, True)
    for a, b, w in rail:
        q = [tuple(np.array(a) + (np.array(b) - a) * t) for t in np.linspace(0, 1, 14)]; P.line(q, "fjord_dk", w, 3, brush='flat', thick=True, prs=lambda t: .98 - .45 * t); P.line([(x, y - w * .26 * (1 - .4 * i / 13)) for i, (x, y) in enumerate(q)], "scream_och", 1.6, 4, thick=True, prs=lambda t: .9 - .4 * t); P.line([(x, y + w * .1) for x, y in q[1:9]], "fjord", 1.4, 4, prs=lambda t: .8 - .4 * t)
    for x in (-34, 4): P.line([(x, -17 + abs(x + 34) * .11), (x + 1, 17 - abs(x + 34) * .11)], "fjord_dk", 5, 5, brush='flat', thick=True); P.line([(x - 1.7, -14), (x - 1, 12)], "scream_och", 1.2, 6, thick=True)
def howl_rings(P):
    # sound leaving an open mouth: tall soft ovals in the middle, looser and wavier as they go out, air between them
    def ring(q, n=110, a0=0.):
        e = 1 - q; w = .045 * q; f = lambda a: 1 + w * (math.sin(5 * a + q * 7 + P.ph * PI) + .7 * math.sin(3 * a - q * 5) + .35 * math.sin(9 * a + q * 4 - P.ph * PI))
        return [(P.hw * q * (1 - .34 * e) * f(a) * math.cos(a), P.hh * q * (1 + .10 * e) * f(a) * math.sin(a)) for a in np.linspace(a0, a0 + tau + .04, n)]
    if P.t: [P.line(ring(q), c, 2.2, 0, thick=True) for q, c in ((.95, "yellow"), (.68, "scream_or"), (.4, "scream_och"))]; return
    for i, (q, th, c, c2) in enumerate(((.92, 12, "blood", "scream_or"), (.76, 9, "scream_or", "scream_och"), (.62, 8, "fjord_dk", "fjord"), (.49, 7.5, "scream_or", "blood"), (.365, 6, "blood", "scream_or"))): band(P, ring(q, a0=1 + i * 1.9), th, c, c2, i)
    for i, q in enumerate((.835, .69, .43)): P.line(ring(q, a0=i * 2)[:92], "yellow", 2.2, 7, thick=True, prs=taper)
def howl_echo(P):
    # the shot is swallowed: bands wind inwards to a hollow dark middle
    n = 7; C = [("fjord_dk", "fjord"), ("scream_och", "yellow"), ("mblue_dk", "fjord"), ("scream_or", "scream_och"), ("fjord", "sick"), ("fjord_dk", "mblue_dk"), ("blood", "scream_or")]
    arm = lambda i, k=60: [((13 + (P.hw - 15) * (1 - t) ** 1.15) * math.cos(i * tau / n + t * 3.6 - P.ph * .5 + .13 * math.sin(t * 15)), (13 + (P.hh - 15) * (1 - t) ** 1.15) * math.sin(i * tau / n + t * 3.6 - P.ph * .5 + .13 * math.sin(t * 15))) for t in np.linspace(0, 1, k)]
    if P.t: [P.line(arm(i), ("scream_och", "fjord", "yellow")[i % 3], 2, 0, thick=True) for i in range(0, n)]; return
    for i in range(n): a = arm(i); P.line(a, C[i][0], 17, i * .1, thick=True, prs=lambda t: min(.95, .12 + 2.6 * t) * (1 - .35 * t)); [P.line([(x * (1 + o * .9 * (1 - j / 60)), y * (1 + o * .9 * (1 - j / 60))) for j, (x, y) in enumerate(a)][12 + 5 * k:52 - 3 * k], C[i][1], 2.4, 2, thick=True, prs=taper) for k, o in enumerate((-.055, .05, 0))]; P.line(a[8:50], "yellow" if i % 2 else "scream_och", 1.7, 3, thick=True)
    P.dot(0, 0, 32, "fjord_dk", 4, True); P.line(circ(0, 0, 18, .4 + P.ph, 5 + P.ph, 24), "yellow", 1.8, 5, thick=True)
def howl_silent(P):
    # no sound comes out: pale bands pressed in from both sides like two hands over the ears, one red line waiting inside
    def arc(r, s, a=1.12, k=60, o=0.): return [(s * (r * math.cos(b) * (1 - .10 * math.cos(b * 2.2)) + 2.6 * math.sin(b * 5 + r * .12 + P.ph * PI)), (P.hh - 4) * (.62 + .38 * r / P.hw) * math.sin(b + o)) for b in np.linspace(-a, a, k)]
    R_ = ((P.hw - 3, 7, "skull", "white_sh", 1.22), (P.hw - 11, 6, "fjord", "skull", 1.05), (P.hw - 18.5, 6.5, "skull", "white", 1.16), (P.hw - 26, 5.5, "fjord_dk", "fjord", .98), (P.hw - 33, 5, "skull", "white_sh", 1.02))
    if P.t: [P.line(arc(r, s, a), "skull", 2, 0, thick=True) for r, _, _, _, a in R_[::2] for s in (-1, 1)]; return
    for s in (-1, 1):
        for i, (r, th, c, c2, a) in enumerate(R_):
            q = arc(r, s, a + .05 * s, o=.05 * s * (i % 2)); pr = lambda t: .95 - .8 * abs(2 * t - 1) ** 2.4; P.line(q, "fjord_dk", th + 3, i * .5, thick=True, prs=pr); P.line(q, c, th, i * .5 + .2, thick=True, prs=pr)
            for j in range(5): b = 6 + j * 10 + (i * 3) % 6; P.line([(x + (j % 3 - 1) * th * .24, y) for x, y in q[b:b + 9]], c2, 1.7, 4 + i * .1, thick=True, prs=taper)
        P.line(arc(P.hw - 22.5, s, .85), "blood", 2.8, 6, thick=True, prs=taper)
def howl_sky(P):
    # the whole red sky bends round one great eye of wind and pulls everything after it; every band ends in its own torn tip
    X, Y, ph = P.X, P.Y, P.ph * PI; B = 11.5; g = lambda x, y, r, q=1.: np.exp(-(((X - x) / (r * q)) ** 2 + ((Y - y) / r) ** 2))
    f = Y * .92 + 13 * np.sin(X * .021 + 1.1 + ph * .3) + 5 * np.sin(X * .045 - Y * .03 + ph) + 128 * g(92, 8, 50, 1.5) - 74 * g(-126, 26, 40, 1.7) - 34 * g(-20, -60, 46, 1.4)
    k = np.floor(f / B).astype(int); C = ["blood", "scream_or", "fjord_dk", "blood", "scream_och", "blood", "fjord", "scream_or", "blood", "red_dk", "scream_or", "mblue_dk", "scream_och"]
    h = lambda a, b: (np.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1
    tipx = P.hw + 9 - 24 * h(k, (X > 0) * 1.); tipy = np.abs(Y) < P.hh + 2 + 5 * np.sin(X * .11 + k * 2.2) * (Y < 0); m0 = (np.abs(X) < tipx - 16 * np.abs(f / B - k - .5) ** 2 * 4) & tipy
    lines = lambda v: __import__('skimage.measure', fromlist=['x']).find_contours(np.where(m0, f, np.nan) if not P.t else np.where((np.abs(X) < P.hw) & (np.abs(Y) < P.hh), f, np.nan), v)
    def trace(v, c, w, z, mn=70):
        for q in lines(v):
            q = np.c_[(q[:, 1] - P.W / 2) / P.u, (q[:, 0] - P.H / 2) / P.u]; L_ = np.hypot(*np.diff(q, axis=0).T).sum()
            if L_ > mn: q = q[np.linspace(0, len(q) - 1, max(12, int(L_ / 7))).astype(int)]; P.line([tuple(p) for p in q], c, w, z, thick=True, prs=taper if not P.t else None)
    if P.t:
        for v, c in ((-5 * B, "yellow"), (-1 * B, "scream_or"), (4 * B, "scream_och"), (9 * B, "yellow")): trace(v, c, 2.8, 0)
        P.line([(-P.hw, -P.hh), (-P.hw, P.hh), (P.hw, P.hh), (P.hw, -P.hh), (-P.hw, -P.hh)], "yellow", 2.4, 0, thick=True); return
    gy, gx = np.gradient(f); F = norm(gy, -gx)
    for i in range(int(k.min()), int(k.max()) + 1):
        c = C[i % len(C)]; m = m0 & (k == i)
        if m.sum() < 60: continue
        c2 = {"blood": "scream_or", "scream_or": "scream_och", "scream_och": "yellow", "fjord": "fjord_dk", "fjord_dk": "mblue_dk", "mblue_dk": "fjord", "red_dk": "blood"}[c]; P.fill(m, F, 4, 60, 7, c, 0); P.fill(m, F, 3.2, 40, 3, pick([(c, .60), (c2, .34), ("red_dk", .06)]), 1)
    for v, w, c in ((-6, 3, "yellow"), (-3, 3.4, "fjord_dk"), (0, 3, "yellow"), (3, 3.4, "fjord_dk"), (5, 3, "yellow"), (8, 3.6, "fjord_dk"), (10, 3, "yellow")): trace(v * B, c, w, 3)
if __name__ == "__main__":
    only = sys.argv[2:]; A.SPEC.clear(); A.SPEC.update({k: v for k, v in SPEC.items() if not only or k in only})
    for k in SPEC: setattr(A, k, globals()[k])
    A.main(sys.argv[1], [])
