# python3.11 setsheet.py DIR out.png height start end   painted pictures, one scale
import sys,os; from PIL import Image,ImageDraw
d,o,h,a,b=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]); N=sorted(p for p in os.listdir(d) if os.path.exists(f'{d}/{p}/fig.png'))[a:b]; k=h/2000; I=[Image.open(f'{d}/{n}/fig.png') for n in N]; I=[i.resize((int(i.width*k),int(i.height*k)),Image.LANCZOS) for i in I]
x=y=0; P=[]; W=1960; rh=0
for n,i in zip(N,I):
    if x+i.width>W: x=0; y+=rh+14; rh=0
    P.append((x,y)); x+=i.width+10; rh=max(rh,i.height)
S=Image.new('RGB',(W,y+rh+14),(110,70,70)); q=ImageDraw.Draw(S)
for n,i,p in zip(N,I,P): S.paste(i,(p[0],p[1]+12),i); q.text(p,n,fill='white')
S.save(o); print(len(N))
