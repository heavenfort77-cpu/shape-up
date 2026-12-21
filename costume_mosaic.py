# Gilda (gold mosaic): a tall column gown to the floor, its field set with square tiles and spiral eyes, a high
# collar, a tall swept-up hairdo studded with small round flowers; the raised front hand shows a gold eye-disc.
TILE = 26
FACE_REGIONS = [((20, -50), 175)]
m0 = trace_face(FACE_REGIONS); c, r, H = head_frame(m0)
trace_hand('L', roll=.35)
trace_hand('R', roll=.5)
part('vroid body', None, m0)
SKIN_SPOTS = [(P('L_Hand'), 120), (P('R_Hand'), 110)]

def tiles(poly_pts, x0, y0, x1, y1, step=TILE, every=1, cls_='gold'):
    """square tile grid inside a box (drawn as short tile edges), every Nth row offset like set mosaic"""
    for k, y in enumerate(np.arange(y0, y1, step)):
        off = (step / 2) if k % 2 else 0
        for x in np.arange(x0 + off, x1, step * every):
            q = [(x, y), (x + step * .8, y), (x + step * .8, y + step * .8), (x, y + step * .8)]
            add([*q, q[0]], W_DET, .4, .4)

# gown: shoulders to the floor, straight column with a slight flare, the hem breaking over the feet
floor = max(ftF[1], ftB[1]) + 40
m0 = mark()
gown = [T(.0, -78), T(.02, 72), T(.5, 96), T(1.0, 110), np.array([max(ftF[0], ftB[0]) + 110, floor]),
        np.array([min(ftF[0], ftB[0]) - 120, floor]), T(1.0, -120), T(.5, -104)]
gp = cr(gown[:5], 8) + cr(gown[4:6], 2) + cr(gown[5:] + [gown[0]], 8)
add(gp, W_OUT, .5, .5)
# long vertical fold lines, then a band of tiles down the front and a field of spiral eyes on the skirt
for k in range(5):
    add(cr([T(.55, -80 + k * 38), T(1.0, -90 + k * 46), np.array([min(ftF[0], ftB[0]) - 90 + k * 60, floor - 10])], 8), W_FOLD, .1, .1, .7)
bx0, bx1 = T(.25, 20)[0], T(.25, 20)[0] + 90
tiles(None, bx0, T(.25, 20)[1], bx1, floor - 30, every=1)
# fix5: eye spirals ~2x (were r 26 in a 34x18 eye, under 4 px at play size)
EYE_R, EYE_RX, EYE_RY = 50, 66, 38
eyes = [T(.8, -55), T(1.2, -75), np.array([T(1.25, 40)[0] + 50, T(1.2, 0)[1]])]
for e in eyes:
    spiral(*e, 6, EYE_R, 2.2, w=W_OUT); add(ellipse_pts(e, (EYE_RX, EYE_RY), -10), W_FOLD, .5, .5)
# high stand collar
col = [neck + (-34, -26), neck + (46, -34), neck + (50, 16), neck + (-36, 20)]
poly_line(col)
PAINT += [('gold', gp, 'gown'), ('goldtile', [(bx0, T(.25, 20)[1]), (bx1, T(.25, 20)[1]), (bx1, floor - 30), (bx0, floor - 30)], 'gown'),
          ('gold', col, 'gown')] + [('eye', ellipse_pts(e, (EYE_RX, EYE_RY), -10), 'gown') for e in eyes]
part('gown', gp, m0)
# sleeves: wide bell sleeves to mid forearm
for side, (sh, el, ha), roll in (('back arm', (shB, elB, haB), .5), ('front arm', (shF, elF, haF), .35)):
    m0 = mark(); *_, pl = tube([sh, el, el + (ha - el) * roll], (34, 40, 58), folds=2, fold_seed=7)
    part(side, pl, m0)
# eye-disc behind the raised front palm
m0 = mark(); dc = haF + (70, -40)
circle(dc, 90); spiral(*dc, 6, 64, 2.4, w=W_OUT)
PAINT.append(('golddisc', ellipse_pts(dc, (90, 90), 0), 'disc')); part('disc', ellipse_pts(dc, (90, 90), 0), m0)
# hair: tall swept-up mass with a few round flowers
m0 = mark()
hh = [H(.98, -.25), H(1.0, -.95), H(.6, -1.45), H(-.1, -1.55), H(-.85, -1.5), H(-1.45, -1.1), H(-1.55, -.45), H(-1.2, .1), H(-.6, .15), H(-.15, -.2), H(.5, -.45)]
hp = cr(hh + [hh[0]], 8); add(hp, W_OUT, .5, .5)
for k, (u, v) in enumerate(((.35, -1.2), (-.45, -1.3), (-1.15, -.75), (-.9, -.2))):
    circle(H(u, v), 16, W_DET); circle(H(u, v), 5, W_DET)
for k in range(3): add(cr([H(.7, -.55 - k * .25), H(-.2, -1.0 - k * .15), H(-1.1, -.9 - k * .1), H(-1.25, -.3)], 8), W_DET, .2, .2, .8)
part('hair', hp, m0)
m0 = mark(); add([np.array([min(ftF[0], ftB[0]) - 220, floor + 4]), np.array([max(ftF[0], ftB[0]) + 220, floor + 4])], W_DET, .2, .2); part('ground', None, m0)
DEPTH = ['vroid body', 'back arm', 'gown', 'hair', 'disc', 'front arm', 'ground']
CLS = {'back arm': 'gold', 'front arm': 'gold', 'hair': 'hair', 'gown': 'gold'}
