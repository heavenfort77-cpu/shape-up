"""Review files for Gemini: the four names alone, then the same four over the fighter's own fight mix. Usage: reel.py <pack dir with clips/> <out> <dir of <name>_fight_mix.mp3> <ids>"""
import sys, os, subprocess, numpy as np, soundfile as sf, librosa
from lines import *
P, O, M, ids = sys.argv[1:5]; SR = 48000; os.makedirs(O, exist_ok=True)
def save(n, x): sf.write(O + '/_.wav', x, SR); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', O + '/_.wav', '-c:a', 'libmp3lame', '-b:a', '160k', f'{O}/{n}.mp3'], check=True); os.remove(O + '/_.wav')
for f in ids.split(','):
    n = FIGHTERS[f]['name'].lower(); mix = librosa.load(f'{M}/{n}_fight_mix.mp3', sr=SR, mono=True)[0]
    c = [sf.read(f'{P}/clips/{f}_{s}.wav')[0] for s in SLOTS]; a = np.zeros(SR * 10); b = mix[SR * 24:SR * 36].copy()
    for i, x in enumerate(c): a[int((.4 + 2.4 * i) * SR):][:len(x)] += x; b[int((1 + 2.7 * i) * SR):][:len(x)] += x
    save(n + '_v2_names_only', a); save(n + '_v2_over_fight', b); print(n, round(float(abs(b).max()), 2))
