import sys,acts; from PIL import Image,ImageDraw
f=sys.argv[1]; N=sys.argv[3:] or list(acts.K[f]); c=9; S=Image.new('RGB',(c*222,(len(N)+c-1)//c*262)); d=ImageDraw.Draw(S)
for i,n in enumerate(N): im=Image.open(f'ap/{f}_{n}.png').convert('RGB').resize((262,262)).crop((20,0,242,262)); S.paste(im,(i%c*222,i//c*262)); d.text((i%c*222+4,i//c*262+3),n,fill=(255,255,0))
S.save(sys.argv[2])
