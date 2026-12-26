import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import sys,re,cv2,numpy as np;from PIL import Image;from scipy import ndimage as nd
# colour from Pigment's colour picture with the bare canvas taken out where paint is thin; outline from its transparent picture
w,o=sys.argv[1:3]
c=np.asarray(Image.open(f'{o}/p_color.png').convert('RGB')).astype(float)
# thick dark paint catches the studio light and turns grey: there the paint's own colour is used (Pigment's albedo picture); Namiko only, Wail's looks are approved with it
if w=='wave': B=np.asarray(Image.open(f'{o}/p_albedo.png').convert('RGB')).astype(float); w_=.88*np.clip((52-B@[.299,.587,.114])/26,0,1)[...,None]; c=c*(1-w_)+B*w_
t=np.asarray(Image.open(f'{o}/p_transparent.png'))[...,3].astype(float)
f=cv2.imread(f'{o}/mask.png',0)>128; f=nd.binary_erosion(f,iterations=3)
bare=t<60; ib=nd.distance_transform_edt(bare,return_distances=False,return_indices=True); c=np.where((bare&f)[...,None],c[ib[0],ib[1]],c); m=(t>70)|f; lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>400]); m=nd.binary_closing(m,iterations=2)
core=nd.binary_erosion(m,iterations=5); idx=nd.distance_transform_edt(~core,return_distances=False,return_indices=True)
L=c@[.299,.587,.114]; sat=c.max(-1)-c.min(-1); ref=c[idx[0],idx[1]]; rl=ref@[.299,.587,.114]
# grey rim: near the edge, dull, and lighter than the solid dark paint right behind it
# a light stroke along the edge is paint, not canvas: solid and a few px wide
lit=nd.binary_dilation(nd.binary_opening((L>178)&nd.binary_erosion(m,iterations=2),iterations=2),iterations=2)&(L>120)
rim=~core&m&~lit&(sat<34)&(rl<95)&(L>rl+12); rim=nd.binary_dilation(rim,iterations=1)&~core&m&~lit&(sat<60)
c[rim]=ref[rim]; c2=c
hole=(t<150)&m&~lit; paint=nd.binary_erosion(m&(t>=200)); ih=nd.distance_transform_edt(~paint,return_distances=False,return_indices=True); c=np.where((hole&(((L>150)&(rl<140))|(c.min(-1)>228)))[...,None],c[ih[0],ih[1]],c)
i2=nd.distance_transform_edt(~nd.binary_erosion(m,iterations=1),return_distances=False,return_indices=True); c=np.where(nd.binary_erosion(m,iterations=1)[...,None],c,c[i2[0],i2[1]])
lab,n=nd.label((c.min(-1)>165)&m); l_=c@[.299,.587,.114]; med=cv2.medianBlur(np.clip(l_,0,255).astype('u1'),25)
bad=np.zeros_like(m); sl=nd.find_objects(lab)
for i,q in enumerate(sl):
    g=lab[q]==i+1
    if g.sum()<160 and med[q][g].mean()<115 and (c[q][g].max(-1)-c[q][g].min(-1)).mean()<45: bad[q]|=g
bad=nd.binary_dilation(bad,iterations=2)&m if w=='howl' else bad&False; bb=slice(0,520) ; k=bad.copy(); k[bb.stop:]=False
c=np.where(k[...,None],cv2.inpaint(np.clip(c,0,255).astype('u1'),k.astype('u1'),3,cv2.INPAINT_TELEA),c); print('specks',k.sum())
a=np.clip(nd.gaussian_filter(m.astype(float),1.0)*2-.7,0,1); Image.fromarray(np.dstack([c,a*255]).round().astype('u1'),'RGBA').save(f'{o}/fig.png'); print(w,'rim px',rim.sum(),'canvas',c2.shape)
