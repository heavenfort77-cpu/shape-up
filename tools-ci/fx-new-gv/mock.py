import sys,json,os
from PIL import Image
src,out=sys.argv[1:3]; M=json.load(open(f'{src}/meta.json')) if os.path.exists(f'{src}/meta.json') else None
sys.argv=['x']; import new_gv as N, attacks as A
S='/home/user/shape-up/game/stages/'; Z=1.82*2
# picture: centre x (from body middle), centre height, extra foe distance
AT={'grid_line':(120,9),'grid_yellow':(60,90),'grid_block':(110,35),'grid_panels':(115,60),'grid_full':(175,68),'constellation_return':(150,60),'constellation_acute':(60,115),'constellation_falling':(200,150),'constellation_tangent':(145,66),'constellation_origin':(200,66)}
W,H=960,540; T=Image.new('RGB',(W*2,H*5))
for i,(n,(cx,cy)) in enumerate(AT.items()):
    pid=n.split('_')[0]; other={'grid':'constellation','constellation':'grid'}[pid]; bg=Image.new('RGB',(W*2,H*2),(60,70,90))
    for l in ('far','near'):
        a=Image.open(f'{S}{other}_c_{l}.webp').convert('RGBA'); k=H*2/a.height; a=a.resize((int(a.width*k),H*2)); bg.paste(a,((W*2-a.width)//2,0),a)
    fl=H*2-150; bx=560
    f=f'{src}/{n}_1.png' if not os.path.isdir(f'{src}/preview') else f'{src}/preview/{n}_1.png'; a=Image.open(f).convert('RGBA'); m=f[:-4]+'_mask.png'
    if os.path.exists(m): a.putalpha(Image.open(m).convert('L').resize(a.size))
    w,h,mg,u=A.SPEC[n]; k=Z*((w+2*mg)/ (a.width)); k=Z/ (a.width/( (int(round((w+2*mg)*u/8))*8)/u)); a=a.resize((int(a.width*k),int(a.height*k)),Image.LANCZOS)
    bg.paste(a,(int(bx+cx*Z-a.width/2),int(fl-cy*Z-a.height/2)),a)
    for x,g,p in ((bx,pid,'specHit'),(bx+int(200*Z),other,'stance')):
        q=Image.open(f'/mnt/project-files/art-study/fighters/roster/moves/{g}_{p}_200.png').convert('RGBA'); q=q.crop(q.getbbox()); q=q.resize((q.width*2,q.height*2)); q=q if g==pid else q.transpose(0); bg.paste(q,(x-q.width//2,fl-q.height),q)
    T.paste(bg.resize((W,H),Image.LANCZOS),((i//5)*W,(i%5)*H))
T.save(out,quality=88)
