"""One brief: several base voices, the most adult shouts kept, no pitch shift. Usage: audition.py qwen|pick <out> <fighter> <brief> [seeds]"""
import sys, os, json, glob, shutil
from lines import *
mode, out, f, b = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); os.makedirs(out, exist_ok=True)
SHOUT3 = SHOUT + ' A grown adult, dangerous and serious. No pause inside a name.'
if mode == 'qwen':
    import torch, soundfile as sf; from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', device_map='cpu', dtype=torch.float32)
    for s in range(int(sys.argv[5])):
        torch.manual_seed(500 + s); w, sr = m.generate_voice_design(text=' '.join(FIGHTERS[f]['lines'] * 2), language='English', instruct=VOICE3[f][b] + ' ' + (SHOUT2 if b > 7 else SHOUT3), max_new_tokens=300); sf.write(f'{out}/{f}_a{b}s{s}_ref.wav', w[0], sr)
else:
    import librosa; from shoutgate import score; from voicefeat import feats
    R = []
    for p in sorted(glob.glob(out + '/*_ref.wav')):
        y, sr = librosa.load(p, sr=48000); n = len(y) // 3; q = [score(y[i * n:(i + 1) * n]) for i in range(3)]; v = feats(y, sr)
        R.append(dict(f=f, tag=os.path.basename(p).split('_')[1], shout=min(x['shout'] for x in q), adult=min(x['adult'] for x in q), f0=v['f0'], vtl=v['vtl'], brief=VOICE3[f][b])); print(R[-1], flush=True)
    R.sort(key=lambda r: min(r['shout'], 14) + 1.2 * min(0, r['adult'] + 4), reverse=True); json.dump(R, open(f'{out}/bases.json', 'w'), indent=0)
    for i, r in enumerate(R[:2]): shutil.copy(f"{out}/{f}_{r['tag']}_ref.wav", f"{out}/{f}_{r['tag']}.wav")
    open(out + '/top', 'w').write(','.join(r['tag'] for r in R[:2]))
