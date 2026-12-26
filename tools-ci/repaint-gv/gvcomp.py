# now against new on the fighter's own arena: big, and in the 960x540 game picture; edge read = share of outline pixels that stand out (same measure as comp.py)
import sys,json,numpy as np; from PIL import Image,ImageDraw,ImageFont; from scipy import ndimage as nd
fid,o,name=sys.argv[1:4]; ST='/mnt/project-files/art-study/stages/'; L=json.load(open(f'{ST}{fid}/{fid}_layers.json')); GS,GW,Z=478,440,200/110; G='/home/user/shape-up/game/'
far=Image.open(G+f'stages/{fid}_c_far.webp').convert('RGB'); near=Image.open(G+f'stages/{fid}_c_near.webp').convert('RGBA')
def stage(cx):
    f=Image.new('RGB',(960,540)); top=round(GS-Z*(GW-L['TOP'])); fo=round((cx-L['CAM_MIN'])*L['PARALLAX']*Z); no=round((cx-480/Z)*Z); f.paste(far.crop((fo,0,fo+960,far.height)),(0,top)); n=near.crop((no,0,no+960,near.height)); f.paste(n,(0,top),n); return f
def sized(im,s):
    a=np.asarray(im).astype(float); a[...,:3]*=a[...,3:]/255; w,h=round(im.width*s),round(im.height*s); ch=[np.asarray(Image.fromarray(a[...,k].astype('f4')).resize((w,h),Image.LANCZOS)) for k in range(4)]; A=np.clip(ch[3],0,255); return Image.fromarray(np.dstack([np.clip(np.stack(ch[:3],-1)*255/np.maximum(A,1)[...,None],0,255),A]).round().astype('u1'),'RGBA')
crop=lambda i:i.crop(i.getbbox())
new=crop(Image.open(f'{o}/fig.png')); old=Image.open(f'/mnt/project-files/art-study/fighters/roster/moves/{fid}_stance_200.png').convert('RGBA'); S1=.1442; n2=crop(sized(new,S1))
def edge(f,im,x,y):
    st=np.asarray(f).astype(float)@[.299,.587,.114]/255; a=np.asarray(im)[...,3]>128; l=np.asarray(im.convert('RGB')).astype(float)@[.299,.587,.114]/255; r=a&~nd.binary_erosion(a,iterations=2); ys,xs=np.where(r); return (np.abs(l[ys,xs]-st[np.clip(ys+y,0,539),np.clip(xs+x,0,959)])>.15).mean()*100
for nm,im in(('now',old),('new',n2)): v=[edge(stage(cx),im,x,GS-im.height) for cx in(300,480,640) for x in range(40,760,60)]; print(fid,nm,im.size,'edge read % worst',round(min(v)),'mean',round(np.mean(v)))
f=stage(480); f.paste(old,(230,GS-old.height),old); f.paste(n2,(520,GS-n2.height),n2); f.save(f'{o}/play.png')
W=2000; S=Image.new('RGB',(W,1990),(38,36,34)); d=ImageDraw.Draw(S); F=lambda z:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',z)
S.paste(stage(480).resize((W,1125),Image.LANCZOS).crop((0,60,W,1100)),(0,70)); k=.60; nb=crop(sized(new,k)); ob=old.resize((round(old.width*k/S1),round(old.height*k/S1)),Image.LANCZOS); fy=1085
S.paste(ob,(330-ob.width//2+60,fy-ob.height),ob); S.paste(nb,(1330-nb.width//2,fy-nb.height),nb)
d.text((40,18),name+' NOW (game picture, enlarged)',font=F(30),fill=(230,225,210)); d.text((930,18),'NEW (colours as they come out of Pigment Studio)',font=F(30),fill=(255,214,100)); d.text((40,1124),'IN THE GAME, 200 px fighters on their own arena (shown 2x)',font=F(28),fill=(230,225,210)); S.paste(f.crop((0,130,960,540)).resize((1920,820),Image.LANCZOS),(40,1165)); S.save(f'{o}/sheet.png')
