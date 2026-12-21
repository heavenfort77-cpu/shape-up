"""Laptop batch for the painted move frames: recordings.zip (rec/ + expect/) and manifest.json for render-moves.ps1.
Usage: python3 build_moves_bundle.py <outdir> <fid>...  Fails if any of the 8 poses of a fighter is missing."""
import json, os, sys, zipfile
POSES = os.environ.get('POSES', 'stance lightWind lightHit specWind specHit def superWind superHit').split()
out, fids = sys.argv[1], sys.argv[2:]
os.makedirs(out, exist_ok=True); jobs = []
with zipfile.ZipFile(f'{out}/recordings.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in fids:
        for p in POSES:
            r, e = f'mvb/{f}/rec/{f}_{p}.json', f'mvb/{f}/expect/{f}_{p}.txt'
            if not (os.path.exists(r) and os.path.exists(e)): raise SystemExit(f'MISSING {f} {p}')
            z.write(r, f'rec/{f}_{p}.json'); z.write(e, f'expect/{f}_{p}.txt')
            jobs.append({'recording': f'rec/{f}_{p}.json', 'out': f'out/transparent/{f}_{p}.png', 'mode': 'transparent'})
json.dump({'format': 'pigment-studio-batch-v1', 'jobs': jobs}, open(f'{out}/manifest.json', 'w'), indent=1)
print('BUNDLE', len(jobs), 'jobs', out)
