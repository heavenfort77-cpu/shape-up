"""NEW1: one repainted fighter -> game files. python3 tools/pack_fighter.py ID DIR [PAINTING.png]
  DIR/<pose>/g400.png g200.png g120.png and DIR/anchors.json {pose: {"400": [w, h, ax, ay], "200": ..., "120": ...}} (finish.py of the repaint kit)
  -> frames/<id>_n<size>_<hash>.webp (picture 0 = the stance as the standing sprite), and FRAME_META.f in frames-meta.js.
  PAINTING = 1280 x 1120, facing right -> vs/<id>_n_<hash>.webp (640 x 560) and cards/<id>_n_<hash>.jpg (390 x 340).
Clears this fighter's earlier files."""
import glob, hashlib, io, json, os, struct, sys
import numpy as np
from PIL import Image, ImageChops
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# ms per picture if somebody opens the file in a viewer
VIEW_MS = 200
def u24(n): return struct.pack('<I', n)[:3]
def chunk(cc, d): return cc + struct.pack('<I', len(d)) + d + (b'\0' if len(d) & 1 else b'')
def picture(b):
    """still WebP -> (w, h, its ALPH/VP8/VP8L chunks untouched)"""
    assert b[:4] == b'RIFF' and b[8:12] == b'WEBP' and b[12:16] == b'VP8X', 'expected an extended WebP (with alpha)'
    w, h, i, body = int.from_bytes(b[24:27], 'little') + 1, int.from_bytes(b[27:30], 'little') + 1, 30, b''
    while i < len(b):
        n = struct.unpack('<I', b[i + 4:i + 8])[0]; e = i + 8 + n + (n & 1)
        if b[i:i + 4] in (b'ALPH', b'VP8 ', b'VP8L'): body += b[i:e]
        i = e
    return w, h, body
def pack(stills):
    P = [picture(b) for b in stills]; W, H = max(p[0] for p in P), max(p[1] for p in P)
    # frame flags: 2 = do not blend, 1 = clear after showing
    out = chunk(b'VP8X', bytes([0x12, 0, 0, 0]) + u24(W - 1) + u24(H - 1)) + chunk(b'ANIM', b'\0\0\0\0\0\0')
    for w, h, body in P: out += chunk(b'ANMF', u24(0) + u24(0) + u24(w - 1) + u24(h - 1) + u24(VIEW_MS) + b'\3' + body)
    return b'RIFF' + struct.pack('<I', len(out) + 4) + b'WEBP' + out
# WebP quality of colour and of the edge, per size
Q = {400: (80, 90), 200: (90, 95), 120: (90, 95)}
# picture px per body height (sim BODY_H) at each size
U = {400: 400, 200: 200, 120: 120}
# drawn this much smaller: Vektor's spikes made him a head taller than everyone and than his hit area
SMALLER = {'constellation': 1.07}
CARD_Q = 88; VS_Q = 90
def webp(im, q):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q[0], alpha_quality=q[1], method=6); b = b.getvalue(); assert b[12:16] == b'VP8X', 'a picture without see-through parts'; return b
def shrink(im, w, h):
    # colour times alpha while resizing, so no dark or light rim appears
    r, g, b, a = im.split(); m = [ImageChops.multiply(c, a) for c in (r, g, b)]; big = [c.resize((w, h), Image.LANCZOS) for c in m + [a]]; q = np.stack([np.asarray(c).astype('f4') for c in big], -1)
    q[..., :3] = np.clip(q[..., :3] * 255 / np.maximum(q[..., 3:], 1), 0, 255); return Image.fromarray(q.round().astype('u1'), 'RGBA')
def save(d, name, ext, b):
    for f in glob.glob(f'{G}/{d}/{name}_*.{ext}'): os.remove(f)
    n = f'{d}/{name}_{hashlib.sha256(b).hexdigest()[:8]}.{ext}'; open(f'{G}/{n}', 'wb').write(b); return n
def main():
    pid, D = sys.argv[1:3]; mp = f'{G}/frames-meta.js'; head, body = open(mp).read().split('FRAME_META = '); meta = json.loads(body[:body.rindex('}') + 1]); tail = body[body.rindex('}') + 1:]
    assert pid in meta['f'], pid; A = json.load(open(f'{D}/anchors.json')); names = ['stance'] + sorted(p for p in A if p != 'stance')
    page = open(f'{G}/index.html').read(); at = page.index('const MOVE_POSES = ['); known = page[at:page.index('];', at)]
    bad = [p for p in names if f"'{p}'" not in known]; assert not bad, f'the game has no pose {bad}'
    lost = [meta['poses'][i] for i in meta['f'][pid]['200']['t'][::5] if meta['poses'][i] not in A]
    for p in names:
        if p not in meta['poses']: meta['poses'].append(p)
    o = {'ax': round(A['stance']['200'][2] / A['stance']['200'][0], 4)}
    for z in (200, 120, 400):
        pics, t = [], []
        for p in names:
            f = f'{D}/{p}/g{z}.png'; a = A[p].get(str(z))
            if z == 120 and (a is None or not os.path.exists(f)):
                # the phone picture is made here from the 200 one when the kit left it or its foot point out
                b2 = A[p]['200']; a = [round(b2[0] * .6), round(b2[1] * .6), round(b2[2] * .6), round(b2[3] * .6)]; im = shrink(Image.open(f'{D}/{p}/g400.png').convert('RGBA'), a[0], a[1])
            else: im = Image.open(f).convert('RGBA')
            assert [im.width, im.height] == a[:2], (p, z, im.size, a); pics.append(webp(im, Q[z])); t += [meta['poses'].index(p)] + a
        b = pack([pics[0]] + pics); o[str(z)] = {'src': save('frames', f'{pid}_n{z}', 'webp', b), 'bytes': len(b), 'u': round(U[z] * SMALLER.get(pid, 1), 2), 't': t}
    was = meta['f'][pid]
    if len(sys.argv) > 3:
        im = Image.open(sys.argv[3]).convert('RGB'); assert im.size == (1280, 1120), im.size
        b = io.BytesIO(); im.resize((640, 560), Image.LANCZOS).save(b, 'WEBP', quality=VS_Q, method=6); o['vs'] = save('vs', f'{pid}_n', 'webp', b.getvalue())
        b = io.BytesIO(); im.resize((390, 341), Image.LANCZOS).crop((0, 0, 390, 340)).save(b, 'JPEG', quality=CARD_Q); o['card'] = save('cards', f'{pid}_n', 'jpg', b.getvalue())
    else: o.update({k: was[k] for k in ('vs', 'card') if k in was})
    meta['f'][pid] = o
    # the stand-ins (frames/spare) are the stances, copied from each 120 file's first picture without coding them again
    first = []
    for i in meta['ids']:
        b = open(f"{G}/{meta['f'][i]['120']['src']}", 'rb').read(); k = b.index(b'ANMF'); n = int.from_bytes(b[k + 4:k + 8], 'little'); first.append(b[k:k + 8 + n + n % 2])
    W, H = (max(int.from_bytes(f[j:j + 3], 'little') for f in first) for j in (14, 17))
    out = chunk(b'VP8X', bytes([0x12, 0, 0, 0]) + u24(W) + u24(H)) + chunk(b'ANIM', b'\0\0\0\0\0\0') + b''.join(first); b = b'RIFF' + (len(out) + 4).to_bytes(4, 'little') + b'WEBP' + out
    meta['spare'] = save('frames', 'spare', 'webp', b); meta['spareBytes'] = len(b)
    open(mp, 'w').write(head + 'FRAME_META = ' + json.dumps(meta, separators=(',', ':')) + tail)
    print(pid, len(names), 'poses,', ', '.join(f"{z}: {o[str(z)]['bytes'] // 1024} KB" for z in U), '; card' if 'card' in o else '; NO new card picture', '; not painted yet:' if lost else '', *lost)
main()
