import sys; from PIL import Image
o=sys.argv[1]; P=[Image.open(p).convert('RGBA') for p in sys.argv[2:]]; w=900; I=[p.resize((w,round(p.height*w/p.width))) for p in P]; S=Image.new('RGB',(w*len(I),max(i.height for i in I)),(128,140,135))
for n,i in enumerate(I): S.paste(i,(n*w,0),i)
S.save(o)
