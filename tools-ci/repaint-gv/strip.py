import sys; from PIL import Image
d=sys.argv[1:]; o=Image.new('RGB',(8*250,len(d)*300),(110,110,118))
for r,q in enumerate(d):
    f,c=q.split('/')
    for i in range(8): im=Image.open(f'lk_{f}/{c}{i}.png').convert('RGBA').crop((35,0,385,420)).resize((250,300)); o.paste(im,(i*250,r*300),im)
o.save('v.png')
