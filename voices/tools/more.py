"""New move names (MORE1). Usage: more.py pick <takes dir> <out> <fighter> <slot> ; more.py pack <clips dir> <out>
pick: finishes takes best first and keeps up to KEEP that pass every gate: heard right alone, 3 of 3 over the fighter's own fight mix, shout and adult gate, no pause, last sound of the name heard.
pack: audio-voices-<id>-2.mp3 + map, so the approved files stay byte for byte as they are."""
import sys, os, json, glob, subprocess, hashlib
from finish import *
from phones import phones
# finished clips kept per name, and the most takes tried
KEEP, TRY = 3, 40
def ending(x, t):
    p = [a for a, b in phones(x, SR)]; want = ENDS.get(t.rstrip('!'), '').split(); return ' '.join(p), not want or any(w in p[-3:] for w in want)
def pick(D, O, f, sl):
    os.makedirs(O, exist_ok=True); t = FIGHTERS[f]['lines'][SLOTS.index(sl)]; mix = librosa.load(f"voices/mixes/{FIGHTERS[f]['name'].lower()}_fight_mix.mp3", sr=SR, mono=True)[0]
    R = [dict(r, p=os.path.dirname(p) + '/' + r['file']) for p in glob.glob(D + '/**/judge.json', recursive=True) for r in json.load(open(p)) if r['f'] == f and r['slot'] == sl and r['src'] == VOICE[f][0]]
    J = lambda s: ''.join(words(s)); ok = lambda r: J(r['heard']) == J(t) and MIN_S[sl] <= r['dur'] <= MAX_S[sl] * MAX_TEMPO
    # takes with the shout in them first
    C = sorted([r for r in R if ok(r)], key=lambda r: (r['gate'], score(r) + .1 * min(r['shout'], 25)), reverse=True); out = []; n = 0; why = {}
    for r in C[:TRY]:
        w, sr = sf.read(r['p']); x = finish(w, sr, f, sl); h = hear(x, SR)[0]; g = gate(x); a, b = FLOOR.get(f, (12, GATE['adult'] + 2)); g['gate'] = g['shout'] >= a and g['adult'] >= b and g['gap'] <= 170; ph, e = ending(x, t); w = []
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
if __name__ == '__main__':
    if sys.argv[1] == 'pick': pick(*sys.argv[2:6])
    if sys.argv[1] == 'baseline': baseline(sys.argv[2])
