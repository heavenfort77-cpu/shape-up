"""Route A for the select cards: real Pigment card render -> background colours pulled toward the painting's palette
(Wail: Scream gradient map), then the approved graded fighter sprite (graded/<id>.png, same strokes at full size) laid
over at the card's own fighter transform. Writes cards_final/<id>.png and a play-size edge-read report."""
import json, os, sys, numpy as np
from PIL import Image
from scipy import ndimage
from scipy.cluster.vq import kmeans2
from skimage.color import rgb2lab, lab2rgb
import make_card_paint as mp
import grade_lib as gl

# ---------------- CONFIG ----------------
# share of the way each background colour cluster moves to the nearest palette colour
BG_ALPHA = {'nocturne': .6, 'grid': .5, 'constellation': .5, 'mosaic': .85, 'wave': .5, 'howl': 1.0, 'dot': .6}
# number of background colour clusters
K = 12
# in-game card size px for the read check; edge ring px at that size; min Lab difference that counts as read
SMALL, RING, READ_DE = (195, 170), 2, 15
# cards whose fighter edge read is under RING_BELOW get a dark ring in the style's line colour (RGB), RING_W px at 800
RING_BELOW, RING_W = .6, 4
RING_RGB = {'grid': (17, 17, 17), 'wave': (35, 50, 62), 'nocturne': (24, 33, 46), 'dot': (22, 51, 66), 'constellation': (17, 17, 17),
            'mosaic': (42, 29, 14), 'howl': (18, 26, 28)}
# cards measured under RING_BELOW without a ring (c2 run: grid .33, wave .49; all others .62-.94)
RING_FIDS = ['grid', 'wave']
# border px trimmed from each side (Pigment leaves the canvas edge unpainted), then scaled back to the card size
TRIM = 24
# ----------------------------------------
SRC = sys.argv[1] if len(sys.argv) > 1 else 'cardr'; OUT = 'cards_final'; os.makedirs(OUT, exist_ok=True)
def grade_bg(fid, rgb, keep):
    if fid == 'howl': return gl.scream_map_rgb(rgb, keep)
    L = rgb2lab(rgb); px = L[~keep]; rl, _ = gl.refpal(fid)
    smp = px[np.random.default_rng(0).choice(len(px), min(len(px), 30000), replace=False)]
    c, _ = kmeans2(smp, K, seed=1, minit='++'); tgt = rl[np.sqrt(((c[:, None] - rl[None]) ** 2).sum(2)).argmin(1)]
    out = L.copy(); ch = 50000; P = L.reshape(-1, 3); O = out.reshape(-1, 3)
    for i in range(0, len(P), ch):
        d = np.sqrt(((P[i:i + ch, None] - c[None]) ** 2).sum(2)); w = np.exp(-d / 8); w /= w.sum(1, keepdims=True)
        O[i:i + ch] = P[i:i + ch] + w @ (tgt - c) * BG_ALPHA[fid]
    return np.clip(lab2rgb(out), 0, 1)
res = {}
for fid in ['nocturne', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot']:
    mp.R.seed(mp.SEED); mp.pf.R.seed(mp.SEED); mp.fighter(fid); s, tx, ty = mp.XF[fid]
    spr = Image.open(f'graded/{fid}.png').convert('RGBA'); n = round(spr.width * s)
    lay = Image.new('RGBA', (mp.CW, mp.CH), (0, 0, 0, 0))
    big = spr.resize((n, round(spr.height * s)), Image.LANCZOS); lay.paste(big, (round(tx), round(ty)), big)
    a = np.asarray(lay).astype(float) / 255; fm = a[:, :, 3] > .5
    rgb = np.asarray(Image.open(f'{SRC}/card_{fid}.png').convert('RGB')).astype(float) / 255
    keep = ndimage.binary_dilation(fm, iterations=2)
    bg = grade_bg(fid, rgb, keep)
    out = bg * (1 - a[:, :, 3:]) + a[:, :, :3] * a[:, :, 3:]
    if fid in RING_FIDS:
        rg = ndimage.binary_dilation(fm, iterations=RING_W) & ~fm; out[rg] = np.array(RING_RGB[fid]) / 255
    im = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
    im = im.crop((TRIM, TRIM, mp.CW - TRIM, mp.CH - TRIM)).resize((mp.CW, mp.CH), Image.LANCZOS); im.save(f'{OUT}/{fid}.png')
    fm = np.asarray(Image.fromarray(fm).crop((TRIM, TRIM, mp.CW - TRIM, mp.CH - TRIM)).resize((mp.CW, mp.CH), Image.NEAREST))
    # play-size read: Lab difference between the fighter's edge ring and the background ring just outside it
    sm = np.asarray(im.resize(SMALL, Image.LANCZOS)).astype(float) / 255; L = rgb2lab(sm)
    m = np.asarray(Image.fromarray(fm).resize(SMALL, Image.NEAREST))
    inn = m & ~ndimage.binary_erosion(m, iterations=RING); outr = ndimage.binary_dilation(m, iterations=RING) & ~m
    di = ndimage.distance_transform_edt(~inn, return_indices=True)[1]
    ys, xs = np.nonzero(outr); iy, ix = di[0][ys, xs], di[1][ys, xs]
    de = np.sqrt(((L[ys, xs] - L[iy, ix]) ** 2).sum(1)); res[fid] = round(float((de > READ_DE).mean()), 2)
    print(fid, 'edge read', res[fid], flush=True)
json.dump(res, open(f'{OUT}/edge_read.json', 'w'))
