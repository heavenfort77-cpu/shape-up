"""Quadra's and Vektor's own body mix and face on the shared MakeHuman base."""
import body
CFG={
 # Quadra: calm, square: broad straight jaw, straight nose, level brows, wide even mouth
 'grid':dict(macro={'macrodetails/caucasian-female-young':.45,'macrodetails/asian-female-young':.55,
  'macrodetails/universal-female-young-averagemuscle-averageweight':.75,'macrodetails/universal-female-young-averagemuscle-minweight':.25,
  'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions':.8},
  face={'head/head-square':.55,'head/head-rectangular':.25,'chin/chin-width-incr':.40,'chin/chin-bones-incr':.35,'chin/chin-height-incr':.10,'nose/nose-greek-incr':.35,'nose/nose-hump-decr':.4,'nose/nose-width3-decr':.25,
  'eyebrows/eyebrows-angle-up':.15,'cheek/l-cheek-bones-incr':.25,'cheek/r-cheek-bones-incr':.25,'mouth/mouth-scale-horiz-incr':.15,'mouth/mouth-scale-vert-decr':.2,'eyes/l-eye-height2-decr':.15,'eyes/r-eye-height2-decr':.15}),
 # Vektor: a wedge: high temples, pointed chin, sharp upturned nose, raised brows, grin
 'constellation':dict(macro={'macrodetails/african-female-young':.40,'macrodetails/caucasian-female-young':.60,
  'macrodetails/universal-female-young-averagemuscle-minweight':.60,'macrodetails/universal-female-young-maxmuscle-minweight':.40,
  'macrodetails/proportions/female-young-averagemuscle-minweight-idealproportions':.8},
  face={'head/head-invertedtriangular':.75,'chin/chin-triangle':.8,'chin/chin-prominent-incr':.5,'chin/chin-height-incr':.25,'chin/chin-width-decr':.3,'nose/nose-point-up':.45,'nose/nose-scale-depth-incr':.55,'nose/nose-width3-decr':.4,'nose/nose-scale-vert-incr':.2,
  'eyebrows/eyebrows-angle-up':.5,'eyebrows/eyebrows-trans-up':.4,'cheek/l-cheek-bones-incr':.6,'cheek/r-cheek-bones-incr':.6,'cheek/l-cheek-volume-decr':.5,'cheek/r-cheek-volume-decr':.5,
  'mouth/mouth-angles-up':.7,'mouth/mouth-scale-horiz-incr':.45,'eyes/l-eye-corner2-up':.7,'eyes/r-eye-corner2-up':.7,'eyes/l-eye-scale-incr':.2,'eyes/r-eye-scale-incr':.2}),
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
