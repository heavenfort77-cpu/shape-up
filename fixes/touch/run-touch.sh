#!/bin/bash
# Touch fix checks: static scan, touch-check on the wired build, baseline (unwired) must FAIL, each mutation must FAIL.
# Usage: bash run-touch.sh <repo game dir>   (run from anywhere; uses this folder's base/, touchpad.js, wire.py)
# PART=base (static, wired build, baseline) or PART=0..2 (every third mutation): the round runs the four parts side by side; no PART = everything
set -u
F=$(cd "$(dirname "$0")" && pwd); G=$(cd "$1" && pwd); W=$(mktemp -d)
build() { # $1 out dir, $2 touchpad source or "none"
  # B1 12-22: a candidate (the game's own touchpad.js or a mutation of it) runs in the CURRENT game, already wired;
  # "none" = the FP1 baseline (base/ files over the game, unwired), which must FAIL
  rm -rf "$1"; cp -r "$G" "$1"
  if [ "$2" != none ]; then cp "$2" "$1/touchpad.js"; else cp "$F"/base/*.html "$F"/base/*.js "$1"/; fi
  mkdir -p "$1/build"; python3 "$1/tools/build_single.py" >/dev/null
}
PASS=0; TOT=0; ok() { TOT=$((TOT+1)); if [ "$1" = 0 ]; then PASS=$((PASS+1)); echo "OK   $2"; else echo "FAIL $2"; fi; }
static() { # per-event functions in touchpad.js: no allocation, closures, chains or DOM reads
  node -e '
    const s = require("fs").readFileSync(process.argv[1], "utf8"); let bad = 0;
    for (const fn of ["hit", "apply", "slot", "down", "move", "up"]) {
      const i = s.indexOf("function " + fn + "("); if (i < 0) { console.log("  missing " + fn); bad++; continue; }
      let d = 0, j = s.indexOf("{", i); const a = j; for (; j < s.length; j++) { if (s[j] === "{") d++; else if (s[j] === "}" && --d === 0) break; }
      const body = s.slice(a, j); const m = body.match(/new |=>|\.map\(|\.filter\(|\.sort\(|getBoundingClientRect|querySelector|getComputedStyle|\[\]|\{\s*\}|Object\./);
      if (m) { console.log("  " + fn + ": " + m[0]); bad++; }
    }
    process.exit(bad ? 1 : 0);' "$1"
}
PART=${PART:-all}
if [ $PART = all ] || [ $PART = base ]; then
echo "== static (per-event code)"; static "$G/touchpad.js"; ok $? "static: touchpad.js per-event code clean"
echo "== wired build"; build "$W/wired" "$G/touchpad.js"; node "$G/tools/touch-check.js" "$W/wired" | tee "$W/wired.txt" | grep -E "^FAIL|touch-check:"; ok ${PIPESTATUS[0]} "touch-check on wired build"
echo "== baseline (unwired, the FP1 build's touch code): must FAIL"
build "$W/base" none; node "$F/touch-check.js" "$W/base" > "$W/base.txt"; r=$?; grep -E "^FAIL" "$W/base.txt" | grep -E "THROW|throw|slide|sup|defence" | head -6
[ $r != 0 ] && grep -q "slide gave" "$W/base.txt" && grep -q "Pixel 7: .* off screen" "$W/base.txt"; ok $? "baseline caught: portrait off screen + slide"
grep -q "throw label clipped" "$W/base.txt"; ok $? "baseline caught: THROW label clipped"
fi
# mutations of touchpad.js: each must turn touch-check (or static) to FAIL
MUTS=(
  "if (ay > C.DIAG * ax)|if (ay > ax)|4-way pad, no diagonal"
  "const m = hit(e.clientX, e.clientY); if (m === pmask[i]) return;|const m = pmask[i]; if (m === pmask[i]) return;|no hit-test on move (old slide bug)"
  "SMALL_FONT: 11.5,|SMALL_FONT: 18,|THROW font back to 18"
  "PHONE_CELL: 44,|PHONE_CELL: 40,|phone cells 40 px (under the 44 px thumb target)"
  "function release() { pid.fill(-1);|function release() { return; pid.fill(-1);|release does nothing on blur"
  "if (i < 0) i = slot(-1);|if (i < 0) i = 0;|second finger takes the first finger's slot"
  "function move(e) {|function move(e) { const tmp = [];|allocation in move (static)"
)
K=-1
for m in "${MUTS[@]}"; do
  K=$((K+1)); [ $PART = all ] || [ $PART = $((K % 3)) ] || continue
  IFS='|' read -r A B N <<< "$m"
  python3 -c 'import sys; s=open(sys.argv[1]).read(); a,b=sys.argv[2],sys.argv[3]; assert s.count(a)==1, "mutation target not found: "+a; open(sys.argv[4],"w").write(s.replace(a,b))' "$G/touchpad.js" "$A" "$B" "$W/mut.js" || { ok 1 "mutation NOT APPLIED: $N"; continue; }
  if [[ "$N" == *static* ]]; then static "$W/mut.js" >/dev/null; r=$?; else build "$W/mut" "$W/mut.js"; node "$G/tools/touch-check.js" "$W/mut" > "$W/mut.txt"; r=$?; fi
  [ $r != 0 ]; ok $? "mutation caught: $N $( [ -f $W/mut.txt ] && grep -m1 '^FAIL' $W/mut.txt | cut -c1-110)"; rm -f "$W/mut.txt"
done
echo "TOUCH CHECKS: $PASS of $TOT $( [ $PASS = $TOT ] && echo PASS || echo FAIL )"
[ $PASS = $TOT ]
