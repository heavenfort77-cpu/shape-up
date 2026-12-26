"""bg_gp.py FID FIGDIR OUTDIR: select and VS painting. Background and figure in ONE Pigment recording. Canvas 1600 x 1400, card 1280 x 1120"""
import sys,json,math,random,re,os,numpy as np; from PIL import Image; from scipy import ndimage as nd
FID,F,O=sys.argv[1:4]; os.makedirs(O,exist_ok=True)
# ---------------- CONFIG ----------------
W,H=1600,1400
# middle of the face on the card (1280 x 1120), size of the figure, seed
FACE={'mosaic':(650,262),'dot':(740,250)}[FID]; SIZE={'mosaic':.70,'dot':.74}[FID]; SEED=5
# Gilda: top of the meadow, right edge of the tile panel, trunk x, coils (x, y, radius, turn)
MEADOW=1130; PANEL=300; TRUNK=1330
COILS=[(1440,150,105,-1),(1490,420,92,1),(1215,560,66,-1),(1500,690,84,-1),(1140,790,78,1),(1000,96,66,-1),(560,130,112,-1),(400,330,86,1),(420,610,92,-1),(1400,880,58,1),(540,430,60,1),(400,860,66,1)]
# Pointelle: horizon parts (sky/river, river/lawn, light/shade on the lawn), trees (x, y, radius x, radius y), sails (x, foot y, height)
RIVER,BANK,SHADE=520,690,1010
TREES=[(150,300,250,230),(1480,250,230,260),(1180,420,95,120),(330,500,70,80)]; SAILS=[(560,655,170),(1062,660,125)]
# ----------------------------------------
R=random.Random(SEED); rec=json.load(open(f'{F}/rec.json')); c=json.load(open(f'{F}/crop.json'))['crop']; root=json.load(open(f'{F}/meta.json'))['root']
b=[int(v) for v in re.search(r'face box \((.*?)\)',open(f'{F}/g.log').read()).group(1).split(',')]; fx,fy=((b[0]+b[2])/2-c[0])*SIZE,((b[1]+b[3])/2-c[1])*SIZE; dx,dy=FACE[0]*1.25-fx,FACE[1]*1.25-fy
FL=(root[1]-c[1])*SIZE+dy; RX=(root[0]-c[0])*SIZE+dx
a=np.asarray(Image.open(f'{F}/fig.png'))[...,3]; a=np.asarray(Image.fromarray(a).resize((round(a.shape[1]*SIZE),round(a.shape[0]*SIZE))))>128; fig=np.zeros((H,W),bool); ys,xs=np.where(a); ys=(ys+dy).astype(int); xs=(xs+dx).astype(int); k=(ys>=0)&(ys<H)&(xs>=0)&(xs<W); fig[ys[k],xs[k]]=True
print('figure box',xs.min(),ys.min(),xs.max(),ys.max(),'floor',round(FL),'cut' if (~k).any() else 'whole')
fig=nd.binary_closing(fig,iterations=2); deep=nd.binary_erosion(fig,iterations=12); near=nd.distance_transform_edt(~fig); S=[]; inside=lambda x,y:0<=x<W and 0<=y<H
T=json.load(open('tuned_gp.json')); MIX={k:v['r'] for k,v in T.items()}; MIX.update(leafgreen=[.62,.20,0,.12,0,.06,0,0],lime=[.72,.06,0,.20,0,.02,0,0],forest=[.34,.34,0,0,.14,.10,0,.08])
def put(st,mix,d,p,pr=(.7,1,.6)):
    if any(inside(x,y) and deep[int(y),int(x)] for x,y in (p[0],p[len(p)//2],p[-1])): return
    n=len(p); S.append((st,mix,d,[(x,y,pr[0]+(pr[1]-pr[0])*min(1,i/max(1,n-1)*3) if i<n*.6 else pr[1]+(pr[2]-pr[1])*(i/max(1,n-1)-.6)/.4) for i,(x,y) in enumerate(p)]))
def dot(st,mix,d,x,y): put(st,mix,d,[(x-.6,y),(x,y+.4),(x+.6,y)],(1,1,1))
def grid(g,x0=0,x1=W,y0=0,y1=H,j=.5):
    q=[(x+R.uniform(-j,j)*g,y+R.uniform(-j,j)*g) for y in np.arange(y0,y1,g) for x in np.arange(x0,x1,g)]; R.shuffle(q); return q
nr=lambda x,y:near[min(H-1,max(0,int(y))),min(W-1,max(0,int(x)))]
if FID=='mosaic':
    # warm dark ground, then small squares of leaf laid in rows; darker round her, so the gold robe stands out
    for x,y in grid(30,-20,W+40,-20,MEADOW+30,.2): put(0,R.choice(('umber','bronze','bronze')),46,[(x-34,y),(x,y),(x+34,y)],(1,1,1))
    for x,y in grid(17,PANEL-10,W+20,0,MEADOW,.22):
        v=.5+.28*math.sin(x/170+math.sin(y/90))+.22*math.sin(y/130-x/240)+R.gauss(0,.2)-.55*math.exp(-nr(x,y)/60); m='umber' if v<.18 else 'bronze' if v<.62 else 'gold_dk' if v<1.02 else 'gold'
        if R.random()<.88: put(1,m,12,[(x-5,y),(x,y),(x+5,y)],(1,1,1))
    # tile panel on the left
    for y in np.arange(18,MEADOW-10,58):
        for x in np.arange(26,PANEL-20,58):
            m=R.choice(('ink','ink','silver','cream','gold','gold_lt','umber','peacock','oxblood','gold_dk')); [put(2,m,15,[(x-14,y+o),(x,y+o),(x+14,y+o)],(1,1,1)) for o in(-14,0,14)]
            if m in('ink','cream','silver') and R.random()<.5: dot(3,'gold' if m=='ink' else 'ink',15,x,y)
    for o,m in((0,'ink'),(12,'gold'),(24,'ink')): [put(3,m,9,[(PANEL+o,y),(PANEL+o,y+40),(PANEL+o,y+84)],(1,1,1)) for y in range(-10,MEADOW,74)]
    # tree of coils: trunk, boughs that end in a coil
    def bough(p,w0,w1,st):
        q=np.array(p,float); t=np.linspace(0,1,len(q)); u=np.linspace(0,1,60); q=np.stack([np.interp(u,t,nd.gaussian_filter1d(q[:,i],.6,mode='nearest')) for i in(0,1)],1); q=nd.gaussian_filter1d(q,3,axis=0,mode='nearest')
        for s,(m,e) in enumerate((('ink',10),('gold_dk',0),('gold',-9))):
            for i in range(0,56,5): w=w0+(w1-w0)*i/60+e; w>3 and put(st+s*.1,m,w,[tuple(v) for v in q[i:i+8]],(1,1,1))
    def coil(x,y,r,s,a0,w):
        n=2.6; g=[(a0+s*t*2*math.pi*n,r*(1-t)**.85+3) for t in np.linspace(0,1,110)]; q=[(x+rr*math.cos(t),y+rr*math.sin(t)) for t,rr in g]
        for st,m,e in((4,'ink',9),(4.1,'gold_dk',1),(4.2,'gold_lt',-w*.45)): [put(st,m,max(4,(w*(1-.5*i/110))+e),q[i:i+9],(1,1,1)) for i in range(0,104,6)]
        dot(4.3,'cream',14,x,y); dot(4.4,R.choice(('peacock','oxblood','coralred')),8,x,y)
    bough([(TRUNK+60,MEADOW+60),(TRUNK+20,1000),(TRUNK-20,800),(TRUNK+10,600),(TRUNK-10,420),(TRUNK-10,300)],74,34,3.5)
    for x,y,r,s in COILS:
        ox=TRUNK if x>800 else 470
        if x>800: ay=min(MEADOW-60,y+170); a0=math.atan2(ay-y,(TRUNK)-x)*.6; ex,ey=x+r*math.cos(a0),y+r*math.sin(a0); bough([(TRUNK,ay+60),((TRUNK+ex)/2,ay+20),(ex+(TRUNK-ex)*.15,(ey+ay)/2+8),(ex,ey)],24,13,3.5)
        else: a0=math.pi*.5; bough([(PANEL+46,min(MEADOW,y+r+230)),(PANEL+50,y+r+90),((PANEL+48+x)/2,y+r+34),(x,y+r)],20,13,3.5)
        coil(x,y,r,s,a0,14)
    bough([(PANEL+46,MEADOW+40),(PANEL+50,900),(PANEL+44,700),(PANEL+48,520),(PANEL+52,420)],26,16,3.4)
    # bark: long wavy strokes
    for i in range(230): y=R.uniform(330,MEADOW+30); u=R.uniform(-1,1); hw=14+16*(y-300)/900; x=TRUNK-4+(y-420)/14*.9*(y>600)*.6+u*hw; put(3.8,R.choice(('gold_lt','bronze','gold_dk','leaf','gold')),R.uniform(4,8),[(x+4*math.sin((y+j*12)/40),y+j*12) for j in range(7)],(.6,1,.4))
    # eyes on the bark
    for i in range(9): y=MEADOW-60-i*78; x=float(np.interp(y,(300,420,600,800,1000,1190),(TRUNK-10,TRUNK-10,TRUNK+4,TRUNK-10,TRUNK+16,TRUNK+50))); [dot(4.6+j*.1,m,d,x+2,y) for j,(m,d) in enumerate((('ink',34),('cream',25),(R.choice(('peacock','oxblood','ultra')),16),('gold_lt',7)))]
    # meadow of flowers
    for x,y in grid(30,-10,W+40,MEADOW+14,H+30,.2): put(4.9,'forest',50,[(x-30,y),(x,y),(x+30,y)],(1,1,1))
    for x,y in grid(22,-10,W+20,MEADOW-6,H+10): put(5,R.choice(('forest','forest','peacock','navy','umber')),30,[(x-12,y+12),(x,y),(x+8,y-14)],(1,1,1))
    for x,y in grid(20,-10,W+20,MEADOW-22,H): put(5.2,R.choice(('leafgreen','forest','lime','peacock')),6,[(x,y+14),(x+R.uniform(-3,3),y),(x+R.uniform(-7,7),y-14)],(1,.9,.3))
    # her shadow on the grass
    for i in range(420):
        u,v=R.uniform(-1,1),R.uniform(-1,1)
        if u*u+v*v<1: put(5.3,R.choice(('ink','navy','forest')),18,[(RX+u*330-20,FL+6+v*34),(RX+u*330,FL+6+v*34),(RX+u*330+20,FL+6+v*34)],(1,1,1))
    for x,y in grid(47,0,W,MEADOW-4,H+6,.45):
        if abs(x-RX)<330 and abs(y-FL)<34: continue
        s=.7+.7*(y-MEADOW)/(H-MEADOW); m=R.choice(('coralred','leaf','cream','lilac','orange','pink','gold_lt','sky')); n=R.choice((5,6,7)); [dot(5.5,m,11*s,x+9*s*math.cos(i*6.283/n),y+9*s*math.sin(i*6.283/n)) for i in range(n)]; dot(5.7,'gold_lt' if m not in('leaf','gold_lt') else 'oxblood',9*s,x,y)
else:
    def zone(x,y):
        """what grows here: list of colours, light 0..1"""
        for i,(cx,cy,rx,ry) in enumerate(TREES):
            d=((x-cx)/rx)**2+((y-cy)/ry)**2+.16*math.sin(x/31+i)*math.sin(y/27)
            if d<1: return 'tree',.5-(x-cx)/rx*-.28-(y-cy)/ry*.5+.12*math.sin(x/22)*math.cos(y/19)
            if abs(x-cx)<rx*.05+4 and cy<y<BANK+(120 if ry>200 else 14): return 'trunk',.3
        for cx,fy_,h in SAILS:
            if fy_-h<y<fy_ and (0<x-cx<(y-fy_+h)*.55 or -(y-fy_+h)*.34<x-cx<-5): return 'sail',.8 if x>cx else .55
            if fy_<=y<fy_+h*.12 and abs(x-cx)<h*.6: return 'hull',.2
        if y<RIVER: return 'sky',.35+.6*y/RIVER
        if y<BANK: return 'river',.5+.3*math.sin(y/9+math.sin(x/70)*2)
        ln=SHADE+46*math.sin(x/260+.6)+18*math.sin(x/71); fl=math.sin(x/88+y/47)*math.sin(x/143-y/61)
        return ('lawn',.75-.2*(y-BANK)/(SHADE-BANK)) if y<ln or fl>.72 else ('shade',.35+.25*math.sin(x/60)*math.sin(y/45))
    C={'sky':(('sky','lilac','cobalt'),('sky','cream','pink','lilac','leaf')),'river':(('cobalt','ultra','peacock','violet'),('sky','mint','cream','cobalt','lilac')),'lawn':(('leafgreen','leafgreen','mint','peacock'),('lime','lime','yellow','leaf','orange','leafgreen')),
       'shade':(('forest','ultra','violet','peacock'),('leafgreen','peacock','cobalt','lilac','coralred')),'tree':(('forest','navy','ultra','violet'),('leafgreen','lime','peacock','yellow','orange')),'trunk':(('violet','umber','navy'),('sienna','orange','lilac')),'sail':(('cream','lilac'),('cream','cream','leaf')),'hull':(('navy','umber','oxblood'),('coralred','orange','violet'))}
    B={'sky':('sky','lilac'),'river':('cobalt','sky'),'lawn':('leafgreen','lime'),'shade':('forest','peacock'),'tree':('forest','leafgreen'),'trunk':('violet','sienna'),'sail':('cream','cream'),'hull':('navy','oxblood')}
    # one closed coat first, so no bare canvas shows between the dots
    for x,y in grid(26,-20,W+40,-20,H+40,.05): z,v=zone(x,y); put(-1,B[z][0] if z not in('sail','hull','trunk') else 'cobalt' if y<BANK else 'leafgreen',42,[(x-26,y),(x,y),(x+26,y)],(1,1,1))
    for x,y in grid(20,-10,W+20,-10,H+20,.3): z,v=zone(x,y); d=28 if z not in('sail','hull','trunk') else 15; put(0,B[z][int(v+R.gauss(0,.12)>.62)],d,[(x-10,y),(x,y),(x+10,y)],(1,1,1))
    for cx,fy_,h in SAILS:
        for g,m,st in((7,'cream',1.5),(9,'leaf',1.6)):
            for x,y in grid(g,cx-h*.4,cx+h*.62,fy_-h,fy_,.3):
                if zone(x,y)[0]=='sail' and (m=='cream' or R.random()<.18): dot(st,m if x>cx else 'lilac' if R.random()<.35 else m,9,x,y)
        for x in np.arange(cx-h*.5,cx+h*.55,7): [dot(1.6,R.choice(('navy','oxblood')),9,x,fy_+6+k*7) for k in range(2)]
    # her shadow on the lawn, thrown to the left
    sh=lambda x,y:((x-(RX-110))/430)**2+((y-(FL+14))/52)**2<1
    for g,st,q in((13,1,.62),(12,1.3,.60),(16,1.4,.40)):
        for x,y in grid(g,-5,W+10,-5,H+10,.45):
            z,v=zone(x,y)
            if R.random()>q+.2+.2*(z in('sail','hull','trunk')): continue
            v+=R.gauss(0,.16)
            # light creeps up to her shaded side, shade to her lit side: her outline stays clear
            n=nr(x,y)
            if n<46: v+=.35*(1-n/46)
            if z in('lawn','shade') and sh(x,y): m=R.choice(('violet','ultra','navy','forest','magenta'))
            else: m=R.choice(C[z][int(R.random()<v)])
            dot(st,m,R.uniform(9,14) if z not in('sail','hull','trunk') else R.uniform(7,10),x,y)
    for x,y in grid(74,0,W,BANK+60,H,.48):
        # flowers in the grass
        if not sh(x,y) and nr(x,y)>20: m=R.choice(('coralred','pink','cream','yellow','orange')); [dot(4,m,9,x+R.uniform(-12,12),y+R.uniform(-9,9)) for _ in range(5)]
S.sort(key=lambda s:s[0]); ev=[{'type':'clear','surface':'canvas'}]; st=None; ld=None; n=0
for i,(s,mx,d,p) in enumerate(S):
    n+=1
    if st is not None and(s!=st or n>220): ev.append({'type':'dry_canvas'}); n=0
    st=s
    if ld!=mx: ev+=[{'type':'set_mix','brush':'round','recipe':MIX[mx],'clean':True},{'type':'auto_flow','brush':'round','enabled':True}]; ld=mx
    ev.append({'type':'stroke','id':f'b{i}','group':'bg','surface':'canvas','brush':'round','diameter':round(float(d),1),'transfer':{'pickup':0,'laydown':1.9},'samples':[{'x':round(float(x),1),'y':round(float(y),1),'pressure':round(float(q),3),'timestamp_ms':16*k} for k,(x,y,q) in enumerate(p)],'round_pressure':True})
ev.append({'type':'dry_canvas'})
for e in rec['events']:
    if e['type']=='clear': continue
    if 'samples' in e: e=dict(e,diameter=round(e['diameter']*SIZE,1),samples=[dict(q,x=round(q['x']*SIZE+dx,1),y=round(q['y']*SIZE+dy,1)) for q in e['samples']])
    ev.append(e)
rec['canvas_width'],rec['canvas_height']=W,H; rec['events']=ev; json.dump(rec,open(f'{O}/rec.json','w'))
sk=Image.open(f'{F}/skin.png').convert('L'); sk=sk.resize((round(sk.width*SIZE),round(sk.height*SIZE))); K=Image.new('L',(W,H)); K.paste(sk,(round(dx),round(dy))); K.save(f'{O}/skin.png'); print('background strokes',len(S),'events',len(ev))
