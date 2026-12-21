# painted move frames: per fighter and pose: pose gate, body lines, face lines at 200%, id + light passes (one job at a time)
cd /tmp/claude-0/sw; f=$1; shift
# one camera for all 8 poses (fixed scale)
[ -n "$KEEP_CAM" ] || timeout 600 python3 cam_fit_moves.py $f > mv_cam_$f.log 2>&1 || { echo "CAM FIT FAIL $f"; exit 1; }; export FIXED_CAM=mv/$f/cam.json
timeout 900 python3 pose_check_moves.py $f > mv_gate_$f.log 2>&1 || { echo "POSE GATE FAIL $f"; grep -A3 FAIL mv_gate_$f.log | grep -v INFO; exit 1; }
echo "gate $f 8 of 8 PASS $(date +%T)"
for p in ${POSES:-stance lightWind lightHit specWind specHit def superWind superHit}; do
  o=mv/$f/$p; mkdir -p $o
  VIEW_ONLY=three_quarter SKETCH_W=1536 BODY_ONLY=1 POSE=style:$f:$p SKETCH=1 timeout 900 python3 swirl_fighter.py girl.glb $o/body > $o/body.log 2>&1 || echo "FAIL body $f $p"
  VIEW_ONLY=three_quarter FACE_ONLY=1 SKETCH_PCT=200 SKETCH_W=1536 POSE=style:$f:$p SKETCH=1 timeout 1500 python3 swirl_fighter.py girl.glb $o/face > $o/face.log 2>&1 || echo "FAIL face $f $p"
  FACE_ONLY=1 PASS_W=1536 POSE=style:$f:$p PASSES=1 timeout 900 python3 swirl_fighter.py girl.glb $o/ps > $o/ps.log 2>&1 || echo "FAIL ps $f $p"
  echo "done $f $p $(date +%T)"
done
echo RENDERED $f
