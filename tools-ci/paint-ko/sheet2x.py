"""Old and new at the same scale: every fighter on their arena as a 1920 px wide screen shows them. Top = today's files enlarged 2x, bottom = the double-size files."""
from PIL import Image, ImageDraw, ImageFont
import glob, struct, sys
G='/home/user/shape-up/game'; O='/mnt/project-files/fixes/poses-2x'
N=[('swirl','Nocturne'),('grid','Quadra'),('constellation','Vektor'),('mosaic','Gilda'),('wave','Namiko'),('howl','Wail'),('dot','Pointelle')]
CW,CH=272,480; s=Image.new('RGB',(CW*7+8*8,2*(CH+44)+8),(20,20,26)); d=ImageDraw.Draw(s); F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
for i,(sid,n) in enumerate(N):
    x=8+i*(CW+8)
    for r in (0,1):
        y=8+r*(CH+44); d.text((x,y+4),f'{n}: '+('now' if r==0 else 'double'),font=F,fill='white')
        g=[Image.open(f'{G}/stages/{sid}_c_{l}.webp').convert('RGBA') if r==0 else Image.open(f'out2x/stages/{sid}_c_{l}_2x.webp').convert('RGBA') for l in('far','near')]
        a=Image.open(f'ship/{sid}_stance.webp').convert('RGBA') if r==0 else Image.open(f'fit/{sid}_stance.png')
        if r==0: g=[q.resize((q.width*2,q.height*2),Image.BILINEAR) for q in g]; a=a.resize((a.width*2,a.height*2),Image.BILINEAR)
        c=Image.new('RGBA',(CW,CH))
        for q in g: X=(q.width-CW)//2+200; Y=q.height-CH-120; c.alpha_composite(q.crop((X,Y,X+CW,Y+CH)))
        c.alpha_composite(a,((CW-a.width)//2,CH-a.height-14)) if a.width<=CW else c.paste(a,((CW-a.width)//2,CH-a.height-14),a)
        s.paste(c.convert('RGB'),(x,y+34))
s.save('old-new.png'); print(s.size)
