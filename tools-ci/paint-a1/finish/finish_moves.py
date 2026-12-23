"""Move frames: real Pigment renders -> graded (the SAME colour shift as the approved sprite, fitted once on it, so frames
never change colour), style outline as in finish.py, ONE scale per fighter (stance frame 200 px tall, every pose the same
factor), foot anchor per frame. Writes moves/<fid>_<pose>_{200,120}.png + anchors.json and the play-size read.
Usage: python3 finish_moves.py <fid> <render dir>"""
import os, sys, json, numpy as np
from PIL import Image
from scipy import ndimage
from scipy.cluster.vq import kmeans2
from skimage.color import rgb2lab, lab2rgb
import grade_lib as gl, paint_styles as ps, paint_nocturne as pn
fid, rdir = sys.argv[1:3]
# M7: POSES env (space separated) for the extra poses; finish needs stance in the list (it sets the fighter's scale)
POSES = os.environ.get('POSES', 'stance lightWind lightHit specWind specHit def superWind superHit').split()
# same values as grade.py / finish.py (approved sprites)
ALPHA = {'nocturne': .7, 'grid': .4, 'constellation': .5, 'mosaic': .9, 'wave': .5, 'howl': .9, 'dot': .5}
SKIN_D0, SKIN_D1, OUT_EXTRA = 14, 26, 8
# stance height in px for the 200 LOD; the 120 LOD uses the same factor times 120/200
STANCE_H = 200
# rows from the bottom (share of the frame height) that hold the feet, for the anchor x
FOOT_ROWS = .06
STAGES = (('night', (34, 44, 78)), ('neutral', (120, 112, 100)))
OUTD = os.environ.get('OUTD', '/mnt/project-files/art-study/fighters/roster/moves'); os.makedirs(OUTD, exist_ok=True)
# one colour shift for the fighter: clusters of the approved sprite and their targets in the painting's palette
ap = np.asarray(Image.open(f'/mnt/project-files/art-study/fighters/roster/pigment-r11/f6/transparent/{fid}_f6.png').convert('RGBA')).astype(float) / 255
apx = rgb2lab(ap[:, :, :3])[ap[:, :, 3] > .05]
c, _ = kmeans2(apx[np.random.default_rng(0).choice(len(apx), min(len(apx), 30000), replace=False)], 10, seed=1, minit='++')
rl, _ = gl.refpal(fid); tgt = rl[np.sqrt(((c[:, None] - rl[None]) ** 2).sum(2)).argmin(1)]
skin = rgb2lab(np.array([[240, 189, 173], [233, 170, 152], [227, 156, 132], [222, 185, 128]]).reshape(-1, 1, 3) / 255).reshape(-1, 3)
lum = lambda a: a @ [.2126, .7152, .0722]
def grade(im):
    m = im[:, :, 3] > .05
    if fid == 'howl':
        # Wail: the Scream gradient map, with the lightness range of the approved sprite (not per frame)
        L = im[:, :, :3] @ [.2126, .7152, .0722]; La = ap[:, :, :3] @ [.2126, .7152, .0722]; lo, hi = np.percentile(La[ap[:, :, 3] > .05], [2, 98])
        t = np.clip((L - lo) / (hi - lo), 0, 1); xs = [s[0] for s in gl.SCREAM_MAP]
        out = np.stack([np.interp(t, xs, [s[1][k] for s in gl.SCREAM_MAP]) for k in range(3)], -1) / 255
        return np.dstack([np.where(m[..., None], out, im[:, :, :3]), im[:, :, 3]])
    L = rgb2lab(im[:, :, :3]); px = L[m]
    d = np.sqrt(((px[:, None] - c[None]) ** 2).sum(2)); w = np.exp(-d / 8); w /= w.sum(1, keepdims=True)
    sh = w @ (tgt - c) * ALPHA[fid]
    ds = np.sqrt(((px[:, None] - skin[None]) ** 2).sum(2)).min(1); sh *= np.clip((ds - SKIN_D0) / (SKIN_D1 - SKIN_D0), 0, 1)[:, None]
    out = L.copy(); out[m] = px + sh
    return np.dstack([np.clip(lab2rgb(out), 0, 1), im[:, :, 3]])
def outline(a):
    a = a * 255; m = a[:, :, 3] > 100; mm = ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=4))
    ring = ndimage.binary_dilation(mm, iterations=OUT_EXTRA) & ~mm
    lit = 'chrome' if fid == 'nocturne' else ps.OUTLINE[fid][0]
    col = (110, 170, 230) if fid == 'nocturne' else (pn.REAL[lit][:3] if lit in pn.REAL else pn._km(lit))
    a[ring, :3] = col; a[ring, 3] = 255
    edge = ndimage.binary_dilation(mm, iterations=OUT_EXTRA + 1) & ~ndimage.binary_dilation(mm, iterations=OUT_EXTRA)
    a[edge, :3] = col; a[edge, 3] = 128
    return Image.fromarray(a.astype(np.uint8))
# brightness (leo 2026-12-21: moves brighter than the muted arenas, in the artist's colour): one lift per fighter, fitted on the
# graded stance so its median lightness reaches the approved sprite + LIFT_L and its accent chroma (90th pct) reaches
# max(approved, MIN_ACCENT_C) + LIFT_C. Lightness: L' = 100 - (100 - L) * s (darks keep their order); chroma scaled. Skin kept.
LIFT_L, LIFT_C, MIN_ACCENT_C = 2.0, 4.0, 30.0
def lc(a):
    m = a[:, :, 3] > .5; lab = rgb2lab(a[:, :, :3])[m]; return np.median(lab[:, 0]), np.percentile(np.hypot(lab[:, 1], lab[:, 2]), 90)
def brighten(a, s, cs):
    m = a[:, :, 3] > .05; lab = rgb2lab(a[:, :, :3]); px = lab[m]
    ds = np.sqrt(((px[:, None] - skin[None]) ** 2).sum(2)).min(1); w = np.clip((ds - SKIN_D0) / (SKIN_D1 - SKIN_D0), 0, 1)
    nl = 100 - (100 - px[:, 0]) * s; px[:, 0] = px[:, 0] + (nl - px[:, 0]) * w; px[:, 1:] *= (1 + (cs - 1) * w)[:, None]
    lab[m] = px; return np.dstack([np.clip(lab2rgb(lab), 0, 1), a[:, :, 3]])
L0, C0 = lc(np.asarray(Image.open(f'/mnt/project-files/art-study/fighters/roster/final-r11-graded/{fid}_200.png').convert('RGBA')).astype(float) / 255)
# M8 knockdown (New-Moves-N1.md: a downed figure): the painted recoil frame is tipped backward onto the floor by this many
# degrees (counter-clockwise, fighters face right), per the painter's knockdown shape
KD_ROT = {'nocturne': 80, 'grid': 90, 'constellation': 75, 'mosaic': 90, 'wave': 80, 'howl': 80, 'dot': 60}
# B1: frames where a limb pokes out of a long dress as a separate island (Pointelle's foot under the hem): islands smaller
# than ISLAND_AREA of the body and further than ISLAND_GAP px (raw render) from it are cleared; the attack effect shows the kick
ISLAND_DROP, ISLAND_AREA, ISLAND_GAP = {('dot', 'lowHit'), ('dot', 'sweepHit'), ('dot', 'sweepSwing'), ('dot', 'sweepRec')}, .03, 12
def drop_islands(im):
    a = np.asarray(im).copy(); m = a[:, :, 3] > 20; lab, n = ndimage.label(m)
    if n < 2: return im
    sz = ndimage.sum(m, lab, range(1, n + 1)); big = int(np.argmax(sz)) + 1; near = ndimage.binary_dilation(lab == big, iterations=ISLAND_GAP)
    for i in range(1, n + 1):
        if i != big and sz[i - 1] < ISLAND_AREA * sz[big - 1] and not (near & (lab == i)).any(): a[lab == i] = 0
    return Image.fromarray(a)
def load(p):
    im = Image.open(f'{rdir}/{fid}_{p}.png').convert('RGBA')
    if (fid, p) in ISLAND_DROP: im = drop_islands(im)
    if p == 'knockdown': im = im.rotate(KD_ROT[fid], resample=Image.BICUBIC, expand=True)
    return grade(np.asarray(im).astype(float) / 255)
graded = {p: load(p) for p in POSES}
# fitted on the dullest frame (lowest lightness, lowest accent chroma), so every frame reaches the target
# M8: LIFT_POSES (space separated) fits the lift on those poses only, so adding poses never changes approved frames
LIFT_POSES = os.environ.get('LIFT_POSES', '').split() or POSES
mets = {p: lc(graded[p]) for p in LIFT_POSES}; pL = min(mets, key=lambda p: mets[p][0]); pC = min(mets, key=lambda p: mets[p][1])
Lt, Ct = L0 + LIFT_L, max(C0, MIN_ACCENT_C) + LIFT_C; s_l, c_s = 1.0, 1.0
for _ in range(8):
    Lb = lc(brighten(graded[pL], s_l, c_s))[0]; s_l = min(1.0, s_l * (100 - Lt) / max(1e-3, 100 - Lb))
    Cb = lc(brighten(graded[pC], s_l, c_s))[1]; c_s = max(1.0, c_s * Ct / max(1e-3, Cb))
print('lift', fid, 'approved L/C', round(L0), round(C0), 'dullest', pL, round(mets[pL][0]), pC, round(mets[pC][1]), 's_l', round(s_l, 3), 'c_s', round(c_s, 3))
full = {}
for p in POSES:
    o = outline(brighten(graded[p], s_l, c_s)); full[p] = o.crop(o.getbbox())
k = STANCE_H / full['stance'].height; anchors = {}; read = {}
for p, f in full.items():
    for h, kk in ((200, k), (120, k * 120 / 200)):
        sp = f.resize((max(1, round(f.width * kk)), max(1, round(f.height * kk))), Image.LANCZOS); sp.save(f'{OUTD}/{fid}_{p}_{h}.png')
        al = np.asarray(sp)[:, :, 3] > 128; rows = np.nonzero(al.any(1))[0]; foot = rows.max()
        band = al[max(0, int(foot - FOOT_ROWS * sp.height)):foot + 1]; xs = np.nonzero(band)[1]
        anchors.setdefault(p, {})[str(h)] = {'w': sp.width, 'h': sp.height, 'ax': int(round((np.percentile(xs, 2) + np.percentile(xs, 98)) / 2)), 'ay': int(foot)}
        if h == 200:
            b_ = np.asarray(sp).astype(float) / 255; mk = ndimage.binary_fill_holes(b_[:, :, 3] > .5); rg = mk & ~ndimage.binary_erosion(mk, iterations=2)
            read[p] = {sn: round(100 * float((np.abs(lum(b_[:, :, :3])[rg] - lum(np.array(cc) / 255)) > .15).mean())) for sn, cc in STAGES}
A = json.load(open(f'{OUTD}/anchors.json')) if os.path.exists(f'{OUTD}/anchors.json') else {}
A[{'nocturne': 'swirl'}.get(fid, fid)] = anchors; json.dump(A, open(f'{OUTD}/anchors.json', 'w'), indent=1)
print('scale', round(k, 4), 'edge read', read)
