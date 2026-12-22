"""Pack 2 base voices: one brief per run, several seeds. Usage: gen_qwen2.py <out> <fighter> <brief 0-2> <seeds>"""
import sys, os, torch, soundfile as sf
from qwen_tts import Qwen3TTSModel
from lines import *
out, f, b, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(out, exist_ok=True)
m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', device_map='cpu', dtype=torch.float32)
for s in range(n):
    torch.manual_seed(300 + s); w, sr = m.generate_voice_design(text=' '.join(FIGHTERS[f]['lines'] * 2), language='English', instruct=VOICE2[f][b] + ' ' + SHOUT2, max_new_tokens=300)
    sf.write(f'{out}/{f}_v2b{b}s{s}_ref.wav', w[0], sr); print(f, b, s, round(len(w[0]) / sr, 1), flush=True)
