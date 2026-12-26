"""Pointelle's mark: clean separate dots of unmixed colour. Dots are fixed on the cloth (one per small cell of the rest position); light and shade come from which colours stand side by side."""
import numpy as np,math,random
from scipy import ndimage as nd
from scipy.spatial import cKDTree
# ---------------- CONFIG ----------------
# per material, five light steps: main colours with share. Shade = cool and deep, light = warm and pale, always one opposite colour in the mix
MIXES={
 'jacket':[[('navy',.55),('ultra',.30),('violet',.10),('oxblood',.05)],[('ultra',.45),('violet',.33),('magenta',.12),('peacock',.10)],[('violet',.44),('magenta',.24),('cobalt',.20),('coralred',.12)],[('lilac',.50),('magenta',.20),('pink',.20),('orange',.10)],[('pink',.42),('lilac',.24),('cream',.24),('yellow',.10)]],
 'skirt':[[('navy',.58),('ultra',.26),('violet',.12),('oxblood',.04)],[('ultra',.54),('navy',.12),('peacock',.22),('violet',.06),('orange',.06)],[('cobalt',.56),('ultra',.14),('peacock',.18),('orange',.12)],[('sky',.56),('cobalt',.16),('mint',.14),('orange',.06),('lilac',.08)],[('sky',.30),('cream',.30),('mint',.24),('yellow',.16)]],
 'canopy':[[('violet',.40),('magenta',.40),('oxblood',.20)],[('magenta',.50),('coralred',.32),('violet',.18)],[('coralred',.52),('magenta',.20),('orange',.20),('lilac',.08)],[('orange',.30),('coralred',.26),('pink',.34),('yellow',.10)],[('pink',.44),('cream',.26),('yellow',.24),('mint',.06)]],
 'canopy_in':[[('navy',.34),('violet',.46),('oxblood',.20)],[('violet',.52),('magenta',.30),('ultra',.18)],[('magenta',.46),('violet',.22),('coralred',.24),('sky',.08)],[('pink',.40),('magenta',.22),('orange',.26),('lilac',.12)],[('pink',.44),('leaf',.36),('orange',.20)]],
 'hat':[[('oxblood',.40),('sienna',.40),('violet',.20)],[('sienna',.44),('coralred',.26),('orange',.20),('violet',.10)],[('orange',.60),('yellow',.18),('coralred',.14),('cobalt',.08)],[('yellow',.58),('orange',.26),('leaf',.12),('sky',.04)],[('leaf',.50),('yellow',.30),('cream',.20)]],
 'ribbon':[[('navy',.60),('peacock',.40)],[('peacock',.60),('ultra',.40)],[('peacock',.40),('cobalt',.44),('mint',.16)],[('mint',.44),('sky',.44),('yellow',.12)],[('mint',.40),('cream',.50),('yellow',.10)]],
 'hair':[[('umber',.55),('oxblood',.30),('navy',.15)],[('oxblood',.44),('sienna',.40),('violet',.16)],[('sienna',.50),('coralred',.30),('orange',.20)],[('orange',.60),('coralred',.20),('yellow',.20)],[('yellow',.60),('orange',.40)]],
 'pom':[[('orange',1)],[('orange',.6),('yellow',.4)],[('yellow',.8),('orange',.2)],[('yellow',.5),('leaf',.5)],[('cream',.6),('leaf',.4)]],
 'shoe':[[('ink',.6),('navy',.4)],[('umber',.6),('oxblood',.4)],[('oxblood',.6),('sienna',.4)],[('sienna',.6),('orange',.4)],[('orange',1)]],
 'skin':[[('sk_deep',.62),('violet',.20),('sienna',.18)],[('sk_dark',.62),('lilac',.20),('rose',.18)],[('sk_mid',.72),('pink',.16),('sk_dark',.12)],[('sk_lite',.76),('pink',.12),('leaf',.12)],[('cream',.60),('sk_lite',.40)]],
}
T=(.20,.38,.58,.82)
# cell size on the cloth (m) and dot size (px) of the main layer
SIZE={'jacket':(.0165,19),'skirt':(.0205,23),'canopy':(.0185,21),'canopy_in':(.0185,21),'hat':(.0130,15),'ribbon':(.0125,14),'hair':(.0135,15),'pom':(.0105,12),'shoe':(.0120,14),'skin':(.0085,9.5)}
# painted twice, or the dark ground shows through
TWICE=('jacket','skirt','canopy_in','hair','hat','ribbon')
# ----------------------------------------
def run(g):
    put,base,mats,mat,rest,V,VS,R,H,W,dot,FACEM,key,rim=[g[k] for k in('put','base','mats','mat','rest','V','VS','R','H','W','dot','FACEM','key','rim')]
    # smooth local tone under the dots, deeper than the dots, so every dot stands clean
    for mi,mn in enumerate(mats): base(mi,mn,{'skirt':44,'jacket':38,'canopy':34,'canopy_in':34}.get(mn,14 if mn in('skin','stick','ribbon','pom') else 22),mid=mn in('skin','stick'),d1=11,dkf=(None if mn in('skin','stick') else (lambda v,mn=mn:g['RAMP'][mn][sum(v>t for t in(.20,.42,.62,.95))])))
    rg=np.random.RandomState(11)
    def layer(mn,pitch,d,stage,pickf,sel=None,keep=1.,seed=0):
        m=mat==mats.index(mn)
        if mn=='skin': m&=~FACEM
        if m.sum()<60: return
        # strands and ribbons are measured along their own length: (strand, way along, way round)
        p3=rest*np.array([1.,1.,1.]) if mn not in('ribbon','hair') else np.where((np.abs(rest[...,1:2])<=1.)&(rest[...,0:1]>=0)&(rest[...,0:1]==np.round(rest[...,0:1])),rest*np.array([pitch*.34,.62,pitch*1.2]),rest)
        edt=nd.distance_transform_edt(m); v=VS[mats.index(mn)]
        for x_,y_,hs in g['clothpts'](m,p3,pitch,seed,d*.80):
            q=random.Random(hs)
            i,j=int(y_),int(x_); kp,dz,jt=q.random(),q.uniform(.88,1.10),q.gauss(0,.045)
            if kp>keep: continue
            if sel is not None and not sel(v[i,j],i,j): continue
            dd=min(d*dz,edt[i,j]*1.7+5); mix=pickf(v[i,j]+jt+(.22 if mn=='skin' else 0),q); dot(stage,mix,dd,x_,y_)
            if stage==2 and mn in TWICE: dot(2.5,mix,dd*.94,x_,y_)
    def pk(mn): return lambda v,q:q.choices([a for a,_ in MIXES[mn][sum(v>t for t in T)]],[b for _,b in MIXES[mn][sum(v>t for t in T)]])[0]
    for mn,(p,d) in SIZE.items():
        if mn not in mats: continue
        layer(mn,p,d,2,pk(mn)); layer(mn,p,d*.72,3,pk(mn),seed=1,keep=.55 if mn!='skin' else .4)
        # small pale dots where the sun hits
        if mn!='skin': layer(mn,p*1.25,d*.62,4,lambda v,q:q.choice(('cream','leaf','yellow') if mn!='skirt' else ('cream','cream','leaf','pink')),sel=lambda v,i,j:key[i,j]>.62 and v>.66,seed=2,keep=.7)
    # seams and hems as rows of darker dots, small so they read as drawing
    g['face']()
    v=g['mblur'](key*.95+rim*.25,5,FACEM); e=nd.distance_transform_edt(FACEM); P=[]
    bx,by=g['warp'](1042+g['FDX'],279+g['FDY'])
    # dots only where they model the face: shade under the jaw and at the hairline, and the blush; the lit face stays clean
    for x_,y_,hs in g['clothpts'](FACEM,rest,.0085,3,8.6):
        if e[y_,x_]<5: continue
        R=random.Random(hs)
        q=v[y_,x_]; bl=((x_-bx)/27.)**2+((y_-by)/15.)**2<1
        if bl: P.append((x_,y_)); dot(4,R.choice(('pink','pink','sk_mid')),7.5,x_,y_)
        elif q<.19: P.append((x_,y_)); dot(4,R.choice(('sk_dark','sk_dark','lilac','sk_mid')),7.5,x_,y_)
        elif q<.36: P.append((x_,y_)); dot(4,R.choice(('sk_mid','sk_lite','sk_lite','sk_mid','pink')),7,x_,y_)
    g['hairline'](['oxblood','sienna','coralred'],13); g['hands'](); g['drawlines'](['navy','navy','ink'],9,skip=('hair','pom'),dots=2); g['edgelight'](['yellow','leaf','orange'],['sky','lilac','mint','cream'],13.5,1.,dots=3)
