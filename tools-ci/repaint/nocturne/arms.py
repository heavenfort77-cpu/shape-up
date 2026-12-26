"""upper-body close-ups: arms.py DIR OUT pose,pose"""
import sys;from PIL import Image,ImageDraw
D,O,L=sys.argv[1],sys.argv[2],sys.argv[3].split(',');o=Image.new('RGB',(4*490,-(-len(L)//4)*490),(60,75,130));d=ImageDraw.Draw(o)
for k,p in enumerate(L):
    i=Image.open(f'{D}/{p}/fig.png').convert('RGBA');b=i.getbbox();i=i.crop((b[0],b[1],b[2],b[1]+int((b[3]-b[1])*.72)));s=min(485/i.width,485/i.height);i=i.resize((int(i.width*s),int(i.height*s)),Image.LANCZOS);o.paste(i,(k%4*490,k//4*490),i);d.text((k%4*490+4,k//4*490+4),p,fill='white')
o.save(O)
