"""Gilda's super (Gemini, pack 1: the "f" of "Life" is cut). Takes of "Tree of Life! Kneel!" keep the whole "f"; the second shout is cut off in the gap and the "f" is lifted to be heard."""
import sys, os, json, glob, soundfile as sf, numpy as np
from finish import *
from scipy.ndimage import uniform_filter1d
from shoutgate import score as sg
D, O, M = sys.argv[1:4]; mix = librosa.load(M, sr=SR, mono=True)[0]; best = None
# lift of the last consonant in dB
LIFT = 13
for p in sorted(glob.glob(D + '/*kneel*.wav')):
    w, sr = sf.read(p); n = int(.01 * sr); L = lambda x: np.array([20 * np.log10(np.sqrt((x[i:i + n] ** 2).mean()) + 1e-6) for i in range(0, len(x) - n, n)])
    a, b = L(w), L(sosfilt(butter(4, 1800, 'high', fs=sr, output='sos'), w)); lo, hi = int(len(a) * .35), int(len(a) * .8); g = lo + int(np.argmin(uniform_filter1d(a, 6)[lo:hi]))
    fr = [i for i in range(g - 45, g) if b[i] > a.max() - 45 and a[i] - b[i] < 4]
    if len(fr) < 12: continue
    # one run of "f" up to 170 ms, faded in and out, no hole before the gap
    s = fr[0]; e = min(fr[-1], s + 17); y = w[:e * n].copy(); m = np.ones(len(y)); r = int(.03 * sr); m[s * n:] = 10 ** (LIFT / 20); m[max(0, s * n - r):s * n] = np.linspace(1, 10 ** (LIFT / 20), min(r, s * n)); y *= m; y[-int(.04 * sr):] *= np.linspace(1, 0, int(.04 * sr))
    x = finish(y, sr, 'mosaic', 'sup'); h = hear(x, SR); ok = words(h[0]) == words('Tree of Life'); hits, mh = over_mix(x, mix, 'Tree of Life!') if ok else (0, []); q = sg(x)
    print(os.path.basename(p)[-7:-4], h, hits, mh, 'f', len(fr) * 10, 'dur', round(len(x) / SR, 2), 'speech', round(len(y) / sr, 2), q, flush=True)
    c = (hits, h[1] * 4 + min(q['shout'], 18) * .15)
    if ok and (best is None or c > best[0]): best = (c, x, dict(key='mosaic_sup', line='Tree of Life!', take=os.path.basename(p), takes_clear='', clean=h[0], ok=ok, hits=hits, mix_heard=mh, dur=round(len(x) / SR, 2), speech=round(len(y) / sr, 2), rms50=round(float(loud(x)), 1), peak=round(float(np.abs(x).max()), 2), **q))
os.makedirs(O + '/clips', exist_ok=True); sf.write(O + '/clips/mosaic_sup.wav', best[1], SR, subtype='PCM_16'); json.dump(best[2], open(O + '/clips/mosaic_sup.json', 'w')); print(best[2])
