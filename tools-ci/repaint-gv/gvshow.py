"""old beside new at game speed on the fighter's own arena: stance, walk in, stance. python3.11 gvshow.py ID DIR OUT.mp4 [slow]   DIR holds <clip><i>/fig.png"""
import sys,json,subprocess,io,os,numpy as np; from PIL import Image,ImageDraw,ImageFont
import gv_const as mo
fid,D,OUT=sys.argv[1:4]; slow=int(sys.argv[4]) if len(sys.argv)>4 else 1; NAME={'grid':'Quadra','constellation':'Vektor'}[fid]
G='/home/user/shape-up/game/'; ST='/mnt/project-files/art-study/stages/'; L=json.load(open(f'{ST}{fid}/{fid}_layers.json')); GS,GW,Z=478,440,200/110
far=Image.open(G+f'stages/{fid}_c_far.webp').convert('RGB'); near=Image.open(G+f'stages/{fid}_c_near.webp').convert('RGBA')
def stage(cx=480):
    f=Image.new('RGB',(960,540)); top=round(GS-Z*(GW-L['TOP'])); fo=round((cx-L['CAM_MIN'])*L['PARALLAX']*Z); no=round((cx-480/Z)*Z); f.paste(far.crop((fo,0,fo+960,far.height)),(0,top)); n=near.crop((no,0,no+960,near.height)); f.paste(n,(0,top),n); return f
M=json.loads(subprocess.check_output(['node','-e','const fs=require("fs");console.log(JSON.stringify(new Function(fs.readFileSync("%sframes-meta.js","utf8")+";return FRAME_META")()))'%G]))
def old_pack():
    t=M['f'][fid]['200']; u=open(G+t['src'],'rb').read(); i=12; first=False; out={}; k=0; u32=lambda j:int.from_bytes(u[j:j+4],'little'); u24=lambda j:int.from_bytes(u[j:j+3],'little')
    while i+8<=len(u):
        n=u32(i+4)
        if u[i:i+4]==b'ANMF' and not first: first=True
        elif u[i:i+4]==b'ANMF':
            w,h=u24(i+14),u24(i+17); b=u[i+24:i+8+n]; f=b'RIFF'+(22+len(b)).to_bytes(4,'little')+b'WEBPVP8X'+(10).to_bytes(4,'little')+bytes([16,0,0,0])+w.to_bytes(3,'little')+h.to_bytes(3,'little')+b; e=t['t'][k*5:k*5+5]
            if not e: break
            assert (w+1,h+1)==(e[1],e[2]); out[M['poses'][e[0]]]=(Image.open(io.BytesIO(f)).convert('RGBA'),e[3],e[4]); k+=1
        i+=8+n+(n&1)
    return out
S=.1442; W,H,cx,cz={'grid':(1800,1780,.0,.90),'constellation':(2100,1860,.0,.955)}[fid]; K=1600/1.72
def new(c,i):
    # one scale and one anchor for every picture: the floor point under the hips
    im=Image.open(f'{D}/{c}{i}/fig.png'); a=np.asarray(im).astype('f4'); a[...,:3]*=a[...,3:]/255; w,h=round(W*S),round(H*S); ch=[np.asarray(Image.fromarray(a[...,k]).resize((w,h),Image.LANCZOS)) for k in range(4)]; A=np.clip(ch[3],0,255)
    return Image.fromarray(np.dstack([np.clip(np.stack(ch[:3],-1)*255/np.maximum(A,1)[...,None],0,255),A]).round().astype('u1'),'RGBA'),(W/2-cx*K)*S,(H/2+cz*K+22)*S
OLD=old_pack(); NEW={(c,i):new(c,i) for c in('idle','walk') for i in range(8)}; WO=('walk0','walk4','walk1','walk5','walk2','walk6','walk3','walk7')
# timeline in 60ths: idle, walk 3 loops, idle
SP=210; px=lambda f:f*SP/60
d=mo.CLIPS[fid,'idle']; T=sum(d); Nw=round(24*12.5/SP*60); N1,N2=T*3,T*2; tot=N1+Nw+N2; cum=np.cumsum(d)
pr=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','960x540','-r','60','-i','-','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',OUT],stdin=subprocess.PIPE); X0=330; F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',18)
for f in range(tot):
    w=0<=f-N1<Nw; x=px(min(max(0,f-N1),Nw)); im=stage(X0+x)
    if w: k=int(x/12.5); o=OLD[WO[k&7]]; n=NEW['walk',k&7]
    else: t=(f if f<N1 else f-N1-Nw)%T; n=NEW['idle',int(np.searchsorted(cum,t,'right'))]; o=OLD['idle1' if f%84>=42 and 'idle1' in OLD else 'stance']
    # the camera walks along, so the floor shows whether the feet slide
    for q,x0 in((o,235),(n,690)): im.paste(q[0],(round(x0-q[1]),round(GS-q[2])),q[0])
    dr=ImageDraw.Draw(im)
    for s,xx in((f'{NAME} now',40),(f'{NAME} new',500)): dr.text((xx,20),s,font=F,fill=(255,255,255),stroke_width=3,stroke_fill=(0,0,0))
    b=im.tobytes(); [pr.stdin.write(b) for _ in range(slow)]
pr.stdin.close(); pr.wait(); print(OUT,tot,'frames')
