export MPFB_DATA=/home/user/r/mpfb/
f=$1; python3.11 build.py $f > $f.log 2>&1; python3.11 gvpass.py $f ps_$f > $f.p.log 2>&1; ls ps_$f | wc -l
