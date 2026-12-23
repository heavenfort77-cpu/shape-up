"""Painted arenas (art-study/stages, batch S2) -> game/stages/: per stage the far and near layers as WebP at play size
(desktop) and at the phone scale (_p), plus one repaint-tile strip per painter (TILE_VARIANTS tiles side by side).
The game loads only the picked stage, at match start. Usage: python3 tools/make_stages.py"""
import os, sys, json, base64, numpy as np
from PIL import Image
# WebP quality for the layers and tiles
QUALITY = 85
# stage folder per sim id (sim id 'swirl' is Nocturne)
SRC = {'swirl': 'nocturne', 'grid': 'grid', 'constellation': 'constellation', 'mosaic': 'mosaic', 'wave': 'wave', 'howl': 'howl', 'dot': 'dot'}
# repaint tile variants per painter (VIEW.TILE_VARIANTS)
VARIANTS = 4
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ST = os.path.join(G, '..', 'art-study', 'stages')
sys.path.insert(0, os.path.join(ST, 'tools'))
import stage_check as SC  # noqa: E402  (tile texture painter shared with the stage gate)
out = os.path.join(G, 'stages'); os.makedirs(out, exist_ok=True)
Z = 200 / 110; tw, th = round(960 / 32 * Z) + 1, round(26 * Z)
total = 0
for sid, f in SRC.items():
    for layer in ('far', 'near'):
        for suf, src in (('', f'{f}_{layer}.png'), ('_p', f'{f}_{layer}_phone.png')):
            im = Image.open(os.path.join(ST, f, src))
            if layer == 'far': im = im.convert('RGB')
            p = os.path.join(out, f'{sid}_{layer}{suf}.webp'); im.save(p, 'WEBP', quality=QUALITY); total += os.path.getsize(p)
    # batch S5: luminance + alpha at 1/8 of desktop size (VIEW.WIN_SCALE), for the winner colour field (no pixel readback in the game).
    # Format: per layer (far, near): uint16 LE width, uint16 LE height, then width*height pairs (lum 0-255, alpha 0-255).
    buf = bytearray()
    for layer in ('far', 'near'):
        im = Image.open(os.path.join(ST, f, f'{f}_{layer}.png')).convert('RGBA'); im = im.resize((-(-im.width // 8), -(-im.height // 8)), Image.LANCZOS)
        a = np.asarray(im).astype(np.int32); lum = (a[..., 0] * 54 + a[..., 1] * 183 + a[..., 2] * 19) >> 8
        buf += int(im.width).to_bytes(2, 'little') + int(im.height).to_bytes(2, 'little')
        buf += np.stack([lum, a[..., 3]], -1).astype(np.uint8).tobytes()
    # source for tools/make-win.js (run it after this); not served with the game. JSON {"b64": ...} (the artifact server refuses .bin); same bytes after base64 decode
    p = os.path.join(G, 'tools', 'win-src', f'{sid}_c_lum.json'); open(p, 'w').write(json.dumps({'b64': base64.b64encode(bytes(buf)).decode()})); total += os.path.getsize(p)
    rng = np.random.default_rng(3)
    strip = Image.new('RGBA', (tw * VARIANTS, th), (0, 0, 0, 0))
    for k in range(VARIANTS): strip.paste(SC.tile_tex(f, tw, th, rng), (k * tw, 0))
    p = os.path.join(out, f'tiles_{sid}.webp'); strip.save(p, 'WEBP', quality=90); total += os.path.getsize(p)
print('stages KB', total // 1024, 'tile', tw, th)
