import sys
from PIL import Image,ImageDraw
D=sys.argv[1]; G='top_out'; M='/mnt/project-files/art-study/fighters/roster/moves'
N=dict(nocturne='Nocturne',grid='Quadra',constellation='Vektor',dot='Pointelle'); T=dict(superWind='super wind-up',throwToss='throw',block='block',jumpUp='jump up',washSoak='wash guard hit',throwGrab='throw grab',backWind='back attack wind-up'); T['def']='defence'
L=[(f,p) for f,P in dict(grid='superWind def block jumpUp washSoak throwToss',dot='superWind throwToss',nocturne='def superWind',constellation='def block throwGrab throwToss washSoak backWind').items() for p in P.split()]
W=Image.new('RGB',(4*400,4*330),(28,29,46)); d=ImageDraw.Draw(W)
O=sys.argv[3] if len(sys.argv)>3 else M
for i,(f,p) in enumerate(L):
    x,y=i%4*400,i//4*330; d.rectangle((x,y,x+398,y+328),outline=(60,62,90)); d.text((x+8,y+5),f'{N[f]}: {T[p]}',fill='white'); d.text((x+70,y+18),'old',fill=(150,150,170)); d.text((x+270,y+18),'new',fill=(255,220,90))
    for j,S in enumerate((O,G if f=='grid' else D)):
        im=Image.open(f'{S}/{f}_{p}_200.png').convert('RGBA'); W.paste(im,(x+j*200+(200-im.width)//2,y+322-im.height),im)
W.save(sys.argv[2])
