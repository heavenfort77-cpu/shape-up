# review files for Gemini: one reel per fighter (4 names dry, then the same over the fight music) and the level table
import sys, os, json, subprocess, numpy as np, soundfile as sf, librosa
from lines import *
P, O, M = sys.argv[1:4]; SR = 48000; os.makedirs(O, exist_ok=True); mix = librosa.load(M, sr=SR, mono=True)[0]
def save(n, x): sf.write(O + '/_.wav', x, SR); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', O + '/_.wav', '-c:a', 'libmp3lame', '-b:a', '160k', f'{O}/{n}.mp3'], check=True); os.remove(O + '/_.wav')
for f in FIGHTERS:
    c = [sf.read(f'{P}/clips/{f}_{s}.wav')[0] for s in SLOTS]; a = np.zeros(SR * 10); b = mix[SR * 24:SR * 36].copy()
    for i, x in enumerate(c): a[int((.4 + 2.4 * i) * SR):][:len(x)] += x; b[int((1 + 2.7 * i) * SR):][:len(x)] += x
    save(FIGHTERS[f]['name'].lower() + '_names_only', a); save(FIGHTERS[f]['name'].lower() + '_over_fight', b)
