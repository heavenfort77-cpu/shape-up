export MPFB_DATA=/home/user/r/mpfb/
for f in grid constellation; do python3.11 build.py $f $1 > $f.log 2>&1 & done; wait; grep -h "GATE\|Error\|SIM f 8" *.log; python3.11 pair.py grid_c0.png grid_c1.png constellation_c0.png constellation_c1.png
