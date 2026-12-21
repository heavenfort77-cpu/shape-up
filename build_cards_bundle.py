"""Card batch for the laptop: recordings.zip (rec + expect), manifest.json. Expect = 1/8-scale colour grid of the preview.
Usage: build_cards_bundle.py SRC OUT"""
import json, os, sys, glob, zipfile, shutil, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
# expected colour grid cell px
CELL = 8
z = zipfile.ZipFile(f"{out}/recordings.zip", "w", zipfile.ZIP_DEFLATED)
for p in sorted(glob.glob(f"{src}/rec/card_*.json")): z.write(p, "rec/" + os.path.basename(p))
for p in sorted(glob.glob(f"{src}/preview_*.png")):
    if p.endswith("_mask.png"): continue
    fid = os.path.basename(p)[8:-4]; im = Image.open(p).convert("RGB"); W, H = im.size
    a = np.asarray(im.resize((W // CELL, H // CELL), Image.BOX)).astype(int)
    txt = f"cardgrid {a.shape[1]} {a.shape[0]}\n" + "\n".join(" ".join("%02x%02x%02x" % tuple(c) for c in row) for row in a) + "\n"
    z.writestr(f"expect/card_{fid}.txt", txt)
z.close(); shutil.copy(f"{src}/manifest.json", out)
print("zip MB", round(os.path.getsize(f"{out}/recordings.zip") / 1e6, 1), "jobs", len(json.load(open(f"{out}/manifest.json"))["jobs"]))
