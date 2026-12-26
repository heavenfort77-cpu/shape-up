"""Wail: the cry bends everything. Long thin sinuous strokes run the whole height of a dark robe, blood orange breaks through where the light hits."""
import sys; from base import *
# ---------------- CONFIG ----------------
MIX={'pitch':([0,.10,.05,0,.35,.15,0,.45],(16,18,26)),'fjord':([0,.14,.02,.05,.48,.06,0,.25],(26,40,58)),'deep':([.03,.16,.02,.12,.42,.05,0,.15],(36,64,80)),'slate':([.06,.10,.03,.34,.28,.08,0,.10],(82,108,116)),'mist':([.10,.05,.02,.62,.14,.05,0,.03],(186,196,180)),
 'wine':([.02,.02,.20,.02,.10,.30,.25,.20],(84,26,34)),'blood':([.15,0,.05,.02,0,.15,.60,.02],(190,54,30)),'orange':([.42,0,0,.05,0,.08,.40,0],(234,112,40)),'amber':([.62,0,0,.22,0,.08,.08,0],(246,178,72)),'pale':([.30,0,0,.68,0,.02,0,0],(252,226,150)),
 'white':([.04,0,0,.94,.02,0,0,0],(248,244,226)),'blush':([.12,0,.08,.46,0,.10,.18,0],(222,138,104)),
 'umber':([.05,.02,.08,0,.10,.45,.05,.30],(50,24,24)),'auburn':([.10,0,.08,.03,0,.55,.20,.08],(116,44,28)),'rust':([.25,0,.02,.06,0,.40,.28,0],(186,84,40)),
 'sk_deep':([.10,.04,.08,.12,.12,.45,.03,.05],(92,60,54)),'sk_dark':([.22,.02,.03,.32,.02,.38,.03,0],(166,116,78)),'sk_mid':([.24,.01,.01,.58,0,.16,.01,0],(218,178,122)),'sk_lite':([.20,0,0,.76,0,.04,0,0],(246,220,168)),'sk_green':([.24,.08,.01,.42,.05,.18,0,.03],(142,144,108))}
RAMP={'robe':['pitch','pitch','fjord','fjord','deep','slate'],'scarf':['wine','blood','blood','orange','amber','pale'],'hair':['pitch','umber','umber','auburn','rust','orange'],'skin':['sk_deep','sk_dark','sk_dark','sk_mid','sk_lite','sk_lite'],'boot':['pitch','pitch','pitch','fjord','deep','slate']}
CLS={2:'robe',3:'robe',15:'robe',5:'boot',6:'boot',7:'boot',9:'hair',10:'scarf',20:'skin',21:'skin'}
STEPS=(.14,.32,.55,.80,1.02)
CROP=(160,24,1290,1552)
# lines round the robe, how far they sway sideways (lines), sway per metre of height
ROBE_N,SWAY,SWAY_Z=26,1.5,9.
# ----------------------------------------
def strands(s):
    """loose hair ends lying over the scarf or the robe: the cloth under them is painted, the strands come on top"""
    h=s.mat=='hair'; th=h&~nd.binary_opening(h,iterations=6)&(s.rest[...,1]>.55); un=(s.mat=='scarf')|(s.mat=='robe'); d,ix=nd.distance_transform_edt(~un,return_indices=True); q=th&(d<26)&nd.binary_closing(un,iterations=16)
    s.under=q
    for a in(s.cls,s.mat,s.rest,s.nrm,s.dep): a[q]=a[ix[0],ix[1]][q]
def build(P,OUT,ref=None):
    s=Painter(P,'howl',MIX,RAMP,CLS,STEPS,CROP,9)
    # an arm that pokes through its sleeve is painted as sleeve
    ax_=np.abs(s.rest[...,0]); pk=(s.cls==20)&(ax_<.53)&((ax_>.095)|(s.rest[...,2]<1.29)); s.cls[pk]=15; s.mat[pk]='robe'
    s.refer(ref,(850,120,1010,352)) if ref else None; gx_,gy_=s.gx-s.D[0],s.gy-s.D[1]; strands(s); R=s.R; x,y,z=[s.rest[...,i] for i in range(3)]; ax=np.abs(x); c=s.cls
    nk=(s.mat=='robe')&(ax<.065)&(y<-.045)&(z>1.315); s.mat[nk]='skin'; rb=s.mat=='robe'; arm=rb&(ax>.21)&(z>1.08); ang=np.arctan2(x,-y)/(2*np.pi); ph=np.zeros_like(x)
    sw=SWAY*np.sin(z*SWAY_Z)*(.45+.55*np.clip((1.25-z)/.6,0,1)); ph[rb]=(ang*ROBE_N+sw)[rb]; ph[arm]=((z-1.33)/.019+.7*np.sin(ax*26))[arm]
    bt=s.mat=='boot'; ph[bt]=(z/.03)[bt]; sc=s.mat=='scarf'; ph[sc]=(z*7+.55*np.sin(y*24))[sc]
    band=np.cos(2*np.pi*ph); big=np.cos(2*np.pi*ph/3.)
    # thin loose strands at the end of the hair are painted by hand further down
    h_=s.mat=='hair'; o_=nd.binary_opening(h_,iterations=6); th=h_&~o_&(y>.55); s.mat[th]=''; s.fig=s.fig&~th
    s.flow(rb,ph,1,.12,4); s.flow(bt,None,0,1); s.flow(sc,ph,1,.1,5,9); s.flow(s.mat=='skin',None,0,1)
    # hair: along each lock, bent into waves
    hm=s.mat=='hair'; gx,gy=nd.sobel(y,1),nd.sobel(y,0); g=np.hypot(gx,gy); ok=hm&nd.binary_erosion(hm,iterations=1)&(g<.4)&(g>1e-5)
    q=np.where(ok,np.exp(2j*np.arctan2(gy,gx)),0); q=nd.gaussian_filter(q.real,13)+1j*nd.gaussian_filter(q.imag,13); q=q*np.exp(2j*.42*np.sin((gx_*.9+gy_*.35)/19.)); s.setq(hm,q,2); s.ready()
    for mn,(a,b,k) in {'robe':(.80,-.02,3),'scarf':(1,.10,3),'hair':(.78,.02,9),'skin':(1,.04,3),'boot':(.75,0,4)}.items():
        m=s.mat==mn; st=.10*band*(mn=='robe')+.24*band*(mn=='scarf'); s.vs[m]=(s.mblur(s.V+st,k,m)*a+b)[m]
    s.base('robe',42,17,(8,20),.6); s.base('boot',26,14,(4,8)); s.base('scarf',24,12,(8,18)); s.base('hair',28,11,(8,18)); s.base('skin',14,10,(3,5))
    e=nd.distance_transform_edt(rb); V=s.V
    # ---- the cry running through the robe: dark troughs, cold crests, then orange lines where light hits
    s.rides(2,'',rb&(band<-.88),rb&(band<-.5)&(e>3),lambda a,b:'pitch' if V[b,a]<.9 else 'fjord',8,14,(220,520))
    s.rides(3,'',rb&(band>.90)&(V>.30),rb&(band>.55)&(e>4)&(V>.2),lambda a,b:'slate' if V[b,a]>.95 else 'deep',7.5,16,(200,480))
    hot=rb&(big>.72)&(band>.55); okh=rb&(big>.45)&(band>.2)&(e>5)
    s.rides(3,'',hot&(V>.30)&(V<.72),okh&(V>.22),lambda a,b:'wine',10,16,(160,380)); s.rides(4,'',hot&(s.key>.42),okh&(s.key>.28),lambda a,b:'blood' if math.sin(ph[b,a]*2.1+1)<.55 else 'orange',9,17,(140,360)); s.rides(4,'',hot&(s.key>.66),okh&(s.key>.5),lambda a,b:'orange',5.5,30,(70,200))
    s.rides(4,'',rb&(s.rim>.25)&(band>.3),rb&(e>4)&(s.rim>.14),lambda a,b:'slate',6.5,24,(80,220))
    # ---- scarf and hair
    es=nd.distance_transform_edt(sc); s.rides(3,'',sc&(band>.8),sc&(band>.4)&(es>3),lambda a,b:'amber' if V[b,a]>.5 else 'orange',6.5,14,(120,320)); s.rides(3,'',sc&(band<-.8),sc&(band<-.35)&(es>3),lambda a,b:'wine' if V[b,a]<.7 else 'blood',5.5,15,(100,300)); s.rides(4,'',sc&(band>.9)&(s.key>.4),sc&(band>.6)&(es>3)&(s.key>.3),lambda a,b:'pale',4.5,26,(60,180))
    eh=nd.distance_transform_edt(hm); s.rides(3,'',hm,hm&(eh>3),lambda a,b:R.choice(('pitch','umber','auburn','rust') if V[b,a]<.55 else ('umber','auburn','rust','orange')),6.5,17,(120,300)); s.rides(4,'',hm&(s.key>.30),hm&(eh>3)&(s.key>.16),lambda a,b:R.choice(('orange','rust','amber')),6.5,22,(70,200))
    # ---- end of the hair: the locks run out into long tapering strokes
    ys_,xs_=np.where(s.cls==9); pid=x[ys_,xs_].round().astype(int); al=y[ys_,xs_]; L_=[]
    for k in np.unique(pid[al>.86]):
        q=pid==k; b_=[(xs_[q&(np.abs(al-t)<.035)].mean(),ys_[q&(np.abs(al-t)<.035)].mean()) for t in np.arange(.42,.98,.07) if (q&(np.abs(al-t)<.035)).sum()>5]
        if len(b_)>=5: L_.append((int(k),b_))
    L_.sort(key=lambda t:(t[0]*7919)%1000)
    for lay,(cs,w,n) in enumerate(((('umber','auburn','umber'),15,26),(('auburn','rust','rust'),11,26),(('orange','amber','rust'),6,18))):
        for k,b_ in L_[:n] if lay<2 else L_[4:4+n]:
            R.seed(k*31+lay); e_=np.array(b_[-1])-np.array(b_[-3]); e_/=np.hypot(*e_)+1e-9; m_=[tuple(np.array(b_[-1])+e_*v) for v in(10,22,34)]; q=curve(b_[::2]+[b_[-1]]*(len(b_)%2==0)+m_[1:],24)
            for st_ in((0,1,2),(3,),(4,))[lay]: s.S.append(dict(stage=st_,brush='round',mix=R.choice(cs),d=w*R.uniform(.8,1.15),pts=[(a,b,max(.12,min(1,.5+i/8))*(1-.88*max(0,(i/23-.35)/.65)**1.3)) for i,(a,b) in enumerate(q)]))
    # ---- drawing lines: soft and long
    s.drawing((('robe','skin'),('scarf','robe'),('robe','boot')),'pitch',9,(26,70),(1,5),('hair',),.04)
    s.drawing((('hair','skin'),),'umber',7,(20,50),(1,3),('robe','scarf','boot','hair'),1)
    s.drawing((('hair','scarf'),),'umber',5,(20,50),(1,3),('robe','boot','skin'),1)
    # ---- light on the edge: orange sky on the lit side, cold fjord behind
    s.edge(12.5,.97,lambda mn,k,r,a,b:None if mn=='' or mn=='hair' and y[b,a]>.5 else R.choice(('pale','sk_lite')) if mn=='skin' else ('pale' if mn=='skin' else 'pale' if mn=='scarf' and R.random()<.5 else R.choice(('orange',)+('amber',)*9)) if k>.16 else 'amber' if mn in('scarf','hair') else R.choice(('orange',)+('amber',)*9),(24,64),(1,3),near=nd.binary_dilation((s.cls==9)&(y>.5),iterations=10)|nd.binary_dilation(s.cls==9,iterations=12)&nd.binary_dilation(s.cls==10,iterations=12))
    # ---- face: young, wide open round eyes, smooth cheeks
    s.face((850,120,1010,352),(.10,.24,.46,1.02),('sk_deep','sk_dark','sk_mid','sk_lite','pale'))
    el=lambda cx,cy,rx,ry,a0=0,a1=6.6,n=15:[(cx+rx*math.cos(t),cy+ry*math.sin(t)) for t in np.linspace(a0,a1,n)]
    if s.turned(): s.marks3([(4,'blush',11,[(948,270),(958,276),(968,274)],'both'),(4,'sk_mid',9,[(952,300),(958,318),(966,332)],'near'),(4,'sk_dark',6,[(936,338),(952,343),(970,341)],'near'),
     (5,'sk_dark',5,[(972,244),(975,256),(974,268)],'near'),(5,'pale',6,[(984,240),(991,256),(995,266)],'ridge'),(5,'sk_dark',5.5,[(975,279),(984,282),(993,277)],'mid'),(6,'auburn',5,[(938,228),(950,218),(964,219)],'both'),
     (6,'wine',16,[(979,317),(982,308),(987,301)],'ridge'),(6,'pitch',11,[(979,317),(982,308),(987,301)],'ridge'),(6,'blush',4.5,[(972,306),(979,295),(990,291)],'mid'),(6,'blush',5,[(974,325),(981,329),(988,323)],'mid')]
     +([(6,'sk_mid',11,[(945,240),(956,239),(968,241)],'both'),(6,'pitch',5,[(943,246),(950,252),(961,253),(970,247)],'both')] if s.shut else
     [(5,'white',11,el(956,243,4.5,3.5),'both'),(6,'pitch',5,[(944,249),(947,238),(956,232),(965,235),(969,244)],'both'),(6,'auburn',3.6,[(946,252),(956,255),(966,251)],'both'),
      (6,'slate',9.5,[(957,243),(959,244)],'gaze'),(6,'pitch',5.5,[(958,243),(959,244)],'gaze'),(6,'white',2.8,[(955,240),(956,241)],'gaze')]),(.8,1,.55))
    else: s.marks([(4,'blush',11,[(948,270),(958,276),(968,274)]),(4,'sk_mid',9,[(952,300),(958,318),(966,332)]),(4,'sk_dark',6,[(936,338),(952,343),(970,341)]),
     (5,'sk_dark',5,[(972,244),(975,256),(974,268)]),(5,'pale',6,[(984,240),(991,256),(995,266)]),(5,'sk_dark',5.5,[(975,279),(984,282),(993,277)]),
     *([(6,'sk_mid',11,[(945,240),(956,239),(968,241)]),(6,'sk_mid',8,[(985,229),(992,227),(999,227)]),(6,'pitch',5,[(943,246),(950,252),(961,253),(970,247)]),(6,'pitch',4.5,[(984,236),(991,241),(999,236)])] if s.shut else [(5,'white',11,el(956,243,4.5,3.5)),(5,'white',8,el(992,230,2.5,4.5)),
     (6,'pitch',5,[(944,249),(947,238),(956,232),(965,235),(969,244)]),(6,'pitch',4.5,[(984,236),(986,225),(992,219),(999,222)]),(6,'auburn',3.6,[(946,252),(956,255),(966,251)]),(6,'auburn',3.2,[(986,240),(992,243),(998,239)]),
     (6,'slate',9.5,[(957,243),(959,244)]),(6,'slate',7.5,[(993,230),(994,232)]),(6,'pitch',5.5,[(958,243),(959,244)]),(6,'pitch',4.8,[(993.5,230),(994,232)]),(6,'white',2.8,[(955,240),(956,241)]),(6,'white',2.4,[(991.5,227),(992,228)])]),
     (6,'auburn',5,[(938,228),(950,218),(964,219)]),(6,'auburn',4.5,[(982,210),(990,205),(999,209)]),
     (6,'wine',15,[(979,317),(982,308),(987,301)]),(6,'pitch',10,[(979,317),(982,308),(987,301)]),(6,'blush',4.5,[(972,306),(979,295),(990,291)]),(6,'blush',5,[(974,325),(981,329),(988,323)]),(5,'pale',6,[(972,337),(979,340),(984,335)])],(.8,1,.55))
    s.fingers('sk_dark',4.5)
    # near hand stands out from the cheek: light backs of the fingers, dark between
    s.marks([(5,'sk_dark',13,[(950,296),(938,322),(926,344)]),(5,'sk_dark',12,[(944,268),(934,296),(924,316)]),(5,'sk_dark',11,[(922,280),(914,304),(904,326)]),(5,'sk_dark',10,[(898,284),(894,306),(888,326)]),(5,'sk_dark',9,[(918,272),(910,268),(902,276)])],(1,1,.8),'hand')
    s.marks([(6,'pale',9,[(944,302),(933,314),(922,328)]),(6,'pale',9,[(937,271),(928,294),(914,324)]),(6,'pale',9,[(911,283),(902,304),(893,324)]),(6,'sk_lite',8,[(886,291),(882,310),(878,330)]),(6,'sk_lite',12,[(908,336),(896,352),(888,370)]),(6,'sk_lite',11,[(886,336),(878,354),(868,372)]),
      (6,'sk_deep',4.5,[(944,312),(932,326),(922,340)]),(6,'sk_deep',4.5,[(930,302),(922,318),(916,328)]),(6,'sk_deep',4.5,[(911,302),(904,318),(900,330)]),(6,'sk_deep',4.5,[(892,304),(888,318),(886,330)])],(.8,1,.6),'hand')
    s.save(OUT)
if __name__=='__main__': build(*sys.argv[1:])
