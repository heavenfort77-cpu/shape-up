#!/bin/bash
# set.sh WHO CHAIN OUT : cloth, guides, strokes for one move
set -e; W=$1; C=$2; O=$3; cd "$(dirname "$0")"; mkdir -p g "$O"
if [ "$C" = idle ]; then IDLE_N=6 python move2.py $W idle sim g > g/log 2>&1 || { tail -20 g/log; exit 1; }; for i in 0 1 2 3 4 5; do mv g/idle$i g/raw$i; done; i=0; for n in stance idle2 idle3 idle1 idle4 idle5; do mv g/raw$i g/$n; i=$((i+1)); done
elif [ "$C" = walk ]; then python move2.py $W walk sim g > g/log 2>&1 || { tail -20 g/log; exit 1; }
elif [ "$C" = ko ]; then python kwt/kw.py $W koFloor sim > g/log 2>&1 && python kwt/kw.py $W koFloor guides g/koFloor >> g/log 2>&1 || { tail -20 g/log; exit 1; }
else python chain.py $W $C sim g > g/log 2>&1 || { tail -20 g/log; exit 1; }; fi
grep "^GATE\|^SHOT\|^SKIRT\|^DONE\|^POSE.*\[" g/log || true
for d in g/*/; do n=$(basename $d); echo $n; done | xargs -P4 -I{} sh -c "python nw/$W.py g/{} $O/$W-{} gs_$W | tail -1"
