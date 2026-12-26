"""New move names (MORE1). Usage: more.py pick <takes dir> <out> <fighter> <slot> ; more.py pack <clips dir> <out>
pick: finishes takes best first and keeps up to KEEP that pass every gate: heard right alone, 3 of 3 over the fighter's own fight mix, shout and adult gate, no pause, last sound of the name heard.
pack: audio-voices-<id>-2.mp3 + map, so the approved files stay byte for byte as they are."""
import sys, os, json, glob, subprocess, hashlib
from finish import *
from phones import phones
from voicefeat import dip
# finished clips kept per name, and the most takes tried
KEEP, TRY = 4, 60
def ending(x, t):
    p = [a for a, b in phones(x, SR)]; want = ENDS.get(t.rstrip('!'), '').split(); return ' '.join(p), not want or any(w in p[-3:] for w in want)
def pick(D, O, f, sl):
    # NAME: try another name for the slot without editing (a rename is agreed with the thread that owns sim.js first)
    os.makedirs(O, exist_ok=True); t = os.environ.get('NAME') or FIGHTERS[f]['lines'][SLOTS.index(sl)]; mix = librosa.load(f"voices/mixes/{FIGHTERS[f]['name'].lower()}_fight_mix.mp3", sr=SR, mono=True)[0]
    R = [dict(r, p=os.path.dirname(p) + '/' + r['file']) for p in glob.glob(D + '/**/judge.json', recursive=True) for r in json.load(open(p)) if r['f'] == f and r['slot'] == sl and r['src'] == VOICE[f][0]]
    J = lambda s: ''.join(words(s)); ok = lambda r: J(r['heard']) == J(t) and MIN_S[sl] <= r['dur'] <= MAX_S[sl] * MAX_TEMPO
    # takes with the shout in them first
    C = sorted([r for r in R if ok(r)], key=lambda r: (r['gate'], score(r) + .1 * min(r['shout'], 25)), reverse=True); out = []; n = tried = 0; why = {}; T = TIGHT.get(f'{f}_{sl}', {})
    for r in C:
        w, sr = sf.read(r['p']); x = finish(w, sr, f, sl); d = dip(x, SR)
        # the cheap tests first, over every take
        if d > DIP or len(x) / SR > T.get('dur', 9): why['dip' if d > DIP else 'long'] = why.get('dip' if d > DIP else 'long', 0) + 1; continue
        tried += 1
        if tried > TRY: break
        h = hear(x, SR)[0]; g = gate(x); a, b = FLOOR.get(f, (12, GATE['adult'] + 2)); g['gate'] = g['shout'] >= max(a, T.get('shout', 0)) and g['adult'] >= b and g['gap'] <= 170; g['dip'] = d; ph, e = ending(x, t); st = STARTS.get(t.rstrip('!')); w = []
        if st and not set(st.split()) & set(ph.split()[:2]): w.append('start ' + ph[:12])
        if J(h) != J(t): w.append('heard ' + h)
        if not g['gate']: w.append('gate %s/%s/%s' % (g['shout'], g['adult'], g['gap']))
        if not e: w.append('end ' + ph)
        hits, mh = over_mix(x, mix, t) if not w else (0, [])
        if not w and hits < 3: w.append('mix %d %s' % (hits, mh))
        print(r['file'], 'PASS' if not w else w, flush=True)
        if w: why[w[0].split()[0]] = why.get(w[0].split()[0], 0) + 1; continue
        k = f'{f}_{sl}_{n}'; n += 1; sf.write(f'{O}/{k}.wav', x, SR, subtype='PCM_16')
        out.append(dict(key=f'{f}_{sl}', file=k + '.wav', line=t, take=r['file'], takes_clear=f'{len(C)}/{len(R)}', clean=h, ok=True, hits=3, mix_heard=mh, phones=ph, dur=round(len(x) / SR, 2), speech=round(min(r['dur'], MAX_S[sl]), 2), tempo=round(max(1, r['dur'] / MAX_S[sl]), 2), rms50=round(float(loud(x)), 1), peak=round(float(np.abs(x).max()), 2), tilt=r['tilt'], f0=r['f0'], sim=r['sim'], **g))
        if n == KEEP: break
    json.dump(dict(key=f'{f}_{sl}', line=t, takes=len(R), clear=len(C), misheard=[r['heard'] for r in R if J(r['heard']) != J(t)][:8], why=why, kept=out), open(f'{O}/{f}_{sl}.json', 'w'), indent=1, ensure_ascii=False)
    print('PASS' if n else 'FAIL', f, sl, t, f'clear {len(C)}/{len(R)} kept {n}', why)
def baseline(O):
    # the approved clips through the same gates, for comparison
    os.makedirs(O, exist_ok=True); q = {}
    for f in FIGHTERS:
        m = json.load(open(f'game/audio-voices-{f}.json')); a = librosa.load(f'game/audio-voices-{f}.mp3', sr=SR, mono=True)[0]; mk = m['mark']; sh = int(np.abs(a[:mk + 3840]).argmax()) - mk
        for k, ch, t, n in m['s']: x = a[t + sh:t + sh + n]; q[k] = dict(gate(x), phones=' '.join(p for p, _ in phones(x, SR))); print(k, q[k], flush=True)
    json.dump(q, open(O + '/baseline.json', 'w'), indent=1, ensure_ascii=False)
def pack(P, O, choice=''):
    # P: folder of picks; choice: optional "swirl_su1=2,..." to take another kept clip than the first
    os.makedirs(O + '/clips', exist_ok=True); CH = dict(q.split('=') for q in choice.split(',') if q); MARK, GAP = int(.1 * SR), int(.2 * SR); rep = []; bad = 0
    for f in FIGHTERS:
        t = MARK + GAP; m, parts = [], []
        for sl in NEW_SLOTS:
            k = f'{f}_{sl}'; r = json.load(open(f'{P}/{k}.json')); q = r['kept'][int(CH.get(k, 0))]; x, _ = sf.read(f"{P}/{q['file']}"); assert VOICE[f][0] in q['take'], 'other base voice: ' + q['take']
            sf.write(f'{O}/clips/{k}.wav', x, SR, subtype='PCM_16'); rep.append(dict(q, base=VOICE[f][0])); m.append([k, 1, t, len(x)]); parts.append((t, x)); t += len(x) + GAP
        b = np.zeros((t, 2), np.float32); b[MARK] = .9; n = f'{O}/audio-voices-{f}-2'
        for s, x in parts: b[s:s + len(x)] = x[:, None]
        # both channels carry the same voice (decodeKit reads two), so joint stereo at 64k spends its bits on one channel; full band kept
        sf.write(O + '/_k.wav', b, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', O + '/_k.wav', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', '-ar', '48000', '-cutoff', '15000', '-joint_stereo', '1', n + '.mp3'], check=True); os.remove(O + '/_k.wav')
        json.dump({'sr': SR, 'mark': MARK, 's': m}, open(n + '.json', 'w'), separators=(',', ':'))
        # the shipped MP3 is heard once more, name by name
        a = librosa.load(n + '.mp3', sr=SR, mono=True)[0]; sh = int(np.abs(a[:MARK + 3840]).argmax()) - MARK
        for k, ch, i, l in m:
            t0 = FIGHTERS[f]['lines'][SLOTS.index(k.split('_')[1])]; h = hear(a[i + sh:i + sh + l], SR)[0]; ok = ''.join(words(h)) == ''.join(words(t0)); bad += not ok; print('PASS' if ok else 'FAIL', k, t0, 'from the MP3:', h, flush=True)
    json.dump(rep, open(O + '/report.json', 'w'), indent=1, ensure_ascii=False)
    with open(O + '/SHA256SUMS.txt', 'w') as o:
        for p in sorted(glob.glob(O + '/audio-voices-*')): o.write(hashlib.sha256(open(p, 'rb').read()).hexdigest() + '  ' + os.path.basename(p) + '\n'); print(os.path.basename(p), os.path.getsize(p))
    print('ALL PASS' if not bad else f'FAILED {bad}', len(rep), 'names'); sys.exit(bool(bad))
def reel(P, O):
    # for Gemini: two approved shouts, then the five new ones; and the five over the fighter's own fight mix
    os.makedirs(O, exist_ok=True)
    def save(n, x): sf.write(O + '/_.wav', x, SR); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', O + '/_.wav', '-c:a', 'libmp3lame', '-b:a', '160k', f'{O}/{n}.mp3'], check=True); os.remove(O + '/_.wav')
    def clips(n):
        m = json.load(open(n + '.json')); a = librosa.load(n + '.mp3', sr=SR, mono=True)[0]; sh = int(np.abs(a[:m['mark'] + 3840]).argmax()) - m['mark']; return {k: a[t + sh:t + sh + l] for k, c, t, l in m['s']}
    for f in FIGHTERS:
        n = FIGHTERS[f]['name'].lower(); old = clips(f'game/audio-voices-{f}'); new = clips(f'{P}/audio-voices-{f}-2'); mix = librosa.load(f'voices/mixes/{n}_fight_mix.mp3', sr=SR, mono=True)[0]
        L = [old[f + '_sp1'], old[f + '_sup']] + [new[f'{f}_{s}'] for s in ['sp4', 'sp5', 'sp6', 'su1', 'su3']]
        a = np.zeros(int(SR * 19)); b = mix[SR * 20:SR * 36].copy()
        for i, x in enumerate(L): a[int((.4 + 2.6 * i) * SR):][:len(x)] += x
        for i, x in enumerate(L[2:]): b[int((1 + 2.9 * i) * SR):][:len(x)] += x
        save(n + '_names', a); save(n + '_over_fight', b); print(n, round(float(abs(b).max()), 2))
if __name__ == '__main__':
    if sys.argv[1] == 'pick': pick(*sys.argv[2:6])
    if sys.argv[1] == 'baseline': baseline(sys.argv[2])
    if sys.argv[1] == 'pack': pack(*sys.argv[2:5])
    if sys.argv[1] == 'reel': reel(*sys.argv[2:4])
