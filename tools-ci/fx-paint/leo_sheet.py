import sys; from PIL import Image, ImageDraw, ImageFont
d,out=sys.argv[1:3]; F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
N=dict(swirl='Nocturne',grid='Quadra',constellation='Vektor',mosaic='Gilda',wave='Namiko',howl='Wail',dot='Pointelle'); K=dict(HEAVY='heavy punch',SPECIAL='special',RISE='rising attack',BACK='low or trap',SUPER='super')
w,h=480,250; S=Image.new('RGB',(w*5+20,h*7+30),'#15151c')
for j,(i,n) in enumerate(N.items()):
    for c,k in enumerate(K):
        try: a=Image.open(f'{d}/{i}_{k}.png').convert('RGB').crop((100,125,860,521)).resize((w-4,h-4),Image.LANCZOS)
        except Exception as e: print(e); continue
        ImageDraw.Draw(a).text((8,6),n+', '+K[k],font=F,fill='white',stroke_width=3,stroke_fill='black'); S.paste(a,(10+w*c,15+h*j))
S.save(out,quality=92)
