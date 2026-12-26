import re,sys; s=open('/home/user/gp/clip_gp.py').read(); sys.argv=['x',sys.argv[1],'ci','/dev/null']
a=s[:s.index('def sized')]; exec(a)
from PIL import ImageDraw
o=old_pack(); N=[n for n in M['poses'] if n in o]; W=230; H=235; c=10; S=Image.new('RGB',(W*c,H*((len(N)+c-1)//c)),(110,125,120)); d=ImageDraw.Draw(S)
for i,n in enumerate(N):
    im,ax,ay=o[n]; x,y=i%c*W,i//c*H; S.paste(im,(x+100-int(ax),y+H-8-int(ay)),im); d.text((x+3,y+2),n,fill=(255,255,0)); d.line((x,y+H-8,x+W,y+H-8),fill=(80,90,90)); d.line((x+100,y+H-14,x+100,y+H),fill=(255,0,0))
S.save(f'old_{F_}.png')
