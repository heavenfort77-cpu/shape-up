"""The five store screenshots from the candidates, plus the cover check.
Usage: python3 pick.py <cand dir> <out dir> <test|final> [picks.json]
picks.json (written after a look at candidates.jpg) names five candidates: {"select": "select_grid.png", "vs": "...", "super": "...", "special": "...", "ko": "..."}
Without it the script picks by rule. A test run stamps every picture and file name TEST ONLY."""
import glob, json, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat
D, OUT, MODE = sys.argv[1:4]
P = json.load(open(sys.argv[4])) if len(sys.argv) > 4 and os.path.exists(sys.argv[4]) else {}
# picture size, and itch.io's cover size
SIZE, COVER = (1920, 1080), (630, 500)
# mean difference (0-255) up to which a freshly rendered cover counts as the approved one
COVER_SAME = 3.0
fails = 0
def check(ok, t):
    global fails; fails += not ok; print(('PASS ' if ok else 'FAIL ') + t)
meta = [m for f in sorted(glob.glob(D + '/meta-*.json')) for m in json.load(open(f))]
os.makedirs(OUT, exist_ok=True)
used = set()
def rank(m, kind):
    # a clear picture: fighters near each other, both still in the fight, a painter and an arena not shown yet
    s = 0
    if kind in ('super', 'special'): s += 40 if 70 < m['gap'] < 260 else 0; s += min(m['hp']) / 10; s += {'super3': 60, 'super2': 30}.get(m['kind'], 0)
    if kind == 'special': s -= 15 if m['names'][0] == m['names'][1] else 0
    return s - 50 * len(used & set(m.get('ids', []))) - 80 * (('stage', m.get('stage')) in used)
KINDS = [('super', ('super3', 'super2', 'super1', 'plate3')), ('vs', ('vs',)), ('special', ('special',)), ('ko', ('ko',)), ('select', ('select',))]
got = {}
for kind, ks in KINDS:
    c = [m for m in meta if m['kind'] in ks]
    if kind in P: c = [m for m in meta if m['name'] == P[kind]]
    if not c: check(False, f'no picture for "{kind}"' + (f' named {P[kind]}' if kind in P else '')); continue
    m = max(c, key=lambda m: rank(m, kind)); got[kind] = m
    if kind != 'select': used |= set(m['ids']); used.add(('stage', m['stage']))
test = MODE != 'final'
def name(kind, m):
    n = '-vs-'.join(m['names']) + ('-' + m['move'] if m.get('move') and kind != 'ko' else '') if kind != 'select' else 'choose-your-painter'
    return {'vs': 'versus-screen-', 'ko': 'knockout-'}.get(kind, '') + n.lower().replace(' ', '-')
for i, kind in enumerate([k for k in ('super', 'vs', 'special', 'ko', 'select') if k in got], 1):
    m = got[kind]; im = Image.open(f"{D}/{m['name']}").convert('RGB'); check(im.size == SIZE, f"screenshot {i} {kind}: {m['name']} {im.size[0]}x{im.size[1]}")
    if test:
        q = ImageDraw.Draw(im); f = ImageFont.load_default(64); q.rectangle((0, 980, 1920, 1080), fill='#c00'); q.text((960, 1030), 'TEST ONLY: not the final build', fill='#fff', font=f, anchor='mm')
    im.save(f"{OUT}/{'TEST-ONLY-' if test else ''}shape-up-{i}-{name(kind, m)}.png", optimize=True)
check(len(got) == 5, f'{len(got)} of 5 screenshots')
json.dump({k: m['name'] for k, m in got.items()}, open(OUT + '/picks-used.json', 'w'), indent=1)
# cover: the approved picture ships; a render from this build's own title.js only proves the title art has not moved away from it
here = os.path.dirname(os.path.abspath(__file__)); a = Image.open(here + '/cover-approved.png').convert('RGB'); a.save(OUT + '/cover-630x500.png'); check(a.size == COVER, 'cover 630x500, the picture leo approved 2026-12-23')
if os.path.exists(D + '/cover-render.png'):
    d = sum(ImageStat.Stat(ImageChops.difference(a, Image.open(D + '/cover-render.png').convert('RGB'))).mean) / 3
    check(d <= COVER_SAME, f'cover matches this build\'s title art (mean difference {d:.2f} of 255)')
else: check(False, 'cover not rendered from this build')
print(f'RESULT FAIL {fails}' if fails else 'RESULT PASS'); sys.exit(1 if fails else 0)
