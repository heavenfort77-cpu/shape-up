"""Painted move frames: per pose, Stage 0 line drawing (same method as the approved sprite) and ONE Pigment recording
(every paint stage, drying between them; transparent render). Writes mvb/<fid>/rec/<fid>_<pose>.json, expect/, previews.
Usage: python3 make_moves_paint.py <fid> [poses...]"""
import json, os, sys, subprocess
POSES = ['stance', 'lightWind', 'lightHit', 'specWind', 'specHit', 'def', 'superWind', 'superHit']
fid = sys.argv[1]; poses = sys.argv[2:] or POSES
import paint_nocturne as pn, paint_nocturne_r4 as r4, paint_fighter as pf, paint_styles as ps
pn.MIX = r4.MIX = pf.MIX = ps.MIX
out = f'mvb/{fid}'; os.makedirs(f'{out}/rec', exist_ok=True); os.makedirs(f'{out}/expect', exist_ok=True)
for p in poses:
    d = f'mv/{fid}/{p}'; sdir = f'{d}/s'; os.makedirs(sdir, exist_ok=True)
    j, body, face = f'{d}/body/joints_three_quarter.json', f'{d}/body/sketch_three_quarter.png', f'{d}/face/sketch_three_quarter.png'
    if fid == 'nocturne': cmd = [sys.executable, 'stage0_nocturne.py', j, sdir, body, face]
    else: cmd = [sys.executable, 'stage0_fighter.py', fid, j, sdir, body, face]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: raise SystemExit(f'stage0 {fid} {p} failed: {r.stderr[-400:]}')
    # same seeds for every pose, so the same parts get the same brush pattern from frame to frame
    r4.R.seed(r4.SEED); pf.R.seed(pf.SEED)
    pn.MEDIUM = ps.MEDIUM[fid]
    strokes = r4.paint(f'{d}/ps', sdir)[0] if fid == 'nocturne' else pf.paint(fid, f'{d}/ps', sdir)
    rec = {'format': 'pigment-studio-recording-v3', 'canvas_width': pn.W, 'canvas_height': pn.H,
           'lighting': pn.lighting(), 'events': pn.events_for(strokes)}
    json.dump(rec, open(f'{out}/rec/{fid}_{p}.json', 'w'))
    pn.write_expect(strokes, 99, f'{out}/expect/{fid}_{p}.txt'); pn.preview(strokes, f'{out}/preview_{p}.png')
    print(fid, p, 'strokes', len(strokes), flush=True)
