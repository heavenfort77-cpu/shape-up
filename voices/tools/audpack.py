"""Audition pack: one MP3 per candidate voice (the name alone, then over the fighter's own fight). Usage: audpack.py <fighter> <clip dir> <mix> <out> <tags>"""
import sys, os, subprocess, soundfile as sf, numpy as np, librosa
from lines import *
f, D, M, O, T = sys.argv[1:6]; SR = 48000; os.makedirs(O, exist_ok=True); mix = librosa.load(M, sr=SR, mono=True)[0]
for i, t in enumerate(T.split(',')):
    x = sf.read(f'{D}/{t}.wav')[0]; a = np.zeros(SR * 6); a[int(.4 * SR):][:len(x)] += x; b = mix[SR * 27:SR * 30].copy(); m = int(.05 * SR); b[:m] *= np.linspace(0, 1, m); b[-m:] *= np.linspace(1, 0, m); a[int(2.6 * SR):][:len(b)] += b; a[int(3.4 * SR):][:len(x)] += x
    n = f"{O}/{FIGHTERS[f]['name'].lower()}_voice_{'ABCDEFG'[i]}"; sf.write(n + '.wav', a, SR); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', n + '.wav', '-c:a', 'libmp3lame', '-b:a', '160k', n + '.mp3'], check=True); os.remove(n + '.wav'); print('ABCDEFG'[i], t)
