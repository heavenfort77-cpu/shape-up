#!/bin/bash
# usage: build_tops.sh <dir with joined pictures (top_<painter>.json)> <game dir>; swaps the 16 pictures, and packs Quadra's two repaired in-betweens again
set -e; cd /tmp/claude-0/sw; M=/mnt/project-files/art-study/fighters/roster/moves; D=/tmp/claude-0/mv_top; rm -rf $D; mkdir $D; cp $M/anchors.json $M/anchors_a1.json $D/; cp $1/*_200.png $1/*_120.png top_out/*.png $D/; cp r2_out/all/grid_super{In,Swing}_*.png $D/
python3 - $1 $D <<'P'
import json,sys,glob
R={f.split('top_')[-1][:-5]:json.load(open(f)) for f in glob.glob(sys.argv[1]+'/top_*.json')+['top_out/top_grid.json']}
g=json.load(open('r2_out/all/r2_grid.json')); R['grid'].update({p:g[p] for p in('superIn','superSwing')}); json.dump(R,open(sys.argv[2]+'/tops.json','w')); print({k:len(v) for k,v in R.items()})
P
/tmp/claude-0/venv/bin/python $M/../../../../fixes/smooth-a1/tools/add_moves7.py $2 $D --tops $D/tops.json; cd $2; python3 tools/split_moves.py; node tools/static-check.js | tail -1; node tools/frames-check.js 2>&1 | tail -8
