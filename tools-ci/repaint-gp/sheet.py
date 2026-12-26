"""sheet.py FID OUT names(line_k).. : painted pictures on one floor line"""
import sys,json,os; from PIL import Image,ImageDraw
f,o,*N=sys.argv[1:]; s=.26; W=440; S=Image.new('RGB',(W*min(5,len(N)),500*(-(-len(N)//5))),(84,92,104)); d=ImageDraw.Draw(S)
for i,n in enumerate(N):
    p=next((q for q in(f'loc/{f}_{n}',f'ci2/{f}_{n}') if os.path.exists(q+'/fig.png')),None); X,Y=i%5*W,i//5*500; d.text((X+4,Y+4),n,fill=(255,255,0))
    if not p: continue
    a=Image.open(p+'/fig.png'); c=json.load(open(p+'/crop.json'))['crop']; r=json.load(open(p+'/meta.json'))['root'] if os.path.exists(p+'/meta.json') else (926.5,1745); a=a.resize((round(a.width*s),round(a.height*s))); S.paste(a,(X+round(W*.42-(r[0]-c[0])*s),Y+490-round((r[1]-c[1])*s)),a)
S.save(o)
