"""Quadra's and Vektor's own body mix and face on the shared MakeHuman base."""
import body
CFG={
 # Quadra: calm, young: soft oval, small straight nose, large level eyes
 'grid':dict(macro={'macrodetails/caucasian-female-young':.45,'macrodetails/asian-female-young':.55,
  'macrodetails/universal-female-young-averagemuscle-averageweight':.75,'macrodetails/universal-female-young-averagemuscle-minweight':.25,
  'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions':.8},
  face={'head/head-oval':.60,'head/head-age-decr':.25,'cheek/l-cheek-bones-incr':.15,'cheek/r-cheek-bones-incr':.15,'chin/chin-width-incr':.10,'chin/chin-height-decr':.05,
  'nose/nose-greek-incr':.25,'nose/nose-scale-depth-decr':.10,'nose/nose-scale-vert-decr':.15,'nose/nose-scale-horiz-decr':.30,'nose/nose-hump-decr':.6,'nose/nose-width3-decr':.35,'mouth/mouth-scale-horiz-decr':.15,'mouth/mouth-lowerlip-volume-incr':.3,
  'eyes/l-eye-scale-incr':.85,'eyes/r-eye-scale-incr':.85,'eyes/l-eye-height2-incr':.45,'eyes/r-eye-height2-incr':.45}),
 # Vektor: young, a soft wedge: small pointed chin, small upturned nose, large slanted eyes
 'constellation':dict(macro={'macrodetails/african-female-young':.40,'macrodetails/caucasian-female-young':.60,
  'macrodetails/universal-female-young-averagemuscle-minweight':.60,'macrodetails/universal-female-young-maxmuscle-minweight':.40,
  'macrodetails/proportions/female-young-averagemuscle-minweight-idealproportions':.8},
  face={'head/head-oval':.3,'head/head-invertedtriangular':.35,'head/head-age-decr':.5,'chin/chin-triangle':.45,'chin/chin-height-decr':.15,'chin/chin-width-decr':.25,'nose/nose-point-up':.40,'nose/nose-scale-depth-decr':.15,'nose/nose-width3-decr':.45,'nose/nose-scale-horiz-decr':.3,'nose/nose-hump-decr':.6,
  'cheek/l-cheek-bones-incr':.15,'cheek/r-cheek-bones-incr':.15,'cheek/l-cheek-volume-incr':.15,'cheek/r-cheek-volume-incr':.15,'mouth/mouth-scale-horiz-decr':.15,'mouth/mouth-angles-up':.25,'eyes/l-eye-corner2-up':.6,'eyes/r-eye-corner2-up':.6,'eyes/l-eye-scale-incr':.85,'eyes/r-eye-scale-incr':.85,'eyes/l-eye-height2-incr':.3,'eyes/r-eye-height2-incr':.3}),
}
def build(fid):
    body.MACRO.clear(); body.MACRO.update(CFG[fid]['macro']); body.FACES[fid]=CFG[fid]['face']; return body.build(fid)
_load=body.load
def load(face='nocturne'):
    """flat chest plane for both, so the painted pattern lies on one surface"""
    import numpy as np
    V,F,FG,G=_load(face); z0=V[[v for i,g in enumerate(FG) if g=='body' for v in F[i]],2].min(); z=V[:,2]-z0
    b=np.array(sorted(G['body']|G['helper-tights'])); q=np.interp(z,[.98,1.06,1.22,1.29],[0,1,1,0]); c={}
    for k in range(90,135,2):
        m=b[(np.abs(z[b]-k/100)<.012)&(np.abs(V[b,0])<.02)]; c[k/100]=V[m,1].min() if len(m) else np.nan
    ks=[k for k in c if c[k]==c[k]]; mid=np.interp(z,ks,[c[k] for k in ks])
    lim=mid-.004+.35*np.abs(V[:,0])**1.7; m=(V[:,1]<lim)&(np.abs(V[:,0])<.19)&(q>0); V[m,1]+=(lim-V[:,1])[m]*.85*q[m]; return V,F,FG,G
body.load=load
