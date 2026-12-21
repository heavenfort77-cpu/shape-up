"""Store media from the itch.js captures (exact-build pixels): 5 screenshots, the 630x500 cover, the 1080x1920 Short.
Usage: python3 media.py <shots dir> <short dir> <out dir>. Prints PASS/FAIL lines; exit 1 on any FAIL."""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SHOTS, SHORT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
CFG = {
    # title font: the game's title font is "900 84px Arial Black, Impact" (game/title.js OP.TITLE_FONT)
    'FONT': '/usr/share/fonts/truetype/msttcorefonts/Arial_Black.ttf',
    'FONT_TEXT': '/usr/share/fonts/truetype/msttcorefonts/Arial.ttf',
    # title fill and ink stroke: title.js OP.TEXT_COL and LOGO_CONFIG.INK
    'TEXT_COL': '#f4ecd8', 'INK': '#120f0d', 'GOLD': '#f3d98b',
    # cover size itch asks for, and the crop of the 960x540 frame it comes from (same aspect 1.26)
    'COVER': (630, 500),
    # Short: size, frame rate, the game frame's top edge, loudness target (YouTube -14 LUFS)
    'SHORT': (1080, 1920), 'FPS': 60, 'GAME_Y': 640, 'LUFS': -14,
}
# runner without the MS core fonts: DejaVu Bold stands in (the log says which font was used)
if not os.path.exists(CFG['FONT']): CFG['FONT'] = CFG['FONT_TEXT'] = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
print('INFO font', CFG['FONT'])
fails = 0
def check(ok, txt):
    global fails
    fails += 0 if ok else 1
    print(('PASS ' if ok else 'FAIL ') + txt)

os.makedirs(OUT + '/screenshots', exist_ok=True)
cand = SHOTS + '/cand'
meta = json.load(open(cand + '/meta.json'))
MOVE, HIT, SPECIAL, DEFENCE, SUPER = 1, 2, 2, 3, 4

def score(m, kind):
    # round 2+ only (round 1 shows the key-hint strip), no banner, fighters close, nobody in hit flash (drawn white)
    if m['banner'] or m['scene'] != 'fight' or sum(m.get('wins', [0, 0])) == 0: return -1
    f = m['f']; gap = abs(f[0]['x'] - f[1]['x'])
    if gap > 330 or any(x['st'] == HIT for x in f): return -1
    mv = {'super': SUPER, 'special': SPECIAL, 'defence': DEFENCE}[kind]
    return max((10 + x['mf']) if x['st'] == MOVE and x['mv'] == mv and 6 <= x['mf'] <= 40 else -1 for x in f)

picked, used_stage = [], set()
for kind in ('super', 'special', 'defence'):
    best = sorted((m for m in meta if m['stage'] not in used_stage), key=lambda m: score(m, kind), reverse=True)
    if best and score(best[0], kind) > 0:
        picked.append((kind, best[0])); used_stage.add(best[0]['stage'])
check(len(picked) == 3, f"fight shots found: {[(k, m['name']) for k, m in picked]}")

order = [('title', 'title.png'), ('select', 'select.png')] + [(k, m['name']) for k, m in picked]
for i, (k, n) in enumerate(order, 1):
    im = Image.open(f'{cand}/{n}').convert('RGB')
    im.save(f"{OUT}/screenshots/shape-up-{i}-{k}.png")
    check(im.size == (960, 540), f'screenshot {i} {k} from {n} {im.size}')
# contact sheet for the lead's one look
sheet = Image.new('RGB', (960, 810), '#222')
for i, (k, n) in enumerate(order):
    sheet.paste(Image.open(f'{cand}/{n}').convert('RGB').resize((480, 270)), ((i % 2) * 480, (i // 2) * 270))

# cover: the super shot (or first pick), centre crop 680x540 -> 630x500, dark band at the top, the game's own title lettering
base = Image.open(f"{cand}/{picked[0][1]['name'] if picked else 'title.png'}").convert('RGB')
# crop below the HUD bars and above the hint strip (y 64..514), aspect 630:500, centred (the camera centres the fighters)
ch = 450; cw = ch * 630 // 500; x0 = (960 - cw) // 2
cov = base.crop((x0, 64, x0 + cw, 64 + ch)).resize(CFG['COVER'], Image.LANCZOS)
shade = Image.new('L', CFG['COVER'], 0); d = ImageDraw.Draw(shade)
for y in range(170): d.line([(0, y), (630, y)], fill=int(190 * (1 - y / 170) ** 1.4))
cov = Image.composite(Image.new('RGB', CFG['COVER'], CFG['INK']), cov, shade)
d = ImageDraw.Draw(cov)
ft = ImageFont.truetype(CFG['FONT'], 78); fs = ImageFont.truetype(CFG['FONT_TEXT'], 22)
d.text((315, 70), 'SHAPE UP', font=ft, fill=CFG['TEXT_COL'], anchor='mm', stroke_width=8, stroke_fill=CFG['INK'])
d.text((315, 128), 'There cannot be two bests.', font=fs, fill=CFG['GOLD'], anchor='mm', stroke_width=3, stroke_fill=CFG['INK'])
cov.save(OUT + '/cover-630x500.png')
check(Image.open(OUT + '/cover-630x500.png').size == (630, 500), 'cover 630x500')
sheet.paste(cov.resize((315, 250)), (562, 550))
sheet.save(OUT + '/contact-sheet.png')

# ---- Short ----
marks = {m['name']: m['t'] for m in json.load(open(SHORT + '/marks.json'))}
o = marks['opening']
# (start, end, caption) in capture seconds; opening times = title.js OP.T_* (ident 0, seven 8.2, title 17)
segs = [
    (o + 0.0, o + 2.6, ''),
    (o + 8.2, o + 17.0, ''),
    (o + 17.2, o + 19.2, ''),
    (marks['select'] + 0.3, marks['select'] + 5.0, 'PICK YOUR STYLE'),
    (marks['fight_swirl'] + 1.0, marks['fight_swirl'] + 13.0, 'EVERY HIT REPAINTS THE STAGE'),
    (marks['fight_wave'] + 1.0, marks['fight_wave'] + 11.0, 'FILL THE METER. UNLEASH THE SUPER'),
    (marks['end_wave'] - 3.0, marks['endhold_wave'], 'ONE PAINTER LEFT STANDING'),
    (o + 17.6, o + 21.0, 'FREE ON ITCH.IO|ONLINE 1V1 WITH ROOM CODES'),
]
segs = [(a, min(b, a + 14), c) for a, b, c in segs]
total = sum(b - a for a, b, _ in segs)
check(total < 59, f'Short length {total:.1f} s (< 60)')
W, H = CFG['SHORT']; GY = CFG['GAME_Y']; GH = 1080 * 540 // 960
fc, cat, t = [], '', 0.0
draws = []
def esc(s): return s.replace(':', r'\:').replace("'", r"\'")
for i, (a, b, cap) in enumerate(segs):
    fc.append(f'[0:v]trim=start={a:.3f}:end={b:.3f},setpts=PTS-STARTPTS,fps={CFG["FPS"]}[v{i}];[0:a]atrim=start={a:.3f}:end={b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.08,afade=t=out:st={b - a - 0.12:.3f}:d=0.12[a{i}]')
    cat += f'[v{i}][a{i}]'
    for j, line in enumerate(c for c in cap.split('|') if c):
        y = GY + GH + 110 + j * 90
        draws.append(f"drawtext=fontfile={CFG['FONT']}:text='{esc(line)}':fontsize={64 if j == 0 else 46}:fontcolor={CFG['TEXT_COL'] if j == 0 else CFG['GOLD']}:borderw=6:bordercolor={CFG['INK']}:x=(w-tw)/2:y={y}:enable='between(t,{t:.3f},{t + b - a:.3f})'")
    t += b - a
fc.append(f'{cat}concat=n={len(segs)}:v=1:a=1[cv][ca]')
fc.append(f'[cv]split[bg0][fg0];[bg0]scale=-2:{H},crop={W}:{H},boxblur=24:2,eq=brightness=-0.32:saturation=0.8[bg];[fg0]scale={W}:{GH}:flags=lanczos[fg]')
title = f"drawtext=fontfile={CFG['FONT']}:text='SHAPE UP':fontsize=150:fontcolor={CFG['TEXT_COL']}:borderw=12:bordercolor={CFG['INK']}:x=(w-tw)/2:y={GY - 330}"
fc.append(f'[bg][fg]overlay=0:{GY},{title},' + ','.join(draws) + ',format=yuv420p[vout]')
fc.append(f"[ca]loudnorm=I={CFG['LUFS']}:TP=-1.5:LRA=11,aresample=48000[aout]")
os.makedirs(OUT + '/short', exist_ok=True)
mp4 = OUT + '/short/shape-up-short-1080x1920.mp4'
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', SHORT + '/raw.webm', '-filter_complex', ';'.join(fc), '-map', '[vout]', '-map', '[aout]',
       '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-r', str(CFG['FPS']), '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', mp4]
r = subprocess.run(cmd, capture_output=True, text=True)
check(r.returncode == 0, 'ffmpeg Short encode' + ('' if r.returncode == 0 else ': ' + r.stderr[-600:]))
if r.returncode == 0:
    pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4], capture_output=True, text=True).stdout)
    v = [s for s in pr['streams'] if s['codec_type'] == 'video'][0]; au = [s for s in pr['streams'] if s['codec_type'] == 'audio']
    dur = float(pr['format']['duration'])
    check(v['width'] == 1080 and v['height'] == 1920, f"Short {v['width']}x{v['height']} {v['r_frame_rate']} fps")
    check(dur < 60, f'Short duration {dur:.2f} s')
    vd = subprocess.run(['ffmpeg', '-i', mp4, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    mean = [l for l in vd.splitlines() if 'mean_volume' in l]
    check(bool(au) and mean and float(mean[0].split(':')[1].split()[0]) > -40, f"Short audio: {mean[0].split('] ')[-1] if mean else 'none'}")
    # stills of the Short for the lead's one look
    for k, ts in enumerate((1.0, 9.0, 20.0, 30.0, total - 1.5)):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{ts:.2f}', '-i', mp4, '-frames:v', '1', '-vf', 'scale=270:480', f'{OUT}/short/still-{k}.png'])
# capture frame rate of the source (software GPU)
src = subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', SHORT + '/raw.webm'], capture_output=True, text=True).stdout.strip()
print(f'INFO source capture frames {src}, capture length {max(marks.values()):.1f} s')
print('RESULT FAIL %d' % fails if fails else 'RESULT PASS'); sys.exit(1 if fails else 0)
