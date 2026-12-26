# bash paint.sh id outdir
python3.11 gvpaint.py $1 ps_$1 $2 | tail -n 1; bash /mnt/project-files/tools/pigment-linux/pig.sh --render $2/rec.json --out "$2/p_{mode}.png" --mode color,transparent > $2/pig.log 2>&1 || tail -n 5 $2/pig.log; python3.11 view.py $2
