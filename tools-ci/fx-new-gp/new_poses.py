"""Poses for the new moves of Gilda and Pointelle (blockouts only, nothing painted). leo 2026-12-26 12:09: Street Fighter is the reference for how
specials and supers are shown, so the BODY carries each move: Wind (coil, clear on its own), Swing (halfway, for the smear), Hit (furthest reach, held), Rec (weight still in it).
STYLE order: lean, hip drop, near thigh, near knee, far thigh, far knee, near upper arm, near elbow, far upper arm, far elbow, head tilt, weapon. ARMS = 3D-only (up, elbow, splay) per side."""
P4 = ('Wind', 'Swing', 'Hit', 'Rec')
def four(name, *v): return {name + p: list(q) for p, q in zip(P4, v)}
POSES = {
    'mosaic': {
        # Mosaic March: knee lifted and palm cocked at the hip; the step lands; deep lunge, palm driven out level, far arm thrown back
        **four('march', (-12, 0, 78, 84, -8, 4, -24, 112, 40, 70, -2, 0), (4, 6, 56, 40, -20, 6, 30, 80, 10, 50, 0, 0), (20, 16, 66, 60, -27, 0, 70, 0, -60, 10, 0, 0), (12, 10, 46, 40, -24, 2, 56, 40, -20, 40, 2, 0)),
        # Gilded Snatch: sinks with both hands swept behind; rises; stretched on tiptoe, both hands high; tears down into a crouch
        **four('snatch', (26, 26, 78, 104, -4, 92, -60, 10, -60, 10, 0, 0), (10, 10, 34, 44, -8, 36, 60, 40, 60, 40, -4, 0), (2, 0, 10, 2, -16, 0, 150, 0, 140, 0, -10, 0), (28, 22, 74, 90, -10, 80, 30, 50, 30, 50, 2, 0)),
        # Gold Leaf: kneels with the leaf held high; arm sweeps over; body folds down and the palm is flat on the floor ahead; pushes up from it
        **four('leaf', (-8, 26, 84, 90, -4, 94, 158, 10, 30, 80, -6, 0), (22, 28, 86, 96, -4, 100, 80, 10, -20, 40, 0, 0), (54, 36, 104, 128, -4, 118, -34, 4, -80, 20, 0, 0), (36, 28, 88, 104, -4, 100, 6, 20, -30, 50, 0, 0)),
        # Tile Fall: leans far back, both palms at the shoulders under the weight; tips; whole body behind both straight arms; stays leaning on it
        **four('fall', (-22, 10, 40, 44, -27, 16, 30, 140, 30, 140, -4, 0), (6, 10, 46, 44, -26, 6, 60, 80, 60, 80, 0, 0), (34, 20, 74, 72, -27, 0, 60, 0, 56, 4, 0, 0), (22, 14, 54, 54, -25, 4, 56, 30, 54, 34, 2, 0)),
        # Golden Age: robe spread like wings, chest open; sweeps in; both arms wrapped across the chest, body curled over the rival; held
        **four('age', (-18, 0, 12, 6, -12, 0, 120, 0, 120, 0, -8, 0), (2, 4, 26, 18, -18, 0, 100, 10, 100, 10, 0, 0), (26, 10, 44, 38, -24, 2, 70, 80, 70, 80, 2, 0), (34, 16, 54, 58, -22, 10, 50, 100, 50, 100, 4, 0)),
    },
    'dot': {
        # Scatter Step: sinks back like a runner; pushes off; one long flat glide behind the parasol; heel brakes
        **four('scatter', (18, 20, 70, 92, -20, 50, -40, 60, 40, 70, 2, 1), (30, 12, 80, 60, -27, 20, 40, 20, -30, 20, 0, 1), (46, 18, 96, 46, -27, 0, 44, 0, -86, 0, 0, 1), (-10, 10, 44, 12, -14, 30, 60, 40, 30, 50, -4, 1)),
        # Parasol Drop: tucked in the air, shut parasol high behind the head; body snaps over; straight arms drive it into the floor; crouches over the handle
        **four('drop', (-18, 0, 90, 112, 60, 110, 172, 20, 160, 0, 0, 1), (10, 0, 70, 90, 30, 90, 120, 10, 120, 0, 0, 1), (44, 6, 54, 78, -8, 60, 0, 0, 6, 0, 0, 1), (34, 28, 84, 112, -6, 100, 10, 10, 16, 20, 2, 1)),
        # Dot Decoy: deep curtsey, skirt spread; sways away; leans right back on the far leg, front leg and one arm stretched toward the figure; upright again
        **four('decoy', (24, 24, 70, 96, -20, 80, 40, 10, -60, 20, 2, 1), (-6, 14, 60, 60, -14, 54, 70, 10, -20, 30, 0, 1), (-28, 20, 82, 12, -8, 66, 104, 0, 0, 30, -4, 1), (-12, 8, 44, 16, -10, 26, 70, 40, 10, 60, -2, 1)),
        # Colour Spray: coiled, parasol pulled in at the hip, knee up; steps through; deep lunge with the parasol opened at full reach; leans into it
        **four('spray', (-16, 4, 74, 88, -14, 14, -30, 100, 30, 100, -2, 1), (4, 8, 52, 42, -22, 8, 40, 60, 0, 50, 0, 1), (24, 18, 72, 68, -27, 0, 66, 0, -64, 0, 0, 1), (14, 12, 54, 50, -25, 4, 62, 30, -30, 30, 2, 1)),
        # Every Dot At Once: on tiptoe, parasol straight up; the skirt swings round; high kick with the skirt flung open and both arms wide; sinks into a bow
        **four('every', (-8, 0, 8, 2, -8, 2, 176, 0, 40, 40, -10, 1), (-10, 4, 46, 60, -6, 8, 140, 10, 60, 30, -4, 1), (-24, 6, 104, 2, -4, 10, 130, 0, 90, 0, -6, 1), (24, 18, 60, 70, -22, 44, 70, 10, -50, 10, 4, 1)),
    },
}
ARMS = {
    ('mosaic', 'snatchHit'): {'R': (138, 0, 40)}, ('mosaic', 'leafWind'): {'R': (45, 70, 40)}, ('mosaic', 'fallWind'): {'R': (40, 110, 40), 'L': (30, 120, -10)}, ('mosaic', 'fallHit'): {'R': (54, 0, 25)},
    ('mosaic', 'ageWind'): {'L': (120, 0, 72), 'R': (120, 0, 72)}, ('mosaic', 'ageSwing'): {'L': (95, 0, 45), 'R': (95, 0, 45)}, ('mosaic', 'ageHit'): {'L': (60, 40, -25), 'R': (60, 40, -25)}, ('mosaic', 'ageRec'): {'L': (45, 60, -20), 'R': (45, 60, -20)},
    ('mosaic', 'fallSwing'): {'R': (50, 70, 40)}, ('dot', 'dropWind'): {'R': (140, 10, 50)}, ('dot', 'dropSwing'): {'R': (110, 0, 35)}, ('dot', 'sprayWind'): {'R': (40, 60, 40)},
    ('dot', 'everyHit'): {'L': (130, 0, 45), 'R': (110, 0, 70)}, ('dot', 'everySwing'): {'R': (70, 20, 60)},
}

# both feet on the floor: the rear knee bends (heel up) until the feet are level. Not for a lifted leg, a kneel or the air.
LIFTED = {'marchWind', 'leafWind', 'leafSwing', 'leafHit', 'leafRec', 'sprayWind', 'decoyHit', 'everySwing', 'everyHit', 'dropWind', 'dropSwing', 'dropHit', 'snatchHit', 'everyWind'}
import math as _m
for _f in POSES.values():
    for _n, _v in _f.items():
        if _n in LIFTED: continue
        _c = lambda a: _m.cos(_m.radians(a)); _need = _c(_v[2]) + _c(_v[2] - _v[3]) - _c(_v[4])
        if _need < 1: _v[5] = max(0, round(_m.degrees(_m.acos(max(-.6, _need))) + _v[4], 1))
        else: _v[3] = round(_v[2] + _m.degrees(_m.acos(min(1, max(-1, _c(_v[4]) + _c(_v[4] - _v[5]) - _c(_v[2]))))), 1)
