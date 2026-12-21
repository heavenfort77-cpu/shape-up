import numpy as np
from PIL import Image, ImageDraw
import best_round as b
D='/mnt/project-files/art-study/fighters/roster/final-r11-graded/'; REF='/mnt/project-files/art-study/reference/'
refimg={'nocturne':'clip-vangogh-vs-mondrian/frames/f05.png','grid':'mondrian.jpg','constellation':'c_kandinsky.jpg','wave':'wave.jpg','howl':'the_scream.jpg'}
H=420; tiles=[]
for i,f in enumerate(b.IDS):
    sp=Image.open(D+f+'_full.png'); a=np.asarray(sp); m=a[:,:,3]>40
    c,w=b.clusters(a[:,:,:3][m],8); rl,rw=b.refpal(f); d=np.sqrt(((rl[:,None]-b.lab(c)[None])**2).sum(2)).min(1); sc=round(float((d*rw).sum()),1)
    t=sp.resize((round(sp.width*H/sp.height),H)); bg=Image.new('RGBA',t.size,(120,112,100,255)); bg.alpha_composite(t); parts=[bg.convert('RGB')]
    if f in refimg:
        r=Image.open(REF+refimg[f]).convert('RGB'); parts.append(r.resize((round(r.width*H/r.height),H)))
    W=sum(p.width for p in parts)+6; c_=Image.new('RGB',(W,H+22),'white'); x=0
    for p in parts: c_.paste(p,(x,22)); x+=p.width+6
    ImageDraw.Draw(c_).text((4,4),f'{b.NAMES[i]}  palette distance {sc}',fill='black'); tiles.append(c_); print('FINAL',b.NAMES[i],sc)
rows=[tiles[:4],tiles[4:]]; W=max(sum(t.width for t in r)+40 for r in rows)
out=Image.new('RGB',(W,2*(H+32)),'white')
for ri,r in enumerate(rows):
    x=0
    for t in r: out.paste(t,(x,ri*(H+32))); x+=t.width+10
out.save(D+'set-with-references.png')
