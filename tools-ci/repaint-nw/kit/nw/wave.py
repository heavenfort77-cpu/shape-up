"""Namiko: woodblock water. Cloth is striped in flat blue currents that follow the limb, edges break into foam claws, one confident dark key line."""
import sys; from base import *
# ---------------- CONFIG ----------------
# recipe start, wanted colour
MIX={'key':([0,.10,.02,0,.50,.10,0,.38],(16,28,46)),'prus':([0,.14,.02,.05,.62,.03,0,.16],(24,50,82)),'indigo':([0,.14,.02,.12,.60,0,0,.10],(36,78,118)),
 'water':([.04,.10,0,.40,.36,0,0,.04],(74,132,164)),'pale':([.06,.04,0,.72,.14,0,0,.02],(152,196,206)),'foam':([.12,0,0,.88,0,0,0,0],(246,240,218)),
 'foam_sh':([.10,.04,.01,.66,.10,.04,0,.03],(168,186,186)),'straw':([.18,0,0,.70,0,.10,0,0],(222,206,164)),
 'verm_dk':([.10,0,.12,.03,0,.20,.50,.05],(132,40,30)),'verm':([.22,0,.05,.05,0,.05,.60,0],(214,74,40)),'verm_lt':([.40,0,0,.25,0,.03,.30,0],(244,138,84)),
 'sk_deep':([.10,.03,.12,.18,.12,.40,.05,0],(112,64,68)),'sk_dark':([.12,0,.08,.42,0,.28,.08,0],(188,122,104)),'sk_mid':([.12,0,.03,.68,0,.12,.03,0],(232,182,148)),'sk_lite':([.10,0,.01,.84,0,.03,.01,0],(250,222,190)),
 'blush':([.10,0,.12,.45,0,.08,.18,0],(222,130,112)),'hair':([0,.08,.03,0,.40,.10,0,.42],(16,20,30))}
RAMP={'indigo':['key','prus','prus','indigo','water','pale'],'crest':['key','prus','indigo','water','pale','foam'],'vest':['foam_sh','foam_sh','straw','foam','foam','foam'],
 'sash':['verm_dk','verm_dk','verm','verm','verm_lt','verm_lt'],'hair':['hair','hair','hair','key','prus','indigo'],'skin':['sk_deep','sk_dark','sk_dark','sk_mid','sk_lite','sk_lite'],'tabi':['foam_sh','foam_sh','foam_sh','foam','foam','foam']}
CLS={1:'indigo',2:'indigo',3:'indigo',4:'vest',5:'indigo',6:'tabi',7:'tabi',8:'sash',9:'hair',14:'vest',16:'crest',20:'skin',21:'skin'}
STEPS=(.12,.26,.44,.64,.88)
CROP=(150,36,1290,1480)
# currents: how many run round a leg, how far they sway, how strongly they stripe
LEG_N,LEG_SWAY,STRIPE=9,.30,.26
# foam claw size px
CLAW=66
# foam claws keep this far from bare skin, px
SKIN_GAP=26
# extra dark coats under the hair: 2 made it greyer (thick dark paint catches the light), so none
HAIR_COATS=0
# ----------------------------------------
def build(P,OUT,ref=None):
    s=Painter(P,'wave',MIX,RAMP,CLS,STEPS,CROP,7); s.refer(ref,(884,404,978,572)) if ref else None; gx,gy=s.gx-s.D[0],s.gy-s.D[1]; R=s.R; x,y,z=[s.rest[...,i] for i in range(3)]; ax=np.abs(x); c=s.cls; put=s.put
    # the jacket's skirt turns into sea: indigo below a scalloped foam line
    ang=np.arctan2(x,-y+.02); foamz=.862+.026*np.abs(np.sin(ang*4.2)); peak=1.030+.062*np.abs(np.sin(ang*2.6+.5))**1.6; sea=(c==4)&(z<foamz); sea2=(c==4)&(z>.95)&(z<peak)&~sea; s.mat[sea|sea2]='indigo'
    # ---- currents
    ph=np.zeros_like(x)
    sl=(c==1)|((c==3)&(ax>.3)); ph[sl]=((1.44-z)/(.10+np.clip(ax-.10,.02,1)*.62)*3.2+.22*np.sin(ax*34))[sl]
    lg=c==5; ph[lg]=(np.arctan2(ax-.10,-y)/(2*np.pi)*LEG_N+LEG_SWAY*np.sin(z*17))[lg]
    ph[sea]=((z-foamz)/.030)[sea]; ph[sea2]=((z-peak)/.024)[sea2]; tor=(c==4)&~sea&~sea2; ph[tor]=((ang*.20+.05*z)/.03)[tor]; co=(c==2)|((c==3)&(ax<=.3)); ph[co]=(z/.05)[co]
    # wave ponytail: along and across, from the curl it was built on
    cp=np.array(s.geo['crest']); cw=np.array(s.geo['w']); fine=np.array(curve(cp,400)); wf=np.interp(np.linspace(0,1,400),np.linspace(0,1,len(cw)),cw)
    from scipy.spatial import cKDTree
    m=c==16; pts=np.stack([s.gx[m],s.gy[m]],1); _,ix=cKDTree(fine).query(pts); tg=np.gradient(fine,axis=0); tg/=np.linalg.norm(tg,axis=1)[:,None]; nr=np.stack([tg[:,1],-tg[:,0]],1)
    if ((fine[200]-fine[:].mean(0))@nr[200])<0: nr=-nr
    acr=((pts-fine[ix])*nr[ix]).sum(1)/wf[ix]; A=np.zeros_like(x); A[m]=acr; T=np.zeros_like(x); T[m]=ix/399; ph[m]=(A*2.2+.22*np.sin(T*26))[m]
    band=np.cos(2*np.pi*ph)
    for mn,wp,wn in(('indigo',1,.15),('crest',1,0),('vest',1,.5),('tabi',0,1),('sash',0,1),('skin',0,1)): s.flow(s.mat==mn,ph if wp else None,wp,wn)
    # hair falls straight
    s.setq(s.mat=='hair',np.where(gy<440,np.exp(2j*np.arctan2(gy-330,(gx-860)*1.0)),np.exp(2j*(np.pi/2))),8)
    s.ready(); stripe=np.where(np.isin(s.mat,('indigo','crest')),STRIPE*np.tanh(band*2.2),0)
    for mn,(a,b) in {'indigo':(.86,0),'crest':(.95,.06),'vest':(1.0,.12),'sash':(1,.06),'hair':(.50,0),'skin':(1,.05),'tabi':(1.0,.12)}.items(): q=s.mat==mn; s.vs[q]=(s.mblur(s.V+stripe,2.5,q)*a+b)[q]
    # lying down her face turns away from the light: lift it, or it reads as red
    if 'koFloor' in P: q=s.mat=='skin'; s.key[q]=np.clip(s.key[q]*.55+.38,0,1); s.V[q]=np.clip(s.V[q]*.55+.44,.45,1); s.vs[q]=np.clip(s.vs[q]*.62+.36,s.steps[2]+.06,1); s.ramp=dict(s.ramp,skin=['sk_mid','sk_mid','sk_mid','sk_mid','sk_lite','sk_lite'])
    # ---- masses and middle tones: long flat strokes
    s.base('indigo',40,19,(5,11)); s.base('crest',36,17,(6,13)); s.base('vest',36,22,(3,6)); s.base('sash',26,15,(4,8)); s.base('tabi',24,15,(3,5)); kc=s.calls; [s.base('hair',18,11,(5,10)) for _ in range(HAIR_COATS)]; s.calls=kc; s.base('hair',26,12,(8,16)); s.base('skin',14,10,(3,5))
    # ---- currents: a clean light line on each crest, a dark one in each trough
    ind=np.isin(s.mat,('indigo','crest')); e=nd.distance_transform_edt(ind)
    s.rides(2,'',ind&(band<-.90),ind&(band<-.62)&(e>3),lambda a,b:'key' if s.V[b,a]<.55 else 'prus',9,15,(120,300))
    s.rides(3,'',ind&(band>.92)&(s.V>.34),ind&(band>.66)&(e>4)&(s.V>.25),lambda a,b:'pale' if s.V[b,a]>.62 else 'water',9.5,16,(90,260))
    s.rides(4,'',ind&(band>.95)&(s.key>.50),ind&(band>.75)&(e>5)&(s.key>.36),lambda a,b:'foam',6,34,(50,150))
    h=s.mat=='hair'; s.rides(3,'',h&(s.key>.30),h&(nd.distance_transform_edt(h)>4)&(s.key>.16),lambda a,b:R.choice(('indigo','prus','water')) if s.key[b,a]>.42 else 'prus',5.5,17,(60,170))
    # ---- key line
    s.drawing((('indigo','vest'),('indigo','skin'),('vest','sash'),('indigo','sash'),('indigo','tabi'),('vest','tabi'),('vest','skin'),('crest','sash')),'key',8.5,(30,80),(1,4),('hair','crest'))
    s.drawing((('hair','skin'),),'hair',7,(20,50),(1,3),('indigo','vest','crest','tabi','sash'),1)
    # ---- foam
    R.seed(11)
    def finger(p,a,L,w,sg,st0,mixes):
        n=11; q=[p]; 
        for i in range(n): a+=sg*(.05+.34*(i/n)**1.6); q.append((q[-1][0]+math.cos(a)*L/n,q[-1][1]+math.sin(a)*L/n))
        put(st0,'round',mixes[0],w+7,q,(1,.95,.45)); put(st0+1,'round',mixes[1],w,q,(1,.85,.18))
    # no foam on a hand or a bare arm
    sk_=nd.distance_transform_edt(~((c==20)))
    def claw(p,a,sz,sg,k=4):
        if sk_[int(np.clip(p[1]+math.sin(a)*sz*.4,0,s.H-1)),int(np.clip(p[0]+math.cos(a)*sz*.4,0,s.Wd-1))]<SKIN_GAP: return
        for i in range(k): t=i/(k-1)-.5; finger((p[0]-math.sin(a)*t*sz*.75,p[1]+math.cos(a)*t*sz*.75),a+t*1.5*1-sg*.25,sz*(1.0-.5*abs(t+.15*sg))*R.uniform(.9,1.1),sz*.24,sg,7,('prus','foam'))
        for o in(-.3,.05,.35): put(8,'round','foam',sz*.30,[(p[0]-math.sin(a)*o*sz,p[1]+math.cos(a)*o*sz),(p[0]-math.sin(a)*(o+.16)*sz+math.cos(a)*4,p[1]+math.cos(a)*(o+.16)*sz+math.sin(a)*4)],(1,1,.9))
    sg=1 if np.cross(tg[150],tg[230])>0 else -1
    for f,z_ in((.27,.55),(.35,.70),(.43,.85),(.51,.95),(.59,1.0),(.67,1.0),(.75,.95),(.83,.85),(.91,.75)):
        i=int(f*399); p=fine[i]+nr[i]*wf[i]*.80; d=nr[i]*.75+tg[i]*.65; claw(p,math.atan2(d[1],d[0]),CLAW*z_*1.12,sg)
    i=396; d=tg[i]+nr[i]*.1; claw(fine[i]-tg[i]*6,math.atan2(d[1],d[0]),CLAW*.95,sg,5)
    # foam line riding inside the outer edge of the wave, and foam flecks on its face
    for a,w in((.80,11),(.62,6)):
        for i in range(70,380,26): put(8 if a>.7 else 4,'round','foam',w*R.uniform(.8,1.1),[tuple(fine[j]+nr[j]*wf[j]*(a+.03*math.sin(j*.21))) for j in range(i,min(399,i+R.randint(16,24)),3)],(.5,1,.4))
    # sleeve hems and sea hem break into claws
    def hem(mask,gap,sz,cond,sgf):
        from detail import chains
        cs=[cv2.findContours(mask.astype('u1'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0]][0]; con=max(cs,key=len)[:,0,:].astype(float); con=nd.uniform_filter1d(con,15,axis=0,mode='wrap'); t=np.roll(con,-6,0)-np.roll(con,6,0); t/=np.linalg.norm(t,axis=1)[:,None]+1e-9
        cen=con.mean(0); n=np.stack([t[:,1],-t[:,0]],1); chk=[mask[int(np.clip(b+8*q[1],0,s.H-1)),int(np.clip(a+8*q[0],0,s.Wd-1))] for (a,b),q in zip(con,n)]; n=n if np.mean(chk)<.5 else -n
        last=-1e9; L=0
        for i in range(len(con)):
            L+=np.linalg.norm(con[i]-con[i-1])
            if L-last>=gap and cond(con[i],n[i]): last=L; d=n[i]+np.array([0,.45]); claw(tuple(con[i]-n[i]*7),math.atan2(d[1],d[0]),sz*R.choice((.72,.95,1.2)),sgf)
    slv=(c==1)|((c==3)&(ax>.3)); lab,_=nd.label(nd.binary_closing(slv,iterations=2)); big_=lambda q:(lambda l:l==np.bincount(l[l>0]).argmax())(nd.label(q)[0]); L1=big_(slv&(x<0)); L2=big_(slv&(x>0)); axat=lambda p,n:ax[int(np.clip(p[1]-9*n[1],0,s.H-1)),int(np.clip(p[0]-9*n[0],0,s.Wd-1))]
    # no claws beside the face or on the collar: they read as a beard
    hd=nd.distance_transform_edt(~((c==9)|(c==2))); far_=lambda p:hd[int(np.clip(p[1],0,s.H-1)),int(np.clip(p[0],0,s.Wd-1))]>55
    y1_,y2_=[np.percentile(np.argwhere(q)[:,0],35) for q in(L1,L2)]
    hem(L1,62,CLAW,lambda p,n:far_(p) and axat(p,n)>.335 and p[1]>y1_ and (n[1]>.25 or n[0]<-.8),-1)
    hem(L2,62,CLAW,lambda p,n:far_(p) and axat(p,n)>.335 and p[1]>y2_ and (n[1]>.2 or n[0]>.6),1)
    # scalloped foam where the jacket turns to sea
    fz=nd.binary_dilation(sea,iterations=3)&tor
    for p in chains(fz,20):
        q=smooth(p,5); 
        for i in range(0,len(q)-3,9): put(7,'round','prus',15,q[i:i+12],(.9,1,.8)); put(8,'round','foam',9,[(a,b-3) for a,b in q[i:i+11]],(.7,1,.5))
    fz=nd.binary_dilation(sea2,iterations=3)&tor
    for p in chains(fz,20):
        q=smooth(p,5)
        for i in range(0,len(q)-3,9): put(7,'round','prus',14,q[i:i+12],(.9,1,.8)); put(8,'round','foam_sh' if R.random()<.3 else 'foam',8,[(a,b+2) for a,b in q[i:i+11]],(.7,1,.5))
    # ---- light on the edge: foam where the key hits, pale water behind
    s.edge(10,.96,lambda mn,k,r,a,b:None if mn=='' or (mn=='hair' and b-s.D[1]>440 and a-s.D[0]>925) else 'foam' if k>.20 or mn in('vest','tabi','skin') else 'pale',(20,54),(1,4))
    # ---- face
    s.face((884,404,978,572),(.20,.36,.56,1.02),('sk_deep','sk_dark','sk_mid','sk_lite','foam'))
    if s.turned(): s.marks3([(4,'blush',11,[(906,500),(920,508),(932,508)],'both'),(4,'sk_dark',9,[(894,474),(900,520),(914,554)],'near'),(4,'sk_dark',8,[(918,561),(936,562),(950,556)],'mid'),
     (5,'sk_dark',7,[(944,470),(944,490),(940,505)],'near'),(5,'sk_deep',5.5,[(943,512),(953,512),(962,506)],'mid'),(5,'foam',6,[(956,474),(962,488),(966,496)],'ridge'),(5,'foam',6,[(936,428),(950,424),(960,432)],'near'),
     (5,'key',6,[(904,464),(918,456),(938,459)],'both'),(6,'key',5,[(938,535),(950,531),(962,524)],'mid'),(6,'verm',6,[(942,531),(951,527),(960,521)],'mid'),(6,'verm',6,[(944,541),(952,539),(960,533)],'mid'),(6,'foam',5,[(944,553),(951,554),(956,549)],'ridge')]
     +([(6,'sk_dark',9,[(908,474),(920,475),(934,474)],'both'),(6,'key',6.5,[(906,482),(914,487),(925,486),(934,480)],'both')] if s.shut else
     [(5,'foam',7,[(912,481),(920,480),(930,476)],'both'),(6,'key',7.5,[(906,481),(918,472),(934,472)],'both'),(6,'key',7,[(921,476),(923,481)],'gaze'),(6,'sk_dark',4,[(912,486),(922,486),(931,481)],'both')]))
    else: s.marks([(4,'blush',11,[(906,500),(920,508),(932,508)]),(4,'sk_dark',9,[(894,474),(900,520),(914,554)]),(4,'sk_dark',8,[(918,561),(936,562),(950,556)]),
     (5,'sk_dark',7,[(944,470),(944,490),(940,505)]),(5,'sk_deep',5.5,[(943,512),(953,512),(962,506)]),(5,'foam',6,[(956,474),(962,488),(966,496)]),(5,'foam',6,[(936,428),(950,424),(960,432)]),
     *([] if s.shut else [(5,'foam',7,[(912,481),(920,480),(930,476)]),(5,'foam',6,[(953,466),(960,463),(966,460)])]),
     (5,'key',6,[(904,464),(918,456),(938,459)]),(5,'key',5.5,[(951,449),(960,442),(968,441)]),
     *([(6,'sk_dark',9,[(908,474),(920,475),(934,474)]),(6,'sk_dark',7,[(952,462),(960,459),(968,456)]),(6,'key',6.5,[(906,482),(914,487),(925,486),(934,480)]),(6,'key',6,[(951,470),(959,470),(968,462)])] if s.shut else [(6,'key',7.5,[(906,481),(918,472),(934,472)]),(6,'key',6.5,[(950,464),(958,457),(969,454)]),(6,'key',7,[(921,476),(923,481)]),(6,'key',6,[(960,460),(961,464)]),(6,'sk_dark',4,[(912,486),(922,486),(931,481)])]),
     (6,'key',5,[(938,535),(950,531),(962,524)]),(6,'verm',6,[(942,531),(951,527),(960,521)]),(6,'verm',6,[(944,541),(952,539),(960,533)]),(6,'foam',5,[(944,553),(951,554),(956,549)])])
    s.fingers('sk_deep',5,(gx>840)&(gx<1000)&(gy>560)&(gy<700))
    # collar lines and one crossing line down the front
    s.save(OUT)
if __name__=='__main__': build(*sys.argv[1:])
