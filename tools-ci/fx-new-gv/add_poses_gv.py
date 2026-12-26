"""Prepared poses for the new moves of Quadra and Vektor (fixes/movelist2/MOVES.md). Blockouts only, nothing painted until leo picks the fighters' new look.
Order: lean, drop, nt, nk, ft, fk, nu, ne, fu, fe, head, wpn. special2 = 236, rise2 = 623, back2 = 214, sup1 = level 1, sup3 = level 3."""
import json, math
S = json.load(open('style_poses.json')); N = {k: [] for k in S}
# body first (leo 2026-12-26: Street Fighter as the reference): wind-up pulls away from the target, the strike is the biggest shape, every super is a chain of body beats
P = {
    # Quadra: right angles, stops dead
    'grid': {
        'special2Wind': [-10, 6, 45, 45, -14, 0, 180, 0, 0, 90, 0, 1], 'special2Swing': [15, 18, 70, 70, -20, 40, 75, 0, -20, 45, 0, 1], 'special2Hit': [50, 34, 90, 90, -10, 90, -10, 0, -90, 0, -20, 1], 'special2Rec': [15, 20, 70, 80, -5, 65, 20, 45, 0, 90, 0, 1],
        'rise2Wind': [10, 26, 80, 90, 0, 70, -20, 90, -20, 90, 0, 1], 'rise2Swing': [4, 2, 80, 80, -20, 10, 45, 90, 45, 90, 0, 1], 'rise2Hit': [8, 0, 105, 90, -24, 60, 82, 0, 82, 0, 0, 1], 'rise2Rec': [0, 14, 50, 50, -18, 18, 45, 90, 45, 90, 0, 1],
        'back2Wind': [-10, 4, 20, 10, -20, 0, 150, 0, 150, 0, 0, 1], 'back2Swing': [5, 14, 50, 50, -20, 20, 90, 0, 90, 0, 0, 1], 'back2Hit': [20, 30, 90, 90, -10, 90, 25, 0, 25, 0, -10, 1], 'back2Rec': [0, 14, 40, 40, -20, 10, 30, 60, 30, 60, 0, 1],
        'sup1Wind': [-12, 12, 40, 50, -24, 0, -50, 135, -50, 135, 0, 1], 'sup1Wind2': [0, 10, 35, 30, -28, 0, 90, 0, -50, 135, 0, 1], 'sup1Swing': [4, 12, 45, 45, -30, 0, -50, 135, 86, 0, 0, 1], 'sup1Hit': [15, 20, 70, 66, -45, 0, 75, 0, 75, 0, -5, 1], 'sup1Rec': [0, 10, 30, 30, -26, 0, 45, 90, 45, 90, 0, 1],
        'sup3Wind': [-8, 4, 20, 0, -20, 0, 180, 0, 0, 90, 0, 1], 'sup3Wind2': [0, 10, 35, 20, -30, 0, 90, 0, -90, 0, 0, 1], 'sup3Swing': [-4, 4, 90, 90, -8, 0, 180, 0, 90, 0, 0, 1], 'sup3Hit': [20, 24, 74, 72, -40, 0, 25, 0, -110, 0, -5, 1], 'sup3Rec': [0, 4, 12, 0, -12, 0, 0, 0, 0, 0, 0, 1]},
    # Vektor: limbs on 45 degree lines, dead straight in the strike
    'constellation': {
        'special2Wind': [-22, 14, 40, 50, -30, 0, -65, 20, 100, 20, -4, 0], 'special2Swing': [0, 12, 40, 35, -36, 0, 20, 20, 0, 30, 0, 0], 'special2Hit': [24, 18, 58, 48, -45, 0, 75, 0, -80, 0, -4, 0], 'special2Rec': [2, 8, 30, 20, -30, 0, 90, 0, -45, 45, 0, 0],
        'rise2Wind': [28, 30, 65, 105, -10, 85, -40, 20, 0, 80, -6, 0], 'rise2Swing': [18, 10, 50, 50, -20, 20, 60, 30, -20, 40, -4, 0], 'rise2Hit': [24, 0, 20, 0, -45, 0, 135, 0, -65, 0, -8, 0], 'rise2Rec': [8, 12, 40, 45, -24, 10, 60, 60, -45, 75, 0, 0],
        'back2Wind': [-16, 0, 14, 0, -18, 0, 175, 0, -30, 0, -10, 0], 'back2Swing': [4, 6, 60, 70, -20, 0, 120, 0, -45, 0, 0, 0], 'back2Hit': [30, 20, 60, 45, -42, 0, 15, 0, -100, 0, -4, 0], 'back2Rec': [12, 10, 34, 26, -30, 0, 45, 60, -45, 75, 2, 0],
        'sup1Wind': [-22, 18, 45, 65, -30, 0, -70, 90, 110, 0, -4, 0], 'sup1Swing': [8, 18, 60, 50, -36, 0, 30, 60, 20, 20, -4, 0], 'sup1Hit': [36, 28, 72, 58, -42, 0, 54, 0, -120, 0, -14, 0], 'sup1Rec': [16, 14, 45, 35, -32, 0, 50, 50, -45, 60, 0, 0],
        'sup3Wind': [0, 0, 4, 0, -4, 0, 90, 0, -60, 0, -4, 0], 'sup3Wind2': [-14, 0, 90, 90, -6, 0, 149, 0, -31, 0, -4, 0], 'sup3Swing': [-10, 2, 45, 20, -20, 0, 165, 0, 110, 0, -4, 0], 'sup3Hit': [36, 24, 46, 0, -45, 0, 15, 0, 15, 0, -8, 0], 'sup3Rec': [10, 10, 34, 28, -32, 0, 45, 45, -30, 60, 2, 0]},
}
# both feet on the floor: the rig's back hip stops near -27, so the back knee bends until the back foot is as low as the front one
AIR = {('grid', 'rise2Hit'), ('grid', 'sup3Swing'), ('constellation', 'sup3Wind2'), ('constellation', 'back2Swing')}
C = lambda a: math.cos(math.radians(a))
for f, d in P.items():
    for k, v in d.items():
        if (f, k) in AIR or v[4] > -15 or v[5] >= 60: continue
        v[4] = max(v[4], -27); h = C(v[2]) + C(v[2] - v[3]) - C(v[4]); v[5] = round(max(0, math.degrees(math.acos(max(-1, min(1, h)))) + v[4]), 1)
for f, d in P.items(): S[f].update(d); N[f] = list(d)
json.dump(S, open('style_poses.json', 'w'), indent=1); json.dump(N, open('a1_poses.json', 'w'))
