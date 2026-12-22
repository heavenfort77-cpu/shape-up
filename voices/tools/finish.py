"""Pick, shape and pack. Usage: finish.py <takes dir> <out dir> [fight mix.mp3]
pick: one voice source per fighter (never mixed inside a fighter), best take per line. shape: one light effect per art style. pack: MP3 + map in the kit format of audio.js decodeKit()."""
import sys, os, json, glob, subprocess, hashlib, itertools, numpy as np, soundfile as sf, librosa
from scipy.signal import butter, sosfilt, fftconvolve
from lines import *
from judge import hear, words, trim, effort
SR = 48000
# level: loudest 50 ms of every shout in dBFS RMS (audio thread: -24 to -21 short term, never above the super hit); super a little louder; peak ceiling
LEVEL = dict(sp1=-19.5, sp2=-19.5, sp3=-19.5, sup=-18.5); PEAK = .72
# presence lift 1.8-4.5 kHz in dB, so the words read on laptop speakers
PRES = 3.5
# effect amount: 1 = as designed, 0 = dry
FX = 1.0
def band(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def pad(x, s): return np.concatenate([x, np.zeros(int(s * SR))])
def env(x, a=.004, r=.06):
    e = np.abs(x); o = np.zeros_like(e); v = 0.; ka, kr = np.exp(-1 / (a * SR)), np.exp(-1 / (r * SR))
    for i, y in enumerate(e): k = ka if y > v else kr; v = k * v + (1 - k) * y; o[i] = v
    return o
def comp(x, th=-20, ratio=3.):
    g = 20 * np.log10(env(x) + 1e-6); th += 20 * np.log10(np.abs(x).max()); return x * 10 ** (-np.maximum(0, g - th) * (1 - 1 / ratio) / 20)
def room(x, s, dark, seed): # short decaying noise tail
    n = int(s * SR); r = np.random.default_rng(seed).standard_normal(n) * np.exp(-6.9 * np.arange(n) / n); r = hp(lp(r, dark), 250); r /= np.sqrt((r ** 2).sum()); return fftconvolve(x, r)[:len(x)]
def dly(x, s): n = int(s * SR); return np.concatenate([np.zeros(n), x])[:len(x)]
def vary(x, d): i = np.arange(len(x)) - d * SR; return np.interp(i, np.arange(len(x)), x, left=0, right=0)
def swirl(x): # two voices circle the main one, like a turning brush
    x = pad(x, .22); t = np.arange(len(x)) / SR; w = vary(x, .014 + .005 * np.sin(2 * np.pi * 1.6 * t)) + vary(x, .021 + .006 * np.sin(2 * np.pi * 1.6 * t + 2.1)); return x + FX * (.22 * w + .16 * room(x, .35, 5000, 1))
def grid(x): # no tail at all: the word stops dead
    n = int(.012 * SR); x = x.copy(); x[-n:] *= np.linspace(1, 0, n); return pad(x, .01)
def constellation(x): # three hard points of echo, each smaller
    x = pad(x, .26); return x + FX * sum(g * hp(dly(x, d), 700) for d, g in ((.075, .2), (.15, .13), (.225, .08)))
def mosaic(x): # a gold hall
    x = pad(x, .45); return x + FX * .3 * room(x, .75, 6500, 2)
def wave(x): # foam follows the voice and breaks after it
    x = pad(x, .3); e = lp(dly(env(x, .02, .16), .05), 12, 1); n = band(np.random.default_rng(3).standard_normal(len(x)), 1800, 7000); return x + FX * (.2 * e * n / n.std() + .12 * room(x, .4, 5000, 4))
def howl(x): # the pitch bends like the bands, more towards the end
    x = pad(x, .35); t = np.arange(len(x)) / SR; d = .0011 * FX * np.clip(t / .5, 0, 1); y = vary(x, d * (1 + np.sin(2 * np.pi * 5.2 * t))); return y + FX * .2 * room(y, .55, 3500, 5)
def dot(x): # the end scatters into a few small dots
    n = len(x); x = pad(x, .3); g = int(.028 * SR); w = np.hanning(g); y = x.copy()
    for k in range(4):
        s = max(0, n - int((.16 - .02 * k) * SR)); p = n + int((.02 + .062 * k) * SR); y[p:p + g] += FX * (.34 * .7 ** k) * x[s:s + g] * w
    return y
STYLE = dict(swirl=swirl, grid=grid, constellation=constellation, mosaic=mosaic, wave=wave, howl=howl, dot=dot)
def loud(x): n = int(.05 * SR); c = np.cumsum(np.concatenate([[0], x ** 2])); return 10 * np.log10(((c[n:] - c[:-n]) / n).max() + 1e-12)
def finish(w, sr, f, sl):
    x = librosa.resample(trim(w, sr).astype(np.float64), orig_sr=sr, target_sr=SR); x = hp(x / np.abs(x).max(), 120)
    x = comp(x); x = x + (10 ** (PRES / 20) - 1) * band(x, 1800, 4500, 1); x = STYLE[f](x); m = int(.03 * SR)
    if f != 'grid': x[-m:] *= np.linspace(1, 0, m)
    x *= 10 ** ((LEVEL[sl] - loud(x)) / 20); p = np.abs(x).max()
    if p > PEAK: x = np.where(np.abs(x) > PEAK * .7, np.sign(x) * (PEAK * .7 + PEAK * .3 * np.tanh((np.abs(x) - PEAK * .7) / (PEAK * .3))), x)
    return x
def score(r):
    # shout strength first (1-4 kHz against the low band), then same voice, then how sure the listener is
    return r['tilt'] * .5 + (r['sim'] - .8) * 20 + r['lp'] * 3
def pick(rows):
    out = {}
    for f in FIGHTERS:
        best = None
        for src in sorted({r['src'] for r in rows if r['f'] == f}):
            sel = {}
            for sl in SLOTS:
                c = [r for r in rows if r['f'] == f and r['src'] == src and r['slot'] == sl and r['ok'] and MIN_S[sl] <= r['dur'] <= MAX_S[sl]]
                if c: sel[sl] = sorted(c, key=score, reverse=True)
            tot = (len(sel), sum(score(v[0]) for v in sel.values()) / max(1, len(sel)))
            print(f, src, 'lines', tot[0], 'score', round(tot[1], 2), 'tilt', [v[0]['tilt'] for v in sel.values()], 'f0', [v[0]['f0'] for v in sel.values()])
            if best is None or tot > best[0]: best = (tot, src, sel)
        out[f] = best
    return out
if __name__ == '__main__':
    D, O = sys.argv[1], sys.argv[2]; os.makedirs(O + '/clips', exist_ok=True)
    rows = sum((json.load(open(p)) for p in glob.glob(D + '/*/*/judge.json')), []); P = pick(rows); clips, rep = {}, []
    mix = librosa.load(sys.argv[3], sr=SR, mono=True)[0] if len(sys.argv) > 3 else None
    for f, b in P.items():
        if not b: continue
        tot, src, sel = b
        for sl in SLOTS:
            t = FIGHTERS[f]['lines'][SLOTS.index(sl)]
            if sl not in sel: rep.append(dict(key=f'{f}_{sl}', line=t, FAIL='no clear take')); continue
            for r in sel[sl][:5]: # first take that is still clear after shaping AND over the busiest part of the fight mix, on a laptop speaker (nothing under 250 Hz)
                w, sr = sf.read(f"{D}/{f}/{r['src']}/{r['file']}"); x = finish(w, sr, f, sl); h = hear(x, SR)[0]; ok = ''.join(words(h)) == ''.join(words(t)); hits = n = 0; heard = []
                if mix is not None and ok:
                    for at in (14., 27., 41.):
                        b = mix[int(at * SR):int(at * SR) + len(x) + SR].copy(); b[int(.5 * SR):int(.5 * SR) + len(x)] += x[:len(b) - int(.5 * SR)]; q = hear(hp(b, 250, 4), SR)[0]; heard.append(q); hits += ''.join(words(t)) in ''.join(words(q)); n += 1
                c = dict(key=f'{f}_{sl}', line=t, take=r['file'], voice=r['src'], clean=h, ok=ok, in_mix=f'{hits}/{n}', mix_heard=heard, dur=round(len(x) / SR, 2), rms50=round(loud(x), 1), peak=round(float(np.abs(x).max()), 2), tilt=r['tilt'], sim=r['sim'])
                if sl not in clips.get(f, {}) or (ok, hits) > clips[f][sl][2]: clips.setdefault(f, {})[sl] = (x, c, (ok, hits))
                if ok and hits == n: break
            rep.append(clips[f][sl][1])
    MARK, GAP = int(.1 * SR), int(.2 * SR); t = MARK + GAP; m, parts = [], []
    for f in FIGHTERS:
        for sl in SLOTS:
            if sl in clips.get(f, {}): x = clips[f][sl][0]; sf.write(f'{O}/clips/{f}_{sl}.wav', x, SR, subtype='PCM_16'); m.append([f'{f}_{sl}', 1, t, len(x)]); parts.append((t, x)); t += len(x) + GAP
    b = np.zeros((t, 2), np.float32); b[MARK] = .9
    for s, x in parts: b[s:s + len(x)] = x[:, None]
    sf.write(O + '/_k.wav', b, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', O + '/_k.wav', '-c:a', 'libmp3lame', '-b:a', '96k', '-joint_stereo', '1', O + '/audio-voices.mp3'], check=True); os.remove(O + '/_k.wav')
    json.dump({'sr': SR, 'mark': MARK, 's': m}, open(O + '/audio-voices.json', 'w'), separators=(',', ':')); json.dump(rep, open(O + '/report.json', 'w'), indent=1)
    for r in rep: print(r.get('FAIL') or ('PASS' if r['ok'] and r['in_mix'] == '3/3' else 'CHECK'), {k: v for k, v in r.items() if k not in ('ok', 'take')})
    for n in ('audio-voices.mp3', 'audio-voices.json'): print(n, os.path.getsize(f'{O}/{n}'), hashlib.sha256(open(f'{O}/{n}', 'rb').read()).hexdigest())
