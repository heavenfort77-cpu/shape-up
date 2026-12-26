import sys, os
from PIL import Image
src, out, C = sys.argv[1], sys.argv[2], int(sys.argv[3]); names = sys.argv[4:]
W = Image.new('RGB', (C * 3, C * len(names)), (62, 74, 92))
for i, n in enumerate(names):
    for k, f in enumerate('01t'):
        a = Image.open(f'{src}/{n}_{f}.png').convert('RGBA'); a.thumbnail((C - 6, C - 6), Image.LANCZOS); W.paste(a, (k * C + (C - a.width) // 2, i * C + (C - a.height) // 2), a)
W.save(out)
