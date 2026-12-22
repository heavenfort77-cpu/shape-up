"""Opening cue (leo 2026-12-22: "audio it the way highlander did it . grand and flourish"): our own tune, instrumental, 17.0 s to the
SHAPE UP card plus a 3 s ring-out; the flourish peaks on the frame cut at 14.6 s. Timing from work/l2/OPENING-CUES.md. Plays the game's own sample kits (audio-f2/kit), so it needs no new
samples. Writes audio-opening.mp3 (stereo) and a WAV for checks. Usage: python3 opening_cue.py <kit dir> <out dir>
Notes are printed with their frequencies once (rule: print computed note frequencies when writing a tune).
Motif (ours): D5 A4 D5 E5 F#5 E5 D5, a rising fourth-and-step figure; harmony D minor, last chord an open D-A fifth (no third), so the
menu theme (D minor) can follow on top of the ring-out."""
import sys, os, json, subprocess, numpy as np
KIT, OUT = sys.argv[1], sys.argv[2]; SR = 48000
# cue sheet: old score time -> new time (piecewise linear). The score below is written on the old grid (cut 14.6, title 17.0);
# set NEW from the opening's final cue sheet. Optional 3rd arg: a JSON list of [old, new] pairs.
WARP = [[0, 0], [2.9, 2.9], [5.6, 5.6], [9.0, 9.0], [11.8, 11.8], [14.6, 14.6], [17.0, 17.0]]
if len(sys.argv) > 3: WARP = json.load(open(sys.argv[3]))
def W(t):
    for (a0, b0), (a1, b1) in zip(WARP, WARP[1:]):
        if t <= a1: return b0 + (t - a0) * (b1 - b0) / (a1 - a0)
    return WARP[-1][1] + t - WARP[-1][0]
TITLE = W(17.0); LEN = TITLE + 3.0
def load_kit(base):
    m = json.load(open(os.path.join(KIT, base + '.json')))
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', os.path.join(KIT, base + '.mp3'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2); k = SR / m['sr']; m0 = int(round(m['mark'] * k)); w = int(0.08 * SR)
    seg = np.abs(x[max(0, m0 - w):m0 + w, 0]); sh = int(np.argmax(seg)) + max(0, m0 - w) - m0
    out = {}
    for key, ch, t, n in m['s']:
        i0 = int(round(t * k)) + sh; out[key] = x[i0:i0 + int(round(n * k))].copy()
    return out
INST = {}
for f in sorted(os.listdir(KIT)):
    if f.startswith('audio-kit') and f.endswith('.json') and 'credits' not in f and 'before' not in f:
        for key, b in load_kit(f[:-5]).items():
            i = key.rfind('_'); INST.setdefault(key[:i], []).append((int(key[i + 1:]), b))
def pick(inst, midi, rr=0):
    L = sorted(INST[inst], key=lambda s: s[0])
    if midi < 0: return L[rr % len(L)][1], 1.0
    s = min(L, key=lambda s: abs(s[0] - midi)); return s[1], 2 ** ((midi - s[0]) / 12)
mix = np.zeros((int(LEN * SR), 2), np.float32); NOTES = []
def add(t, inst, midi, vel, pan=0.0, length=None, att=0.0, rr=0, fade=0.15):
    _add(W(t), inst, midi, vel, pan, length, att, rr, fade)
# debug: OP_ONLY=<inst,...> renders a stem with only those instruments (used by the narrator-clearance check)
ONLY = [x for x in os.environ.get('OP_ONLY', '').split(',') if x]
def _add(t, inst, midi, vel, pan=0.0, length=None, att=0.0, rr=0, fade=0.15):
    if ONLY and inst not in ONLY: return
    b, rate = pick(inst, midi, rr)
    n = int(len(b) / rate); idx = np.arange(n) * rate; y = np.stack([np.interp(idx, np.arange(len(b)), b[:, c]) for c in range(2)], 1)
    if length is not None:
        n2 = min(n, int((length + fade) * SR)); y = y[:n2]; fl = min(n2, int(fade * SR)); y[-fl:] *= np.linspace(1, 0, fl)[:, None]
    if att > 0: a = min(len(y), int(att * SR)); y[:a] *= np.linspace(0, 1, a)[:, None] ** 2
    g = vel * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414
    i0 = int(t * SR); i1 = min(len(mix), i0 + len(y)); mix[i0:i1] += (y[:i1 - i0] * g).astype(np.float32)
    if midi >= 0: NOTES.append((round(t, 2), inst, midi, round(440 * 2 ** ((midi - 69) / 12), 1)))
def hold(t, inst, midi, vel, dur, pan=0.0, att=0.3):
    # a sustain longer than the 2 s sample: overlapped re-strikes with crossfades
    k = 0; t, dur = W(t), round(W(t + dur) - W(t), 6)
    while k * 1.4 < dur:
        _add(t + k * 1.4, inst, midi, vel, pan, length=min(1.6, dur - k * 1.4), att=att if k == 0 else 0.4, fade=0.4); k += 1
def roll(t0, t1, midi, v0, v1, step=0.07, inst='timp'):
    t0, t1 = W(t0), W(t1); n = int((t1 - t0) / step)
    for i in range(n): _add(t0 + i * step, inst, midi, v0 + (v1 - v0) * i / max(1, n - 1), 0, rr=i)
D2, A2, D3, F3, A3, D4 = 38, 45, 50, 53, 57, 62
# voice room: mid-band parts (brass chords, crashes, high tremolo, snare roll) under the narrator lines play at this share
VO = float(os.environ.get('OP_VO', 0.5))
# ---- 0.0-2.8 studio V: ancient and low. Cello tremolo D pedal, a soft timpani roll, the gong breathing at the spark, a far horn call
hold(0.0, 'celtrem', D2, 0.14, 5.6, -0.2, att=2.0); hold(0.0, 'celtrem', A2, 0.1, 5.6, 0.2, att=2.4)
roll(0.3, 2.2, D2, 0.03, 0.12); add(1.15, 'gong', -1, 0.18, 0)
for t, m in [(0.5, D3), (1.3, A3), (2.0, D4)]: hold(t, 'hrn', m, 0.13, 0.9 if m != D4 else 2.2, -0.3, att=0.25)
# ---- 2.9-5.6 the empty frame (narration): harp lights the frame, string chord rises underneath, low brass breath every bar
for i, m in enumerate([D3, F3, A3, D4, 65, 69, 74]): add(2.9 + i * 0.06, 'harp', m, (0.45 - i * 0.03) * VO, -0.4 + i * 0.12)
for m, p in [(62, -0.3), (65, 0), (69, 0.3)]: hold(3.0, 'vlnsus', m, 0.16, 2.7, p, att=1.6)
for t in [3.4, 4.5]: add(t, 'tuba', D2, 0.3, 0, length=0.6)
# ---- 5.6-8.4 seven styles slash in, every 0.35 s: a trumpet-and-trombone stab per stroke climbing D minor, timpani under each
STROKES = [62, 65, 67, 69, 70, 72, 74]
for i, m in enumerate(STROKES):
    t = 5.6 + i * 0.35; p = -0.6 + i * 0.2
    add(t, 'trp', m, 0.42, p, length=0.25); add(t, 'tbn', m - 12, 0.4, p, length=0.25); add(t, 'timp', D2 if i % 2 == 0 else A2, 0.35, 0, rr=i); add(t, 'Snare', -1, 0.12, 0, rr=i)
hold(5.6, 'celtrem', D2, 0.45, 3.4, -0.2, att=0.3); hold(5.6, 'celtrem', A2, 0.35, 3.4, 0.2, att=0.3)
for m, p in [(62, -0.3), (65, 0), (69, 0.3)]: hold(5.6, 'vlntrem', m + 12, 0.12, 2.8, p, att=1.2)
add(5.6, 'cymswell', -1, 0.25, 0); roll(7.9, 8.9, A2, 0.1, 0.35)
# ---- 9.0-11.7 the duels: a hit on each flash (9.42 ... 11.67), low brass chords D minor - B flat - G minor - A - D minor - B flat, spiccato 8ths
HITS = [9.42, 9.87, 10.32, 10.77, 11.22, 11.67]
CH = [[38, 50, 53, 57], [34, 46, 50, 53], [43, 50, 55, 58], [45, 49, 52, 57], [38, 50, 53, 57], [34, 46, 50, 53]]
for i, (t, c) in enumerate(zip(HITS, CH)):
    add(t, 'bassdrum', -1, 0.55 + i * 0.05, 0); add(t, 'timp', c[0] if c[0] >= 34 else c[0] + 12, 0.5 + i * 0.04, 0, rr=i); add(t, 'CrashL', -1, (0.08 + i * 0.02) * VO, 0.3 * (1 if i % 2 else -1), rr=i)
    add(t, 'tuba', c[0], 0.55, 0, length=0.35)
    for j, m in enumerate(c[1:]): add(t, 'tbn', m, 0.38 * VO, -0.3 + 0.3 * j, length=0.3); add(t, 'hrn', m + 12, 0.3 * VO, -0.2 + 0.2 * j, length=0.3)
for k in range(15):
    t = 9.0 + k * 0.225; c = CH[min(5, max(0, int((t - 9.2) / 0.45)))]
    add(t, 'celspic', c[0] + 12, (0.45 if k % 2 == 0 else 0.3) * VO, -0.25, rr=k); add(t, 'cbspic', c[0], 0.4 * VO, 0.1, rr=k)
# ---- 11.7-14.6 the wind-up (the survivor aims and trembles, narration "In the end, there can only be one." 12.9-14.5): held tension,
# a cello and violin tremolo on the dominant climbing in steps, a slow timpani roll and a snare roll that grow, a cymbal swell into the cut
for k, (m, p) in enumerate([(45, -0.2), (49, 0.2), (52, -0.1), (55, 0.1)]): hold(11.8 + k * 0.6, 'celtrem', m, (0.6 + k * 0.12) * VO, 14.6 - 11.8 - k * 0.6, p, att=0.5)
for k, m in enumerate([69, 73, 76, 79]): hold(12.2 + k * 0.55, 'vlntrem', m, (0.22 + k * 0.06) * VO, 14.6 - 12.2 - k * 0.55, -0.3 + 0.2 * k, att=0.6)
roll(11.8, 14.55, A2, 0.1 * VO, 0.85 * VO, step=0.09); roll(13.4, 14.58, -1, 0.06, 0.5 * VO, step=0.045, inst='Snare')
for j, m in enumerate([45, 52, 57]): hold(13.2, 'hrn', m, (0.35 + 0.06 * j) * VO, 1.4, -0.3 + 0.3 * j, att=1.0)
add(11.6, 'cymswell', -1, 0.7 * VO, 0)
# ---- 14.6 CUT: the stroke slashes the frame. The heavy cut hit and the flourish peak: gong, bass drum, crash, full brass D, then the motif
P = 14.6
add(P, 'gong', -1, 0.6, 0); add(P, 'bassdrum', -1, 0.85, 0); add(P, 'CrashL', -1, 0.35, -0.3); add(P, 'CrashL', -1, 0.3, 0.3, rr=1); add(P, 'timp', D2, 0.75, 0)
add(P, 'Snare', -1, 0.5, 0); add(P + 0.1, 'anvil', -1, 0.25, 0.2)
for m in [D2, D3]: add(P, 'tuba', m, 0.6, 0, length=0.6)
for j, m in enumerate([50, 54, 57]): add(P, 'tbn', m, 0.5, -0.3 + 0.3 * j, length=0.6)
for j, m in enumerate([62, 66, 69]): hold(P, 'hrn', m, 0.36, 0.8, -0.3 + 0.3 * j, att=0.02)
for j, m in enumerate([74, 78, 81]): add(P, 'trp', m, 0.4, -0.2 + 0.2 * j, length=0.45)
for m, p in [(74, -0.3), (78, 0), (81, 0.3)]: hold(P, 'vlnsus', m, 0.2, 1.7, p, att=0.05)
hold(P, 'celtrem', D2, 0.5, 2.4, -0.2, att=0.05); hold(P, 'celtrem', A2, 0.4, 2.4, 0.2, att=0.05)
# the motif in horns and trumpets while the frame halves part (14.6-16.3)
MOTIF = [(0.0, 74, 0.45), (0.45, 69, 0.2), (0.65, 74, 0.2), (0.85, 76, 0.2), (1.05, 78, 0.5), (1.55, 76, 0.15), (1.7, 74, 0.3)]
for dt, m, d in MOTIF:
    hold(P + dt, 'hrn', m - 12, 0.34, d, -0.15, att=0.03); add(P + dt, 'trp', m, 0.3, 0.15, length=d)
for t in [P + 0.45, P + 1.05]: add(t, 'timp', D2 if t < P + 1 else A2, 0.35, 0, rr=int(t * 10))
# 15.2 SHAPE UP shows through the gap: harp glissando up
for i, m in enumerate([62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83, 86]): add(15.2 + i * 0.03, 'harp', m, 0.3, -0.5 + i * 0.07)
# ---- 16.3-17.0 cadence: A (V) with a timpani roll, then D at the title card: an open fifth on brass, strings, timpani and gong
for j, m in enumerate([45, 49, 52]): add(16.3, 'tbn', m, 0.45, -0.3 + 0.3 * j, length=0.6)
for j, m in enumerate([57, 61, 64]): hold(16.3, 'hrn', m, 0.3, 0.65, -0.3 + 0.3 * j, att=0.05)
add(16.3, 'tuba', 45, 0.5, 0, length=0.6); roll(16.35, 16.98, A2, 0.2, 0.6, step=0.055)
T = 17.0
add(T, 'gong', -1, 0.55, 0); add(T, 'bassdrum', -1, 0.75, 0); add(T, 'timp', D2, 0.75, 0); add(T, 'CrashL', -1, 0.28, 0, rr=1)
for m in [D2, D3]: add(T, 'tuba', m, 0.55, 0, length=0.7)
for j, m in enumerate([50, 57, 62]): add(T, 'tbn', m, 0.45, -0.3 + 0.3 * j, length=0.8)
for j, m in enumerate([62, 69, 74]): hold(T, 'hrn', m, 0.36, 2.2, -0.3 + 0.3 * j, att=0.02)
for j, m in enumerate([74, 81]): add(T, 'trp', m, 0.35, -0.2 + 0.4 * j, length=0.7)
for m, p in [(62, -0.3), (69, 0), (74, 0.3)]: hold(T, 'vlnsus', m, 0.2, 2.2, p, att=0.03)
hold(T, 'celtrem', D2, 0.45, 2.3, -0.2, att=0.03); hold(T, 'celtrem', A2, 0.35, 2.3, 0.2, att=0.03)
# ---- hall: a short synthetic stereo reverb (decaying noise IR, 1.8 s), then level and a soft clip under 0.89
rng = np.random.default_rng(7); ir_n = int(1.8 * SR); env = np.exp(-np.arange(ir_n) / SR * 3.8)
from scipy.signal import fftconvolve, butter, sosfilt
wet = np.stack([fftconvolve(mix[:, c], rng.standard_normal(ir_n) * env * 0.012)[:len(mix)] for c in range(2)], 1)
wet = sosfilt(butter(2, 6000, 'low', fs=SR, output='sos'), wet, axis=0)
out = mix + 0.35 * wet
tail = int(TITLE * SR); fade = np.ones(len(out)); fade[int((TITLE + 2.0) * SR):] = np.linspace(1, 0, len(out) - int((TITLE + 2.0) * SR)); out *= fade[:, None]
# debug: OP_PK fixes the level divisor so stems match the full mix
pk = float(os.environ.get('OP_PK', 0)) or np.abs(out).max(); out = out / pk * 0.95; out = 0.89 * np.tanh(out / 0.89 * 1.0)
os.makedirs(OUT, exist_ok=True)
import wave
w = wave.open(os.path.join(OUT, 'audio-opening.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(OUT, 'audio-opening.wav'), '-b:a', '160k', os.path.join(OUT, 'audio-opening.mp3')], check=True)
seen = set()
for t, inst, m, f in NOTES:
    if (inst, m) not in seen: seen.add((inst, m))
print('notes (instrument midi Hz):', ' '.join(f'{i}:{m}={f}' for i, m, f in sorted({(n[1], n[2], n[3]) for n in NOTES})))
print('peak before clip', round(float(pk), 3), 'length', len(out) / SR, 's')
