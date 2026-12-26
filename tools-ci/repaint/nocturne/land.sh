# land.sh DIR pose... : fetch pictures from ci-out into DIR and make game sizes
D=$1; shift; mkdir -p $D/stance; [ -f $D/stance/fig.png ] || cp set5/stance/fig.png set5/stance/meta.json $D/stance/
for p in "$@"; do mkdir -p $D/$p; cp /home/user/co/repaint/nocturne/$p/{fig.png,meta.json} $D/$p/; done
