P=/mnt/project-files/tools/pigment-linux/pig.sh
for t in "grid o_g Quadra" "constellation o_c Vektor"; do set -- $t; (python3.11 gvmarks.py $1 ps_$1; python3.11 gvpaint.py $1 ps_$1 $2 > $2/plan.log 2>&1 && bash $P --render $2/rec.json --out "$2/p_{mode}.png" --mode color,transparent > $2/pig.log 2>&1; python3.11 view.py $2; python3.11 gvcomp.py $1 $2 $3) & done; wait
