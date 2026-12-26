"""Line blockout sheet: body as capsules from the rig joints + the planned attack picture at its real place and size."""
import json, sys, os
from PIL import Image, ImageDraw
sys.path.insert(0,'/home/user/w'); os.chdir('..'); a=sys.argv; sys.argv=['x']; import new_gv, attacks as A; os.chdir('pose')
Z=2.2; W,H=int(150*Z),int(165*Z); BE=('Wind','Wind2','Swing','Hit','Rec')
MV={'grid':[('special2','line',120,9),('rise2','yellow',60,70),('back2','block',110,35),('sup1','panels',115,60),('sup3','full',175,100)],'constellation':[('special2','return',90,60),('rise2','acute',60,115),('back2','falling',200,120),('sup1','tangent',145,66),('sup3','origin',200,60)]}
HOP={'rise2grid':35}
for f,L in MV.items():
    J=json.load(open(f'a1_joints_{f}.json')); T=Image.new('RGB',(W*5,H*5),(246,242,232)); st=J['stance']; ht=max(v[1] for v in st.values())-min(v[1] for v in st.values()); k=104/ht*Z
    for r,(m,pic,cx,cy) in enumerate(L):
        for c,b in enumerate(BE):
            if m+b not in J: continue
            j=J[m+b]; fl=min(v[1] for v in j.values()); ox,oy=W*c+int(60*Z),H*r+H-int(16*Z); hop=HOP.get(m+f,0)*Z*(b=='Hit'); mx=(j['L_Foot'][0]+j['R_Foot'][0])/2 if not hop else j['C_Hips'][0]
            q=lambda n:(ox+(j[n][0]-mx)*k,oy-hop-(j[n][1]-fl)*k-3*Z); d=ImageDraw.Draw(T); d.line((W*c,oy,W*c+W,oy),fill=(120,110,100),width=2)
            def cap(a,b,w,col): d.line((*q(a),*q(b)),fill=col,width=int(w*Z)); [d.ellipse((q(e)[0]-w*Z/2,q(e)[1]-w*Z/2,q(e)[0]+w*Z/2,q(e)[1]+w*Z/2),fill=col) for e in (a,b)]
            for s,col in (('R',(150,150,165)),('L',(70,72,92))):
                if s=='L':
                    cap('C_Hips','C_Head',17,(105,107,128)); x,y=q('C_Head'); d.ellipse((x-9*Z,y-20*Z,x+9*Z,y+1*Z),fill=(105,107,128))
                cap(s+'_UpperLeg',s+'_LowerLeg',11,col); cap(s+'_LowerLeg',s+'_Foot',8,col); cap(s+'_Foot',s+'_ToeBase',6,col); cap(s+'_UpperArm',s+'_LowerArm',7,col); cap(s+'_LowerArm',s+'_Hand',6,col)
            d.text((W*c+8,H*r+8),f'{f} {m} {b}',fill=(40,40,50))
    T.save(f'blockout_{f}.png')
