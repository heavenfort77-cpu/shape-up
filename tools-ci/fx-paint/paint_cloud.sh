#!/bin/bash
# paint_cloud.sh KIT_DIR NAME_GLOB : paints KIT_DIR/rec/<NAME_GLOB>.json with Pigment on Linux, two at a time, into KIT_DIR/out
cd "$1"; mkdir -p out; python3 - "$2" <<'P'
import json,glob,os,sys
N=sorted(os.path.basename(f)[:-5] for f in glob.glob(f'rec/{sys.argv[1]}.json'))
for k in range(2): json.dump({"format":"pigment-studio-batch-v1","jobs":[{"recording":f"rec/{n}.json","out":f"out/{n}.png","mode":"transparent"} for n in N[k::2]]},open(f'm{k}.json','w'))
P
for k in 0 1; do bash /mnt/project-files/tools/pigment-linux/pig.sh --batch m$k.json > m$k.log 2>&1 & done; wait; tail -qc 60 m0.log m1.log; ls out | wc -l
