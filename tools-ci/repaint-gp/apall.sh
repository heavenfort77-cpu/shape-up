# all pose pictures of both fighters, two processes at a time
cd /home/user/gp; rm -f ap/*.png
for f in mosaic dot; do N=($(python3.11 -c "import acts;print(*acts.K['$f'])" 2>/dev/null|tail -1)); h=$(( ${#N[@]}/2 )); (python3.11 apose.py $f ${N[@]:0:$h} > apa_$f.log 2>&1; python3.11 apose.py $f ${N[@]:$h} > apb_$f.log 2>&1) & done; wait
for f in mosaic dot; do python3.11 apsheet.py $f ap_$f.png; done; grep -hE "BAD|\[" apa_*.log apb_*.log | grep -v "^[0-9]"
