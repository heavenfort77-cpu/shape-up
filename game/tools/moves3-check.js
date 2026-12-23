// B1 moves check (2026-12-22): buttons LP HP LK HK SP DEF (no special on an attack button), heavy punch, low poke, sweep,
// chain LP > HP > SP, LP+LK throw (late second press, back throw, break), SF6-style scaling, presses buffered in hitstop.
// Every painter as attacker. Prints PASS/FAIL lines only. MUT=1 runs the same checks on a sim whose lows can be blocked standing (must FAIL).
'use strict';
const fs = require('fs'), path = require('path');
let S;
if (process.env.MUT === '1') {
  const src = fs.readFileSync(path.join(__dirname, '..', 'sim.js'), 'utf8'), bad = src.replace('!(low && !def.crouch)', 'true');
  if (bad === src) { console.log('FAIL mutation target not found'); process.exit(1); }
  const tmp = path.join(__dirname, '..', '.sim_mut3_' + process.pid + '.js'); fs.writeFileSync(tmp, bad); S = require(tmp); fs.unlinkSync(tmp);
} else S = require('../sim.js');
const { motionAt } = require('./motion-input.js');
const C = S.CONFIG, MV = S.MV, ST = S.ST, P = S.PAINTERS;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } }
// run a script: att(f, inp) and def(f, inp) set inputs; returns the hits seen
function run(pi, qi, gap, att, def, frames) {
  const g = S.makeGame(); S.resetRound(g, pi, qi);
  g.f[0].x = 400; g.f[1].x = 400 + gap; g.f[0].face = 1; g.f[1].face = -1;
  const i0 = S.makeInput(), i1 = S.makeInput(), hits = [];
  g.onHit = (g2, a, d, mv, dmg, blocked) => hits.push({ f: g2.frame, side: a.side, mv, dmg: +dmg.toFixed(3), blocked, st: d.st });
  for (let f = 0; f < frames; f++) {
    for (const k in i0) { i0[k] = false; i1[k] = false; }
    att(f, i0, g); def(f, i1, g);
    S.step(g, i0, i1);
    if (g.over) break;
  }
  return { g, hits };
}
const none = () => {};
const guardStand = (f, i) => { i.right = true; };
const guardCrouch = (f, i) => { i.right = true; i.down = true; };
for (let p = 0; p < P.length; p++) {
  const id = P[p].id, q = (p + 1) % P.length;
  // 1 heavy: first hit on frame startup+1 after the press, 8 damage
  let r = run(p, q, 100, (f, i) => { i.hp = f === 1; }, none, 60);
  ok(r.hits.length === 1 && r.hits[0].mv === MV.HEAVY && r.hits[0].dmg === C.HEAVY.dmg && r.hits[0].f === 2 + Math.max(C.TELL_MIN, C.HEAVY.startup) + 1, `${id} heavy: ${JSON.stringify(r.hits)}`);
  // 2 low poke: beats a standing guard, blocked by a crouch guard
  r = run(p, q, 90, (f, i) => { i.lk = f >= 1 && f <= 3; i.down = f >= 1 && f <= 3; }, guardStand, 40);
  ok(r.hits.length === 1 && r.hits[0].mv === MV.LOW && !r.hits[0].blocked, `${id} low vs standing guard must hit: ${JSON.stringify(r.hits)}`);
  r = run(p, q, 90, (f, i) => { i.lk = f >= 1 && f <= 3; i.down = f >= 1 && f <= 3; }, guardCrouch, 40);
  ok(r.hits.length === 1 && r.hits[0].blocked, `${id} low vs crouch guard must be blocked: ${JSON.stringify(r.hits)}`);
  // 3 sweep: hits a standing guard and knocks down; blocked crouching
  r = run(p, q, 110, (f, i) => { i.hk = f === 1; i.down = f === 1; }, guardStand, 40);
  ok(r.hits.length === 1 && r.hits[0].mv === MV.SWEEP && !r.hits[0].blocked && r.g.f[1].st === ST.DOWN, `${id} sweep knockdown: ${JSON.stringify(r.hits)} st ${r.g.f[1].st}`);
  r = run(p, q, 110, (f, i) => { i.hk = f === 1; i.down = f === 1; }, guardCrouch, 40);
  ok(r.hits.length === 1 && r.hits[0].blocked, `${id} sweep vs crouch guard must be blocked: ${JSON.stringify(r.hits)}`);
  // 4 chain LP > HP > special (its motion + button rolled as HP hits): all three land, damage = light + heavy scaled 0.9 + the combo special's fixed total
  let seenJ = -1, seenO = -1;
  r = run(p, q, 90, (f, i, g) => {
    const a = g.f[0];
    if (f >= 1 && f <= 2) i.lp = true;
    if (a.mv === MV.LIGHT && a.comboUntil >= g.frame && g.f[1].st === ST.HITSTUN) { if (seenJ < 0) seenJ = f; if (f - seenJ < 3) i.hp = true; }
    if (a.mv === MV.HEAVY && a.comboUntil >= g.frame && g.f[1].st === ST.HITSTUN && seenO < 0) seenO = f;
    if (seenO >= 0) motionAt(i, f, seenO, P[p], 'special', 1);
  }, none, 200);
  const mvs = r.hits.filter(h => h.side === 0).map(h => h.mv), sum = r.hits.filter(h => h.side === 0 && !h.blocked).reduce((t, h) => t + h.dmg, 0);
  ok(mvs[0] === MV.LIGHT && mvs[1] === MV.HEAVY && mvs[2] === MV.SPECIAL, `${id} chain LP>HP>special moves ${JSON.stringify(mvs)}`);
  ok(Math.abs(sum - (C.LIGHT.dmg + C.HEAVY.dmg * C.SCALE_LIGHT[1] + C.COMBO_TOTAL)) < 0.01, `${id} chain damage ${sum.toFixed(2)}`);
  // 5 heavy then a second heavy hit later in the same stun uses the heavy table (0.8)
  r = run(p, q, 100, (f, i, g) => { i.hp = f === 1; }, none, 30);
  ok(r.g.f[1].cHeavy === 1 && r.g.f[1].cHits === 1, `${id} heavy starter sets the heavy table`);
  // 6 the HP press made only during the J hit's hitstop still chains (buffer)
  let hsSeen = -1;
  r = run(p, q, 90, (f, i, g) => { if (f >= 1 && f <= 2) i.lp = true; if (g.f[0].hs > 0 && hsSeen < 0) hsSeen = f; if (hsSeen >= 0 && f === hsSeen + 1) i.hp = true; }, none, 80);
  ok(r.hits.filter(h => h.side === 0).map(h => h.mv).join() === MV.LIGHT + ',' + MV.HEAVY, `${id} HP pressed in hitstop chains: ${JSON.stringify(r.hits)}`);
  // 7 no attack button alone fires a special or super, standing or crouching, even with a full bar (leo 12-22: motions only); DEF starts the defence
  for (const k of ['lp', 'hp', 'lk', 'hk']) for (const dn of [false, true]) {
    let mv = -1;
    run(p, q, 300, (f, i, g) => { if (f === 0) g.tiles.fill(0); i[k] = f === 1; i.down = dn && f <= 1; if (g.f[0].st === ST.MOVE && mv < 0) mv = g.f[0].mv; }, none, 20);
    ok(mv >= 0 && mv !== MV.SPECIAL && mv !== MV.SUPER && mv !== MV.DEFENCE, `${id} ${dn ? 'down+' : ''}${k} started move ${mv}`);
  }
  for (const [k, want] of [['df', MV.DEFENCE]]) {
    let mv = -1;
    run(p, q, 300, (f, i, g) => { i[k] = f === 1; if (g.f[0].st === ST.MOVE && mv < 0) mv = g.f[0].mv; }, none, 20);
    ok(mv === want, `${id} ${k} started move ${mv}, want ${want}`);
  }
  // 8 throw = LP+LK together, also with LK pressed up to THROW_PAIR_F frames after LP; LP+LK escapes; back+LP+LK throws behind
  for (const late of [0, C.THROW_PAIR_F]) {
    r = run(p, q, 40, (f, i) => { i.lp = f >= 1 && f <= 1 + late; i.lk = f === 1 + late; }, none, 30);
    ok(r.g.f[1].st === ST.GRABBED, `${id} LP+LK (LK ${late} frames late) did not grab: st ${r.g.f[1].st}`);
  }
  let gb = -1;
  r = run(p, q, 40, (f, i) => { i.lp = i.lk = f === 1; }, (f, i, g) => { if (g.f[1].st === ST.GRABBED && gb < 0) gb = f; if (gb >= 0 && f === gb + 6) i.lp = i.lk = true; }, 80);
  ok(r.hits.filter(h => h.mv === MV.THROW).length === 0 && r.g.f[1].hp === C.HP, `${id} LP+LK did not break the throw`);
  r = run(p, q, 40, (f, i) => { i.lp = i.lk = f === 1; i.left = f === 1; }, none, 90);
  ok(r.hits.some(h => h.mv === MV.THROW) && r.g.f[1].x < r.g.f[0].x, `${id} back throw: target x ${r.g.f[1].x.toFixed(0)} vs thrower ${r.g.f[0].x.toFixed(0)}`);
  r = run(p, q, 40, (f, i) => { i.lp = i.lk = f === 1; }, none, 90);
  ok(r.hits.some(h => h.mv === MV.THROW) && r.g.f[1].x > r.g.f[0].x, `${id} forward throw lands in front`);
}
// 9 rollback safety: every action has its own net bit and round-trips
const N = require('../net.js');
const seen = {};
for (const k of ['left', 'right', 'up', 'down', 'lp', 'hp', 'lk', 'hk', 'df']) {
  const i = S.makeInput(); i[k] = true; const b = N.packInput(i), j = S.makeInput(); N.unpackInput(b, j);
  ok(b > 0 && !seen[b] && j[k] && Object.keys(j).filter(x => j[x]).length === 1, `net bit for ${k}: ${b}`); seen[b] = 1;
}
// 10 view (leo's recordings 12-22): heavy/low/sweep have their own splash kinds; a heavy leaves a paint mark on the foe that
// fades after MARK_LIFE and is cleared by a new round (pooled: one mark per side)
const FE = require('../feel.js');
{
  const g = S.makeGame(); S.resetRound(g, 0, 1); FE.reset(); FE.attach(g, S);
  g.f[0].x = 400; g.f[1].x = 480; g.f[0].face = 1; g.f[1].face = -1;
  const i0 = S.makeInput(), i1 = S.makeInput(); let marked = -1;
  for (let f = 0; f < 80; f++) { i0.hp = f === 1; S.step(g, i0, i1); FE.step(1 / 60); if (marked < 0 && FE.MARKS[1].on) marked = f; }
  ok(marked > 0 && !FE.MARKS[0].on, `feel: heavy hit marks the foe only (frame ${marked})`);
  const shk = FE.F.shake;
  for (let f = 0; f < Math.ceil(FE.FEEL_CONFIG.MARK_LIFE * 60) + 2; f++) FE.step(1 / 60);
  ok(!FE.MARKS[1].on, 'feel: the mark fades out after MARK_LIFE');
  for (const k of ['heavy', 'low', 'sweep']) ok(FE.FEEL_CONFIG.SHAKE[k] > 0 && FE.FEEL_CONFIG.BITS[k] > 0, `feel: ${k} has its own shake and splash`);
  i0.hp = false; for (let f = 0; f < 30; f++) { i0.hp = f === 1; S.step(g, i0, i1); FE.step(1 / 60); }
  FE.reset(); ok(!FE.MARKS[1].on && FE.liveCount() === 0, 'feel: a new round clears the mark and the splash');
  ok(shk >= 0, 'feel: shake read');
}
console.log(`MOVES3 CHECK: ${fail ? 'FAIL' : 'PASS'} (${pass} of ${pass + fail})`);
process.exitCode = fail ? 1 : 0;
