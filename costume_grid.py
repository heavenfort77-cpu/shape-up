# Quadra (grid, De Stijl): a boxy tunic cut into colour panels by thick black bars, straight square-cut sleeves and
# trousers, block boots, a blunt square bob, and a long bar staff held level in both fists.
W_BAR = 18
SL, TR = (34, 33, 31), (60, 58, 56)
FACE_REGIONS = [((20, -50), 175)]
m0 = trace_face(FACE_REGIONS); c, r, H = head_frame(m0)
part('vroid body', None, m0)
fL, fR = fist_of('L'), fist_of('R')
m0 = mark(); trace_fist('L'); hull_part('front hand', m0, fL, 90)
m0 = mark(); trace_fist('R'); hull_part('back hand', m0, fR, 90)
SKIN_SPOTS = [(fL, 95), (fR, 95)]

def boot(ft, to, m):
    # flat block boot standing level on the ground, toe toward the foot's direction
    sx = 1 if to[0] >= ft[0] else -1; gy = max(ft[1], to[1]) + 30
    b = [np.array([ft[0] - sx * 40, ft[1] - 30]), np.array([ft[0] + sx * 40, ft[1] - 30]), np.array([to[0] + sx * 46, gy - 44]),
         np.array([to[0] + sx * 46, gy]), np.array([ft[0] - sx * 40, gy])]
    add(b + [b[0]], W_OUT, .6, .6); return b
for side, (hp, kn, ft, to) in (('back', (hipB, knB, ftB, toB)), ('front', (hipF, knF, ftF, toF))):
    m0 = mark(); *_, pl = tube([hp, kn, ft + (0, -20)], TR, folds=0); b = boot(ft, to, m0)
    add([kn + (-TR[1], 0), kn + (TR[1], 0)], W_DET, .4, .4)
    PAINT.append(('boot', b, f'{side} leg')); part(f'{side} leg', pl, m0, [b])

# tunic: one screen-aligned box from the shoulders to below the hips, square stand collar
x0 = min(shB[0], hipB[0]) - 95; x1 = max(shF[0], hipF[0]) + 70; y0 = neck[1] + 16; y1 = hips[1] + 250
box = [np.array(p, float) for p in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
m0 = mark(); add(box + [box[0]], W_OUT, .6, .6)
col = [neck + (-30, -6), neck + (44, -6), neck + (44, 22), neck + (-30, 22)]
add(col + [col[0]], W_OUT, .6, .6)
gx = [x0 + (x1 - x0) * f for f in (.40, .74)]; gy = [y0 + (y1 - y0) * f for f in (.32, .64, .84)]
bars = [((gx[0], y0), (gx[0], y1)), ((x0, gy[0]), (x1, gy[0])), ((gx[1], gy[0]), (gx[1], y1)),
        ((gx[0], gy[1]), (x1, gy[1])), ((x0, gy[2]), (gx[0], gy[2]))]
for a, b in bars: add([a, b], W_BAR, .8, .8)
for cls_, (ax0, ay0, ax1, ay1) in (('red', (x0, y0, gx[0], gy[0])), ('white', (gx[0], y0, x1, gy[0])),
                                  ('white', (x0, gy[0], gx[0], gy[2])), ('yellow', (x0, gy[2], gx[0], y1)),
                                  ('white', (gx[0], gy[0], gx[1], gy[1])), ('blue', (gx[1], gy[1], x1, y1)),
                                  ('white', (gx[0], gy[1], gx[1], y1)), ('yellow', (gx[1], gy[0], x1, gy[1]))):
    PAINT.append((cls_, [(ax0, ay0), (ax1, ay0), (ax1, ay1), (ax0, ay1)], 'tunic'))
PAINT.append(('white', col, 'tunic'))
part('tunic', box, m0)

# sleeves: straight tubes, square cuffs (back arm crosses in front of the chest to hold the bar)
for side, (sh, el, ha) in (('back arm', (shB, elB, haB)), ('front arm', (shF, elF, haF))):
    m0 = mark(); *_, pl = tube([sh, el, ha - (ha - el) * .12], SL, folds=0)
    d = (ha - el) / np.linalg.norm(ha - el); n_ = np.array([-d[1], d[0]]); e = ha - (ha - el) * .12
    cf = [e - d * 26 + n_ * 36, e + n_ * 36, e - n_ * 36, e - d * 26 - n_ * 36]
    add(cf + [cf[0]], W_OUT, .6, .6); PAINT.append(('black', cf, side)); part(side, pl, m0)

# colour bar: a long straight staff held upright in the front fist, red block on top, yellow block at the foot
d = np.array([0., -1.]); n_ = np.array([1., 0.])
b0, b1 = fL - d * 300, fL + d * 330
m0 = mark()
add([b0 + n_ * 11, b1 + n_ * 11], W_OUT, .7, .7); add([b0 - n_ * 11, b1 - n_ * 11], W_OUT, .7, .7)
top = [b1 - n_ * 28, b1 + n_ * 28, b1 + d * 90 + n_ * 28, b1 + d * 90 - n_ * 28]
foot = [b0 - n_ * 22, b0 + n_ * 22, b0 - d * 60 + n_ * 22, b0 - d * 60 - n_ * 22]
for q in (top, foot): add(q + [q[0]], W_OUT, .7, .7)
PAINT += [('black', [b0 + n_ * 11, b1 + n_ * 11, b1 - n_ * 11, b0 - n_ * 11], 'bar'), ('red', top, 'bar'), ('yellow', foot, 'bar')]
part('bar', [b0 + n_ * 11, b1 + n_ * 11, b1 - n_ * 11, b0 - n_ * 11] + top + foot, m0)

# hair: blunt square bob, straight fringe above the brows, straight cut at the jaw
m0 = mark()
bob = [H(1.06, -.22), H(1.02, -.78), H(.35, -1.16), H(-.55, -1.08), H(-1.12, -.55), H(-1.16, .62), H(-.12, .62), H(-.08, -.22)]
hp = cr(bob + [bob[0]], 6); add(hp, W_OUT, .5, .5)
for k in range(4): add([H(-.9 + k * .2, -.85 + k * .05), H(-.95 + k * .22, .55)], W_DET, .2, .2, .7)
part('hair', hp, m0)
ground()
DEPTH = ['vroid body', 'back arm', 'back hand', 'back leg', 'front leg', 'tunic', 'bar', 'front hand', 'hair', 'front arm', 'ground']
CLS = {'back leg': 'trousers', 'front leg': 'trousers', 'tunic': 'white', 'back arm': 'sleeve', 'front arm': 'sleeve',
       'back hand': 'skin', 'front hand': 'skin', 'hair': 'hair'}
