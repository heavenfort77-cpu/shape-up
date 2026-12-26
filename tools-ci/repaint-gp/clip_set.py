"""clip_set.py FID SETDIR OUT.mp4: every move of a finished set, one after another, in game sizes on the own arena (new pictures only)"""
import sys,json,subprocess; from PIL import Image,ImageDraw,ImageFont
F_,D,OUT=sys.argv[1:4]; s=open('clip_gp.py').read(); a=s.index('L=json.load'); b=s.index('M=json.loads'); G='/home/user/shape-up/game/'; GS,GW,Z=478,440,200/110; exec(s[a:b])
A=json.load(open(D+'/anchors.json')); im={n:Image.open(f'{D}/{n}/g200.png') for n in A}; ft=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',18)
# game frames per picture, by the end of its name
T={'In':5,'Wind':10,'Swing':3,'Hit':9,'Fall':6,'Rec':9,'End':7,'Up':5,'Grab':9,'Toss':14}
I=('stance','idle2','idle3','idle1','idle4','idle5'); W=('walk0','walk4','walk1','walk5','walk2','walk6','walk3','walk7')
W4=lambda n,m='':[(x,None) for x in(n+'Wind',n+'Swing',n+'Hit',n+'Rec')]
SEQ=[('breathing',[(n,16) for n in I]),('walk',[(n,3.57) for n in W]*2),('light',[('lightWind',3),('lightSwing',2),('lightHit',8),('lightRec',6),('lightEnd',6)]),('heavy',W4('heavy')),('special',W4('spec')),('back',W4('back')),
 ('rise',[('riseWind',8),('riseSwing',3),('riseUp',4),('riseHit',10),('riseRec',8)]),('super',[('superIn',6),('superWind',14),('superSwing',4),('superHit',18),('superFall',6),('superRec',10)]),('low',[('crouch',12),('lowHit',9),('crouch',9)]),('sweep',[('crouch',6)]+W4('sweep')+[('crouch',6)]),
 ('guard',[('guardIn',4),('block',18),('guardIn',5)]),('defence',[('def',14),('washSoak',14)]),('dash',[('dash',14)]),('jump',[('crouch',4),('jumpUp',12),('jumpTop',10),('jumpDown',12),('land',6)]),('air',[('jumpUp',8),('airWind',6),('airHit',10),('jumpDown',8),('land',6)]),
 ('throw',[('throwGrab',10),('throwToss',16)]),('hurt',[('hit',10),('hitRec',8)]),('second special',W4('sp2')),('second rise',W4('rise2')),('second back',W4('back2')),('super 1',W4('sup1')),('super 3',W4('sup3')),('knockdown',[('hit',8),('knockdown',14),('koFloor',40)]),('win',[('win',60)])]
JUMP={'jumpUp':40,'jumpTop':64,'jumpDown':40,'airWind':64,'airHit':58}
pr=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','960x540','-r','60','-i','-','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',OUT],stdin=subprocess.PIPE); bg=stage(300.); miss=set()
for name,q in SEQ:
    for rep in range(1 if name in('breathing','walk','win','knockdown') else 2):
        for n,t in q+([('stance',12)] if name not in('knockdown','win') else []):
            if n not in im: miss.add(n); continue
            t=t or next(v for e,v in T.items() if n.endswith(e)); f=bg.copy(); w,h,ax,ay=A[n]['200']; f.paste(im[n],(480-ax,GS-ay-JUMP.get(n,0)),im[n]); ImageDraw.Draw(f).text((16,12),name,font=ft,fill=(255,255,255)); [pr.stdin.write(f.tobytes()) for _ in range(round(t))]
pr.stdin.close(); pr.wait(); print('missing in clip',sorted(miss))
