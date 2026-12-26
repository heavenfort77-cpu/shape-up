#!/bin/bash
# plan and paint pictures in the cloud with Pigment: paint_cloud.sh OUTDIR picture...   -> OUTDIR/out/transparent/*.png (needs mesa-vulkan-drivers)
set -e; H="$(cd "$(dirname "$0")" && pwd)"; O=$1; shift; mkdir -p $O; python3 $H/newmoves_nnw.py $O "$@"; cd $O; mkdir -p out/transparent logs
python3 -c "
import json
for j in json.load(open('manifest.json'))['jobs']: json.dump({'format':'pigment-studio-batch-v1','jobs':[j]},open('J_'+j['out'].split('/')[-1][:-4]+'.json','w'))"
ls J_*.json | xargs -P3 -I{} sh -c "bash /mnt/project-files/tools/pigment-linux/pig.sh --batch {} >logs/{}.log 2>&1 || echo FAIL {}"
