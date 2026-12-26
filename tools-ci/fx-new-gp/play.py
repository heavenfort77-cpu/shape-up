# play-size look: each picture at 2x canvas (zoom 1.82 x 2 / 2), beside the fighter at the hit offset
import sys, json, glob
from PIL import Image
S=sys.argv[1]; src=sys.argv[2]; out=sys.argv[3]; k=2.4
OFF={'mosaic_march':(55,60,60,90),'mosaic_snatch':(48,120,118,118),'mosaic_leaf':(60,7,90,14),'mosaic_fall':(75,65,100,130),'mosaic_age':(66,62,132,132),
'dot_step':(-80,34,160,44),'dot_drop':(60,30,70,70),'dot_decoy':(120,55,88,88),'dot_spray':(85,60,120,100),'dot_every':(91,68,132,136)}
M=json.load(open(sys.argv[4])); R='/mnt/project-files/art-study/fighters/roster/moves/'
CW,CH=int(230*k),int(195*k); W=Image.new('RGB',(CW*2,CH*5),(58,74,96))
for i,(n,(x,y,w,h)) in enumerate(OFF.items()):
    pid=n.split('_')[0]; c=Image.new('RGB',(CW,CH),(70,88,108) if pid=='mosaic' else (96,112,84)); c.paste((44,52,60),(0,CH-int(18*k),CW,CH)); fl=CH-18*k; ox=(180 if n=='dot_step' else 60)*k
    f=Image.open(R+f'{pid}_superHit2_200.png').convert('RGBA'); bb=f.getbbox(); f=f.crop(bb); q=118*k/f.height; f=f.resize((int(f.width*q),int(f.height*q)),Image.LANCZOS); SUP=n in('mosaic_fall','mosaic_age','dot_spray','dot_every'); put=lambda: c.paste(f,(int(ox-f.width/2),int(fl-f.height)),f); (None if SUP else put())
    m=M[n+'_0']; a=Image.open(f'{src}/{n}_0.png').convert('RGBA')
    if len(sys.argv)<6:
        mk=Image.open(f'{src}/{n}_0_mask.png').convert('L').resize(a.size); a.putalpha(mk)
    aw=m['W']/m['u']*w/m['w']*k; ah=m['H']/m['u']*h/m['h']*k; a=a.resize((int(aw),int(ah)),Image.LANCZOS); c.paste(a,(int(ox+x*k-aw/2),int(fl-y*k-ah/2)),a); (put() if SUP else None); W.paste(c,((i//5)*CW,(i%5)*CH))
W.save(out)
