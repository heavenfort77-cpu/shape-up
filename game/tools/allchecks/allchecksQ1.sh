G=/mnt/project-files/game; cd $G
python3 tools/build_single.py
md5sum index.html touchpad.js moves7.js bot.js sim.js audio.js arcade.js controls.js title.js moves.js net.js cpu.js modes.js
for c in static-check controls-audit audio-check frames-check title-check flow-check ladder-check net-check blockout-check spam-check win-slice-check moves2-check lesson-check touch-pause-check; do echo "== $c"; (cd $G && timeout 900 node tools/$c.js 2>&1 | grep -E "PASS|FAIL|Error" | tail -2); done
echo "== frames M7 set (switch on, temp copy)"; (cd $G && M7=1 timeout 300 node tools/frames-check.js | tail -1)
echo "== touch (fixes/touch)"; (cd $G/.. && timeout 900 bash fixes/touch/run-touch.sh game 2>&1 | grep -E "PASS|FAIL|Error" | tail -3)
echo "== touch-check on this build"; (cd $G && timeout 900 node tools/touch-check.js . build/shape-up.html 2>&1 | grep -E "PASS|FAIL|Error" | tail -3)
echo "== frames build"; (cd $G && timeout 300 node tools/frames-check.js build/shape-up.html | tail -1)
(cd $G && bash tools/mutation-test.sh 2>&1 | tail -1); (cd $G && bash tools/net-mutation.sh 2>&1 | tail -1); (cd $G && python3 tools/audio-band.py 2>&1 | tail -1)
echo "== longframe real journey"; (cd $G && SETTLE=0 timeout 1200 node tools/longframe-profile.js swirl,grid,constellation,mosaic,wave,howl,dot 8 2>&1 | grep -v "^  long" )
echo "== longframe worst case (sound unlocked right before the fight), TRACE, all 7"
for s in swirl grid constellation mosaic wave howl dot; do (cd $G && OPENING_MS=0 SETTLE=0 TRACE=1 timeout 400 node tools/longframe-profile.js $s 8 2>&1 | grep -E "frames|^  long" | cut -c1-300); (cd /tmp/claude-0/sm && python3 tr.py $s 2>&1 | cut -c1-300; rm -f trace_$s.json); done
echo "== stage perf"; (cd $G && timeout 1500 node tools/stage-perf.js 2>&1 | tail -16)
