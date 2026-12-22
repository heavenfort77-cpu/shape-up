"""Audio band + loop check (batch A1). PASS/FAIL lines only.
Gameplay sounds need a 1-4 kHz layer at or above -20 dB of their total energy (laptop speakers);
the menu loop seam jump must be no bigger than the loop's own 99.9th-percentile sample step."""
import sys, glob, os, wave, numpy as np
D = os.path.join(os.path.dirname(__file__), '..', 'reports', 'a1', 'wav'); fails = 0
GAMEPLAY = ['lightHit', 'specialTell', 'specialHit', 'block', 'defence', 'superTell', 'superHit', 'ko']
def load(p):
    w = wave.open(p); n = w.getnframes(); c = w.getnchannels(); sr = w.getframerate()
    x = np.frombuffer(w.readframes(n), np.int16).astype(float).reshape(-1, c) / 32767; return x, sr
SETS = ['swirl', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot']
for k in [f'{p}_{g}' for p in SETS for g in GAMEPLAY]:
    x, sr = load(f'{D}/{k}.wav'); s = np.abs(np.fft.rfft(x[:, 0])) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr)
    db = 10 * np.log10(s[(f >= 1000) & (f <= 4000)].sum() / s.sum())
    ok = db >= -20; fails += not ok; print(('PASS' if ok else 'FAIL'), f'band {k}: 1-4 kHz {db:.1f} dB of total')
# A2 (Gemini critic #1): hit vs block must differ by ear. v1 (code-made) met it with a sub-free block darker than the hit; the F2 sampled
# sets (Gemini-directed, 2026-12-22) make the block a dry brush/wood clack instead, so the test is the contrast itself: spectral centroids
# of the light hit and the block at least 1.3x apart, in either direction (the v1 'no sub, darker' form no longer describes the design)
def spec(k):
    x, sr = load(f'{D}/{k}.wav'); s = np.abs(np.fft.rfft(x[:, 0])) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr); return s, f
for p in SETS:
    s, f = spec(f'{p}_block'); cb = (s * f).sum() / s.sum()
    s, f = spec(f'{p}_lightHit'); cl = (s * f).sum() / s.sum()
    ok = max(cl, cb) >= 1.3 * min(cl, cb); fails += not ok; print(('PASS' if ok else 'FAIL'), f'{p} hit vs block: centroid light {cl:.0f} Hz vs block {cb:.0f} Hz ({max(cl, cb) / min(cl, cb):.2f}x)')
# A9 + F2: move sounds (all 7 painters, the heavy, low and sweep moves too): the same 1-4 kHz rule on every one, crouch included
MOVES = ['dash', 'backDash', 'crouch', 'airStart', 'airHit', 'land', 'throwStart', 'grab', 'break', 'toss', 'getUp', 'combo', 'motion',
  'heavyStart', 'heavyHit', 'lowHit', 'sweepStart', 'sweepHit']
for k in [f'{p}_{g}' for p in SETS for g in MOVES]:
    x, sr = load(f'{D}/{k}.wav'); s = np.abs(np.fft.rfft(x[:, 0])) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr)
    db = 10 * np.log10(s[(f >= 1000) & (f <= 4000)].sum() / s.sum())
    ok = db >= -20; fails += not ok; print(('PASS' if ok else 'FAIL'), f'band {k}: 1-4 kHz {db:.1f} dB of total')
# A11 (laptop measurement after Gemini pass 2): the toss must stay under the super hit on phone speakers too.
# Loudness = loudest 50 ms RMS after a filter: above 500 Hz (phone stand-in) and A-weighting (ear); toss <= super - 2 dB on both.
def shaped(x, sr, kind):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / sr)
    if kind == 'hp500': X = X * (f >= 500)
    else:
        f2 = f ** 2; ra = (12194 ** 2 * f2 ** 2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)); X = X * ra / 0.7943
    return np.fft.irfft(X, len(x))
def loud(x, sr):
    w = int(0.05 * sr); c = np.concatenate([[0], np.cumsum(x ** 2)]); return 10 * np.log10(max((c[w:] - c[:-w]).max() / w, 1e-12))
for p in SETS:
    t, sr = load(f'{D}/{p}_toss.wav'); u, _ = load(f'{D}/{p}_superHit.wav')
    for kind in ['hp500', 'A']:
        d = loud(shaped(t[:, 0], sr, kind), sr) - loud(shaped(u[:, 0], sr, kind), sr)
        ok = d <= -2; fails += not ok; print(('PASS' if ok else 'FAIL'), f'{p} toss vs super ({kind}): {d:+.1f} dB')
x, sr = load(f'{D}/menu_theme_loop.wav')
for ch in range(2):
    step = np.abs(np.diff(x[:, ch])); seam = abs(x[0, ch] - x[-1, ch]); lim = np.percentile(step, 99.9)
    ok = seam <= lim; fails += not ok; print(('PASS' if ok else 'FAIL'), f'loop seam ch{ch}: {seam:.4f} vs {lim:.4f}')
rms = 20 * np.log10(np.sqrt((x ** 2).mean())); print(f'INFO theme RMS {rms:.1f} dBFS')
print('AUDIO BAND: ' + (f'FAIL {fails}' if fails else 'PASS')); sys.exit(1 if fails else 0)
