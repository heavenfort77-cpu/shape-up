"""Nocturne's 57 poses on the new body. Directions are screen ones: (right, up, toward the camera).
Wind-ups pull the brush back, hits drive it through. K = key pose, B = blend of two keys."""
import bpy,math,mathutils
V=mathutils.Vector
S50,C50=math.sin(math.radians(50)),math.cos(math.radians(50))
R_,U_,D_=V((C50,-S50,0)),V((0,0,1)),V((-S50,-C50,0))
# leg lengths of his body in metres
THIGH,SHIN=.354,.400
w=lambda t:(R_*t[0]+U_*t[1]+D_*t[2]).normalized()
# lean fwd deg | chest twist deg (minus = brush shoulder back) | legs: front thigh, front knee, back thigh, back knee | brush arm: upper, lower, brush | free arm: upper, lower, hand | head pitch
def P(lean,tw,legs,ru,rl,br,lu,ll,lh=None,head=0,hips=16): return dict(lean=lean,tw=tw,legs=legs,ru=ru,rl=rl,br=br,lu=lu,ll=ll,lh=lh or ll,head=head,hips=hips)
ST=P(22,-27,(80,74,-27,10),(-.97,-.18,.12),(-.98,-.05,.1),(-.35,1,.03),(.84,-.5,.24),(.68,.55,.44),(.3,.94,.18))
FREE=((-.1,-.95,.1),(.75,.2,.5))
K={
'stance':ST,
'lightWind':P(12,-36,(70,70,-22,22),(-.85,.05,.45),(-.55,.65,.45),(-.85,.55,0),(.82,-.35,.3),(.8,.45,.35),(.4,.9,.1)),
'lightHit':P(30,30,(92,74,-27,4),(.86,-.05,.5),(.98,.06,.12),(.80,.60,0),(.1,-.95,-.2),(.7,.5,.2),(.5,.8,.1)),
'heavyWind':P(-6,-42,(48,40,-8,46),(-.82,.35,.45),(-.78,.58,.2),(-.55,.83,0),(.8,.1,.25),(.85,.5,.1),(.5,.85,0)),
'heavySwing':P(12,-4,(70,62,-24,20),(-.15,.9,.42),(.3,.94,.15),(-.1,1,0),(.6,-.6,.2),(.75,.35,.4)),
'heavyHit':P(34,36,(94,74,-27,3),(.88,-.02,.48),(.86,-.5,.15),(1,.12,0),(-.35,-.8,-.3),(-.6,-.55,-.4)),
'specWind':P(8,-45,(62,72,-18,38),(-.85,-.45,.3),(-.9,-.32,.22),(-.85,-.5,0),(.8,.2,.25),(.8,.6,.1),(.6,.8,0)),
'specSwing':P(16,2,(78,74,-26,18),(-.1,-.85,.52),(.55,-.7,.45),(.98,.05,0),(.4,-.75,.2),(.8,.25,.4)),
'specHit':P(16,40,(84,60,-27,3),(.68,.52,.5),(.74,.66,.12),(.6,.8,0),(-.45,-.75,-.3),(-.75,-.55,-.3)),
'def':P(4,-8,(66,62,-22,20),(-.62,.6,.5),(-.05,.95,.3),(.93,.36,0),(.7,.4,.2),(.35,.93,.1),(-.1,1,0)),
'superWind':P(-12,-26,(44,30,-14,16),(-.45,.86,.3),(-.2,.97,.12),(-.35,.94,0),(.5,.82,.1),(.3,.95,0),(.2,1,0),head=-4),
'superSwing':P(8,2,(70,60,-24,14),(.1,.94,.36),(.5,.85,.12),(.62,.78,0),(.2,-.85,.1),(.7,.2,.5)),
'superHit':P(38,38,(97,72,-27,2),(.88,-.26,.4),(.97,.07,-.22),(1,.06,0),(-.8,-.2,-.5),(-.9,.1,-.35)),
'superRec':P(26,16,(84,72,-27,8),(.6,-.6,.5),(.85,-.3,.4),(.9,.42,0),(.3,-.85,.1),(.75,.3,.4)),
'block':P(10,-6,(68,70,-20,26),(.35,-.55,.72),(.42,.86,.28),(-.12,1,0),(.65,-.6,.3),(.3,.93,.2),(.1,1,0)),
'jumpUp':P(12,-24,(98,118,32,96),(-.72,-.55,.4),(-.85,-.3,.25),(-.72,-.68,0),(.62,.62,.2),(.65,.75,0)),
'jumpTop':P(10,-22,(84,98,38,92),(-.9,.1,.35),(-.85,.45,.15),(-.6,.8,0),(.82,.2,.25),(.82,.55,0)),
'jumpDown':P(8,-20,(56,58,-12,46),(-.62,.62,.4),(-.5,.84,.1),(-.55,.84,0),(.85,-.2,.3),(.92,.2,.1)),
'land':P(30,-24,(92,104,30,112),(-.85,-.35,.35),(-.93,-.05,.2),(-.65,.76,0),(.65,-.7,.2),(.7,-.4,.4)),
'hit':P(-22,20,(26,40,-20,30),(.35,-.72,.55),(.86,-.25,.4),(.45,.88,0),(.75,-.45,.3),(.94,.05,.2),head=-8),
'crouch':P(21,-24,(98,106,40,124),(-.85,-.2,.4),(-.93,.12,.2),(-.55,.83,0),(.75,-.5,.3),(.6,.7,.3),(.3,.94,.1)),
'dash':P(36,-30,(84,70,-27,12),(-.96,.05,.25),(-.98,.14,.1),(-.97,.24,0),(.6,-.65,.3),(.9,.1,.3)),
'airWind':P(8,-38,(92,112,46,106),(-.62,.66,.4),(-.62,.75,.15),(-.92,.4,0),(.86,.02,.2),(.84,.5,.1)),
'airHit':P(28,34,(74,92,14,66),(.72,-.45,.5),(.76,-.62,.15),(1,.05,0),(-.55,.1,-.45),(-.7,.45,-.3)),
'throwGrab':P(26,-12,(86,72,-27,8),(-.8,.1,.45),(-.55,.75,.35),(-.75,.66,0),(.95,.02,.25),(.98,.12,.1),(1,.05,0)),
'throwToss':P(-8,-34,(46,38,-12,28),(-.85,-.35,.35),(-.92,-.2,.2),(-.85,-.5,0),(.35,.9,.2),(-.1,.97,.15)),
'knockdown':P(-34,14,(52,64,24,72),(-.62,-.6,.45),(-.75,.15,.5),(-.2,.98,0),(.7,.5,.2),(.6,.78,0),head=-10),
'lowHit':P(4,-26,(66,6,36,120),(-.9,-.05,.35),(-.92,.22,.2),(-.6,.8,0),(.55,-.65,.3),(.75,.45,.35)),
'sweepWind':P(30,-40,(98,104,36,120),(-.86,-.42,.3),(-.92,-.28,.22),(-.96,-.2,0),(.76,-.4,.3),(.7,.6,.2)),
'sweepSwing':P(30,-30,(92,60,40,124),(-.88,-.2,.35),(-.95,0,.2),(-.85,.5,0),(.6,-.75,.25),(.75,-.3,.5)),
'sweepHit':P(20,-28,(64,2,40,124),(-.88,.12,.35),(-.92,.3,.15),(-.68,.73,0),(.4,-.88,.2),(.55,-.75,.3)),
'washSoak':P(-4,-10,(50,56,-20,28),(-.2,-.62,.72),(.45,.72,.5),(.93,.36,0),(.66,-.4,.3),(.28,.94,.15),(-.1,1,0)),
'riseWind':P(28,-42,(98,108,38,120),(-.82,-.48,.32),(-.88,-.36,.25),(-.88,-.46,0),(.68,-.55,.3),(.68,.6,.3)),
'riseSwing':P(18,4,(76,84,-18,52),(.15,-.8,.56),(.72,-.5,.42),(.98,.1,0),(.3,-.8,.2),(.75,.3,.4)),
'riseHit':P(-2,40,(38,24,-22,8),(.46,.78,.44),(.4,.91,.08),(.32,.95,0),(-.5,-.72,-.3),(-.62,-.62,-.25),head=-8),
'backWind':P(2,-46,(54,70,-16,40),(-.93,-.12,.3),(-.97,.08,.2),(-1,.06,0),(.8,.05,.25),(.8,.58,.1)),
'backSwing':P(18,-2,(78,72,-25,16),(-.1,-.3,.95),(.45,-.1,.88),(.75,.05,.65),(.55,-.65,.2),(.82,.25,.3)),
'backHit':P(30,40,(90,58,-27,4),(.86,-.12,.48),(.99,-.02,.12),(1,.02,0),(-.6,-.5,-.45),(-.85,-.15,-.35)),
}
def leg(*a): return dict(ST,legs=a)
# low prowling walk. The standing foot moves back exactly as far as he travels, so it does not slide on the floor
# travel per picture in metres along his path (12.5 game px), hip height over the ankle, lift of the swinging foot
WALK_STEP,WALK_H,WALK_LIFT=.215,.60,.13
WO=['walk0','walk4','walk1','walk5','walk2','walk6','walk3','walk7']
def ik(x,h):
    h/=math.cos(math.radians(8)); a,b=THIGH,SHIN; d=min(math.hypot(x,h),(a+b)*.998); kn=180-math.degrees(math.acos((a*a+b*b-d*d)/(2*a*b))); up=math.degrees(math.acos((a*a+d*d-b*b)/(2*a*d))); return math.degrees(math.atan2(x,h))+up,kn
def foot(p):
    p%=1; half=WALK_STEP*2
    if p<.5: x=half*(1-4*p); return x,WALK_H-.045*max(0,-x/half)**2
    q=(p-.5)*2; q2=q*q*(3-2*q); return -half+2*half*q2,WALK_H-.045*(1-q)-WALK_LIFT*math.sin(math.pi*q)**.8
for i,n in enumerate(WO):
    # shoulders turn against the hips, the arms swing against the legs and the hands follow a moment later; two small nods of the body in a stride
    c=math.cos(2*math.pi*i/8); l=math.cos(2*math.pi*i/8-.4); s=math.sin(2*math.pi*i/8+.6); d2=math.cos(4*math.pi*i/8)
    K[n]=dict(ST,legs=ik(*foot(i/8))+ik(*foot(i/8+.5)),lean=21+1.8*d2,hips=12+9*s,tw=-25+13*c,head=1.2*d2,ru=(-.95+.10*c,-.22-.17*c,.14+.12*c),rl=(-.96+.08*l,min(-.05-(.24 if l>0 else .06)*l,-.22-.17*c+.12),.12+.12*l),br=(-.35-.16*l,1,.03),lu=(.80-.12*c,-.52-.14*c,.24),ll=(.70-.14*l,.50-(.20 if l>0 else .10)*l,.44),lh=(.34+.05*l,.90,.22+.06*l))
def mix(a,b,t):
    f=lambda x,y:tuple(p+(q-p)*t for p,q in zip(x,y)) if isinstance(x,tuple) else x+(y-x)*t
    return {k:f(a[k],b[k]) for k in a}
B={'lightRec':('lightHit','stance',.5),'heavyRec':('heavyHit','stance',.5),'specRec':('specHit','stance',.45),'riseRec':('riseHit','stance',.55),'backRec':('backHit','stance',.5),
 'sweepRec':('sweepHit','crouch',.55),'hitRec':('hit','stance',.5),'guardIn':('stance','block',.5),'superIn':('stance','superWind',.5),'superFall':('superHit','superRec',.5)}
# arc: blended arms swing through the near side, never through the chest
for n,(a,b,t) in B.items():
    K[n]=mix(K[a],K[b],t)
    if n.endswith('Rec') and n not in('sweepRec','hitRec') or n=='superFall':
        K[n].update(ru=(.3,-.8,.5),rl=(.9,-.15,.4),br=(.75,.66,0),lu=(.5,-.8,.25),ll=(.8,.42,.35),lh=(.5,.8,.1))
        if n=='superFall': K[n].update(ru=(.75,-.3,.55),rl=(.95,-.15,.3),br=(.93,.36,0),lu=(-.4,-.88,-.1),ll=(.25,-.9,.3))
K['idle1_old']=dict(ST,lean=25,legs=(83,79,-26,12),lu=(.84,-.54,.24),ll=(.72,.48,.44),rl=(-.98,-.1,.1),br=(-.42,.95,.03))
# 19 pictures of the new specials and supers (Falling Moon, Cypress Flame, Whirl Away, Crescent Stroke, Endless Night)
K.update({
'sp2Wind':P(24,-34,(92,96,-20,42),(-.7,-.55,.45),(-.8,-.5,.3),(-.92,-.4,0),(.75,-.35,.3),(.7,.6,.3)),
'sp2Swing':P(4,2,(66,60,-24,14),(.35,-.5,.78),(.85,.15,.5),(.55,.83,0),(.2,-.85,.2),(.75,.35,.4)),
'sp2Hit':P(-20,14,(60,52,-14,6),(-.05,.92,.38),(.12,.98,.12),(.3,.95,0),(-.3,-.85,-.2),(-.3,-.8,.3),head=-12),
'sp2Rec':P(-4,-4,(54,50,-18,10),(.62,-.15,.7),(.62,.7,.3),(-.1,1,0),(.4,-.8,.2),(.8,.35,.35)),
'rise2Wind':P(30,-14,(98,106,38,122),(-.35,-.8,.45),(-.3,-.9,.3),(-.93,-.36,0),(.5,-.8,.3),(.45,-.75,.45)),
'rise2Swing':P(14,0,(76,80,-14,40),(.35,-.55,.75),(.75,.3,.55),(.35,.93,0),(.75,-.3,.4),(.7,.6,.35)),
'rise2Hit':P(-6,4,(34,20,-20,8),(-.12,.92,.36),(-.06,1,.1),(-.2,.98,0),(.3,.92,.1),(.16,.98,0),(.1,1,0),head=-12),
'rise2Rec':P(4,-10,(52,50,-20,14),(-.6,.35,.6),(-.45,.85,.25),(-.6,.8,0),(.75,.1,.3),(.55,.8,.2)),
'back2Wind':P(12,-14,(54,56,-14,30),(.25,-.6,.75),(.2,.9,.4),(-.6,.8,0),(.6,-.65,.3),(.15,.95,.25),(-.1,1,0)),
'back2Hit':P(-10,-16,(62,8,-8,58),(-.85,.05,.45),(-.92,.3,.2),(-.6,.8,0),(.75,-.3,.35),(.35,.9,.25),(.1,1,.1)),
'back2Rec':P(10,-22,(62,64,-22,16),(-.9,-.25,.3),(-.95,.05,.2),(-.5,.86,0),(.8,-.5,.25),(.65,.65,.35)),
'sup1Wind':P(2,-46,(52,58,-20,20),(-.95,-.1,.28),(-.98,-.12,.1),(-1,.1,0),(.55,.15,.6),(-.1,.6,.75)),
'sup1Swing':P(18,-4,(76,68,-26,14),(-.15,-.35,.92),(.35,-.15,.92),(.6,.1,.8),(.5,-.7,.2),(.8,.3,.35)),
'sup1Hit':P(30,40,(92,60,-27,3),(.88,-.05,.46),(.99,.02,.12),(1,.05,0),(-.75,-.1,-.5),(-.95,.15,-.25)),
'sup1Rec':P(18,18,(76,66,-26,8),(.3,-.7,.6),(.85,.1,.5),(.6,.8,0),(-.3,-.85,.1),(.3,-.4,.7)),
'sup3Wind':P(28,-10,(94,102,30,112),(-.2,-.75,.6),(.45,-.35,.8),(.92,.38,0),(.55,-.75,.35),(.35,-.2,.9),head=6),
'sup3Swing':P(4,-6,(60,58,-20,22),(-.45,.3,.8),(.1,.9,.4),(-.3,.95,0),(.6,.3,.5),(.2,.95,.2)),
'sup3Hit':P(-24,-6,(58,56,-6,14),(-.7,.68,.2),(-.72,.69,.1),(-.35,.94,0),(.74,.66,.1),(.76,.65,0),(.8,.6,0),head=-14),
'sup3Rec':P(16,-20,(70,70,-24,16),(-.8,-.4,.4),(-.9,-.1,.3),(-.55,.83,0),(.7,-.6,.3),(.8,.3,.4)),
})
# ---- MOTION (leo 2026-12-26 "but touch on movement"): feet stay where they stand, the hips carry the weight ----
# metres along his path against the stance: front foot step, back foot step, hips forward, hips up (minus = down), front foot lifted
STEP={'stance':(0,0,0,0),
'lightWind':(0,0,-.08,-.01),'lightSwing':(.06,0,.05,-.01,.035),'lightHit':(.12,0,.14,-.035),'lightRec':(.12,0,.09,-.02),'lightEnd':(.0,0,-.025,.0),
'heavyWind':(-.10,0,-.17,.03,.05),'heavySwing':(.06,0,.02,.03,.07),'heavyHit':(.22,.05,.23,-.07),'heavyRec':(.22,0,.13,-.03),
'specWind':(0,0,-.12,-.02),'specSwing':(.06,0,.05,-.03,.03),'specHit':(.12,.06,.13,-.02),'specRec':(.12,0,.08,0),
'backWind':(-.05,0,-.15,.01),'backSwing':(.08,0,.05,-.01,.05),'backHit':(.20,.05,.21,-.05),'backRec':(.20,0,.11,-.02),
'riseWind':(.02,0,.02,-.22),'riseSwing':(.05,0,.10,-.07),'riseHit':(.05,.10,.09,.03),'riseRec':(.05,.05,.05,.03),
'superIn':(0,0,-.08,.02),'superWind':(-.08,0,-.15,.05,.03),'superSwing':(.08,0,.04,.02,.06),'superHit':(.26,.09,.27,-.07),'superFall':(.26,.09,.22,-.06),'superRec':(.26,.05,.14,-.03),
'def':(0,0,-.07,0),'washSoak':(0,0,-.12,.01),'guardIn':(0,0,-.04,-.01),'block':(0,0,-.09,-.03),'hit':(0,0,-.19,.02,.05),'hitRec':(0,0,-.10,.01),
'crouch':(0,0,0,-.28),'land':(0,0,.02,-.24),'sweepWind':(0,0,-.05,-.22),'sweepSwing':(.24,.05,.02,-.20,.03),'sweepHit':(.54,.12,.13,-.22,.02),'sweepRec':(.24,.06,.05,-.24),'lowHit':(.52,.10,.11,-.19,.02),
'throwGrab':(.14,0,.17,-.03),'throwToss':(.0,0,-.10,.02),
'sp2Wind':(0,0,-.06,-.10),'sp2Swing':(.05,0,.04,.0),'sp2Hit':(.05,0,-.02,.05),'sp2Rec':(.05,0,.0,.03),
'rise2Wind':(0,0,0,-.24),'rise2Swing':(.03,0,.05,-.05),'rise2Hit':(.03,.09,.04,.03),'rise2Rec':(.03,.05,.02,.03),
'back2Wind':(-.04,0,-.10,.0,.03),'back2Rec':(0,0,-.04,.0),
'sup1Wind':(-.05,0,-.16,.0),'sup1Swing':(.08,0,.05,-.01,.05),'sup1Hit':(.24,.09,.24,-.06),'sup1Rec':(.24,.05,.14,-.03),
'sup3Wind':(0,0,0,-.20),'sup3Swing':(0,0,-.02,.0),'sup3Hit':(0,0,-.05,.05),'sup3Rec':(0,0,-.02,.0)}
# breathing: six pictures round one breath. The chest fills, the weight rolls from the back foot to the front one, arms and brush follow a little later
IDLE=['stance','idle2','idle3','idle1','idle4','idle5']
for i,n in enumerate(IDLE[1:],1):
    a=2*math.pi*i/6; up,go,lag=(1-math.cos(a))/2,math.sin(a),math.sin(a-.7)+math.sin(.7)
    STEP[n]=(0,0,.030*go-.012*up,-.034*up)
    K[n]=dict(ST,lean=22+3.2*up+1.2*go,tw=-27+3.5*go,head=-2.0*up,ru=(-.97,-.18-.10*up,.12),rl=(-.98,-.05-.07*lag,.1),br=(-.35-.10*lag,1,.03),lu=(.84,-.5-.09*up,.24),ll=(.68,.55-.07*lag,.44),lh=(.3,.94,.18))
# jab: brush whips past the hip into the thrust, then settles back past the stance before he stands again
K['lightSwing']=dict(mix(K['lightWind'],K['lightHit'],.5),lean=24,tw=4,ru=(-.05,-.45,.9),rl=(.55,.12,.8),br=(.62,.78,0),lu=(.45,-.8,.15),ll=(.8,.45,.3))
K['lightEnd']=dict(ST,lean=19,tw=-32,ru=(-.95,-.10,.25),rl=(-.9,.2,.3),br=(-.62,.78,0),lu=(.84,-.42,.28),ll=(.7,.6,.35))
# feet of the approved stance, measured on the rig against the hip bone: (side, forward, up) of the front ankle, front toe direction, back toe tip, back ankle from the toe
FA,FT,BT,BA=(-.030,.278,-.563),(-.019,.117,-.033),(.018,-.482,-.617),(-.023,-.090,.080)
Y=lambda t:V((t[0],-t[1],t[2]))
def legs3(sf,arm,name):
    """two-bone solve in space: the feet stay on their floor points, the back heel lifts only as far as the leg needs"""
    import bpy
    st=STEP[name]; df,db,hx,dh=st[:4]; lift=st[4] if len(st)>4 else 0; bpy.context.view_layer.update(); H=arm.pose.bones['J_Bip_C_Hips'].head.copy(); P=arm.pose.bones
    def solve(S,T,side):
        # the head of the thigh moves a little when the hips turn: solve twice
        A=P[f'J_Bip_{S}_UpperLeg'].head.copy(); v=T-A; d=min(v.length,(THIGH+SHIN)*.997); u=v.normalized(); c=(THIGH**2+d*d-SHIN**2)/(2*THIGH*d); pole=V((side,-1,.35)); pole=(pole-u*pole.dot(u)).normalized()
        k=A+u*THIGH*c+pole*THIGH*math.sqrt(max(0,1-c*c)); sf._aim(arm,f'J_Bip_{S}_UpperLeg',f'J_Bip_{S}_LowerLeg',(k-A).normalized()); bpy.context.view_layer.update(); k=P[f'J_Bip_{S}_LowerLeg'].head.copy(); sf._aim(arm,f'J_Bip_{S}_LowerLeg',f'J_Bip_{S}_Foot',(T-k).normalized())
    F=H+Y((FA[0],FA[1]+df-hx,FA[2]-dh+lift)); solve('L',F,.16); sf._aim(arm,'J_Bip_L_Foot','J_Bip_L_ToeBase',Y((FT[0],FT[1],FT[2]+(.05 if lift else 0))).normalized())
    t=H+Y((BT[0],BT[1]+db-hx,BT[2]-dh)); r=math.hypot(BA[1],BA[2]); a0=math.degrees(math.atan2(BA[2],-BA[1])); A=P['J_Bip_R_UpperLeg'].head; e=max(3,-dh*130)
    q=lambda e:t+Y((BA[0],-r*math.cos(math.radians(a0+e)),r*math.sin(math.radians(a0+e))))
    while (q(e)-A).length>(THIGH+SHIN)*.985 and e<60: e+=1
    # the heel comes up further until hip and ankle are inside human limits
    import pose_check as pc
    while True:
        solve('R',q(e),-.18); sf._aim(arm,'J_Bip_R_Foot','J_Bip_R_ToeBase',(t-q(e)).normalized()); bpy.context.view_layer.update()
        if e>=66 or not any(x.startswith(('R hip hip_flex','R ankle ankle_flex')) for x in pc.judge(pc.measure(arm))): break
        e+=2
    solve('R',q(e+2),-.18); sf._aim(arm,'J_Bip_R_Foot','J_Bip_R_ToeBase',(t-q(e+2)).normalized())
# hero picture for the select and VS cards
K['card']=P(24,-40,(80,74,-27,10),(-.94,.04,.33),(-.93,.26,.24),(-.52,.85,0),(.88,-.18,.3),(.82,.52,.25),(.5,.85,.1),head=0); STEP['card']=(.18,.05,.12,-.03,.0)
NEW=['sp2Wind','sp2Swing','sp2Hit','sp2Rec','rise2Wind','rise2Swing','rise2Hit','rise2Rec','back2Wind','back2Hit','back2Rec','sup1Wind','sup1Swing','sup1Hit','sup1Rec','sup3Wind','sup3Swing','sup3Hit','sup3Rec']
MORE=['idle2','idle3','idle4','idle5','lightSwing','lightEnd']
ORDER=['stance','idle1']+[f'walk{i}' for i in(0,4,1,5,2,6,3,7)]+['lightWind','lightHit','lightRec','heavyWind','heavySwing','heavyHit','heavyRec','specWind','specSwing','specHit','specRec','backWind','backSwing','backHit','backRec',
 'riseWind','riseSwing','riseHit','riseRec','sweepWind','sweepSwing','sweepHit','sweepRec','lowHit','superIn','superWind','superSwing','superHit','superFall','superRec','def','washSoak','guardIn','block','hit','hitRec','knockdown','crouch','land','dash','jumpUp','jumpTop','jumpDown','airWind','airHit','throwGrab','throwToss']
import os,json
_f=os.path.join(os.path.dirname(os.path.abspath(__file__)),'moves_fix.json'); FIX=json.load(open(_f)) if os.path.exists(_f) else {}
AIR=('walk','jump','air')
def heel(sh): return max(0,min(34,-sh-22),-sh-36) if sh<0 else 0
def plant(l,pel):
    # both feet on the floor: the back leg sets the depth, the front thigh follows
    c=lambda a:math.cos(math.radians(a)); fk,fn,bk,bn_=l
    if bk<0: bk-=pel
    h=lambda a:.13*math.sin(math.radians(heel(a))); D=THIGH*c(bk)+SHIN*c(bk-bn_)+h(bk-bn_)
    f=(lambda t:THIGH*c(t)+SHIN*c(t-fn)) if fn<20 else (lambda t:THIGH*c(t)+SHIN*c(fk-fn))
    t=min((x/2 for x in range(10,236)),key=lambda t:abs(f(t)-D)); return (t,fn if fn<20 else t-(fk-fn),bk,bn_)
def make(sf,arm,name,k=None,use_fix=True):
    import bpy
    k=dict(k or K[name]); k.update(FIX.get(name,{})) if use_fix else None; k['lean']*=1.65 if k['lean']>0 else 1; R=lambda b,ax,d: sf.rot_world(arm,'J_Bip_'+b,ax,d); A=lambda b,n,d: sf._aim(arm,'J_Bip_'+b,'J_Bip_'+n,d.normalized())
    for b in arm.pose.bones: b.matrix_basis.identity()
    R('C_Hips','Z',k['hips']-16); R('C_Hips','X',k['lean']*.42)
    for b,s in(('C_Spine',.18),('C_Chest',.22),('C_UpperChest',.18)): R(b,'X',k['lean']*s)
    for b,s in(('C_Spine',.33),('C_Chest',.37),('C_UpperChest',.30)): R(b,'Z',k['tw']*s)
    # the head stays on the rival: undo most of the twist and lean
    for b,s in(('C_Neck',.5),('C_Head',.42)): R(b,'Z',-k['tw']*s*.85)
    for b,s in(('C_Neck',.5),('C_Head',.4)): R(b,'X',-(k['lean']-6)*s*.9+k['head']*s)
    F=V((0,-1,0)); fk,fn,bk,bn_=k['legs'] if name.startswith(AIR) else plant(k['legs'],k['lean']*.42)
    d=lambda a,sd:(-U_*math.cos(math.radians(a))+F*math.sin(math.radians(a)))*math.cos(math.radians(8))+V((sd,0,0))*math.sin(math.radians(8))
    for S,th,kn,sd in(('L',fk,fn,1),('R',bk,bn_,-1)):
        A(f'{S}_UpperLeg',f'{S}_LowerLeg',d(th,sd)); A(f'{S}_LowerLeg',f'{S}_Foot',d(th-kn,sd))
        # foot: flat on the floor when the leg stands, toes bent when the heel lifts
        sh=th-kn; hl=heel(sh); A(f'{S}_Foot',f'{S}_ToeBase',V((sd*.10,-math.cos(math.radians(min(hl+24,58-sh))),-math.sin(math.radians(min(hl+24,58-sh))))))
    if name in STEP: legs3(sf,arm,name)
    A('L_UpperArm','L_LowerArm',w(k['lu'])); A('L_LowerArm','L_Hand',w(k['ll'])); A('L_Hand','L_Middle1',w(k['lh']))
    A('R_UpperArm','R_LowerArm',w(k['ru'])); A('R_LowerArm','R_Hand',w(k['rl'])); A('R_Hand','R_Middle1',w(k['rl']))
    sf.fix_all_hinges(arm)
    for S in 'LR': sf.untwist_forearm(arm,S)
    for S,u,l in(('L','lu','ll'),('R','ru','rl')):
        if w(k[u]).dot(w(k[l]))>.86: sf.untwist_upper(arm,S); A(f'{S}_LowerArm',f'{S}_Hand',w(k[l])); sf.untwist_forearm(arm,S); A(f'{S}_Hand',f'{S}_Middle1',w(k['lh'] if S=='L' else k['rl']))
    Pb=arm.pose.bones; want=w(k['br'])
    for b,share in(('R_LowerArm',.6),('R_Hand',1)):
        bpy.context.view_layer.update(); f=(Pb['J_Bip_R_Hand'].head-Pb['J_Bip_R_LowerArm'].head).normalized(); q=Pb['J_Bip_R_Index1'].head-Pb['J_Bip_R_Little1'].head
        q=(q-f*q.dot(f)).normalized(); g=want-f*want.dot(f)
        if g.length<.15: g=w((-.2,1,.2))-f*w((-.2,1,.2)).dot(f)
        g.normalize(); a=math.degrees(math.atan2(f.dot(q.cross(g)),q.dot(g))); a=max(-95,min(95,a)) if b=='R_LowerArm' else max(-60,min(60,a)); R(b,f,a*share)
    # wrist bends the rest of the way toward the wanted brush line
    bpy.context.view_layer.update(); q=(Pb['J_Bip_R_Index1'].head-Pb['J_Bip_R_Little1'].head).normalized(); ax=q.cross(want); an=math.degrees(q.angle(want))
    if ax.length>.02 and an>3: R('R_Hand',ax.normalized(),min(an,42))
    sf.grip(arm,'R')
