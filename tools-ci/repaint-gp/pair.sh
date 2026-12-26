for f in ${F:-mosaic dot}; do (python3.11 build.py $f $1 2>&1 | grep -E "GATE|SIM s|Error|error|line" ; python3.11 clay.py ${f}${2}.blend q_$f.png $( [ -n "$3" ] && echo $f) 2>&1 | grep -A3 -E "Error|line [0-9]") ; done
python3 -c "
from PIL import Image
W=Image.new('RGB',(1800,900));[W.paste(Image.open(f'q_{n}.png').convert('RGB'),(i*900,0)) for i,n in enumerate(('mosaic','dot'))];W.save('q.png')"
