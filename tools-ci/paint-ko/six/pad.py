"""Wider canvas for painted things that reach past the shape (Namiko's foam claws, 66 px): PAD px on every side of the guides, cam.json and geo.json moved along."""
import os,sys,json; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np
s,d,P=sys.argv[1],sys.argv[2],int(sys.argv[3]); os.makedirs(d,exist_ok=True)
for n in('rest','cls','normal','depth','key','rim','sky'):
    a=cv2.imread(f'{s}/{n}.exr',-1); c=a[0,0]; assert np.allclose(a[-1,-1],c,atol=.02),(n,c,a[-1,-1]); b=np.empty((a.shape[0]+2*P,a.shape[1]+2*P,a.shape[2]),a.dtype); b[:]=c; b[P:-P,P:-P]=a; cv2.imwrite(f'{d}/{n}.exr',b)
c=json.load(open(s+'/cam.json')); c['W']+=2*P; c['H']+=2*P; json.dump(c,open(d+'/cam.json','w'))
g=json.load(open(s+'/geo.json')); g['bones']={k:[v[0]+P,v[1]+P] for k,v in g['bones'].items()}
if 'crest' in g: g['crest']=[[x+P,y+P] for x,y in g['crest']]
json.dump(g,open(d+'/geo.json','w')); print(d,c['W'],c['H'])
