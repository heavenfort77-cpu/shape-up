"""Scores base voices with the shout gate and keeps the best three per fighter as <fighter>_pickN.wav. Usage: pick2.py <dir>"""
import sys, glob, os, json, shutil, librosa
from shoutgate import score
from voicefeat import feats
D = sys.argv[1]; R = []
for p in sorted(glob.glob(D + '/*_ref.wav')):
    y, sr = librosa.load(p, sr=48000); n = len(y) // 3
    q = [score(y[i * n:(i + 1) * n]) for i in range(3)]; v = feats(y, sr); f, tag = os.path.basename(p)[:-8].split('_')
    r = dict(f=f, tag=tag, shout=min(x['shout'] for x in q), adult=min(x['adult'] for x in q), f0=v['f0'], vtl=v['vtl'], dur=v['dur'])
    r['score'] = round(min(r['shout'], 16) + 1.2 * min(0, r['adult'] + 6) - max(0, r['f0'] - 330) / 12, 1); R.append(r); print(r, flush=True)
json.dump(R, open(D + '/refs.json', 'w'), indent=0)
for f in {r['f'] for r in R}:
    for i, r in enumerate(sorted((r for r in R if r['f'] == f), key=lambda r: -r['score'])[:3]): shutil.copy(f"{D}/{f}_{r['tag']}_ref.wav", f'{D}/{f}_pick{i}.wav'); print('PICK', f, i, r)
