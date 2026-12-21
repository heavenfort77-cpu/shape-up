"""fix12 colour calibration: one picture of swatches (candidate recipes) rendered by leo's Pigment, measured by
read_calib.py. Each swatch: 150 px square of flat strokes on bare canvas, no pickup, same lighting as the fighters."""
import json, os, zipfile
import paint_styles as ps
C = {}
# golds (Klimt): yellow dulled by tiny amounts of red/black/magenta/ultramarine; no sienna (dries orange)
for i, r in enumerate([[.90,0,0,.06,0,0,.03,.01],[.88,0,0,.06,0,0,.04,.02],[.86,0,.02,.08,0,0,.02,.02],[.90,0,0,.04,.02,0,.04,0],
                       [.84,0,0,.10,0,0,.04,.02],[.92,0,0,.02,0,.03,.03,0],[.80,0,0,.12,0,0,.05,.03],[.88,0,.03,.06,.01,0,0,.02],
                       [.85,0,0,.05,0,.02,.06,.02],[.78,0,0,.18,0,0,.03,.01]]): C[f'g{i}'] = r
for i, r in enumerate([[.70,0,0,0,0,0,.18,.12],[.65,0,0,0,0,.10,.10,.15],[.72,0,.05,0,0,0,.10,.13],[.60,0,0,.05,0,0,.20,.15]]): C[f'gd{i}'] = r
for i, r in enumerate([[.80,0,0,.20,0,0,.0,0],[.75,0,0,.22,0,0,.02,.01],[.70,0,0,.28,0,0,.02,0]]): C[f'gl{i}'] = r
# Scream orange (198,100,43) and ochre (206,133,70)
for i, r in enumerate([[.60,0,0,0,0,0,.40,0],[.55,0,0,0,0,.10,.35,0],[.65,0,0,.05,0,0,.30,0],[.50,0,0,0,0,.05,.40,.05],[.70,0,0,0,0,0,.30,0]]): C[f'so{i}'] = r
for i, r in enumerate([[.80,0,0,.05,0,0,.12,.03],[.75,0,0,.10,0,.05,.10,0],[.85,0,0,0,0,0,.10,.05]]): C[f'sc{i}'] = r
# Scream fjord (24,34,27)/(58,65,53) and Nocturne deep blues (clip blue L p50 .143)
for i, r in enumerate([[0,.05,0,0,.22,.13,0,.60],[.08,.08,0,.03,.12,.09,0,.60],[.05,.15,0,0,.20,0,0,.60]]): C[f'fj{i}'] = r
for i, r in enumerate([[0,.10,.02,0,.80,0,0,.08],[0,.15,.03,0,.75,0,0,.07],[0,.05,.02,0,.88,0,0,.05],[0,.12,.03,.05,.75,0,0,.05]]): C[f'nb{i}'] = r
# anchors (current mixes)
for k in ('yellow', 'white', 'black', 'night', 'deepblue', 'cobalt', 'sky', 'orange', 'gold', 'gold_dk', 'gold_lt', 'scream_or', 'scream_och', 'fjord', 'fjord_dk'):
    C['a_' + k] = ps.MIX[k]
NAMES = list(C); COLS, CELL, SW = 7, 220, 150
def rec(mode_light):
    ev = [{"type": "clear", "surface": "canvas"}]
    for n, name in enumerate(NAMES):
        x0, y0 = 40 + (n % COLS) * CELL, 40 + (n // COLS) * CELL
        ev.append({"type": "set_mix", "brush": "flat", "recipe": C[name], "clean": True, "material": "satin"})
        ev.append({"type": "auto_flow", "brush": "flat", "enabled": True})
        for k in range(6):
            y = y0 + 12 + k * 25
            ev.append({"type": "stroke", "id": f"c{n}_{k}", "group": "f0", "surface": "canvas", "brush": "flat", "diameter": 30,
                       "samples": [{"x": x0 + t * SW / 10, "y": y, "pressure": .9, "timestamp_ms": 16 * t} for t in range(11)],
                       "transfer": {"pickup": 0.0, "laydown": 1.0}, "auto_follow": True})
    return {"format": "pigment-studio-recording-v3", "canvas_width": 1600, "canvas_height": 1600,
            "lighting": {"enabled": True, "impasto_depth": .5, "canvas_weave": .4, "specular_sheen": .3,
                         "light_angle_deg": 45.0, "light_elevation_deg": 45.0, "neural_gloss": False}, "events": ev}
os.makedirs('calib/rec', exist_ok=True); os.makedirs('calib/expect', exist_ok=True)
json.dump(rec(True), open('calib/rec/calib.json', 'w'))
json.dump({"names": NAMES, "recipes": C, "cols": COLS, "cell": CELL, "sw": SW}, open('calib/calib_layout.json', 'w'), indent=0)
# expected-result grid (8 px cells): swatch cores must be painted, nothing else checked strictly
g = [[0] * 200 for _ in range(200)]
for n in range(len(NAMES)):
    x0, y0 = 40 + (n % COLS) * CELL, 40 + (n // COLS) * CELL
    for yy in range(y0 // 8 - 1, (y0 + SW) // 8 + 2):
        for xx in range(x0 // 8 - 1, (x0 + SW + 30) // 8 + 2): g[yy][xx] = 1
    for yy in range((y0 + 20) // 8, (y0 + SW - 20) // 8):
        for xx in range((x0 + 20) // 8, (x0 + SW - 10) // 8): g[yy][xx] = 2
open('calib/expect/calib.txt', 'w').write('grid 200 200 0 0 0 0\n' + '\n'.join(''.join(map(str, r)) for r in g) + '\n')
json.dump({"format": "pigment-studio-batch-v1", "jobs": [{"recording": "rec/calib.json", "out": "out/color/calib.png", "mode": "color"},
           {"recording": "rec/calib.json", "out": "out/transparent/calib.png", "mode": "transparent"}]}, open('calib/manifest.json', 'w'), indent=1)
with zipfile.ZipFile('calib/recordings.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    z.write('calib/rec/calib.json', 'rec/calib.json'); z.write('calib/expect/calib.txt', 'expect/calib.txt')
print(len(NAMES), 'swatches, rows', -(-len(NAMES) // COLS))
