"""fit/<sid>_<pose>.png (+ the new KO pictures) -> <out>/frames/<sid>_400_<hash>.webp and its table, same container and picture order as split_moves.py:
picture 0 = the standing sprite, then the poses in the order of FRAME_META. Usage: pack2x.py <out> <sid ...>"""
import io, json, os, re, sys, hashlib, struct, glob
from PIL import Image
G = '/home/user/shape-up/game'; O = sys.argv[1]; src = open(f'{G}/tools/split_moves.py').read(); ns = {'__file__': f'{G}/tools/split_moves.py'}; exec(src[:src.index('def save(')], ns)
META = json.loads(open(f'{G}/frames-meta.js').read().split('FRAME_META = ')[1].rstrip().rstrip(';'))
Q = (80, 90)
def webp(im): b = io.BytesIO(); im.save(b, 'WEBP', quality=Q[0], alpha_quality=Q[1], method=6); return b.getvalue()
for sid in sys.argv[2:]:
    t = META['f'][sid]['200']['t']; pics = [webp(Image.open(f'fit/{sid}_sprite.png'))]; tab = []
    for j in range(0, len(t), 5):
        n = META['poses'][t[j]]; im = Image.open(f'fit/{sid}_{n}.png'); assert im.size == (2 * t[j + 1], 2 * t[j + 2]), (sid, n, im.size); pics.append(webp(im)); tab += [t[j], im.width, im.height, 2 * t[j + 3], 2 * t[j + 4]]
    for i, b in enumerate(pics):
        # the container copy needs the extended form (alpha chunk apart)
        assert b[12:16] == b'VP8X', (sid, i, b[12:16])
    b = ns['pack'](pics); os.makedirs(f'{O}/frames', exist_ok=True)
    for f in glob.glob(f'{O}/frames/{sid}_400_*'): os.remove(f)
    n = f'frames/{sid}_400_{hashlib.sha256(b).hexdigest()[:8]}.webp'; open(f'{O}/{n}', 'wb').write(b)
    p = f'{O}/frames-400.json'; M = json.load(open(p)) if os.path.exists(p) else {}; M[sid] = {'src': n, 'bytes': len(b), 't': tab}; json.dump(M, open(p, 'w'), separators=(',', ':')); print(sid, len(pics), 'pictures', len(b) // 1024, 'KB')
