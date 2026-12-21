"""Union of the bounds of all 8 move poses of a fighter -> mv/<fid>/cam.json (one camera for every frame).
Usage: python3 cam_fit_moves.py <fid>"""
import os, sys, json
fid = sys.argv[1]; sys.argv = sys.argv[:1]
import swirl_fighter as sf
POSES = ['stance', 'lightWind', 'lightHit', 'specWind', 'specHit', 'def', 'superWind', 'superHit']
lo, hi = [1e9] * 3, [-1e9] * 3
for p in POSES:
    os.environ['POSE'] = f'style:{fid}:{p}'; os.environ['FACE_ONLY'] = '1'
    sf.build('girl.glb', paint=False); l, h = sf.bounds()
    lo = [min(a, b) for a, b in zip(lo, l)]; hi = [max(a, b) for a, b in zip(hi, h)]
    print(p, [round(x, 3) for x in l], [round(x, 3) for x in h], flush=True)
os.makedirs(f'mv/{fid}', exist_ok=True); json.dump({'lo': lo, 'hi': hi}, open(f'mv/{fid}/cam.json', 'w'))
print('cam', [round(x, 3) for x in lo], [round(x, 3) for x in hi])
