# Monolith (suprematist blocks): broad and heavy; a coat built of flat slabs (square shoulder plates, a tilted black
# square on the chest, a red bar across it), straight block trousers, cube boots, square gauntlets over both fists,
# and a flat-top square haircut.
W_OUT = 10
FACE_REGIONS = [((20, -50), 175)]
m0 = trace_face(FACE_REGIONS); c, r, H = head_frame(m0)
part('vroid body', None, m0)
fL, fR = fist_of('L'), fist_of('R')
SKIN_SPOTS = []

def slab(chain, w):
    """straight-sided limb: one box per segment, joined at the joints"""
    pts_l, pts_r = [], []
    for a, b in zip(chain, chain[1:]):
        d = (b - a) / np.linalg.norm(b - a); n_ = np.array([-d[1], d[0]])
        pts_l += [a + n_ * w, b + n_ * w]; pts_r += [a - n_ * w, b - n_ * w]
    poly = pts_l + pts_r[::-1]; poly_line(poly); return poly
def sq(cn, s, ang=0):
    a = math.radians(ang); u = np.array([math.cos(a), math.sin(a)]) * s; v = np.array([-math.sin(a), math.cos(a)]) * s
    return [cn - u - v, cn + u - v, cn + u + v, cn - u + v]

for side, (hp, kn, ft, to) in (('back leg', (hipB, knB, ftB, toB)), ('front leg', (hipF, knF, ftF, toF))):
    m0 = mark(); pl = slab([hp, kn, ft + (0, -24)], 64)
    sx = 1 if to[0] >= ft[0] else -1
    bt = [ft + (-sx * 52, -40), ft + (sx * 80, -40), ft + (sx * 80, 46), ft + (-sx * 52, 46)]; poly_line(bt)
    PAINT.append(('black', bt, side)); part(side, pl, m0, [bt])
for side, (sh, el, ha), f in (('back arm', (shB, elB, haB), fR), ('front arm', (shF, elF, haF), fL)):
    m0 = mark(); pl = slab([sh, el, ha], 44)
    dd = (ha - el) / np.linalg.norm(ha - el); g = sq(ha + dd * 40, 56, math.degrees(math.atan2(dd[1], dd[0]))); poly_line(g); PAINT.append(('red' if side == 'front arm' else 'black', g, side))
    part(side, pl, m0, [g])
# coat: one broad slab; shoulder plates; tilted black square and a red bar
m0 = mark()
cx0, cx1 = min(shB[0], hipB[0]) - 120, max(shF[0], hipF[0]) + 80
cy0, cy1 = neck[1] + 10, hips[1] + 200
cb = poly_line([(cx0, cy0), (cx1, cy0 - 10), (cx1 + 20, cy1), (cx0 - 10, cy1)])
plates = [poly_line(sq(shB + (-30, 0), 58, -6)), poly_line(sq(shF + (10, -6), 58, 4))]
blk = sq(T(.45, 0), 76, 18); poly_line(blk)
bar = [T(.72, -150), T(.62, 150), T(.72, 150), T(.82, -150)]; poly_line(bar)
PAINT += [('white', cb, 'coat'), ('black', blk, 'coat'), ('red', bar, 'coat')] + [('grey', p, 'coat') for p in plates]
part('coat', cb, m0)
# hair: flat-top square block
m0 = mark()
ft_ = [H(1.0, -.3), H(1.0, -1.2), H(-1.05, -1.2), H(-1.05, .1), H(-.3, .1), H(-.25, -.3)]
hp = poly_line(ft_)
for k in range(5): add([H(-.9 + k * .4, -1.15), H(-.9 + k * .4, -.75)], W_DET, .3, .3)
part('hair', hp, m0)
ground()
DEPTH = ['vroid body', 'back arm', 'back leg', 'front leg', 'coat', 'hair', 'front arm', 'ground']
CLS = {'back leg': 'trousers', 'front leg': 'trousers', 'back arm': 'limb_b', 'front arm': 'limb', 'coat': 'white', 'hair': 'hair'}
