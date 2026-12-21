#!/bin/bash
# Mutation test: plant known bugs in a copy of sim.js; each monitor must FAIL on its bug. Prints PASS/FAIL lines only.
G=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); fails=0
run() { # name, sed expression, command to run, expected text
  rm -rf "$T/g"; cp -r "$G" "$T/g"; sed -i "$2" "$T/g/sim.js"
  if (cd "$T/g" && eval "$3") 2>&1 | grep -q "$4"; then echo "PASS mutation caught: $1"; else echo "FAIL mutation missed: $1"; fails=$((fails+1)); fi
}
run "hp below zero (KO clamp removed)" 's/if (def.hp <= 0) { def.hp = 0; def.st = ST.KO;/if (def.hp <= -999) { def.st = ST.KO;/' "node tools/botpanel.js 1" "INVARIANTS: FAIL"
run "wall clamp removed" 's/if (a.x < lo) a.x = lo; if (a.x > hi) a.x = hi;/;/' "node tools/botpanel.js 1" "INVARIANTS: FAIL"
run "special tell under the floor" "s/: Math.max(CONFIG.TELL_MIN, s.startup);/: (s.kind === 'melee' ? 8 : s.startup);/" "node tools/botpanel.js 1 | grep -E '\\.special'" " [1-9][0-9]*%"
run "guard dropped in blockstun" "s/  a.blocking = a.st === ST.BLOCKSTUN;/  a.blocking = false;/" "node tools/botpanel.js 1" "INVARIANTS: FAIL"
run "allocation in step()" 's/^  g.frame++;/  g.frame++; const junk = [];/' "node tools/static-check.js" "STATIC CHECK: FAIL"
rm -rf "$T"; echo "MUTATION TEST: $([ $fails = 0 ] && echo PASS || echo FAIL $fails)"
