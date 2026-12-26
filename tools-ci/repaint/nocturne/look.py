# look.py DIR OUT pose,pose : whole figures large, three per row
import sys
from PIL import Image,ImageDraw
D,O,L=sys.argv[1:4];L=L.split(',');o=Image.new('RGB',(3*660,-(-len(L)//3)*660),(150,140,130));d=ImageDraw.Draw(o)
for k,p in enumerate(L):
    i=Image.open(f'{D}/{p}/fig.png').convert('RGBA');i=i.crop(i.getbbox());s=650/max(i.size);i=i.resize((int(i.width*s),int(i.height*s)),Image.LANCZOS);o.paste(i,(k%3*660+5,k//3*660+655-i.height),i);d.text((k%3*660+4,k//3*660+4),p)
o.save(O)
