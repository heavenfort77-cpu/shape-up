"""what comes before each picture, so cloth, hair and scarf remember it. times in 60ths of a second"""
import math
IDLE=['stance','idle2','idle3','idle1','idle4','idle5']; WALK=['walk0','walk4','walk1','walk5','walk2','walk6','walk3','walk7']
# ---- CONFIG ----
T_IDLE,T_WALK=16,3.6
# time to reach a picture by its ending
T={'Wind':8,'In':5,'Swing':3,'Hit':2,'Fall':5,'Rec':8,'End':7}
# speed (m/s) at which hair and scarf stream fully; how much the speed before still pushes
V_FULL,CARRY=3.0,.55
# travelling wave in hair and scarf, radians added per picture outside the loops
WAVE_STEP=.9
# ----------------
# pictures that stand alone get their own air stream
FLOW={'superFall':[-.45,-.15,5.4],'lightRec':[-.35,-.2,3.6],'backRec':[-.35,-.2,3.6],'lightEnd':[-.1,-.1,4.5],'heavyRec':[-.75,-.1,3.6],'crouch':[0.01,-0.15,0.9],'knockdown':[.32,.75,.6],'card':[-.22,.08,0]}
LINE=[['stance','lightWind','lightSwing','lightHit','lightRec','lightEnd'],['stance','heavyWind','heavySwing','heavyHit','heavyRec'],['stance','specWind','specSwing','specHit','specRec'],['stance','backWind','backSwing','backHit','backRec'],
 ['stance','riseWind','riseSwing','riseHit','riseRec'],['crouch','sweepWind','sweepSwing','sweepHit','sweepRec'],['stance','crouch','lowHit'],['stance','superIn','superWind','superSwing','superHit','superFall','superRec'],
 ['stance','def','washSoak'],['stance','guardIn','block'],['stance','hit','hitRec'],['hit','knockdown'],['stance','dash'],['crouch','jumpUp','jumpTop','jumpDown','land'],['jumpTop','airWind','airHit'],['stance','throwGrab','throwToss'],
 ['stance','sp2Wind','sp2Swing','sp2Hit','sp2Rec'],['stance','rise2Wind','rise2Swing','rise2Hit','rise2Rec'],['stance','back2Wind','back2Hit','back2Rec'],['stance','sup1Wind','sup1Swing','sup1Hit','sup1Rec'],['stance','sup3Wind','sup3Swing','sup3Hit','sup3Rec']]
def chain(n):
    """[(picture, time to reach it)...] ending with n, and the wave phase of n. The very first one is held until the cloth is still"""
    for L,t in((IDLE,T_IDLE),(WALK,T_WALK)):
        if n in L: i=L.index(n); k=3 if L is IDLE else 6; return [(L[(i-j)%len(L)],t) for j in range(k,-1,-1)],2*math.pi*i/len(L)
    for L in LINE:
        if n in L[1:]:
            i=L.index(n); a=max(0,i-3); return [(p,next((v for e,v in T.items() if p.endswith(e)),6)) for p in L[a:i+1]],WAVE_STEP*i
    return [(n,6)],0
def flow(v,v0):
    """air stream felt by hair and scarf in the picture plane: against the speed now, along the speed before"""
    f=[-(v[k])+CARRY*v0[k] for k in(0,1)]; s=math.hypot(*f)
    if s<1e-6: return [0,0]
    m=math.tanh(s/V_FULL)/s; return [f[0]*m,f[1]*m]
