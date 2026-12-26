#!/bin/bash
# Mutation test: plant known bugs in a copy of sim.js; each monitor must FAIL on its bug. Prints PASS/FAIL lines only.
G=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); fails=0
run() { # name, sed expression, command to run, expected text
  rm -rf "$T/g"; cp -r "$G" "$T/g"; sed -i "$2" "$T/g/sim.js"
  if (cd "$T/g" && eval "$3") 2>&1 | grep -q "$4"; then echo "PASS mutation caught: $1"; else echo "FAIL mutation missed: $1"; fails=$((fails+1)); fi
}
run "hp below zero (KO clamp removed)" 's/if (def.hp <= 0) { def.hp = 0; def.st = ST.KO;/if (def.hp <= -999) { def.st = ST.KO;/' "node tools/botpanel.js 1" "INVARIANTS: FAIL"
run "wall clamp removed" 's/if (a.x < lo) a.x = lo; if (a.x > hi) a.x = hi;/;/' "node tools/botpanel.js 1" "INVARIANTS: FAIL"
run "special tell under the floor" "s/const startup = Math.max(s.kind === 'step' .* CONFIG.TELL_MIN, s.startup);/const startup = s.kind === 'melee' ? 8 : s.startup;/" "node tools/botpanel.js 1 | grep -E '\\.special'" " [1-9][0-9]*%"
# blockstun hits are rare in bot play (B2: 0 events in 24 seeds once bots wash shots), so moves2-check section 9 sets the case up directly
run "guard dropped in blockstun" "s/  a.blocking = a.st === ST.BLOCKSTUN;/  a.blocking = false;/" "node tools/moves2-check.js" "MOVES2 CHECK: FAIL"
run "allocation in step()" 's/^  g.frame++;/  g.frame++; const junk = [];/' "node tools/static-check.js" "STATIC CHECK: FAIL"
# N1 2026-12-21 new moves
run "air attack blocked by a crouch guard (overhead rule removed)" 's/const blocked = def.blocking \&\& !(over \&\& def.crouch) \&\& /const blocked = def.blocking \&\& /' "node tools/moves2-check.js" "MOVES2 CHECK: FAIL"
run "air attack tell removed" 's/CONFIG.AIR.tell - a.airT)/0)/' "node tools/moves2-check.js" "MOVES2 CHECK: FAIL"
run "throw break ignored" 's/if (techTap \&\& b.st === ST.MOVE/if (false \&\& b.st === ST.MOVE/' "node tools/moves2-check.js" "MOVES2 CHECK: FAIL"
run "downed fighter can be hit" 's/if (def.st === ST.KO || def.st === ST.GRABBED || def.st === ST.DOWN) return false;/if (def.st === ST.KO) return false;/' "node tools/botpanel.js 2" "INVARIANTS: FAIL"
rm -rf "$T"; echo "MUTATION TEST: $([ $fails = 0 ] && echo PASS || echo FAIL $fails)"
# a missed mutation fails the job (a green tick with FAIL inside hid one in run 50778733842)
[ $fails = 0 ]
