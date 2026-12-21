#!/bin/bash
# Mutation test for net-check: each broken copy of net.js must make the check FAIL. Prints PASS/FAIL lines only.
cd "$(dirname "$0")/.."
fails=0
run() {
  local name="$1" expr="$2" tmp="/tmp/net_mut_$$.js"
  sed "$expr" net.js > "$tmp"
  if cmp -s net.js "$tmp"; then echo "FAIL $name: mutation did not apply"; fails=$((fails+1)); rm -f "$tmp"; return; fi
  if NET_JS="$tmp" node tools/net-check.js 2 >/dev/null 2>&1; then echo "FAIL $name: check still passes"; fails=$((fails+1)); else echo "PASS $name: caught"; fi
  rm -f "$tmp"
}
run "rollback off" 's/if (f < S.cur \&\& S.pred\[f \& M\] !== v \&\& f < S.rollFrom) S.rollFrom = f;//'
run "snapshot misses wins" 's/m.wins\[0\] = s.wins\[0\]; m.wins\[1\] = s.wins\[1\];//'
run "snapshot misses tiles" 's/g.tiles.set(s.tiles);//'
run "prediction not stored" 's/S.pred\[f \& M\] = rb;//'
echo "NET MUTATION: $([ $fails = 0 ] && echo PASS || echo FAIL $fails)"
exit $fails
