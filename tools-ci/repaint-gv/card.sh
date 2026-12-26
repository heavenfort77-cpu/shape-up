#!/bin/bash
# card.sh ID FIGDIR OUT : big painting 1280 x 1120
cd /home/user/r/gv; python3.11 gvcard.py $1 $2 $3 || exit 1; bash /mnt/project-files/tools/pigment-linux/pig.sh --render $3/rec.json --out "$3/p_{mode}.png" --mode color,albedo > $3/pig.log 2>&1 || tail -3 $3/pig.log
[ $1 = grid ] && f="865 278 78 110" || f="1048 290 62 92"; python3 cardface.py $3 $f
