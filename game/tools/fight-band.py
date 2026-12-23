"""F1 fight-music check on a fight-capture.js run. PASS/FAIL lines only.
Each hit must read above the music: in the octave (125 Hz-4 kHz) where the hit's own sound is strongest, the effects stem
in the 80 ms after the hit is at least HIT_DB above the music stem (median) and MIN_DB (worst). Mix peak under 0.89 (soft clip).
Music level: long-term RMS of the music stem 6-16 dB under the effects stem's hit windows."""
import sys, os, json, wave, numpy as np
D, PID = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'swirl'); fails = 0
HIT_DB, MIN_DB = 9.0, 3.0
def say(ok, m):
    global fails; print(('PASS ' if ok else 'FAIL ') + m); fails += 0 if ok else 1
def rd(n):
    w = wave.open(os.path.join(D, f'fight_{PID}_{n}.wav')); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32767
    return x.reshape(-1, w.getnchannels()).mean(1), x, sr
def band(x, sr, lo=1000, hi=4000):
    X = np.fft.rfft(x * np.hanning(len(x))); f = np.fft.rfftfreq(len(x), 1 / sr); return float(np.sum(np.abs(X[(f >= lo) & (f <= hi)]) ** 2)) + 1e-12
mu, _, sr = rd('music'); fx, _, _ = rd('fx'); _, mix, _ = rd('mix')
hits = json.load(open(os.path.join(D, f'fight_{PID}_hits.json')))
# each hit is judged in the octave band where its own sound is strongest (125 Hz-4 kHz): effects stem over music stem there
OCT = [125, 250, 500, 1000, 2000, 4000]
def octs(x):
    X = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr)
    return np.array([np.sum(X[(f >= c / 1.414) & (f < c * 1.414)]) + 1e-12 for c in OCT])
d, blk = [], []
for t, mv, bl in hits:
    i = int(t * sr) + int(0.004 * sr); j = i + int(0.08 * sr)
    if j > len(mu): continue
    a, b = octs(fx[i:j]), octs(mu[i:j]); k = int(np.argmax(a)); v = 10 * np.log10(a[k] / b[k]); d.append(v)
    if bl: blk.append(v)
d = np.array(d)
say(np.median(d) >= HIT_DB, f'hits over music in their own octave: median {np.median(d):.1f} dB (need {HIT_DB}) over {len(d)} hits')
say(d.min() >= MIN_DB, f'hits over music in their own octave: worst {d.min():.1f} dB (need {MIN_DB}), 10th pct {np.percentile(d, 10):.1f}; blocks median {np.median(blk) if blk else 0:.1f}')
pk = np.abs(mix).max(); say(pk <= 0.89, f'mix peak {pk:.3f}')
rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
hw = np.concatenate([fx[int(t * sr):int(t * sr) + int(0.15 * sr)] for t, _, _ in hits if int(t * sr) + int(0.15 * sr) < len(fx)])
gap = rms(hw) - rms(mu[int(2 * sr):])
say(6 <= gap <= 16, f'music RMS {rms(mu[int(2*sr):]):.1f} dBFS, hit windows {rms(hw):.1f} dBFS: gap {gap:.1f} dB (6-16)')
# bar-by-bar music level (does the build-up read?): RMS of each 6.7 s block
blk = int(6.67 * sr); print('info music RMS per 6.7 s:', ' '.join(f'{rms(mu[k:k+blk]):.1f}' for k in range(0, len(mu) - blk + 1, blk)))
print('FIGHT BAND: ' + ('FAIL %d' % fails if fails else 'PASS'))
