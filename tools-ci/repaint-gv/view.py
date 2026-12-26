import sys,numpy as np;from PIL import Image;from scipy import ndimage as nd
# Pigment's own colours: colour picture for the paint, transparent picture only for the outline (its light colours come out wrong)
o=sys.argv[1]; c=np.asarray(Image.open(f'{o}/p_color.png').convert('RGB')).astype(float); t=np.asarray(Image.open(f'{o}/p_transparent.png'))[...,3].astype(float)
m=t>70; lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>400]); m=nd.binary_closing(m,iterations=3)
core=nd.binary_erosion(t>70,iterations=2); idx=nd.distance_transform_edt(~core,return_distances=False,return_indices=True); c=c[idx[0],idx[1]]
a=np.clip(nd.gaussian_filter(m.astype(float),1.0)*2-.7,0,1); rgba=np.dstack([c,a*255]).round().astype('u1'); I=Image.fromarray(rgba,'RGBA'); I.save(f'{o}/fig.png')
g=Image.new('RGBA',I.size,(70,64,58,255)); g.alpha_composite(I); g=g.convert('RGB'); g.save(f'{o}/big.png'); g.crop((640,80,1180,620)).resize((1080,1080),Image.LANCZOS).save(f'{o}/top.png')
