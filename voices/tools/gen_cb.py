"""Emotion stage. Chatterbox can't act on a finished clip: it speaks the line again in the voice of the Qwen or Kokoro clip, with the emotion dial (exaggeration) turned up."""
import sys, os, glob, json, time, torch, numpy as np, soundfile as sf
from chatterbox.tts import ChatterboxTTS
from lines import *
out, ids, seeds = sys.argv[1], sys.argv[2].split(','), int(sys.argv[3])
torch.set_num_threads(os.cpu_count()); m = ChatterboxTTS.from_pretrained('cpu')
meta = []
for f in ids:
    F = FIGHTERS[f]; EX = EXAG2.get(f, F['exag'])
    for tag in (sys.argv[4].split(',') if len(sys.argv) > 4 else sorted(os.path.basename(p)[len(f) + 1:-4] for p in glob.glob(f'{out}/{f}_*_ref*.wav'))):
        # mixN: the shouted performance of Qwen clip N with the timbre of the Kokoro blend
        ref = f'{out}/{f}_' + (tag.replace('mix', 'qwen_ref') if tag.startswith('mix') else tag) + '.wav'; gen = None
        if tag.startswith('mix'): m.prepare_conditionals(f'{out}/{f}_kokoro_ref0.wav', exaggeration=.5); gen = m.conds.gen
        m.prepare_conditionals(ref, exaggeration=EX[0])
        if gen is not None: m.conds.gen = gen
        remb = m.conds.t3.speaker_emb[0].numpy()
        # optional 5th argument: only these slots, each with its own shout text if given, for example sp1=Great Curl!;sup  (6th: first seed)
        todo = [(p.split('=') + [''])[:2] for p in sys.argv[5].split(';')] if len(sys.argv) > 5 else [(x, '') for x in SLOTS]; s0 = int(sys.argv[6]) if len(sys.argv) > 6 else 0
        for sl, alt in todo:
            i = SLOTS.index(sl); line = alt or F['lines'][i]
            for s in range(s0, s0 + seeds):
                # odd seeds push the emotion further with a lower cfg (the authors' advice for dramatic speech)
                ex = EX[i] * (1.25 if s % 2 else 1); cfg = .3 if s % 2 else .45
                torch.manual_seed(1000 + 37 * s + i); t = time.time()
                w = m.generate(line, exaggeration=ex, cfg_weight=cfg, temperature=.8)[0].numpy()
                n = f'{f}_{sl}_{tag}_' + (''.join(c for c in alt.lower() if c.isalpha()) + '_' if alt else '') + f's{s}.wav'; sf.write(f'{out}/{n}', w, m.sr)
                import librosa
                e = m.ve.embeds_from_wavs([librosa.resample(w, orig_sr=m.sr, target_sr=16000)], sample_rate=16000)[0]
                sim = float(np.dot(e, remb) / np.linalg.norm(e) / np.linalg.norm(remb))
                meta.append(dict(file=n, f=f, slot=sl, src=tag, line=line, seed=s, exag=round(ex, 2), cfg=cfg, sim=round(sim, 3)))
        print(f, tag, 'done', round(time.time() - t, 1), 's last', flush=True)
json.dump(meta, open(f'{out}/meta_{"_".join(ids + sys.argv[4:5])}.json', 'w'))
