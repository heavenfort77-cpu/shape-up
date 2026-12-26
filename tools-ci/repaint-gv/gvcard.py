"""big select / VS painting: a painted fighter inside a full painting in his own artist's style, one Pigment recording.
python3.11 gvcard.py grid|constellation FIGDIR OUTDIR   canvas 1600 x 1400 (card 1280 x 1120)"""
import sys,json,math,random,os,numpy as np; from PIL import Image; from scipy import ndimage as nd
fid,F,O=sys.argv[1:4]; os.makedirs(O,exist_ok=True); GRID=fid=='grid'
# ---- CONFIG ----
W,H=1600,1400
# size of the figure, and its shift on the canvas
SIZE,DX,DY={'grid':(.88,129,110),'constellation':(.80,120,-28)}[fid]
SEED=5
# how far the figure's soft shadow reaches on the painting behind, px
SHADE=30
# ----------------
R=random.Random(SEED); MIX={}
for f in('tuned.json','tuned_gv.json'): MIX.update({k:v['r'] for k,v in json.load(open(f)).items()})
rec=json.load(open(f'{F}/rec.json')); evs=[e for e in rec['events'] if e['type']!='clear']
a=Image.open(f'{F}/p_transparent.png').split()[3]; a=a.resize((round(a.width*SIZE),round(a.height*SIZE)),Image.BILINEAR); base=Image.new('L',(W,H)); base.paste(a,(DX,DY)); fig=np.asarray(base)>128
fig=nd.binary_closing(fig,iterations=2); deep=nd.binary_erosion(fig,iterations=24)
# shadow falls down and to the left of him, light comes from the upper right
near=nd.distance_transform_edt(~np.roll(fig,(14,-14),(0,1)))
hid=lambda x,y:0<=x<W and 0<=y<H and deep[int(y),int(x)]
def shade(x,y): return math.exp(-near[int(y),int(x)]/SHADE) if 0<=x<W and 0<=y<H else 0
S=[]
def put(st,brush,mix,d,p,pr=(1,1,1)):
    n=len(p)
    if n<2: return
    S.append((st,brush,mix,d,[(a,b,pr[0]+(pr[1]-pr[0])*min(1,i/(n-1)*4) if i/(n-1)<.6 else pr[1]+(pr[2]-pr[1])*(i/(n-1)-.6)/.4) for i,(a,b) in enumerate(p)]))
def seg(x0,y0,x1,y1,step=10):
    n=max(2,int(math.hypot(x1-x0,y1-y0)/step)); return [(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n) for i in range(n+1)]
# ramps dark to light
T={'red':('red_dk','red_md','red','red','red_lt'),'yel':('gold_dk','yel_md','yel','yel','lemon'),'blue':('mb_dk','mb_dk','mb','mb','mb_lt'),'white':('wh_md','wh_md','wh','paper','paper'),'grey':('gr_dk','gr_md','gr_md','gr','gr_lt'),'black':('blk','blk','blk','gr_dk','gr_dk'),
 'ground':('linen_dk','linen','cream','cream','paper'),'mist':('gr','moon','moon','gr_lt','paper'),'violet':('vi_dk','vi_md','vi_md','vi','vi_lt'),'sky':('mb_dk','mb','sky','sky','moon'),'cob':('mb_dk','mb_dk','mb','mb_lt','sky'),'pink':('sk_dark','rose','sk_mid','sk_lite','sk_lite'),'dusk':('blk','vi_dk','vi_dk','night','vi_md')}
def tone(c,v): v+=R.gauss(0,.07); return T[c][0 if v<.14 else 1 if v<.34 else 2 if v<.60 else 3 if v<.86 else 4]
if GRID:
    # ---- the grid: planes x0,y0,x1,y1, colour, stroke direction
    PL=[(560,-40,1120,790,'red','h'),(1120,-40,1420,600,'yel','v'),(215,790,1120,1250,'blue','h'),(1120,600,1420,1250,'white','h'),(215,-40,560,400,'white','h'),(215,400,560,790,'white','v'),(-40,-40,215,400,'blue','v'),(-40,400,215,790,'white','h'),(-40,790,215,1250,'yel','v'),
     (1420,-40,1640,330,'white','h'),(1420,330,1640,600,'red','v'),(1420,600,1640,1020,'white','v'),(1420,1020,1640,1250,'blue','h'),(-40,1310,390,1440,'red','h'),(390,1310,900,1440,'white','h'),(900,1310,1250,1440,'yel','h'),(1250,1310,1640,1440,'white','h')]
    def plane(x0,y0,x1,y1,c,dr,st=0):
        for ps,(d,gap,dv) in enumerate(((40,26,-.12),(26,17,0))):
            L0,L1=(y0,y1) if dr=='h' else (x0,x1); A0,A1=(x0,x1) if dr=='h' else (y0,y1); q=L0+d*.5
            while q<L1-d*.35+gap*.5:
                q_=min(q,L1-d*.42); t=A0+d*.42
                while t<A1-d*.5:
                    l=min(R.uniform(110,300),A1-d*.42-t); m=t+l/2; X,Y=(m,q_) if dr=='h' else (q_,m)
                    if l>14:
                        # each plane is lit from the upper right, with a slow brush wave
                        v=.66+.16*((X-x0)/(x1-x0)-(Y-y0)/(y1-y0))+.07*math.sin(q/31+m/170)+dv-.44*max(shade(X,Y),shade(*((t+4,q_) if dr=='h' else (q_,t+4)))*.6)
                        p=seg(t,q_,t+l,q_+R.uniform(-2,2)) if dr=='h' else seg(q_,t,q_+R.uniform(-2,2),t+l)
                        if not all(hid(*k) for k in p): put(st+ps,'flat',tone(c,v),d,p,(1,1,.9))
                    t+=max(l*.93,12)
                q+=gap
    for p in PL: plane(*p)
    # ---- beating line of small squares under his feet (Broadway rhythm)
    x=-30; i=0; seq=['yel','yel','red','yel','blue','yel','grey','yel','yel','red','yel','white','yel','blue']
    while x<W:
        c=seq[i%len(seq)]; w=46 if c!='yel' else R.choice((58,84,72)); k=0
        for q in range(1272,1312,13): put(1,'flat',tone(c,.62+.1*k-.1),18,seg(x+7,q,min(x+w-5,W+8),q)); k+=1
        x+=w; i+=1
    # ---- black bars: x0,y0,x1,y1, width
    for x0,y0,x1,y1,w in [(215,-20,215,1250,30),(560,-20,560,790,24),(1120,-20,1120,1250,30),(1420,-20,1420,1250,22),(-20,790,1118,790,32),(-20,400,560,400,22),(1120,600,1620,600,26),(1420,330,1620,330,20),(1420,1020,1620,1020,20),(-20,1250,1620,1250,34),(-20,1316,1620,1316,18),(390,1316,390,1420,20),(900,1316,900,1420,20),(1250,1316,1250,1420,20)]:
        ho=y0==y1
        for o in(-.24,.24,0):
            p=seg(x0,y0+o*w,x1,y1+o*w) if ho else seg(x0+o*w,y0,x1+o*w,y1); put(5+(o==0),'flat','blk',w*.62,p)
        # lamp on the bar's upper or right edge, broken like a dry brush
        L=x1-x0 if ho else y1-y0; t=0
        while t<L:
            l=R.uniform(60,190); q=(x0+t,y0-w*.30,x0+min(L,t+l),y0-w*.30) if ho else (x0+w*.30,y0+t,x0+w*.30,y0+min(L,t+l))
            if R.random()<.62: put(7,'round',R.choice(('gr_dk','gr_md','gr_dk')),4.5,seg(*q),(.5,1,.3))
            t+=l*1.25
else:
    def blob(st,c,cx,cy,r,v0=.6,r0=0,d=20,lite=.18,j=.012,hol=None):
        """disc or ring in ruled arcs; light from the upper right"""
        q=r-d*.42
        while q>max(r0+d*.42,2):
            a=R.uniform(0,6); e=a+2*math.pi
            while a<e:
                l=min(2.2,R.uniform(70,190)/max(q,14)); m=a+l/2; X,Y=cx+q*math.cos(m),cy+q*math.sin(m); v=v0+lite*(math.cos(m)*.6-math.sin(m)*.8)*q/r-.55*shade(X,Y); p=[(cx+q*math.cos(a+l*i/10),cy+q*math.sin(a+l*i/10)) for i in range(11)]
                if not all(hid(*k) for k in p): put(st,'flat' if q>30 else 'round',tone(c,v),d*R.uniform(.92,1.08),p,(1,1,.9))
                a+=l*.9
            q-=d*.55
        if r0==0: put(st,'round',tone(c,v0),d,[(cx-2,cy),(cx+2,cy)])
    def line(st,x0,y0,x1,y1,w,c='blk',taper=(1,1,1)): put(st,'round',c,w,seg(x0,y0,x1,y1),taper)
    def circ(st,cx,cy,r,w,c='blk',a0=0,a1=2*math.pi+.15): n=max(12,int(r*(a1-a0)/9)); put(st,'round',c,w,[(cx+r*math.cos(a0+(a1-a0)*i/n),cy+r*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)])
    def poly(st,c,P,v0=.6,d=22,ang=None,edge=7):
        """flat shape ruled along its first side"""
        P=np.array(P,float); e=P[1]-P[0]; t=math.atan2(e[1],e[0]) if ang is None else ang; u=np.array((math.cos(t),math.sin(t))); n=np.array((-u[1],u[0])); s=P@n; q=s.min()+d*.45
        while q<s.max()-d*.2:
            X=[]
            for i in range(len(P)):
                A,B=P[i],P[(i+1)%len(P)]; sa,sb=A@n-q,B@n-q
                if sa*sb<0: X.append(((A+(B-A)*sa/(sa-sb))@u))
            X.sort()
            for a,b in zip(X[::2],X[1::2]):
                a+=d*.42; b-=d*.42; t_=a
                while t_<b-4:
                    l=min(R.uniform(90,240),b-t_); m=u*(t_+l/2)+n*q; v=v0+.14*math.sin(q/24)-.5*shade(*m); p=[tuple(u*(t_+l*i/12)+n*q) for i in range(13)]
                    if not all(hid(*k) for k in p): put(st,'flat',tone(c,v),d,p,(1,1,.9))
                    t_+=max(8,l*.92)
            q+=d*.6
        if edge: [line(st+.5,*P[i],*P[(i+1)%len(P)],edge) for i in range(len(P))]
    # ---- ground: warm cream, cool mist drifting in from the corners
    for ps,(d,g) in enumerate(((52,34),(30,24))):
        for y in range(-20,H+40,g):
            x=-60
            while x<W+40:
                l=R.uniform(110,260); m=x+l/2; mist=max(math.exp(-((m-60)**2+(y-40)**2)/3.2e5),math.exp(-((m-1560)**2+(y-1150)**2)/2.6e5))+R.gauss(0,.07); c='mist' if mist>.42 else 'ground'; v=.66+.10*math.sin(y/57+m/210)-.40*shade(m,y)-(.10 if ps==0 else 0)
                p=[(x+l*i/14,y+16*math.sin((x+l*i/14)/260+y/400)) for i in range(15)]
                if not all(hid(*k) for k in p): put(ps,'flat',tone(c,v),d,p,(1,1,.8))
                x+=l*.9
    # ---- the great disc behind him: pink glow, violet ring, blue sun
    C=(1000,560)
    for k in range(190):
        a=R.uniform(0,6.3); q=R.uniform(470,540); l=R.uniform(.12,.34); put(2,'flat',tone('pink',.75-(q-470)/140),24,[(C[0]+q*math.cos(a+l*i/8),C[1]+q*math.sin(a+l*i/8)) for i in range(9)],(.8,1,.5))
    blob(2.2,'violet',*C,478,.58,400,26); blob(2.2,'sky',*C,404,.60,190,28,.26); blob(2.3,'cob',*C,196,.52,0,26)
    circ(2.8,*C,480,13); circ(2.8,*C,402,6)
    # ---- shapes round him
    poly(3,'red',[(1400,60),(1575,330),(1320,300)],.6)
    blob(3,'yel',150,500,104,.66,58,22); blob(3,'violet',150,500,62,.6,26); blob(3.1,'red',150,500,28,.6,0,16); circ(3.6,150,500,106,9); circ(3.6,150,500,60,5)
    blob(3,'red',1512,880,96,.6,48,22); blob(3,'yel',1512,880,50,.68,0,20); circ(3.6,1512,880,98,9); circ(3.6,1512,880,49,5); circ(3.6,1512,880,18,7)
    # half moons on one rod
    for cx,cy,r,c in((330,768,56,'blue'),(450,734,38,'red')):
        for q in np.arange(8,r-6,11): put(3,'round',tone(c,.6),16,[(cx+q*math.cos(t),cy+q*math.sin(t)) for t in np.linspace(math.pi-.28,2*math.pi-.28,14)])
        circ(3.6,cx,cy,r,6,'blk',math.pi-.28,2*math.pi-.28)
    line(3.7,240,794,520,714,8)
    # chess board, tilted
    o=np.array((60,860)); u=np.array((58,-15)); w=np.array((15,58))
    for i in range(4):
        for j in range(4):
            p=o+u*i+w*j; c='black' if (i+j)%2 else ('yel','white','blue','red')[(i*2+j)%4]; poly(3,c,[p,p+u,p+u+w,p+w],.62,17,edge=0)
    q=[o,o+4*u,o+4*u+4*w,o+4*w]; [line(3.7,*q[i],*q[(i+1)%4],6) for i in range(4)]
    # ---- the floor: a long dark wedge that he lunges along, with lit upper edge
    poly(3.2,'dusk',[(-40,1190),(1640,1168),(1640,1290),(-40,1440)],.62,26,edge=0); line(3.8,-40,1188,1640,1166,12); line(3.9,-40,1178,1640,1156,5,'yel')
    poly(3.3,'violet',[(-40,1330),(700,1264),(760,1420),(-40,1420)],.5,24); poly(3.3,'yel',[(980,1262),(1640,1230),(1640,1330),(1060,1420)],.6,24); poly(3.4,'red',[(700,1300),(960,1290),(870,1430)],.6,22)
    # ---- long black diagonals that carry the lunge, thick to thin; arcs and a comb of short lines
    for x0,y0,x1,y1,w,tp in((-30,1090,700,-40,11,(1,1,.8)),(250,-30,1640,470,8,(.6,1,1)),(1180,1190,1640,560,10,(1,1,.6)),(-30,740,520,820,6,(1,1,.3)),(1130,-30,1560,1190,5,(.6,1,.6))): line(2.9,x0,y0,x1,y1,w,'blk',tp)
    for i in range(6): line(3.7,1300+i*26,960+i*9,1352+i*26,1086-i*5,6,'blk',(1,1,.4))
    line(3.75,1270,1052,1500,1010,6)
    for i,r in enumerate((44,66,88)): circ(3.1,790,1196,r*1.35,9-i,('blk','vi_md','red')[i],math.pi,math.pi*2)
    # shadow under the feet
    for x,y,w in((345,1162,150),(1165,1162,150)):
        for k in range(16): b=R.uniform(-1,1); put(4,'flat','blk' if k%3 else 'vi_dk',15,seg(x-w*(1-abs(b)*.4),y+22+b*9,x+w*(1-abs(b)*.4),y+20+b*9),(.6,1,.5))
S.sort(key=lambda s:s[0]); ev=[{'type':'clear','surface':'canvas'}]; st=None; load={}; n=0
for i,(s,br,mx,d,p) in enumerate(S):
    n+=1
    if st is not None and(s!=st or n>70): ev.append({'type':'dry_canvas'}); n=0
    st=s
    if load.get(br)!=mx: ev+=[{'type':'set_mix','brush':br,'recipe':MIX[mx],'clean':True},{'type':'auto_flow','brush':br,'enabled':True}]; load[br]=mx
    e={'type':'stroke','id':f'b{i}','group':'bg','surface':'canvas','brush':br,'diameter':round(d,1),'transfer':{'pickup':.02,'laydown':1.8},'samples':[{'x':round(float(a),1),'y':round(float(c),1),'pressure':round(q,3),'timestamp_ms':16*k} for k,(a,c,q) in enumerate(p)]}
    e['round_pressure' if br=='round' else 'auto_follow']=True; ev.append(e)
ev.append({'type':'dry_canvas'})
for e in evs:
    if 'samples' in e: e=dict(e,diameter=round(e['diameter']*SIZE,1),samples=[dict(q,x=round(q['x']*SIZE+DX,1),y=round(q['y']*SIZE+DY,1)) for q in e['samples']])
    ev.append(e)
rec['canvas_width'],rec['canvas_height']=W,H; rec['events']=ev; json.dump(rec,open(f'{O}/rec.json','w')); print('background strokes',len(S),'all events',len(ev))
