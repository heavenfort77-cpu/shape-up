"""Self-check sheet: per fighter, approved sprite (200) then the 8 finished move frames (200), on the arena fighter-zone tone."""
import sys
from PIL import Image
M = '/mnt/project-files/art-study/fighters/roster'; P = ['stance', 'lightWind', 'lightHit', 'specWind', 'specHit', 'def', 'superWind', 'superHit']
fids = sys.argv[2:]; rows = []
for f in fids:
    ims = [Image.open(f'{M}/final-r11-graded/{f}_200.png').convert('RGBA')] + [Image.open(f'{M}/moves/{f}_{p}_200.png').convert('RGBA') for p in P]
    rows.append(ims)
H = max(i.height for r in rows for i in r) + 16; W = max(sum(i.width + 24 for i in r) for r in rows) + 40
s = Image.new('RGBA', (W, H * len(rows)), (62, 64, 70, 255))
for y, r in enumerate(rows):
    x = 16
    for k, i in enumerate(r):
        s.alpha_composite(i, (x, y * H + H - 8 - i.height)); x += i.width + (48 if k == 0 else 24)
s.convert('RGB').save(sys.argv[1]); print(s.size)
