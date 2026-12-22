"""Measures every take: words heard (Whisper small.en, no hint text), length, shout effort, same voice as its reference. Writes judge.json."""
import sys, os, json, glob, re, numpy as np, soundfile as sf, librosa
from faster_whisper import WhisperModel
from lines import *
out = sys.argv[1] if len(sys.argv) > 1 else '.'; W = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=2)
norm = lambda s: re.sub(r'[^a-z ]', '', s.lower().replace('-', ' ').replace('colour', 'color')).split()
SAME = {'1000': 'thousand', 'guilded': 'gilded'}
def words(s): return [SAME.get(x, x) for x in norm(s.replace('1,000', 'thousand').replace('1000', 'thousand'))]
def trim(w, sr):
    e = librosa.feature.rms(y=w, frame_length=512, hop_length=128)[0]; on = np.where(e > e.max() * 10 ** (-32 / 20))[0]
    a = max(0, on[0] * 128 - int(.008 * sr)); b = min(len(w), on[-1] * 128 + int(.05 * sr)); return w[a:b]
def effort(w, sr):
    # shouting lifts 1-4 kHz against the low band and raises pitch
    P = np.abs(np.fft.rfft(w)) ** 2; fr = np.fft.rfftfreq(len(w), 1 / sr)
    tilt = 10 * np.log10(P[(fr > 1000) & (fr < 4000)].sum() / P[(fr > 80) & (fr < 1000)].sum())
    f0, v, _ = librosa.pyin(w, fmin=70, fmax=900, sr=sr, frame_length=1024); f0 = f0[~np.isnan(f0)]
    return float(tilt), float(np.median(f0)) if len(f0) else 0., float(np.percentile(f0, 90)) if len(f0) else 0.
def hear(w, sr):
    a = librosa.resample(w, orig_sr=sr, target_sr=16000).astype(np.float32); a = np.concatenate([np.zeros(4800, np.float32), a / max(1e-6, abs(a).max()) * .7, np.zeros(8000, np.float32)])
    g, _ = W.transcribe(a, beam_size=5, language='en', condition_on_previous_text=False); g = list(g)
    return ' '.join(x.text.strip() for x in g), float(np.mean([x.avg_logprob for x in g])) if g else -9.
if __name__ == '__main__':
    from shoutgate import score; from voicefeat import feats
    rows = []
    for r in sum((json.load(open(p)) for p in glob.glob(out + '/meta_*.json')), []):
        w, sr = sf.read(f"{out}/{r['file']}"); w = trim(w, sr); i = SLOTS.index(r['slot']); t = r.get('line') or FIGHTERS[r['f']]['lines'][i]
        h, lp = hear(w, sr); tilt, f0, f90 = effort(w, sr); d = len(w) / sr
        r.update(line=t, heard=h, ok=''.join(words(h)) == ''.join(words(t)), lp=round(lp, 2), dur=round(d, 2), tilt=round(tilt, 1), f0=round(f0), f90=round(f90)); v = feats(w, sr); r.update(gap=v['gap'], vtl=v['vtl'], **score(librosa.resample(w, orig_sr=sr, target_sr=48000)))
        r['gate'] = r['shout'] >= GATE['shout'] and r['adult'] >= GATE['adult'] and r['gap'] <= GATE['gap']; rows.append(r)
    json.dump(rows, open(out + '/judge.json', 'w'), indent=0)
    from collections import defaultdict
    g = defaultdict(list)
    for r in rows: g[(r['f'], r['src'], r['slot'])].append(r)
    for k, v in g.items():
        ok = [r for r in v if r['ok']]; print(*k, f"gate {sum(r['gate'] and r['ok'] for r in v)}", f"clear {len(ok)}/{len(v)}", [(r['dur'], r['tilt'], r['f0'], r['sim']) for r in ok][:3], 'misheard:', [r['heard'] for r in v if not r['ok']][:3])
