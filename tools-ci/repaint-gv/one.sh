# bash one.sh ID CLIP I,I OUT   cloth run, guide pictures, strokes, Pigment for the given pictures of a loop. PIG = path to pig.sh
set -e; f=$1; c=$2; o=$4; mkdir -p $o; python3.11 gvclip.py sim $f $c $3 $o > $o/$c.$3.log 2>&1 || { tail -20 $o/$c.$3.log; exit 1; }
grep "GATE [gc]\|SIM s" $o/$c.$3.log || true
for i in ${3//,/ }; do d=$o/$c$i; python3.11 gvpaint.py $f $d/ps $d | tail -n 1; bash $PIG --render $d/rec.json --out "$d/p_{mode}.png" --mode color,transparent > $d/pig.log 2>&1 || tail -5 $d/pig.log; python3.11 view.py $d; done
