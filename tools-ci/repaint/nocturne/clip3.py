"""moving test at full HD: current Nocturne beside the new one on his arena, real game timing, then slow motion. clip2.py DIR OUT.mp4"""
import sys,json,subprocess,os; from PIL import Image,ImageDraw,ImageFont
D,OUT=sys.argv[1:3]; import clip
from clip import old_pack,stage,GS,WALK
N=['stance','idle2','idle3','idle1','idle4','idle5']; A=json.load(open(f'{D}/anchors.json')); new={p:(Image.open(f'{D}/{p}/g400.png'),A[p]['400'][2],A[p]['400'][3]) for p in A}
old={p:(q[0].resize((q[0].width*2,q[0].height*2),Image.LANCZOS),q[1]*2,q[2]*2) for p,q in old_pack().items()}
bg=stage().resize((1920,1080),Image.LANCZOS); F=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
IDLE_T=16
def idle(n,t0=0): return [(('stance' if (f//42)%2==0 else 'idle1'),N[((f+t0)//IDLE_T)%6],0) for f in range(n)]
def walk(n): return [(WALK[int(f*3.5/12.5)%8],WALK[int(f*3.5/12.5)%8],3.5) for f in range(n)]
def jab():
    o=['stance']+['lightWind']*4+['lightHit']*9+['lightRec']*4+['stance']*1; w=['lightWind']*3+['lightSwing']*2+['lightHit']*8+['lightRec']*4+['lightEnd']*5; o+=['stance']*(len(w)-len(o)); return list(zip(o,w,[0]*len(w)))
# KO pictures: koFloor and win come from the shared set folder
KO='/mnt/project-files/art-study/fighters/nocturne/repaint/set'; KA=json.load(open(KO+'/ko-anchors.json'))
for p in('koFloor','win'):
    if os.path.exists(f'{D}/{p}/g400.png') and p in A: continue
    a=KA.get(p,KA); a=a['400'] if '400' in a else a[p]['400']; a=a if isinstance(a,list) else [a['w'],a['h'],a['ax'],a['ay']]; new[p]=(Image.open(f'{KO}/{p}/g400.png'),a[2],a[3])
E3=lambda f,n:(1-(1-f/n)**2)
def hold(p,n,dy=0): return [(p,p,0,dy)]*n
def atk(m,st,ac,re,sw=3,rec='Rec'):
    """rest, wind-up, swing in the last start-up frames, strike, way back, rest: the game's own order and frame counts"""
    r=hold('stance',2)+hold(m+'Wind',st-2-sw)+hold(m+'Swing',sw)+hold(m+'Hit',ac+int(re*.3)); r+=hold(m+rec,int(re*.45)); return r+hold('stance',re-int(re*.3)-int(re*.45))
def jump(air=False):
    o=hold('crouch',4); n=42
    for f in range(n):
        h=-330*(1-((f-n/2)/(n/2))**2); p='jumpUp' if f<13 else 'jumpTop' if f<27 else 'jumpDown'
        if air and 14<=f: p='airWind' if f<20 else 'airHit' if f<34 else 'jumpDown'
        o+=hold(p,1,h)
    return o+hold('land',7)
I=lambda n:[(a,b,c,0) for a,b,c in idle(n)]
def fall():
    o=hold('hit',8)
    for f in range(20): o+=[('knockdown','knockdown',-5,-150*(1-((f-9)/11)**2) if f<20 else 0)]
    return o+hold('knockdown',6)+hold('koFloor',60)
S=[('Breathing',I(100),1),('Walk',[(a,b,c,0) for a,b,c in walk(57)],1),('Dash',[('dash','dash',9,0)]*16+I(24),1),
 ('Jab',[(a,b,c,0) for a,b,c in jab()]+I(20),1),('Heavy punch',atk('heavy',10,4,18)+I(18),1),('Low kick',hold('crouch',8)+hold('lowHit',10)+hold('crouch',10)+I(14),1),('Sweep',hold('crouch',6)+atk('sweep',11,4,22)[2:]+I(14),1),
 ('Jump',jump()+I(12),1),('Air attack',jump(True)+I(12),1),('Throw',hold('throwGrab',14)+hold('throwToss',24)+I(16),1),
 ('Guard',hold('guardIn',4)+hold('block',36)+hold('guardIn',4)+I(8),1),('Hit',hold('hit',12)+hold('hitRec',10)+I(14),1),('Wash',hold('def',30)+hold('washSoak',12)+I(10),1),
 ('Spiral Comet',atk('spec',16,6,20)+I(16),1),('Rising Swirl',atk('rise',24,10,26)+I(16),1),('Night Flame',atk('back',24,8,24)+I(16),1),
 ('Falling Moon (new)',atk('sp2',20,8,26)+I(16),1),('Cypress Flame (new)',atk('rise2',22,12,28)+I(16),1),('Whirl Away (new)',hold('back2Wind',24)+hold('back2Hit',16)+hold('back2Rec',14)+I(16),1),
 ('Swirling Starfall',hold('superIn',8)+hold('superWind',26)+hold('superSwing',4)+hold('superHit',18)+hold('superFall',8)+hold('superRec',14)+I(18),1),
 ('Crescent Stroke (new super)',atk('sup1',26,14,34)+I(16),1),('Endless Night (new super)',atk('sup3',34,24,36)+I(20),1),
 ('Heavy punch, slow motion',atk('heavy',10,4,18),4),('Rising Swirl, slow motion',atk('rise',24,10,26),3),('Knockout',fall(),1),('Win',I(20)+hold('win',80),1)]
if len(sys.argv)>3: S=[q for q in S if any(k in q[0] for k in sys.argv[3].split(','))]
MISSING=sorted({n for t,fr,_ in S for _,n,_,_ in fr if n not in new}); print('missing',MISSING); assert not MISSING
pr=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','60','-i','-','-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',OUT],stdin=subprocess.PIPE); x=0; Z=200/110
for t,fr,sl in S:
    if t in('Walk','Dash','Knockout'): x=-380 if t!='Knockout' else 60
    for o,n,dx,dy in fr:
        x+=dx*Z*2; im=bg.copy()
        for q,x0 in((old.get(o) or old.get(o.replace('koFloor','knockdown')) or old['stance'],470),(new[n],1400)): im.paste(q[0],(round(x0+x-q[1]),round(GS*2-q[2]+dy)),q[0])
        d=ImageDraw.Draw(im)
        for s,xx,yy,z in(('Now in the game',250,40,38),('New',1230,40,38),(t,60,1010,34)): d.text((xx,yy),s,font=F(z),fill=(255,255,255),stroke_width=4,stroke_fill=(0,0,0))
        b=im.tobytes(); [pr.stdin.write(b) for _ in range(sl)]
    x=0
pr.stdin.close(); pr.wait()
