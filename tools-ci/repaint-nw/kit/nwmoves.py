"""Every picture of Namiko and Wail as a pose. Directions are screen ones: (right, up, toward the camera); right is the rival.
lean = more forward bend than the stance (deg), tw = back shoulder comes forward (deg), side = bend to the screen right in the picture plane,
hp = hips (forward, up) in metres against the stance, f / b = front / back foot (forward, lifted) in metres, heel = extra heel lift,
L / R = front / back arm (upper, lower, hand), 'cheek' = hand on the cheek, legs = free legs (front thigh, front shin, back thigh, back shin) in the air"""
import math,bpy,mathutils,cast2,swirl_fighter as sf
from cast2 import V,tools
S50,C50=math.sin(math.radians(50)),math.cos(math.radians(50)); R_,U_,D_=V((C50,-S50,0)),V((0,0,1)),V((-S50,-C50,0))
w=lambda t:(R_*t[0]+U_*t[1]+D_*t[2]).normalized()
def P(lean=0,tw=0,side=0,hp=(0,0),f=(0,0),b=(0,0),L=None,R=None,head=0,legs=None,look=0,hips=0,heel=0,kn=(None,None),toe=(0,0),pel=.34,ck=(None,None),roll=0): return dict(roll=roll,ck=ck,kn=kn,toe=toe,pel=pel,lean=lean,tw=tw,side=side,hp=hp,f=f,b=b,L=L,R=R,head=head,legs=legs,look=look,hips=hips,heel=heel)
def mix(a,b,t):
    def q(x,y):
        if x is None or y is None or isinstance(x,str) or isinstance(y,str) or (isinstance(x,tuple) and (None in x or None in y)): return x if t<.5 else y
        return tuple(q(i,j) for i,j in zip(x,y)) if isinstance(x,tuple) else x+(y-x)*t
    return {k:q(a[k],b[k]) for k in a}
# stance arms written as screen directions
SA={'wave':dict(L=((.92,-.30,.22),(.70,.30,.65),(.70,.25,.65)),R=((-.96,.22,.11),(-.92,.30,.17),(-.87,.25,.18))),'howl':dict(L=((.88,-.42,.19),(.56,.68,.45),(.22,.95,.21)),R='cheek')}
K={'wave':{
 'stance':P(),
 # light: the front claw draws back like a small swell and snaps out over the front knee
 'lightWind':P(-4,14,0,(-.07,.015),L=((.35,-.85,.40),(.30,.88,.36),(.75,.55,.35)),R=((-.95,.10,.2),(-.90,.42,.15),(-.75,.6,.2))),
 'lightHit':P(10,-26,0,(.30,-.03),f=(.28,0),b=(.06,0),L=((.97,.06,.22),(.99,.02,.10),(.96,-.20,.20)),R=((-.92,.36,.1),(-.96,.20,.15),(-.9,-.1,.2)),head=-2),
 # heavy: the back arm rises tall, curls over and crashes down in front
 'heavyWind':P(-22,-14,0,(-.16,.06),f=(-.06,0),L=((.75,-.35,.5),(.75,.55,.3),(.6,.7,.3)),R=((-.55,.78,.3),(.05,.97,.25),(.75,.62,.2)),head=8),
 'heavySwing':P(2,30,0,(.05,.04),f=(.10,.05),L=((.45,-.85,.25),(.75,.10,.6),(.8,.2,.5)),R=((.05,.93,.35),(.70,.70,.15),(.95,.05,.3)),head=2),
 'heavyHit':P(16,56,0,(.44,-.06),f=(.48,0),b=(.16,0),L=((-.35,-.80,.45),(-.55,-.45,.7),(-.5,-.6,.5)),R=((.95,.02,.32),(.97,-.20,.12),(.85,-.50,.15)),head=-6),
 # special, Wave Claw: both arms lift the wave overhead, then the whole body falls into it
 'specWind':P(-28,-6,0,(-.14,.07),f=(-.08,0),L=((.35,.88,.3),(-.05,.97,.2),(.55,.80,.2)),R=((-.35,.90,.25),(-.10,.98,.15),(.5,.83,.2)),head=12),
 'specSwing':P(4,16,0,(.08,.05),f=(.12,.06),L=((.70,.68,.2),(.72,.66,.2),(.95,.15,.2)),R=((.30,.90,.3),(.66,.74,.15),(.95,.1,.2)),head=2),
 'specHit':P(20,34,0,(.40,-.08),f=(.44,0),b=(.14,0),L=((.90,-.30,.3),(.93,-.28,.2),(.75,-.62,.2)),R=((.92,-.02,.38),(.95,-.22,.2),(.80,-.55,.2)),head=-10),
 # rise: she drops under the wave and kicks up through it, falling back on the hands of the water
 'riseIn':P(10,-4,0,(-.02,-.10),L=((.85,-.5,.2),(.85,.05,.5),(.8,.1,.5)),R=((-.92,-.10,.3),(-.92,.05,.3),(-.9,-.05,.3))),
 'riseWind':P(22,-10,0,(-.03,-.17),L=((.72,-.66,.2),(.92,-.28,.25),(.92,-.2,.3)),R=((-.80,-.40,.4),(-.88,-.32,.3),(-.9,-.3,.2)),head=-4),
 'riseSwing':P(-22,2,0,(.02,.10),L=((.80,.15,.5),(.70,.65,.3),(.5,.8,.3)),R=((-.92,-.25,.2),(-.90,-.40,.1),(-.9,-.3,.1)),legs=((.90,-.12,.25),(.80,-.55,.15),(-.10,-.98,.05),(-.22,-.97,0)),head=8),
 'riseHit':P(-62,6,0,(.02,.22),L=((.45,.75,.45),(.10,.95,.3),(.4,.85,.3)),R=((-.95,-.10,.2),(-.88,-.46,.1),(-.9,-.4,.1)),legs=((.76,.62,.15),(.80,.60,.05),(.30,-.93,.2),(-.30,-.95,0)),head=20),
 'riseUp':P(-40,4,0,(.02,.16),L=((.70,.55,.4),(.35,.90,.3),(.5,.8,.3)),R=((-.94,-.05,.25),(-.93,-.30,.1),(-.9,-.3,.1)),legs=((.93,.22,.2),(.97,-.05,.1),(.14,-.98,.1),(-.35,-.93,0)),head=14),
 'riseFall':P(-20,2,0,(.02,.10),L=((.80,.15,.5),(.72,.62,.3),(.6,.7,.3)),R=((-.95,.10,.2),(-.94,-.10,.2),(-.9,-.2,.1)),legs=((.88,-.22,.25),(.80,-.58,.1),(-.05,-.99,.1),(-.35,-.93,0)),head=8),
 'riseRec':P(14,-4,0,(.03,-.08),L=((.85,-.45,.25),(.80,.20,.5),(.8,.2,.5)),R=((-.93,.02,.3),(-.92,.15,.25),(-.9,.1,.2))),
 # back, Undertow: slides in under everything, front leg out along the floor
 'backWind':P(6,16,0,(-.13,-.02),L=((.45,-.75,.45),(.35,.80,.45),(.6,.7,.3)),R=((-.92,.30,.2),(-.85,.50,.15),(-.7,.6,.2))),
 'backSwing':P(-8,-6,0,(.0,-.16),f=(.20,.05),L=((.85,-.30,.4),(.80,.45,.35),(.8,.4,.3)),R=((-.90,-.25,.35),(-.85,-.50,.2),(-.9,-.4,.1))),
 'backHit':P(-22,-10,0,(.18,-.25),f=(.46,.02),b=(.16,0),L=((.88,-.05,.45),(.86,.42,.3),(.9,.2,.3)),R=((-.84,-.42,.35),(-.75,-.65,.15),(-.9,-.4,.1)),head=6),
 # sweep and low
 'crouch':P(24,0,0,(-.04,-.33),f=(.24,0),L=((.80,-.55,.25),(.78,.35,.5),(.75,.35,.5)),R=((-.93,.05,.35),(-.86,.45,.2),(-.75,.55,.2)),head=-4),
 'sweepWind':P(16,18,0,(-.05,-.17),L=((.50,-.72,.48),(.45,.75,.45),(.6,.7,.3)),R=((-.94,.18,.3),(-.90,.40,.2),(-.8,.5,.2)),head=-4),
 'sweepSwing':P(6,-14,0,(.06,-.20),f=(.24,.05),L=((.70,-.62,.3),(.85,.15,.45),(.8,.2,.4)),R=((-.90,-.20,.35),(-.92,-.25,.2),(-.9,-.3,.1))),
 'sweepHit':P(-10,-30,0,(.30,-.27),f=(.64,.03),b=(.24,0),L=((.72,-.45,.5),(.80,.40,.4),(.8,.4,.4)),R=((-.88,-.30,.35),(-.80,-.58,.15),(-.9,-.4,.1)),head=2),
 'lowHit':P(16,-24,0,(.26,-.16),f=(.28,0),b=(.08,0),L=((.86,-.45,.2),(.93,-.34,.1),(.95,-.25,.15)),R=((-.92,.22,.3),(-.94,.05,.2),(-.85,-.1,.2)),head=-6),
 # super, Great Wave: gathers the sea from the floor, stands up under it, throws it
 'superIn':P(14,8,0,(-.05,-.12),L=((.60,-.76,.2),(.75,-.60,.25),(.9,-.3,.3)),R=((-.65,-.70,.3),(-.75,-.60,.25),(-.9,-.3,.3)),head=-2),
 'superWind':P(-34,2,0,(-.10,.12),f=(-.10,0),L=((.50,.84,.2),(.20,.97,.1),(-.35,.92,.1)),R=((-.55,.82,.2),(-.25,.96,.1),(.35,.92,.1)),head=18),
 'superSwing':P(0,14,0,(.08,.07),f=(.12,.07),L=((.72,.66,.2),(.55,.80,.2),(.85,.50,.2)),R=((.10,.95,.3),(.55,.80,.2),(.85,.5,.2)),head=4),
 'superHit':P(16,24,0,(.42,-.07),f=(.48,0),b=(.16,0),L=((.97,.10,.2),(.98,.15,.1),(.70,.70,.1)),R=((.93,-.12,.36),(.97,-.12,.2),(.75,-.62,.2)),head=-8),
 'superRec':P(10,8,0,(.20,-.05),f=(.34,0),b=(.08,0),L=((.85,-.50,.2),(.85,.05,.5),(.8,.1,.5)),R=((-.55,-.70,.45),(-.45,-.35,.8),(-.6,-.4,.6))),
 # defence: one arm lifts the crest like a roof, the shot is carried over
 'def':P(-6,-10,0,(-.05,.0),L=((.60,.70,.4),(.20,.95,.25),(-.35,.9,.2)),R=((-.92,-.10,.35),(-.80,-.50,.3),(-.9,-.3,.2)),head=2),
 'washSoak':P(-16,-4,0,(-.11,.02),L=((.40,.86,.3),(-.35,.90,.25),(-.85,.45,.2)),R=((-.95,.10,.3),(-.95,-.20,.2),(-.9,-.4,.1)),head=6),
 'block':P(-4,-8,0,(-.09,-.05),L=((.72,-.35,.6),(.15,.95,.28),(-.05,1,.1)),R=((.10,-.55,.83),(.40,.86,.32),(.2,.95,.2)),head=-2),
 'hit':P(-34,14,0,(-.17,.05),f=(-.04,0),L=((.75,-.05,.6),(.88,.35,.3),(.9,-.2,.2)),R=((-.85,-.45,.3),(-.60,-.75,.25),(-.2,-.95,.1)),head=-16),
 'knockdown':P(-58,10,0,(-.16,.10),L=((.62,.72,.3),(.75,.62,.2),(.95,.2,.1)),R=((-.62,.68,.38),(-.52,.82,.2),(-.6,.75,.1)),legs=((.80,.05,.3),(.55,-.80,.1),(.48,-.86,.1),(-.20,-.97,0)),head=-14,roll=76),
 'land':P(26,0,0,(.03,-.18),L=((.72,-.66,.2),(.86,-.18,.45),(.85,-.1,.5)),R=((-.92,-.05,.35),(-.95,.10,.2),(-.9,.1,.2)),head=-8),
 'dash':P(24,-10,0,(.12,-.03),f=(.10,0),L=((.88,-.42,.2),(.95,-.15,.25),(.95,-.1,.25)),R=((-.97,.10,.2),(-.98,.05,.1),(-.95,-.1,.1)),head=-10),
 'jumpUp':P(-4,4,0,(0,.30),L=((.55,.80,.2),(.30,.94,.15),(.5,.85,.1)),R=((-.72,.62,.3),(-.45,.88,.15),(-.3,.95,.1)),legs=((.90,-.38,.2),(.05,-.99,.05),(-.20,-.97,.1),(-.62,-.78,0)),head=4),
 'jumpTop':P(16,0,0,(0,.34),L=((.88,.10,.4),(.88,.42,.2),(.95,.05,.2)),R=((-.92,.35,.2),(-.86,.50,.1),(-.95,.2,.1)),legs=((.93,-.22,.25),(-.10,-.98,.1),(.55,-.80,.2),(-.60,-.80,0)),head=-4),
 'jumpDown':P(4,0,0,(0,.30),L=((.80,.52,.3),(.62,.77,.15),(.8,.6,.1)),R=((-.76,.60,.25),(-.60,.79,.1),(-.7,.7,.1)),legs=((.80,-.58,.2),(.28,-.95,.05),(-.12,-.98,.1),(-.75,-.66,0)),head=-4),
 'airWind':P(-16,-10,0,(0,.32),L=((.55,.78,.3),(-.05,.98,.2),(.5,.8,.2)),R=((-.35,.90,.25),(.05,.98,.15),(.6,.78,.2)),legs=((.94,-.20,.25),(-.15,-.98,.1),(.50,-.84,.2),(-.62,-.78,0)),head=6),
 'airHit':P(20,24,0,(0,.32),L=((.86,-.38,.3),(.88,-.46,.15),(.70,-.70,.1)),R=((.88,-.20,.42),(.90,-.40,.2),(.72,-.68,.1)),legs=((.72,-.66,.2),(-.45,-.88,.1),(.05,-.99,.1),(-.82,-.56,0)),head=-10),
 'throwGrab':P(10,14,0,(.24,-.03),f=(.24,0),b=(.05,0),L=((.95,-.02,.3),(.96,.22,.1),(.9,.3,.1)),R=((.80,-.35,.48),(.95,.10,.25),(.9,.3,.2)),head=-4),
 'throwToss':P(-26,-34,0,(-.10,.05),f=(-.04,0),L=((.10,.95,.3),(-.55,.80,.2),(-.9,.3,.1)),R=((-.80,.55,.25),(-.92,.36,.15),(-.95,-.1,.1)),head=6),
 # new moves
 'sp2Wind':P(4,-6,0,(0,.30),L=((.70,.62,.3),(.35,.92,.2),(.5,.8,.2)),R=((-.80,.55,.25),(-.65,.75,.1),(-.7,.7,.1)),legs=((.93,.18,.3),(.55,.82,.1),(-.05,-.99,.1),(-.72,-.69,0)),head=2),
 'sp2Swing':P(-8,-4,0,(0,.30),L=((.75,.45,.45),(.60,.76,.2),(.7,.6,.2)),R=((-.92,.35,.2),(-.88,.45,.1),(-.9,.3,.1)),legs=((.93,.30,.15),(.94,.32,.05),(-.15,-.98,.1),(-.72,-.69,0)),head=4),
 'sp2Hit':P(-14,-4,0,(.02,.10),L=((.60,.70,.4),(.30,.93,.2),(.4,.9,.2)),R=((-.95,.25,.2),(-.94,.30,.1),(-.9,.1,.1)),legs=((.95,-.25,.15),(.94,-.33,.05),(-.12,-.98,.1),(-.40,-.91,0)),head=8),
 'sp2Rec':P(12,-4,0,(.08,-.12),f=(.18,0),L=((.86,-.35,.35),(.80,.40,.4),(.8,.3,.4)),R=((-.94,.05,.3),(-.93,.2,.2),(-.9,.1,.2)),head=-4),
 'rise2Wind':P(24,24,0,(-.02,-.17),L=((.25,-.90,.35),(-.20,-.80,.55),(-.3,-.7,.6)),R=((-.55,-.75,.35),(-.25,-.70,.65),(.1,-.7,.7)),head=-6),
 'rise2Swing':P(2,-6,0,(.04,.03),f=(.04,0),L=((.80,.10,.6),(.65,.70,.3),(.5,.8,.3)),R=((-.80,.10,.6),(-.65,.70,.3),(-.5,.8,.3)),head=2),
 'rise2Hit':P(-20,-14,0,(.05,.12),f=(.06,0),b=(.10,0),L=((.42,.88,.2),(.30,.95,.1),(.6,.78,.1)),R=((-.40,.90,.2),(-.22,.97,.1),(-.5,.85,.1)),head=22,heel=20),
 'rise2Rec':P(2,-4,0,(.02,-.03),L=((.90,.10,.4),(.86,.42,.3),(.9,.2,.3)),R=((-.94,.20,.25),(-.93,.30,.2),(-.9,.1,.2)),head=2),
 'back2Wind':P(-8,-10,0,(-.10,.02),L=((.80,.05,.6),(.60,.72,.35),(.5,.8,.3)),R=((-.70,.10,.7),(-.10,.75,.65),(.2,.8,.5)),head=2),
 'back2Swing':P(16,26,0,(.34,-.06),f=(.38,0),b=(.10,0),L=((.95,-.12,.3),(.98,-.05,.15),(.95,-.2,.2)),R=((.92,-.16,.36),(.97,-.10,.2),(.95,-.2,.2)),head=-8),
 'back2Hit':P(-6,-4,0,(-.04,-.06),f=(.10,0),L=((.55,-.72,.42),(.10,-.30,.95),(.4,-.3,.85)),R=((-.72,-.58,.38),(-.40,-.35,.85),(-.1,-.4,.9)),head=0),
 'back2Rec':P(2,-2,0,(-.02,-.02),L=((.86,-.42,.28),(.72,.10,.68),(.7,.1,.6)),R=((-.92,-.10,.35),(-.90,.05,.4),(-.9,.05,.3))),
 'sup1Wind':P(16,-24,0,(-.10,-.06),L=((.85,-.40,.35),(.78,.45,.4),(.7,.55,.4)),R=((-.92,-.32,.25),(-.90,-.40,.2),(-.9,-.3,.2)),head=-4),
 'sup1Swing':P(20,-28,0,(.10,.0),f=(.20,.08),L=((.90,.20,.35),(.85,.50,.2),(.95,.1,.2)),R=((-.75,-.55,.35),(-.40,-.55,.75),(.1,-.5,.8)),head=-6),
 'sup1Hit':P(18,22,0,(.42,-.08),f=(.48,0),b=(.16,0),L=((.94,.28,.2),(.96,.26,.1),(.92,-.25,.2)),R=((.90,-.30,.32),(.95,-.28,.15),(.90,-.35,.2)),head=-10),
 'sup1Rec':P(8,10,0,(.22,-.05),f=(.34,0),b=(.08,0),L=((.88,-.42,.25),(.86,.15,.45),(.8,.1,.5)),R=((-.60,-.65,.45),(-.55,-.30,.75),(-.6,-.3,.6))),
 'sup3Wind':P(18,4,0,(.0,-.19),L=((.72,-.68,.15),(.88,-.42,.2),(.9,-.1,.4)),R=((-.72,-.66,.2),(-.88,-.42,.2),(-.9,-.1,.4)),head=2),
 'sup3Swing':P(-26,0,0,(-.05,.09),L=((.70,.70,.15),(.50,.86,.1),(.3,.95,0)),R=((-.72,.68,.15),(-.52,.85,.1),(-.3,.95,0)),head=16),
 'sup3Hit':P(18,20,0,(.40,-.10),f=(.46,0),b=(.14,0),L=((.95,.20,.2),(.97,.18,.1),(.85,.50,.1)),R=((.90,-.25,.36),(.96,-.20,.2),(.85,-.5,.2)),head=-10),
 'sup3Rec':P(12,8,0,(.20,-.07),f=(.32,0),b=(.08,0),L=((.82,-.54,.2),(.86,-.05,.5),(.8,0,.5)),R=((-.55,-.72,.4),(-.50,-.40,.75),(-.6,-.4,.6)),head=-2),
},
'howl':{
 'stance':P(),
 # light: the pushing hand draws in to the ear and whips out, the body bends after it
 'lightWind':P(-4,12,0,(-.06,.0),L=((.55,-.75,.38),(.05,.95,.3),(.1,.95,.2)),R='cheek'),
 'lightHit':P(14,-22,0,(.30,-.03),f=(.28,0),b=(.06,0),L=((.96,.10,.2),(.96,.26,.1),(.75,.65,.1)),R='cheek',head=-4),
 # heavy: the hand leaves the cheek, the whole arm whips round like a band of the sky
 'heavyWind':P(-14,-24,0,(-.12,.01),L=((.60,-.70,.38),(.30,.85,.4),(.2,.9,.3)),R=((-.92,.22,.3),(-.90,.40,.1),(-.95,.1,.1)),head=4),
 'heavySwing':P(4,18,0,(.04,.01),f=(.08,.05),L=((.70,-.60,.35),(.60,.70,.3),(.4,.85,.3)),R=((-.10,.35,.93),(.45,.30,.84),(.3,.5,.8)),head=0),
 'heavyHit':P(20,48,0,(.42,-.07),f=(.46,0),b=(.19,0),L=((.10,-.85,.5),(-.10,-.60,.8),(-.2,-.5,.8)),R=((.95,.10,.3),(.98,.02,.1),(.97,.15,.1)),head=-6),
 # special, Howling Ripple: folds over the cry, then lets it out along the floor
 'specWind':P(-16,-4,0,(-.10,.02),L='cheek',R='cheek',head=-10),
 'specSwing':P(8,4,0,(.03,.0),L='cheek',R='cheek',head=0),
 'specHit':P(38,6,0,(.17,-.07),f=(.20,0),b=(.03,0),L=((.72,-.62,.3),(.80,-.58,.15),(.85,-.45,.2)),R=((-.72,-.62,.3),(-.85,-.48,.2),(-.9,-.3,.2)),head=-2),
 # rise, Bending Rail: holds an unseen rail behind and throws the leg up
 'riseIn':P(8,2,0,(-.02,-.05),L=((.80,-.50,.3),(.60,.60,.5),(.4,.8,.4)),R=((-.70,-.60,.38),(-.50,.10,.85),(-.4,.4,.8))),
 'riseWind':P(22,6,0,(-.03,-.11),L=((.80,-.55,.25),(.90,-.30,.3),(.95,-.1,.25)),R=((-.72,-.62,.3),(-.85,-.45,.2),(-.9,-.3,.2)),head=-4),
 'riseSwing':P(-14,0,0,(.0,.05),L=((.85,-.05,.5),(.80,.50,.3),(.5,.8,.2)),R=((-.72,-.60,.3),(-.70,-.70,.1),(-.8,-.5,.1)),legs=((.86,-.42,.2),(.72,-.68,.1),(-.05,-.99,.1),(-.25,-.96,0)),head=8),
 'riseHit':P(-50,4,0,(.02,.12),L=((.62,.55,.5),(.55,.80,.2),(.3,.95,.1)),R=((-.70,-.66,.25),(-.55,-.83,.1),(-.8,-.6,.1)),legs=((.83,.50,.15),(.86,.50,.05),(.22,-.96,.1),(-.18,-.98,0)),head=18),
 'riseUp':P(-32,2,0,(.02,.09),L=((.75,.30,.5),(.65,.70,.25),(.4,.9,.1)),R=((-.70,-.66,.25),(-.62,-.77,.1),(-.8,-.6,.1)),legs=((.96,.12,.2),(.98,.02,.1),(.10,-.99,.1),(-.25,-.96,0)),head=12),
 'riseFall':P(-16,0,0,(.01,.05),L=((.85,.05,.5),(.72,.62,.3),(.5,.8,.2)),R=((-.72,-.62,.3),(-.60,-.60,.5),(-.7,-.4,.5)),legs=((.86,-.36,.2),(.82,-.56,.1),(-.02,-.99,.1),(-.25,-.96,0)),head=8),
 'riseRec':P(6,2,0,(.02,-.04),L=((.86,-.38,.3),(.62,.62,.45),(.3,.9,.3)),R=((-.55,-.70,.45),(-.10,.35,.93),(.1,.7,.6))),
 # back, Scream Counter: hands over the ears, waits, then the scream bursts
 'backWind':P(18,4,0,(-.08,-.03),L='ear',R='ear',head=14),
 'backSwing':P(-2,0,0,(.0,.01),L='cheek',R='cheek',head=-4),
 'backHit':P(16,16,0,(.15,-.02),f=(.16,0),L=((.93,.22,.3),(.92,.38,.1),(.75,.65,.1)),R=((-.90,.05,.4),(-.92,-.20,.2),(-.9,-.4,.1)),head=-10),
 'crouch':P(22,2,0,(.02,-.27),f=(.05,0),L=((.82,-.50,.28),(.60,.64,.48),(.3,.9,.3)),R='cheek',head=-4),
 'sweepWind':P(24,14,0,(-.03,-.27),f=(.03,0),L=((.72,-.62,.3),(.30,.80,.5),(.2,.9,.3)),R='cheek',head=-6),
 'sweepSwing':P(12,-4,0,(.06,-.29),f=(.24,.05),L=((.85,-.40,.35),(.78,.48,.4),(.5,.8,.3)),R=((-.70,-.55,.45),(-.65,-.30,.7),(-.7,-.2,.6))),
 'sweepHit':P(-4,-12,0,(.32,-.36),f=(.72,.03),b=(.26,0),L=((.92,-.12,.35),(.93,.32,.2),(.7,.7,.1)),R=((-.76,-.55,.35),(-.80,-.58,.15),(-.9,-.4,.1)),head=2),
 'lowHit':P(22,-18,0,(.34,-.25),f=(.40,0),b=(.14,0),L=((.88,-.42,.2),(.94,-.30,.1),(.9,.2,.1)),R='cheek',head=-6),
 # super, The Howl: sinks into it, arches back, then the cry leaves with both arms flung away
 'superIn':P(20,0,0,(-.05,-.08),L='cheek',R='cheek',head=10),
 'superWind':P(-30,0,0,(-.13,.02),L='cheek',R='cheek',head=-18),
 'superSwing':P(4,2,0,(.05,.02),f=(.08,.04),L=((.60,.10,.79),(.10,.88,.46),(-.1,.95,.2)),R=((-.60,.10,.79),(-.05,.88,.46),(.1,.95,.2)),head=-4),
 'superHit':P(32,4,0,(.28,-.06),f=(.32,0),b=(.05,0),L=((.78,-.56,.28),(.94,-.12,.32),(.96,.05,.25)),R=((-.92,.18,.35),(-.96,.25,.1),(-.9,.45,.1)),head=-26),
 'superRec':P(18,4,0,(.10,-.03),f=(.18,0),L=((.62,-.72,.3),(.72,.05,.7),(.5,.4,.7)),R=((-.70,-.62,.35),(-.55,-.10,.8),(-.4,.3,.8)),head=-6),
 # defence: both hands push the air into a wall of bands
 'def':P(-4,-4,0,(-.06,.0),L=((.92,.05,.38),(.90,.42,.1),(.45,.88,.1)),R=((.05,-.35,.93),(.72,.40,.55),(.3,.9,.3)),head=0),
 'washSoak':P(-14,-2,0,(-.11,.01),L=((.75,-.20,.62),(.30,.90,.3),(-.05,.98,.1)),R=((-.25,-.35,.9),(.35,.80,.48),(.1,.95,.2)),head=4),
 'block':P(2,-4,0,(-.08,-.04),L=((.70,-.45,.55),(.12,.96,.25),(0,1,.1)),R=((.15,-.60,.78),(.38,.88,.28),(.15,.98,.1)),head=2),
 'hit':P(-30,10,0,(-.16,.01),f=(-.03,0),L=((.80,-.20,.55),(.90,.20,.3),(.9,-.2,.1)),R=((-.70,-.62,.35),(-.45,-.88,.1),(-.2,-.95,.1)),head=-16),
 'knockdown':P(-56,8,0,(-.16,.05),L=((.66,.68,.3),(.72,.66,.2),(.9,.3,.1)),R=((-.78,.50,.38),(-.70,.70,.2),(-.75,.6,.1)),legs=((.76,-.20,.3),(.55,-.82,.1),(.42,-.90,.1),(-.10,-.99,0)),head=-14,roll=60),
 'land':P(28,0,0,(.03,-.26),f=(.04,0),L=((.75,-.62,.25),(.90,-.10,.4),(.8,.4,.3)),R=((-.76,-.55,.35),(-.85,-.25,.4),(-.9,-.1,.3)),head=-6),
 'dash':P(30,-4,0,(.12,-.03),f=(.10,0),L=((.80,-.55,.25),(.92,-.12,.35),(.8,.4,.3)),R=((-.92,-.30,.25),(-.95,-.20,.2),(-.95,-.1,.1)),head=-12),
 'jumpUp':P(-2,2,0,(0,.26),L=((.72,.62,.3),(.50,.85,.15),(.3,.95,.1)),R='cheek',legs=((.82,-.52,.2),(.08,-.99,.05),(-.12,-.98,.1),(-.50,-.86,0)),head=2),
 'jumpTop':P(12,0,0,(0,.30),L=((.90,-.05,.4),(.86,.48,.2),(.6,.8,.1)),R='cheek',legs=((.88,-.40,.25),(-.05,-.99,.1),(.45,-.88,.15),(-.50,-.86,0)),head=-2),
 'jumpDown':P(0,0,0,(0,.26),L=((.80,.50,.3),(.68,.72,.15),(.5,.85,.1)),R=((-.80,.48,.3),(-.68,.72,.15),(-.5,.85,.1)),legs=((.68,-.72,.2),(.25,-.96,.05),(-.05,-.99,.1),(-.55,-.83,0)),head=-2),
 'airWind':P(-10,-18,0,(0,.28),L=((.70,-.45,.55),(.35,.80,.5),(.2,.9,.3)),R=((-.88,.38,.3),(-.80,.60,.1),(-.8,.5,.1)),legs=((.90,-.35,.25),(-.05,-.99,.1),(.40,-.90,.15),(-.52,-.85,0)),head=2),
 'airHit':P(26,30,0,(0,.28),L=((.78,-.58,.22),(.76,-.62,.20),(.8,-.5,.2)),R=((.90,-.30,.32),(.93,-.36,.1),(.95,-.2,.1)),legs=((.66,-.72,.2),(-.30,-.95,.1),(.02,-.99,.1),(-.70,-.71,0)),head=-8),
 'throwGrab':P(12,12,0,(.24,-.03),f=(.24,0),b=(.05,0),L=((.95,.02,.3),(.96,.25,.1),(.85,.5,.1)),R=((.75,-.38,.54),(.94,.18,.28),(.85,.5,.2)),head=-6),
 'throwToss':P(-24,-26,0,(-.10,.01),f=(-.03,0),L=((.15,.92,.36),(-.45,.87,.2),(-.8,.6,.1)),R=((-.82,.48,.3),(-.92,.36,.15),(-.95,.1,.1)),head=2),
 'sp2Wind':P(-4,-4,0,(-.04,.03),L=((.72,-.50,.48),(.30,.85,.42),(.1,.95,.3)),R=((-.76,-.42,.5),(-.40,.45,.8),(-.2,.8,.5)),legs=((.86,-.10,.5),(-.15,-.98,.1),(-.06,-.99,.05),(-.12,-.99,0)),head=0),
 'sp2Swing':P(-16,-2,0,(.02,.03),L=((.72,-.30,.62),(.40,.82,.4),(.2,.9,.3)),R=((-.85,-.30,.42),(-.88,-.10,.45),(-.9,.1,.4)),legs=((.92,.06,.35),(.62,-.75,.2),(-.02,-.99,.05),(-.16,-.98,0)),head=6),
 'sp2Hit':P(-36,-2,0,(.05,.03),L=((.70,-.05,.7),(.45,.80,.4),(.2,.9,.3)),R=((-.90,-.28,.33),(-.95,-.10,.25),(-.9,.1,.3)),legs=((.98,.12,.1),(.99,.10,.05),(.06,-.99,.05),(-.16,-.98,0)),head=16),
 'sp2Rec':P(4,-2,0,(.04,-.03),f=(.10,0),L=((.86,-.36,.35),(.60,.64,.48),(.3,.9,.3)),R=((-.55,-.66,.5),(-.15,.30,.94),(.1,.6,.7)),head=0),
 'rise2Wind':P(24,0,0,(-.02,-.10),L='cheek',R='cheek',head=12),
 'rise2Swing':P(2,0,0,(.0,.0),L='cheek',R='cheek',head=-2),
 'rise2Hit':P(-34,0,0,(.04,.03),L=((.88,.02,.47),(.62,.74,.26),(.35,.92,.2)),R='cheek',head=-24),
 'rise2Rec':P(-4,0,0,(.0,.0),L=((.80,-.45,.4),(.35,.78,.5),(.1,.95,.2)),R='cheek',head=-4),
 'back2Wind':P(-14,-2,0,(-.06,.01),L=((.92,.10,.38),(.92,.30,.2),(.7,.6,.2)),R=((-.92,.10,.38),(-.92,.30,.2),(-.7,.6,.2)),head=-2),
 'back2Swing':P(18,0,0,(-.06,-.04),L=((.55,-.62,.56),(-.15,.30,.94),(-.4,.6,.6)),R=((-.50,-.62,.6),(.20,.30,.93),(.4,.6,.6)),head=10),
 'back2Hit':P(34,0,0,(.14,-.06),f=(.14,0),L=((.80,-.55,.22),(.88,-.45,.1),(.9,-.1,.1)),R=((-.76,-.55,.33),(-.88,-.42,.2),(-.9,-.2,.2)),head=-10),
 'back2Rec':P(10,0,0,(.05,-.02),f=(.06,0),L=((.86,-.42,.28),(.66,.45,.6),(.4,.8,.4)),R=((-.60,-.65,.45),(-.25,.20,.94),(0,.6,.7)),head=-2),
 'sup1Wind':P(30,2,0,(-.05,-.10),L='ear',R='ear',head=22),
 'sup1Swing':P(-8,2,0,(.02,.01),L='cheek',R='cheek',head=-8),
 'sup1Hit':P(20,2,0,(.20,-.04),f=(.22,0),b=(.04,0),L=((.90,.38,.2),(.86,.50,.1),(.6,.8,.1)),R=((-.90,.38,.2),(-.86,.50,.1),(-.6,.8,.1)),head=-24),
 'sup1Rec':P(10,2,0,(.10,-.02),f=(.14,0),L=((.86,-.36,.35),(.70,.48,.5),(.4,.85,.3)),R=((-.72,-.45,.5),(-.45,.10,.88),(-.2,.5,.8)),head=-6),
 'sup3Wind':P(26,0,0,(-.03,-.13),L='cheek',R='cheek',head=16),
 'sup3Swing':P(-10,0,0,(-.02,.0),L=((.72,-.10,.68),(.40,.80,.45),(.3,.9,.2)),R=((-.72,-.10,.68),(-.40,.80,.45),(-.3,.9,.2)),head=-8),
 'sup3Hit':P(-34,0,0,(-.02,.03),L=((.88,.42,.2),(.84,.54,.05),(.9,.4,0)),R=((-.88,.42,.2),(-.84,.54,.05),(-.9,.4,0)),head=-26),
 'sup3Rec':P(4,0,0,(.0,-.03),L=((.86,-.30,.4),(.72,.40,.55),(.5,.7,.4)),R=((-.80,-.35,.48),(-.60,.25,.76),(-.4,.6,.6)),head=-2),
}}
for who,k in K.items():
    st=dict(P(),**SA[who]); k['stance']=st
    for n,q in k.items():
        for S in 'LR':
            if q[S] is None: q[S]=st[S]
    B={'lightSwing':('lightWind','lightHit',.5),'lightRec':('lightHit','stance',.45),'lightEnd':('lightHit','stance',.85),'heavyRec':('heavyHit','stance',.5),'specRec':('specHit','stance',.5),'backRec':('backHit','stance',.55),'sweepRec':('sweepHit','crouch',.55),'hitRec':('hit','stance',.5),'guardIn':('stance','block',.5),'superFall':('superHit','superRec',.5)}
    for n,(a,b,t) in B.items(): k[n]=mix(k[a],k[b],t)
    # the arm swings down and back through the near side, not through the chest
    k['heavyRec']['R']=((.10,-.80,.60),(.35,-.25,.90),(.5,0,.8)); k['specRec']['R']=((-.05,-.80,.60),(.25,-.25,.94),(.4,-.1,.9))
    # Wail's front hand comes back clear of the robe, so the cloth cannot hang on it
    if who=='howl': k['heavyRec']['L']=((.74,-.60,.30),(.86,.10,.50),(.8,.35,.5))
    if who=='wave': k['backRec']['R']=((-.92,-.10,.35),(-.92,-.05,.3),(-.9,.0,.2)); k['superFall']['R']=((.30,-.80,.5),(.45,-.25,.85),(.5,-.2,.8)); k['lightEnd']['tw']=4
    else: k['superFall']['L']=((.35,-.60,.72),(.35,-.1,.93),(.3,.2,.9)); k['heavyRec']['R']=((.05,-.70,.71),(.25,.35,.90),(.2,.7,.6))
# pictures made in one cloth run: (picture, game frames to reach it)
CHAIN={'light':[('lightWind',5),('lightSwing',2),('lightHit',2),('lightRec',6),('lightEnd',6)],'heavy':[('heavyWind',8),('heavySwing',3),('heavyHit',3),('heavyRec',10)],'spec':[('specWind',14),('specSwing',4),('specHit',4),('specRec',10)],
 'rise':[('riseIn',6),('riseWind',10),('riseSwing',4),('riseHit',4),('riseUp',6),('riseFall',7),('riseRec',8)],'back':[('backWind',14),('backSwing',5),('backHit',5),('backRec',11)],'sweep':[('crouch',12),('sweepWind',6),('sweepSwing',4),('sweepHit',4),('sweepRec',10)],
 'low':[('crouch',8),('lowHit',5)],'super':[('superIn',10),('superWind',14),('superSwing',5),('superHit',5),('superFall',8),('superRec',10)],'def':[('def',7),('washSoak',9)],'block':[('guardIn',5),('block',6)],'hit':[('hit',4),('hitRec',10)],'down':[('hit',4),('knockdown',14)],
 'jump':[('crouch',6),('jumpUp',6),('jumpTop',10),('jumpDown',10),('land',6)],'air':[('jumpTop',8),('airWind',8),('airHit',5)],'dash':[('dash',8)],'throw':[('throwGrab',7),('throwToss',10)],
 'sp2':[('sp2Wind',14),('sp2Swing',5),('sp2Hit',4),('sp2Rec',9)],'rise2':[('rise2Wind',14),('rise2Swing',5),('rise2Hit',5),('rise2Rec',10)],'back2':[('back2Wind',10),('back2Swing',7),('back2Hit',7),('back2Rec',10)],'sup1':[('sup1Wind',14),('sup1Swing',6),('sup1Hit',5),('sup1Rec',12)],'sup3':[('sup3Wind',16),('sup3Swing',12),('sup3Hit',5),('sup3Rec',14)]}
# pictures already made in another run are only passed through
SEEN={'low':['crouch'],'sweep':[],'down':['hit'],'jump':['crouch'],'air':['jumpTop']}
# pose a run starts from, when it is not the stance
START={'air':'jumpUp','low':'stance'}
LEN={}
import os,json
_f=os.path.join(os.path.dirname(os.path.abspath(__file__)),'nwmoves_fix.json'); FIX=json.load(open(_f)) if os.path.exists(_f) else {}
tup=lambda x:tuple(tup(i) for i in x) if isinstance(x,list) else x
for who in FIX:
    for n,q in FIX[who].items(): K[who][n].update({a:tup(b) for a,b in q.items()})
def base(arm,who):
    """floor points and hip height of the stance"""
    R,A,H=tools(arm); getattr(cast2,'pose_'+who)(arm); bpy.context.view_layer.update(); B={'mid':(H('L_UpperLeg')+H('R_UpperLeg'))/2,'root':None}
    for S in 'LR': B[S+'a']=H(f'{S}_Foot'); B[S+'t']=(H(f'{S}_ToeBase')-H(f'{S}_Foot')).normalized(); B[S+'b']=H(f'{S}_ToeBase')
    return B
def make(arm,who,k,B):
    k=dict(P(),**k) if not isinstance(k,str) else K[who][k]; R,A,H=tools(arm); Pb=arm.pose.bones; Y=V((0,-1,0))
    X=[('C_Hips','X',k['lean']*k['pel']),('C_Spine','X',k['lean']*(.58-k['pel'])),('C_Chest','X',k['lean']*.24),('C_UpperChest','X',k['lean']*.18),('C_Neck','X',-k['lean']*.42),('C_Head','X',-k['lean']*.34-k['head']),
       ('C_Hips','Z',k['hips']+k['tw']*.22),('C_Spine','Z',k['tw']*.26),('C_Chest','Z',k['tw']*.28),('C_UpperChest','Z',k['tw']*.24),('C_Neck','Z',-k['tw']*.44),('C_Head','Z',-k['tw']*.40)]
    for b_ in Pb: b_.matrix_basis.identity()
    bpy.context.view_layer.update()
    getattr(cast2,'pose_'+who)(arm,X); bpy.context.view_layer.update()
    hb=Pb['J_Bip_C_Hips']; M=hb.matrix.copy(); M.translation+=B['mid']+Y*k['hp'][0]+U_*k['hp'][1]-(H('L_UpperLeg')+H('R_UpperLeg'))/2; hb.matrix=M; bpy.context.view_layer.update(); far={}
    for S,sd in(('L',1),('R',-1)):
        a=(H(f'{S}_LowerLeg')-H(f'{S}_UpperLeg')).length; c=(H(f'{S}_Foot')-H(f'{S}_LowerLeg')).length
        if k['legs']:
            t,s=(k['legs'][0:2] if S=='L' else k['legs'][2:4]); t,s=w(t),w(s); A(f'{S}_UpperLeg',f'{S}_LowerLeg',t); A(f'{S}_LowerLeg',f'{S}_Foot',s)
            # toes: flexed when the leg kicks, hanging when it trails
            f=(U_*.75+s*.45) if S=='L' and s.dot(R_)>.55 else (Y*.75+s*.75); A(f'{S}_Foot',f'{S}_ToeBase',f.normalized()); far[S]=0; continue
        st=k['f'] if S=='L' else k['b']; r_=(B[S+'b']-B[S+'a']).length; T0=B[S+'a']+Y*st[0]+U_*st[1]; fv0=mathutils.Quaternion(V((0,0,1)),math.radians(k['toe'][0 if S=='L' else 1]))@B[S+'t']; ball=T0+fv0*r_; r=(B[S+'b']-B[S+'a']).length; rx=V((1,0,0)); he=k['heel'] if S=='R' else 0
        ks=k['kn'][0 if S=='L' else 1]; ks=(.30 if who=='wave' else .10) if ks is None else ks
        for it in range(30):
            # the heel lifts round the ball of the foot until leg and ankle fit
            q=mathutils.Quaternion(rx,math.radians(he)); fv=q@fv0; t=ball-fv*r; hp=H(f'{S}_UpperLeg'); d=t-hp; l=min(d.length,(a+c)*.996); far[S]=d.length/(a+c); u=d.normalized(); hint=Y+V((sd*ks,0,0)); hint=(hint-u*hint.dot(u)).normalized()
            co=(a*a+l*l-c*c)/(2*a*l); kn=hp+u*a*co+hint*a*math.sqrt(max(0,1-co*co)); sh=(hp+u*l-kn).normalized(); fx=math.degrees(sh.angle(fv))-66
            if (fx<=27 and far[S]<=.99) or he>62: break
            he+=2.5
        A(f'{S}_UpperLeg',f'{S}_LowerLeg',kn-hp); A(f'{S}_LowerLeg',f'{S}_Foot',sh); A(f'{S}_Foot',f'{S}_ToeBase',fv)
    LEN.update(far)
    arms(arm,who,k); bpy.context.view_layer.update()
    if k['roll']:
        # the whole body turns backward in the picture plane, round the hips
        c=hb.head.copy(); T=mathutils.Matrix.Translation(c)@mathutils.Matrix.Rotation(math.radians(k['roll']),4,D_)@mathutils.Matrix.Translation(-c); hb.matrix=T@hb.matrix; bpy.context.view_layer.update()
    return far
def arms(arm,who,k):
    R,A,H=tools(arm); Pb=arm.pose.bones; hq=(Pb['J_Bip_C_Head'].matrix@Pb['J_Bip_C_Head'].bone.matrix_local.inverted()).to_quaternion()
    for S,sd in(('L',1),('R',-1)):
        a=k[S]
        for b in('UpperArm','LowerArm','Hand'): Pb[f'J_Bip_{S}_{b}'].matrix_basis.identity()
        bpy.context.view_layer.update()
        if isinstance(a,str):
            # the hand lies on the cheek or over the ear and goes where the head goes
            o=V((sd*.112,-.060,-.045)) if a=='cheek' else V((sd*.125,.000,-.005)); up=V((-sd*.10,-.12,1)) if a=='cheek' else V((-sd*.25,.15,1)); h=H('C_Head'); c_=(k.get('ck') or (None,None))[0 if S=='L' else 1]; hi=(sd*.55,-.35,-1)
            if c_: hi=c_[0]; up=V(c_[1])
            cast2.ik(arm,S,h+hq@o,hi); A(f'{S}_Hand',f'{S}_Middle1',(hq@up).normalized())
        else: A(f'{S}_UpperArm',f'{S}_LowerArm',w(a[0])); A(f'{S}_LowerArm',f'{S}_Hand',w(a[1])); A(f'{S}_Hand',f'{S}_Middle1',w(a[2]))
    sf.fix_all_hinges(arm)
    for S,sd in(('L',1),('R',-1)):
        a=k[S]; sf.untwist_forearm(arm,S)
        if not isinstance(a,str) and w(a[0]).dot(w(a[1]))>.80: sf.untwist_upper(arm,S); A(f'{S}_LowerArm',f'{S}_Hand',w(a[1])); sf.untwist_forearm(arm,S); A(f'{S}_Hand',f'{S}_Middle1',w(a[2]))
        if isinstance(a,str): want=hq@V((sd,-.1,.1)); cu=(-14,-6,-4,2)
        else:
            f=w(a[2]); want=(U_ if abs(f.dot(U_))<.75 else (-R_ if f.dot(U_)>0 else R_))+D_*.15; cu=(17,50,42) if who=='wave' else (4,14,12,4)
        for b,sh in(('LowerArm',.5),('Hand',.8)): turn(arm,S,b,want,sh)
        cast2.curl(arm,S,*cu)
def turn(arm,S,b,want,share):
    """roll the forearm, then the hand, so the back of the hand looks towards want; the forearm gives 70 degrees at most, the wrist 25"""
    R,A,H=tools(arm); f=((H(f'{S}_Middle1')-H(f'{S}_Hand')) if b=='Hand' else (H(f'{S}_Hand')-H(f'{S}_LowerArm'))).normalized(); n=(H(f'{S}_Index1')-H(f'{S}_Little1')).cross(f)*(-1 if S=='R' else 1); n=(n-f*n.dot(f)).normalized(); v=V(want); v=v-f*v.dot(f)
    if v.length<.1: return
    v.normalize(); a=math.degrees(math.atan2(f.dot(n.cross(v)),n.dot(v)))*share; m=70 if b=='LowerArm' else 25; R(f'{S}_{b}',f,max(-m,min(m,a))); bpy.context.view_layer.update()
