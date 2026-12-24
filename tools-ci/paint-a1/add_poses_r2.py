"""Batch R2 (2026-12-24, leo "only solve the weak spot"): in-betweens for the rising attack and the super only, and only where a hand, foot or
head still jumps MIN_JUMP px or more (200 px fighter). In = rest to wind-up, Up/Swing = into the strike, Fall = out of the strike.
Each is the half-way pose of the two pictures around it in the fighter's own pose angles, legs a little ahead on the way in.
The airborne kicks (TURN) are painted upright and turned like the approved ones (air_rotate.py), half as far and half as high."""
import json, math
MIN_JUMP = 60
# degrees and lift (sim px) of the approved turned kicks, and the painted pose each was turned from
TURN = {'constellation': (45, 20, 'sweepHit'), 'wave': (40, 20, 'sweepHit'), 'howl': (45, 20, 'sweepHit'), 'grid': (30, 20, 'heavyHit')}
S = json.load(open('style_poses_before_r2.json'))
T, SH, UA, FA, TR, HD = 50, 49, 32, 34, 58, 24
def fk(v, turn=(0, 0)):
    lean, drop, nt, nk, ft, fk_, nu, ne, fu, fe, head, _ = v; r = math.radians
    d = lambda a: (math.sin(r(a)), -math.cos(r(a)))
    def leg(t, k): a = d(t); b = d(t - k); return (T*a[0] + SH*b[0], T*a[1] + SH*b[1])
    ln, lf = leg(nt, nk), leg(ft, fk_); hy = -min(ln[1], lf[1]); sh = (TR*math.sin(r(lean)), hy + TR*math.cos(r(lean)))
    def arm(u, e): a = d(u + lean); b = d(u + e + lean); return (sh[0] + UA*a[0] + FA*b[0], sh[1] + UA*a[1] + FA*b[1])
    P = {'nh': arm(nu, ne), 'fh': arm(fu, fe), 'nf': (ln[0], ln[1] + hy), 'ff': (lf[0], lf[1] + hy), 'hd': (sh[0] + HD*math.sin(r(lean + head)), sh[1] + HD)}
    if turn[0]:
        c, s = math.cos(r(turn[0])), math.sin(r(turn[0])); o = P['ff']
        P = {k: (o[0] + (x - o[0])*c - (y - o[1])*s, o[1] + (x - o[0])*s + (y - o[1])*c + turn[1]*200/110) for k, (x, y) in P.items()}
    return P
def dist(a, b): return max(math.dist(a[k], b[k]) for k in a)
def mix(a, b, tl, ta): t = [ta, tl, tl, tl, tl, tl, ta, ta, ta, ta, ta, 0]; v = [round(x + (y - x)*w) for x, y, w in zip(a, b, t)]; v[11] = b[11]; return v
def tuck(v, A, B, tn, lim=70):
    # an arm that swings a wide arc folds as it passes (elbow bends), so the hand takes the short way; only where the half-way hand jumps past lim
    for h, (u, e) in {'nh': (6, 7), 'fh': (8, 9)}.items():
        cost = lambda q: (lambda m: max(math.dist(A[h], m[h]), math.dist(m[h], B[h])))(fk(q, tn))
        if cost(v) <= lim: continue
        best = None
        for du in range(-60, 61, 5):
            for e1 in range(0, 126, 5):
                q = list(v); q[u] = max(-45, min(175, v[u] + du)); q[e] = e1; c = max(cost(q), 55) + .12*abs(du) + .06*abs(e1 - v[e])
                if best is None or c < best[0]: best = (c, q)
        v = best[1]
    return v
def src(s, p):
    if p == 'riseHit' and s in TURN: return S[s][TURN[s][2]], TURN[s][:2]
    return S[s].get(p) or S[s]['superHit'], (0, 0)
CUTS = {'riseIn': ('stance', 'riseWind', .55, .45), 'riseUp': ('riseSwing', 'riseHit', .55, .5), 'riseFall': ('riseHit', 'riseRec', .5, .5),
        'superIn': ('stance', 'superWind', .6, .5), 'superSwing': ('superWind', 'superHit2', .6, .5), 'superFall': ('superHit2', 'superRec', .5, .5)}
if __name__ == '__main__':
    N, AIR = {}, {}
    for s in S:
        N[s] = []; row = []
        for p, (a, b, tl, ta) in CUTS.items():
            (va, ra), (vb, rb) = src(s, a), src(s, b); j = dist(fk(va, ra), fk(vb, rb))
            if j < MIN_JUMP: row.append(f'{p} -({j:.0f})'); continue
            tn = tuple((x + y) / 2 for x, y in zip(ra, rb)); v = tuck(mix(va, vb, tl, ta), fk(va, ra), fk(vb, rb), tn); S[s][p] = v; N[s].append(p)
            if tn[0]: AIR.setdefault(p, {})[s] = tn
            m = fk(v, tn); row.append(f'{p} {j:.0f}>{max(dist(fk(va, ra), m), dist(m, fk(vb, rb))):.0f}')
        print(s.ljust(14), '  '.join(row))
    json.dump(S, open('style_poses.json', 'w'), indent=1); json.dump(N, open('r2_poses.json', 'w')); json.dump(AIR, open('r2_air.json', 'w')); print(sum(map(len, N.values())), 'pictures', AIR)
