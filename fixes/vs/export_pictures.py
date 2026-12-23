"""VS1: the approved select-card paintings (800x700 PNG, project files) -> game/vs/<id>_<hash>.webp at screen size, and the file table in vscard.js.
Same paintings, only scaled. Usage: python3 export_pictures.py <folder of *-card.png> <game dir>"""
import glob, hashlib, io, os, re, sys
from PIL import Image
src, G = sys.argv[1], sys.argv[2]; os.makedirs(G + '/vs', exist_ok=True); rows = []; total = 0
for f in glob.glob(G + '/vs/*.webp'): os.remove(f)
for p in ['swirl', 'grid', 'wave', 'mosaic', 'howl', 'dot', 'constellation']:
    b = io.BytesIO(); Image.open(f"{src}/{'nocturne' if p == 'swirl' else p}-card.png").convert('RGB').resize((640, 560), Image.LANCZOS).save(b, 'WEBP', quality=78, method=6)
    n = f'{p}_{hashlib.sha256(b.getvalue()).hexdigest()[:8]}.webp'; open(f'{G}/vs/{n}', 'wb').write(b.getvalue()); rows.append(f"{p}: '{n}'"); total += b.tell()
s = open(G + '/vscard.js').read(); s, n = re.subn(r'FILES: \{[^}]*\}', 'FILES: { ' + ', '.join(rows) + ' }', s); assert n == 1; open(G + '/vscard.js', 'w').write(s)
print('7 pictures', total // 1024, 'KB')
