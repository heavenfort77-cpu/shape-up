"""Roster paint: a fighter's Stage 0 (stage0_fighter.py output) + VRoid id/light passes -> Pigment Studio recording,
painted in that fighter's art-style technique (paint_styles.py). Same recording format and stages as Nocturne r4.
Usage: python3 paint_fighter.py <id> PASSDIR STAGE0DIR OUTDIR"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
import paint_nocturne as pn
import paint_nocturne_r4 as r4
from paint_styles import MIX, STYLES, MEDIUM

# ---------------- CONFIG ----------------
# random seed so every run gives the same strokes
SEED = 8
# light thresholds (0-1) for shadow, light and highlight passes
T_MID, T_LITE, T_HI = 0.42, 0.62, 0.84
# flat technique: stroke spacing, length and brush px
FLAT_GAP, FLAT_LEN, FLAT_D = 14, 70, 22
# tiles technique: tile pitch and dab size px
TILE_PITCH, TILE_D = 15, 12
# bands technique: stroke spacing, length, wobble amplitude and period px
BAND_GAP, BAND_LEN, BAND_AMP, BAND_PERIOD = 10, 160, 7, 70
# dots technique: dot pitch and dot size px, share of dots in a contrasting colour
DOT_PITCH, DOT_D, DOT_CONTRAST = 8, 9, .15
# contrasting dot colour per class family (pointillist optical mixing)
CONTRAST = {"navy": "orange", "teal": "coral", "mblue": "orange", "lilac": "yellow", "coral": "teal", "pink": "green",
            "skin_mid": "lilac", "rust": "mblue", "red": "green", "yellow": "lilac"}
# ----------------------------------------

R = random.Random(SEED)
pn.MIX = MIX; r4.MIX = MIX

def load(fid, passdir, sdir, ramps):
    reg = json.load(open(f"{sdir}/paint_regions.json")); W, H = reg["canvas"]
    pn.W, pn.H = W, H
    names = ["bg"] + list(ramps)
    cls = np.zeros((H, W), np.int16)
    idm = np.asarray(Image.open(f"{passdir}/id.png").convert("RGB")).astype(int)
    pal = dict(pn.PART_RGB); pal.update({'shoes': (128, 0, 0), 'accent': (0, 128, 0), 'eyes': (0, 0, 128), 'facelines': (128, 128, 0)})
    keys = list(pal); Pal = np.array([pal[k] for k in keys])
    lab = ((idm[:, :, None, :] - Pal[None, None]) ** 2).sum(-1).argmin(-1)
    light_v = np.asarray(Image.open(f"{passdir}/light.png").convert("L")).astype(float) / 255
    dx, dy = [int(round(a + b)) for a, b in zip(reg["shift"], reg["face_off"])]
    def place(a):
        out = np.zeros((H, W), a.dtype); h, w = a.shape
        ys, xs = slice(max(0, dy), min(H, h + dy)), slice(max(0, dx), min(W, w + dx))
        out[ys, xs] = a[ys.start - dy:ys.stop - dy, xs.start - dx:xs.stop - dx]; return out
    lab = place(lab); light_v = place(light_v)
    yy, xx = np.mgrid[0:H, 0:W]; near = np.zeros((H, W), bool); hx, hy = reg["head"]
    for (ox, oy), r in reg["face_regions"]: near |= np.hypot(xx - hx - ox, yy - hy - oy) < r
    for (cx, cy), r in reg["skin_spots"]: near |= np.hypot(xx - cx, yy - cy) < r
    for k in ("skin", "hair", "eyes", "facelines"):
        if k in names: cls[(lab == keys.index(k)) & near] = names.index(k)
    vroid = cls > 0
    for c, poly, z in reg["regions"]:
        if c not in names: raise SystemExit(f"{fid}: region class {c} has no ramp")
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([tuple(q) for q in poly], fill=1)
        cls[np.asarray(m) > 0] = names.index(c)
    parts = {n: cls == i for i, n in enumerate(names) if n != "bg" and (cls == i).any()}
    return reg, parts, cls > 0, vroid, light_v

def snap_field(tx, ty):
    """flat styles: stroke direction snapped to the nearest screen axis"""
    hor = np.abs(tx) >= np.abs(ty)
    return np.where(hor, 1.0, 0.0), np.where(hor, 0.0, 1.0)

def seeds(mask, gap):
    H, W = mask.shape
    ys, xs = np.mgrid[gap // 2:H:gap, gap // 2:W:gap]
    for y, x in zip(ys.ravel(), xs.ravel()):
        x2, y2 = x + R.uniform(-gap / 3, gap / 3), y + R.uniform(-gap / 3, gap / 3)
        if 0 <= int(x2) < W and 0 <= int(y2) < H and mask[int(y2), int(x2)]: yield x2, y2

def strokes_in(mask, field, gap, length, diam, mix_of, frame, brush="filbert", wobble=0):
    tx, ty = field; out = []; dt = ndimage.distance_transform_edt(mask)
    for x, y in seeds(mask, gap):
        pts = pn.streamline(x, y, tx, ty, mask, length * R.uniform(.6, 1.2))
        if len(pts) < 2: pts = [(x, y), (x + tx[int(y), int(x)] * 4, y + ty[int(y), int(x)] * 4)]
        if wobble:
            q = []
            for i, (px, py) in enumerate(pts):
                a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]; d = math.hypot(b[0] - a[0], b[1] - a[1]) + 1e-6
                nx, ny = -(b[1] - a[1]) / d, (b[0] - a[0]) / d; o = wobble * math.sin(i * 4 / BAND_PERIOD * 2 * math.pi)
                q.append((px + nx * o, py + ny * o))
            pts = q
        dd = min(diam, max(4, dt[int(y), int(x)] * 1.8))
        kw = {"filbert_sweep": True} if brush == "filbert" else ({"round_pressure": True} if brush == "round" else {})
        out.append(r4.S(brush, mix_of(x, y), dd, pn.taper(pts, .95, .4), frame, **kw))
    return out

def paint(fid, passdir, sdir):
    st = STYLES[fid]; ramps = st["ramps"]; tech = st["tech"]
    reg, parts, fig, vroid, light_v = load(fid, passdir, sdir, ramps)
    W, H = reg["canvas"]
    r4.RAMP = ramps
    light = r4.shade(parts, vroid, light_v, W, H)
    tx, ty, sk = r4.fold_field(sdir, W, H); F = (tx, ty)
    out = []
    lv = lambda x, y: light[int(y), int(x)]
    for name, m in parts.items():
        if name in ("eyes", "facelines"): continue
        rp = ramps[name]; organic = name in ("skin", "hair") and tech != "dots"
        if organic or tech == "folds":
            out += strokes_in(m, F, 15, 80, 30, lambda x, y: rp[0], 0)
            out += strokes_in(m & (light > T_MID), F, 17, 60, 20, lambda x, y: rp[1], 1)
            out += strokes_in(m & (light > T_LITE), F, 16, 40, 10, lambda x, y: rp[2], 3)
            out += strokes_in(m & (light > T_HI), F, 18, 22, 7, lambda x, y: rp[3], 6, brush="round")
        elif tech == "flat":
            Fs = snap_field(tx, ty) if fid in ("grid", "block") else F
            out += strokes_in(m, Fs, FLAT_GAP, FLAT_LEN, FLAT_D, lambda x, y: rp[1], 0, brush="flat")
            out += strokes_in(m & (light < T_MID * .8), Fs, FLAT_GAP + 4, FLAT_LEN, FLAT_D * .7, lambda x, y: rp[0], 1, brush="flat")
            out += strokes_in(m & (light > T_HI), Fs, FLAT_GAP + 8, FLAT_LEN * .5, FLAT_D * .5, lambda x, y: rp[3], 3, brush="flat")
        elif tech == "tiles":
            out += strokes_in(m, F, 16, 70, 26, lambda x, y: rp[0], 0)
            for x, y in seeds(m, TILE_PITCH):
                k = 1 if lv(x, y) < T_MID else (2 if R.random() < .7 else 3)
                if R.random() < .12: k = 0
                out.append(r4.S("flat", rp[k], TILE_D, [(x - 5, y, .9), (x + 5, y, .9)], 3))
        elif tech == "bands":
            # fix6: no base coat under the bands (round 5: bands blended into it wet)
            band = lambda x, y: rp[1 + int((x * .3 + y) / (BAND_GAP * 2.5)) % 3] if lv(x, y) > T_MID * .7 else rp[int((x * .3 + y) / (BAND_GAP * 2.5)) % 2]
            out += strokes_in(m, F, BAND_GAP, BAND_LEN, 13, band, 0, brush="round", wobble=BAND_AMP)
        elif tech == "dots":
            # fix6: no base coat under the dots (round 5: dots blended into it wet); canvas shows between dots
            for x, y in seeds(m, DOT_PITCH):
                l = lv(x, y); k = 0 if l < T_MID * .8 else (1 if l < T_LITE else (2 if l < T_HI else 3))
                mix = rp[k]
                if R.random() < DOT_CONTRAST: mix = CONTRAST.get(rp[k], rp[min(3, k + 1)])
                out.append(r4.S("round", mix, DOT_D * R.uniform(.8, 1.15), [(x, y, .9)], 2 + (k >= 2), round_pressure=True))
    # line drawing in the style's line colour, then face details, then rim light
    for s in r4.lines(sk, 4):
        s["mix"] = st["line"]; s["diameter"] = s["diameter"] * (st["line_k"] if s["diameter"] > 3 else 1); out.append(s)
    out += r4.face(parts, 5)
    if st["rim"]:
        r4.LIGHT_DIR = (0.75, -0.66)
        rims = r4.rim_and_gold({k: v for k, v in parts.items() if k in ("coat", "trousers", "boot", "gold", "hair")}, light, F, 6)
        out += rims
    # silhouette outline so dark costumes separate from night stages at play size
    ol, osh, og = st["outline"]
    r4.LIGHT_DIR = (0.75, -0.66)
    out += r4.outline(fig, ol, osh, 6, gap=og)
    return out

def main(fid, passdir, sdir, outdir):
    pn.MEDIUM = MEDIUM[fid]
    strokes = paint(fid, passdir, sdir); W, H = pn.W, pn.H
    os.makedirs(f"{outdir}/rec", exist_ok=True); jobs = []
    nf = max(s["frame"] for s in strokes) + 1
    for f in range(nf):
        rec = {"format": "pigment-studio-recording-v3", "canvas_width": W, "canvas_height": H,
               "lighting": pn.lighting(), "events": pn.events_for([s for s in strokes if s["frame"] <= f])}
        json.dump(rec, open(f"{outdir}/rec/{fid}_f{f}.json", "w"))
    pn.preview(strokes, f"{outdir}/preview.png")
    json.dump({"fighter": fid, "frames": nf, "strokes": len(strokes)}, open(f"{outdir}/info.json", "w"))
    print(fid, "strokes", len(strokes), "per stage", [sum(s["frame"] == f for s in strokes) for f in range(nf)])

if __name__ == "__main__":
    main(*sys.argv[1:5])
