"""Poses for the new moves of Gilda and Pointelle (blockouts only, nothing painted). STYLE order: lean, hip drop, near thigh, near knee,
far thigh, far knee, near upper arm, near elbow, far upper arm, far elbow, head tilt, weapon. ARMS = 3D-only (up, elbow, splay) per side."""
POSES = {
    'mosaic': {
        # Mosaic March: heavy step, far arm behind, then the near palm pushed out flat with the whole robe stepping under it
        'marchWind': [-6, 6, 38, 34, -20, 6, 20, 120, 20, 60, -2, 0], 'marchHit': [10, 10, 40, 34, -27, 0, 88, 0, -30, 20, 2, 0],
        # Gilded Snatch: sinks and gathers, then stretches up with both hands
        'snatchWind': [10, 22, 60, 84, -10, 76, 30, 60, 30, 60, 4, 0], 'snatchHit': [4, 0, 12, 4, -14, 0, 142, 0, 130, 0, -6, 0],
        # Gold Leaf: one knee down, then the near palm lays the leaf on the floor
        'leafWind': [6, 26, 78, 96, -4, 96, 60, 90, 40, 90, 2, 0], 'leafHit': [34, 34, 86, 112, -4, 112, 30, 4, -30, 30, 4, 0],
        # Tile Fall: arms drawn back wide, then both arms shove the wall over, deep lunge
        'fallWind': [-14, 8, 24, 20, -24, 8, 40, 110, 40, 110, -4, 0], 'fallHit': [24, 14, 50, 46, -27, 0, 84, 0, 80, 4, 2, 0],
        # Golden Age: robe opened as wide as the arms go, then folded shut round the rival
        'ageWind': [-10, 0, 8, 4, -8, 0, 120, 0, 120, 0, -8, 0], 'ageHit': [14, 6, 26, 18, -18, 0, 84, 78, 84, 78, 8, 0],
    },
    'dot': {
        # Scatter Step: weight back on the far leg, then a long glide with the parasol held ahead
        'scatterWind': [-10, 10, 26, 36, -18, 20, 50, 80, 20, 60, -4, 1], 'scatterHit': [22, 14, 60, 44, -27, 2, 92, 0, -36, 10, 2, 1],
        # Parasol Drop: hop with the shut parasol lifted in both hands, then stabbed down
        'dropWind': [-6, 0, 56, 80, 24, 80, 160, 20, 150, 20, -4, 1], 'dropHit': [26, 6, 40, 60, -6, 50, 34, 0, 40, 10, 4, 1],
        # Dot Decoy: deep curtsey moving back, one hand left out where the figure stands
        'decoyWind': [6, 14, 44, 60, -14, 54, 80, 20, 30, 60, 4, 1], 'decoyHit': [-16, 18, 52, 40, -22, 60, 76, 0, -36, 20, 2, 1],
        # Colour Spray: parasol pulled in to the hip, then opened toward the rival
        'sprayWind': [-12, 8, 24, 24, -20, 8, 10, 100, 20, 80, -4, 1], 'sprayHit': [14, 10, 44, 38, -27, 2, 80, 0, 70, 20, 2, 1],
        # Every Dot At Once: parasol straight up on tiptoe, then thrown open, body bent back, arms wide
        'everyWind': [-4, 0, 6, 2, -6, 2, 172, 0, 20, 40, -8, 1], 'everyHit': [-14, 6, 30, 22, -20, 4, 124, 0, 80, 0, -10, 1],
    },
}
ARMS = {
    ('mosaic', 'snatchHit'): {'R': (130, 0, 40)}, ('mosaic', 'leafWind'): {'R': (45, 70, 40)}, ('mosaic', 'fallWind'): {'R': (40, 100, 40), 'L': (40, 100, -10)}, ('mosaic', 'fallHit'): {'R': (76, 0, 25)},
    ('mosaic', 'ageWind'): {'L': (110, 0, 80), 'R': (110, 0, 80)}, ('mosaic', 'ageHit'): {'L': (80, 30, -30), 'R': (80, 30, -30)},
    ('dot', 'dropWind'): {'R': (150, 0, 30)}, ('dot', 'everyHit'): {'L': (115, 0, 60), 'R': (100, 0, 70)}, ('dot', 'sprayHit'): {'R': (60, 20, 30)},
}
