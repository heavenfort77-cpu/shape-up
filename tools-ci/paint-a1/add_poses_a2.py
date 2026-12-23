"""Batch A2 (2026-12-23, play feedback "a bit blocky, more frames"): idle1 (breath), jumpTop, land, hitRec, guardIn per painter.
Default = half way between the two approved poses it joins (feet and arms stay on their path) plus a small settle; Quadra keeps right angles.
Run after add_poses_a1.py. Order: lean, drop, nt, nk, ft, fk, nu, ne, fu, fe, head, wpn."""
import json
S = json.load(open('style_poses.json')); N = json.load(open('a1_poses.json'))
mix = lambda a, b, t=.5: [round(x + (y - x) * t, 1) for x, y in zip(a, b)]
def add(v, **k):
    v = list(v)
    for n, d in k.items(): v['lean drop nt nk ft fk nu ne fu fe head wpn'.split().index(n)] += d
    return v
# breath per painter: how the body settles (Wail sways back, Namiko sinks, Gilda barely moves)
BREATH = {'swirl': dict(lean=3, drop=2, nk=4, fk=4, nu=8, ne=-8, fe=-8), 'constellation': dict(lean=-3, drop=2, nk=4, nu=8, fu=-6), 'mosaic': dict(drop=1, nu=6, ne=-8, fu=6, fe=-8, head=2),
          'wave': dict(lean=3, drop=3, nk=6, fk=6, nu=-8, ne=6, fu=-8), 'howl': dict(lean=-5, drop=1, head=3, nu=-4), 'dot': dict(lean=1, drop=1, nu=8, ne=8, head=-2)}
for f in S:
    s = S[f]; st = s['stance']
    if f == 'grid': d = dict(idle1=[0, 4, 12, 0, -12, 0, 6, 90, 6, 90, 0, 0], jumpTop=[0, 0, 90, 90, 0, 0, 90, 0, 90, 0, 0, 1], land=[0, 14, 50, 50, -18, 18, 0, 90, 0, 90, 0, 1],
                          hitRec=[-8, 4, 8, 0, -12, 0, 0, 90, -10, 45, -4, 0], guardIn=[0, 4, 12, 0, -12, 0, 45, 90, 40, 90, 0, 0])
    else: d = dict(idle1=add(st, **BREATH[f]), jumpTop=mix(s['jumpUp'], s['jumpDown']), land=mix(s['jumpDown'], s['crouch'], .55), hitRec=add(mix(s['hit'], st), head=-3, drop=2), guardIn=mix(st, s['block']))
    for k, v in d.items(): s[k] = v
    N[f] += list(d)
json.dump(S, open('style_poses.json', 'w'), indent=1); json.dump(N, open('a1_poses.json', 'w')); print(sum(map(len, N.values())), 'poses')
