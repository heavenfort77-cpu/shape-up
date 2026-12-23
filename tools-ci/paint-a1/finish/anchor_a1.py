"""A1 anchors: place each in-between so the hips travel evenly: swing half way from wind-up to strike, recovery half way from strike to rest,
walk frames level with the stance (approved walk0-3 pixels unchanged, only their anchor x: anchors_a1.json). The hip centre is read from the
picture (rows 88-108 px above the floor of the 200 px frame). Usage: anchor_a1.py <moves dir> [sid ...]   edits anchors.json there."""
import json, os, sys, numpy as np
from PIL import Image
D = sys.argv[1]; A = json.load(open(f'{D}/anchors.json')); B = json.load(open('/mnt/project-files/art-study/fighters/roster/moves/anchors.json'))
OLD = '/mnt/project-files/art-study/fighters/roster/moves'; ROWS = (88, 108)
# a turned (airborne) rising kick has no hip row to read: its rest side counts as the strike
TURNED = {('grid', 'riseHit'), ('constellation', 'riseHit'), ('wave', 'riseHit'), ('howl', 'riseHit')}
F = lambda s: 'nocturne' if s == 'swirl' else s
def path(s, p, h=200): q = f'{D}/{F(s)}_{p}_{h}.png'; return q if os.path.exists(q) else f'{OLD}/{F(s)}_{p}_{h}.png'
def hip(s, p):
    a = np.asarray(Image.open(path(s, p)))[:, :, 3] > 128; an = A[s].get(p) or B[s][p]; y = an['200']['ay']; return float(np.median(np.nonzero(a[max(0, y - ROWS[1]):y - ROWS[0]])[1]))
def off(s, p): an = A[s].get(p) or B[s][p]; return hip(s, p) - an['200']['ax']
SW = {'heavySwing': ('heavyWind', 'heavyHit'), 'sweepSwing': ('sweepWind', 'sweepHit'), 'specSwing': ('specWind', 'specHit'), 'riseSwing': ('riseWind', 'riseHit'), 'backSwing': ('backWind', 'backHit'),
      'lightRec': ('lightHit', 'stance'), 'heavyRec': ('heavyHit', 'stance'), 'sweepRec': ('sweepHit', 'crouch'), 'specRec': ('specHit', 'stance'), 'riseRec': ('riseHit', 'stance'), 'backRec': ('backHit', 'stance'),
      'idle1': ('stance', 'stance'), 'jumpTop': ('jumpUp', 'jumpDown'), 'land': ('jumpDown', 'stance'), 'hitRec': ('hit', 'stance'), 'guardIn': ('stance', 'block')}
ov = json.load(open(f'{D}/anchors_a1.json')) if os.path.exists(f'{D}/anchors_a1.json') else {}
for s in sys.argv[2:] or [k for k in A if 'lightRec' in A[k]]:
    st = off(s, 'stance'); ref = {}; ov[s] = {}
    for p, (a, b) in SW.items():
        if p not in A[s]: continue
        u, v = [st if (s, q) in TURNED else off(s, q) for q in (a, b)]; ref[p] = (u + v) / 2
    # Pointelle's kicking hem hides her hip row, so her recovery stays over the stance
    if 'superRec' in A[s]: ref['superRec'] = st if s == 'dot' else (off(s, 'superHit2' if 'superHit2' in A[s] else 'superHit') + st) / 2
    for i in range(8): ref[f'walk{i}'] = st
    was = {}
    for p, t in ref.items():
        was[p] = round(off(s, p)); ax = hip(s, p) - t
        if p in ('walk0', 'walk1', 'walk2', 'walk3'): ov[s][p] = {'200': {'ax': round(ax)}, '120': {'ax': round(ax * .6)}}
        else: A[s][p]['200']['ax'] = round(ax); A[s][p]['120']['ax'] = round(ax * .6)
    print(s, 'hip offset px (200 px body), before > after:', ', '.join(f'{p} {was[p]}>{ref[p]:.0f}' for p in ref))
json.dump(A, open(f'{D}/anchors.json', 'w'), indent=1); json.dump(ov, open(f'{D}/anchors_a1.json', 'w'), indent=1)
