"""Namiko's Great Wave super, painted in Pigment Studio: one recording per flight frame (loop), facing right.
Same medium and mixes as the painted Namiko (paint_styles.MEDIUM['wave'], flat brush, matte, dry between coats).
Usage: great_wave.py OUTDIR [tag]"""
import json, math, os, random, sys
import numpy as np
sys.path.insert(0, '/mnt/project-files/art-study/fighters/roster/tools')
import paint_nocturne as pn, paint_styles as ps
# ---------------- CONFIG ----------------
# Pigment canvas px, px per game unit, canvas x and y of the wave's foot centre (the shot's x, the floor)
CW, CH, U, OX, OY = 1024, 832, 2.8, 488, 776
# flight pictures in the loop
FRAMES = 4
# water streak lanes across the body and the hollow, dash length and gap as a share of the lane, brush px
LANES, HLANES, DASH, GAP, LANE_D = 11, 7, .17, .13, 14
# claws on the crest and under the lip: how many, length in game units, sway in radians
CREST, LIP, SWAY = 9, 7, .16
# silhouette ink line px, foam band px
INK, FOAM = 15, 34
SEED = 5
# the packed brush coat (same brush, mixes and shares as the painted wave on Namiko's card): lanes in body and hollow, dash length, brush px
PLANES, PHLANES, PDASH, PD = 46, 26, .15, 12
BODY_MIX = [("indigo_dk", .16), ("indigo", .22), ("mblue", .30), ("indigo_lt", .26), ("paper", .06)]
HOLLOW_MIX = [("indigo_dk", .52), ("indigo", .24), ("mblue", .18), ("indigo_lt", .06)]
# foam: almost pure titanium white (the shared 'white' has yellow in it and read as cream)
FOAM_MIX = [.004, 0, 0, .986, .01, 0, 0, 0]
# ----------------------------------------
def bez(P, n):
    P = np.array(P, float); t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * P[0] + 3 * (1 - t) ** 2 * t * P[1] + 3 * (1 - t) * t ** 2 * P[2] + t ** 3 * P[3]
def resamp(P, n):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; s = np.linspace(0, d[-1], n)
    return np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])]
N = 120
BACK = resamp(np.r_[bez([(-156, -4), (-158, 110), (-100, 206), (8, 215)], 60), bez([(8, 215), (92, 221), (156, 178), (143, 112)], 50)[1:]], N)
FACE = resamp(np.r_[bez([(34, -4), (4, 60), (12, 132), (60, 152)], 50), bez([(60, 152), (96, 166), (128, 150), (143, 112)], 40)[1:]], N)
HIN = resamp(bez([(34, -4), (4, 60), (12, 132), (60, 152)], 50), N)
HOUT = resamp(bez([(160, -4), (132, 30), (134, 84), (143, 112)], 50), N)
px = lambda p: (OX + p[0] * U, OY - p[1] * U)
def S(brush, mix, d, pts, frame, prs=None):
    n = len(pts); prs = prs or (lambda t: .9)
    kw = {"round_pressure": True} if brush == "round" else ({"filbert_sweep": True} if brush == "filbert" else {})
    return pn.S(brush, mix, d, [(*px(p), prs(i / max(1, n - 1))) for i, p in enumerate(pts)], frame, **kw)
def at(A, B, s, t):
    i = np.clip(t, 0, 1) * (N - 1); j = int(min(i, N - 2)); f = i - j
    return (1 - s) * (A[j] * (1 - f) + A[j + 1] * f) + s * (B[j] * (1 - f) + B[j + 1] * f)
def lane(A, B, s, t0, t1, n=14): return [at(A, B, s, t) for t in np.linspace(t0, t1, n)]
def claw(p, a, ln, curl, w):
    """one foam finger: from p, heading a, turning by curl, thick at the root"""
    out = [np.array(p, float)]; k = 9
    for i in range(k):
        b = a + curl * (i / k) ** 1.4; out.append(out[-1] + ln / k * np.array([math.cos(b), math.sin(b)]))
    return out, w
def paint(k):
    R = random.Random(SEED); ph = k / FRAMES; out = []; tau = 2 * math.pi
    fade = lambda t: .95 - .5 * t; full = lambda t: .95
    # coat 0: flat base, laid along the water's own direction
    for i in range(16): out.append(S("flat", "indigo_dk", 36, lane(HIN, HOUT, i / 15, 0, 1), 0, full))
    for i in range(22): out.append(S("flat", "mblue", 34, lane(BACK, FACE, i / 21, 0, 1, 40), 0, full))
    # close the strip between the lip and the hollow
    LP = [at(FACE, FACE, 0, t) for t in np.linspace(.55, 1, 14)]
    for u in np.linspace(0, 1, 6): out.append(S("flat", "indigo_dk", 34, [q * (1 - u) + (HIN[-1] * (1 - i / 13) + HOUT[-1] * i / 13) * u for i, q in enumerate(LP)], 0, full))
    # coat .5: packed overlapping bristle strokes along the water, moving up one dash per loop
    def pick(M):
        z = R.random()
        for m, w in M:
            z -= w
            if z <= 0: return m
        return M[-1][0]
    for A, B, L, M in ((HIN, HOUT, PHLANES, HOLLOW_MIX), (BACK, FACE, PLANES, BODY_MIX)):
        n = 9; order = [(i, q) for i in range(L) for q in range(n)]; R.shuffle(order)
        for i, q in order:
            m = pick(M); o = R.random(); wd = R.uniform(.6, 1.3); ln = PDASH * R.uniform(.7, 1.4); sj = (i + R.random()) / L
            t0 = ((q + o + ph * 1.0) / n) % 1.0; a, b = t0, min(1, t0 + ln)
            if b - a > .02: out.append(S("filbert", m, PD * wd * 1.15, lane(A, B, sj, a, b, 10), .5, lambda t: .95 - .65 * t))
    # coat 1: streaks that run up the face and into the curl; one loop moves each dash by one period
    per = DASH + GAP
    for A, B, L, mixes, fr in ((HIN, HOUT, HLANES, ["mblue", "indigo", "mblue", "indigo_lt"], 1),
                               (BACK, FACE, LANES, ["indigo_lt", "indigo_dk", "paper", "mblue_dk", "indigo_lt", "indigo_dk"], 1)):
        n = int(round(1 / per))
        for i in range(L):
            s = (i + .5) / L; o = R.random(); mix = mixes[i % len(mixes)]; d = LANE_D * R.uniform(.7, 1.15) * (.6 if mix == "paper" else 1)
            for q in range(-1, n + 1):
                t0 = (q + o + ph) / n; t1 = t0 + DASH / per / n * (1.0 if mix != "paper" else .8)
                a, b = max(0, t0), min(1, t1)
                if b - a > .03: out.append(S("flat", mix, d, lane(A, B, s, a, b), fr, fade))
    # coat 2: ink silhouette, the lip and the hollow's front edge
    out.append(S("round", "indigo_dk", INK, [BACK[i] for i in range(0, N, 3)], 2, full))
    out.append(S("round", "indigo_dk", INK * .8, [FACE[i] for i in range(0, N, 3)], 2, full))
    out.append(S("round", "indigo_dk", INK * .7, [HOUT[i] for i in range(0, N, 4)], 2, full))
    # foam: band along the crest, then claws; ink under, white over, light blue shade last
    top = [at(BACK, FACE, .10, t) for t in np.linspace(.36, 1, 34)]
    band = lambda t: .35 + .6 * min(1, t * 2.2)
    CL = []
    for i in range(CREST):
        t = .40 + .56 * i / (CREST - 1); p = at(BACK, FACE, .06, t); q = at(BACK, FACE, .06, min(1, t + .02)); a = math.atan2(*(q - p)[::-1])
        w = SWAY * math.sin(tau * (ph + i / CREST)); ln = (24 + 15 * (t - .4) / .56) * (1 + .12 * math.cos(tau * (ph + i * .37)))
        # three fingers from each knuckle, bent forward and over like a grabbing hand
        for d, l, c in ((1.25, .72, -1.3), (.72, 1.05, -2.0), (.30, .9, -1.5)): CL.append(claw(p, a + d + w, ln * l, c, 11.5))
    for i in range(LIP):
        t = .60 + .38 * i / (LIP - 1); p = at(BACK, FACE, .90, t)
        w = SWAY * math.sin(tau * (ph + i / LIP + .4)); ln = (20 + 14 * i / (LIP - 1)) * (1 + .12 * math.cos(tau * (ph + i * .41)))
        for d, l, c in ((-1.25, 1.0, .9), (-1.75, .8, -.7)): CL.append(claw(p, d + w, ln * l, c, 9))
    root = lambda t: .98 - .80 * t ** 1.2
    out.append(S("round", "indigo_dk", FOAM + 14, top, 3, band))
    under = [at(BACK, FACE, .88, t) for t in np.linspace(.58, 1, 20)]
    out.append(S("round", "indigo_dk", 34, under, 3, band))
    for c, w in CL: out.append(S("round", "indigo_dk", w * U + 11, c, 3, root))
    out.append(S("round", "foamw", FOAM, top, 4, band)); out.append(S("round", "foamw", 22, under, 4, band))
    for c, w in CL: out.append(S("round", "foamw", w * U, c, 4, root))
    # shade in the foam: short light blue hooks inside each knuckle and along the band
    for c, w in CL[::1]: out.append(S("round", "indigo_lt", 6.5, [c[1] + (0, -1.2), c[3] + (0, -1.6), c[5] + (0, -1.2)], 5, lambda t: .9 - .4 * t))
    for i in range(13):
        t = .42 + .55 * i / 12 + .02 * math.sin(tau * (ph + i / 13)); out.append(S("round", "indigo_lt", 7, lane(BACK, FACE, .17, t, min(1, t + .035), 4), 5, lambda t: .9 - .4 * t))
    # foam boiling at the foot: overlapping scallops of uneven size, small claws leaning forward out of them
    FT = [(-150 + 304 * (i + .5 * (R.random() - .5)) / 15, R.uniform(8, 15) * (1 + .16 * math.sin(tau * (ph + i * .31))), i) for i in range(16)]
    for x, r, i in FT:
        z = 6 + i * .1; x = min(152, max(-149, x)); arc = [(x + r * math.cos(b), max(-4, r * .85 * math.sin(b) - 2)) for b in np.linspace(math.pi, 0, 9)]
        out.append(S("round", "indigo_dk", r * 1.15 * U + 11, arc, z, full)); out.append(S("round", "foamw", r * 1.15 * U, arc, z + .02, full))
        out.append(S("round", "indigo_lt", 6.5, [(x + r * .62 * math.cos(b), r * .75 * math.sin(b)) for b in np.linspace(2.7, 1.0, 7)], z + .04, lambda t: .9 - .4 * t))
        if i % 3 == 1:
            for d, l in ((1.7, 1.0), (1.15, .8)):
                c, w = claw((x, r * .9), d + SWAY * math.sin(tau * (ph + i * .2)), 19 * l, -1.6, 6.5)
                out.append(S("round", "indigo_dk", w * U + 10, c, z - .05, root)); out.append(S("round", "foamw", w * U, c, z - .03, root))
    # spray thrown ahead of the crest
    for i in range(16):
        u = (R.random() + ph) % 1; a = R.uniform(-.1, 1.5); p0 = at(BACK, FACE, 0, R.uniform(.5, .98)); d = 10 + 24 * u
        p = p0 + d * np.array([math.cos(a), math.sin(a)]) - (0, 14 * u * u); r = R.uniform(2.6, 4.6) * (1 - .55 * u)
        if p[1] > 262 or p[0] > 180: continue
        out.append(S("round", "indigo_dk", (r + 1.5) * 2 * U, [p], 3, full)); out.append(S("round", "foamw", r * 2 * U, [p], 4, full))
    return out
def main(out, tag="wave_super"):
    for d in ("rec", "expect", "preview"): os.makedirs(f"{out}/{d}", exist_ok=True)
    pn.MIX = dict(ps.MIX, foamw=FOAM_MIX); pn.REAL['foamw'] = [250, 250, 246]; pn.W, pn.H = CW, CH; pn.MEDIUM = ps.MEDIUM['wave']; jobs = []
    for k in range(FRAMES):
        st = []
        for q in paint(k):
            # ink and foam lie thick (no pickup, laydown 1.8 as the fighters' outlines); foam gets a second coat: one coat dried 40% see-through (round 2)
            if q["mix"] == "foamw" or q["frame"] >= 2: q["outline"] = True
            st.append(q)
            if q["mix"] == "foamw":
                for j in (.003, .006): st.append(dict(q, frame=q["frame"] + j))
        st = sorted(st, key=lambda s: s['frame']); n = f"{tag}_{k}"
        rec = {"format": "pigment-studio-recording-v3", "canvas_width": CW, "canvas_height": CH, "lighting": pn.lighting(), "events": pn.events_for(st)}
        json.dump(rec, open(f"{out}/rec/{n}.json", "w")); pn.write_expect(st, 99, f"{out}/expect/{n}.txt"); pn.preview(st, f"{out}/preview/{n}.png")
        jobs.append({"recording": f"rec/{n}.json", "out": f"out/transparent/{n}.png", "mode": "transparent"}); print(n, len(st), "strokes")
    json.dump({"format": "pigment-studio-batch-v1", "jobs": jobs}, open(f"{out}/manifest.json", "w"), indent=1)
if __name__ == "__main__": main(*sys.argv[1:])
