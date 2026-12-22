"""Opening narrator (leo 2026-12-22: "audio it the way highlander did it . grand and flourish"): an original designed voice, no imitation of any actor, no regional accent.
Usage: narrator.py kokoro|qwen <out> [voice] ; narrator.py cb <out> <ref tag> <takes> <first seed> [line key] ; narrator.py judge <out>"""
import sys, os, json, re
PAUSE = re.compile(r'[,.:] ')
# lines: key -> text. The closing line is leo's exact wording
LINES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'narrator-lines.json')))
# a name spoken alone comes out as noise (7 of 156 takes clear, run 51040910178), so it is said as the end of its sentence and cut out afterwards (narrator_end.py)
CARRY = 'One style is left. Its name is... %s'
SAID = dict(n_constellation='Vector.', n_dot='Poyn-tell.', n_mosaic='Gilda!', n_wave='Nameeko.', n_howl='Whale.', n_swirl=('Nock-turn.', 'Nocturn.', 'Knock-turn!'), n_grid='Quadra!')
# how the listener may write a name that was said correctly
HEARD = dict(n_constellation=('vektor', 'vector'), n_dot=('pointelle', 'pointel', 'pointell', 'pwantelle', 'pointtell', 'pontelle', 'pontel', 'poyntel', 'poyntell', 'pwantel', 'pwantell'), n_howl=('wail', 'whale', 'wale'), n_wave=('namiko', 'nameko', 'namico', 'nemiko', 'nameeko'), n_mosaic=('gilda', 'guilda'), n_swirl=('nocturne', 'nocturn', 'knockturn', 'nockturn'), n_grid=('quadra', 'quadro'))
# the passage that sets the voice; never shipped
REF = 'Before the first color was named, there was the canvas. Seven came to claim it. They carried light, and gold, and the sea. And the canvas remembered every stroke.'
VOICES = {
  'a': 'A man in his late sixties, very deep, weathered bass voice with gravel in it, neutral accent. He tells an ancient legend: grand, slow and certain, with long pauses between sentences and solemn weight on every word. Close microphone, no music, no reverb.',
  'b': 'An old storyteller, a man in his seventies with a deep, dark, resonant baritone, neutral accent. Epic and ceremonial narration, majestic flourish, slow pace, each sentence falling low and final. Close microphone, no music, no reverb.' }
KOKORO = dict(am_michael=.35, bm_george=.65)
if __name__ == '__main__':
    mode, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    if mode == 'qwen':
        import torch, soundfile as sf; from qwen_tts import Qwen3TTSModel
        m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', device_map='cpu', dtype=torch.float32); v = sys.argv[3]
        for s in range(3):
            torch.manual_seed(200 + s); w, sr = m.generate_voice_design(text=REF, language='English', instruct=VOICES[v], max_new_tokens=400); sf.write(f'{out}/nar_qwen{v}{s}.wav', w[0], sr); print(v, s, round(len(w[0]) / sr, 1), flush=True)
    if mode == 'kokoro':
        import numpy as np, soundfile as sf; from kokoro import KPipeline
        p = KPipeline(lang_code='b', repo_id='hexgrad/Kokoro-82M'); v = sum(p.load_single_voice(k) * w for k, w in KOKORO.items())
        sf.write(f'{out}/nar_kokoro0.wav', np.concatenate([np.asarray(r.audio) for r in p(REF, voice=v, speed=.78)]), 24000)
    if mode == 'cb':
        import torch, soundfile as sf, librosa, numpy as np; from chatterbox.tts import ChatterboxTTS
        tag, n, s0 = sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); torch.set_num_threads(os.cpu_count()); m = ChatterboxTTS.from_pretrained('cpu'); meta = []
        m.prepare_conditionals(f'{out}/nar_{tag}.wav', exaggeration=.6); remb = m.conds.t3.speaker_emb[0].numpy()
        only = sys.argv[6:] or list(LINES)
        for k in only:
            for s in range(s0, s0 + n):
                # every second group of six takes asks for a longer pause at the first comma or stop
                t = LINES[k] if s // 6 % 2 == 0 else SAID[k] if k in SAID else PAUSE.sub('... ', LINES[k], count=1)
                if k in SAID: t = CARRY % (t if isinstance(t, str) else t[s // 12 % len(t)])
                # from restrained to grand; low cfg keeps the pace slow
                ex = [.5, .7, .9][s % 3]; cfg = [.3, .2][s % 2]; torch.manual_seed(5000 + s); w = m.generate(t, exaggeration=ex, cfg_weight=cfg, temperature=.75)[0].numpy()
                f = f'nar_{k}_{tag}_s{s}.wav'; sf.write(f'{out}/{f}', w, m.sr); e = m.ve.embeds_from_wavs([librosa.resample(w, orig_sr=m.sr, target_sr=16000)], sample_rate=16000)[0]
                meta.append(dict(file=f, key=k, line=LINES[k], said=t, src=tag, seed=s, exag=ex, cfg=cfg, sim=round(float(np.dot(e, remb) / np.linalg.norm(e) / np.linalg.norm(remb)), 3)))
        json.dump(meta, open(f'{out}/nmeta.json', 'w'))
    if mode == 'judge':
        sys.argv = ['x', out]; import soundfile as sf; from judge import hear, words, trim, effort
        R = json.load(open(out + '/nmeta.json'))
        for r in R:
            w, sr = sf.read(f"{out}/{r['file']}"); w = trim(w, sr); h, lp = hear(w, sr); tilt, f0, f90 = effort(w, sr)
            r.update(heard=h, ok=''.join(words(h)).endswith(tuple('nameis' + q for q in HEARD[r['key']])) if r['key'] in HEARD else words(h) == words(r['line'].replace('colour', 'color')) or words(h) == words(r['line']), lp=round(lp, 2), dur=round(len(w) / sr, 2), wps=round(len(words(r['line'])) / (len(w) / sr), 2), f0=round(f0), f90=round(f90), tilt=round(tilt, 1))
        json.dump(R, open(out + '/njudge.json', 'w'), indent=0); print('clear', sum(r['ok'] for r in R), '/', len(R))
