# card.png from a rendered painting; on the face the flat paint colour is mixed in, so thick strokes don't read as wrinkles: cardface.py OUT x y rx ry (canvas px)
import sys,numpy as np; from PIL import Image,ImageDraw,ImageFilter
O=sys.argv[1]; x,y,rx,ry=map(float,sys.argv[2:6]); c=Image.open(f'{O}/p_color.png').convert('RGB'); a=Image.open(f'{O}/p_albedo.png').convert('RGB')
m=Image.new('L',c.size); ImageDraw.Draw(m).ellipse((x-rx,y-ry,x+rx,y+ry),fill=255); k=np.asarray(m)>128
C,A=np.asarray(c,float),np.asarray(a,float); A=np.clip(A*(C[k].mean(0)/A[k].mean(0)),0,255); w=np.asarray(m.filter(ImageFilter.GaussianBlur(10)),float)[...,None]/255*.75
i=Image.fromarray((C*(1-w)+A*w).astype('uint8')); i.resize((1280,1120),Image.LANCZOS).save(f'{O}/card.png'); i.resize((900,788),Image.LANCZOS).save(f'{O}/look.jpg',quality=92)
