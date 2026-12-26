"""All pictures besides the stance and walk loops. Screen directions everywhere: (toward the rival, up, toward the viewer), metres from the fighter's spot on the floor.
h = hips (along, height), lean = body toward the rival, turn / tw = hips / chest turned (plus brings the back hand forward), L R = front / back foot (along, depth, up, heel, turn-out),
lu ll ru rl = front and back arm, st = staff or wand direction, g = how far the staff has slid forward through the hand, on = back hand holds the staff there, fly = floating shapes ahead of the palm,
kf = shapes at the front knee moved, hd = head up. Quadra: level and upright lines, square corners. Vektor: one long diagonal per hit, triangles between."""
import bpy,math,mathutils,io,contextlib
from props import R_,U_,D_
V=mathutils.Vector
w=lambda t:(R_*t[0]+U_*t[1]+D_*t[2]).normalized()
# ---------------- CONFIG ----------------
# 60ths of a second to reach a picture, by its ending; the cloth runs this many times slower
T={'Wind':8,'In':5,'Up':3,'Swing':3,'Hit':2,'Fall':5,'Rec':8,'End':7}; SLOW=3
# longest trail of hair and floating shapes, metres
LAG_MAX={'grid':{'head':.05},'constellation':{'head':.09}}; LAG_REST=.13
LINES={'light':['lightWind','lightSwing','lightHit','lightRec','lightEnd'],'heavy':['heavyWind','heavySwing','heavyHit','heavyRec'],'spec':['specWind','specSwing','specHit','specRec'],'back':['backWind','backSwing','backHit','backRec'],
'rise':['riseWind','riseUp','riseSwing','riseHit','riseFall','riseRec'],'sweep':['crouch','sweepWind','sweepSwing','sweepHit','sweepRec'],'low':['crouch','lowHit'],'super':['superIn','superWind','superSwing','superHit','superFall','superRec'],
'def':['def','washSoak'],'guard':['guardIn','block'],'hurt':['hitRec','hit','knockdown'],'dash':['dash'],'jump':['crouch','jumpUp','jumpTop','jumpDown','land'],'air':['jumpTop','airWind','airHit'],'throw':['throwGrab','throwToss'],
'sp2':['sp2Wind','sp2Swing','sp2Hit','sp2Rec'],'rise2':['rise2Wind','rise2Swing','rise2Hit','rise2Rec'],'back2':['back2Wind','back2Swing','back2Hit','back2Rec'],'sup1':['sup1Wind','sup1Swing','sup1Hit','sup1Rec'],'sup3':['sup3Wind','sup3Swing','sup3Hit','sup3Rec']}
# pictures that belong to a line of their own but also start another one are painted once
OWN={('low','crouch'),('jump','crouch'),('air','jumpTop')}
# the lowest sole is the floor point of these (the game lifts the fighter)
AIR=('jump','air','rise2Hit_grid')
# hit distance, game units from the fighter's spot (25 + the move's reach); None = the shape flies or is set down
REACH={'lightHit':87,'heavyHit':105,'lowHit':89,'sweepHit':109}
# ----------------------------------------
FWD,UP=(1,0,.05),(.02,1,0)
Q=dict(h=(0,.715),lean=9,turn=8,tw=-6,hd=0,L=(.36,-.10,0,0,8),R=(-.35,.09,0,16,22),lu=(.60,-.8,.06),ll=(.766,.16,.64),ru=(-.41,-1,.21),rl=(.75,.02,.66),st=(.276,.961,0),g=0,on=None,fly=(0,0),kf=(0,0))
X=dict(h=(0,.78),lean=16,turn=8,tw=-14,hd=0,L=(.33,-.09,0,7,8),R=(-.37,.09,0,30,26),lu=(.91,-.35,.24),ll=(.75,.36,.50),ru=(-.80,-.80,0),rl=(-.72,-.80,.05),st=(-.6,-.8,0),g=0,on=None,fly=(0,0),kf=(0,0))
q=lambda **k:dict(Q,**k); x=lambda **k:dict(X,**k)
FIST=dict(ru=(-.55,-.8,.25),rl=(.62,.45,.64))
K={'grid':{
'lightWind':q(h=(-.08,.70),lean=2,tw=14,lu=(.40,-.88,.25),ll=(.94,.08,.3),st=FWD,g=-.28,**FIST),
'lightSwing':q(h=(.05,.70),lean=8,tw=-4,L=(.44,-.10,.05,-8,8),lu=(.45,-.75,.35),ll=(.92,.15,.3),st=FWD,g=-.05,**FIST),
'lightHit':q(h=(.13,.67),lean=12,turn=14,tw=-22,L=(.48,-.10,0,0,8),lu=(.95,-.22,.10),ll=(.99,.02,.10),st=FWD,g=-.06,ru=(-.8,-.6,.2),rl=(.55,.1,.8)),
'lightRec':q(h=(.09,.69),lean=8,tw=-12,L=(.50,-.10,0,0,8),lu=(.72,-.65,.12),ll=(.85,.25,.4),st=(.7,.7,0)),
'lightEnd':q(h=(-.03,.72),lean=6,tw=-2,lu=(.45,-.86,.12),ll=(.80,.22,.6),st=(.10,1,0)),
'heavyWind':q(h=(-.15,.73),lean=-6,tw=20,L=(.28,-.10,.04,-6,8),lu=(.30,.72,.5),ll=(-.25,.95,.2),st=(-.05,1,0),g=.10,on=-.24),
'heavySwing':q(h=(.03,.70),lean=8,tw=4,L=(.46,-.10,.09,-10,8),lu=(.72,.50,.45),ll=(.55,.80,.2),st=(.72,.69,0),g=.10,on=-.24),
'heavyHit':q(h=(.23,.52),lean=18,turn=16,tw=-6,L=(.66,-.10,0,0,8),R=(-.40,.09,0,40,22),lu=(.93,-.25,.25),ll=(.97,-.15,.15),st=FWD,g=.10,on=-.26),
'heavyRec':q(h=(.14,.63),lean=10,tw=-4,L=(.64,-.10,0,0,8),R=(-.38,.09,0,30,22),lu=(.75,-.6,.2),ll=(.92,.1,.35),st=(.72,.69,0),on=-.24),
'specWind':q(h=(-.14,.66),lean=-2,tw=16,L=(.38,-.10,0,0,8),lu=(.75,-.55,.3),ll=(.95,.2,.2),st=FWD,g=-.30,on=-.58),
'specSwing':q(h=(.06,.64),lean=9,tw=2,L=(.50,-.10,.07,-10,8),lu=(.85,-.45,.25),ll=(.88,.12,.45),st=(.93,0,-.36),g=.0,on=-.48),
'specHit':q(h=(.26,.46),lean=16,turn=18,tw=-24,L=(.66,-.10,0,0,8),R=(-.36,.09,0,48,22),lu=(.98,-.12,.10),ll=(1,.02,.08),st=FWD,g=.30,ru=(-.97,.0,.2),rl=(-.98,.02,.15)),
'specRec':q(h=(.16,.60),lean=10,tw=-14,L=(.68,-.10,0,0,8),R=(-.42,.09,0,34,22),lu=(.8,-.55,.2),ll=(.92,.2,.35),st=(.70,.70,0),g=.05,ru=(-.75,-.65,.2),rl=(-.2,-.3,.9)),
'backWind':q(h=(-.13,.75),lean=-8,tw=0,L=(.30,-.10,0,0,8),lu=(.52,.80,.25),ll=(.10,.98,.1),st=FWD,g=.0,on=-.50,hd=6),
'backSwing':q(h=(.05,.70),lean=6,tw=0,L=(.46,-.10,.09,-10,8),lu=(.85,.42,.25),ll=(.75,.62,.2),st=(.90,.42,0),g=.12,on=-.34),
'backHit':q(h=(.20,.52),lean=26,turn=12,tw=4,L=(.60,-.10,0,0,8),R=(-.42,.09,0,44,22),lu=(.78,-.58,.2),ll=(.88,-.45,.15),st=FWD,g=.12,on=-.34),
'backRec':q(h=(.12,.60),lean=15,tw=0,L=(.58,-.10,0,0,8),R=(-.40,.09,0,34,22),lu=(.65,-.74,.2),ll=(.92,-.1,.35),st=(.85,.52,0),g=.05,on=-.47),
'riseWind':q(h=(.02,.46),lean=16,tw=6,L=(.36,-.10,0,0,8),R=(-.26,.09,0,46,22),lu=(.55,-.80,.2),ll=(.93,-.05,.35),st=UP,**FIST),
'riseUp':q(h=(.05,.64),lean=9,tw=-2,R=(-.24,.09,0,36,22),lu=(.80,-.30,.2),ll=(.80,.55,.2),st=UP,ru=(-.6,-.78,.2),rl=(.3,-.5,.8)),
'riseSwing':q(h=(.09,.78),lean=3,tw=-10,L=(.34,-.09,.16,10,8),R=(-.10,.08,0,38,22),lu=(.62,.70,.2),ll=(.40,.90,.1),st=UP,g=.08,ru=(-.5,-.85,.15),rl=(-.1,-.9,.4)),
'riseHit':q(h=(.12,.865),lean=-2,turn=14,tw=-16,L=(.47,-.09,.46,0,6),R=(.04,.08,0,46,20),lu=(.24,.96,.05),ll=(.10,.99,.02),st=UP,g=.20,ru=(-.22,-.97,.1),rl=(-.05,-.99,.12),hd=8),
'riseFall':q(h=(.10,.80),lean=2,tw=-10,L=(.40,-.09,.20,4,8),R=(-.02,.08,0,34,22),lu=(.62,.72,.15),ll=(.25,.96,.1),st=UP,g=.12,ru=(-.4,-.9,.15),rl=(.1,-.85,.5)),
'riseRec':q(h=(.04,.70),lean=8,tw=-6,L=(.38,-.10,0,0,8),R=(-.22,.09,0,28,22),lu=(.72,-.55,.2),ll=(.85,.45,.3),st=UP),
'crouch':q(h=(-.02,.42),lean=14,tw=-4,L=(.33,-.10,0,0,8),R=(-.24,.09,0,50,22),lu=(.60,-.78,.15),ll=(.85,.25,.45),st=(.12,.99,0),**FIST),
'sweepWind':q(h=(-.08,.40),lean=16,tw=18,L=(.30,-.10,0,0,8),R=(-.30,.09,0,54,22),lu=(.72,-.62,.3),ll=(.93,-.18,.3),st=(1,-.10,0),g=-.32,**FIST),
'sweepSwing':q(h=(.03,.39),lean=24,tw=4,L=(.42,-.10,0,0,8),R=(-.28,.09,0,54,30),lu=(.45,-.85,.3),ll=(.80,-.55,.25),st=(1,-.10,0),g=.0,ru=(-.7,-.6,.3),rl=(.1,-.3,.9)),
'sweepHit':q(h=(.13,.38),lean=34,turn=16,tw=-20,L=(.52,-.10,0,0,8),R=(-.36,.09,0,56,22),lu=(.72,-.68,.15),ll=(.80,-.60,.1),st=(1,-.10,0),g=.26,ru=(-.97,.05,.2),rl=(-.98,.05,.15)),
'sweepRec':q(h=(.06,.41),lean=20,tw=-8,L=(.46,-.10,0,0,8),R=(-.27,.09,0,52,30),lu=(.65,-.74,.15),ll=(.90,.0,.4),st=(.72,.69,0),g=.05,**FIST),
'lowHit':q(h=(.10,.41),lean=22,turn=14,tw=-22,L=(.42,-.10,0,0,8),R=(-.30,.09,0,54,22),lu=(.88,-.45,.12),ll=(.92,-.38,.1),st=(1,-.12,0),g=.02,**FIST),
'superIn':q(h=(-.03,.74),lean=3,lu=(.80,.10,.3),ll=(.45,.88,.15),st=UP,g=.02,ru=(.1,-.95,.3),rl=(.85,-.1,.5)),
'superWind':q(h=(-.05,.78),lean=-5,turn=14,tw=-4,L=(.28,-.10,0,0,8),R=(-.26,.09,0,12,22),lu=(.18,.97,.1),ll=(.02,1,.02),st=UP,g=.14,ru=(.70,-.25,.67),rl=(.98,.0,.2),hd=10),
'superSwing':q(h=(.06,.72),lean=6,tw=-2,L=(.42,-.10,.12,-6,8),lu=(.80,.55,.2),ll=(.70,.70,.1),st=UP,g=.06,ru=(-.1,-.7,.7),rl=(.1,-.5,.85)),
'superHit':q(h=(.18,.54),lean=16,turn=16,tw=-24,L=(.60,-.10,0,0,8),R=(-.44,.09,0,46,22),lu=(.88,-.45,.12),ll=(.97,-.20,.08),st=UP,g=0,ru=(-.94,-.3,.2),rl=(-.95,-.28,.15)),
'superFall':q(h=(.14,.57),lean=13,turn=12,tw=-18,L=(.60,-.10,0,0,8),R=(-.42,.09,0,40,22),lu=(.82,-.55,.12),ll=(.95,-.10,.2),st=UP,ru=(-.75,-.65,.2),rl=(-.45,-.8,.4)),
'superRec':q(h=(.09,.64),lean=10,tw=-10,L=(.56,-.10,0,0,8),R=(-.38,.09,0,28,22),lu=(.70,-.70,.12),ll=(.88,.05,.45),st=UP),
'def':q(h=(-.07,.70),lean=1,tw=2,L=(.34,-.10,0,0,8),lu=(.80,-.45,.3),ll=(.65,.70,.3),st=UP,g=-.05,on=.0-.30),
'washSoak':q(h=(-.13,.66),lean=-5,tw=6,L=(.36,-.10,0,0,8),R=(-.40,.09,0,14,22),lu=(.70,-.60,.35),ll=(.50,.80,.3),st=UP,g=-.05,on=-.30),
'guardIn':q(h=(-.04,.70),lean=5,tw=2,lu=(.62,-.75,.2),ll=(.70,.50,.5),st=(.12,.99,0),ru=(.0,-.95,.35),rl=(.60,.60,.5)),
'block':q(h=(-.09,.66),lean=0,tw=8,L=(.34,-.10,0,0,8),lu=(.60,-.72,.3),ll=(.42,.85,.35),st=UP,g=-.05,ru=(.35,-.80,.5),rl=(.30,.90,.3),hd=-4),
'hitRec':q(h=(-.11,.71),lean=-6,tw=4,lu=(.75,-.60,.15),ll=(.85,-.10,.5),st=(.42,.90,0),ru=(-.3,-.95,.2),rl=(.6,-.3,.7)),
'hit':q(h=(-.20,.73),lean=-22,tw=16,L=(.33,-.10,.05,-12,8),R=(-.36,.09,0,4,22),lu=(.85,-.25,.3),ll=(.90,-.35,.25),st=(.50,.86,0),ru=(-.5,-.80,.3),rl=(-.2,-.75,.6),hd=-16),
'knockdown':q(h=(-.06,.40),lean=-66,turn=8,tw=6,L=(.62,-.10,.52,-60,8),R=(.50,.09,.22,-40,16),lu=(-.10,.95,.3),ll=(.35,.92,.1),st=(-.75,.60,0),ru=(-.65,-.55,.5),rl=(-.85,-.1,.5),hd=-14,knee=(.35,.9,.2)),
'dash':q(h=(.17,.62),lean=24,tw=-10,L=(.56,-.10,.05,-8,8),R=(-.46,.09,0,50,22),lu=(.80,-.55,.2),ll=(.95,.1,.3),st=(.36,.93,0),ru=(-.90,-.35,.2),rl=(-.55,-.75,.3)),
'jumpUp':q(h=(.02,.92),lean=6,tw=-8,L=(.34,-.09,.46,8,8),R=(-.14,.08,.08,58,20),lu=(.70,.55,.2),ll=(.30,.94,.1),st=UP,g=.05,ru=(-.45,-.85,.2),rl=(.0,-.95,.3)),
'jumpTop':q(h=(.0,.92),lean=8,tw=-4,L=(.38,-.09,.52,6,8),R=(-.12,.08,.36,62,20),lu=(.75,-.45,.2),ll=(.85,.45,.25),st=UP,**FIST),
'jumpDown':q(h=(.0,.92),lean=4,tw=0,L=(.30,-.09,.18,14,8),R=(-.24,.08,.14,46,20),lu=(.85,-.10,.2),ll=(.75,.62,.2),st=UP,ru=(-.75,-.45,.3),rl=(-.1,.1,1)),
'land':q(h=(.03,.44),lean=20,tw=-6,L=(.35,-.10,0,0,8),R=(-.25,.09,0,48,22),lu=(.65,-.74,.15),ll=(.93,-.15,.3),st=UP,ru=(-.6,-.75,.3),rl=(.3,-.6,.75)),
'airWind':q(h=(-.02,.92),lean=-2,tw=14,L=(.36,-.09,.52,6,8),R=(-.14,.08,.34,62,20),lu=(.15,-.85,.5),ll=(.55,.65,.5),st=UP,**FIST),
'airHit':q(h=(.02,.92),lean=12,turn=14,tw=-24,L=(.44,-.09,.50,0,8),R=(-.34,.08,.22,66,20),lu=(.96,-.18,.1),ll=(.99,.02,.08),st=UP,g=-.02,ru=(-.9,-.35,.2),rl=(-.6,-.6,.5)),
'throwGrab':q(h=(.15,.66),lean=14,tw=10,L=(.50,-.10,0,0,8),R=(-.36,.09,0,34,22),lu=(.80,-.45,.3),ll=(.97,.15,.15),st=UP,ru=(.55,-.55,.6),rl=(.97,.10,.2)),
'throwToss':q(h=(-.08,.72),lean=-8,tw=26,L=(.36,-.10,0,0,8),R=(-.32,.09,0,14,22),lu=(.35,.82,.4),ll=(-.20,.96,.2),st=FWD,g=-.05,ru=(-.35,.75,.5),rl=(-.45,.85,.25)),
'sp2Wind':q(h=(-.10,.72),lean=-6,tw=12,L=(.32,-.10,0,0,8),lu=(.35,.80,.35),ll=(.10,.98,.15),st=UP,g=.10,**FIST),
'sp2Swing':q(h=(.03,.58),lean=14,tw=0,L=(.44,-.10,0,0,8),R=(-.38,.09,0,44,22),lu=(.90,-.20,.25),ll=(.95,.25,.15),st=(.80,.60,0),g=.10,ru=(-.6,-.75,.2),rl=(.2,-.5,.85)),
'sp2Hit':q(h=(.05,.34),lean=45,turn=16,tw=-20,L=(.40,-.10,0,0,8),R=(-.46,.09,0,64,18),lu=(.62,-.78,.1),ll=(.66,-.75,.05),st=(1,0,0),g=.20,ru=(-.93,.32,.2),rl=(-.95,.28,.15),hd=10),
'sp2Rec':q(h=(.05,.48),lean=22,tw=-8,L=(.42,-.10,0,0,8),R=(-.40,.09,0,52,22),lu=(.65,-.74,.15),ll=(.88,-.25,.35),st=(.85,.52,0),g=.05,**FIST),
'rise2Wind':q(h=(.0,.48),lean=15,tw=8,L=(.36,-.10,0,0,8),R=(-.26,.09,0,44,22),lu=(.40,-.90,.2),ll=(.85,.30,.4),st=UP,ru=(-.4,-.9,.25),rl=(.75,.30,.6)),
'rise2Swing':q(h=(.06,.72),lean=7,tw=0,L=(.40,-.09,.10,-6,8),R=(-.22,.08,0,44,22),lu=(.80,-.45,.25),ll=(.85,.45,.2),st=UP,ru=(.0,-.90,.45),rl=(.90,.25,.35)),
'rise2Hit':q(h=(.05,.92),lean=6,turn=14,tw=2,L=(.44,-.09,.50,0,8),R=(-.02,.08,.40,30,20),lu=(.95,-.15,.2),ll=(.99,.05,.1),st=UP,g=-.02,ru=(.70,-.40,.6),rl=(.98,.05,.2)),
'rise2Rec':q(h=(.03,.62),lean=11,tw=0,L=(.38,-.10,0,0,8),R=(-.28,.09,0,34,22),lu=(.70,-.65,.2),ll=(.85,.40,.3),st=UP,ru=(-.2,-.95,.3),rl=(.80,.25,.55)),
'back2Wind':q(h=(-.07,.76),lean=-4,tw=2,L=(.30,-.10,0,0,8),R=(-.30,.09,0,12,22),lu=(.65,.68,.3),ll=(.50,.85,.1),st=FWD,g=.10,on=-.28,hd=6),
'back2Swing':q(h=(.03,.66),lean=9,tw=2,L=(.42,-.10,0,0,8),R=(-.36,.09,0,28,22),lu=(.92,-.10,.25),ll=(.95,.20,.1),st=FWD,g=.08,on=-.28),
'back2Hit':q(h=(.10,.45),lean=24,tw=4,L=(.48,-.10,0,0,8),R=(-.38,.09,0,52,22),lu=(.75,-.62,.2),ll=(.80,-.58,.1),st=FWD,g=.10,on=-.30),
'back2Rec':q(h=(.05,.60),lean=12,tw=0,L=(.46,-.10,0,0,8),R=(-.36,.09,0,34,22),lu=(.65,-.74,.2),ll=(.90,.05,.4),st=(.80,.60,0),g=.05,on=-.47),
'sup1Wind':q(h=(-.15,.68),lean=-5,tw=8,L=(.34,-.10,0,0,8),R=(-.40,.09,0,14,22),lu=(.22,-.90,.32),ll=(.74,.58,.40),st=UP,g=-.04,on=-.22),
'sup1Swing':q(h=(.05,.66),lean=9,tw=18,L=(.48,-.10,.10,-8,8),R=(-.40,.09,0,34,22),lu=(.42,-.80,.4),ll=(.85,.30,.42),st=UP,g=-.04,on=-.20),
'sup1Hit':q(h=(.24,.48),lean=22,turn=24,tw=24,L=(.62,-.10,0,0,8),R=(-.36,.09,0,48,24),lu=(.72,-.50,.45),ll=(.93,.10,.35),st=UP,g=-.02,on=-.20),
'sup1Rec':q(h=(.14,.60),lean=12,tw=16,L=(.64,-.10,0,0,8),R=(-.42,.09,0,36,22),lu=(.45,-.80,.4),ll=(.85,.2,.48),st=UP,on=-.20),
'sup3Wind':q(h=(-.08,.78),lean=-8,turn=12,tw=2,L=(.26,-.10,0,0,8),R=(-.28,.09,0,14,22),lu=(.68,.70,.2),ll=(.38,.92,.1),st=UP,g=.08,**FIST,hd=10),
'sup3Swing':q(h=(.06,.76),lean=3,tw=22,L=(.44,-.09,.16,-6,8),R=(-.26,.08,0,48,22),lu=(.62,.55,.5),ll=(.65,.72,.3),st=(.70,.71,0),g=.18,on=-.24),
'sup3Hit':q(h=(.18,.42),lean=30,turn=18,tw=-16,L=(.62,-.10,0,0,8),R=(-.36,.09,0,54,24),lu=(.86,-.48,.12),ll=(.90,-.42,.05),st=(.03,-1,0),g=-.18,ru=(-.75,.62,.2),rl=(-.72,.68,.1)),
'sup3Rec':q(h=(.10,.60),lean=13,tw=-8,L=(.56,-.10,0,0,8),R=(-.42,.09,0,34,22),lu=(.75,-.62,.15),ll=(.92,.0,.35),st=(.45,.89,0)),
},'constellation':{
'lightWind':x(h=(-.09,.78),lean=4,tw=10,lu=(.52,-.78,.3),ll=(.50,.80,.35),fly=(.08,-.04),ru=(-.85,-.5,.1),rl=(-.6,-.8,.1),st=(-.45,-.9,0)),
'lightSwing':x(h=(.05,.77),lean=16,tw=-6,L=(.42,-.09,.06,-10,8),lu=(.75,-.55,.35),ll=(.85,.45,.2),fly=(.0,.0)),
'lightHit':x(h=(.13,.74),lean=26,turn=14,tw=-28,L=(.46,-.09,0,0,8),R=(-.40,.09,0,42,24),lu=(.95,.20,.1),ll=(.96,.26,.06),fly=(.18,.03),ru=(-.88,-.45,.1),rl=(-.9,-.42,.05),st=(-.88,-.46,0)),
'lightRec':x(h=(.08,.76),lean=20,tw=-18,L=(.46,-.09,0,0,8),R=(-.38,.09,0,36,24),lu=(.92,-.25,.2),ll=(.86,.42,.3),fly=(.05,.05)),
'lightEnd':x(h=(-.03,.785),lean=12,tw=-8,lu=(.80,-.52,.25),ll=(.68,.50,.5),fly=(-.02,.02)),
'heavyWind':x(h=(-.17,.76),lean=-12,tw=-26,L=(.30,-.09,.06,-12,8),R=(-.40,.09,0,8,26),lu=(.85,-.05,.4),ll=(.80,.55,.2),ru=(-.80,.45,.35),rl=(-.60,.78,.2),st=(-.5,.86,0)),
'heavySwing':x(h=(.05,.74),lean=12,turn=16,tw=14,L=(.48,-.09,.10,-14,8),R=(-.38,.09,0,36,24),lu=(.55,-.75,.3),ll=(.60,.60,.5),ru=(-.15,.70,.65),rl=(.24,.93,.25),st=(.35,.94,0),fly=(.14,.0)),
'heavyHit':x(h=(.29,.56),lean=32,turn=26,tw=40,L=(.66,-.09,0,0,8),R=(-.34,.09,0,52,20),lu=(-.88,-.20,.0),ll=(-.92,.05,-.05),ru=(.92,-.15,.35),rl=(.98,-.12,.15),st=(.985,-.17,0),fly=(-.10,-.05)),
'heavyRec':x(h=(.15,.68),lean=20,turn=14,tw=12,L=(.62,-.09,0,0,8),R=(-.40,.09,0,42,22),lu=(.55,-.80,.15),ll=(.78,.35,.4),ru=(.1,-.85,.5),rl=(.65,-.65,.4),st=(.60,-.80,0)),
'specWind':x(h=(-.16,.74),lean=-14,tw=20,L=(.34,-.09,.03,-10,8),R=(-.42,.09,0,8,26),lu=(.55,-.75,.3),ll=(.62,.66,.35),fly=(.04,-.04),ru=(-.75,-.65,.1),rl=(-.72,-.68,.1),st=(-.7,-.7,0)),
'specSwing':x(h=(.05,.73),lean=12,tw=-6,L=(.46,-.09,.08,-10,8),R=(-.40,.09,0,34,24),lu=(.60,-.70,.4),ll=(.85,-.30,.45),fly=(.05,-.05)),
'specHit':x(h=(.22,.66),lean=32,turn=16,tw=-32,L=(.60,-.09,0,0,8),R=(-.46,.09,0,50,22),lu=(.90,.40,.05),ll=(.88,.46,.02),fly=(.12,.08),ru=(-.86,-.50,.1),rl=(-.87,-.48,.05),st=(-.87,-.5,0)),
'specRec':x(h=(.13,.71),lean=22,tw=-20,L=(.56,-.09,0,0,8),R=(-.42,.09,0,42,24),lu=(.95,-.10,.2),ll=(.86,.40,.3),fly=(.05,.04)),
'backWind':x(h=(-.12,.79),lean=-8,tw=-6,L=(.28,-.09,0,5,8),R=(-.36,.09,0,12,26),lu=(.65,.65,.4),ll=(.35,.92,.15),fly=(-.06,.04),ru=(-.60,.60,.5),rl=(-.35,.92,.2),st=(-.25,.97,0),hd=8),
'backSwing':x(h=(.04,.76),lean=10,tw=-8,L=(.42,-.09,.08,-8,8),R=(-.38,.09,0,28,24),lu=(.90,.25,.3),ll=(.90,.40,.15),ru=(-.90,.10,.35),rl=(-.92,.30,.2),st=(-.9,.4,0)),
'backHit':x(h=(.18,.68),lean=22,turn=14,tw=-26,L=(.54,-.09,0,0,8),R=(-.44,.09,0,46,22),lu=(.97,-.10,.1),ll=(.98,.14,.08),fly=(.10,.06),ru=(-.92,.32,.15),rl=(-.90,.42,.1),st=(-.86,.5,0)),
'backRec':x(h=(.10,.73),lean=18,tw=-18,L=(.50,-.09,0,0,8),R=(-.40,.09,0,38,24),lu=(.93,-.28,.2),ll=(.84,.42,.35),ru=(-.90,-.35,.1),rl=(-.85,-.5,.1),st=(-.8,-.6,0)),
'riseWind':x(h=(-.03,.48),lean=30,tw=12,L=(.32,-.09,0,0,8),R=(-.32,.09,0,56,24),lu=(.40,-.85,.3),ll=(.60,-.45,.6),fly=(-.06,-.10),ru=(-.80,-.40,.3),rl=(-.85,-.45,.1),st=(-.85,-.5,0)),
'riseUp':x(h=(.05,.66),lean=26,tw=0,L=(.34,-.09,0,0,8),R=(-.34,.09,0,58,24),lu=(.80,-.15,.4),ll=(.85,.45,.25),ru=(-.85,-.5,.1),rl=(-.8,-.6,.05),st=(-.75,-.66,0)),
'riseSwing':x(h=(.11,.78),lean=30,turn=14,tw=-14,L=(.32,-.09,0,16,8),R=(-.42,.08,.10,68,24),lu=(.80,.52,.2),ll=(.74,.65,.1),fly=(.04,.06),ru=(-.78,-.6,.1),rl=(-.74,-.66,.05),st=(-.72,-.7,0)),
'riseHit':x(h=(.16,.86),lean=44,turn=16,tw=-30,L=(.28,-.09,0,34,8),R=(-.46,.07,.34,78,22),lu=(.71,.70,.05),ll=(.71,.71,.02),fly=(.10,.14),ru=(-.71,-.70,.08),rl=(-.71,-.71,.04),st=(-.7,-.72,0),hd=16),
'riseFall':x(h=(.11,.79),lean=28,tw=-18,L=(.30,-.09,0,14,8),R=(-.40,.08,.12,60,24),lu=(.86,.38,.2),ll=(.70,.68,.2),fly=(.02,.08)),
'riseRec':x(h=(.05,.74),lean=20,tw=-14,L=(.32,-.09,0,4,8),R=(-.36,.09,0,42,26),lu=(.92,-.15,.25),ll=(.74,.52,.4),fly=(.0,.04)),
'crouch':x(h=(-.03,.46),lean=26,tw=-10,L=(.34,-.09,0,0,8),R=(-.32,.09,0,56,26),lu=(.85,-.45,.25),ll=(.76,.45,.45),ru=(-.88,-.45,.1),rl=(-.80,-.58,.1),st=(-.75,-.66,0)),
'sweepWind':x(h=(-.10,.45),lean=20,tw=-26,L=(.32,-.09,0,0,8),R=(-.36,.09,0,54,26),lu=(.85,-.35,.35),ll=(.75,.5,.4),ru=(-.92,.10,.3),rl=(-.95,-.1,.15),st=(-.95,-.3,0)),
'sweepSwing':x(h=(.02,.43),lean=34,turn=16,tw=12,L=(.44,-.09,0,0,8),R=(-.36,.09,0,58,24),lu=(.55,-.70,.35),ll=(.65,.45,.6),ru=(-.05,-.75,.65),rl=(.35,-.75,.55),st=(.50,-.60,.6),fly=(.13,.0)),
'sweepHit':x(h=(.31,.42),lean=48,turn=28,tw=36,L=(.66,-.09,0,0,8),R=(-.38,.09,0,64,20),lu=(.35,-.92,.0),ll=(.60,.10,.6),ru=(.85,-.45,.25),rl=(.92,-.36,.1),st=(.98,-.18,0),fly=(.06,-.12),hd=20),
'sweepRec':x(h=(.06,.46),lean=30,turn=14,tw=6,L=(.48,-.09,0,0,8),R=(-.36,.09,0,58,24),lu=(.70,-.65,.2),ll=(.75,.45,.45),ru=(-.1,-.90,.4),rl=(.40,-.80,.4),st=(.50,-.86,0)),
'lowHit':x(h=(.02,.44),lean=2,turn=16,tw=-16,L=(.82,-.09,.07,-26,6),R=(-.18,.09,0,60,30),lu=(.92,-.25,.2),ll=(.86,.42,.25),ru=(-.80,-.58,.1),rl=(-.62,-.78,.1),st=(-.62,-.78,0),kf=(.34,-.16)),
'superIn':x(h=(-.05,.79),lean=6,tw=-10,lu=(.90,.0,.3),ll=(.70,.68,.2),ru=(-.90,-.1,.3),rl=(-.80,-.55,.2),st=(-.8,-.6,0)),
'superWind':x(h=(-.10,.82),lean=-10,turn=12,tw=-14,L=(.24,-.09,0,12,8),R=(-.34,.09,0,14,26),lu=(.68,.70,.2),ll=(.66,.74,.1),fly=(.0,.10),ru=(-.68,.68,.3),rl=(-.66,.74,.15),st=(-.62,.78,0),hd=12),
'superSwing':x(h=(.06,.77),lean=12,tw=-8,L=(.44,-.09,.12,-10,8),R=(-.38,.09,0,38,24),lu=(.85,.45,.25),ll=(.85,.50,.15),ru=(-.55,.45,.7),rl=(.05,.90,.4),st=(.15,.98,0)),
'superHit':x(h=(.24,.54),lean=30,turn=24,tw=14,L=(.66,-.09,0,0,8),R=(-.38,.09,0,54,20),lu=(.95,.12,.0),ll=(.95,-.10,.1),fly=(.08,-.04),ru=(.68,-.55,.5),rl=(.90,.34,.25),st=(.90,.43,0),hd=8),
'superFall':x(h=(.18,.64),lean=28,turn=18,tw=4,L=(.64,-.09,0,0,8),R=(-.46,.09,0,48,22),lu=(.90,-.30,.15),ll=(.95,.10,.2),fly=(.02,.0),ru=(.10,-.80,.6),rl=(.75,-.35,.5),st=(.75,-.66,0)),
'superRec':x(h=(.11,.71),lean=20,tw=-8,L=(.58,-.09,0,0,8),R=(-.42,.09,0,40,24),lu=(.90,-.38,.2),ll=(.80,.42,.4),ru=(-.45,-.88,.2),rl=(-.1,-.9,.35),st=(-.1,-.99,0)),
'def':x(h=(-.08,.77),lean=2,tw=10,L=(.32,-.09,0,4,8),lu=(.92,.05,.25),ll=(.70,.70,.15),fly=(.02,.05),ru=(-.35,.55,.75),rl=(.10,.95,.3),st=(.35,.94,0)),
'washSoak':x(h=(-.15,.74),lean=-8,tw=18,L=(.34,-.09,0,0,8),R=(-.42,.09,0,14,26),lu=(.75,.15,.5),ll=(.45,.85,.25),fly=(-.05,.02),ru=(-.35,.55,.75),rl=(.0,.96,.28),st=(.60,.80,0)),
'guardIn':x(h=(-.05,.77),lean=9,tw=0,lu=(.80,-.50,.3),ll=(.60,.68,.4),fly=(-.04,.0),ru=(-.35,-.85,.35),rl=(.10,-.45,.85),st=(.30,-.9,.3)),
'block':x(h=(-.10,.74),lean=2,tw=12,L=(.32,-.09,0,4,8),lu=(.62,-.60,.45),ll=(.35,.88,.3),fly=(-.05,-.02),ru=(.25,-.70,.65),rl=(.60,.75,.25),st=(.65,.76,0),hd=-4),
'hitRec':x(h=(-.12,.77),lean=2,tw=0,lu=(.85,-.45,.25),ll=(.85,.05,.5),ru=(-.80,-.55,.2),rl=(-.70,-.65,.2)),
'hit':x(h=(-.21,.78),lean=-22,tw=14,L=(.32,-.09,.06,-16,8),R=(-.40,.09,0,4,26),lu=(.90,.10,.3),ll=(.93,.30,.15),fly=(.08,.08),ru=(-.80,-.45,.3),rl=(-.88,-.30,.2),st=(-.9,-.4,0),hd=-18),
'knockdown':x(h=(-.06,.42),lean=-66,turn=8,tw=8,L=(.66,-.09,.56,-60,8),R=(.52,.09,.20,-40,16),lu=(.05,.95,.3),ll=(.20,.95,.2),fly=(.05,.10),ru=(-.80,-.25,.5),rl=(-.90,.15,.4),st=(-.8,.6,0),hd=-14,knee=(.35,.9,.2)),
'dash':x(h=(.18,.66),lean=36,tw=-16,L=(.58,-.09,.05,-8,8),R=(-.50,.09,0,58,24),lu=(.88,-.45,.2),ll=(.95,.20,.2),fly=(-.02,-.02),ru=(-.92,-.05,.2),rl=(-.95,.0,.1),st=(-.96,.1,0)),
'jumpUp':x(h=(.02,.94),lean=18,tw=-14,L=(.34,-.09,.42,10,8),R=(-.32,.08,.12,72,24),lu=(.80,.52,.2),ll=(.70,.70,.1),fly=(.0,-.02),ru=(-.80,-.55,.1),rl=(-.75,-.65,.05),st=(-.7,-.7,0)),
'jumpTop':x(h=(.0,.94),lean=22,tw=-10,L=(.42,-.09,.48,4,8),R=(-.34,.08,.38,74,24),lu=(.92,-.15,.25),ll=(.80,.52,.3),ru=(-.92,-.10,.2),rl=(-.85,-.5,.1),st=(-.8,-.6,0)),
'jumpDown':x(h=(.0,.94),lean=10,tw=-6,L=(.34,-.09,.18,16,8),R=(-.34,.08,.16,56,24),lu=(.92,.20,.25),ll=(.85,.50,.15),fly=(.0,.08),ru=(-.85,.35,.3),rl=(-.90,.35,.15),st=(-.88,.46,0)),
'land':x(h=(.02,.47),lean=32,tw=-10,L=(.36,-.09,0,0,8),R=(-.34,.09,0,56,26),lu=(.80,-.55,.2),ll=(.92,.05,.35),fly=(.0,-.06),ru=(-.90,-.10,.2),rl=(-.92,.05,.2),st=(-.95,.2,0)),
'airWind':x(h=(-.02,.94),lean=-4,tw=16,L=(.40,-.09,.48,4,8),R=(-.36,.08,.36,74,24),lu=(.60,-.62,.35),ll=(.48,.80,.35),fly=(.08,-.02),ru=(-.85,-.35,.2),rl=(-.8,-.55,.1),st=(-.75,-.66,0)),
'airHit':x(h=(.02,.94),lean=30,turn=14,tw=-28,L=(.34,-.09,.42,14,8),R=(-.52,.08,.26,78,24),lu=(.94,-.32,.08),ll=(.93,-.35,.04),fly=(.02,-.04),ru=(-.90,.38,.1),rl=(-.90,.42,.05),st=(-.9,.42,0)),
'throwGrab':x(h=(.16,.72),lean=24,turn=16,tw=10,L=(.50,-.09,0,0,8),R=(-.40,.09,0,42,24),lu=(.92,-.10,.2),ll=(.97,.18,.1),fly=(.03,.0),ru=(.62,-.45,.6),rl=(.95,-.15,.2),st=(.85,-.52,0)),
'throwToss':x(h=(-.12,.77),lean=-14,tw=24,L=(.34,-.09,0,0,8),R=(-.38,.09,0,10,26),lu=(.35,.80,.45),ll=(-.10,.98,.15),fly=(-.10,.10),ru=(-.75,.45,.4),rl=(-.80,.58,.15),st=(-.8,.6,0),hd=8),
'sp2Wind':x(h=(-.14,.70),lean=2,tw=16,L=(.34,-.09,0,0,8),R=(-.40,.09,0,18,26),lu=(.60,-.72,.3),ll=(.84,-.08,.45),fly=(-.02,-.08),ru=(-.80,-.55,.1),rl=(-.6,-.78,.1),st=(-.5,-.86,0)),
'sp2Swing':x(h=(.03,.70),lean=16,tw=2,L=(.44,-.09,.05,-8,8),R=(-.40,.09,0,36,24),lu=(.50,-.60,.62),ll=(.62,-.15,.77),fly=(.05,-.05)),
'sp2Hit':x(h=(.17,.67),lean=26,turn=14,tw=-26,L=(.54,-.09,0,0,8),R=(-.44,.09,0,46,24),lu=(.97,-.10,.15),ll=(.99,.05,.08),fly=(.16,-.03),ru=(-.90,.05,.15),rl=(-.86,.40,.1),st=(-.8,.6,0)),
'sp2Rec':x(h=(.09,.73),lean=16,tw=-16,L=(.50,-.09,0,0,8),R=(-.40,.09,0,34,24),lu=(.92,.10,.25),ll=(.95,.28,.1),fly=(-.03,.10),ru=(-.88,-.3,.15),rl=(-.8,-.55,.1),st=(-.75,-.66,0)),
'rise2Wind':x(h=(.0,.47),lean=26,tw=14,L=(.34,-.09,0,0,8),R=(-.30,.09,0,56,24),lu=(.75,-.55,.35),ll=(.65,.60,.45),ru=(-.50,-.80,.35),rl=(.05,-.85,.5),st=(.30,-.95,0)),
'rise2Swing':x(h=(.08,.68),lean=18,turn=18,tw=18,L=(.36,-.09,0,0,8),R=(-.32,.09,0,56,24),lu=(.55,-.75,.2),ll=(.70,.20,.5),ru=(.45,-.45,.75),rl=(.55,.75,.35),st=(.40,.92,0)),
'rise2Hit':x(h=(.12,.87),lean=12,turn=24,tw=30,L=(.30,-.09,0,36,8),R=(-.36,.08,.06,78,20),lu=(-.30,-.88,.0),ll=(-.45,-.85,-.05),fly=(-.12,-.04),ru=(.45,.85,.2),rl=(.38,.92,.08),st=(.34,.94,0),hd=16),
'rise2Rec':x(h=(.06,.76),lean=16,turn=14,tw=8,L=(.34,-.09,0,4,8),R=(-.36,.09,0,40,24),lu=(.70,-.68,.2),ll=(.78,.35,.45),ru=(.05,-.60,.75),rl=(.50,.60,.55),st=(.45,.89,0)),
'back2Wind':x(h=(-.06,.83),lean=-4,turn=12,tw=-10,L=(.22,-.09,0,14,8),R=(-.32,.09,0,20,26),lu=(.42,.90,.1),ll=(.38,.92,.04),fly=(-.02,.10),ru=(-.72,-.68,.1),rl=(-.70,-.70,.05),st=(-.7,-.7,0),hd=14),
'back2Swing':x(h=(.06,.78),lean=14,tw=-14,L=(.42,-.09,.08,-8,8),R=(-.38,.09,0,36,24),lu=(.80,.58,.15),ll=(.84,.52,.1),fly=(.04,.06),ru=(-.88,-.3,.1),rl=(-.9,-.35,.1),st=(-.9,-.4,0)),
'back2Hit':x(h=(.18,.63),lean=34,turn=16,tw=-28,L=(.58,-.09,0,0,8),R=(-.46,.09,0,52,22),lu=(.86,-.48,.1),ll=(.84,-.54,.05),fly=(.08,-.08),ru=(-.84,.52,.1),rl=(-.82,.57,.05),st=(-.82,.57,0)),
'back2Rec':x(h=(.11,.71),lean=22,tw=-18,L=(.54,-.09,0,0,8),R=(-.42,.09,0,42,24),lu=(.92,-.32,.2),ll=(.90,.25,.3),ru=(-.90,-.2,.15),rl=(-.85,-.45,.1),st=(-.8,-.6,0)),
'sup1Wind':x(h=(-.17,.72),lean=-8,turn=4,tw=-22,L=(.36,-.09,0,0,8),R=(-.44,.09,0,10,26),lu=(.92,.10,.3),ll=(.90,.38,.2),ru=(-.72,-.62,.35),rl=(.30,.45,.8),st=(.97,-.05,.2)),
'sup1Swing':x(h=(.06,.68),lean=16,turn=18,tw=16,L=(.54,-.09,.09,-10,8),R=(-.44,.09,0,40,24),lu=(.50,-.70,.35),ll=(.60,.45,.6),ru=(.35,-.62,.68),rl=(.82,.35,.45),st=(.96,.26,0),fly=(.02,-.30)),
'sup1Hit':x(h=(.30,.46),lean=30,turn=30,tw=42,L=(.68,-.09,0,0,8),R=(-.40,.08,0,60,20),lu=(-.86,-.36,.0),ll=(-.88,-.42,-.05),fly=(-.10,-.06),ru=(.97,.05,.2),rl=(.99,.10,.08),st=(.99,.10,0)),
'sup1Rec':x(h=(.18,.64),lean=24,turn=16,tw=14,L=(.70,-.09,0,0,8),R=(-.46,.09,0,46,22),lu=(.45,-.82,.15),ll=(.75,.25,.5),ru=(.15,-.80,.55),rl=(.78,-.30,.45),st=(.86,-.5,0)),
'sup3Wind':x(h=(-.04,.84),lean=0,turn=6,tw=-12,L=(.24,-.09,0,10,8),R=(-.28,.09,0,16,26),lu=(.88,.45,.15),ll=(.86,.50,.08),fly=(.04,.06),ru=(-.88,.42,.2),rl=(-.87,.48,.1),st=(-.86,.5,0),hd=8),
'sup3Swing':x(h=(.0,.86),lean=2,turn=8,tw=-4,L=(.26,-.09,0,18,8),R=(-.26,.09,0,26,26),lu=(.55,.80,.2),ll=(.20,.96,.2),fly=(-.06,.12),ru=(-.55,.75,.35),rl=(-.15,.96,.2),st=(.05,1,0),hd=14),
'sup3Hit':x(h=(.10,.66),lean=30,turn=22,tw=10,L=(.48,-.09,0,0,8),R=(-.44,.09,0,50,22),lu=(.86,-.40,.05),ll=(.92,-.20,.3),fly=(.04,-.05),ru=(.52,-.60,.6),rl=(.90,.0,.4),st=(.88,.47,0)),
'sup3Rec':x(h=(.06,.74),lean=20,tw=-6,L=(.46,-.09,0,0,8),R=(-.40,.09,0,38,24),lu=(.88,-.42,.2),ll=(.80,.38,.45),ru=(-.40,-.90,.2),rl=(.0,-.85,.5),st=(.0,-1,0)),
}}
# what the integrator still calls by an older name
COPY={'superHit2':'superHit'}
B_=lambda n:'J_Bip_'+n
# where the back elbow may point when that hand holds the staff
POLES=[-U_*.8+D_*.5-R_*.2,-U_*.4+D_*.9,D_*.9-R_*.4,-U_*1.,-U_*.8-R_*.8,U_*.4+D_*.9,-R_*1.+D_*.2]
def fist(P,S): return (P[B_(S+'_Middle1')].head+P[B_(S+'_Middle2')].head+P[B_(S+'_Middle3')].head+P[B_(S+'_Middle3')].tail)/4
def arm2(sf,arm,S,target,pole):
    P=arm.pose.bones; A=P[B_(S+'_UpperArm')].head.copy(); l1=(arm.data.bones[B_(S+'_LowerArm')].head_local-arm.data.bones[B_(S+'_UpperArm')].head_local).length; l2=(arm.data.bones[B_(S+'_Hand')].head_local-arm.data.bones[B_(S+'_LowerArm')].head_local).length
    v=target-A; L=min(v.length,(l1+l2)*.995); short=max(0,v.length-L); n=v.normalized(); e=(l1*l1-l2*l2+L*L)/(2*L); y=math.sqrt(max(0,l1*l1-e*e)); k=(pole-n*pole.dot(n)).normalized(); j=A+n*e+k*y
    sf._aim(arm,B_(S+'_UpperArm'),B_(S+'_LowerArm'),(j-A).normalized()); sf._aim(arm,B_(S+'_LowerArm'),B_(S+'_Hand'),(A+n*L-j).normalized()); return short
def pose(sf,arm,fid,name,k=None,nudge=True):
    """sets the pose; returns (problems, notes)"""
    import pose_check as pc
    k=dict(k or K[fid][name]); P=arm.pose.bones; B=arm.data.bones; up=lambda:bpy.context.view_layer.update(); R=lambda n,ax,d:sf.rot_world(arm,B_(n),ax,d) if abs(d)>1e-4 else None
    ex={'L':0,'R':0}; back={'L':0,'R':0}; yw={'L':0,'R':0}; pelv=0; pole=0; best=None; drop=0; mixd={'L':0,'R':0}; note=[]; NEU={'L':(.70,-.70,.15),'R':(-.15,-.95,.3)}; fy=math.atan2(R_.x,-R_.y); air=name.startswith(AIR) or name+'_'+fid in AIR or name=='knockdown'
    for it in range(40):
        for b in P: b.matrix_basis.identity()
        up(); H=P[B_('C_Hips')]; o=(P[B_('L_UpperLeg')].head+P[B_('R_UpperLeg')].head)/2; H.matrix=mathutils.Matrix.Translation(R_*k['h'][0]+U_*(k['h'][1]-drop)-o)@H.matrix; up()
        ln=k['lean']; R('C_Hips','Z',k['turn']); big=abs(ln)>50
        for n,s in(('C_Hips',.86 if big else .42-pelv),('C_Spine',.05 if big else .22+pelv*.5),('C_Chest',.05 if big else .20+pelv*.5),('C_UpperChest',.04 if big else .16)): R(n,D_,-ln*s)
        for n,s in(('C_Spine',.33),('C_Chest',.37),('C_UpperChest',.30)): R(n,'Z',k['tw']*s)
        face=-(k['tw']*.85+k['turn']-10)
        for n,s in(('C_Neck',.45),('C_Head',.5)): R(n,'Z',face*s); R(n,D_,(0 if big else ln*.40)+k['hd']*.5)
        up(); over=0
        for S in'LR':
            r,d,z,pit,yaw=k[S]; pit+=ex[S]; r+=back[S]; yaw+=yw[S]; f0,t0=B[B_(S+'_Foot')].head_local,B[B_(S+'_ToeBase')].head_local; rz=mathutils.Matrix.Rotation(fy-math.radians(yaw),3,'Z'); rot=rz@mathutils.Matrix.Rotation(math.radians(pit),3,'X')
            ball=R_*r+D_*d+U_*(t0.z+z); a=ball-rot@(t0-f0); hip=P[B_(S+'_UpperLeg')].head.copy(); l1=(B[B_(S+'_LowerLeg')].head_local-B[B_(S+'_UpperLeg')].head_local).length; l2=(f0-B[B_(S+'_LowerLeg')].head_local).length
            v=a-hip; L=v.length; mx=(l1+l2)*.996; over=max(over,L-mx) if not(air or z>.03) else over; L=min(L,mx); n=v.normalized(); kd=w(k['knee']) if 'knee' in k else rz@V((0,-1,0)); kd=(kd-n*kd.dot(n)).normalized()
            e=(l1*l1-l2*l2+L*L)/(2*L); y=math.sqrt(max(0,l1*l1-e*e)); kn=hip+n*e+kd*y; sf._aim(arm,B_(S+'_UpperLeg'),B_(S+'_LowerLeg'),(kn-hip).normalized()); sf._aim(arm,B_(S+'_LowerLeg'),B_(S+'_Foot'),(hip+n*L-kn).normalized()); k['_'+S]=(rot,rz@mathutils.Matrix.Rotation(math.radians(pit*(.25 if z<.03 else 1)),3,'X'))
        dirs={}
        for S,u,l in(('L','lu','ll'),('R','ru','rl')):
            m=mixd[S]; du=w(k[u]).lerp(w(NEU[S]),m).normalized(); dl=w(k[l]); dirs[S]=(du,dl); sf._aim(arm,B_(S+'_UpperArm'),B_(S+'_LowerArm'),du); sf._aim(arm,B_(S+'_LowerArm'),B_(S+'_Hand'),dl); sf._aim(arm,B_(S+'_Hand'),B_(S+'_Middle1'),dl)
        ax=w(k['st'])
        def hinges():
            with contextlib.redirect_stdout(io.StringIO()): sf.fix_all_hinges(arm)
            for S in'LR':
                sf.untwist_forearm(arm,S)
                if w(k['lu' if S=='L' else 'ru']).dot(w(k['ll' if S=='L' else 'rl']))>.86: sf.untwist_upper(arm,S); sf.untwist_forearm(arm,S)
        hinges()
        def hold(S,ax):
            # the fist turns so the stick runs through it; along a straight arm the wrist drops a little
            up(); f=(P[B_(S+'_Hand')].head-P[B_(S+'_LowerArm')].head).normalized(); c=f.dot(ax)
            if abs(c)>.80: p=(-U_-f*(-U_).dot(f)).normalized(); f2=(f*math.cos(math.radians(24))+p*math.sin(math.radians(24))).normalized(); sf._aim(arm,B_(S+'_Hand'),B_(S+'_Middle1'),f2)
            for b,share in((S+'_LowerArm',.55),(S+'_Hand',1)):
                up(); kx=P[B_(S+'_Index1')].head-P[B_(S+'_Little1')].head; fh=(P[B_(S+'_Middle1')].head-P[B_(S+'_Hand')].head).normalized(); fx=f if b.endswith('Arm') else fh; kx=(kx-fx*kx.dot(fx)).normalized(); wv=ax-fx*ax.dot(fx)
                if wv.length<.15: continue
                wv.normalize(); a=math.degrees(math.atan2(fx.dot(kx.cross(wv)),kx.dot(wv))); a=a-180 if a>95 else a+180 if a<-95 else a; R(b,fx,max(-75,min(75,a))*share)
        with contextlib.redirect_stdout(io.StringIO()):
            hold('L' if fid=='grid' else 'R',ax); sf.grip(arm,'R'); fid=='grid' and sf.grip(arm,'L')
        up()
        if k['on'] is not None:
            c=fist(P,'L'); short=0
            for _ in range(3): off=fist(P,'R')-P[B_('R_Hand')].head; short=arm2(sf,arm,'R',c+ax*(k['g']+k['on'])-off,POLES[pole]); up(); f=(P[B_('R_Hand')].head-P[B_('R_LowerArm')].head).normalized(); sf._aim(arm,B_('R_Hand'),B_('R_Middle1'),f); up()
            with contextlib.redirect_stdout(io.StringIO()): sf.fix_all_hinges(arm); sf.untwist_forearm(arm,'R'); hold('R',ax); sf.grip(arm,'R')
            up(); k['_miss']=((fist(P,'R')-c)-ax*(k['g']+k['on'])).length
        for S in'LR':
            for n,m in((S+'_Foot',k['_'+S][0]),(S+'_ToeBase',k['_'+S][1])): p=P[B_(n)]; p.matrix=mathutils.Matrix.Translation(p.head.copy())@(m@B[B_(n)].matrix_local.to_3x3()).to_4x4(); up()
        j=pc.judge(pc.measure(arm)); bad=False
        for t in j:
            if 'ankle_flex' in t and ex[t[0]]<40: v=float(t.split('ankle_flex')[1].split()[0]); ex[t[0]]+=(v-27 if v>0 else v+47); bad=True
            if ('shoulder' in t or 'elbow' in t) and nudge and mixd[t[0]]<.6 and not(t[0]=='R' and k['on'] is not None): mixd[t[0]]+=.06; bad=True
            if 'hip_flex -' in t and pelv<.42: pelv+=.07; bad=True
            elif 'hip_flex -' in t and abs(back[t[0]])<.16: back[t[0]]+=.02; bad=True
            if 'ankle_side' in t and yw[t[0]]<20: yw[t[0]]+=4; bad=True
            if t[0]=='R' and ('shoulder' in t or 'elbow' in t) and k['on'] is not None and pole<len(POLES)-1: pole+=1; bad=True
        if over>.001 and drop<.2: drop+=over*.8+.002; bad=True
        if not bad: break
    if drop>.03: note.append(f'hips {drop*100:.0f}cm lower')
    for S in'LR':
        if mixd[S]>.12: note.append(f'{S} arm moved {mixd[S]:.2f}')
        if ex[S]>12: note.append(f'{S} heel +{ex[S]:.0f}')
    if abs(back['R'])>.03: note.append('back foot %.0fcm in'%(back['R']*100))
    if k.get('_miss',0)>.03: note.append('back hand %.0fcm off the staff'%(k['_miss']*100))
    return j,note
def props(fid,name,P=None):
    """hands the picture's staff, wand and floating shapes to gv_props"""
    import gv_props as gp,gv_poses; k=K[fid].get(name) or (Q if fid=='grid' else X); gv_poses.STAFF=w(k['st']); gp.GRIP=k['g']; gp.WAND=w(k['st']); gp.FLY=k['fly']; gp.KF=k['kf']
def tip(fid,name,arm):
    """furthest point of weapon or hand toward the rival, game units from the fighter's spot, and its height"""
    P=arm.pose.bones; k=K[fid][name]; q=1/1.72*1600*.1442/1.818; ax=w(k['st']); pts=[('hand',fist(P,'L')),('back hand',fist(P,'R'))]
    if fid=='grid': pts.append(('staff',max((fist(P,'L')+ax*(.50+k['g']),fist(P,'L')-ax*(.52-k['g'])),key=lambda p:p.dot(R_))))
    else: pts+=[('wand',fist(P,'R')+ax*.38),('shapes',P[B_('L_Middle1')].head+R_*(.155+k['fly'][0])+U_*(.13+k['fly'][1])),('knee shapes',P[B_('L_LowerLeg')].head+R_*(.36+k['kf'][0])+U_*k['kf'][1])]
    n,p=max(pts,key=lambda t:t[1].dot(R_)); return n,p.dot(R_)*q,p.z*q
def run(sf,arm,fid,line):
    """poses of a line, stance first: names, basis matrices, trackers"""
    import gv_motion as mo
    with contextlib.redirect_stdout(io.StringIO()): S,tr=mo.poses(sf,arm,fid,'idle')
    N=['stance']+LINES[line]; P_=[S[0]]; T_=[tr[0]]
    for n in N[1:]:
        j,note=pose(sf,arm,fid,n); P=arm.pose.bones; g=lambda b:P[B_(b)].head.copy(); t=tip(fid,n,arm); print('GATE',fid,n,'joints',j or 'PASS','|'.join(note),'| tip %s %.0f at %.0f%s'%(*t,'' if n not in REACH else ' want %d'%REACH[n]))
        P_.append({b.name:b.matrix_basis.copy() for b in P}); T_.append({a:g(b) for a,b in(('head','C_Head'),('hand','L_Hand'),('knee','L_LowerLeg'),('back','C_UpperChest'),('wand','R_Hand'))})
    return N,P_,T_
due=lambda n:next((v for e,v in T.items() if n.endswith(e)),6)
def lag(fid,N,tr,i):
    """damped springs run at real speed along the line up to picture i"""
    import gv_motion as mo
    k,c=mo.SPRING[fid]; o={}; hold=lambda n:10 if n.endswith('Wind') else 5 if n.endswith('Hit') else 0
    for q in tr[0]:
        p=tr[0][q].copy(); v=V()
        for j in range(1,i+1):
            a,b=tr[j-1][q],tr[j][q]
            for s in range(hold(N[j-1])*4): v+=((a-p)*k-v*c)/240; p+=v/240
            m=due(N[j])*4
            for s in range(m): z=a.lerp(b,(s+1)/m); v+=((z-p)*k-v*c)/240; p+=v/240
        d=p-tr[i][q]; mx=LAG_MAX[fid].get(q,LAG_REST); d=d*(min(1,mx/d.length) if d.length>0 else 1)
        # hair never blows across the face
        if q=='head': f=d.dot(R_); d-=R_*max(0,f-.015); d-=D_*max(0,d.dot(D_)-.01)
        o[q]=d
    return o
def key(arm,N,P,start,settle):
    """rest at 1, stance held until the cloth is still, then the line in slow motion; frame of every picture"""
    import gv_motion as mo
    last={}; F=[start+settle]
    def put(m,f):
        for b in arm.pose.bones:
            l,r,_=m[b.name].decompose(); b.rotation_mode='QUATERNION'
            if b.name in last and last[b.name].dot(r)<0: r=-r
            last[b.name]=r; b.location=l; b.rotation_quaternion=r; b.keyframe_insert('location',frame=f); b.keyframe_insert('rotation_quaternion',frame=f)
    put({b.name:mathutils.Matrix() for b in arm.pose.bones},1); put(P[0],start); put(P[0],F[0])
    for n,p in zip(N[1:],P[1:]): F.append(F[-1]+max(4,round(due(n)/60*mo.SIM_FPS*SLOW))); put(p,F[-1])
    return F
