"""Batch A1 (2026-12-23, smoother attacks): in-between swings, recoveries and walk halves per painter, plus the new super poses.
Swing = legs already where the strike puts them, hips lead, the arm still on its way. Rec = follow-through past the strike, weight low,
starting home. Each in the painter's own motion rule (Style-Movesets.md). Order: lean, drop, nt, nk, ft, fk, nu, ne, fu, fe, head, wpn."""
import json, math
S = json.load(open('style_poses_before_a1.json'))
P = {
 # Nocturne: the arm travels round arcs and curls home
 'swirl': dict(lightRec=[10,6,22,18,-18,10,75,85,28,104,5,0], heavySwing=[2,14,46,46,-24,14,0,25,30,95,2,0], heavyRec=[12,10,40,40,-22,12,115,60,24,104,4,0],
  sweepSwing=[26,34,80,60,25,125,90,80,20,80,7,0], sweepRec=[24,31,74,60,20,110,50,95,0,80,6,0], specSwing=[2,8,28,24,-26,12,150,20,30,40,0,0], specRec=[22,12,34,28,-28,14,50,30,-10,50,8,0],
  riseSwing=[14,14,44,60,-14,50,60,80,30,110,2,0], riseRec=[12,18,46,64,-14,54,90,90,30,108,4,0], backSwing=[8,22,44,44,-24,20,20,50,30,95,2,0], backRec=[18,18,38,34,-22,16,55,60,24,104,6,0],
  superHit2=[-6,4,22,14,-18,10,165,5,-30,40,-14,0], superRec=[6,8,22,20,-14,14,100,60,0,80,2,0]),
 # Quadra: right angles only, forearm folds square before the arm goes home
 'grid': dict(lightRec=[0,4,12,0,-12,0,90,90,0,90,0,1], heavySwing=[0,10,30,0,-30,0,0,90,0,90,0,1], heavyRec=[0,8,24,0,-24,0,90,90,0,90,0,1],
  sweepSwing=[0,34,90,45,30,120,90,45,0,90,0,1], sweepRec=[0,32,90,60,10,110,45,90,0,90,0,1], specSwing=[0,8,45,45,-30,0,0,90,0,0,0,1], specRec=[0,8,40,40,-26,0,90,90,0,90,0,1],
  riseSwing=[-4,4,90,60,-8,10,90,0,0,90,0,1], riseRec=[0,16,60,60,-20,20,90,90,0,90,0,1], backSwing=[0,4,60,30,-10,20,135,0,135,0,0,1], backRec=[0,12,24,0,-24,0,45,45,30,60,0,1],
  superHit2=[0,2,8,0,-8,0,90,0,-90,0,0,1], superRec=[0,6,14,0,-14,0,45,90,0,90,0,1]),
 # Vektor: 45 degree diagonals, every limb a side of a triangle
 'constellation': dict(lightRec=[14,8,32,24,-32,0,90,45,-50,60,4,0], heavySwing=[8,14,34,12,-30,0,10,90,-45,70,0,0], heavyRec=[20,14,34,10,-30,0,45,60,-45,75,4,0],
  sweepSwing=[16,30,68,55,-5,90,90,30,-45,45,3,0], sweepRec=[14,27,55,20,-12,50,45,60,-45,60,3,0], specSwing=[4,10,36,30,-36,0,20,45,0,30,0,0], specRec=[18,10,36,30,-36,0,45,45,-45,45,4,0],
  riseSwing=[-14,4,80,60,-14,14,0,30,10,80,0,0], riseRec=[4,16,46,50,-26,20,45,75,-45,75,0,0], backSwing=[2,4,26,16,-26,0,125,10,60,40,-2,0], backRec=[9,6,30,26,-30,0,60,45,-45,75,0,0],
  superHit2=[16,10,38,20,-38,0,70,20,70,20,6,0], superRec=[8,10,34,26,-34,0,60,60,-20,60,2,0]),
 # Gilda: a column, both hands together, slow and stately
 'mosaic': dict(lightRec=[5,3,8,4,-8,0,60,60,30,110,0,0], heavySwing=[0,8,22,18,-20,6,45,75,45,75,0,0], heavyRec=[6,5,10,4,-10,0,45,70,45,70,1,0],
  sweepSwing=[7,32,80,55,18,118,40,35,35,38,2,0], sweepRec=[6,30,80,80,5,108,45,70,40,70,2,0], specSwing=[0,8,16,14,-12,4,25,60,30,60,-2,0], specRec=[9,5,12,6,-10,0,55,55,50,60,2,0],
  riseSwing=[6,14,42,56,-8,50,80,50,80,50,0,0], riseRec=[4,8,14,16,-8,12,80,60,90,50,0,0], backSwing=[2,8,22,12,-18,0,90,30,90,30,1,0], backRec=[7,6,16,10,-12,0,60,90,55,95,2,0],
  superHit2=[16,10,28,18,-22,0,80,5,76,10,4,0], superRec=[2,16,30,40,-14,26,50,95,45,100,4,0]),
 # Namiko: curls over, crashes past the strike and sinks before she rises
 'wave': dict(lightRec=[18,20,42,56,-26,30,30,60,20,80,10,0], heavySwing=[6,17,50,55,-28,25,130,50,70,80,0,0], heavyRec=[24,22,50,62,-28,30,15,60,10,80,12,0],
  sweepSwing=[25,34,78,55,20,112,60,50,0,60,9,0], sweepRec=[24,32,74,70,10,105,50,80,-5,70,9,0], specSwing=[10,10,34,26,-28,6,140,50,115,60,0,1], specRec=[26,24,48,60,-32,30,30,60,20,70,12,1],
  riseSwing=[4,12,90,70,-10,30,60,40,40,60,2,0], riseRec=[18,24,52,76,-24,50,50,60,20,70,8,0], backSwing=[14,28,56,36,10,80,110,40,30,70,4,0], backRec=[26,30,64,50,15,105,50,60,-10,60,9,0],
  superRec=[24,26,50,70,-30,40,30,40,10,60,12,1]),
 # Wail: sways like the bands, hands drift back to the face (Scream Counter answers at once, so it has no swing)
 'howl': dict(lightRec=[6,4,11,8,-10,4,95,85,140,130,0,0], heavySwing=[0,6,32,22,-18,4,-5,30,130,130,-2,0], heavyRec=[10,6,26,18,-18,6,110,70,125,130,2,0],
  sweepSwing=[14,32,68,55,-5,90,100,75,60,90,2,0], sweepRec=[13,28,55,30,-10,60,90,90,60,100,2,0], specSwing=[6,10,24,24,-22,12,70,70,60,80,2,0], specRec=[14,8,20,18,-18,8,30,90,20,100,6,0],
  riseSwing=[2,10,86,60,-10,30,50,20,0,40,0,0], riseRec=[8,18,46,60,-14,44,70,90,60,110,2,0], backRec=[10,5,20,16,-18,6,100,90,95,95,4,0],
  superHit2=[-8,6,30,16,-28,6,110,5,-70,10,-16,0], superRec=[6,8,18,14,-16,8,50,70,10,60,8,0]),
 # Pointelle: short measured dabs, never sprawls; her Dot Rush strike is the low kick frame, so swing and recovery stay low
 'dot': dict(lightRec=[2,3,11,5,-10,2,55,50,20,60,2,1], heavySwing=[2,9,38,32,-24,7,45,60,20,60,0,1], heavyRec=[8,6,26,20,-18,4,50,40,20,60,3,1],
  sweepSwing=[6,30,76,55,18,112,38,15,30,60,3,1], sweepRec=[5,27,72,70,8,100,50,20,30,60,3,1], specSwing=[-4,16,50,60,5,70,50,60,30,65,0,1], specRec=[0,14,40,40,5,50,40,50,25,60,2,1],
  riseSwing=[8,10,30,48,-8,40,85,30,20,60,0,1], riseRec=[4,10,26,34,-8,28,90,30,20,60,0,1], backSwing=[2,3,18,12,-16,4,118,10,30,70,0,1], backRec=[6,3,16,10,-14,3,50,30,26,66,4,1],
  superHit2=[-6,2,66,0,-8,2,60,60,20,60,-2,1], superRec=[0,6,40,36,-10,8,30,50,20,60,2,1]),
}
# walk halves: the same walkLeg as M7 (index.html), at the cycle points between walk0..walk3
THIGH, SHIN, CYCLE = 28, 27, 100
WALK = {'swirl': (50, 12), 'grid': (30, 0), 'constellation': (40, 10), 'mosaic': (15, 4), 'wave': (40, 18), 'howl': (30, 10), 'dot': (20, 4)}
def leg(u, lift, knee0):
    half = CYCLE / 4
    if u < .5: rel, knee = half * (1 - 4 * u), knee0
    else: v = (u - .5) * 2; rel = half * (2 * v * v * (3 - 2 * v) - 1); knee = knee0 + lift * math.sin(math.pi * v)
    k = math.radians(knee); rx, ry = THIGH + SHIN * math.cos(k), SHIN * math.sin(k); r = math.hypot(rx, ry)
    return math.degrees(math.asin(max(-1, min(1, rel / r))) + math.atan2(ry, rx)), knee
for f, d in P.items():
    st = S[f]['stance']
    for i, u in enumerate((.125, .375, .625, .875)):
        v = list(st); v[2], v[3] = leg(u, *WALK[f]); v[4], v[5] = leg((u + .5) % 1, *WALK[f]); d[f'walk{4 + i}'] = [round(x, 1) for x in v]
    for k, v in d.items():
        assert len(v) == 12 and k not in S[f], (f, k)
        S[f][k] = v
json.dump(S, open('style_poses.json', 'w'), indent=1)
json.dump({f: list(d) for f, d in P.items()}, open('a1_poses.json', 'w'))
print('A1 poses added:', sum(len(d) for d in P.values()), {f: len(d) for f, d in P.items()})
