"""Vektor koFloor: the wand lay past the edge of the paving. Slide the wand (its own pieces) toward the hand, behind the figure."""
import numpy as np,sys; from PIL import Image; from scipy import ndimage as nd
f,DX=sys.argv[1],int(sys.argv[2]); im=Image.open(f).convert('RGBA'); a=np.asarray(im); lab,n=nd.label(a[...,3]>8); ob=nd.find_objects(lab); big=np.argmax(nd.sum(a[...,3]>8,lab,range(1,n+1)))+1; pick=[]
for i,o in enumerate(ob):
    k=i+1; y0,y1,x0,x1=o[0].start,o[0].stop,o[1].start,o[1].stop; s=(lab[o]==k).sum()
    if s>200: print(k,s,'x',x0,x1,'y',y0,y1,'BODY' if k==big else '')
    if k!=big and x1<240 and y1<1000: pick.append(k)
w=np.isin(lab,pick); A=a.copy(); A[~w]=0; B=a.copy(); B[w]=0; c=Image.new('RGBA',im.size); c.paste(Image.fromarray(A),(DX,0)); c.alpha_composite(Image.fromarray(B)); c.save(sys.argv[3]); print('moved',pick)
