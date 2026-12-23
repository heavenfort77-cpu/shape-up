// Tiles check (leo 2026-12-23): one use of any 236, 623 or 214 skill paints at most CONFIG.SPECIAL_TILES tiles, light, heavy and Easy, hit or
// blocked, one super paints at most 3, and a super set on the rival (Quadra's and two more) lands at most about 60% of the 528 px screen away. Prints FAIL lines and a total.
// MUT=1 lifts the cap and the reach in memory: the check must then fail.
'use strict';
const S = require('../sim.js'), C = S.CONFIG, MV = S.MV, P = S.PAINTERS;
// screen width in world px (960 canvas / zoom 200/110), and the most of it a super box may cover
const SCREEN = 960 / (200 / 110), MAX_SHARE = 0.66;
if (process.env.MUT) { C.SPECIAL_TILES = 99; C.SUPER_TILES = 99; C.SUPER_RANGE = 9999; }
let n = 0, fails = 0;
const check = (ok, t) => { n++; if (!ok) { fails++; console.log('FAIL ' + t); } };
// attacker at x 400, rival `d` px ahead, standing still, guarding or guarding low; returns the tiles the attacker owns after one use and the health lost
function use(p, mv, hv, ez, d, guard) {
  const g = S.makeGame(), i0 = S.makeInput(), i1 = S.makeInput(); S.resetRound(g, p, p === 0 ? 1 : 0);
  const a = g.f[0], b = g.f[1]; a.x = 400; b.x = 400 + d;
  for (let f = 0; f < 5; f++) S.step(g, i0, i1);
  if (guard) { i1.right = true; i1.down = guard === 2; }
  a.st = S.ST.MOVE; a.mv = mv; a.mf = 0; a.hitDone = 0; a.moveStart = g.frame; a.hv = hv; a.ez = ez;
  a.multiLeft = S.specOf(a, mv).multi || 1; if ('painted' in a) a.painted = 0;
  for (let f = 0; f < 240; f++) S.step(g, i0, i1);
  return [Math.round(S.shareOf(g, 0) * C.TILES), C.HP - b.hp];
}
for (let p = 0; p < P.length; p++) for (const mv of [MV.SPECIAL, MV.RISE, MV.BACK]) {
  let best = 0;
  for (const hv of [0, 1]) for (const ez of [0, 1]) for (const guard of [0, 1, 2]) for (let d = 60; d <= 360; d += 20) {
    if (hv && ez) continue;
    const r = use(p, mv, hv, ez, d, guard); if (r[0] > best) best = r[0];
  }
  const slot = mv === MV.SPECIAL ? 'special' : mv === MV.RISE ? 'rise' : 'back', name = P[p].name + ' ' + P[p][slot].name;
  check(best <= 3, `${name} paints ${best} tiles in one use (at most 3)`);
  // a counter stance strikes nothing by itself; every other skill must still paint its 3, or the check above proves nothing
  check(P[p][slot].kind === 'counter' || best === 3, `${name} paints ${best} tiles at best (3 expected)`);
}
// B4 supers: one super paints at most CONFIG.SUPER_TILES (3) in all, however many of its hits land
for (let p = 0; p < P.length; p++) {
  let best = 0;
  for (const guard of [0, 1]) for (let d = 60; d <= 360; d += 20) { const r = use(p, MV.SUPER, 0, 0, d, guard); if (r[0] > best) best = r[0]; }
  check(best <= 3, `${P[p].name} ${P[p].sup.name} paints ${best} tiles in one use (at most 3)`);
}
// leo's card: Quadra's super (and the other supers set on the rival's spot) reaches about 60% of the screen, not all of it
for (let p = 0; p < P.length; p++) {
  if (!P[p].sup.onFoe) continue;
  const nm = P[p].name + ' ' + P[p].sup.name;
  check(C.SUPER_RANGE <= SCREEN * MAX_SHARE, `${nm} lands up to ${C.SUPER_RANGE} px, ${Math.round(100 * C.SUPER_RANGE / SCREEN)}% of the screen (at most 66%)`);
  check(use(p, MV.SUPER, 0, 0, 200, 0)[1] > 0, `${nm} hits at 200 px`);
  check(use(p, MV.SUPER, 0, 0, 420, 0)[1] === 0, `${nm} misses at 420 px`);
}
console.log(fails ? `TILES CHECK: FAIL ${fails} of ${n}` : `TILES CHECK: PASS (${n} of ${n})`);
process.exitCode = fails ? 1 : 0;
