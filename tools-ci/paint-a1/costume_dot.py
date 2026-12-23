# Pointelle (pointillist dots): a fitted jacket with a peplum, a full bell skirt to the ankle, a small round hat with a
# ribbon over the VRoid hair, and an open parasol on the back shoulder (round canopy, ribs, finial).
FACE_REGIONS = [((20, -50), 175), ((-50, 170), 150), ((-70, 330), 130)]
m0 = trace_face(FACE_REGIONS); c, r, H = head_frame(m0)
trace_hand('L', roll=.75)
from scipy.spatial import ConvexHull
# the face and hair (with their outline as a mask) stand in front of the parasol
_hp = np.array([q[:2] for st in strokes[m0:] for q in st['pts'] if math.dist(q[:2], head + (20, -60)) < 150 and q[1] < neck[1]])
part('vroid body', _hp[ConvexHull(_hp).vertices], m0)
fR = fist_of('R')
m0 = mark(); trace_fist('R'); hull_part('back hand', m0, fR, 90)
SKIN_SPOTS = [(P('L_Hand'), 120), (fR, 95)]

# parasol: shaft from the back fist up and back over the shoulder; a shallow dome canopy with a scalloped rim
d = np.array([-.3, -1.0]); d /= np.linalg.norm(d); n_ = np.array([-d[1], d[0]])
tip = fR + d * 360; rc = tip - d * 120
m0 = mark()
add([fR - d * 70, tip + d * 30], W_OUT, .7, .7)
RX, RY = 240, 60
rim_pts = [rc + n_ * (RX * math.cos(t)) - d * (RY * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 60)]
front = [rc + n_ * (RX * math.cos(t)) - d * (RY * math.sin(t)) for t in np.linspace(math.pi, 2 * math.pi, 30)]
dome = cr([rc - n_ * RX, rc - n_ * 150 + d * 90, tip, rc + n_ * 150 + d * 90, rc + n_ * RX], 10)
add(dome, W_OUT, .5, .5)
sc_ = []
for k in range(8):
    a0, a1 = k * math.pi / 8, (k + 1) * math.pi / 8
    p0 = rc + n_ * (RX * math.cos(a0)) - d * (RY * math.sin(a0)); p1 = rc + n_ * (RX * math.cos(a1)) - d * (RY * math.sin(a1))
    sc_ += cr([p0, (p0 + p1) / 2 - d * 16, p1], 4)
add(sc_, W_OUT, .5, .5)
for k in range(1, 8):
    a0 = k * math.pi / 8; add([tip, rc + n_ * (RX * math.cos(a0)) - d * (RY * math.sin(a0))], W_DET, .3, .3)
circle(tip + d * 40, 10, W_DET)
canopy = list(dome) + list(sc_[::-1])
PAINT.append(('parasol', canopy, 'parasol')); part('parasol', canopy, m0)
m0 = mark(); *_, pAB = tube([shB, elB, haB - (haB - elB) * .12], (30, 28, 26), folds=1, fold_seed=2); part('back arm', pAB, m0)
# skirt: bell from the waist to the ankles; feet peek under the hem
floor = max(ftF[1], ftB[1]) + 10
m0 = mark()
w0, w1 = T(.95, -90), T(.95, 90)
hemF = np.array([w1[0] + 210, floor - 50]); hemM = np.array([(w0[0] + w1[0]) / 2, floor - 10]); hemU = w1 + (130, 250)
# A1 (super kick): a front foot more than KICK_RISE px off the floor carries the hem with it, so the shoe stays joined to the dress
KICK_RISE = 150
if floor - 10 - ftF[1] > KICK_RISE:
    hemF = np.asarray(ftF, float) + (-6, 40); hemU = (np.asarray(w1, float) + hemF) / 2 + (30, -70); hemM = np.array([(w0[0] + w1[0]) / 2 + 40, floor - 25])
sk = cr([w0, w0 + (-150, 260), np.array([w0[0] - 230, floor - 40])], 8) + cr([np.array([w0[0] - 230, floor - 40]), hemM, hemF], 8) + cr([hemF, hemU, w1], 8)
add(sk, W_OUT, .5, .5)
for k in range(6): add(cr([T(1.0, -60 + k * 26), np.array([w0[0] - 170 + k * 70, floor - 40])], 6), W_FOLD, .1, .1, .7)
for f in (ftF, ftB):
    sh_ = [f + (-24, -10), f + (60, 10), f + (60, 34), f + (-24, 34)]; poly_line(sh_); PAINT.append(('shoe', sh_, 'skirt'))
PAINT.append(('skirt', sk, 'skirt')); part('skirt', sk, m0)
# jacket with a short peplum and buttons
m0 = mark()
jk = [T(-.02, -66), T(.02, 60), shF + (14, 2), T(.6, 70), T(.95, 80), T(1.12, 130), T(1.15, -130), T(.95, -86), T(.5, -86)]
jp = cr(jk + [jk[0]], 6); add(jp, W_OUT, .5, .5)
add(cr([T(.95, -86), T(.95, 0), T(.95, 80)], 6), W_FOLD, .5, .5)
for k in range(4): circle(T(.25 + k * .17, 34), 6, W_DET)
PAINT.append(('jacket', jp, 'jacket')); part('jacket', jp, m0)
# hat: small round crown, wide brim, ribbon tail
m0 = mark()
br = ellipse_pts(H(.1, -0.78), (112, 26), -8); add(br, W_OUT, .5, .5)
crown = cr([H(-.55, -0.83), H(-.5, -1.38), H(.0, -1.53), H(.55, -1.33), H(.6, -0.83)], 8); add(crown, W_OUT, .5, .5)
add(cr([H(-.55, -0.93), H(.0, -1.03), H(.6, -0.93)], 6), W_FOLD, .5, .5)
add(cr([H(-.6, -0.90), H(-1.3, -0.58), H(-1.6, 0.02)], 8), W_FOLD, .5, .2)
PAINT += [('hat', list(br), 'hat'), ('hat', list(crown), 'hat')]
part('hat', list(br) + list(crown[::-1]), m0)
m0 = mark(); *_, pAF = tube([shF, elF, elF + (haF - elF) * .75], (30, 28, 24), folds=1, fold_seed=4); part('front arm', pAF, m0)
ground()
DEPTH = ['parasol', 'vroid body', 'back arm', 'back hand', 'skirt', 'jacket', 'hat', 'front arm', 'ground']
CLS = {'back arm': 'jacket', 'front arm': 'jacket', 'back hand': 'skin'}
