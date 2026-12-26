# bash move1.sh ID LINE OUT   one line of pictures (or "walk I,I" / "idle I,I" with OUT last): cloth run, guide pictures, strokes, Pigment. PIG = path to pig.sh
# LINE:NAME,NAME paints only those pictures of the line
set -e; f=$1; l=${2%%:*}; w=${2#$l}; w=${w#:}; o=${@: -1}; mkdir -p $o
if [ $# = 4 ]; then bash one.sh $f $l $3 $o; exit; fi
python3.11 gvmove.py sim $f $l $o $w > $o/$l.log 2>&1 || { tail -20 $o/$l.log; exit 1; }
grep "GATE\|SIM s" $o/$l.log | cut -c1-200 || true
for d in $(ls -d $o/*/ps); do d=$(dirname $d); [ -f $d/fig.png ] && continue; python3.11 gvpaint.py $f $d/ps $d | tail -n 1; bash $PIG --render $d/rec.json --out "$d/p_{mode}.png" --mode color,transparent > $d/pig.log 2>&1 || tail -5 $d/pig.log; python3.11 view.py $d; done
