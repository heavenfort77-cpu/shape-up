"""Knockout (koFloor) and win poses for the six fighters after Nocturne. Directions are (up, forward, outward) in the body's own frame.
koFloor lies on the back: the floor is behind the body; the finished picture is turned 90 degrees counter-clockwise.
head = (nod, turn to the viewer, roll); lean / twist / side = spine degrees; want = way the thing in the fist points; curl = finger bend per joint;
reach = wrist put on a point next to the head (up, forward, outward, metres) with the elbow towards a hint; plant = both soles made level."""
D = {
 # Quadra: falls like a ruled line, one arm stretched on past the head, legs straight. Wins with a square: staff planted, elbow at a right angle
 ('grid','koFloor'): dict(lean=0, head=(-4,30,0), curl={'L':(16,28,20),'R':(20,34,26)},
   L_arm=((.86,-.02,.50),(.985,-.05,.15)), R_arm=((-.93,-.12,.36),(-.99,-.02,.14)), L_leg=((-.99,.10,.09),(-.99,-.10,.06)), R_leg=((-.99,.03,.14),(-.995,-.06,.10)), L_foot=16, R_foot=24),
 ('grid','win'): dict(lean=-2, twist=12, head=(-4,10,0), want={'L':(1,0,0)}, fist='L', curl={'R':(-2,3,3)}, plant='LR',
   L_arm=((-.42,.86,.28),(.02,.99,.10)), R_arm=((-.037,-.567,.861),(.977,.149,.082)), L_leg=((-.95,.28,.13),(-.99,-.02,.12)), R_leg=((-.96,-.14,.18),(-.93,-.30,.17))),
 # Vektor: a heap of triangles: knees up as one peak, arms in a V. Wins as a star: every limb a ray
 ('constellation','koFloor'): dict(lean=-3, head=(-12,36,-8), curl={'L':(14,26,20),'R':(14,30,22)},
   L_arm=((.66,-.06,.75),(.80,-.06,.60)), R_arm=((.10,-.10,.99),(.90,-.04,.40)), L_leg=((-.50,.85,.12),(-.58,-.81,.04)), R_leg=((-.74,.52,.42),(-.74,-.66,-.12)), L_foot=24, R_foot=22),
 ('constellation','win'): dict(lean=-6, twist=16, head=(-10,8,-6), want={'R':(.45,.9,0)}, fist='R', curl={'L':(-4,6,6)}, plant='LR',
   L_arm=((.30,.90,.30),(.42,.90,.10)), L_hand=0, R_arm=((.636,-.471,.618),(.818,-.316,.45)), L_leg=((-.84,.52,.16),(-.96,.22,.15)), R_leg=((-.877,-.386,.264),(-.834,-.525,.244))),
 # Gilda: a sleeper on gold: back of one hand by the brow, the other on the breast. Wins as a column carrying the gold disc like a sun
 ('mosaic','koFloor'): dict(lean=2, head=(6,34,8), curl={'L':(12,22,16),'R':(8,16,12)},
   L_arm=((.45,.45,.77),(.42,.32,-.85)), R_arm=((-.86,.02,.50),(.18,.64,-.74)), L_leg=((-.99,.12,.05),(-.99,-.10,.02)), R_leg=((-.93,.36,.06),(-.96,-.26,.02)), L_foot=26, R_foot=28),
 ('mosaic','win'): dict(lean=-7, side=5, head=(-9,6,-7), curl={'L':(6,14,10),'R':(6,14,10)}, plant='LR',
   L_arm=((.45,.75,.48),(.97,.10,.05)), R_arm=((.489,-.388,.80),(.976,.008,.239)), L_leg=((-.94,.32,.10),(-.99,-.12,.02)), R_leg=((-.99,-.08,.10),(-.98,-.18,.04))),
 # Pointelle: a faint: one arm over the head, one on the skirt, the hoop skirt stands up by itself. Wins with a curtsey under the raised parasol
 ('dot','koFloor'): dict(lean=-2, head=(-8,34,-6), curl={'L':(12,22,18),'R':(14,28,20)},
   L_arm=((-.72,.12,.68),(-.30,.62,-.72)), R_arm=((.45,-.10,.89),(.93,-.04,-.36)), L_leg=((-.98,.14,.10),(-.99,-.10,.06)), R_leg=((-.98,.05,.16),(-.99,-.04,.12)), L_foot=26, R_foot=26),
 ('dot','win'): dict(lean=8, twist=14, side=-4, head=(6,12,-9), want={'R':(.95,-.25,0)}, fist='R', curl={'L':(16,30,20)}, plant='LR',
   L_arm=((-.66,.40,.63),(-.34,.88,.32)), R_arm=((.563,.113,.822),(.898,.232,.314)), L_leg=((-.84,.52,.10),(-.93,-.36,.04)), R_leg=((-.95,.223,.154),(-.896,-.413,.125))),
 # Namiko: washed ashore: arms and knees all carried one way. Wins with a kabuki mie: knee up, one palm forward, one claw high under the wave
 ('wave','koFloor'): dict(lean=-6, twist=10, hips=(0,-14,0), head=(-14,30,-12), curl={'L':(14,34,28),'R':(14,30,24)},
   L_arm=((.721,-.008,.68),(.991,-.004,.103)), R_arm=((.62,-.12,.77),(.95,-.02,.24)), L_leg=((-.66,.70,-.18),(-.62,-.76,-.10)), R_leg=((-.72,.40,.56),(-.60,-.62,-.44)), L_foot=20, R_foot=20),
 ('wave','win'): dict(lean=-3, twist=20, head=(-2,14,-12), curl={'L':(-6,8,8),'R':(18,50,42)}, plant='R',
   L_arm=((-.18,.93,.32),(.12,.98,.10)), L_palm=(.80,.60,0), R_arm=((.66,-.34,.67),(.90,.20,.10)), L_leg=((-.02,.97,.22),(-.97,.16,.02)), L_foot=-4, R_leg=((-.994,-.021,.168),(-.985,-.168,.097))),
 # Wail: the hands never leave the face, body bent like the bands. Wins by letting the cry go: chest open, both arms wide
 ('howl','koFloor'): dict(lean=6, side=-10, head=(2,34,-10), curl={'L':(-8,0,0),'R':(-12,-4,-2)}, reach={'L':((-.075,.055,.115),(-.5,.5,.8)),'R':((-.075,.055,.115),(-.5,.35,.8))},
   L_arm=((-.5,.5,.7),(.7,.2,-.6)), R_arm=((-.5,.5,.7),(.7,.2,-.6)), L_leg=((-.72,.66,.10),(-.66,-.75,.02)), R_leg=((-.94,.30,.14),(-.90,-.42,.02)), L_foot=24, R_foot=26),
 ('howl','win'): dict(lean=-15, twist=6, hips=(-6,0,0), head=(-14,8,8), curl={'L':(-8,2,4),'R':(-8,2,4)}, plant='LR',
   L_arm=((-.50,.60,.62),(-.02,.90,.42)), L_hand=70, R_arm=((-.397,-.648,.623),(-.047,-.591,.731)), R_hand=-60, L_leg=((-.95,.28,.12),(-.99,-.06,.04)), R_leg=((-.98,-.02,.16),(-.92,-.38,.06))),
}
def curl(sf, arm, S, k, th=8):
    q = dict(sf.GRIP); t = sf.GRIP_THUMB; sf.GRIP.update({'1': k[0], '2': k[1], '3': k[2]}); sf.GRIP_THUMB = (th, th); sf.grip(arm, S); sf.GRIP.clear(); sf.GRIP.update(q); sf.GRIP_THUMB = t
def apply(sf, arm, fid, pose):
    import bpy, mathutils, math
    c = D[(fid, pose)]; V = mathutils.Vector; P = arm.pose.bones; R = lambda b, ax, d: sf.rot_world(arm, 'J_Bip_' + b, ax, d)
    for b in P: b.matrix_basis.identity()
    up = bpy.context.view_layer.update; up(); H = lambda b: (up(), P['J_Bip_' + b].head.copy())[1]
    U, F, lat = sf._frame(arm); k = U.cross(F).normalized(); w = lambda d, sd: (U * d[0] + F * d[1] + sd * d[2]).normalized(); side = {'L': lat, 'R': -lat}
    A = lambda b, n, d: sf._aim(arm, 'J_Bip_' + b, 'J_Bip_' + n, d.normalized())
    foot0 = {S: (P[f'J_Bip_{S}_ToeBase'].head - P[f'J_Bip_{S}_Foot'].head).normalized() for S in 'LR'}
    for ax, d in zip((k, U, F), c.get('hips', ())): R('C_Hips', ax, d)
    for b, q in (('Spine', .35), ('Chest', .35), ('UpperChest', .3)):
        for ax, n in ((U, -c.get('twist', 0)), (F, c.get('side', 0))): n and R('C_' + b, ax, n * q)
    R('C_Spine', k, c['lean'] * .6); R('C_Chest', k, c['lean'] * .4); nod, turn, roll = c['head']
    for b in ('C_Neck', 'C_Head'): R(b, U, -turn / 2); R(b, k, nod / 2); R(b, F, roll / 2)
    for S in 'LR':
        a, l = c[S + '_arm'], c[S + '_leg']; sd = side[S]
        A(S + '_UpperLeg', S + '_LowerLeg', w(l[0], sd)); A(S + '_LowerLeg', S + '_Foot', w(l[1], sd)); A(S + '_UpperArm', S + '_LowerArm', w(a[0], sd)); A(S + '_LowerArm', S + '_Hand', w(a[1], sd))
        if c.get(S + '_foot'): R(S + '_Foot', k, c[S + '_foot'])
        if S in c.get('reach', {}):
            o, h = c['reach'][S]; up(); M = (P['J_Bip_C_Head'].matrix @ arm.data.bones['J_Bip_C_Head'].matrix_local.inverted()).to_3x3()
            t = H('C_Head') + M @ (U * (o[0] + .095) + F * o[1] + sd * o[2]); s = H(S + '_UpperArm'); x = (H(S + '_LowerArm') - s).length; y = (H(S + '_Hand') - H(S + '_LowerArm')).length; d = t - s; n = min(d.length, (x + y) * .995); u = d.normalized()
            h = w(h, sd); h = (h - u * h.dot(u)).normalized(); q = (x * x + n * n - y * y) / (2 * x * n); e = s + u * x * q + h * x * math.sqrt(max(0, 1 - q * q)); A(S + '_UpperArm', S + '_LowerArm', e - s); A(S + '_LowerArm', S + '_Hand', s + u * n - e)
            A(S + '_Hand', S + '_Middle1', (M @ (U + F * .1 - sd * .12)).normalized() * .8 + (H(S + '_Hand') - H(S + '_LowerArm')).normalized() * .9)
    if c.get('plant') == 'LR':
        # soles level: the leg that reaches lower bends its knee until both ankles stand at one height; feet flat
        z = {S: H(S + '_Foot').z for S in 'LR'}; S = min(z, key=z.get); T = 'R' if S == 'L' else 'L'; dz = z[T] - z[S]; h, n, f = H(S + '_UpperLeg'), H(S + '_LowerLeg'), H(S + '_Foot'); t = f + V((0, 0, dz)); x, y = (n - h).length, (f - n).length
        d = t - h; m = min(d.length, (x + y) * .999); u = d.normalized(); g = n - h + F * .05; g = (g - u * g.dot(u)).normalized(); q = (x * x + m * m - y * y) / (2 * x * m); e = h + u * x * q + g * x * math.sqrt(max(0, 1 - q * q)); A(S + '_UpperLeg', S + '_LowerLeg', e - h); A(S + '_LowerLeg', S + '_Foot', t - e); print('GATE level', S, round(dz, 3))
    sf.fix_all_hinges(arm)
    for S in c.get('free', ''): sf.untwist_upper(arm, S); A(S + '_LowerArm', S + '_Hand', w(c[S + '_arm'][1], side[S]))
    for S in 'LR': sf.untwist_forearm(arm, S)
    for S in c.get('plant', ''):
        # flat foot, heading where the knee sends it
        d = H(S + '_ToeBase') - H(S + '_Foot'); d.z = 0; d.normalize(); z = foot0[S].z; A(S + '_Foot', S + '_ToeBase', d * math.sqrt(1 - z * z) + V((0, 0, z)))
    for S in 'LR':
        if c.get(S + '_hand'): R(S + '_Hand', (H(S + '_Hand') - H(S + '_LowerArm')).normalized(), c[S + '_hand'])
        if c.get(S + '_palm'): A(S + '_Hand', S + '_Middle1', w(c[S + '_palm'], side[S]))
    for S, d in c.get('want', {}).items():
        for b, q in ((S + '_LowerArm', .6), (S + '_Hand', 1)):
            f = (H(S + '_Hand') - H(S + '_LowerArm')).normalized(); g = H(S + '_Index1') - H(S + '_Little1'); g = (g - f * g.dot(f)).normalized(); t = w(d, side[S]); t = (t - f * t.dot(f)).normalized(); r = math.degrees(math.atan2(f.dot(g.cross(t)), g.dot(t))); print('GATE roll', S, round(r)); R(b, f, r * q)
    for S in c.get('fist', ''): sf.grip(arm, S)
    for S, v in c.get('curl', {}).items(): curl(sf, arm, S, v)
