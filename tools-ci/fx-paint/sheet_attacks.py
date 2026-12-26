import sys,glob
from PIL import Image
src,out=sys.argv[1:3]; ids=sys.argv[3:]
import os
names=sorted({os.path.basename(f)[:-6] for f in glob.glob(src+'/*_0.png')}); names=[n for n in names if not ids or n.split('_')[0] in ids]
C=230; W=Image.new('RGB',(C*3*3+10,(C)*((len(names)+2)//3)),(38,44,70))
for i,n in enumerate(names):
    for k,f in enumerate('01t'):
        a=Image.open(f'{src}/{n}_{f}.png').convert('RGBA'); m=f'{src}/{n}_{f}_mask.png'
        if os.path.exists(m): a.putalpha(Image.open(m))
        a.thumbnail((C-6,C-6),Image.LANCZOS); W.paste(a,(C*3*(i%3)+C*k+3,C*(i//3)+3),a)
W.save(out); print(W.size,names)
