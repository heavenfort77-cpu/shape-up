"""A1: add painted poses to an existing moves7.js without touching the frames already in it (their WebP bytes stay the same).
New frames get the same steps as the others: edge tint (make_moves_js.trim), colour grade (sprite_color), WebP. Also moves the anchor x of
walk0-3 (anchors_a1.json) and, with --super2, swaps in the new super strikes (superHit2 under the name superHit).
Usage: python3 add_moves7.py <game dir> <moves dir with PNGs, anchors.json, anchors_a1.json> [--super2]   (needs numpy, pillow, scipy)"""
import base64, io, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
G, D, SUPER2 = sys.argv[1], sys.argv[2], '--super2' in sys.argv
os.environ['MOVES_DIR'] = D; sys.path.insert(0, os.path.join(G, 'tools'))
from PIL import Image
# order = the MOVE_POSES tail in index.html
NEW = ['lightRec', 'heavySwing', 'heavyRec', 'sweepSwing', 'sweepRec', 'specSwing', 'specRec', 'riseSwing', 'riseRec', 'backSwing', 'backRec', 'superRec', 'walk4', 'walk5', 'walk6', 'walk7', 'idle1', 'jumpTop', 'land', 'hitRec', 'guardIn']
# --r2: only the rising attack and super in-betweens (2026-12-24); not every painter has each one. The A1 pictures must already be packed.
R2 = ['riseIn', 'riseUp', 'riseFall', 'superIn', 'superSwing', 'superFall'] if '--r2' in sys.argv else None
if R2: NEW = R2
# --tops <file.json {painter: {pose: {200: anchors, 120: anchors}}}>: only replaces those packed pictures (props whose cut-off top was put back, 2026-12-24)
TOPS = json.load(open(sys.argv[sys.argv.index('--tops') + 1])) if '--tops' in sys.argv else None
if TOPS: NEW = []
# WebP quality and alpha quality: in-betweens show for 3-10 frames, so they are packed harder (half the size, colour error 18.3 against 17.0 rms)
Q_NEW, Q_KEY = (75, 70), (88, 100)
# --redo dot: also repacks that painter's older pictures (Pointelle: colour patches, see DOTTED in make_moves_js.py)
REDO = sys.argv[sys.argv.index('--redo') + 1].split(',') if '--redo' in sys.argv else []
ABSENT = {('howl', 'backSwing')}
FILE = {'swirl': 'nocturne'}
def tools():
    # the two tools' own functions, read from source: make_moves_js writes a file on import, so only its trim part is run
    src = open(os.path.join(G, 'tools', 'make_moves_js.py')).read(); ns = {'__file__': os.path.join(G, 'tools', 'make_moves_js.py')}
    exec(src[:src.index("out = ['// generated")], ns)
    sc = open(os.path.join(G, 'tools', 'sprite_color.py')).read(); a = "'WEBP', quality=88)"; assert sc.count(a) == 1
    n2 = {'__name__': 'sprite_color'}; exec(sc.replace(a, "'WEBP', quality=Q[0], alpha_quality=Q[1], method=6)"), n2)
    return ns['trim'], ns['TRIM'], n2, ns['DOTTED']
def one(job):
    sid, f, p, h, q = job; trim, TRIM, sc, DOTTED = tools(); sc['Q'] = q
    im = trim(Image.open(f'{D}/{f}_{p}_{h}.png').convert('RGBA'), TRIM[h], sid in DOTTED); b = io.BytesIO(); im.save(b, 'PNG')
    return sc['grade']((sid, base64.b64encode(b.getvalue()).decode()))
if __name__ == '__main__':
    A = json.load(open(f'{D}/anchors.json')); AX = json.load(open(f'{D}/anchors_a1.json')); path = os.path.join(G, 'moves7.js'); s = open(path).read()
    parts = re.split(r'(?m)^(  \w+: \{)$', s); jobs, todo = [], []
    for i in range(1, len(parts), 2):
        sid = parts[i].strip().split(':')[0]; f = FILE.get(sid, sid); body = parts[i + 1]
        # ONLY env: test packs with one painter
        if os.environ.get('ONLY', sid) != sid: continue
        for w, v in AX[sid].items():
            for h in ('200', '120'):
                body, n = re.subn(rf"(?m)^(    {w}: .*?h{h}: {{ w: \d+, h: \d+, ax: )-?\d+", rf"\g<1>{v[h]['ax']}", body); assert n == 1, (sid, w, h, n)
        for p in NEW:
            if (sid, p) in ABSENT or (R2 and p not in A[sid]): continue
            assert not re.search(rf'(?m)^    {p}: ', body), (sid, p, 'already packed')
            todo.append((i + 1, sid, p, p)); jobs += [(sid, f, p, h, Q_NEW) for h in (200, 120)]
        for p in (TOPS or {}).get(sid, {}): todo.append((i + 1, sid, p, p)); jobs += [(sid, f, p, h, Q_KEY) for h in (200, 120)]
        if SUPER2 and 'superHit2' in A[sid]: todo.append((i + 1, sid, 'superHit', 'superHit2')); jobs += [(sid, f, 'superHit2', h, Q_KEY) for h in (200, 120)]
        if sid in REDO:
            # pictures already packed: same size and anchors, new picture bytes from the approved paintings
            for p in re.findall(r'(?m)^    (\w+): \{', body):
                if p in NEW or (p == 'superHit' and SUPER2 and 'superHit2' in A[sid]): continue
                todo.append((i + 1, sid, p, None)); jobs += [(sid, f, p, h, Q_KEY) for h in (200, 120)]
        parts[i + 1] = body
    with ProcessPoolExecutor(os.cpu_count()) as ex: R = list(ex.map(one, jobs, chunksize=2))
    for n, (i, sid, name, src) in enumerate(todo):
        if src is None:
            for k, h in enumerate((200, 120)):
                parts[i], m = re.subn(rf"(?m)^(    {name}: .*?h{h}: \{{[^}}]*?base64,)[^']+", lambda x: x[1] + R[2 * n + k], parts[i]); assert m == 1, (sid, name, h)
            continue
        c = []
        for k, h in enumerate((200, 120)):
            a = (TOPS[sid] if TOPS else A[sid])[src][str(h)]; c.append(f"h{h}: {{ w: {a['w']}, h: {a['h']}, ax: {a['ax']}, ay: {a['ay']}, src: 'data:image/webp;base64,{R[2 * n + k]}' }}")
        line = f"    {name}: {{ {', '.join(c)} }},\n"
        if name == src and not TOPS: at = parts[i].index('  },'); parts[i] = parts[i][:at] + line + parts[i][at:]
        else: parts[i], m = re.subn(rf'(?m)^    {name}: .*\n', lambda _: line, parts[i]); assert m == 1
    open(path, 'w').write(''.join(parts)); print(f'added {len(todo)} poses, moves7.js {len(s) // 1024} KB > {os.path.getsize(path) // 1024} KB')
