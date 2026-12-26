# sil.py FID DIR OUT names.. : 200 px fighters in colour and as black shapes, with shape overlap (IoU, common foot point) against the first name
import sys,json,os,numpy as np; from PIL import Image,ImageDraw
f,d,o,*N=sys.argv[1:]; A=json.load(open(f'{d}/anchors.json')); W,H,FX,FY=300,280,130,262; S=Image.new('RGB',(W*len(N),H*2),(214,205,188)); D=ImageDraw.Draw(S); M=[]
for i,n in enumerate(N):
    im=Image.open(f'{d}/{n}/g200.png').convert('RGBA'); a=A[n]['200']; c=Image.new('RGBA',(W,H)); c.alpha_composite(im,(FX-a[2],FY-a[3])) if FX>=a[2] else c.alpha_composite(im.crop((a[2]-FX,0,im.width,im.height)),(0,FY-a[3]))
    m=np.array(c)[...,3]>100; M.append(m); S.paste(c,(W*i,0),c); S.paste((20,16,14),(W*i,H,W*i+W,2*H),Image.fromarray((m*255).astype('uint8')))
    y=np.where(m.any(1))[0]; x=np.where(m.any(0))[0]; q=(m&M[0]).sum()/(m|M[0]).sum(); D.text((W*i+6,4),f'{n} iou {q:.2f} h {FY-y[0]} reach {x[-1]-FX}',fill=(120,0,0)); print(n,f'overlap {q:.2f} top {FY-y[0]} front {x[-1]-FX} back {FX-x[0]}')
S.save(o)
