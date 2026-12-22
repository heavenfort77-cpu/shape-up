"""COLOR1: <src dir>/<name>_{far,near}[_phone].png -> <out>/<sid>_c_*.webp + _lum.json (same formats as tools/make_stages.py)."""
import sys, json, base64, numpy as np
from PIL import Image
src, name, sid, out = sys.argv[1:5]; buf = bytearray()
for layer in ('far', 'near'):
    for suf, q in (('', ''), ('_p', '_phone')):
        im = Image.open(f'{src}/{name}_{layer}{q}.png'); im = im.convert('RGB') if layer == 'far' else im; im.save(f'{out}/{sid}_c_{layer}{suf}.webp', 'WEBP', quality=85)
    im = Image.open(f'{src}/{name}_{layer}.png').convert('RGBA'); im = im.resize((-(-im.width // 8), -(-im.height // 8)), Image.LANCZOS)
    a = np.asarray(im).astype(np.int32); lum = (a[..., 0] * 54 + a[..., 1] * 183 + a[..., 2] * 19) >> 8
    buf += int(im.width).to_bytes(2, 'little') + int(im.height).to_bytes(2, 'little') + np.stack([lum, a[..., 3]], -1).astype(np.uint8).tobytes()
json.dump({'b64': base64.b64encode(bytes(buf)).decode()}, open(f'{out}/{sid}_c_lum.json', 'w'))
