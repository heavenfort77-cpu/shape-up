# Ending/defeat mix as the game plays it (music bus x dips + narrator) and the narrator clearance (speech band 300 Hz-4 kHz, words only).
# Usage: python3 endmix.py <render dir> <narrator-ending wav (mono 48k)> <narrator-ending json> <out dir> [dip] [name dip]
import sys, json, wave, numpy as np
from scipy.signal import butter, sosfilt, lfilter
R, NW, NJ, OUT = sys.argv[1:5]; DIP = float(sys.argv[5]) if len(sys.argv) > 5 else 0.35; NDIP = float(sys.argv[6]) if len(sys.argv) > 6 else 0.6
MUS, SFX, END_LV, DEF_LV, sr = 0.55, 0.9, 1.0, 0.4, 48000
BPM = {'swirl': 144, 'grid': 152, 'constellation': 150, 'mosaic': 134, 'wave': 142, 'howl': 136, 'dot': 148}
def rd(p):
    w = wave.open(p); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768; return x.reshape(-1, w.getnchannels())
nar = rd(NW)[:, 0]; m = json.load(open(NJ)); CL = {k: nar[s:s + n] for k, c, s, n in m['s']}
def words(k): x = CL[k]; return np.nonzero(np.abs(x) > 0.05)[0][-1] + int(0.15 * sr)
bp = butter(4, [300, 4000], 'bandpass', fs=sr, output='sos'); worst = []
def mix(name, music, lv, lines):
    g = np.full(len(music), lv); v = np.zeros(len(music))
    for t, k, d in lines:
        t0 = int(t * sr); n = min(len(CL[k]), len(music) - t0); g[t0:t0 + min(words(k), n)] = lv * d; v[t0:t0 + n] += CL[k][:n]
    a = 1 - np.exp(-1 / (0.06 * sr)); g = lfilter([a], [1, a - 1], g, zi=[lv * (1 - a)])[0]
    mm = music * (g * MUS)[:, None]; o = mm + (v * SFX)[:, None] * 0.707
    fm, fv = sosfilt(bp, mm.mean(1)), sosfilt(bp, v * SFX * 0.707); fr = 2400; res = []
    for t, k, d in lines:
        t0 = int(t * sr); L = min(words(k), len(music) - t0); fv_ = [np.sqrt((fv[i:i + fr] ** 2).mean()) for i in range(t0, t0 + L - fr, fr)]; top = max(fv_)
        snr = [20 * np.log10(fv_[j] / (np.sqrt((fm[i:i + fr] ** 2).mean()) + 1e-9)) for j, i in enumerate(range(t0, t0 + L - fr, fr)) if fv_[j] > top * 0.1]
        res.append(f'{k} {np.median(snr):.1f}/{np.percentile(snr, 10):.1f}'); worst.append((np.median(snr), np.percentile(snr, 10), name, k))
    print(f'{name:13s} peak {np.abs(o).max():.2f} | ' + ' | '.join(res))
    w = wave.open(f'{OUT}/{name}_with_narrator.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(o / max(0.5, np.abs(o).max()) * 0.89, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
for id, bpm in BPM.items():
    b = 60 / bpm; mix('ending-' + id, rd(f'{R}/ending-{id}.wav'), END_LV, [(2 * b, 'e_over', DIP), (10 * b, 'e_hand', DIP), (21 * b, 'e_left', DIP), (36 * b, 'n_' + id, NDIP)])
go = rd(f'{R}/gameover.wav'); go = np.concatenate([go, np.zeros((int(1.5 * sr), 1))]); go = np.repeat(go, 2, 1)
mix('gameover', go, DEF_LV, [(0.6, 'd_lose', DIP)])
print('worst median %.1f (%s %s), worst p10 %.1f' % (min(worst)[0], min(worst)[2], min(worst)[3], min(w[1] for w in worst)))
