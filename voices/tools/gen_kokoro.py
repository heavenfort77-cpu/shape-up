import sys, os, numpy as np, torch, soundfile as sf
from kokoro import KPipeline
from lines import *
out, ids = sys.argv[1], sys.argv[2].split(','); os.makedirs(out, exist_ok=True)
pipes = {}
for f in ids:
    F = FIGHTERS[f]; lead = max(F['kokoro'], key=F['kokoro'].get)[0]
    p = pipes.setdefault(lead, KPipeline(lang_code=lead, repo_id='hexgrad/Kokoro-82M'))
    # a blend of stock voices makes a voice of its own; bundling the short lines avoids Kokoro's weakness on short text
    v = sum(p.load_single_voice(k) * w for k, w in F['kokoro'].items())
    a = np.concatenate([np.asarray(r.audio) for r in p(F['ref'] + ' ' + ' '.join(F['lines']), voice=v, speed=F['speed'])])
    sf.write(f'{out}/{f}_kokoro_ref0.wav', a, 24000); print(f, 'kokoro', round(len(a) / 24000, 2), flush=True)
