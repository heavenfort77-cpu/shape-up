"""Narrator finish: choose the grandest clear take per line, slightly larger and slower voice, a dramatic pause in the closing line, a dark hall, kit format for audio.js.
Usage: narrator_finish.py <rank.json> <out dir> <opening music wav/mp3 or -> [voice]"""
import sys, json, os, subprocess, hashlib, numpy as np, soundfile as sf, librosa
from finish import SR, hp, lp, comp, room, band, loud, pad, env
from judge import hear, words, trim
# voice size: 0.95 plays 5 percent slower and lower, like a bigger chest
SIZE = .95
# seconds of silence between the two halves of the closing line
PAUSE = .6
# loudest 50 ms, same as the shouts; the closing line a little louder
LEVEL = dict(frame=-19.5, seven=-19.5, take=-19.5, end=-18.5); PEAK = .72
# hall: seconds, brightness Hz, amount per line (the closing line gets the big hall)
HALL = dict(frame=(1.6, 3200, .2), seven=(1.6, 3200, .2), take=(1.6, 3200, .2), end=(2.6, 3600, .34))
KEY = dict(frame='op_frame', seven='op_seven', take='op_take', end='op_last')
def gap(x):
    # widen the pause at the comma of the closing line: the longest quiet stretch in its middle
    e = librosa.feature.rms(y=x, frame_length=960, hop_length=240)[0]; e = 20 * np.log10(e + 1e-7); e -= e.max(); a, b = int(len(e) * .12), int(len(e) * .6)
    q = e < -24; best = (0, 0); s = None
    for i in range(a, b):
        if q[i]: s = i if s is None else s; best = max(best, (i - s + 1, s))
        else: s = None
    n, s = best
    if n < 4: return None
    c = (s + n // 2) * 240; have = n * 240 / SR; add = max(0, PAUSE - have); m = int(.01 * SR); L, R = x[:c].copy(), x[c:].copy(); L[-m:] *= np.linspace(1, 0, m); R[:m] *= np.linspace(0, 1, m); return np.concatenate([L, np.zeros(int(add * SR)), R])
def make(r):
    w, sr = sf.read(r['p']); x = librosa.resample(trim(w, sr).astype(float), orig_sr=sr * SIZE, target_sr=SR)
    if r['key'] == 'end':
        x = gap(x)
        if x is None: return None
    x = hp(x / np.abs(x).max(), 60); x = comp(x, -22, 2.5); x = x + .35 * band(x, 90, 220, 1) + .3 * band(x, 1800, 4200, 1); n = len(x)
    s, d, g = HALL[r['key']]; x = pad(x, s * .8); x = x + g * np.concatenate([np.zeros(int(.03 * SR)), room(x, s, d, 7)])[:len(x)]; m = int(.3 * SR); x[-m:] *= np.linspace(1, 0, m)
    x *= 10 ** ((LEVEL[r['key']] - loud(x)) / 20); p = np.abs(x).max(); return (x * min(1, PEAK / p), n / SR)
if __name__ == '__main__':
    from shoutgate import emb_t, p as proc, m as clap; import torch
    A, B = emb_t(['a deep grand narrator telling an ancient legend', 'an epic movie trailer voice', 'a powerful dramatic old man narrating']), emb_t(['a casual conversation', 'a bored man reading aloud', 'a news reader', 'a robot voice'])
    def epic(p):
        w = librosa.load(p, sr=48000)[0]; x = proc(audio=np.tile(w, 3).astype(np.float32), sampling_rate=48000, return_tensors='pt') if True else None
        with torch.no_grad(): e = clap.get_audio_features(**x)[0].numpy()
        e /= np.linalg.norm(e); return float((A @ e).mean() - (B @ e).mean()) * 100
    R = json.load(open(sys.argv[1])); O = sys.argv[2]; V = sys.argv[4] if len(sys.argv) > 4 else 'qwenb1'; os.makedirs(O + '/clips', exist_ok=True)
    mus = None if sys.argv[3] == '-' else librosa.load(sys.argv[3], sr=SR, mono=True)[0]; AT = dict(frame=2.9, seven=5.7, take=9.1, end=12.9); rep = []
    # the closing line favours slow takes: it carries the opening
    for k in KEY:
        C = [r for r in R if r['key'] == k and r['src'] == V and r['ok'] and r['sim'] > .84]
        for r in C: r['epic'] = round(epic(r['p']), 1); r['sc'] = r['epic'] - abs(r['med'] - 92) * .5 + min(r['hi'] - r['lo'], 70) * .06 + r['lp'] * 5 + min(r['dyn'], 14) * .2 + (min(r['dur'], 3.3) * 8 if k == 'end' else 0)
        for r in sorted(C, key=lambda r: -r['sc'])[:12]:
            q = make(r)
            if q is None: continue
            x, sp = q; h = hear(x, SR)[0]; ok = words(h) == words(r['line']); mh = ''
            if ok and mus is not None:
                b = np.concatenate([mus, np.zeros(SR * 4)])[int((AT[k] - .3) * SR):][:len(x) + SR] * .45; b = np.concatenate([b, np.zeros(max(0, len(x) + SR - len(b)))]); b[int(.3 * SR):int(.3 * SR) + len(x)] += x; mh = hear(hp(b, 250, 4), SR)[0]; ok = words(r['line'])[1:] == words(mh)[-len(words(r['line'])) + 1:]
            if ok: break
        sf.write(f'{O}/clips/{KEY[k]}.wav', x, SR, subtype='PCM_16'); rep.append(dict(key=KEY[k], line=r['line'], take=os.path.basename(r['p']), said=r['said'] if 'said' in r else r['line'], ok=ok, heard=h, over_music=mh, speech=round(sp, 2), total=round(len(x) / SR, 2), epic=r['epic'], f0=[r['lo'], r['med'], r['hi']], peak=round(float(abs(x).max()), 2))); print(rep[-1], flush=True)
    MARK, GAP = int(.1 * SR), int(.2 * SR); t = MARK + GAP; m = []; P = []
    for r in rep: x = sf.read(f"{O}/clips/{r['key']}.wav")[0]; m.append([r['key'], 1, t, len(x)]); P.append((t, x)); t += len(x) + GAP
    b = np.zeros((t, 2), np.float32); b[MARK] = .9
    for s, x in P: b[s:s + len(x)] = x[:, None]
    n = O + '/audio-narrator'; sf.write(O + '/_k.wav', b, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', O + '/_k.wav', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', '-joint_stereo', '1', n + '.mp3'], check=True); os.remove(O + '/_k.wav')
    json.dump({'sr': SR, 'mark': MARK, 's': m}, open(n + '.json', 'w'), separators=(',', ':')); json.dump(rep, open(O + '/report.json', 'w'), indent=1)
    for e in ('.mp3', '.json'): print(os.path.basename(n + e), os.path.getsize(n + e), hashlib.sha256(open(n + e, 'rb').read()).hexdigest())
