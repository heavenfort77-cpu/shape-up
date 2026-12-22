"""COLOR1: full-colour repaint of an approved arena. Same composition, strokes and seed as paint_stage.py; only the palette and the
value fall-off change. Usage: python3 stage_color.py nocturne <out dir>"""
import sys, numpy as np
from PIL import Image
import paint_stage as PS
# ===================== CONFIG =====================
COLOR = {
    'nocturne': {
        'pal': {
            # sky: ultramarine to cobalt, pale blue swirl streaks
            'sky0': (22, 40, 120), 'sky1': (40, 92, 176), 'sky2': (128, 180, 222),
            # stars chrome yellow, halo yellow-green
            'star': (255, 216, 72), 'halo': (214, 208, 120),
            # town: deep blue
            'roof': (20, 26, 62), 'roof2': (28, 36, 80),
            # cafe: lamplit orange wall, chrome yellow awning and windows, blue-green shutters
            'wall': (206, 122, 44), 'wall2': (36, 74, 104), 'awning': (246, 176, 44), 'awning2': (226, 124, 32), 'win': (255, 222, 104),
            # river ultramarine with gold lamp reflections; quay violet-blue
            'water': (20, 38, 92), 'refl': (118, 84, 36), 'quay': (50, 42, 78), 'bank': (24, 32, 76),
            # cobbles: warm rust and violet stones, blue gaps
            'cob': (78, 46, 38), 'cob2': (48, 40, 84), 'gap': (20, 20, 48), 'edge': (16, 20, 46),
            'prop': (24, 26, 56),
        },
        'accents': {1: [(74, 136, 206), (30, 60, 150), (90, 170, 180)], 2: [(104, 66, 52), (40, 50, 104)], 3: [(26, 50, 108), (64, 42, 78)],
                    4: [(255, 240, 150), (240, 170, 60)], 5: [(255, 210, 90), (230, 140, 40)]},
        'accent_p': 0.4,
        # near layer light fall-off (world y): full light above the first, share of it left from the second down to the ground line
        'fall': (298, 334, 0.33), 'fall_x': 330,
    },
    # Quadra: Mondrian's own primaries: yellow evening sky, red and blue canal houses, black grid lines
    'grid': {'accent_p': .2,
        'pal': {'sky0': (222, 164, 34), 'sky1': (204, 124, 34), 'streak': (240, 200, 90), 'far': (142, 30, 28), 'far2': (26, 50, 132), 'line': (14, 14, 18),
                'panel': (244, 202, 48), 'panel2': (238, 232, 216), 'bank': (28, 34, 74), 'water': (20, 42, 104), 'refl': (112, 84, 40),
                'back': (30, 44, 104), 'back2': (76, 32, 34), 'lite': (244, 202, 60), 'cob': (92, 38, 32), 'cob2': (66, 32, 38), 'gap': (24, 18, 26), 'edge': (16, 16, 24)},
        'accents': {1: [(236, 184, 60)], 2: [(20, 24, 60)], 3: [(30, 60, 140)], 4: [(240, 220, 160)]}},
    # Vektor: Kandinsky's Moscow: violet to rose sky, gold and teal domes, yellow floating shapes
    'constellation': {'accent_p': .3,
        'pal': {'sky0': (98, 42, 146), 'sky1': (212, 78, 96), 'streak': (238, 140, 74), 'far': (58, 32, 98), 'far2': (98, 36, 88), 'dome': (242, 180, 44),
                'dome2': (38, 150, 168), 'shape': (255, 222, 92), 'bank': (42, 28, 76), 'back': (48, 32, 90), 'back2': (34, 24, 64), 'lite': (255, 200, 72),
                'cob': (86, 38, 66), 'cob2': (42, 42, 94), 'gap': (22, 16, 40), 'edge': (18, 14, 34)},
        'accents': {1: [(70, 60, 180), (240, 110, 80)], 2: [(80, 30, 90)], 3: [(40, 60, 120)], 4: [(255, 240, 150), (230, 90, 50)]}},
    # Gilda: Klimt's gold hall: gold tree of life on burnt gold, emerald and gold tiles, emerald marble floor
    'mosaic': {'accent_p': .35,
        'pal': {'sky0': (158, 100, 24), 'sky1': (122, 66, 20), 'streak': (204, 144, 44), 'brass': (252, 210, 84), 'brass2': (220, 164, 48), 'tile': (240, 188, 62),
                'tile2': (36, 122, 92), 'far': (78, 36, 24), 'far2': (112, 64, 26), 'bank': (62, 30, 24), 'back': (74, 36, 26), 'back2': (50, 24, 34), 'lite': (252, 210, 92),
                'cob': (24, 66, 58), 'cob2': (68, 38, 30), 'gap': (20, 16, 18), 'edge': (18, 14, 16)},
        'accents': {1: [(200, 140, 40)], 2: [(90, 36, 44)], 3: [(30, 80, 66)], 4: [(250, 214, 110), (150, 60, 34), (40, 112, 96)]}},
    # Namiko: Hokusai's prints: Prussian blue sea, white foam, red mountain with a snow cap, white cloud streaks
    'wave': {'accent_p': .3,
        'pal': {'sky0': (24, 78, 154), 'sky1': (62, 140, 182), 'streak': (232, 238, 230), 'snow': (250, 248, 238), 'mount': (156, 54, 36), 'far': (18, 48, 100),
                'foam': (244, 246, 240), 'bank': (16, 40, 88), 'sea': (16, 44, 94), 'back': (60, 32, 30), 'back2': (44, 26, 32), 'lite': (250, 240, 220),
                'cob': (74, 42, 30), 'cob2': (54, 32, 32), 'gap': (22, 16, 26), 'edge': (16, 22, 46)},
        'accents': {1: [(120, 180, 210), (240, 190, 160)], 2: [(120, 40, 40)], 3: [(26, 72, 122), (20, 38, 84)], 4: [(255, 255, 250)]}},
    # Wail: Munch's sky: blood orange and yellow bands over a dark blue fjord, rust bridge
    'howl': {'accent_p': .4,
        'pal': {'sky0': (226, 88, 28), 'sky1': (198, 50, 34), 'streak': (252, 176, 54), 'streak2': (206, 48, 42), 'far': (24, 40, 88), 'far2': (34, 56, 110),
                'bank': (24, 38, 84), 'water': (26, 46, 100), 'back': (38, 20, 32), 'back2': (50, 26, 34), 'lite': (252, 190, 80),
                'cob': (94, 46, 32), 'cob2': (68, 36, 42), 'gap': (26, 16, 24), 'edge': (22, 14, 26)},
        'accents': {1: [(254, 196, 76), (176, 38, 46), (240, 120, 40)], 2: [(30, 60, 90)], 3: [(40, 70, 120), (60, 40, 84)], 4: [(252, 190, 80)]}},
    # Pointelle: Seurat's Sunday park: complementary dots, blue sky with peach and yellow dots, green trees, violet shade
    'dot': {'accent_p': .5,
        'pal': {'sky0': (32, 80, 160), 'sky1': (66, 120, 176), 'streak': (248, 218, 150), 'far': (34, 96, 62), 'far2': (76, 128, 52), 'canopy': (42, 118, 62),
                'canopy2': (128, 164, 54), 'trunk': (62, 34, 54), 'bank': (22, 44, 52), 'water': (18, 44, 92), 'sail': (255, 240, 212), 'back': (22, 48, 28),
                'back2': (54, 28, 76), 'lite': (255, 230, 150), 'cob': (72, 40, 38), 'cob2': (42, 34, 72), 'gap': (26, 24, 44), 'edge': (22, 22, 40)},
        'accents': {1: [(250, 222, 150), (110, 146, 224), (242, 168, 172)], 2: [(110, 50, 40)], 3: [(34, 64, 44), (66, 42, 36), (24, 46, 94)],
                    4: [(222, 200, 62), (36, 96, 146)], 6: [(92, 56, 32), (38, 40, 86)]}},
}
sid, out = sys.argv[1], sys.argv[2]
c = COLOR[sid]; st = PS.STAGES[sid]
st['pal'] = {**st['pal'], **c['pal']}; st['accents'] = c['accents']; st['accent_p'] = c['accent_p']
# the 2 px sky gap at the horizon (world y 360-362) would glow behind the fighters' heads: closed with the bank colour
def closed(f):
    def g(F, st, q): f(F, st, q); F.rect(0, q['Y'](359), q['farW'], q['Y'](363), st['pal']['bank'], 3, grp=20)
    return g
PS.FAR = {k: closed(f) for k, f in PS.FAR.items()}
PS.main()
z, T = PS.CONFIG['Z'], PS.CONFIG['TOP']
im = np.asarray(Image.open(f'{out}/{sid}_near.png')).astype(float).copy()
if 'fall' not in c: sys.exit()
y0, y1, k = c['fall']; y = np.arange(im.shape[0]) / z + T; t = np.clip((y - y0) / (y1 - y0), 0, 1); t = t * t * (3 - 2 * t)
g = 1 - (1 - k) * t; g[y >= 414] = 1; xe = int(c['fall_x'] * z)
im[:, :xe, :3] *= g[:, None, None]
n = Image.fromarray(im.astype(np.uint8), 'RGBA'); n.save(f'{out}/{sid}_near.png')
p = PS.CONFIG['PHONE']; n.resize((round(n.width * p), round(n.height * p)), Image.LANCZOS).save(f'{out}/{sid}_near_phone.png')
