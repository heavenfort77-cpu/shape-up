# python3.11 save.py OUT DEST : 200 and 400 px versions, same scale for every picture
import sys,numpy as np; from PIL import Image
im=Image.open(sys.argv[1]+'/fig.png'); im=im.crop(im.getbbox())
for n,s in((200,.1442),(400,.2884)):
    a=np.asarray(im).astype(float); a[...,:3]*=a[...,3:]/255; w,h=round(im.width*s),round(im.height*s)
    c=[np.asarray(Image.fromarray(a[...,k].astype('f4')).resize((w,h),Image.LANCZOS)) for k in range(4)]; A=np.clip(c[3],0,255)
    Image.fromarray(np.dstack([np.clip(np.stack(c[:3],-1)*255/np.maximum(A,1)[...,None],0,255),A]).round().astype('u1'),'RGBA').save(f'{sys.argv[2]}/stance_{n}.png')
