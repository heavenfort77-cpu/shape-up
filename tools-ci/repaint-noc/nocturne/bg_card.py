"""night sky behind the hero picture, painted under the figure in one recording: bg_card.py FIGDIR OUTDIR   canvas 1600 x 1400 (card 1280 x 1120)"""
import sys,json,math,random,os,numpy as np; from PIL import Image
F,O=sys.argv[1:3]; os.makedirs(O,exist_ok=True)
# ---- CONFIG ----
W,H=1600,1400
# middle of the face on the 1280 x 1120 card
FACE=(850,262)
# size of the figure on the card
SIZE=.87
SEED=11
# whirls: x, y, radius, turn, strength
WH=[(430,330,250,1,1.0),(150,760,170,-1,.8),(980,95,120,-1,.6)]
# stars: x, y, radius
ST=[(480,96,50),(790,120,56),(420,930,40),(110,470,46),(1460,560,66),(1330,820,40),(300,640,34)]
MOON=(1330,190,120)
HORIZON=1090
# ----------------
R=random.Random(SEED); m=json.load(open(f'{F}/meta.json')); rec=json.load(open(f'{F}/rec.json'))
y=math.radians(50); Rr=np.array((math.cos(y),-math.sin(y),0))
hd=np.array(m['joints']['C_Head']); fx,fy=((hd@Rr-m['cx'])*m['ppm']+m['W']/2+65,m['H']/2-(hd[2]-m['cz'])*m['ppm']-75); fx,fy=fx*SIZE,fy*SIZE; dx,dy=FACE[0]*1.25-fx,FACE[1]*1.25-fy; print('face in figure',round(fx),round(fy),'shift',round(dx),round(dy))
evs=[e for e in rec['events'] if e['type']!='clear']
T=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'tuned.json'))); MIX={k:v['r'] for k,v in T.items()}
fig=np.zeros((H,W),bool)
if os.path.exists(f'{F}/p_transparent.png'):
    a=np.asarray(Image.open(f'{F}/p_transparent.png'))[...,3]>128; ys,xs=np.where(a); ys=(ys*SIZE+dy).astype(int); xs=(xs*SIZE+dx).astype(int); k=(ys>=0)&(ys<H)&(xs>=0)&(xs<W); fig[ys[k],xs[k]]=True
from scipy import ndimage as nd
fig=nd.binary_closing(fig,iterations=2); deep=nd.binary_erosion(fig,iterations=26); near=nd.distance_transform_edt(~fig)
def flow(x,y):
    vx,vy=1.0,.16*math.sin(x/210+1.1)-.10*math.cos(y/140)
    for cx,cy,r,s,k in WH:
        ax,ay=x-cx,y-cy; d=math.hypot(ax,ay)+1e-6; w=k*4*math.exp(-(d/r)**2*1.1); vx+=w*(-ay/d*s)+w*.22*(-ax/d); vy+=w*(ax/d*s)+w*.22*(-ay/d)
    n=math.hypot(vx,vy)+1e-6; return vx/n,vy/n
S=[]
def put(st,brush,mix,d,p,pr=(.6,1,.5)):
    n=len(p)
    if n<2: return
    S.append((st,brush,mix,d,[(a,b,pr[0]+(pr[1]-pr[0])*min(1,i/(n-1)*4) if i/(n-1)<.6 else pr[1]+(pr[2]-pr[1])*(i/(n-1)-.6)/.4) for i,(a,b) in enumerate(p)]))
def trace(x,y,L,step=9):
    p=[(x,y)]
    for _ in range(int(L/step)):
        a,b=flow(x,y); x+=a*step; y+=b*step
        if not(-30<x<W+30 and -30<y<H+30): break
        p.append((x,y))
    return p
def grid(g,y0=0,y1=H):
    q=[(x+R.uniform(-.5,.5)*g,y+R.uniform(-.5,.5)*g) for y in range(int(y0),int(y1),g) for x in range(-g,W+2*g,g)]; R.shuffle(q); return [(x,y) for x,y in q if not(0<=x<W and 0<=y<H and deep[int(y),int(x)])]
def lum(x,y):
    v=.30+.17*math.sin(y/62+x/330)+.10*math.sin(x/95-y/70)
    for cx,cy,r,s,k in WH: d=math.hypot(x-cx,y-cy)/r; v+=.34*k*math.exp(-d*d*1.6)*(.5+.5*math.sin(d*15))
    for cx,cy,r in ST+[MOON]: v+=.30*math.exp(-(math.hypot(x-cx,y-cy)/(r*1.9))**2)
    if 0<=x<W and 0<=y<H: v-=.20*math.exp(-near[int(y),int(x)]/70)
    return v+R.gauss(0,.05)
sky=lambda v:'night' if v<.17 else 'deep' if v<.40 else 'cobalt' if v<.64 else 'sky' if v<.86 else 'moon'
for x,y in [(x,y) for y in range(-20,H+40,34) for x in range(-40,W+40,90)]: put(-1,'filbert','night',52,[(x-40,y),(x+20,y),(x+90,y)],(1,1,1))
for x,y in grid(26,0,HORIZON+30): put(0,'filbert',sky(min(.55,lum(x,y)-.10)),40,trace(x,y,90),(.9,1,.9))
for x,y in grid(21,0,HORIZON): put(1,'filbert',sky(lum(x,y)),R.uniform(15,22),trace(x,y,R.uniform(70,170)))
for x,y in grid(44,0,HORIZON-20):
    v=lum(x,y)
    if v>.34: put(2,'round',sky(v+.24),R.uniform(8,12),trace(x,y,R.uniform(80,190)),(.4,1,.3))
def ring(cx,cy,r,mix,d,st,j=.05,seg=(.7,1.6)):
    a=R.uniform(0,6)
    e=a+2*math.pi
    while a<e:
        l=R.uniform(*seg); rr=r*(1+R.gauss(0,j)); put(st,'round',mix() if callable(mix) else mix,d*R.uniform(.8,1.15),[(cx+rr*math.cos(a+l*t/8),cy+rr*math.sin(a+l*t/8)) for t in range(9)],(.6,1,.5)); a+=l*.82
for cx,cy,r in ST:
    for f,mx,d in((1.45,('sky','moon'),9),(1.15,('sky','chrome','moon'),11),(.88,('chrome','ochre'),12),(.62,('chrome','lemon'),13),(.36,('lemon','chrome'),14),(.14,('lemon',),16)):
        for _ in range(2): ring(cx,cy,r*f,lambda:R.choice(mx),d,3)
cx,cy,r=MOON
for f in(1.9,1.65,1.42,1.2):
    for _ in range(2): ring(cx,cy,r*f,lambda f=f:R.choice(('sky','moon','chrome') if f<1.5 else ('cobalt','sky','moon')),12,3,.02,(.5,1.2))
for k in range(520):
    # crescent: full disc minus a disc shifted to the left and up
    a=R.uniform(0,2*math.pi); q=r*math.sqrt(R.random()); px,py=cx+q*math.cos(a),cy+q*math.sin(a)
    if math.hypot(px-(cx-58),py-(cy-30))<r*.92: continue
    t=math.atan2(py-cy,px-cx); q=math.hypot(px-cx,py-cy); put(3.5,'round',R.choice(('chrome','lemon','lemon','ochre')),R.uniform(12,17),[(cx+q*math.cos(t+u),cy+q*math.sin(t+u)) for u in np.linspace(-.16,.16,6)],(.7,1,.6))
# hills, sleeping town, cobbles
hill=lambda x:HORIZON-46*math.sin(x/300+.7)-22*math.sin(x/120)
for x,y in grid(18,HORIZON-90,HORIZON+90):
    if y>hill(x): put(4,'filbert',R.choice(('ink','night','night','deep')),18,[(x+i*9,hill(x+i*9)+(y-hill(x))) for i in range(9)],(.8,1,.7))
for k in range(26):
    hx=30+k*62+R.uniform(-16,16); hh=R.uniform(30,64); hw=R.uniform(34,52); gy=HORIZON+66
    for u in np.arange(0,hw,8): put(4.2,'round',R.choice(('ink','night')),12,[(hx+u,gy),(hx+u,gy-hh*.5),(hx+u,gy-hh-max(0,14-abs(u-hw/2)))],(1,1,1))
    if R.random()<.75: wx=hx+hw*.5; put(4.6,'round',R.choice(('chrome','ochre','lemon')),9,[(wx,gy-hh*.55),(wx,gy-hh*.55+9)],(1,1,1))
for x,y in grid(20,HORIZON+66,H+20): put(4.1,'filbert',R.choice(('ink','night','night','deep')),24,[(x-26,y),(x,y-2),(x+26,y)],(1,1,1))
for y in range(HORIZON+90,H+30,26):
    s=.55+.75*(y-HORIZON)/(H-HORIZON); x=R.uniform(-30,0)
    while x<W+30:
        w=46*s*R.uniform(.8,1.2)
        if not(0<=x<W and 0<=y<H and deep[int(y),int(x)]): put(4.5,'filbert',R.choice(('deep','deep','cobalt','night','leather','leather')),15*s,[(x+w*.10,y),(x+w*.38,y-1),(x+w*.68,y)],(.9,1,.9)); (R.random()<.10) and put(4.7,'round',R.choice(('chrome','ochre')),5*s,[(x+4,y-6*s),(x+w*.6,y-7*s)],(.4,1,.3))
        x+=w
# his shadow on the cobbles, so he stands on them
for n in('L_Foot','R_Foot'):
    q=np.array(m['joints'][n]); sx=((q@Rr-m['cx'])*m['ppm']+m['W']/2)*SIZE+dx+25; sy=(m['H']/2-(q[2]-m['cz'])*m['ppm'])*SIZE+dy+(78 if n[0]=='L' else 70)
    for k in range(34): u=R.uniform(-1,1); v=R.uniform(-1,1)*math.sqrt(1-u*u); put(4.8,'filbert',R.choice(('ink','ink','night')),18,[(sx+u*125-35,sy+v*20),(sx+u*125,sy+v*20),(sx+u*125+35,sy+v*20)],(.8,1,.7))
# cypress, far left
for k in range(900):
    t=R.random()**.8; y=H+20-t*1120; half=(1-t)**.75*88+4; x=92+16*math.sin(t*7)+R.uniform(-1,1)*half; p=[(x+(7*math.sin(i*.55+k)+(92-x)*.02*i),y-i*13) for i in range(8)]
    put(5,'round',R.choice(('ink','ink','night','deep') if R.random()<.88 else ('leather','cobalt')),R.uniform(12,20),p,(.6,1,.2))
S.sort(key=lambda s:s[0]); ev=[{'type':'clear','surface':'canvas'}]; st=None; load={}; n=0
for i,(s,br,mx,d,p) in enumerate(S):
    n+=1
    if st is not None and(s!=st or n>70): ev.append({'type':'dry_canvas'}); n=0
    st=s
    if load.get(br)!=mx: ev+=[{'type':'set_mix','brush':br,'recipe':MIX[mx],'clean':True},{'type':'auto_flow','brush':br,'enabled':True}]; load[br]=mx
    e={'type':'stroke','id':f'b{i}','group':'bg','surface':'canvas','brush':br,'diameter':round(d,1),'transfer':{'pickup':.02,'laydown':1.8},'samples':[{'x':round(a,1),'y':round(c,1),'pressure':round(q,3),'timestamp_ms':16*k} for k,(a,c,q) in enumerate(p)]}
    if br=='round': e['round_pressure']=True
    else: e['filbert_sweep']=True; e['auto_follow']=True
    ev.append(e)
ev.append({'type':'dry_canvas'})
for e in evs:
    if 'samples' in e: e=dict(e,diameter=round(e['diameter']*SIZE,1),samples=[dict(q,x=round(q['x']*SIZE+dx,1),y=round(q['y']*SIZE+dy,1)) for q in e['samples']])
    ev.append(e)
rec['canvas_width'],rec['canvas_height']=W,H; rec['events']=ev; json.dump(rec,open(f'{O}/rec.json','w')); print('background strokes',len(S),'all events',len(ev))
