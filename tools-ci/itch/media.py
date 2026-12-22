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
# FAST=1: dry run of the filter graph only (10 fps, ultrafast), never for the delivered Short
FAST = os.environ.get('FAST') == '1'
if FAST: CFG['FPS'] = 10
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

# picks: auto by score; PICKS env (JSON file, written to ci-out by the lead after a look at picks-sheet.png) overrides by name
PK = json.load(open(os.environ['PICKS'])) if os.environ.get('PICKS') and os.path.exists(os.environ['PICKS']) else {}
print('INFO picks override', PK or 'none')
picked, used_stage = [], set()
sheet_c = Image.new('RGB', (4 * 320, 3 * 200), '#111'); dc = ImageDraw.Draw(sheet_c)
for r, kind in enumerate(('super', 'special', 'defence')):
    ranked = sorted(meta, key=lambda m: score(m, kind), reverse=True)
    top, last = [], {}
    for m in ranked:
        if score(m, kind) <= 0 or len(top) == 4: break
        i = int(m['name'][-7:-4])
        if all(abs(i - j) > 8 or st != m['stage'] for st, j in last.items()): top.append(m); last[m['stage']] = i
    for c, m in enumerate(top):
        sheet_c.paste(Image.open(f"{cand}/{m['name']}").convert('RGB').resize((320, 180)), (c * 320, r * 200))
        dc.text((c * 320 + 4, r * 200 + 182), f"{kind}: {m['name']}", fill='#fff')
    if kind in PK: picked.append((kind, next(m for m in meta if m['name'] == PK[kind])))
    else:
        best = [m for m in ranked if m['stage'] not in used_stage and score(m, kind) > 0]
        if best: picked.append((kind, best[0]))
    if picked and picked[-1][0] == kind: used_stage.add(picked[-1][1]['stage'])
# fewer than 3 kinds found (a super is rare): fill with the best special or defence on an arena not used yet
for kind in ('special', 'defence') * 2:
    if len(picked) >= 3: break
    best = sorted((m for m in meta if m['stage'] not in used_stage and score(m, kind) > 0), key=lambda m: score(m, kind), reverse=True)
    if best: picked.append((kind, best[0])); used_stage.add(best[0]['stage'])
sheet_c.save(OUT + '/picks-sheet.png')
check(len(picked) == 3, f"fight shots: {[(k, m['name']) for k, m in picked]}")

# file names say what they show: fighter vs fighter, the arena (whose painter's stage), the move
STAGE_OF = {'swirl': 'night-town', 'grid': 'grid-canal', 'constellation': 'domes', 'mosaic': 'gold-hall', 'wave': 'mountain-coast', 'howl': 'fjord-bridge', 'dot': 'island-park'}
def label(k, m):
    if 'names' not in m: return k
    return f"{m['names'][0]}-vs-{m['names'][1]}-{STAGE_OF.get(m.get('stg', ''), m.get('stg', ''))}-{k}".lower()
order = [('title-screen', 'title.png'), ('choose-your-painter', 'select.png')] + [(label(k, m), m['name']) for k, m in picked]
check(len({m.get('stg') for k, m in picked}) == len(picked), f"fight shots on {len({m.get('stg') for k, m in picked})} different arenas")
for i, (k, n) in enumerate(order, 1):
    im = Image.open(f'{cand}/{n}').convert('RGB')
    im.save(f"{OUT}/screenshots/shape-up-{i}-{k}.png")
    check(im.size == (960, 540), f'screenshot {i} {k} from {n} {im.size}')
# contact sheet for the lead's one look
sheet = Image.new('RGB', (960, 810), '#222')
for i, (k, n) in enumerate(order):
    sheet.paste(Image.open(f'{cand}/{n}').convert('RGB').resize((480, 270)), ((i % 2) * 480, (i // 2) * 270))

# cover = the game's title screen (leo 2026-12-21 "cover page should be title page"): its content, whole, centred on the title's own dark
import numpy as np
t = Image.open(f'{cand}/title.png').convert('RGB'); a = np.asarray(t); bgc = tuple(int(v) for v in a[5, 5])
ys, xs = np.where(np.abs(a.astype(int) - bgc).sum(axis=2) > 30)
c = t.crop((max(0, xs.min() - 30), max(0, ys.min() - 30), min(960, xs.max() + 30), min(540, ys.max() + 30)))
k = min(600 / c.width, 470 / c.height); c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
cov = Image.new('RGB', CFG['COVER'], bgc); cov.paste(c, ((630 - c.width) // 2, (500 - c.height) // 2))
print('INFO cover = title screen, content', xs.min(), xs.max(), ys.min(), ys.max())
cov.save(OUT + '/cover-630x500.png')
check(Image.open(OUT + '/cover-630x500.png').size == (630, 500), 'cover 630x500')
sheet.paste(cov.resize((315, 250)), (562, 550))
sheet.save(OUT + '/contact-sheet.png')

# ---- Short ---- (only when a capture came back)
if not os.path.exists(SHORT + '/raw.webm'):
    print('INFO no Short capture in this run'); print('RESULT FAIL %d' % fails if fails else 'RESULT PASS'); sys.exit(1 if fails else 0)
marks = {m['name']: m['t'] for m in json.load(open(SHORT + '/marks.json'))}
o = marks['opening']
# (start, end, caption) in capture seconds; opening times = title.js OP.T_* (ident 0, seven 8.2, title 17)
# (start, end, caption, zoom) in capture seconds; opening times = title.js OP.T_* (ident 0, seven 8.2, title 17).
# zoom: fights cropped to the centre 720x540 so the fighters read on a phone; menus and opening stay whole
segs = [
    (o + 0.0, o + 2.6, '', 0),
    (o + 8.2, o + 17.0, '', 0),
    (o + 17.2, o + 19.2, '', 0),
    (marks['select'] + 0.3, marks['select'] + 5.0, 'PICK YOUR STYLE', 0),
    (marks['fight_swirl'] + 1.0, marks['fight_swirl'] + 13.0, 'EVERY HIT|REPAINTS THE STAGE', 1),
    (marks['fight_wave'] + 1.0, marks['fight_wave'] + 11.0, 'OWN THE STAGE|UNLEASH YOUR SUPER', 1),
    (marks['end_wave'] - 3.0, marks['endhold_wave'], 'ONE PAINTER|LEFT STANDING', 1),
    (o + 17.6, o + 21.0, 'FREE ON ITCH.IO|ONLINE 1V1 WITH ROOM CODES', 0),
]
segs = [(a, min(b, a + 14), c, z) for a, b, c, z in segs]
total = sum(x[1] - x[0] for x in segs)
check(total < 59, f'Short length {total:.1f} s (< 60)')
W, H = CFG['SHORT']; GY = CFG['GAME_Y'] - 100; GH = 810
fc, cat, t = [], '', 0.0
draws = []
def esc(s): return s.replace(':', r'\:').replace("'", r"\'")
def fit(txt, size, maxw=1000):
    # shrink until the line fits the Short's width (Arial Black, measured)
    while ImageFont.truetype(CFG['FONT'], size).getlength(txt) > maxw: size -= 2
    return size
for i, (a, b, cap, z) in enumerate(segs):
    # every segment ends 1080x810: fights cropped 720x540 -> 1080x810, the rest 1080x608 padded with the game's dark
    vf = 'crop=720:540:120:0,scale=1080:810:flags=lanczos' if z else f"scale=1080:608:flags=lanczos,pad=1080:810:0:101:color={CFG['INK']}"
    fc.append(f'[0:v]trim=start={a:.3f}:end={b:.3f},setpts=PTS-STARTPTS,fps={CFG["FPS"]},{vf},setsar=1[v{i}];[0:a]atrim=start={a:.3f}:end={b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.08,afade=t=out:st={b - a - 0.12:.3f}:d=0.12[a{i}]')
    cat += f'[v{i}][a{i}]'
    lines_ = [c for c in cap.split('|') if c]
    for j, line in enumerate(lines_):
        gold = j == 1 and i == len(segs) - 1
        fsz = fit(line, 46 if gold else 70)
        y = GY + GH + 70 + j * 92
        draws.append(f"drawtext=fontfile={CFG['FONT']}:text='{esc(line)}':fontsize={fsz}:fontcolor={CFG['GOLD'] if gold else CFG['TEXT_COL']}:borderw=6:bordercolor={CFG['INK']}:x=(w-tw)/2:y={y}:enable='between(t,{t:.3f},{t + b - a:.3f})'")
    t += b - a
fc.append(f'{cat}concat=n={len(segs)}:v=1:a=1[cv][ca]')
fc.append(f'[cv]split[bg0][fg0];[bg0]scale=-2:{H},crop={W}:{H},boxblur=24:2,eq=brightness=-0.32:saturation=0.8[bg];[fg0]null[fg]')
title = f"drawtext=fontfile={CFG['FONT']}:text='SHAPE UP':fontsize=150:fontcolor={CFG['TEXT_COL']}:borderw=12:bordercolor={CFG['INK']}:x=(w-tw)/2:y={GY - 260}"
fc.append(f'[bg][fg]overlay=0:{GY},{title},' + ','.join(draws) + ',format=yuv420p[vout]')
fc.append(f"[ca]loudnorm=I={CFG['LUFS']}:TP=-1.5:LRA=11,aresample=48000[aout]")
os.makedirs(OUT + '/short', exist_ok=True)
mp4 = OUT + '/short/shape-up-short-1080x1920.mp4'
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', SHORT + '/raw.webm', '-filter_complex', ';'.join(fc), '-map', '[vout]', '-map', '[aout]',
       '-c:v', 'libx264', '-preset', 'ultrafast' if FAST else 'slow', '-crf', '18', '-profile:v', 'high', '-r', str(CFG['FPS']), '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', mp4]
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
