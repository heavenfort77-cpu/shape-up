// N1 moves check: crouch, dash, air attack, throw, throw break, combo, for all 7 painters. Prints PASS/FAIL lines only.
// Usage: node tools/moves2-check.js
'use strict';
const S = require('../sim.js'), { motionAt } = require('./motion-input.js');
const { CONFIG: C, PAINTERS: P, ST, MV } = S;
let fails = 0, passes = 0;
const ok = (cond, what) => { if (cond) passes++; else { fails++; console.log('FAIL ' + what); } };

// a fight with scripted inputs: fn(frame, i0, i1) sets inputs each frame
function run(p0, p1, gap, frames, fn, onHit) {
  const g = S.makeGame(); S.resetRound(g, p0, p1);
  g.f[0].x = 400; g.f[1].x = 400 + gap;
  const i0 = S.makeInput(), i1 = S.makeInput(), hits = [];
  g.onHit = (g, att, def, mv, dmg, blocked, isProj, start) => { hits.push({ f: g.frame, side: att.side, mv, dmg, blocked, w: g.frame - start }); };
  for (let k = 0; k < frames && !g.over; k++) {
    for (const i of [i0, i1]) for (const key in i) i[key] = false;
    fn(g.frame, i0, i1, g);
    S.step(g, i0, i1);
    if (onHit) onHit(g);
  }
  return { g, hits };
}
const fwd0 = i => { i.right = true; }, back1 = i => { i.right = true; };

for (let pi = 0; pi < P.length; pi++) {
  const id = P[pi].id;
  // 1 crouch ducks a standing poke; standing takes it
  let r = run(pi, 0, 80, 40, (f, a, b) => { if (f === 0) a.lp = true; b.down = true; });
  ok(r.hits.filter(h => h.side === 0).length === 0, `${id} crouch did not duck a poke`);
  r = run(pi, 0, 80, 40, (f, a) => { if (f === 0) a.lp = true; });
  ok(r.hits.filter(h => h.side === 0 && !h.blocked).length === 1, `${id} standing poke missed`);
  // 2 air attack: overhead (beats crouch guard), blocked standing, never active before 0.4 s after take-off
  for (const [guard, wantBlocked] of [['crouch', false], ['stand', true]]) {
    r = run(pi, 0, 150, 90, (f, a, b) => { if (f === 0) { a.up = true; a.right = true; } if (f > 0) a.lp = true; back1(b); if (guard === 'crouch') b.down = true; });
    const h = r.hits.filter(h => h.side === 0 && h.mv === MV.AIR);
    ok(h.length === 1 && h[0].blocked === wantBlocked, `${id} air attack vs ${guard} guard: ${JSON.stringify(h)}`);
    if (h.length) ok(h[0].w >= C.TELL_MIN, `${id} air attack warning ${h[0].w} frames < ${C.TELL_MIN}`);
  }
  // 3 throw beats a standing and a crouching guard; the toss lands after the 0.4 s hold, then a knockdown
  for (const crouch of [false, true]) {
    r = run(pi, 0, 80, 120, (f, a, b) => { if (f === 0) { a.lp = true; a.lk = true; } back1(b); b.down = crouch; });
    const h = r.hits.filter(h => h.side === 0 && h.mv === MV.THROW);
    ok(h.length === 1 && h[0].dmg === C.THROW.dmg && h[0].w >= C.TELL_MIN, `${id} throw vs ${crouch ? 'crouch' : 'stand'} guard: ${JSON.stringify(h)}`);
  }
  // 4 throw break: L pressed inside the hold, no damage
  let grabAt = -1;
  r = run(pi, 0, 80, 120, (f, a, b, g) => { if (f === 0) { a.lp = true; a.lk = true; } if (g.f[1].st === ST.GRABBED && grabAt < 0) grabAt = f; if (grabAt >= 0 && f === grabAt + 12) { b.lp = true; b.lk = true; } });
  ok(grabAt >= 0 && r.hits.length === 0 && r.g.f[1].hp === C.HP, `${id} throw break failed (grab ${grabAt}, hits ${r.hits.length})`);
  // 5 throw whiff is punishable (recovery > poke startup) and a fighter in blockstun cannot be grabbed
  r = run(pi, 0, 200, 60, (f, a) => { if (f === 0) { a.lp = true; a.lk = true; } });
  ok(r.hits.length === 0 && S.moveData({ p: P[pi], mv: MV.THROW, grab: 0 })[2] > C.LIGHT.startup + 10, `${id} throw whiff`);
  // 6 dash: double tap forward covers DASH_PX in DASH_F frames, back-dash BACKDASH_PX; ends idle
  for (const dir of [1, -1]) {
    let x0 = 0, startF = -1;
    r = run(pi, 0, 250, 40, (f, a, b, g) => { if (f === 0 || f === 3) { if (dir > 0) a.right = true; else a.left = true; } if (f === 3) x0 = g.f[0].x; });
    const want = dir > 0 ? C.DASH_PX : C.BACKDASH_PX, moved = (r.g.f[0].x - x0) * dir;
    ok(Math.abs(moved - want) < 0.001 && r.g.f[0].st === ST.IDLE, `${id} dash ${dir > 0 ? 'fwd' : 'back'} moved ${moved.toFixed(2)} px, want ${want}`);
  }
  // 6b dash window (FP1 M4): taps 12 frames (0.2 s) apart must dash; 30 frames (0.5 s) apart is two walks, no dash
  // held: frames the first press is held. 12 held then a quick re-press = a walk, no dash
  for (const [gapF, want, held] of [[12, true, 1], [30, false, 1], [14, false, 12]]) {
    let dashed = false;
    run(pi, 0, 250, gapF + 4, (f, a) => { if (f < held || f === gapF) a.right = true; }, g => { if (g.f[0].st === ST.DASH) dashed = true; });
    ok(dashed === want, `${id} dash taps ${gapF} frames apart: dashed ${dashed}, want ${want}`);
  }
  // 7 combo: LP hits, the special's motion + button rolled at once; the special lands while the defender is still in hitstun (no gap)
  let freed = false;
  r = run(pi, 0, 80, 140, (f, a, b, g) => { a.lp = f === 0; if (f > 0 && f < 12) motionAt(a, f, 1 + 4 * Math.floor((f - 1) / 4), P[pi], 'special', 1); }, g => { if (g.f[1].st === ST.IDLE && g.f[1].hp < C.HP && !freed) freed = g.frame; });
  const hs = r.hits.filter(h => h.side === 0);
  const sp = hs.filter(h => h.mv === MV.SPECIAL);
  ok(hs.length >= 2 && hs[0].mv === MV.LIGHT && sp.length >= 1 && !sp[0].blocked && (!freed || freed > sp[0].f), `${id} combo LP > special did not connect: ${JSON.stringify(hs.slice(0, 3))} freed ${freed}`);
}
// 9 motion inputs (leo 12-22: no special button): down, down-forward, forward + the special's button = special; twice + the super's
// button = super; too slow = a plain normal; the other button family does not fire it
for (let pi = 0; pi < P.length; pi++) {
  const id = P[pi].id, seq = [[1, 0], [1, 0], [1, 1], [1, 1], [0, 1]];
  const bs = P[pi].special.btn === 'k' ? 'lk' : 'lp', bo = bs === 'lk' ? 'lp' : 'lk', bu = P[pi].sup.btn === 'k' ? 'hk' : 'hp';
  const motionRun = (gapEach, button, twice, meter) => {
    let started = -1, mv = -1;
    const steps = twice ? seq.concat(seq) : seq, at = k => k * gapEach;
    const r = run(pi, 0, 300, 20 + steps.length * gapEach, (f, a, b, g) => {
      if (meter && f === 0) g.tiles.fill(0);
      for (let k = 0; k < steps.length; k++) if (f === at(k)) { a.down = !!steps[k][0]; a.right = !!steps[k][1]; }
      if (f === at(steps.length - 1) + 1) a[button] = true;
      if (g.f[0].st === ST.MOVE && started < 0) { started = f; mv = g.f[0].mv; }
    });
    return mv;
  };
  // returns the move the motion started
  ok(motionRun(1, bs, false, false) === MV.SPECIAL, `${id} motion special not read`);
  ok(motionRun(14, bs, false, false) === MV.LIGHT, `${id} slow motion (14 frames a step) still read as motion`);
  ok(motionRun(1, bu, true, true) === MV.SUPER, `${id} motion super not read`);
  ok(motionRun(1, bs, false, true) === MV.SPECIAL, `${id} single motion with a full bar gave the super`);
  // MORE1 2026-12-26: the other button after the same motion is the motion's second skill (it was a plain normal before)
  ok(motionRun(1, bo, false, false) === MV.SPECIAL2, `${id} the other button after the motion did not give the second special`);
  ok(!('sp' in S.makeInput()), `${id}: the input still has a special button`);
}
// 8 rollback safety: the same inputs give the same bits twice; input bit for down round-trips
const N = require('../net.js'), inp = S.makeInput(), back = S.makeInput(); inp.down = true; inp.lp = true; N.unpackInput(N.packInput(inp), back);
ok(back.down && back.lp && !back.up, 'down bit does not round-trip');
function replay() {
  const { rng, makeBot, botInput, PROFILES } = require('../bot.js');
  const g = S.makeGame(); S.resetRound(g, 1, 4); const b0 = makeBot(PROFILES.expert, rng(7)), b1 = makeBot(PROFILES.average, rng(9)), i0 = S.makeInput(), i1 = S.makeInput();
  let h = 0; while (!g.over) { botInput(g, g.f[0], g.f[1], b0, i0); botInput(g, g.f[1], g.f[0], b1, i1); S.step(g, i0, i1); h = (h * 31 + Math.round(g.f[0].x * 1000) + g.f[1].hp * 7 + g.f[1].st) % 1000000007; }
  return h + ':' + g.frame;
}
ok(replay() === replay(), 'same inputs gave different results');
// 9 a guard holds through blockstun: a second hit that lands before the stun ends is blocked (B2: shots now meet washes,
// so the bot sweep alone stopped making this case; set up directly here)
for (let pi = 0; pi < P.length; pi++) {
  const r = run(pi, 0, 80, 40, (f, a, b, g) => { if (f === 0) { g.f[1].st = ST.BLOCKSTUN; g.f[1].stun = 40; a.lp = true; } b.right = true; });
  const h = r.hits.find(x => x.side === 0);
  ok(h && h.blocked, `${P[pi].id} poke landed unblocked on a fighter in blockstun`);
}
console.log(`MOVES2 CHECK: ${fails ? 'FAIL ' + fails : 'PASS'} (${passes} of ${passes + fails})`);
process.exitCode = fails ? 1 : 0;
