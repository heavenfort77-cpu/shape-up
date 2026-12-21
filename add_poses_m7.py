"""Batch M7: walk (4 frames from the game's walkLeg with the fighter's STYLE walk lift/knee) + styled block, jumpUp, jumpDown,
hit per fighter, added to style_poses.json. Order: lean, drop, nt, nk, ft, fk, nu, ne, fu, fe, head, wpn."""
import json, math, sys
S = json.load(open('style_poses.json'))
# index.html VIEW: BONE thigh/shin, WALK_CYCLE; STYLE walk [lift, knee, bob]
THIGH, SHIN, CYCLE = 28, 27, 100
WALK = {'swirl': (50, 12), 'grid': (30, 0), 'constellation': (40, 10), 'mosaic': (15, 4), 'wave': (40, 18), 'howl': (30, 10), 'dot': (20, 4)}
ease = lambda t: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, t)))
def walk_leg(u, lift, knee0):
    half = CYCLE / 4
    if u < .5: rel, knee = half * (1 - 4 * u), knee0
    else: v = (u - .5) * 2; rel = half * (2 * ease(v) - 1); knee = knee0 + lift * math.sin(math.pi * v)
    k = math.radians(knee); rx, ry = THIGH + SHIN * math.cos(k), SHIN * math.sin(k); r = math.hypot(rx, ry)
    return math.degrees(math.asin(max(-1, min(1, rel / r))) + math.atan2(ry, rx)), knee
# styled block / jump / hit (design notes in art-study/movesets/Style-Movesets.md, M7 rows)
STYLED = {
    # Quadra: right angles, straight legs, stops dead. Block = forearms up as a square frame; jump = one leg folded at 90,
    # one straight, arms a cross; landing = upright, legs straight apart, arm level; hit = knocked back stiff as a plank.
    'grid': {'block': [0, 4, 14, 0, -14, 0, 90, 90, 80, 90, 0, 0], 'jumpUp': [0, 0, 90, 90, 0, 0, 180, 0, 90, 0, 0, 0],
             'jumpDown': [0, 6, 16, 0, -16, 0, 90, 0, 0, 0, 0, 0], 'hit': [-16, 4, 6, 0, -14, 0, 45, 0, -20, 0, -10, 0]},
    # Nocturne: round arcs. Block = hunched coil, arms curled in front; jump = spinning tuck; landing on an arc, arms sweep
    # out; hit = spun back on a curve.
    'swirl': {'block': [10, 10, 20, 30, -16, 20, 70, 130, 60, 130, 6, 0], 'jumpUp': [4, 0, 80, 110, 40, 100, 120, 100, 100, 110, 0, 0],
              'jumpDown': [8, 10, 30, 40, -20, 30, 110, 40, 60, 60, 4, 0], 'hit': [-18, 6, 0, 24, -20, 16, 30, 90, -20, 80, -16, 0]},
    # Vektor: 45-degree diagonals, triangles. Block = forearms crossed on diagonals; jump = legs a triangle, arms on
    # diagonals; landing = wide triangle; hit = snapped back on a diagonal.
    'constellation': {'block': [6, 10, 30, 30, -30, 0, 90, 45, 90, 45, 0, 0], 'jumpUp': [0, 0, 45, 90, -45, 45, 135, 0, 45, 0, 0, 0],
                      'jumpDown': [6, 12, 40, 45, -40, 0, 45, 0, -30, 0, 0, 0], 'hit': [-20, 6, 15, 30, -25, 0, 45, 45, -30, 0, -12, 0]},
    # Gilda: a column, frontal, slow. Block = hands crossed flat at the chest; jump = the column rises, arms open like the
    # tree of life; landing = robe settles, legs together; hit = the column tilts back rigid.
    'mosaic': {'block': [0, 4, 4, 0, -4, 0, 60, 120, 55, 120, 0, 0], 'jumpUp': [0, 0, 10, 20, -6, 20, 100, 30, 90, 30, 0, 0],
               'jumpDown': [0, 8, 8, 16, -6, 14, 40, 90, 40, 90, 0, 0], 'hit': [-12, 4, 4, 0, -6, 0, 30, 100, 20, 100, -8, 0]},
    # Namiko: rise, curl over, crash. Block = low curl, arms over like a breaking wave; jump = rise tall, arms sweep up;
    # landing = crash into a low crouch, claws down; hit = thrown back in a curl.
    'wave': {'block': [16, 18, 40, 60, -20, 40, 110, 90, 90, 100, 8, 0], 'jumpUp': [-8, 0, 40, 60, -10, 30, 160, 40, 140, 50, -8, 0],
             'jumpDown': [20, 24, 50, 80, -30, 60, 60, 40, 40, 50, 10, 0], 'hit': [-14, 10, 10, 40, -20, 30, 60, 80, 30, 70, -14, 0]},
    # Wail: swaying bands, hands to the face. Block = lean back gripping the railing; jump = arms flung up like bands;
    # landing = hands to the head; hit = flung back, arms trailing.
    'howl': {'block': [-12, 6, 16, 16, -16, 12, 70, 20, 60, 30, -8, 0], 'jumpUp': [-6, 0, 40, 70, 10, 60, 150, 40, 130, 50, -6, 0],
             'jumpDown': [4, 8, 20, 30, -16, 20, 120, 100, 110, 100, -4, 0], 'hit': [-20, 6, 0, 20, -18, 14, -30, 40, -30, 40, -18, 0]},
    # Pointelle: poised, small dabs, parasol. Block = parasol held forward as a shield; jump = small poised hop floating on
    # the parasol; landing = parasol still up, feet together; hit = a dabbing stagger back.
    'dot': {'block': [-4, 4, 8, 6, -8, 2, 120, 20, 40, 70, 0, 1], 'jumpUp': [0, 0, 20, 40, 10, 40, 150, 10, 30, 60, 0, 1],
            'jumpDown': [0, 6, 8, 10, -8, 6, 160, 10, 30, 60, 0, 1], 'hit': [-14, 4, 4, 6, -10, 4, 40, 40, -20, 50, -10, 1]},
}
for fid, (lift, knee) in WALK.items():
    st = S[fid]['stance']
    for i, u in enumerate((0, .25, .5, .75)):
        v = list(st); v[2], v[3] = walk_leg(u, lift, knee); v[4], v[5] = walk_leg(u + .5 if u < .5 else u - .5, lift, knee)
        S[fid][f'walk{i}'] = [round(x, 1) for x in v]
    for k, v in STYLED.get(fid, {}).items(): S[fid][k] = v
json.dump(S, open('style_poses.json', 'w'), indent=1)
print({f: [k for k in S[f] if k not in ('stance', 'lightWind', 'lightHit', 'specWind', 'specHit', 'def', 'superWind', 'superHit')] for f in S})
print('grid walk', [S['grid'][f'walk{i}'][2:6] for i in range(4)])
