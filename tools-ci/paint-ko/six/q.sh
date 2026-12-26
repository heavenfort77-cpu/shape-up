# q.sh quick|look  ["fid pose" ...]
cd /tmp/claude-0/kw; export MPFB_DATA=${MPFB_DATA:-/home/user/mpfb/src/mpfb/data/}; PY=/tmp/claude-0/venv/bin/python; m=$1; shift
T(){ case $1 in grid|constellation) echo gv;; mosaic|dot) echo gp;; *) echo nw;; esac; }
for j in "$@"; do set -- $j; echo "cd /tmp/claude-0/$(T $1) && $PY ../kw/kw.py $1 $2 $m > ../kw/$1_$2_$m.log 2>&1"; done | xargs -P 4 -I{} bash -c "{}"
for j in "$@"; do set -- $j; grep -hE "GATE $1|GATE level|Error|^  File.*kw" $1_$2_$m.log; done
