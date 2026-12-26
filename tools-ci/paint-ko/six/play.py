"""stance, koFloor and win on the fighter's own arena at double size; play.py FID stance400.png out"""
import sys,json; from PIL import Image
f,st,out=sys.argv[1:4]; P='/mnt/project-files/art-study/fighters/repaint-kit/ko-win-six/painted/'; W='/tmp/claude-0/st2/w2/'
a=Image.open(W+f+'_c_far_2x.webp').convert('RGBA'); n=Image.open(W+f+'_c_near_2x.webp').convert('RGBA'); c=a.crop((500,228,2420,1308)); c.alpha_composite(n.crop((800,228,2720,1308))); G=940
s=Image.open(st).convert('RGBA'); c.alpha_composite(s,(40,G-s.height))
for p,x in(('koFloor',930),('win',1580)):
    g=Image.open(f'{P}{f}_{p}/g400.png').convert('RGBA'); w,h,ax,ay=json.load(open(f'{P}{f}_{p}/anchor.json'))['400']; assert g.size==(w,h); q=json.load(open(f'{P}{f}_{p}/anchor.json'))['200']; assert [2*v for v in q]==[w,h,ax,ay]; c.alpha_composite(g,(x-ax,G-ay))
c.convert('RGB').save(out)
