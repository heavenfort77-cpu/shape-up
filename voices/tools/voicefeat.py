"""Voice features for the shout gate: effort, adult vocal tract, pauses inside the name."""
import numpy as np, librosa, scipy.signal as ss
def dip(w, sr):
    # longest stretch more than 25 dB under the loud part of the clip, in ms (5 ms steps). Gemini 12-26: heard a "dead gap" at 135 (Blue Block) and a "halting pause" at 130 (Parasol Drop); the clips it approved go up to 75 (Thousand Dots)
    w = librosa.resample(np.asarray(w, float), orig_sr=sr, target_sr=24000); e = np.sqrt(np.array([np.mean(w[i:i + 480] ** 2) for i in range(0, len(w) - 480, 120)]) + 1e-12); on = np.flatnonzero(e > (t := np.percentile(e, 95) * 10 ** (-25 / 20))); m = c = 0
    for v in e[on[0]:on[-1]]: c = c + 1 if v <= t else 0; m = max(m, c)
    return m * 5
def feats(w, sr):
    w = librosa.resample(np.asarray(w, float), orig_sr=sr, target_sr=16000); sr = 16000; w = w / np.abs(w).max(); hop = 160
    r = 20 * np.log10(librosa.feature.rms(y=w, frame_length=400, hop_length=hop)[0] + 1e-6); r -= r.max()
    on = np.where(r > -30)[0]; r0 = r[on[0]:on[-1] + 1]
    # longest quiet stretch inside the name, 10 ms steps
    q = m = 0
    for v in r0: q = q + 1 if v < -22 else 0; m = max(m, q)
    f0, v, _ = librosa.pyin(w, fmin=70, fmax=900, sr=sr, frame_length=1024, hop_length=hop); n = min(len(f0), len(r)); vo = np.where(~np.isnan(f0[:n]) & (r[:n] > -15))[0]
    F = []; H = []; T = []
    pre = np.append(w[0], w[1:] - .97 * w[:-1])
    for i in vo:
        c = i * hop; s = pre[max(0, c - 200):c + 200]; z = w[max(0, c - 400):c + 400]
        if len(s) < 400 or len(z) < 800: continue
        a = librosa.lpc(s * np.hamming(400), order=18); ro = np.roots(a); ro = ro[ro.imag > 0]; fr = np.angle(ro) * sr / 2 / np.pi; bw = -np.log(np.abs(ro)) * sr / np.pi
        fr = np.sort(fr[(bw < 500) & (fr > 200) & (fr < 6500)])
        if len(fr) >= 4: F.append(fr[:4])
        P = 20 * np.log10(np.abs(np.fft.rfft(z * np.hanning(800), 8192)) + 1e-9); g = lambda f: P[int((f - 25) * 8192 / sr):int((f + 25) * 8192 / sr) + 1].max()
        H.append(g(f0[i]) - g(2 * f0[i])); T.append(librosa.power_to_db(np.array([1.]))[0])
    F = np.array(F) if F else np.zeros((1, 4)); S = np.abs(np.fft.rfft(w)) ** 2; fq = np.fft.rfftfreq(len(w), 1 / sr); b = lambda l, h: S[(fq > l) & (fq < h)].sum()
    # vocal tract length from formants 3 and 4 (closed tube): adults about 14 cm and up, children under 13
    f3, f4 = np.median(F[:, 2]), np.median(F[:, 3]); vtl = np.mean([5 * 35000 / 4 / max(f3, 1), 7 * 35000 / 4 / max(f4, 1)])
    return dict(gap=m * 10, dur=round(len(r0) / 100, 2), f0=round(float(np.nanmedian(f0[vo]))) if len(vo) else 0, f0hi=round(float(np.nanpercentile(f0[vo], 90))) if len(vo) else 0, voiced=round(len(vo) / len(r0), 2), h1h2=round(float(np.median(H)), 1) if H else 0,
        tilt=round(float(10 * np.log10(b(1000, 4000) / b(80, 1000))), 1), t2=round(float(10 * np.log10(b(2000, 5000) / b(80, 2000))), 1), vtl=round(float(vtl), 1))
