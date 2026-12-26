"""clip_gp.py FID DIR OUT.mp4: stance then walk, the current pictures beside the new ones, on the own arena at game speed; same 200 px size for both. The camera follows, so a sliding foot would show against the floor."""
import sys,json,subprocess,io,numpy as np; from PIL import Image,ImageDraw,ImageFont
F_,D,OUT=sys.argv[1:4]; G='/home/user/shape-up/game/'; NAME={'mosaic':'Gilda','dot':'Pointelle'}[F_]
# picture px -> 200 px size (hair or hat top to sole of the approved stance), root of the body in the guide picture
S1={'mosaic':200/1635,'dot':200/1477}[F_]; ROOT=926.5; GS,GW,Z=478,440,200/110; FPS=60
IDLE_F=84; WALK_F=60*12.5/210
L=json.load(open(f'/mnt/project-files/art-study/stages/{F_}/{F_}_layers.json')); far=Image.open(G+f'stages/{F_}_c_far.webp').convert('RGB'); near=Image.open(G+f'stages/{F_}_c_near.webp').convert('RGBA')
def stage(cx):
    f=Image.new('RGB',(960,540)); top=round(GS-Z*(GW-L['TOP'])); fo=round((cx-L['CAM_MIN'])*L['PARALLAX']*Z); no=round((cx-480/Z)*Z); f.paste(far.crop((fo,0,fo+960,far.height)),(0,top)); n=near.crop((no,0,no+960,near.height)); f.paste(n,(0,top),n); return f
M=json.loads(subprocess.check_output(['node','-e','const fs=require("fs");console.log(JSON.stringify(new Function(fs.readFileSync("%sframes-meta.js","utf8")+";return FRAME_META")()))'%G]))
def old_pack():
    t=M['f'][F_]['200']; u=open(G+t['src'],'rb').read(); i=12; first=False; out={}; k=0; u32=lambda j:int.from_bytes(u[j:j+4],'little'); u24=lambda j:int.from_bytes(u[j:j+3],'little')
    while i+8<=len(u):
        n=u32(i+4)
        if u[i:i+4]==b'ANMF' and not first: first=True
        elif u[i:i+4]==b'ANMF':
            w,h=u24(i+14),u24(i+17); b=u[i+24:i+8+n]; f=b'RIFF'+(22+len(b)).to_bytes(4,'little')+b'WEBPVP8X'+(10).to_bytes(4,'little')+bytes([16,0,0,0])+w.to_bytes(3,'little')+h.to_bytes(3,'little')+b; e=t['t'][k*5:k*5+5]
            if not e: break
            assert (w+1,h+1)==(e[1],e[2]); out[M['poses'][e[0]]]=(Image.open(io.BytesIO(f)).convert('RGBA'),e[3],e[4]); k+=1
        i+=8+n+(n&1)
    return out
def sized(im,s):
    a=np.asarray(im).astype(float); a[...,:3]*=a[...,3:]/255; w,h=round(im.width*s),round(im.height*s); ch=[np.asarray(Image.fromarray(a[...,k].astype('f4')).resize((w,h),Image.LANCZOS)) for k in range(4)]; A=np.clip(ch[3],0,255); return Image.fromarray(np.dstack([np.clip(np.stack(ch[:3],-1)*255/np.maximum(A,1)[...,None],0,255),A]).round().astype('u1'),'RGBA')
new={}
# floor line in the guide picture (sole of the standing foot)
GROUND={'mosaic':1745,'dot':1739}[F_]
import os
PARTS=[m for m in('idle','walk') if all(os.path.exists(f'{D}/{F_}_{m}_{k}/fig.png') for k in range(8))]
for m in PARTS:
    P=[(Image.open(f'{D}/{F_}_{m}_{k}/fig.png'),json.load(open(f'{D}/{F_}_{m}_{k}/crop.json'))['crop']) for k in range(8)]; bot=[c[1]+np.where((np.asarray(i)[...,3]>128).sum(1)>6)[0].max() for i,c in P]; ground=GROUND; print(m,'sole line px',bot)
    for k,(i,c) in enumerate(P): new[m,k]=(sized(i,S1),(ROOT-c[0])*S1,(ground-c[1]+1)*S1)
old=old_pack(); W=('walk0','walk4','walk1','walk5','walk2','walk6','walk3','walk7'); ft=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',18)
pr=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','960x540','-r','60','-i','-','-vf','scale=1920:1080:flags=lanczos','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
cx=300.; key=None; b=None; NI=IDLE_F*3; NW=int(WALK_F*8*5)
for part,n in(('idle',NI),('walk',NW),('idle',IDLE_F)):
    if part not in PARTS: continue
    for t in range(n):
        if part=='idle': o=old['stance' if t%IDLE_F<IDLE_F/2 else 'idle1']; q=new['idle',int(t/IDLE_F*8)%8]; ok=t%IDLE_F<IDLE_F/2,int(t/IDLE_F*8)%8
        else: cx+=210/60; k=int(t/WALK_F)%8; o=old[W[k]]; q=new['walk',k]; ok=k
        kk=(part,ok,round(cx*Z))
        if kk!=key:
            f=stage(cx); [f.paste(p[0],(round(x-p[1]),round(GS-p[2])),p[0]) for p,x in((o,235),(q,690))]; d=ImageDraw.Draw(f)
            for s,x in((NAME+' now',150),('New look',620)): d.text((x,24),s,font=ft,fill=(255,255,255),stroke_width=3,stroke_fill=(0,0,0))
            b=f.tobytes(); key=kk
        pr.stdin.write(b)
pr.stdin.close(); pr.wait(); print('clip',OUT)
# close look at the new pictures only: four times play size, slow camera, same speed as in the game
if len(sys.argv)>4:
    big={}
    for m in PARTS:
        P=[(Image.open(f'{D}/{F_}_{m}_{k}/fig.png'),json.load(open(f'{D}/{F_}_{m}_{k}/crop.json'))['crop']) for k in range(8)]; g=GROUND; s=S1*4
        for k,(i,c) in enumerate(P): big[m,k]=(sized(i,s),(ROOT-c[0])*s,(g-c[1]+1)*s)
    pr=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','60','-i','-','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[4]],stdin=subprocess.PIPE); cx=300.; key=None
    for part,n in(('idle',IDLE_F*2),('walk',int(WALK_F*8*4)),('idle',IDLE_F)):
        if part not in PARTS: continue
        for t in range(n):
            if part=='idle': k=int(t/IDLE_F*8)%8
            else: cx+=210/60; k=int(t/WALK_F)%8
            kk=(part,k,round(cx*Z*4))
            if kk!=key:
                f=stage(cx).crop((240,GS+14-270,720,GS+14)).resize((1920,1080),Image.BICUBIC); p=big[part,k]; f.paste(p[0],(round(900-p[1]),round(1080-56-p[2])),p[0]); b=f.tobytes(); key=kk
            pr.stdin.write(b)
    pr.stdin.close(); pr.wait(); print('close',sys.argv[4])
