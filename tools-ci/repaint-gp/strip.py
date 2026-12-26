import sys;from PIL import Image
f,m=sys.argv[1:3]; a=[Image.open(f'c_{f}_{m}_{k}.png').convert('RGB').crop((130,30,520,580)) for k in range(8)]; s=Image.new('RGB',(390*4,1100))
for k,i in enumerate(a): s.paste(i,(390*(k%4),550*(k//4)))
s.save(f's_{f}_{m}.png')
