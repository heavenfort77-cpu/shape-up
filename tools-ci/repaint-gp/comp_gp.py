"""comp_gp.py FID OUT HEADTOP SOLE: old-vs-new sheet on the fighter's own arena; the new figure's hat/hair top to sole is drawn as tall as the current picture (200 px)."""
import sys,json,numpy as np; from PIL import Image,ImageDraw,ImageFont; from scipy import ndimage as nd
F_,O,TOPY,SOLE=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]); NAME={'mosaic':'Gilda','dot':'Pointelle'}[F_]
L=json.load(open(f'/mnt/project-files/art-study/stages/{F_}/{F_}_layers.json')); GS,GW,Z=478,440,200/110; G='/home/user/shape-up/game/'; RO='/mnt/project-files/art-study/fighters/roster/final-r11-graded/'
far=Image.open(G+f'stages/{F_}_c_far.webp').convert('RGB'); near=Image.open(G+f'stages/{F_}_c_near.webp').convert('RGBA')
def stage(cx):
    f=Image.new('RGB',(960,540)); top=round(GS-Z*(GW-L['TOP'])); fo=round((cx-L['CAM_MIN'])*L['PARALLAX']*Z); no=round((cx-480/Z)*Z)
    f.paste(far.crop((fo,0,fo+960,far.height)),(0,top)); n=near.crop((no,0,no+960,near.height)); f.paste(n,(0,top),n); return f
def sized(im,s):
    a=np.asarray(im).astype(float); a[...,:3]*=a[...,3:]/255; w,h=round(im.width*s),round(im.height*s)
    ch=[np.asarray(Image.fromarray(a[...,k].astype('f4')).resize((w,h),Image.LANCZOS)) for k in range(4)]; A=np.clip(ch[3],0,255); rgb=np.stack(ch[:3],-1)*255/np.maximum(A,1)[...,None]
    r=Image.fromarray(np.dstack([np.clip(rgb,0,255),A]).round().astype('u1'),'RGBA'); return r.crop(r.getbbox())
new=Image.open(f'{O}/fig.png'); old=Image.open(RO+F_+'_200.png').convert('RGBA'); olF=Image.open(RO+F_+'_full.png').convert('RGBA'); s1=200/(SOLE-TOPY); n200=sized(new,s1)
def edge(f,im,x,y):
    st=np.asarray(f).astype(float)@[.299,.587,.114]/255; a=np.asarray(im)[...,3]>128; l=np.asarray(im.convert('RGB')).astype(float)@[.299,.587,.114]/255
    r=a&~nd.binary_erosion(a,iterations=2); ys,xs=np.where(r); return (np.abs(l[ys,xs]-st[np.clip(ys+y,0,539),np.clip(xs+x,0,959)])>.15).mean()*100
drop=lambda f,im,x,foot:f.paste(im,(round(x),round(foot)-im.height),im)
print('sizes',old.size,n200.size)
for nm,im in(('current',old),('new',n200)):
    v=[edge(stage(cx),im,x,GS-im.height) for cx in(300,480,640) for x in range(40,760,60)]; print('edge read %',nm,'worst',round(min(v)),'mean',round(np.mean(v)))
f=stage(480); drop(f,old,190,GS); drop(f,n200,560,GS); f.save(f'{O}/play.png')
W=2000; S=Image.new('RGB',(W,1950),(38,36,34)); d=ImageDraw.Draw(S); Fn=lambda z:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',z)
b=stage(480).resize((W,1125),Image.LANCZOS).crop((0,60,W,1060)); S.paste(b,(0,70)); k=870/(SOLE-TOPY); of=sized(olF,870/olF.height); nf=sized(new,k); fy=1050
drop(S,of,150,fy); drop(S,nf,1020,fy)
d.text((40,18),NAME+' NOW',font=Fn(34),fill=(230,225,210)); d.text((930,18),'NEW (colours exactly as they come out of Pigment Studio)',font=Fn(30),fill=(255,214,100))
d.text((40,1085),f"IN THE GAME, 200 px fighters on {NAME}'s arena (shown 2x)",font=Fn(28),fill=(230,225,210)); S.paste(f.crop((0,150,960,540)).resize((1920,780),Image.LANCZOS),(40,1140)); S.save(f'{O}/sheet.png')
