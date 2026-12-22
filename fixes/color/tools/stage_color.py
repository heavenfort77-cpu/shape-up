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
}
sid, out = sys.argv[1], sys.argv[2]
c = COLOR[sid]; st = PS.STAGES[sid]
st['pal'] = {**st['pal'], **c['pal']}; st['accents'] = c['accents']; st['accent_p'] = c['accent_p']
PS.main()
z, T = PS.CONFIG['Z'], PS.CONFIG['TOP']
im = np.asarray(Image.open(f'{out}/{sid}_near.png')).astype(float).copy()
y0, y1, k = c['fall']; y = np.arange(im.shape[0]) / z + T; t = np.clip((y - y0) / (y1 - y0), 0, 1); t = t * t * (3 - 2 * t)
g = 1 - (1 - k) * t; g[y >= 414] = 1; xe = int(c['fall_x'] * z)
im[:, :xe, :3] *= g[:, None, None]
n = Image.fromarray(im.astype(np.uint8), 'RGBA'); n.save(f'{out}/{sid}_near.png')
p = PS.CONFIG['PHONE']; n.resize((round(n.width * p), round(n.height * p)), Image.LANCZOS).save(f'{out}/{sid}_near_phone.png')
