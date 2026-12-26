# card_gp.sh FID FIGDIR : -> card/FID/card.png
cd /home/user/gp; o=card/$1; mkdir -p $o; python3.11 bg_gp.py $1 $2 $o && bash /mnt/project-files/tools/pigment-linux/pig.sh --render $o/rec.json --out "$o/p_{mode}.png" --mode color,albedo > $o/pig.log 2>&1; python3 -c "
from PIL import Image
from PIL import ImageFilter
i=Image.open('$o/p_color.png').convert('RGB'); k=Image.open('$o/skin.png').filter(ImageFilter.GaussianBlur(3)).point(lambda v:int(v*.75)); i.paste(Image.open('$o/p_albedo.png').convert('RGB'),(0,0),k); i.resize((1280,1120),Image.LANCZOS).save('$o/card.png')"
