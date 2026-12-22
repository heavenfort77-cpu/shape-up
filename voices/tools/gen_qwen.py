import sys, time, os, torch, soundfile as sf
from qwen_tts import Qwen3TTSModel
from lines import *
out, ids = sys.argv[1], sys.argv[2].split(',')
NREF = int(os.environ.get('NREF', 3)); os.makedirs(out, exist_ok=True)
m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', device_map='cpu', dtype=torch.bfloat16 if os.environ.get('BF16') else torch.float32)
for f in ids:
    F = FIGHTERS[f]
    # one passage holding the character's own words and all four lines, so the voice is one person; whole passage is the Chatterbox reference
    text = F['ref'] + ' ' + ' '.join(F['lines'])
    for s in range(NREF):
        torch.manual_seed(100 + s); t = time.time()
        w, sr = m.generate_voice_design(text=text, language='English', instruct=F['voice'] + ' ' + SHOUT, max_new_tokens=400)
        sf.write(f'{out}/{f}_qwen_ref{s}.wav', w[0], sr); print(f, 'ref', s, round(len(w[0]) / sr, 2), 's audio', round(time.time() - t), 's', flush=True)
