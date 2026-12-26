import os
# share of the flat colour on the face
FLAT=.75
import sys,numpy as np;from PIL import Image;from scipy import ndimage as nd
o=sys.argv[1]; c=np.asarray(Image.open(f'{o}/p_color.png').convert('RGB')).astype(float); t=np.asarray(Image.open(f'{o}/p_transparent.png'))[...,3].astype(float)

# soft skin: the thick-paint relief is turned down on the face (Pigment's own flat colour, 'albedo'), everything else keeps it
F=os.path.exists(f'{o}/p_albedo.png')
# a figure that ends at the picture edge has a canvas a few px taller than its skin mask: fill the rest with none
if F: sk=np.asarray(Image.open(f'{o}/skin.png').convert('L')).astype(float); sk=np.pad(sk,((0,c.shape[0]-sk.shape[0]),(0,c.shape[1]-sk.shape[1]))); k=nd.gaussian_filter(sk/255,3)[...,None]*FLAT; al=np.asarray(Image.open(f'{o}/p_albedo.png').convert('RGB')).astype(float); print('face colour vs flat colour, mean diff',np.abs(c-al)[k[...,0]>FLAT*.9].mean().round(1)); c=c*(1-k)+al*k
m=t>70; lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>400]); m=nd.binary_closing(m,iterations=3)
core=nd.binary_erosion(t>70,iterations=2); idx=nd.distance_transform_edt(~core,return_distances=False,return_indices=True); c=c[idx[0],idx[1]]
a=np.clip(nd.gaussian_filter(m.astype(float),1.0)*2-.7,0,1); I=Image.fromarray(np.dstack([c,a*255]).round().astype('u1'),'RGBA'); I.save(f'{o}/fig.png'); g=Image.new('RGBA',I.size,(84,92,104,255)); g.alpha_composite(I); g.convert('RGB').save(f'{o}/big.png')
