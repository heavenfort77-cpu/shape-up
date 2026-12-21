"""strokes.json -> klad apply ops (ink brush on layer l1). Usage: to_klad.py strokes.json ops.json"""
import json, sys, math
# taper px at start and end, capped to this share of the stroke length so short face strokes keep their ink
TAPER, TAPER_SHARE = (10, 26), (.12, .2)
# traced VRoid strokes meet end to end at junctions: barely taper them so the lines read unbroken
TAPER_TRACE = (2, 3)
d = json.load(open(sys.argv[1])); ops = []
for s in d['strokes']:
    pts = s['pts']
    if len(pts) < 2: continue
    path = 'M' + ' L'.join(f"{x:.1f} {y:.1f}" for x, y, p in pts)
    L = sum(math.dist(a[:2], b[:2]) for a, b in zip(pts, pts[1:]))
    tp = [round(min(TAPER[0], L * TAPER_SHARE[0]), 1), round(min(TAPER[1], L * TAPER_SHARE[1]), 1)]
    if s.get('trace'): tp = list(TAPER_TRACE)
    pr = [p for x, y, p in pts][:: max(1, len(pts) // 12)]
    ops.append({"op": "stroke", "layer": "l1", "brush": "ink", "size": s['w'], "color": d['ink'], "path": path,
                "pressure": [round(min(1, .35 + .65 * p), 3) for p in pr], "taper": tp})
json.dump(ops, open(sys.argv[2], 'w')); print(len(ops), 'ops')
