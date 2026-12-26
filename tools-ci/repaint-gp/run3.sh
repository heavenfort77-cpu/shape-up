for f in ${F:-mosaic dot}; do (python3.11 build.py $f > sim_$f.log 2>&1; python3.11 clay.py $f.blend q_$f.png $f > clay_$f.log 2>&1) & done; wait
grep -hE "GATE (feet|pose)|Err" sim_*.log clay_*.log
python3 -c "
from PIL import Image
W=Image.new('RGB',(1800,900));[W.paste(Image.open(f'q_{n}.png').convert('RGB'),(i*900,0)) for i,n in enumerate(('mosaic','dot'))];W.save('q.png')"
