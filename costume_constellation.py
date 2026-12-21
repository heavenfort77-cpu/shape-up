# Vektor (geometric abstraction, Kandinsky-like): a pale cream fitted jacket set with many circles of every size
# (haloed discs), triangles and straight black lines crossing it; circles, triangles and lines float round him;
# slim legs with disc knee patches, pointed shoes, spiky shard hair, a baton with rings orbiting its tip.
# fix5: redesign from the single target + triangle cape (read as plain blocks at play size).
W_OUT, W_FOLD, W_DET = 7, 3, 3
SL, TR = (30, 28, 24), (44, 40, 34)
def bar(a, b, w):
    a, b = np.array(a, float), np.array(b, float); d_ = (b - a) / np.linalg.norm(b - a); n2 = np.array([-d_[1], d_[0]]) * w / 2
    return [a + n2, b + n2, b - n2, a - n2]
FACE_REGIONS = [((20, -50), 175)]
m0 = trace_face(FACE_REGIONS); c, r, H = head_frame(m0)
trace_hand('L', roll=None)
part('vroid body', None, m0)
fR = fist_of('R')
m0 = mark(); trace_fist('R'); hull_part('back hand', m0, fR, 90)
SKIN_SPOTS = [(P('L_Hand'), 120), (fR, 95)]

# floating shapes behind him: haloed circles, triangles and long straight lines drifting back from the shoulders
m0 = mark()
FLOAT_C = [(T(.05, -190), 40, 'yellow', 'red'), (T(.5, -290), 30, 'red', 'yellow'), (T(-.3, -130), 24, 'violet', 'yellow'),
           (T(.95, -250), 20, 'black', 'yellow'), (T(-.45, 260), 30, 'red', 'yellow'), (T(-.2, 420), 18, 'yellow', 'violet'),
           (T(1.35, 330), 24, 'violet', 'yellow')]
for cn, rr, inner, halo in FLOAT_C:
    circle(cn, rr + 12, W_DET); circle(cn, rr, W_OUT)
    PAINT += [(halo, ellipse_pts(cn, (rr + 12, rr + 12), 0), 'float'), (inner, ellipse_pts(cn, (rr, rr), 0), 'float')]
for a, b, cc, k in ((T(.2, -120), T(.15, -330), T(.6, -200), 'red'), (T(.7, -150), T(.95, -320), T(1.1, -160), 'yellow'),
                   (T(-.6, 330), T(-.3, 380), T(-.65, 420), 'yellow'), (T(1.2, 250), T(1.5, 250), T(1.35, 190), 'red')):
    poly_line([a, b, cc]); PAINT.append((k, [a, b, cc], 'float'))
for a, b, w_, k in ((T(-.1, -100), T(.75, -380), 12, 'yellow'), (T(.3, -110), T(.1, -380), 8, 'red'), (T(-.55, 200), T(-.25, 470), 8, 'yellow')):
    q = bar(a, b, w_); poly_line(q, W_DET); PAINT.append((k, q, 'float'))
part('float', None, m0)
# legs: slim, a triangle patch on each knee, pointed shoes
for side, (hp, kn, ft, to) in (('back leg', (hipB, knB, ftB, toB)), ('front leg', (hipF, knF, ftF, toF))):
    m0 = mark(); *_, pl = tube([hp, kn, ft], TR, folds=0)
    tri = ellipse_pts(kn, (30, 30), 0); circle(kn, 30, W_DET); add([kn + (-60, 50), kn + (50, -60)], W_DET, .5, .5)
    for t_, rr in ((.45, 16), (.55, 12)):
        q_ = hp + (kn - hp) * t_ if rr == 16 else kn + (ft - kn) * t_; circle(q_, rr, W_DET)
        PAINT.append(('yellow' if rr == 16 else 'red', ellipse_pts(q_, (rr, rr), 0), side))
    sx = 1 if to[0] >= ft[0] else -1
    shoe = [ft + (-sx * 30, -24), to + (sx * 70, 30), ft + (-sx * 30, 36)]; poly_line(shoe)
    PAINT += [('yellow' if side == 'front leg' else 'red', tri, side), ('black', shoe, side)]
    part(side, pl, m0, [shoe])
m0 = mark(); *_, pAB = tube([shB, elB, haB - (haB - elB) * .1], SL, folds=0); part('back arm', pAB, m0)
# baton through the back fist, three small discs orbiting its tip (painted, so they read on a dark stage)
d = (fR - elB) / np.linalg.norm(fR - elB); n_ = np.array([-d[1], d[0]])
b0, b1 = fR - d * 40, fR + d * 300
m0 = mark(); shaft = bar(b0, b1, 14); poly_line(shaft, W_DET); PAINT.append(('yellow', shaft, 'baton'))
circle(b1, 20, W_OUT); PAINT.append(('red', ellipse_pts(b1, (20, 20), 0), 'baton'))
add(ellipse_pts(b1, (70, 22), math.degrees(math.atan2(d[1], d[0])) + 70), W_DET, .5, .5)
for k, (ang, rr, cl) in enumerate(((.3, 18, 'violet'), (2.4, 14, 'yellow'), (4.2, 20, 'red'))):
    cn = b1 + np.array([math.cos(ang), math.sin(ang)]) * 72; circle(cn, rr, W_DET); PAINT.append((cl, ellipse_pts(cn, (rr, rr), 0), 'baton'))
part('baton', None, m0)
# jacket: fitted, short, split on a diagonal from the front shoulder to the back hip; target on the chest
m0 = mark()
jk = [T(-.02, -70), T(.02, 70), shF + (16, 4), T(.55, 92), T(1.02, 86), T(1.08, -10), T(1.0, -96), T(.45, -100)]
jp = cr(jk + [jk[0]], 6); add(jp, W_OUT, .5, .5)
# many haloed circles (centre u, v, radius, disc, halo), two triangles, straight black lines crossing the jacket
JC = [(.3, 30, 40, 'yellow', 'red'), (.62, -50, 28, 'red', 'yellow'), (.85, 40, 22, 'violet', 'yellow'), (.15, -40, 16, 'black', 'yellow'),
      (.5, 70, 14, 'yellow', 'violet'), (.95, -30, 12, 'red', 'black')]
PAINT.append(('cream', jk, 'jacket'))
for u, v, rr, inner, halo in JC:
    cn = T(u, v); circle(cn, rr + 9, W_DET); circle(cn, rr, W_OUT if rr > 20 else W_DET)
    PAINT += [(halo, ellipse_pts(cn, (rr + 9, rr + 9), 0), 'jacket'), (inner, ellipse_pts(cn, (rr, rr), 0), 'jacket')]
for tri_, k in (([T(.42, -95), T(.78, -95), T(.6, -15)], 'violet'), ([T(.7, 90), T(1.0, 80), T(.98, 20)], 'red')):
    poly_line(tri_, W_DET); PAINT.append((k, tri_, 'jacket'))
for a, b in ((T(.08, -80), T(1.0, 60)), (T(.2, 90), T(.75, -100)), (T(.55, -100), T(.55, 95))):
    add([a, b], W_DET, .6, .6)
part('jacket', jp, m0)
m0 = mark(); part('target', None, m0)
# hair: shard spikes fanning back from the crown
m0 = mark()
sh = [H(1.05, -.2), H(1.2, -.75), H(.75, -.85), H(.85, -1.45), H(.25, -1.05), H(-.1, -1.65), H(-.35, -1.0), H(-1.05, -1.35),
      H(-.85, -.65), H(-1.6, -.45), H(-1.05, -.15), H(-1.35, .35), H(-.75, .25), H(-.55, .62), H(-.15, .2), H(-.05, -.2), H(.5, -.42)]
hp = poly_line(sh)
add([H(.25, -1.05), H(-.15, -.35)], W_DET, .2, .2); add([H(-1.05, -1.35), H(-.45, -.55)], W_DET, .2, .2)
part('hair', hp, m0)
m0 = mark(); *_, pAF = tube([shF, elF, haF - (haF - elF) * .1], SL, folds=0)
cfx = haF - (haF - elF) * .1; dd = (haF - elF) / np.linalg.norm(haF - elF); nn = np.array([-dd[1], dd[0]])
cuffT = [cfx - dd * 30 + nn * 30, cfx + nn * 30, cfx + dd * 4, cfx - nn * 30, cfx - dd * 30 - nn * 30]
poly_line(cuffT, W_DET); PAINT.append(('yellow', cuffT, 'front arm'))
part('front arm', pAF, m0)
ground()
DEPTH = ['float', 'vroid body', 'back arm', 'back leg', 'baton', 'back hand', 'front leg', 'jacket', 'target', 'hair', 'front arm', 'ground']
CLS = {'back leg': 'violet', 'front leg': 'blue', 'back arm': 'blue', 'front arm': 'violet', 'back hand': 'skin', 'hair': 'hair', 'jacket': 'cream'}
