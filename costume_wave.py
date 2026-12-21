# Namiko (woodblock wave): a short jacket with wide square sleeves, a sash, pleated wide trousers, straw-sole sandals;
# a high ponytail sweeping back into a breaking crest with claw tips; the front hand curled like a claw.
W_OUT, W_FOLD, W_DET = 7, 4, 3
# raised sleeve: cuff half-width and drop below the forearm (px)
FLAP_CUFF, FLAP_DROP = 44, 70
FACE_REGIONS = [((20, -50), 175)]
m0 = trace_face(FACE_REGIONS); c, r, H = head_frame(m0)
trace_hand('L', roll=.5)
trace_hand('R', roll=.5)
part('vroid body', None, m0)
# feet in split-toe socks on straw sandals, below the hakama hems
FEET = []; m0f0 = mark()
for f, t in ((ftF, toF), (ftB, toB)):
    sx = 1 if t[0] >= f[0] else -1; gy = max(f[1], t[1]) + 34
    ft_ = [np.array([f[0] - sx * 30, f[1] - 30]), np.array([f[0] + sx * 26, f[1] - 26]), np.array([t[0] + sx * 44, gy - 22]),
           np.array([t[0] + sx * 50, gy - 4]), np.array([f[0] - sx * 36, gy - 4])]
    m0f = mark(); fp = blob(ft_, 6); add([np.array([t[0] + sx * 20, gy - 24]), np.array([t[0] + sx * 24, gy - 6])], W_DET, .5, .5)
    add([np.array([f[0] - sx * 44, gy + 4]), np.array([t[0] + sx * 56, gy + 4])], W_OUT, .6, .6)
    PAINT.append(('sock', fp, 'feet')); FEET += [(m0f, fp)]
part('feet', None, m0f0)
SKIN_SPOTS = [(P('L_Hand'), 120), (P('R_Hand'), 110)]

# fix5: foam claws (woodblock wave foam: a curl of 4 pointed fingers), painted white so they read at play size
def claw(b, ang, size, n=4, spread=1.3):
    b = np.array(b, float); a0 = math.radians(ang); pts = []
    side = np.array([math.cos(a0 + math.pi / 2), math.sin(a0 + math.pi / 2)])
    pts.append(b - side * size * .35)
    for i in range(n):
        t = (i + .5) / n - .5; a = a0 + t * spread
        tip = b + np.array([math.cos(a + .25), math.sin(a + .25)]) * size
        pts.append(tip)
        if i < n - 1:
            av = a0 + ((i + 1) / n - .5) * spread
            pts.append(b + np.array([math.cos(av), math.sin(av)]) * size * .5)
    pts.append(b + side * size * .35)
    return pts
def foam(b, ang, size, own, n=4):
    q = claw(b, ang, size, n); poly_line(q, W_DET); PAINT.append(('foam', q, own)); return q

def hakama(name, hp, kn, ft, seed):
    m0 = mark(); *_, pl = tube([hp, kn, ft + (0, -46)], (62, 72, 92), folds=0)
    path = cr([hp, kn, ft + (0, -46)], 14); path, nrm = normals(path)
    w = np.interp(np.linspace(0, 1, len(path)), [0, .5, 1], [62, 72, 92])
    for f in (-.5, 0, .5): add(path[len(path) // 3:] + nrm[len(path) // 3:] * (f * w[len(path) // 3:])[:, None], W_FOLD, .1, .2, .8)
    part(name, pl, m0)
hakama('back leg', hipB, knB, ftB, 1)
# sash and jacket
m0 = mark()
jk = [T(-.02, -70), T(.02, 66), shF + (20, 0), T(.6, 104), T(1.12, 100), T(1.18, -110), T(.6, -112)]
jp = cr(jk + [jk[0]], 6); add(jp, W_OUT, .5, .5)
add(cr([T(.0, 40), T(.4, 20), T(.95, -10)], 6), W_OUT, .5, .5)
add(cr([T(.0, -40), T(.3, -10), T(.6, 10)], 6), W_FOLD, .5, .5)
sash = [T(.88, -112), T(.88, 104), T(1.02, 104), T(1.02, -112)]; poly_line(sash)
# crest pattern on the jacket: curls with claw tips
for e in (T(.25, -40), T(.45, -60), T(.6, 40), T(.75, 50), T(.9, -70)):
    spiral(*e, 4, 22, 1.2, w=W_FOLD)
PAINT += [('paper', jp, 'jacket'), ('sash', sash, 'jacket')]
# indigo wave bands across the pale jacket, each breaking into a foam claw
for k, (u0, u1, v0, v1) in enumerate(((.15, .3, -100, 60), (.45, .6, -105, 80), (.65, .78, 90, -40))):
    band = cr([T(u0, v0), T((u0 + u1) / 2, (v0 + v1) / 2 + 30), T(u1, v1)], 8)
    bp = list(band) + [q + np.array([0, 40]) for q in band[::-1]]; add(band, W_FOLD, .5, .5)
    PAINT.append(('indigo', bp, 'jacket'))
    foam(T(u1, v1) + (0, -6), -60 if v1 > v0 else -120, 64, 'jacket')
PAINT.append(('sash', sash, 'jacket'))
part('jacket', jp, m0)
hakama('front leg', hipF, knF, ftF, 2)
# sleeves: wide square sleeves hanging from the arm
for side, (sh, el, ha) in (('back arm', (shB, elB, haB)), ('front arm', (shF, elF, haF))):
    m0 = mark(); *_, pl = tube([sh, el, el + (ha - el) * .5], (36, 50, 64), folds=1, fold_seed=3)
    e = el + (ha - el) * .5
    flap = [sh + (0, 30), e + (0, 40), e + (0, 120), sh + (-20, 110)]
    # m6 (2026-12-21): a raised arm (elbow above the shoulder) hung its flap straight down across the face (specWind, def,
    # superWind). Raised, only a short cuff hangs from the forearm, above the head.
    if el[1] < sh[1]: flap = [e + (-FLAP_CUFF, -10), e + (FLAP_CUFF, -10), e + (FLAP_CUFF, FLAP_DROP), e + (-FLAP_CUFF, FLAP_DROP)]
    poly_line(flap)
    PAINT.append(('indigo', flap, side))
    for t_ in (.2, .6, .95): foam(flap[3] + (flap[2] - flap[3]) * t_, 80, 62, side, n=3)
    part(side, pl, m0, [flap])
# hair: high ponytail sweeping back into a breaking wave with claw tips
m0 = mark()
# cap with pointed bangs over the brow (three locks), hair pulled back over the ear
cap = [H(1.02, -.2), H(.85, -.45), H(.78, -.12), H(.55, -.42), H(.42, -.08), H(.25, -.45), H(-.05, -.25), H(-.25, .15), H(-.9, .3),
       H(-1.05, -.45), H(-.6, -1.0), H(.2, -1.12), H(.95, -.85)]
hp = cr(cap + [cap[0]], 5); add(hp, W_OUT, .5, .5)
for k in range(3): add(cr([H(.7 - k * .3, -.95 + k * .05), H(-.1 - k * .25, -.75), H(-.7 - k * .1, -.3)], 6), W_DET, .2, .2, .8)
# tie at the crown, then the tail rising and breaking back like a crest
tie = ellipse_pts(H(-.55, -1.0), (22, 16), 30); add(tie, W_OUT, .6, .6)
tail = cr([H(-.55, -1.05), H(-1.1, -1.75), H(-2.2, -1.95), H(-3.1, -1.4), H(-3.3, -.5), H(-2.85, .05), H(-2.5, -.45), H(-2.75, -.95), H(-2.2, -1.2), H(-1.3, -1.05), H(-.65, -.9)], 8)
add(tail, W_OUT, .5, .5)
for k in range(6):
    b = H(-3.25 + k * .12, -.35 + k * .1); add([b, b + (-30, 30), b + (2, 12), b + (-6, 40)], W_OUT if k % 2 else W_DET, .5, .5)
for k in range(3): add(cr([H(-.5, -.9 + k * .15), H(-1.6, -1.35 + k * .2), H(-2.6, -1.15 + k * .25)], 8), W_DET, .2, .2, .8)
PAINT.append(('hakama', list(tail), 'hair'))
for (u, v), ang, sz in (((-1.4, -1.85), -150, 90), ((-2.3, -2.05), -168, 100), ((-3.15, -1.55), 178, 110), ((-3.35, -.7), 140, 100)):
    foam(H(u, v), ang, sz, 'hair tail')
part('hair', hp, m0)
m0 = mark(); part('hair tail', list(tail), m0)
ground()
DEPTH = ['vroid body', 'feet', 'hair tail', 'back arm', 'back leg', 'jacket', 'front leg', 'hair', 'front arm', 'ground']
CLS = {'back leg': 'hakama', 'front leg': 'hakama', 'back arm': 'indigo', 'front arm': 'indigo', 'hair': 'hair', 'hair tail': 'hakama', 'jacket': 'indigo'}
