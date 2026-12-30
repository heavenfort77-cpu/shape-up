"""Contact sheet of the picture candidates. Usage: python3 sheet.py <cand dir> <out.jpg> [kinds, comma list] [at most N per kind and fight]"""
import glob, json, sys
from collections import Counter
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]; kinds = sys.argv[3].split(',') if len(sys.argv) > 3 else None; most = int(sys.argv[4]) if len(sys.argv) > 4 else 3
meta = [m for f in sorted(glob.glob(d + '/meta-*.json')) for m in json.load(open(f))]
n, pick = Counter(), []
for m in meta:
    k = (m['kind'], m.get('from'))
    if (kinds and m['kind'] not in kinds) or n[k] >= most: continue
    n[k] += 1; pick.append(m)
if not pick: sys.exit('no candidates of kind ' + str(kinds))
W, H, C = 480, 270, 4
s = Image.new('RGB', (C * W, -(-len(pick) // C) * (H + 18)), '#111'); q = ImageDraw.Draw(s)
for i, m in enumerate(pick):
    x, y = i % C * W, i // C * (H + 18); s.paste(Image.open(f"{d}/{m['name']}").convert('RGB').resize((W, H)), (x, y)); q.text((x + 4, y + H + 3), f"{m['name']}  {m.get('move', '')} {m.get('mf', '')}", fill='#fff')
s.save(out, quality=88); print('INFO sheet', len(pick), 'of', len(meta), 'pictures')
