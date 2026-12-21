# Wail (expressionist bands): a long coat to the shins whose hem and lapels run in long wavy bands, a loose scarf
# rippling back, narrow trousers, wild short hair in wavy locks; hands cupped at the mouth, howling.
FACE_REGIONS = [((20, -50), 175)]
m0 = trace_face(FACE_REGIONS); c, r, H = head_frame(m0)
trace_hand('L', roll=.6, r=110)
trace_hand('R', roll=.6, r=110)
part('vroid body', None, m0)
SKIN_SPOTS = [(P('L_Hand'), 110), (P('R_Hand'), 110)]

def wavy(a, b, amp=14, waves=3, n=40):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); nn = np.array([-d[1], d[0]]) / L
    return [a + d * t + nn * amp * math.sin(t * waves * 2 * math.pi) for t in np.linspace(0, 1, n)]

for side, (hp, kn, ft, to) in (('back leg', (hipB, knB, ftB, toB)), ('front leg', (hipF, knF, ftF, toF))):
    m0 = mark(); *_, pl = tube([hp, kn, ft], (40, 36, 30), folds=1, fold_seed=5)
    sx = 1 if to[0] >= ft[0] else -1
    sh_ = [ft + (-sx * 30, -16), to + (sx * 40, 20), to + (sx * 30, 40), ft + (-sx * 34, 40)]; poly_line(sh_)
    PAINT.append(('shoe', sh_, side)); part(side, pl, m0, [sh_])
m0 = mark(); *_, pAB = tube([shB, elB, elB + (haB - elB) * .6], (36, 32, 30), folds=2, fold_seed=6); part('back arm', pAB, m0)
# coat: long, flaring, the hem cut as a wave; band lines run down it like the sky bands
floor = max(ftF[1], ftB[1])
hemY = floor - 170
m0 = mark()
left, right = T(1.0, -130) + (-30, 0), T(1.0, 120) + (40, 0)
lo, rb = np.array([left[0] - 60, hemY]), np.array([right[0] + 60, hemY])
coat = [T(-.02, -76), T(.02, 70), shF + (18, 4), T(.5, 110), right, rb] + wavy(rb, lo, 22, 2.5)[1:-1] + [lo, left, T(.5, -120)]
cp = cr(coat[:6], 6) + coat[6:-3] + cr(coat[-3:] + [coat[0]], 6)
add(cp, W_OUT, .5, .5)
for k in range(5):
    a = T(.1 + k * .05, -60 + k * 34); b = np.array([lo[0] + 40 + k * ((rb[0] - lo[0] - 80) / 4), hemY - 20])
    add(wavy(a, b, 12, 2.0), W_FOLD, .2, .2, .8)
add(wavy(T(.02, 40), T(.95, 60), 10, 1.5), W_OUT, .5, .5)
PAINT.append(('coat', cp, 'coat')); part('coat', cp, m0)
# scarf rippling back from the neck in a band
m0 = mark()
s_top = wavy(neck + (-10, 10), neck + (-430, 60), 26, 2.0); s_bot = wavy(neck + (-10, 46), neck + (-420, 110), 26, 2.0)
add(s_top, W_OUT, .5, .3); add(s_bot, W_OUT, .5, .3); add([s_top[-1], s_bot[-1]], W_OUT, .4, .4)
add(wavy(neck + (-20, 28), neck + (-400, 86), 26, 2.0), W_DET, .2, .2, .7)
PAINT.append(('scarf', s_top + s_bot[::-1], 'scarf')); part('scarf', s_top + s_bot[::-1], m0)
# hair: wild short locks, each a wavy flame
m0 = mark()
# wild hair swept back in wavy locks, like a flame bent by wind
top = cr([H(.98, -.5), H(.75, -1.0), H(.1, -1.2)], 6) + wavy(H(-.1, -1.2), H(-2.3, -1.0), 16, 2.5, 40)
bot = wavy(H(-2.3, -1.0), H(-1.0, .3), 14, 2.0, 30)
hp = [H(1.0, -.22)] + top + bot[1:] + [H(-.25, -.15), H(.45, -.45)]
hp = cr(hp + [hp[0]], 3); add(hp, W_OUT, .5, .5)
for k in range(4): add(wavy(H(.6 - k * .25, -.7 + k * .1), H(-2.0 + k * .2, -.85 + k * .25), 8, 2.5, 30), W_DET, .2, .2, .8)
part('hair', hp, m0)
m0 = mark(); *_, pAF = tube([shF, elF, elF + (haF - elF) * .6], (36, 32, 30), folds=2, fold_seed=8); part('front arm', pAF, m0)
ground()
DEPTH = ['vroid body', 'back leg', 'front leg', 'back arm', 'coat', 'scarf', 'hair', 'front arm', 'ground']
CLS = {'back leg': 'trousers', 'front leg': 'trousers', 'back arm': 'coat', 'front arm': 'coat', 'hair': 'hair'}
