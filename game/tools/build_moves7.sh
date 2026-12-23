#!/bin/bash
# M8: rebuild game/moves7.js with all 33 painted poses (8 move frames, M7 walk/block/jump/hit, M8 new moves) for the 7 fighters.
# Refuses (no write) if any frame PNG or anchor is missing, then runs frames-check (fails on any missing frame).
set -u
G=$(cd "$(dirname "$0")/.." && pwd); D=$G/../art-study/fighters/roster/moves
POSES="stance lightWind lightHit specWind specHit def superWind superHit walk0 walk1 walk2 walk3 block jumpUp jumpDown hit crouch dash airWind airHit throwGrab throwToss knockdown heavyWind heavyHit lowHit sweepWind sweepHit washSoak riseWind riseHit backWind backHit"
miss=$(python3 - "$D" $POSES <<'PY'
import sys, json, os
D = sys.argv[1]; P = sys.argv[2:]; A = json.load(open(D + '/anchors.json'))
SRC = {'swirl': 'nocturne', 'grid': 'grid', 'constellation': 'constellation', 'mosaic': 'mosaic', 'wave': 'wave', 'howl': 'howl', 'dot': 'dot'}
for sid, f in SRC.items():
    for p in P:
        for h in (200, 120):
            if not os.path.exists(f'{D}/{f}_{p}_{h}.png'): print(f'{f}_{p}_{h}.png')
            elif str(h) not in A.get(sid, {}).get(p, {}): print(f'anchor {sid} {p} {h}')
PY
)
if [ -n "$miss" ]; then echo "BUILD MOVES7: REFUSED, $(echo "$miss" | wc -l) missing:"; echo "$miss" | head -12; exit 1; fi
cp "$G/moves7.js" "$G/moves7_before_m8.js"
(cd "$G" && POSES="$POSES" OUT=moves7.js VAR=MOVE_SRC7 python3 tools/make_moves_js.py) || exit 1
# NO_LOCAL_CHECK=1 (go-round.sh): the frames gate runs in the runner round instead (leo: batch work on runners)
[ "${NO_LOCAL_CHECK:-}" = 1 ] && exit 0
(cd "$G" && python3 tools/build_single.py >/dev/null && node tools/frames-check.js | tail -3 && node tools/frames-check.js build/shape-up.html | tail -1)
