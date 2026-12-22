import sys
from PIL import Image
ms=sys.argv[2:]; L=['three','mixed','p1wins','p2wins']
S=Image.new('RGB',(960*len(ms),2160))
for i,m in enumerate(ms):
    for j,n in enumerate(L): S.paste(Image.open(f'/tmp/col/pc/{m}_{n}_f2.png').convert('RGB'),(i*960,j*540))
S.resize((S.width*5//8,1350)).save(sys.argv[1])
