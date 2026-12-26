import os,sys; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np
f=sys.argv[1]; r=lambda n:cv2.imread(f'ps_{f}/{n}.exr',-1)[...,:3][...,::-1]
c=np.round(r('cls')[...,0]); k=r('key')[...,0]+.5*r('sky')[...,0]; v=np.clip(k*.75,0,1); cv2.imwrite(f'v_{f}.png',(v*255).astype('u1'))
hb=c==20; ys,xs=np.where(hb); y0=ys.min(); m=hb&(np.arange(1600)[:,None]<y0+ (260)); ys,xs=np.where(m)
# largest blob near the top = face
n,l,st,_=cv2.connectedComponentsWithStats(m.astype('u1')); i=1+np.argmax(st[1:,4]); x,y,w,h=st[i][:4]; print(f,'face box',x,y,w,h)
S=5; o=cv2.resize(np.dstack([(v*255).astype('u1')]*3)[y-20:y+h+10,x-15:x+w+15],None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC)
for t in range(0,max(w,h)+40,10):
    q=(0,140,0) if t%50 else (0,0,255)
    cv2.line(o,(t*S,0),(t*S,o.shape[0]),q,1); cv2.line(o,(0,t*S),(o.shape[1],t*S),q,1)
    if t%20==0: cv2.putText(o,str(x-15+t),(t*S,10),0,.38,(0,255,255),1); cv2.putText(o,str(y-20+t),(0,t*S+10),0,.38,(0,255,255),1)
cv2.imwrite(f'face_{f}.png',o)
