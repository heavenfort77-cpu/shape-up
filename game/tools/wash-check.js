// B2 Wash Guard check (2026-12-22): L raises the painter's own paint; a hit on it costs owned stage tiles instead of health,
// is thin (chip) with too few tiles, and a fresh wash (first CONFIG.WASH.fresh active frames) soaks: the attacker's tiles turn,
// plus each painter's soak. Stops highs, lows, air attacks and shots; a throw goes through. Every painter as defender.
// Prints FAIL lines and one summary. MUT=1 runs it on a sim whose wash costs nothing (must FAIL).
'use strict';
const fs = require('fs'), path = require('path'), { motionAt } = require('./motion-input.js');
let S;
if (process.env.MUT === '1') {
  const src = fs.readFileSync(path.join(__dirname, '..', 'sim.js'), 'utf8'), bad = src.replace('else if (owned(g, def.side) >= cost) washTiles(g, def.side, x, cost, -1);', 'else if (owned(g, def.side) >= cost) d = 0;');
  if (bad === src) { console.log('FAIL mutation target not found'); process.exit(1); }
  const tmp = path.join(__dirname, '..', '.sim_mutw_' + process.pid + '.js'); fs.writeFileSync(tmp, bad); S = require(tmp); fs.unlinkSync(tmp);
} else S = require('../sim.js');
const C = S.CONFIG, MV = S.MV, ST = S.ST, P = S.PAINTERS, W = C.WASH;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } }
const own = (g, s) => { let n = 0; for (let i = 0; i < C.TILES; i++) if (g.tiles[i] === s) n++; return n; };
// attacker side 0 at x 400, defender side 1; tiles: the left half the attacker's, the right half the defender's (or none)
function run(pi, qi, gap, att, def, frames, defTiles) {
  const g = S.makeGame(); S.resetRound(g, pi, qi);
  g.f[0].x = 400; g.f[1].x = 400 + gap; g.f[0].face = 1; g.f[1].face = -1;
  for (let i = 0; i < C.TILES; i++) g.tiles[i] = i < C.TILES / 2 ? 0 : (defTiles === false ? -1 : 1);
  const i0 = S.makeInput(), i1 = S.makeInput(), hits = [], log = [];
  g.onHit = (g2, a, d, mv, dmg, blocked) => hits.push({ f: g2.frame, side: a.side, mv, dmg: +dmg.toFixed(3), blocked });
  for (let f = 0; f < frames; f++) {
    for (const k in i0) { i0[k] = false; i1[k] = false; }
    att(f, i0, g); def(f, i1, g);
    S.step(g, i0, i1);
    log.push({ hs0: g.f[0].hs, st0: g.f[0].st });
    if (g.over) break;
  }
  return { g, hits, log };
}
const none = () => {};
// the frame the heavy lands with no defence, to time the wash against it
const base = run(0, 1, 100, (f, i) => { i.hp = f === 1; }, none, 60);
const HIT_F = base.hits.length ? base.hits[0].f : -1;
ok(HIT_F > 0, 'heavy reference hit not found');
for (let q = 0; q < P.length; q++) {
  const id = P[q].id, p = (q + 1) % P.length, soak = P[q].defence.soak;
  ok(['reflect', 'stop', 'glance', 'gild', 'carry', 'wrap', 'scatter'].includes(soak), `${id}: soak ${soak}`);
  // 1 early wash: the heavy costs costHeavy tiles, no health
  let r = run(p, q, 100, (f, i) => { i.hp = f === 1; }, (f, i) => { i.df = f === HIT_F - 20; }, 60);
  ok(r.hits.length === 1 && r.hits[0].dmg === 0 && r.g.f[1].hp === 100 && own(r.g, 1) === C.TILES / 2 - W.costHeavy && own(r.g, 0) === C.TILES / 2,
    `${id} wash vs heavy: hits ${JSON.stringify(r.hits)} hp ${r.g.f[1].hp} tiles ${own(r.g, 1)}/${own(r.g, 0)}`);
  ok(r.g.f[1].st !== ST.HITSTUN, `${id} wash vs heavy: defender in hitstun`);
  // 2 thin wash: no tiles, so chip as a block
  r = run(p, q, 100, (f, i) => { i.hp = f === 1; }, (f, i) => { i.df = f === HIT_F - 20; }, 60, false);
  ok(r.hits.length === 1 && Math.abs(r.g.f[1].hp - (100 - C.HEAVY.dmg * C.CHIP)) < 0.01, `${id} thin wash: hp ${r.g.f[1].hp}`);
  // 3 fresh wash: no cost, the attacker's tiles turn (Gilda gilds more), plus the soak
  r = run(p, q, 100, (f, i) => { i.hp = f === 1; }, (f, i) => { i.df = f === HIT_F - 4; }, 60);
  const steal = soak === 'gild' ? W.gild : W.steal, extra = soak === 'scatter' ? W.scatter : 0;
  ok(r.g.f[1].hp === 100 && own(r.g, 0) <= C.TILES / 2 - steal && own(r.g, 0) >= C.TILES / 2 - steal - extra && own(r.g, 1) === C.TILES / 2 + steal + extra,
    `${id} fresh wash: hp ${r.g.f[1].hp} tiles def ${own(r.g, 1)} att ${own(r.g, 0)}`);
  if (soak === 'stop') ok(r.log.some(l => l.hs0 >= C.HITSTOP.block + W.stop - 1), `${id} soak stop: attacker not frozen longer`);
  if (soak === 'wrap') ok(r.log.some(l => l.st0 === ST.HITSTUN), `${id} soak wrap: attacker never staggered`);
  // 4 lows and air attacks are stopped too (the wash is not a stand or crouch guard)
  r = run(p, q, 90, (f, i) => { i.down = true; i.lk = f === 1; }, (f, i) => { i.df = f === 1; }, 40);
  ok(r.hits.length === 1 && r.g.f[1].hp === 100, `${id} wash vs low poke: ${JSON.stringify(r.hits)} hp ${r.g.f[1].hp}`);
  r = run(p, q, 70, (f, i) => { i.up = f === 1; i.right = f === 1; if (f > 12 && f < 30) i.lp = true; }, (f, i) => { i.df = f === 8; }, 60);
  ok(r.hits.every(h => h.blocked) && r.g.f[1].hp === 100, `${id} wash vs air attack: ${JSON.stringify(r.hits)} hp ${r.g.f[1].hp}`);
  // 5 a throw goes through
  r = run(p, q, 40, (f, i) => { i.lp = i.lk = f === 6; }, (f, i) => { i.df = f === 1; }, 90);
  ok(r.hits.some(h => h.mv === MV.THROW && !h.blocked) && r.g.f[1].hp < 100, `${id} throw through the wash: ${JSON.stringify(r.hits)}`);
}
// 6 shots: Nocturne's fresh wash sends a shot back as hers; another painter's wash takes it (no health)
{
  const shooter = P.findIndex(x => x.special.kind === 'proj' && x.id !== 'swirl'), noct = P.findIndex(x => x.id === 'swirl'), other = P.findIndex(x => x.defence.soak === 'stop');
  const shot = (f, i) => { motionAt(i, f, 1, P[shooter], 'special', 1); };
  const ref = run(shooter, other, 300, shot, none, 120), hf = ref.hits.length ? ref.hits[0].f : -1;
  ok(hf > 0, 'shot reference hit not found');
  let r = run(shooter, noct, 300, shot, (f, i) => { i.df = f === hf - 4; }, 200);
  ok(r.g.f[1].hp === 100 && (r.g.proj.some(x => x.on && x.owner === 1) || r.hits.some(h => h.side === 1)), `Nocturne fresh wash did not send the shot back: ${JSON.stringify(r.hits)}`);
  r = run(shooter, other, 300, shot, (f, i) => { i.df = f === hf - 20; }, 120);
  ok(r.g.f[1].hp === 100 && r.hits.length >= 1 && r.hits[0].dmg === 0, `wash vs shot: ${JSON.stringify(r.hits)} hp ${r.g.f[1].hp}`);
}
// 7 a multi-hit move pays once (Pointelle's 6-dot rush)
{
  const dot = P.findIndex(x => (x.special.multi || 1) > 1), q = (dot + 1) % P.length;
  const r = run(dot, q, 120, (f, i) => { motionAt(i, f, 1, P[dot], 'special', 1); }, (f, i) => { i.df = f === 1; }, 90);
  ok(r.hits.length > 1 && own(r.g, 1) === C.TILES / 2 - W.costHeavy, `multi-hit pays once: hits ${r.hits.length} tiles ${own(r.g, 1)}`);
}
console.log(`WASH CHECK: ${fail ? 'FAIL' : 'PASS'} (${pass} of ${pass + fail})`);
process.exitCode = fail ? 1 : 0;
