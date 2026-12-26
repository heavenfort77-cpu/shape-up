# face guide with a pixel grid: python3.11 guide.py id x0 y0 w
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np,sys
f_,x0,y0,w=sys.argv[1],*map(int,sys.argv[2:5]); r=lambda n:cv2.imread(f'ps_{f_}/{n}.exr',-1)
k=r('key')[...,0]*.8+.5*r('rim')[...,0]+.45*r('sky')[...,0]; n=r('normal')[...,:3]*.5+.5; f=1000//w
a=cv2.cvtColor((np.clip(k[y0:y0+w,x0:x0+w],0,1)**.6*255).astype('u1'),cv2.COLOR_GRAY2BGR); b=(np.clip(n[y0:y0+w,x0:x0+w],0,1)*255).astype('u1'); o=np.hstack([cv2.resize(i,None,fx=f,fy=f) for i in(a,b)])
for t in range(0,w,20):
    for s in(0,w*f): cv2.line(o,(s+t*f,0),(s+t*f,w*f),(0,120,0),1); cv2.line(o,(0,t*f),(2*w*f,t*f),(0,120,0),1); cv2.putText(o,str(x0+t),(s+t*f,10),0,.4,(0,255,255),1)
    cv2.putText(o,str(y0+t),(0,t*f+12),0,.4,(0,255,255),1)
cv2.imwrite('guide.png',o)
