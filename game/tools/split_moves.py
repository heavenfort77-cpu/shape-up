"""LOAD1: cut the painted art out of the page. moves7.js (source, not shipped) + sprites.js + cards.js ->
  frames/<id>_<200|120>_<hash>.webp  one animated WebP per fighter and size: frame 0 = the standing sprite (KO pose), then the painted poses
  frames/spare_<hash>.webp           the seven 120 px sprites: stand-ins while (or if) a fighter's own file is missing
  cards/<id>_<hash>.jpg              select cards
  frames-meta.js                     file names, sizes and anchors (FRAME_META)
Picture bytes are copied as they are (no re-encoding). Run after add_moves7.py / sprite_color.py: python3 tools/split_moves.py"""
import base64, glob, hashlib, json, os, re, struct
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SIZES = (200, 120)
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
def save(d, name, ext, b):
    n = f'{d}/{name}_{hashlib.sha256(b).hexdigest()[:8]}.{ext}'; open(f'{G}/{n}', 'wb').write(b); return n
def main():
    for d in ('frames', 'cards'):
        os.makedirs(f'{G}/{d}', exist_ok=True)
        # the double-size files are made elsewhere (fixes/poses-2x) and stay
        for f in glob.glob(f'{G}/{d}/*'):
            if '_400_' not in f and '_n' not in os.path.basename(f): os.remove(f)
    mv, sp, cd = (open(f'{G}/{f}').read() for f in ('moves7.js', 'sprites.js', 'cards.js'))
    b64 = lambda s: base64.b64decode(s, validate=True)
    sprites = {m[1]: (float(m[2]), b64(m[3]), b64(m[4])) for m in re.finditer(r"^  (\w+): \{ ax: ([\d.]+), h200: 'data:image/webp;base64,([^']+)', h120: 'data:image/webp;base64,([^']+)' \}", sp, re.M)}
    cards = {m[1]: b64(m[2]) for m in re.finditer(r"^  (\w+): 'data:image/jpeg;base64,([^']+)'", cd, re.M)}
    meta = {'poses': [], 'f': {}, 'spare': '', 'cards': {k: save('cards', k, 'jpg', v) for k, v in cards.items()}}
    big = json.load(open(f'{G}/tools/frames-400.json'))
    parts = re.split(r'(?m)^  (\w+): \{$', mv); total = 0
    for k in range(1, len(parts), 2):
        pid = parts[k]; o = {'ax': sprites[pid][0]}
        rows = [(m[1], m[2]) for m in re.finditer(r'(?m)^    (\w+): \{ (.*) \},$', parts[k + 1])]; total += len(rows)
        for name, _ in rows:
            if name not in meta['poses']: meta['poses'].append(name)
        for si, h in enumerate(SIZES):
            pics, table = [sprites[pid][1 + si]], []
            for name, line in rows:
                m = re.search(rf"h{h}: \{{ w: (\d+), h: (\d+), ax: ([-\d.]+), ay: ([-\d.]+), src: 'data:image/webp;base64,([^']+)'", line)
                b = b64(m[5]); w, hh, _ = picture(b); assert (w, hh) == (int(m[1]), int(m[2])), (pid, name, h)
                pics.append(b); table += [meta['poses'].index(name), w, hh, float(m[3]) if '.' in m[3] else int(m[3]), float(m[4]) if '.' in m[4] else int(m[4])]
            b = pack(pics); o[h] = {'src': save('frames', f'{pid}_{h}', 'webp', b), 'bytes': len(b), 't': table}
        # LOOK1: the double-size file, only while it is exactly twice today's pictures (after new art it waits for its own new file)
        b = big.get(pid)
        if b and len(b['t']) == len(o[200]['t']) and all(y == (x if j % 5 == 0 else 2 * x) for j, (x, y) in enumerate(zip(o[200]['t'], b['t']))) and os.path.getsize(f"{G}/{b['src']}") == b['bytes']: o[400] = b
        else: print('no double-size file for', pid)
        meta['f'][pid] = o
    assert set(meta['f']) == set(sprites) == set(cards) and total * 2 == mv.count('data:image/webp'), 'a picture was missed'
    meta['ids'] = list(sprites); sb = pack([v[2] for v in sprites.values()]); meta['spare'] = save('frames', 'spare', 'webp', sb); meta['spareBytes'] = len(sb)
    # NEW1: the repainted fighters (tools/pack_fighter.py) stay as they are
    np = f'{G}/tools/frames-new.json'
    if os.path.exists(np):
        new = json.load(open(np)); old = meta['poses']; at = {}
        for i, p in enumerate(new['poses']):
            if p not in old: old.append(p)
            at[i] = old.index(p)
        for f in new['n'].values():
            for z in ('400', '200', '120'): f[z]['t'] = [at[v] if j % 5 == 0 else v for j, v in enumerate(f[z]['t'])]
        meta['n'] = new['n']
    open(f'{G}/frames-meta.js', 'w').write("// generated by tools/split_moves.py: painted art files; t = per picture [pose, w, h, anchor x, anchor y] in px\n'use strict';\nconst FRAME_META = " + json.dumps(meta, separators=(',', ':')) + ';\n')
    print(f"{total} poses, " + ', '.join(f"{k} {v[200]['bytes'] // 1024}/{v[120]['bytes'] // 1024} KB" for k, v in meta['f'].items()), '; meta', os.path.getsize(f'{G}/frames-meta.js') // 1024, 'KB')
main()
