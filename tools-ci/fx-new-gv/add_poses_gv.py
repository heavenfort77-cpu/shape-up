"""Prepared poses for the new moves of Quadra and Vektor (fixes/movelist2/MOVES.md). Blockouts only, nothing painted until leo picks the fighters' new look.
Order: lean, drop, nt, nk, ft, fk, nu, ne, fu, fe, head, wpn. special2 = 236, rise2 = 623, back2 = 214, sup1 = level 1, sup3 = level 3."""
import json
S = json.load(open('style_poses.json')); N = {k: [] for k in S}
P = {
    # Quadra: right angles, stops dead
    'grid': {'special2Wind': [0, 6, 20, 0, -20, 0, 180, 0, 0, 90, 0, 1], 'special2Hit': [35, 30, 90, 90, -10, 90, 5, 0, -45, 0, -10, 1],
             'rise2Wind': [0, 24, 75, 90, 0, 60, 45, 90, 45, 90, 0, 1], 'rise2Hit': [0, 0, 90, 90, 0, 90, 90, 0, 90, 0, 0, 1],
             'back2Wind': [0, 4, 12, 0, -12, 0, 90, 45, 90, 45, 0, 1], 'back2Hit': [0, 28, 90, 90, -10, 90, 45, 0, 45, 0, 0, 1],
             'sup1Wind': [0, 8, 20, 0, -24, 0, -45, 135, -45, 135, 0, 1], 'sup1Hit': [0, 16, 60, 60, -40, 0, 90, 0, 90, 0, 0, 1],
             'sup3Wind': [0, 6, 25, 0, -25, 0, 180, 0, 180, 0, 0, 1], 'sup3Hit': [0, 12, 35, 0, -35, 0, 45, 0, -45, 0, 0, 1]},
    # Vektor: limbs on 45 degree lines, dead straight in the strike
    'constellation': {'special2Wind': [-15, 10, 30, 30, -30, 0, -60, 30, 90, 30, -4, 0], 'special2Hit': [8, 12, 42, 20, -42, 0, 80, 0, -60, 0, 2, 0],
             'rise2Wind': [24, 26, 60, 95, -10, 80, -30, 30, 0, 80, -4, 0], 'rise2Hit': [28, 4, 48, 40, -30, 0, 122, 0, -60, 0, -8, 0],
             'back2Wind': [-10, 2, 14, 6, -18, 0, 170, 0, -45, 0, -10, 0], 'back2Hit': [14, 10, 34, 20, -34, 0, 45, 0, -60, 0, 4, 0],
             'sup1Wind': [-12, 12, 34, 40, -30, 0, -45, 120, 90, 0, -4, 0], 'sup1Hit': [30, 26, 85, 70, -30, 0, 58, 0, -110, 0, -12, 0],
             'sup3Wind': [0, 0, 4, 0, -4, 0, 90, 0, -60, 0, -4, 0], 'sup3Hit': [6, 0, 4, 0, -4, 0, 50, 0, 50, 0, 6, 0]},
}
for f, d in P.items(): S[f].update(d); N[f] = list(d)
json.dump(S, open('style_poses.json', 'w'), indent=1); json.dump(N, open('a1_poses.json', 'w'))
