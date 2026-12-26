"""Pick, shape and pack. Usage: finish.py shape <takes dir> <out dir> <fight mix.mp3> <ids> ; finish.py pack <out dir>
pick: the fighter's one voice (VOICE), best take per name that is still clear after shaping and over the fight mix. shape: one light effect per art style. pack: MP3 + map in the kit format of audio.js decodeKit()."""
import os; os.environ.setdefault('HF_HUB_OFFLINE', '1') if os.path.isdir(os.environ.get('HF_HOME', '')) else None
import sys, json, glob, subprocess, hashlib, itertools, numpy as np, soundfile as sf, librosa
from scipy.signal import butter, sosfilt, fftconvolve
from lines import *
from judge import hear, words, trim, effort
SR = 48000
# level: loudest 50 ms of every shout in dBFS RMS (audio thread: -24 to -21 short term, never above the super hit); super a little louder; peak ceiling
LEVEL = dict(sp1=-19.5, sp2=-19.5, sp3=-19.5, sup=-18.5, sp4=-19.5, sp5=-19.5, sp6=-19.5, su1=-18.5, su3=-18.5); PEAK = .72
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
def under(x, y, k=1.): # y is heard only where the voice x falls away, so an effect never covers a consonant
    v = env(x, .004, .05); return y * np.clip(1 - k * v / (v.max() * .25), 0, 1)
def constellation(x): # three hard points of echo, each smaller, placed after the word
    x = pad(x, .26); return x + FX * under(x, sum(g * hp(dly(x, d), 700) for d, g in ((.075, .2), (.15, .13), (.225, .08))))
def mosaic(x): # a gold hall
    x = pad(x, .45); return x + FX * .17 * room(x, .75, 4500, 2)
def wave(x): # the word crashes and a dark swell rolls out behind it. No bright hiss: any foam noise above 1.5 kHz turned "claw" into "cloth" (4 of 4 takes)
    x = pad(x, .42); e = lp(dly(env(x, .02, .12), .09), 9, 1); n = band(np.random.default_rng(3).standard_normal(len(x)), 180, 700); return x + FX * (.12 * under(x, e) * n / n.std() + .2 * under(x, room(x, .45, 2200, 4)))
def howl(x): # the pitch bends like the bands, more towards the end
    x = pad(x, .35); t = np.arange(len(x)) / SR; d = .0003 * FX * np.clip(t / .5, 0, 1); y = vary(x, d * (1 + np.sin(2 * np.pi * 5.2 * t))); return y + FX * .28 * under(y, room(y, .55, 3500, 5))
def dot(x): # the end scatters into a few small dots
    n = len(x); x = pad(x, .3); g = int(.028 * SR); w = np.hanning(g); y = x.copy()
    for k in range(4):
        s = max(0, n - int((.16 - .02 * k) * SR)); p = n + int((.02 + .062 * k) * SR); y[p:p + g] += FX * (.34 * .7 ** k) * x[s:s + g] * w
    return y
# no pitch shift as a cure for a young voice (Gemini, pack 2a: Namiko at 0.84 and Wail at 0.78 were heard as "tape-slowed"). Only Quadra keeps the 0.86 that Gemini approved, so the redone clip matches the other three
SIZE = dict(grid=.86)
assert all(f == 'grid' or abs(k - 1) < .001 for f, k in SIZE.items()), 'pitch shift is not allowed'
# Gilda warmer and drier (Gemini, pack 1): less 1.8 to 4.5 kHz lift, some 180 to 450 Hz body
PRES_F = dict(mosaic=1.0); WARM = dict(mosaic=.35)
STYLE = dict(swirl=swirl, grid=grid, constellation=constellation, mosaic=mosaic, wave=wave, howl=howl, dot=dot)
def loud(x): n = int(.05 * SR); c = np.cumsum(np.concatenate([[0], x ** 2])); return 10 * np.log10(((c[n:] - c[:-n]) / n).max() + 1e-12)
def tempo(x, k):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'atempo={k:.4f}', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), stdout=subprocess.PIPE, check=True); return np.frombuffer(p.stdout, np.float32).astype(np.float64)
def trim2(w, sr):
    # like trim(), but a quiet last consonant stays (the "f" of "Life" was cut in pack 1)
    e = librosa.feature.rms(y=w, frame_length=512, hop_length=128)[0]; a = np.where(e > e.max() * 10 ** (-32 / 20))[0][0]; b = np.where(e > e.max() * 10 ** (-46 / 20))[0][-1]
    return w[max(0, a * 128 - int(.008 * sr)):min(len(w), b * 128 + int(.03 * sr))]
def tighten(w, sr, most=.11, keep=.08):
    # new names use .17/.14: at .08 the closed lips of "Rip" and the t of "Silent" were cut out (Rip Current heard as Recurrent, 13 of 13 takes)
    # a halting pause between the two words is shortened: any quiet stretch over 0.11 s becomes 0.08 s, cut in its quietest part with short fades
    h = int(.005 * sr); e = np.array([np.sqrt((w[i:i + 2 * h] ** 2).mean()) for i in range(0, len(w) - 2 * h, h)]); q = 20 * np.log10(e / e.max() + 1e-6) < -24; out, i, last = [], 0, 0
    while i < len(q):
        if not q[i]: i += 1; continue
        j = i
        while j < len(q) and q[j]: j += 1
        if j < len(q) and i > 0 and (j - i) * h > most * sr:
            a, b = i * h + int(keep / 2 * sr), j * h - int(keep / 2 * sr); m = int(.008 * sr); s = w[last:a].copy(); s[-m:] *= np.linspace(1, 0, m); out.append(s); w = w.copy(); w[b:b + m] *= np.linspace(0, 1, m); last = b
        i = j
    return np.concatenate(out + [w[last:]])
def finish(w, sr, f, sl, big=None):
    big = SIZE.get(f, 1) if big is None else big; w = trim2(w, sr); w = tighten(w, sr, .17, .14) if sl in NEW_SLOTS else tighten(w, sr) if f in NEW else w; x = librosa.resample(w.astype(np.float64), orig_sr=int(sr * big), target_sr=SR); k = max(len(x) / SR / MAX_S[sl], 1 / big)
    if k > 1.001: x = tempo(x, k)
    x = hp(x / np.abs(x).max(), 120)
    x = comp(x); x = x + (10 ** (PRES_F.get(f, PRES) / 20) - 1) * band(x, 1800, 4500, 1) + WARM.get(f, 0) * band(x, 180, 450, 1); x = STYLE[f](x); m = int(.03 * SR)
    if f != 'grid': x[-m:] *= np.linspace(1, 0, m)
    x *= 10 ** ((LEVEL[sl] - loud(x)) / 20); p = np.abs(x).max()
    if p > PEAK: x = np.where(np.abs(x) > PEAK * .7, np.sign(x) * (PEAK * .7 + PEAK * .3 * np.tanh((np.abs(x) - PEAK * .7) / (PEAK * .3))), x)
    return x
def score(r):
    # how sure the listener is, then shout strength (capped, so a screech doesn't win), same voice, and pitch close to the character's own
    return r['lp'] * 4 + min(r['tilt'], 5) * .35 + (r['sim'] - .8) * 15 - 6 * abs(np.log2(max(r['f0'], 60) / VOICE[r['f']][1]))
def over_mix(x, mix, t):
    # the busiest seconds of the fight mix, heard on a laptop speaker (nothing under 250 Hz)
    heard, hits = [], 0; i = int(.5 * SR)
    for at in (14., 27., 41.):
        b = mix[int(at * SR):int(at * SR) + len(x) + SR].copy(); b[i:i + len(x)] += x; q = hear(hp(b, 250, 4), SR)[0]; heard.append(q); hits += ''.join(words(t)) in ''.join(words(q))
    return hits, heard
NEW = ('grid', 'wave', 'howl', 'dot')
def gate(x):
    # the shout gate on the finished clip, stricter than on the takes: Gemini turned down everything below it in pack 1
    from shoutgate import score as sg; from voicefeat import feats
    q = sg(x); q['gap'] = feats(x, SR)['gap']; q['gate'] = q['shout'] >= 12 and q['adult'] >= GATE['adult'] + 2 and q['gap'] <= 170; return q
def shape(D, O, mixf, ids):
    os.makedirs(O + '/clips', exist_ok=True); mix = librosa.load(mixf, sr=SR, mono=True)[0]
    rows = []
    for p in sorted(glob.glob(D + '/*/*/judge.json')):
        for r in json.load(open(p)): r['path'] = os.path.dirname(p) + '/' + r['file']; rows.append(r)
    for f in ids:
        for i, sl in enumerate(SLOTS):
            for t in [FIGHTERS[f]['lines'][i]] + ALT.get(f'{f}_{sl}', []):
                c = sorted([r for r in rows if r['f'] == f and r['src'] == VOICE[f][0] and r['slot'] == sl and ''.join(words(r['line'])) == ''.join(words(t)) and r['ok'] and MIN_S[sl] <= r['dur'] <= MAX_S[sl] * MAX_TEMPO], key=score, reverse=True)
                n = sum(r['f'] == f and r['src'] == VOICE[f][0] and r['slot'] == sl and ''.join(words(r['line'])) == ''.join(words(t)) for r in rows); key = f'{f}_{sl}' + ('' if t == FIGHTERS[f]['lines'][i] else '_' + ''.join(q for q in t.lower() if q.isalpha())); best = None
                if os.path.exists(f'{O}/clips/{key}.json') and json.load(open(f'{O}/clips/{key}.json'))['hits'] == 3: continue
                for r in c[int(os.environ.get("FROM", 0)):][:int(os.environ.get("TRY", 20))]:
                    w, sr = sf.read(r['path']); x = finish(w, sr, f, sl); h = hear(x, SR)[0]; ok = ''.join(words(h)) == ''.join(words(t)); g = gate(x) if f in NEW else {}; ok = ok and g.get('gate', True); hits, mh = over_mix(x, mix, t) if ok else (0, [])
                    if best is None or (ok, hits) > best[0]: best = ((ok, hits), x, dict(key=key, line=t, take=r['file'], takes_clear=f'{len(c)}/{n}', clean=h, ok=ok, hits=hits, mix_heard=mh, dur=round(len(x) / SR, 2), speech=round(min(r['dur'], MAX_S[sl]), 2), tempo=round(max(1, r['dur'] / MAX_S[sl]), 2), rms50=round(float(loud(x)), 1), peak=round(float(np.abs(x).max()), 2), tilt=r['tilt'], f0=r['f0'], sim=r['sim'], **g))
                    if ok and hits == 3: break
                m = best[2] if best else dict(key=key, line=t, takes_clear=f'0/{n}', ok=False, hits=0)
                if best: sf.write(f'{O}/clips/{key}.wav', best[1], SR, subtype='PCM_16')
                json.dump(m, open(f'{O}/clips/{key}.json', 'w')); print('PASS' if m['ok'] and m['hits'] == 3 else 'FAIL', key, t, m['takes_clear'], 'mix', m['hits'], '/3', [m.get(k) for k in ('dur', 'speech', 'tempo', 'tilt', 'f0', 'sim', 'peak', 'mix_heard', 'shout', 'adult', 'gap')], flush=True)
def pack(O, ids=None):
    # one small file per painter, because the game loads only the two fighters of a match
    MARK, GAP = int(.1 * SR), int(.2 * SR); rep, tot = [], 0
    for f in ids or FIGHTERS:
        t = MARK + GAP; m, parts = [], []
        for sl in SLOTS:
            k = f'{f}_{sl}'; x, _ = sf.read(f'{O}/clips/{k}.wav'); rep.append(json.load(open(f'{O}/clips/{k}.json'))); m.append([k, 1, t, len(x)]); parts.append((t, x)); t += len(x) + GAP
        b = np.zeros((t, 2), np.float32); b[MARK] = .9; n = f'{O}/audio-voices-{f}'
        for s, x in parts: b[s:s + len(x)] = x[:, None]
        sf.write(O + '/_k.wav', b, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', O + '/_k.wav', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', '-joint_stereo', '1', n + '.mp3'], check=True); os.remove(O + '/_k.wav')
        json.dump({'sr': SR, 'mark': MARK, 's': m}, open(n + '.json', 'w'), separators=(',', ':'))
        for e in ('.mp3', '.json'): tot += os.path.getsize(n + e); print(os.path.basename(n + e), os.path.getsize(n + e), hashlib.sha256(open(n + e, 'rb').read()).hexdigest())
    json.dump(rep, open(O + '/report.json', 'w'), indent=1)
    # hard stop: a fighter whose names come from two base voices is not packed
    subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'onevoice.py'), O + '/report.json', O + '/report.json'], check=True)
    print(len(rep), 'clips,', sum(r['ok'] and r['hits'] == 3 for r in rep), 'clear over the mix 3/3,', round(tot / 1e3), 'kB')
