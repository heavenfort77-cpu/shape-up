cd /home/user/gp; export OPENCV_IO_ENABLE_OPENEXR=1; one() { x=$1; f=${x%_*}; o=loc/k_$x; mkdir -p $o; case $x in *koFloor) M=shut;; *) M=smile;; esac
MOOD=$M FACEPTS=old_ps_$f/body.npz python3.11 gpaint.py $f $o kw/$x > $o/g.log 2>&1; bash /mnt/project-files/tools/pigment-linux/pig.sh --render $o/rec.json --out "$o/p_{mode}.png" --mode color,transparent,albedo >$o/pig.log 2>&1; python3.11 cut.py $o; }
for z in $*; do one $z; done
python3 -c "
from PIL import Image
S=Image.new('RGB',(2000,1000),(84,92,104));x=0
for n in('mosaic_koFloor','dot_koFloor','mosaic_win','dot_win'):
  a=Image.open(f'loc/k_{n}/big.png');a.thumbnail((500,1000));S.paste(a,(x,0));x+=500
S.save('x.png')"
