cd /home/user/gp; rm -f x.png; bash tl.sh; bash clayl.sh dot $2 & bash clayl.sh mosaic $1 & wait; python3 -c "
from PIL import Image
a=Image.open('sl_dot_$2.png');b=Image.open('sl_mosaic_$1.png');S=Image.new('RGB',(max(a.width,b.width),660));S.paste(a,(0,0));S.paste(b,(0,330));S.save('x.png')"
