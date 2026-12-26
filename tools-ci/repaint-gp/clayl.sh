# clayl.sh FID LINE : clay strip of one action after the cloth run -> sl_FID_LINE.png
cd /home/user/gp; n=$(python3 -c "import numpy as np;print(len(np.load('l_$1_$2.npz')['names']))"); python3.11 clay8.py $1 $2 $(seq 0 $((n-1))) > /dev/null 2>&1
python3 - $1 $2 $n <<'P'
import sys; from PIL import Image
f,l,n=sys.argv[1],sys.argv[2],int(sys.argv[3]); S=Image.new('RGB',(330*n,330))
for k in range(n): S.paste(Image.open(f'c_{f}_{l}_{k}.png').convert('RGB').resize((330,330)),(k*330,0))
S.save(f'sl_{f}_{l}.png')
P
