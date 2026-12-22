"""Winner's ending and defeat line: same voice, size and hall as the approved opening (narrator_finish.make). Usage: narrator_end.py <takes dir> <out dir>"""
import sys, json, os, glob, subprocess, hashlib, numpy as np, soundfile as sf, librosa
import narrator_finish as N
from narrator_finish import SR, make, trim
from narrator import HEARD, LINES
from judge import hear, words
KEYS = ['e_over', 'e_hand', 'e_left', 'n_swirl', 'n_grid', 'n_constellation', 'n_mosaic', 'n_wave', 'n_howl', 'n_dot', 'd_lose']
for k in KEYS: N.HALL[k] = (2.6, 3600, .34) if k[0] == 'n' else (1.6, 3200, .2); N.LEVEL[k] = -18.5 if k[0] == 'n' else -19.5
def cut(w, sr):
    # the name is the end of its sentence: find where it starts by word times, cut in the quietest spot of the pause before it
    from judge import W; a = librosa.resample(w.astype(float), orig_sr=sr, target_sr=16000).astype(np.float32); g, _ = W.transcribe(a, beam_size=5, language='en', word_timestamps=True, condition_on_previous_text=False); q = [x for y in g for x in y.words]
    i = [j for j, x in enumerate(q) if ''.join(c for c in x.word.lower() if c.isalpha()) == 'is']
    if not i or i[-1] + 1 >= len(q): return None
    lo, hi = q[i[-1]].start + .12, q[i[-1] + 1].start + .12; h = int(.01 * sr); e = librosa.feature.rms(y=w.astype(np.float32), frame_length=2 * h, hop_length=h)[0]; d = 20 * np.log10(e / e.max() + 1e-7); A, B = int(lo * 100), int(hi * 100) + 1
    if B <= A or d[A:B].min() > -30: return None
    c = A + int(np.where(d[A:B] < -30)[0][-1]); x = w[c * h:].copy(); m = int(.006 * sr); x[:m] *= np.linspace(0, 1, m); return x
def same(k, h): h = words(h); return ''.join(h) in HEARD[k] if k in HEARD else h in (words(LINES[k]), words(LINES[k].replace('colour', 'color')))
def pitch(p):
    y, sr = librosa.load(p, sr=16000); f = librosa.pyin(y, fmin=50, fmax=350, sr=sr, frame_length=1024)[0]; f = f[~np.isnan(f)]; return [int(x) for x in np.percentile(f, [10, 50, 90])] if len(f) else [0, 0, 0]
if __name__ == '__main__':
    D, O = sys.argv[1:3]; os.makedirs(O + '/clips', exist_ok=True); R = {}; rep = []
    for p in glob.glob(D + '/**/njudge.json', recursive=True):
        for r in json.load(open(p)): R[r['file']] = dict(r, p=os.path.dirname(p) + '/' + r['file'])
    for k in (sys.argv[3].split(',') if len(sys.argv) > 3 else KEYS):
        A = [r for r in R.values() if r['key'] == k and (k[0] != 'n' or 'Its name' in r['said'])]; C = [r for r in A if r['ok'] and r['sim'] > (.75 if k[0] == 'n' else .84) ]
        if k[0] == 'n':
            for r in C:
                w, sr = sf.read(r['p']); x = cut(w, sr); r['p'] = O + '/cut_' + r['file'] if x is not None and .35 < len(trim(x, sr)) / sr < 1.7 else None
                if r['p']: sf.write(r['p'], x, sr); r['dur'] = len(trim(x, sr)) / sr
            C = [r for r in C if r['p']]
        for r in C: r['lo'], r['med'], r['hi'] = pitch(r['p']); r['sc'] = -abs(r['med'] - 95) * .4 + r['lp'] * 5 + min(r['hi'] - r['lo'], 60) * .05 + r['sim'] * 10 + (min(r['dur'], 1.2) * 6 if k[0] == 'n' else min(r['dur'], 2.1) * 6 if k == 'e_over' else 0) - (10 if r['hi'] > 180 else 0) + (3 if k == 'd_lose' and '. ' in r['heard'] else 0)
        best = None
        for r in sorted(C, key=lambda r: -r['sc'])[:8]:
            x, sp = make(r); h = hear(x, SR)[0]
            if best is None or same(k, h): best = (r, x, sp, h)
            if same(k, h) and (k != 'd_lose' or '. ' in h): break
        if not best: print('FAIL', k, 'clear', len(C), '/', len(A), [r['heard'] for r in A][:8], flush=True); continue
        r, x, sp, h = best; sf.write(f'{O}/clips/{k}.wav', x, SR, subtype='PCM_16')
        rep.append(dict(key=k, line=LINES[k], take=r['file'], said=r['said'], ok=same(k, h), heard=h, speech=round(sp, 2), total=round(len(x) / SR, 2), f0=[r['lo'], r['med'], r['hi']], sim=r['sim'], peak=round(float(abs(x).max()), 2))); print('PASS' if same(k, h) else 'FAIL', f'{len(C)}/{len(A)}', {a: b for a, b in rep[-1].items() if a != 'line'}, flush=True)
    json.dump(rep, open(O + '/report.json', 'w'), indent=1)
