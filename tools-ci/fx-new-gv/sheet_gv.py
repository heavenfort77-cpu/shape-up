"""Line blockout sheet: body as capsules from the rig joints + the planned attack picture at its real place and size."""
import json, sys, os
from PIL import Image, ImageDraw
sys.path.insert(0,'/home/user/w'); os.chdir('..'); a=sys.argv; sys.argv=['x']; import new_gv, attacks as A; os.chdir('pose')
Z=2.2; W,H=int(420*Z),int(250*Z)
MV={'grid':[('special2','line',120,9),('rise2','yellow',60,70),('back2','block',110,35),('sup1','panels',115,60),('sup3','full',175,100)],'constellation':[('special2','return',90,60),('rise2','acute',60,115),('back2','falling',200,120),('sup1','tangent',145,66),('sup3','origin',200,60)]}
HOP={'rise2grid':35}
for f,L in MV.items():
    J=json.load(open(f'a1_joints_{f}.json')); T=Image.new('RGB',(W*2,H*5),(246,242,232)); st=J['stance']; ht=max(v[1] for v in st.values())-min(v[1] for v in st.values()); k=104/ht*Z
    for r,(m,pic,cx,cy) in enumerate(L):
        for c,b in enumerate(('Wind','Hit')):
            j=J[m+b]; fl=min(v[1] for v in j.values()); ox,oy=W*c+int(75*Z),H*r+H-int(16*Z); hop=HOP.get(m+f,0)*Z*(c==1); mx=(j['L_Foot'][0]+j['R_Foot'][0])/2 if not hop else j['C_Hips'][0]
            q=lambda n:(ox+(j[n][0]-mx)*k,oy-hop-(j[n][1]-fl)*k-3*Z); d=ImageDraw.Draw(T); d.line((W*c,oy,W*c+W,oy),fill=(120,110,100),width=2)
            def cap(a,b,w,col): d.line((*q(a),*q(b)),fill=col,width=int(w*Z)); [d.ellipse((q(e)[0]-w*Z/2,q(e)[1]-w*Z/2,q(e)[0]+w*Z/2,q(e)[1]+w*Z/2),fill=col) for e in (a,b)]
            for s,col in (('R',(150,150,165)),('L',(70,72,92))):
                if s=='L':
                    cap('C_Hips','C_Head',17,(105,107,128)); x,y=q('C_Head'); d.ellipse((x-9*Z,y-20*Z,x+9*Z,y+1*Z),fill=(105,107,128))
                cap(s+'_UpperLeg',s+'_LowerLeg',11,col); cap(s+'_LowerLeg',s+'_Foot',8,col); cap(s+'_Foot',s+'_ToeBase',6,col); cap(s+'_UpperArm',s+'_LowerArm',7,col); cap(s+'_LowerArm',s+'_Hand',6,col)
            n=f'{f}_{pic}'; w,h,mg,u=A.SPEC[n]; im=Image.open(f'../n1/preview/{n}_{"t" if c==0 else "0"}.png').convert('RGBA'); im.putalpha(Image.open(f'../n1/preview/{n}_{"t" if c==0 else "0"}_mask.png').convert('L').resize(im.size)); im=im.resize((int(im.width/u*Z),int(im.height/u*Z)),Image.LANCZOS)
            if c==0: im=Image.merge('RGBA',[im.getchannel('A').point(lambda v:v//3*0+c0) for c0 in (190,90,40)]+[im.getchannel('A')])
            else: im.putalpha(im.getchannel('A').point(lambda v:v*3//4))
            T.paste(im,(int(ox+cx*Z-im.width/2),int(oy-cy*Z-im.height/2)),im); d.text((W*c+8,H*r+8),f'{f} {m} {b}',fill=(40,40,50))
    T.save(f'blockout_{f}.png')
