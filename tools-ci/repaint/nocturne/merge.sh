# merge.sh FROMDIR pose... : put checked pictures into set5
F=$1; shift; for p in "$@"; do cp $F/$p/*.png $F/$p/meta.json set5/$p/; done
python3 - $F "$@" <<'P'
import json,sys
a=json.load(open('set5/anchors.json'));b=json.load(open(sys.argv[1]+'/anchors.json'))
for p in sys.argv[2:]:a[p]=b[p]
json.dump(a,open('set5/anchors.json','w'))
P
