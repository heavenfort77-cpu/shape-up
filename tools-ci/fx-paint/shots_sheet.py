import sys; from PIL import Image, ImageDraw
d,out,*ids=sys.argv[1:]; K=['LIGHT','HEAVY','LOW','SWEEP','AIR','SPECIAL','RISE','BACK','SUPER','DEFENCE']; w,h=400,225
S=Image.new('RGB',(w*5,h*4*len(ids)))
for p,i in enumerate(ids):
    for n,k in enumerate(K):
        for j,t in enumerate('ab'):
            try: a=Image.open(f'{d}/{i}_{k}_{t}.jpg').resize((w,h))
            except Exception: continue
            ImageDraw.Draw(a).text((6,60),k+(' warning' if t=='a' else ''),fill='white',stroke_width=2,stroke_fill='black'); S.paste(a,(w*(n%5),h*(4*p+2*(n//5)+j)))
S.save(out)
