G=/mnt/project-files/game; cd $G
python3 tools/build_single.py
md5sum index.html sim.js audio.js arcade.js controls.js title.js moves.js net.js cpu.js modes.js
for c in static-check controls-audit audio-check frames-check title-check flow-check ladder-check net-check blockout-check spam-check win-slice-check; do echo "== $c"; (cd $G && timeout 900 node tools/$c.js 2>&1 | grep -E "PASS|FAIL|Error" | tail -2); done
echo "== frames build"; (cd $G && timeout 300 node tools/frames-check.js build/shape-up.html | tail -1)
(cd $G && bash tools/mutation-test.sh 2>&1 | tail -1); (cd $G && bash tools/net-mutation.sh 2>&1 | tail -1); (cd $G && python3 tools/audio-band.py 2>&1 | tail -1)
echo "== longframe real journey"; (cd $G && SETTLE=0 timeout 1200 node tools/longframe-profile.js swirl,grid,constellation,mosaic,wave,howl,dot 8 2>&1 | grep -v "^  long" )
echo "== longframe worst case (sound unlocked right before the fight)"; (cd $G && OPENING_MS=0 SETTLE=0 timeout 900 node tools/longframe-profile.js swirl,dot,howl 8 2>&1 | sed -E 's/(first draw [^|]+\| ){2,}/[first draws] /' | cut -c1-220)
echo "== stage perf"; (cd $G && timeout 1500 node tools/stage-perf.js 2>&1 | tail -16)
