"""All 8 fighters in one Pigment batch: rec/<id>_f<k>.json, manifest.json (colour for every stage, transparent for the
last), recordings.zip. Usage: python3 build_bundle.py OUTDIR"""
import json, os, sys, glob, zipfile, shutil
out = sys.argv[1]; os.makedirs(f"{out}/rec", exist_ok=True)
SRC = {'nocturne': 'p4/rec'} | {f: f'pf/{f}/rec' for f in ('grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot', 'block')}
jobs = []
for fid, d in SRC.items():
    recs = sorted(glob.glob(f"{d}/*_f*.json"), key=lambda p: int(p.rsplit('_f', 1)[1][:-5]))
    if not recs: raise SystemExit(f"missing recordings for {fid}")
    for p in recs:
        name = os.path.basename(p).replace('nocturne_', 'nocturne_') if fid == 'nocturne' else os.path.basename(p)
        shutil.copy(p, f"{out}/rec/{name}")
        jobs.append({"recording": f"rec/{name}", "out": f"out/color/{name[:-5]}.png", "mode": "color"})
    last = os.path.basename(recs[-1])
    jobs.append({"recording": f"rec/{last}", "out": f"out/transparent/{last[:-5]}.png", "mode": "transparent"})
json.dump({"format": "pigment-studio-batch-v1", "jobs": jobs}, open(f"{out}/manifest.json", "w"), indent=1)
z = zipfile.ZipFile(f"{out}/recordings.zip", "w", zipfile.ZIP_DEFLATED)
for p in sorted(glob.glob(f"{out}/rec/*.json")): z.write(p, os.path.relpath(p, out))
z.close(); shutil.rmtree(f"{out}/rec")
print("fighters", len(SRC), "jobs", len(jobs), "zip MB", round(os.path.getsize(f"{out}/recordings.zip") / 1e6, 1))
