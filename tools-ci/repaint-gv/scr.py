import sys; from PIL import Image,ImageDraw
p,o=sys.argv[1:3]; s=Image.new('RGB',(1460,1250),(20,20,24)); d=ImageDraw.Draw(s)
for n in(0,1):
    d.text((n*730+6,4),('NOW IN THE GAME','NEW')[n],fill='white',font_size=22)
    for r,k in enumerate(('sel','vs0','vs1')): i=Image.open(f'{p}_{k}{n}.png').convert('RGB'); s.paste(i.resize((720,405),Image.LANCZOS),(n*730,34+r*406))
s.save(o,quality=90)
