"""Nocturne round 4 paint: approved-path Stage 0 (round 4b klad sketch) -> Pigment Studio recording.
Regions: VRoid face/hair/hands from Blender id + light passes (ps4/, same framing as the face trace),
costume regions from the klad sketch (s3/paint_regions.json). Stroke direction follows the drawn fold lines,
so colour lies in long ribbons along each fold, like the clip.
Usage: python3 paint_nocturne_r4.py PASSDIR STAGE0DIR OUTDIR
Writes OUTDIR/rec/nocturne_f<k>.json, OUTDIR/manifest.json, preview_f<k>.png (a rough cloud stand-in)."""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
import paint_nocturne as pn

# ---------------- CONFIG ----------------
# random seed so every run gives the same strokes
SEED = 4
# Pigment tube order: 0 Hansa Yellow, 1 Phthalo Blue, 2 Quin Magenta, 3 Ti White, 4 Ultramarine, 5 Burnt Sienna, 6 Cadmium Red, 7 Bone Black
MIX = dict(pn.MIX)
MIX.update({
    # round 4: darker blues (round 1 Pigment render measured L p10 .29 vs the clip's .07; clip blue L p10/p50/p90 .07/.14/.28)
    # fix5: darker again (r4 preview blue L p10/p50/p90 .134/.214/.329 vs clip .07/.143/.278)
    "night":     [0, .04, .02, 0, .44, 0, 0, .50],
    "deepblue":  [0, .08, .03, 0, .62, 0, 0, .27],
    "cobalt":    [0, .12, .03, .06, .68, 0, 0, .11],
    "sky":       [0, .08, .02, .30, .58, 0, 0, .02],
    # fix5: pale blue for the shadow-side outline (must differ from a night stage by > .15 luminance)
    "moonsky":   [0, .05, 0, .62, .33, 0, 0, 0],
    # shirt: pale straw cream (clip shirt #d9c9a0 range)
    "straw":     [.18, 0, 0, .60, 0, .22, 0, 0],
    "cream":     [.12, 0, 0, .82, 0, .06, 0, 0],
    # leather and wood
    "umber":     [0, 0, 0, 0, .10, .60, 0, .30],
    "sienna":    [.10, 0, 0, .10, 0, .75, .05, 0],
    # steel ferrule
    "steel":     [0, 0, 0, .55, .25, 0, 0, .20],
    # gold streak laid over blue: warm-biased so a wet mix with ultramarine goes olive-gold, not green
    "streakgold":[.70, 0, .02, .18, 0, .06, .04, 0],
})
# per class: dark, mid, light, highlight
RAMP = {
    "coat":     ("night", "deepblue", "cobalt", "sky"),
    "trousers": ("night", "deepblue", "cobalt", "sky"),
    "hair":     ("night", "night", "deepblue", "cobalt"),
    "shirt":    ("straw", "straw", "cream", "moonwhite"),
    "skin":     ("skin_dark", "skin_mid", "skin_lite", "skin_lite"),
    "scarf":    ("orange", "ochre", "chrome", "moonwhite"),
    "boot":     ("umber", "umber", "sienna", "ochre"),
    "belt":     ("umber", "umber", "sienna", "ochre"),
    "wood":     ("umber", "sienna", "sienna", "ochre"),
    "metal":    ("deepblue", "steel", "sky", "moonwhite"),
    "bristle":  ("ochre", "chrome", "chrome", "moonwhite"),
    "eyes":     ("line", "ochre", "chrome", "moonwhite"),
    "facelines":("line", "line", "line", "line"),
}
# key light: warm gaslight from the upper right (face side), image coords; ambient share
LIGHT_DIR, AMBIENT = (0.75, -0.66), 0.30
# light thresholds for mid, light, highlight
T_MID, T_LITE, T_HI = 0.42, 0.62, 0.84
# brush diameters px (1600 canvas): block, mid, ribbon, light, highlight
D_BLOCK, D_MID, D_RIB, D_LITE, D_HI = 30, 22, 9, 9, 7
# seed spacing px and stroke length px per pass
GAP = {"block": 15, "mid": 17, "rib": 13, "lite": 16, "hi": 18, "dash": 21}
LEN = {"block": 80, "mid": 60, "rib": 130, "lite": 40, "hi": 22, "dash": 30}
# fix5: broken dashes over the dark cloth: brush px and mix shares (cobalt, deepblue, sky)
D_DASH, DASH_MIX = 7, ((.5, "cobalt"), (.3, "deepblue"), (.2, "sky"))
# share of ribbon strokes laid as light-blue streaks (the rest cobalt), and gold streaks per 1000 px2 of lit coat
# fix5: fewer light-blue streaks, three times the gold streaks (clip: dark broken blue with yellow streaks)
SKY_SHARE, GOLD_PER_KPX = .22, .40
# fix5: ribbons broken into short strokes: length factor on LEN["rib"]
RIB_BREAK = .45
# silhouette outline mixes for Nocturne (lit side, shadow side) and share of gaps
NOC_OUTLINE = ("chrome", "moonsky", .08)
# fix5: gold streak brush px (was 3-5, under 1 px at play size)
# fix10: round 9 real render had almost no yellow on the jacket; streaks wider (was 6-10) and denser (GOLD_PER_KPX .16 -> .40)
STREAK_D = (9, 14)
# fix5: light level where coat/trousers/hair get mid-blue over the night base (others use T_MID)
CLOTH_MID = .56
# fix5: gold streaks laid where light is above this (the lit half and some of the shade)
GOLD_FROM = .3
# fix6: extra px of bare canvas kept round each gold streak
RESERVE_PAD = 4
# fix6: rim dashes off (laid over wet paint they came out olive; the outline outside the figure does this job)
RIM_ON = False
# fix7 (Van Gogh medium): highlights laid with the palette knife as thick impasto; knife width factor on D_HI
HI_BRUSH, HI_KNIFE_K = "palette_knife", 1.6
# dark fold lines: width factor on the klad stroke width; traced face/hand lines px
LINE_K, D_FACELINE = 1.0, 3.0
# rim light band px on the lit edge of the costume
RIM_PX = 10
# silhouette outline (play-size read on night stages): brush px on the lit side and the shadow side (1600 canvas,
# figure ~1300 px tall, so 16 px -> ~2.5 px at 200 px play height)
OUTLINE_D_LIT, OUTLINE_D_SHADE = 16, 14
# outline: stroke length px along the contour, share of gaps (0 = unbroken), min contour length px kept
OUTLINE_SEG, OUTLINE_GAP, OUTLINE_MIN = 70, 0.0, 120
# holes in the silhouette smaller than this (px2, 1600 canvas) are filled, larger ones are outlined
OUTLINE_HOLE = 3000
# fix6: px the outline centre is pushed outside the figure
OUTLINE_OUT = 7
# ----------------------------------------

R = random.Random(SEED)
pn.MIX = MIX
# fix6: pixels kept free of earlier paint (gold streak paths); fill strokes are cut where they cross it
RESERVE = None
def cut_reserved(pts):
    if RESERVE is None: return [pts]
    runs, cur = [], []
    for q in pts:
        x, y = int(q[0]), int(q[1])
        if 0 <= y < RESERVE.shape[0] and 0 <= x < RESERVE.shape[1] and RESERVE[y, x]:
            if len(cur) > 1: runs.append(cur)
            cur = []
        else: cur.append(q)
    if len(cur) > 1: runs.append(cur)
    return runs

def load(passdir, sdir):
    reg = json.load(open(f"{sdir}/paint_regions.json")); W, H = reg["canvas"]
    pn.W, pn.H = W, H
    names = ["bg"] + list(RAMP)
    cls = np.zeros((H, W), np.int16)
    # VRoid layer (face, hair, hands) shifted into the canvas, kept only near the head and hands
    idm = np.asarray(Image.open(f"{passdir}/id.png").convert("RGB")).astype(int)
    pal = {k: v for k, v in pn.PART_RGB.items()}
    pal['shoes'], pal['accent'], pal['eyes'], pal['facelines'] = (128, 0, 0), (0, 128, 0), (0, 0, 128), (128, 128, 0)
    keys = list(pal); P = np.array([pal[k] for k in keys])
    lab = ((idm[:, :, None, :] - P[None, None]) ** 2).sum(-1).argmin(-1)
    light_v = np.asarray(Image.open(f"{passdir}/light.png").convert("L")).astype(float) / 255
    dx, dy = [int(round(a + b)) for a, b in zip(reg["shift"], reg["face_off"])]
    def place(a, fill=0):
        out = np.full((H, W), fill, a.dtype); h, w = a.shape
        ys, xs = slice(max(0, dy), min(H, h + dy)), slice(max(0, dx), min(W, w + dx))
        out[ys, xs] = a[ys.start - dy:ys.stop - dy, xs.start - dx:xs.stop - dx]; return out
    lab = place(lab); light_v = place(light_v)
    yy, xx = np.mgrid[0:H, 0:W]; near = np.zeros((H, W), bool)
    hx, hy = reg["head"]
    for (ox, oy), r in (((20, -50), 175), ((-50, 170), 150), ((-70, 330), 130)): near |= np.hypot(xx - hx - ox, yy - hy - oy) < r
    for (cx, cy), r in zip(reg["hands"], (130, 80)): near |= np.hypot(xx - cx, yy - cy) < r
    (ax, ay), (bx, by) = reg["forearm"]
    for t in np.linspace(0, 1, 8): near |= np.hypot(xx - ax - (bx - ax) * t, yy - ay - (by - ay) * t) < 45
    for k in ("skin", "hair", "eyes", "facelines"):
        cls[(lab == keys.index(k)) & near] = names.index(k)
    vroid = cls > 0
    # costume regions over it, far -> near
    for c, poly, z in reg["regions"]:
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([tuple(q) for q in poly], fill=1)
        cls[np.asarray(m) > 0] = names.index(c)
    parts = {n: cls == i for i, n in enumerate(names) if n != "bg" and (cls == i).any()}
    return reg, parts, cls > 0, vroid, light_v

def shade(parts, vroid, light_v, W, H):
    """light 0-1: VRoid light pass on face/hands, 'inflated' form light on costume (normal from the distance field)."""
    L = np.zeros((H, W)); lx, ly = LIGHT_DIR; n = math.hypot(lx, ly); lx, ly = lx / n, ly / n
    for name, m in parts.items():
        if name in ("skin", "hair", "eyes", "facelines"):
            L[m] = np.where(vroid[m], light_v[m], .55); continue
        lbl, k = ndimage.label(m)
        for i in range(1, k + 1):
            mm = lbl == i
            d = ndimage.gaussian_filter(ndimage.distance_transform_edt(mm), 6)
            gy, gx = np.gradient(d); g = np.hypot(gx, gy) + 1e-6
            # outward normal is -grad(d); lit where it faces the light
            nd = (-gx * lx - gy * ly) / g
            depth = np.clip(d / (d.max() + 1e-6), 0, 1)
            # the half turned away from the gaslight stays at ambient (dark); a little roundness toward the middle
            L[mm] = (AMBIENT + (1 - AMBIENT) * np.clip(nd, 0, 1) * .85 + .15 * depth)[mm]
    return np.clip(L, 0, 1)

def fold_field(sdir, W, H):
    """direction field from the klad strokes (fold lines, contours, traced hair): doubled-angle average, so
    paint ribbons run parallel to the nearest drawn folds"""
    st = json.load(open(f"{sdir}/strokes.json"))["strokes"]
    c2, s2, wt = (np.zeros((H, W)) for _ in range(3))
    for s in st:
        p = s["pts"]
        for (x0, y0, _), (x1, y1, _) in zip(p, p[1:]):
            a = math.atan2(y1 - y0, x1 - x0); ix, iy = int((x0 + x1) / 2), int((y0 + y1) / 2)
            if 0 <= ix < W and 0 <= iy < H:
                c2[iy, ix] += math.cos(2 * a); s2[iy, ix] += math.sin(2 * a); wt[iy, ix] += 1
    c2, s2 = ndimage.gaussian_filter(c2, 22), ndimage.gaussian_filter(s2, 22)
    ang = .5 * np.arctan2(s2, c2)
    return np.cos(ang), np.sin(ang), st

def S(brush, mix, diam, pts, frame, **kw): return pn.S(brush, mix, diam, pts, frame, **kw)

def fill(parts, light, cond, field, stage, ramp_i, diam, frame, only=None, brush="filbert", mixf=None):
    tx, ty = field; out = []
    W, H = pn.W, pn.H
    for name, m in parts.items():
        if name in ("facelines", "eyes") or (only and name not in only): continue
        area = m & cond
        if area.sum() < 40: continue
        dt = ndimage.distance_transform_edt(m); g = GAP[stage]
        ys, xs = np.mgrid[g // 2:H:g, g // 2:W:g]
        for y, x in zip(ys.ravel(), xs.ravel()):
            x2, y2 = x + R.uniform(-g / 3, g / 3), y + R.uniform(-g / 3, g / 3)
            if not (0 <= int(x2) < W and 0 <= int(y2) < H) or not area[int(y2), int(x2)]: continue
            pts = pn.streamline(x2, y2, tx, ty, area, LEN[stage] * (RIB_BREAK if stage == "rib" else 1) * R.uniform(.6, 1.2))
            if len(pts) < 2: pts = [(x2, y2), (x2 + tx[int(y2), int(x2)] * 4, y2 + ty[int(y2), int(x2)] * 4)]
            dd = min(diam, max(4, dt[int(y2), int(x2)] * 1.8))
            mix = mixf(name) if mixf else RAMP[name][ramp_i]
            kw = {"filbert_sweep": True} if brush == "filbert" else {"round_pressure": True}
            for run in cut_reserved(pn.taper(pts, .95, .35)): out.append(S(brush, mix, dd, run, frame, **kw))
    return out

def lines(st, frame):
    """the Stage 0 drawing as thick dark fold lines (clip), thin lines on the traced face and hands"""
    out = []
    for s in st:
        if s.get("ground"): continue
        d = D_FACELINE if s.get("trace") else max(3, s["w"] * LINE_K)
        pts = [(x, y, .35 + .65 * p) for x, y, p in s["pts"]]
        out.append(S("round", "line", d, pts, frame, round_pressure=True))
    return out

def gold_streaks(parts, light, field, frame):
    """gold streaks along the folds; returns strokes and their footprint (to reserve before the blue fills)"""
    tx, ty = field; out = []
    for name in ("coat", "trousers"):
        if name not in parts: continue
        m = parts[name]; lit = m & (light > GOLD_FROM)
        n = int(lit.sum() / 1000 * GOLD_PER_KPX)
        ys, xs = np.where(lit)
        for i in R.sample(range(len(xs)), min(n, len(xs))):
            pts = pn.streamline(float(xs[i]), float(ys[i]), tx, ty, lit, R.uniform(40, 110))
            if len(pts) > 3: out.append(S("round", "streakgold", R.uniform(*STREAK_D), pn.taper(pts, .8, .2), frame, round_pressure=True))
    foot = Image.new("L", (light.shape[1], light.shape[0]), 0); d = ImageDraw.Draw(foot)
    for st_ in out: d.line([(x, y) for x, y, p in st_["samples"]], fill=255, width=int(st_["diameter"]) + RESERVE_PAD)
    return out, np.asarray(foot) > 0

def rim_and_gold(parts, light, field, frame):
    """warm rim on lit edges (gold streaks now come from gold_streaks, laid on reserved canvas)"""
    out = []
    if not RIM_ON: return out
    # rim: broken short dashes on the outer silhouette only, where the outline faces the gaslight
    fig = np.zeros_like(light, bool)
    for m in parts.values(): fig |= m
    lx, ly = LIGHT_DIR; n = math.hypot(lx, ly); lx, ly = lx / n, ly / n
    d = ndimage.gaussian_filter(ndimage.distance_transform_edt(fig), 4); gy, gx = np.gradient(d); g = np.hypot(gx, gy) + 1e-6
    facing = (-gx * lx - gy * ly) / g > .55
    band = fig & ~ndimage.binary_erosion(fig, iterations=RIM_PX) & facing
    for name in ("coat", "trousers", "boot"):
        if name not in parts: continue
        lbl, k = ndimage.label(band & parts[name])
        for i in range(1, k + 1):
            ys, xs = np.where(lbl == i)
            if len(xs) < 40: continue
            order = np.argsort(xs * -ly + ys * lx)[::5]
            pts = [(float(xs[j]), float(ys[j])) for j in order]
            for a in range(0, len(pts) - 3, 9):
                if R.random() < .45: continue
                seg = pts[a:a + 6]
                if len(seg) > 2: out.append(S("round", "orange" if name == "boot" else "chrome", 3, pn.taper(seg, .7, .3), frame, round_pressure=True))
    return out

def outline(fig, mix_lit, mix_shade, frame, gap=None, d_lit=None, d_shade=None):
    """light outline round the outer silhouette, thicker on the side facing LIGHT_DIR; separates dark costumes
    from night stages at 200 px and 120 px"""
    from skimage import measure
    gap = OUTLINE_GAP if gap is None else gap; d_lit = d_lit or OUTLINE_D_LIT; d_shade = d_shade or OUTLINE_D_SHADE
    m = ndimage.binary_closing(fig, iterations=6)
    # fill only small holes; bigger ones (stage seen between the legs or the arm and body) get an outline too
    hl, nh = ndimage.label(ndimage.binary_fill_holes(m) & ~m)
    if nh:
        area = ndimage.sum(np.ones_like(hl), hl, range(1, nh + 1))
        m |= np.isin(hl, 1 + np.nonzero(area < OUTLINE_HOLE)[0])
    m = ndimage.binary_opening(m, iterations=3)
    # fix6: stroke centre sits OUTLINE_OUT px outside the figure so the outline lies on bare canvas (round 5 render:
    # an outline over wet paint came out olive, chrome measured (135,149,96))
    m = ndimage.binary_dilation(m, iterations=OUTLINE_OUT)
    lx, ly = LIGHT_DIR; n = math.hypot(lx, ly); lx, ly = lx / n, ly / n
    out = []
    for c in measure.find_contours(m.astype(float), .5):
        if len(c) < OUTLINE_MIN: continue
        pts = [(float(x), float(y)) for y, x in c[::3]]
        k = max(2, OUTLINE_SEG // 3)
        for a in range(0, len(pts) - 2, k):
            seg = pts[a:a + k + 1]
            if len(seg) < 3 or R.random() < gap: continue
            (x0, y0), (x1, y1) = seg[0], seg[-1]; tx_, ty_ = x1 - x0, y1 - y0; tl = math.hypot(tx_, ty_) + 1e-6
            # outward normal of a clockwise-from-find_contours loop is ambiguous: test it against the mask
            nx, ny = ty_ / tl, -tx_ / tl; mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            ix, iy = int(mx + nx * 6), int(my + ny * 6)
            if 0 <= iy < m.shape[0] and 0 <= ix < m.shape[1] and m[iy, ix]: nx, ny = -nx, -ny
            lit = nx * lx + ny * ly > .1
            out.append(S("round", mix_lit if lit else mix_shade, d_lit if lit else d_shade, pn.taper(seg, .9, .75), frame, round_pressure=True))
    # fix11: outline strokes are laid opaque and clean (no pickup, full laydown); see paint_nocturne.events_for
    for o in out: o["outline"] = 1
    return out

def face(parts, frame):
    out = []
    for name, mix, d in (("eyes", "ochre", 3), ("facelines", "line", 2.5)):
        if name not in parts: continue
        ys, xs = np.where(parts[name])
        for y, x in list(zip(ys, xs))[::max(1, len(xs) // 90)]:
            out.append(S("round", mix, d, [(float(x), float(y), .8)], frame, round_pressure=True))
    return out

def paint(passdir, sdir):
    reg, parts, fig, vroid, light_v = load(passdir, sdir)
    W, H = reg["canvas"]
    light = shade(parts, vroid, light_v, W, H)
    tx, ty, st = fold_field(sdir, W, H); F = (tx, ty)
    all_ = np.ones((H, W), bool); cloth = ("coat", "trousers", "hair")
    global RESERVE
    golds, RESERVE = gold_streaks(parts, light, F, 6)
    s = []
    s += fill(parts, light, all_, F, "block", 0, D_BLOCK, 0)                                     # 0 dark shapes
    nonc = tuple(n for n in parts if n not in cloth)
    s += fill(parts, light, light > T_MID, F, "mid", 1, D_MID, 1, only=nonc)                      # 1 mid tones
    s += fill(parts, light, light > CLOTH_MID, F, "mid", 1, D_MID, 1, only=cloth)                 #   cloth: less mid, more night
    s += fill(parts, light, light > CLOTH_MID * .85, F, "rib", 2, D_RIB, 2, only=cloth,            # 2 fold ribbons
              mixf=lambda n: RAMP[n][3] if R.random() < SKY_SHARE else RAMP[n][2])
    def dash_mix(n):
        r = R.random()
        for share, mx in DASH_MIX:
            if r < share: return mx
            r -= share
        return DASH_MIX[-1][1]
    s += fill(parts, light, all_, F, "dash", 2, D_DASH, 2, only=("coat", "trousers"), mixf=dash_mix, brush="round")
    s += fill(parts, light, light > T_LITE, F, "lite", 2, D_LITE, 3)                               # 3 lights
    s += fill(parts, light, light > T_LITE, F, "lite", 2, D_LITE, 3, only=("skin", "shirt"))
    s += lines(st, 4)                                                                              # 4 thick dark fold lines
    s += face(parts, 5)                                                                            # 5 face details
    s += fill(parts, light, light > T_HI, F, "hi", 3, D_HI * HI_KNIFE_K, 6, brush=HI_BRUSH)                    # 6 highlights
    RESERVE = None
    s += golds                                                                                     #   gold streaks on bare canvas
    s += rim_and_gold(parts, light, F, 6)                                                          #   gaslight rim
    s += outline(fig, NOC_OUTLINE[0], NOC_OUTLINE[1], 6, gap=NOC_OUTLINE[2])                      #   silhouette outline
    return s, light, fig

def main(passdir, sdir, out):
    from paint_styles import MEDIUM as _MED
    pn.MEDIUM = _MED["nocturne"]
    strokes, light, fig = paint(passdir, sdir)
    W, H = pn.W, pn.H
    os.makedirs(f"{out}/rec", exist_ok=True); jobs = []
    nf = max(s["frame"] for s in strokes) + 1
    for f in range(nf):
        rec = {"format": "pigment-studio-recording-v3", "canvas_width": W, "canvas_height": H,
               "lighting": pn.lighting(), "events": pn.events_for([s for s in strokes if s["frame"] <= f])}
        rp = f"rec/nocturne_f{f}.json"; json.dump(rec, open(f"{out}/{rp}", "w"))
        os.makedirs(f"{out}/expect", exist_ok=True)
        pn.write_expect(strokes, f, f"{out}/expect/nocturne_f{f}.txt")
        for mode in ("transparent", "color"):
            jobs.append({"recording": rp, "out": f"out/{mode}/nocturne_f{f}.png", "mode": mode})
    json.dump({"format": "pigment-studio-batch-v1", "jobs": jobs}, open(f"{out}/manifest.json", "w"), indent=1)
    pn.preview(strokes, f"{out}/preview.png")
    Image.fromarray((light * 255).astype(np.uint8)).save(f"{out}/light.png")
    print("strokes", len(strokes), "per stage", [sum(s["frame"] == f for s in strokes) for f in range(nf)], "jobs", len(jobs))

if __name__ == "__main__":
    main(*sys.argv[1:4])
