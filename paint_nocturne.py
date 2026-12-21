"""Nocturne (Shape Up fighter 1): Blender passes -> Pigment Studio stroke recording, painter's order.
Inputs (same camera, 1024x1536): id.png, light.png from swirl_fighter.py PASSES=1, and the approved
Stage 0 line sketch (sketch_three_quarter.png, round 2).
Usage: python3 paint_nocturne.py PASSDIR SKETCH.png OUTDIR
Writes OUTDIR/rec/nocturne_f<k>.json (cumulative, one per stage), OUTDIR/manifest.json and a cloud
preview (preview.png, a rough stand-in: real paint only comes from Pigment Studio on the laptop)."""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.morphology import skeletonize

# ---------------- CONFIG ----------------
# random seed so every run gives the same strokes
SEED = 11
# canvas = pass size (2x the 512x768 delivery, owner's painting method)
W, H = 1024, 1536
# Pigment tube order: 0 Hansa Yellow, 1 Phthalo Blue, 2 Quin Magenta, 3 Ti White,
# 4 Ultramarine, 5 Burnt Sienna, 6 Cadmium Red, 7 Bone Black
MIX = {
    # night blues (clip palette: deep blue #23427f)
    # round 2: ultramarine-led (round 1 phthalo-led blues rendered teal, #034d6c/#3998b7, vs clip #23427f)
    "night":     [0, .06, .04, .03, .72, 0, 0, .15],
    "deepblue":  [0, .08, .04, .06, .72, 0, 0, .10],
    "cobalt":    [0, .10, .03, .25, .62, 0, 0, 0],
    "sky":       [0, .06, .02, .55, .37, 0, 0, 0],
    "moonwhite": [.25, 0, 0, .75, 0, 0, 0, 0],
    # gaslight golds (chrome #ecb84b, ochre #ca944b, orange #c3781f)
    "chrome":    [.75, 0, 0, .20, 0, .05, 0, 0],
    "ochre":     [.45, 0, 0, .20, 0, .35, 0, 0],
    "orange":    [.55, 0, 0, .05, 0, .15, .25, 0],
    # skin (warm, lit by gaslight)
    "skin_dark": [.15, 0, .05, .45, 0, .30, .05, 0],
    "skin_mid":  [.12, 0, .05, .68, 0, .12, .03, 0],
    "skin_lite": [.10, 0, .02, .85, 0, .03, 0, 0],
    # line and face features (blue-black umber)
    "line":      [0, .15, 0, 0, .15, .20, 0, .50],
}
# per part: dark, mid, light, highlight mixes (painter's order)
RAMP = {
    "skin":     ("skin_dark", "skin_mid", "skin_lite", "skin_lite"),
    "hair":     ("night", "deepblue", "cobalt", "sky"),
    "coat":     ("deepblue", "cobalt", "sky", "sky"),
    "skirt":    ("night", "deepblue", "cobalt", "sky"),
    "sash":     ("ochre", "chrome", "chrome", "moonwhite"),
    "legwear":  ("night", "night", "deepblue", "cobalt"),
    "shoes":    ("orange", "ochre", "chrome", "moonwhite"),
    "accent":   ("ochre", "chrome", "chrome", "moonwhite"),
    "eyes":     ("line", "ochre", "chrome", "moonwhite"),
    "facelines":("line", "line", "line", "line"),
}
# light thresholds (0-1 of the light pass inside the figure): mid above T_MID, light above T_LITE, highlight above T_HI
T_MID, T_LITE, T_HI = 0.38, 0.62, 0.86
# brush diameters per stage, px on the 1024 canvas
D_BLOCK, D_MID, D_TEX, D_HI, D_LINE = 30, 20, 11, 8, 3.2
# seed spacing per stage (px) and streamline length (px)
GAP = {"block": 14, "mid": 16, "tex": 12, "hi": 14}
LEN = {"block": 70, "mid": 50, "tex": 30, "hi": 16}
# swirl centres painted into coat and skirt (fraction of the part's bounding box) and turns
SWIRLS = {"skirt": [(.35, .45), (.70, .62)], "coat": [(.55, .45)]}
SWIRL_TURNS = 2.2
# scarf: points (px) from the neck trailing behind (facing right, so trailing left), and width
SCARF_PATH = [(555, 352), (505, 372), (445, 382), (388, 404), (340, 442), (302, 492), (276, 548), (262, 606), (250, 650)]
SCARF_W = 34
# part id colours as written by Blender (sRGB of the linear emission)
PART_RGB = {'bg': (0, 0, 0), 'skin': (255, 0, 0), 'hair': (0, 255, 0), 'coat': (0, 0, 255),
            'skirt': (255, 255, 0), 'sash': (255, 0, 255), 'legwear': (0, 255, 255),
            'shoes': (188, 0, 0), 'accent': (0, 188, 0), 'eyes': (0, 0, 188), 'facelines': (188, 188, 0)}
# ----------------------------------------

R = random.Random(SEED)

def load(passdir, sketch):
    idm = np.asarray(Image.open(f"{passdir}/id.png").convert("RGB")).astype(int)
    names = list(PART_RGB); pal = np.array([PART_RGB[n] for n in names])
    d = ((idm[:, :, None, :] - pal[None, None]) ** 2).sum(-1)
    lab = d.argmin(-1)
    parts = {n: lab == i for i, n in enumerate(names) if n != 'bg'}
    light = np.asarray(Image.open(f"{passdir}/light.png").convert("L")).astype(float)
    fig = lab != 0
    lo, hi = np.percentile(light[fig], 2), np.percentile(light[fig], 98)
    light = np.clip((light - lo) / (hi - lo + 1e-6), 0, 1)
    sk = np.asarray(Image.open(sketch).convert("L")) < 128
    return parts, light, fig, sk

def direction_field(mask, light):
    """Stroke direction: along the part's silhouette (edge-parallel), bent toward the light contour."""
    dist = ndimage.distance_transform_edt(mask)
    gy, gx = np.gradient(ndimage.gaussian_filter(dist, 4))
    ly, lx = np.gradient(ndimage.gaussian_filter(light, 6))
    tx, ty = -gy + -ly * 3, gx + lx * 3
    n = np.hypot(tx, ty) + 1e-6
    return tx / n, ty / n

def streamline(x, y, tx, ty, mask, length, step=4):
    pts = [(x, y)]; px, py = x, y; dpx = dpy = 0
    for _ in range(int(length / step)):
        ix, iy = int(px), int(py)
        if not (0 <= ix < W and 0 <= iy < H) or not mask[iy, ix]: break
        vx, vy = tx[iy, ix], ty[iy, ix]
        if vx * dpx + vy * dpy < 0: vx, vy = -vx, -vy
        px, py = px + vx * step, py + vy * step; dpx, dpy = vx, vy
        pts.append((px, py))
    return pts

def taper(pts, p0=.9, p1=.3):
    n = len(pts)
    return [(x, y, p0 + (p1 - p0) * (i / max(1, n - 1)) ** 2) for i, (x, y) in enumerate(pts)]

def S(brush, mix, diam, pts, frame, **kw):
    return dict(brush=brush, mix=mix, diameter=diam, samples=pts, frame=frame, extra=kw)

def fill_stage(parts, light, cond, stage, ramp_i, diam, frame, brush="filbert"):
    out = []
    for name, m in parts.items():
        if name == "facelines": continue
        area = m & cond
        if area.sum() < 30: continue
        tx, ty = direction_field(m, light)
        dt = ndimage.distance_transform_edt(m)
        g = GAP[stage]
        ys, xs = np.mgrid[g // 2:H:g, g // 2:W:g]
        for y, x in zip(ys.ravel(), xs.ravel()):
            x2, y2 = x + R.uniform(-g / 3, g / 3), y + R.uniform(-g / 3, g / 3)
            if not (0 <= int(x2) < W and 0 <= int(y2) < H) or not area[int(y2), int(x2)]: continue
            pts = streamline(x2, y2, tx, ty, area, LEN[stage] * R.uniform(.6, 1.2))
            if len(pts) < 2: pts = [(x2, y2), (x2 + tx[int(y2), int(x2)] * 4, y2 + ty[int(y2), int(x2)] * 4)]
            # small parts get thinner brushes
            dd = min(diam, max(4, dt[int(y2), int(x2)] * (2.2 if stage == "block" else 1.6)))
            mix = RAMP[name][ramp_i]
            if stage == "tex" and name in ("coat", "skirt", "hair") and R.random() < .35:
                mix = RAMP[name][min(3, ramp_i + 1)]
            kw = {"filbert_sweep": True} if brush == "filbert" else {"round_pressure": True}
            out.append(S(brush, mix, dd, taper(pts), frame, **kw))
    return out

def swirls(parts, frame):
    out = []
    for name, cs in SWIRLS.items():
        m = parts[name]; ys, xs = np.where(m)
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        for fx, fy in cs:
            cx, cy = x0 + fx * (x1 - x0), y0 + fy * (y1 - y0)
            rmax = 0.22 * min(x1 - x0, y1 - y0)
            for k, mix in enumerate(("sky", "cobalt")):
                pts = []
                for i in range(60):
                    t = i / 59; a = t * SWIRL_TURNS * 2 * math.pi + k * 2.1
                    r = rmax * (0.15 + 0.85 * t)
                    x, y = cx + r * math.cos(a), cy + r * math.sin(a) * 0.8
                    if not m[int(min(H - 1, max(0, y))), int(min(W - 1, max(0, x)))]: break
                    pts.append((x, y))
                if len(pts) > 3: out.append(S("filbert", mix, D_TEX * 1.2, taper(pts, .85, .4), frame, filbert_sweep=True))
    return out

def gold_flecks(parts, light, frame):
    """Gold flecks on the skirt, painted last as short thick dabs (round 1: wet-mixed into blue and went green)."""
    out = []; m = parts["skirt"] & (light > T_MID)
    tx, ty = direction_field(parts["skirt"], light)
    ys, xs = np.where(m)
    for i in R.sample(range(len(xs)), min(len(xs), 90)):
        x, y = float(xs[i]), float(ys[i]); dx, dy = tx[ys[i], xs[i]] * 9, ty[ys[i], xs[i]] * 9
        out.append(S("filbert", "chrome", 9, [(x, y, .9), (x + dx, y + dy, .6)], frame, filbert_sweep=True))
    return out

def scarf(frame, fig=None):
    out = []
    for k, (mix, off, dd) in enumerate((("orange", 0, SCARF_W * 1.2), ("chrome", -5, SCARF_W * .7), ("moonwhite", -9, SCARF_W * .25))):
        pts = [(x + off * .5, y + off + 10 * math.sin(i * .9)) for i, (x, y) in enumerate(SCARF_PATH)]
        # densify, then keep only the runs outside the figure grown by the brush radius (the scarf hangs behind her)
        dense = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            for t in np.linspace(0, 1, 8, endpoint=False): dense.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
        dense.append(pts[-1])
        grown = ndimage.binary_dilation(fig, iterations=int(dd / 2) + 2) if fig is not None else None
        run = []
        for x, y in dense + [(-1, -1)]:
            inside = x < 0 or (grown is not None and grown[int(min(H - 1, max(0, y))), int(min(W - 1, max(0, x)))])
            if inside:
                if len(run) > 3: out.append(S("filbert", mix, dd, taper(run, .95, .45), frame, filbert_sweep=True))
                run = []
            else: run.append((x, y))
    return out

def hairpins(parts, frame):
    m = parts["accent"]; lab, n = ndimage.label(m); out = []
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(xs) < 40: continue
        cx, cy, r = xs.mean(), ys.mean(), max(6, (xs.max() - xs.min()) * .3)
        pts = [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in np.linspace(math.pi * .75, math.pi * 1.75, 8)]
        out.append(S("round", "moonwhite", 5, taper(pts, .9, .3), frame, round_pressure=True))
    return out

def trace_lines(sk, frame):
    """Approved Stage 0 lines -> round-brush paths (skeleton walk)."""
    skel = skeletonize(sk); seen = np.zeros_like(skel); out = []
    ys, xs = np.where(skel); pix = set(zip(ys.tolist(), xs.tolist()))
    nb = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    def deg(p): return sum((p[0] + a, p[1] + b) in pix for a, b in nb)
    starts = sorted(pix, key=deg)
    for s in starts:
        if seen[s]: continue
        path = [s]; seen[s] = True; cur = s
        while True:
            nxt = [(cur[0] + a, cur[1] + b) for a, b in nb if (cur[0] + a, cur[1] + b) in pix and not seen[cur[0] + a, cur[1] + b]]
            if not nxt: break
            cur = nxt[0]; seen[cur] = True; path.append(cur)
        if len(path) < 6: continue
        pts = [(p[1], p[0]) for p in path[::3]]
        out.append(S("round", "line", D_LINE, [(x, y, .75) for x, y in pts], frame, round_pressure=True))
    return out

def face(parts, light, frame):
    out = []
    for name, mix, d in (("eyes", "ochre", 3), ("facelines", "line", 2.5)):
        m = parts[name]; ys, xs = np.where(m)
        for y, x in list(zip(ys, xs))[::max(1, len(xs) // 80)]:
            out.append(S("round", mix, d, [(x, y, .8)], frame, round_pressure=True))
    # eye glints last
    m = parts["eyes"]; lab, n = ndimage.label(m)
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(xs) > 10: out.append(S("round", "moonwhite", 3, [(xs.min() + 2, ys.min() + 2, .9)], frame, round_pressure=True))
    return out

def paint(passdir, sketch):
    parts, light, fig, sk = load(passdir, sketch)
    st = []
    st += fill_stage(parts, light, np.ones_like(fig), "block", 0, D_BLOCK, 0)          # 0 big dark shapes
    st += scarf(0, fig)
    st += fill_stage(parts, light, light > T_MID, "mid", 1, D_MID, 1)                  # 1 mid-tones
    st += fill_stage(parts, light, light > T_MID * .8, "tex", 1, D_TEX, 2)              # 2 directional texture
    st += swirls(parts, 2)
    st += fill_stage(parts, light, light > T_LITE, "tex", 2, D_TEX, 3)                 # 3 lights
    st += trace_lines(sk, 4)                                                           # 4 approved line drawing
    st += face(parts, light, 5)                                                         # 5 face details
    st += fill_stage(parts, light, light > T_HI, "hi", 3, D_HI, 6, brush="round")     # 6 highlights, last
    st += hairpins(parts, 6)
    st += gold_flecks(parts, light, 6)
    return st

# ---- writing (same v3 format as art-study/effects/tools/record.py) ----
# fix6: let each paint stage dry before the next (Pigment "dry_canvas"), like oil left to set between sessions:
# strokes inside a stage still blend wet-in-wet, but a stage no longer muddies the colours under it
DRY_BETWEEN_STAGES = True
# fix6: mixes taken from Pigment's Atelier rack instead of an 8-tube recipe (slot 15 = 24K Shell Gold in Oil)
RACK = {"shellgold": 15}
# fix7: the medium in use (paint_styles.MEDIUM entry), set by the paint script before writing recordings
MEDIUM = None
# fix11: round 10 real render: with sheen 1.0 + neural gloss the darks read grey (night (24,33,46) in round 5 without
# lighting -> (100,103,108); Nocturne blue L p50 .44 vs clip .14). Sheen lowered, conventional gloss.
SHEEN = .3
NEURAL_GLOSS = False
def lighting():
    """recording lighting block from the medium: impasto depth and canvas weave; light from the upper right"""
    md = MEDIUM or {}
    return {"enabled": True, "impasto_depth": md.get("impasto", 1.0), "canvas_weave": md.get("weave", .5),
            "specular_sheen": md.get("sheen", SHEEN), "light_angle_deg": 45.0, "light_elevation_deg": 45.0, "neural_gloss": NEURAL_GLOSS}
def events_for(strokes):
    # fix8: start from a clean canvas (round 7 render: dried paint from the previous job carried over)
    ev, loaded = [{"type": "clear", "surface": "canvas"}], {}; stage = None
    # painter's order: every stroke of stage k before stage k+1 (stable within a stage)
    strokes = sorted(strokes, key=lambda s: s["frame"])
    for i, s in enumerate(strokes):
        b, m = s["brush"], s["mix"]
        if DRY_BETWEEN_STAGES and stage is not None and s["frame"] != stage: ev.append({"type": "dry_canvas"})
        stage = s["frame"]
        if loaded.get(b) != m:
            md = MEDIUM or {}
            fin = md.get("gold_finish", md.get("finish")) if (m in RACK or m.startswith("gold")) else md.get("finish")
            if m in RACK: e_ = {"type": "service", "brush": b, "action": {"kind": "dip_rack", "slot": RACK[m], "clean": True}}
            else: e_ = {"type": "set_mix", "brush": b, "recipe": MIX[m], "clean": True}
            if fin: e_["material"] = fin
            ev.append(e_)
            ev.append({"type": "auto_flow", "brush": b, "enabled": True})
            loaded[b] = m
        st = {"type": "stroke", "id": f"s{i}", "group": f"f{s['frame']}", "surface": "canvas", "brush": b,
              "diameter": round(float(s["diameter"]), 2),
              "samples": [{"x": round(float(p[0]), 1), "y": round(float(p[1]), 1), "pressure": round(float(p[2]), 3), "timestamp_ms": 16 * k}
                          for k, p in enumerate(s["samples"])]}
        st.update(s["extra"])
        md = MEDIUM or {}
        if md and (md.get("pickup", 1) != 1 or md.get("laydown", 1) != 1):
            st["transfer"] = {"pickup": md.get("pickup", 1.0), "laydown": md.get("laydown", 1.0)}
        # fix11: round 10 real render: Pointelle's outline dried half see-through (edge alpha ~.6); outlines lay thick and clean
        if s.get("outline"): st["transfer"] = {"pickup": 0.0, "laydown": 1.8}
        if b == "palette_knife": st["knife_sweep"] = True; st.pop("round_pressure", None); st.pop("filbert_sweep", None)
        if b in ("palette_knife", "flat", "filbert") and len(st["samples"]) > 1:
            st["auto_follow"] = True
        ev.append(st)
    return ev

TUBE = [(242, 197, 0), (11, 45, 92), (163, 22, 78), (245, 245, 240), (28, 42, 138), (122, 59, 28), (200, 32, 28), (20, 20, 20)]

def mix_rgb(r):
    """Rough stand-in colour for the preview only (weighted geometric mean in linear light)."""
    w = np.array(r, float); w /= w.sum()
    lin = (np.array(TUBE) / 255.0) ** 2.2
    c = np.exp((w[:, None] * np.log(lin + 1e-3)).sum(0))
    return tuple(int(255 * v ** (1 / 2.2)) for v in c)

# fix6: real Pigment colour per mix as laid (measured from the round 5 renders by calib.py); fall back to the guess
import json as _json, os as _os
REAL = _json.load(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "mix_real.json"))) if _os.path.exists(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "mix_real.json")) else {}
_KM = {}
def _km(name):
    # fix10: mixes never measured are predicted by the Kubelka-Munk model fitted to the measured ones (km_fit.py)
    if name not in _KM:
        try:
            import km_fit; _KM[name] = tuple(int(v) for v in km_fit.pred(km_fit.p.MIX[name]))
        except Exception: _KM[name] = mix_rgb(MIX[name])
    return _KM[name]
def preview(strokes, path, upto=99):
    im = Image.new("RGBA", (W, H), (20, 21, 30, 255)); dr = ImageDraw.Draw(im, "RGBA")
    # coverage mask beside the preview (path_mask.png), so play-size checks keep black paint
    mk = Image.new("L", (W, H), 0); dm = ImageDraw.Draw(mk)
    for s in strokes:
        if s["frame"] > upto: continue
        col = (tuple(REAL[s["mix"]][:3]) if s["mix"] in REAL else _km(s["mix"])) + (235,)
        pts = s["samples"]
        if len(pts) == 1:
            x, y, p = pts[0]; r = s["diameter"] * p / 2
            for d_, c_ in ((dr, col), (dm, 255)): d_.ellipse([x - r, y - r, x + r, y + r], fill=c_)
            continue
        for (x0, y0, p0), (x1, y1, p1) in zip(pts, pts[1:]):
            w = max(1, int(s["diameter"] * (p0 + p1) / 2))
            for d_, c_ in ((dr, col), (dm, 255)):
                d_.line([x0, y0, x1, y1], fill=c_, width=w)
                d_.ellipse([x1 - w / 2, y1 - w / 2, x1 + w / 2, y1 + w / 2], fill=c_)
    im.save(path); mk.save(path.replace(".png", "_mask.png"))

def main(passdir, sketch, out):
    strokes = paint(passdir, sketch)
    os.makedirs(f"{out}/rec", exist_ok=True); jobs = []
    nf = max(s["frame"] for s in strokes) + 1
    for f in range(nf):
        rec = {"format": "pigment-studio-recording-v3", "canvas_width": W, "canvas_height": H,
               "events": events_for([s for s in strokes if s["frame"] <= f])}
        rp = f"rec/nocturne_f{f}.json"; json.dump(rec, open(f"{out}/{rp}", "w"))
        for mode in ("transparent", "color"):
            jobs.append({"recording": rp, "out": f"out/{mode}/nocturne_f{f}.png", "mode": mode})
    json.dump({"format": "pigment-studio-batch-v1", "jobs": jobs}, open(f"{out}/manifest.json", "w"), indent=1)
    for f in range(nf): preview(strokes, f"{out}/preview_f{f}.png", f)
    print("strokes", len(strokes), "per stage", [sum(s["frame"] == f for s in strokes) for f in range(nf)], "jobs", len(jobs))

if __name__ == "__main__":
    main(*sys.argv[1:4])


# fix9: expected-result file per picture, read by the laptop batch to check every render before going on
EXP_CELL, EXP_GROW = 8, 4
def write_expect(strokes, upto, path):
    """mask of where paint should be (1/8 scale, grown by EXP_GROW cells for brush spread) and its mean colour.
    Line 1: 'grid W H painted_cells mean_r mean_g mean_b'; then H lines of W chars, 1 = paint may be here,
    2 = paint must be here (core, not grown)."""
    import numpy as _np
    from scipy import ndimage as _nd
    tmp = path + ".png"; preview(strokes, tmp, upto)
    im = _np.asarray(Image.open(tmp).convert("RGB")).astype(float); mk = _np.asarray(Image.open(tmp.replace(".png", "_mask.png"))) > 0
    h, w = mk.shape[0] // EXP_CELL, mk.shape[1] // EXP_CELL
    cell = mk[:h * EXP_CELL, :w * EXP_CELL].reshape(h, EXP_CELL, w, EXP_CELL).mean((1, 3))
    core = cell > .6; may = _nd.binary_dilation(cell > 0, iterations=EXP_GROW)
    mean = im[mk].mean(0) if mk.any() else _np.zeros(3)
    rows = ["".join("2" if core[y, x] else ("1" if may[y, x] else "0") for x in range(w)) for y in range(h)]
    open(path, "w").write(f"grid {w} {h} {int(core.sum())} {int(mean[0])} {int(mean[1])} {int(mean[2])}\n" + "\n".join(rows) + "\n")
    import os as _o; _o.remove(tmp); _o.remove(tmp.replace(".png", "_mask.png"))
