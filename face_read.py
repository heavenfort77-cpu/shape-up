"""Face-read check for the move frames: in the 3/4 view, does an arm segment (upper arm, forearm, hand) cross the face?
Face = head bone midpoint; radius = head bone length. Prints the closest arm distance in head radii per pose; < 1.0 = covered."""
import json, sys, math
P = ['stance', 'lightWind', 'lightHit', 'specWind', 'specHit', 'def', 'superWind', 'superHit']
def dseg(p, a, b):
    ax, ay = b[0] - a[0], b[1] - a[1]; L = ax * ax + ay * ay or 1e-9
    t = max(0, min(1, ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / L)); return math.hypot(a[0] + t * ax - p[0], a[1] + t * ay - p[1])
bad = 0
for f in sys.argv[1:]:
    row = []
    for p in P:
        try: j = json.load(open(f'mv/{f}/{p}/body/joints_three_quarter.json'))
        except Exception: row.append('-'); continue
        h, t = j['J_Bip_C_Head.h'], j['J_Bip_C_Head.t']; c = ((h[0] + t[0]) / 2, (h[1] + t[1]) / 2); r = math.dist(h, t)
        d = {}
        for S in 'LR':
            segs = [(j[f'J_Bip_{S}_UpperArm.h'], j[f'J_Bip_{S}_LowerArm.h']), (j[f'J_Bip_{S}_LowerArm.h'], j[f'J_Bip_{S}_Hand.h']), (j[f'J_Bip_{S}_Hand.h'], j[f'J_Bip_{S}_Hand.t'])]
            d[S] = min(dseg(c, a, b) for a, b in segs) / r
        row.append(f"{p}:L{d['L']:.2f}/R{d['R']:.2f}")
    print(f, *row)
