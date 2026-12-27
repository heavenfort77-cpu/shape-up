// B2 specials check (2026-12-22): the 623 (rising, anti-air) and 214 specials of every painter, and (B4) each painter's own super.
// Motions 623 / 214 + punch and the easy presses forward+SP / back+SP start them; every one keeps the 0.4 s tell
// (Scream Counter catches only after it); 623 hits a jumper; low 214s need a crouch guard,
// Red Panel a standing one; Orbit Mine waits its fuse; Golden Embrace goes through a guard and a wash; Scream Counter
// catches a strike, not a shot; Dot Field bites again. Prints FAIL lines and one summary. MUT=1 runs it on a sim whose
// low specials are guarded standing (must FAIL).
'use strict';
const fs = require('fs'), path = require('path'), { motionAt } = require('./motion-input.js');
let S;
if (process.env.MUT === '1') {
  const src = fs.readFileSync(path.join(__dirname, '..', 'sim.js'), 'utf8'), bad = src.replace('const low = mv === MV.LOW || mv === MV.SWEEP || hl === 1,', 'const low = mv === MV.LOW || mv === MV.SWEEP,');
  if (bad === src) { console.log('FAIL mutation target not found'); process.exit(1); }
  const tmp = path.join(__dirname, '..', '.sim_muts_' + process.pid + '.js'); fs.writeFileSync(tmp, bad); S = require(tmp); fs.unlinkSync(tmp);
} else S = require('../sim.js');
const C = S.CONFIG, MV = S.MV, ST = S.ST, P = S.PAINTERS;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } }
// side 0 at x 400 facing right, side 1 at 400 + gap; att/def set inputs per frame
function run(pi, qi, gap, att, def, frames) {
  const g = S.makeGame(); S.resetRound(g, pi, qi);
  g.f[0].x = 400; g.f[1].x = 400 + gap; g.f[0].face = 1; g.f[1].face = -1;
  const i0 = S.makeInput(), i1 = S.makeInput(), hits = [], moves = [];
  g.onHit = (g2, a, d, mv, dmg, blocked) => hits.push({ f: g2.frame, side: a.side, mv, dmg, blocked });
  let last = -1;
  for (let f = 0; f < frames && !g.over; f++) {
    for (const k in i0) { i0[k] = false; i1[k] = false; }
    att(f, i0, g); def(f, i1, g);
    S.step(g, i0, i1);
    const a = g.f[0]; if (a.st === ST.MOVE && a.moveStart !== last) { last = a.moveStart; moves.push({ mv: a.mv, f: g.frame }); }
  }
  return { g, hits, moves };
}
const none = () => {};
// leo 12-22 (motions only): the motion, one step a frame from frame 1, then the move's own button (or another one: btn)
const press = (pi, slot, btn) => (f, i) => { motionAt(i, f, 1, P[pi], slot, 1, btn); };
const dmgOf = r => r.hits.filter(h => h.side === 0).reduce((s, h) => s + h.dmg, 0);
for (let pi = 0; pi < P.length; pi++) {
  const id = P[pi].id, q = (pi + 1) % P.length;
  for (const [mv, name] of [[MV.RISE, '623'], [MV.BACK, '214']]) {
    const t = mv === MV.RISE ? P[pi].rise : P[pi].back;
    ok(t && t.kind, `${id} ${name}: no move data`);
    const slot = mv === MV.RISE ? 'rise' : 'back', own = t.btn === 'k' ? 'lk' : 'lp', other = t.btn === 'k' ? 'lp' : 'lk';
    let r = run(pi, q, 300, press(pi, slot), none, 30);
    ok(r.moves.length && r.moves[0].mv === mv, `${id} ${name}: motion + ${own} did not start (got ${r.moves.map(m => m.mv)})`);
    // its own button only: the other family after the same motion is the motion's second skill (MORE1), never this move
    r = run(pi, q, 300, press(pi, slot, other), none, 30);
    ok(r.moves.length && r.moves[0].mv === (mv === MV.RISE ? MV.RISE2 : MV.BACK2), `${id} ${name}: motion + ${other} started it (its button is ${own})`);
    // the tell floor: no strike before TELL_MIN frames
    { const g = S.makeGame(); S.resetRound(g, pi, q); g.f[0].mv = mv; g.f[0].st = ST.MOVE; const md = S.moveData(g.f[0]);
      ok(md[0] >= C.TELL_MIN, `${id} ${name}: startup ${md[0]} under the ${C.TELL_MIN}-frame tell`); }
  }
  // a plain 236 still gives the special, not a 623 or 214
  let r = run(pi, q, 300, press(pi, 'special'), none, 30);
  ok(r.moves.length && r.moves[0].mv === MV.SPECIAL, `${id} 236: gave ${r.moves.map(m => m.mv)} not the special`);
  // 623 meets a jump-in: the rival jumps from 260 px at frame 0, the rise starts at frame 6
  const rise = P[pi].rise;
  r = run(pi, q, 220, (f, i) => { motionAt(i, f, 3, P[pi], 'rise', 1); }, (f, i) => { if (f === 0) { i.up = true; i.left = true; } }, 80);
  const aa = r.hits.find(h => h.side === 0 && h.mv === MV.RISE);
  ok(aa && !aa.blocked, `${id} 623 did not hit a jump-in (${rise.kind})`);
  // 623 whiffed is punishable: total frames at least 50
  { const g = S.makeGame(); S.resetRound(g, pi, q); g.f[0].mv = MV.RISE; const md = S.moveData(g.f[0]); ok(md[0] + md[1] + md[2] >= 50, `${id} 623 recovers too fast (${md[0] + md[1] + md[2]} frames)`); }
  // 214 per kind
  const b = P[pi].back, easy214 = press(pi, 'back');
  if (b.kind === 'melee') {
    const gap = Math.min(b.reach + Math.min(b.lunge || 0, C.LUNGE_MAX), 200) + 10;
    const stand = run(pi, q, gap, easy214, (f, i) => { i.right = true; }, 80), crouch = run(pi, q, gap, easy214, (f, i) => { i.right = true; i.down = true; }, 80);
    const hs = stand.hits.find(h => h.side === 0), hc = crouch.hits.find(h => h.side === 0);
    ok(hs && hc, `${id} 214 melee did not reach at ${gap} px`);
    if (hs && hc) {
      if (b.hl === 1) ok(!hs.blocked && hc.blocked, `${id} 214 low: standing guard blocked ${hs.blocked}, crouch guard blocked ${hc.blocked}`);
      else if (b.hl === 2) ok(hs.blocked && !hc.blocked, `${id} 214 overhead: standing guard blocked ${hs.blocked}, crouch guard blocked ${hc.blocked}`);
      else ok(hs.blocked && hc.blocked, `${id} 214 mid not blocked by a guard`);
    }
  } else if (b.kind === 'mine') {
    r = run(pi, q, b.at, easy214, none, 160);
    const h = r.hits.find(x => x.side === 0);
    ok(h && h.f >= 1 + Math.max(C.TELL_MIN, b.startup) + b.fuse, `${id} 214 mine burst at ${h && h.f}, before its fuse`);
  } else if (b.kind === 'grab') {
    for (const [what, fn] of [['guard', (f, i) => { i.right = true; }], ['wash', (f, i) => { i.df = f === 20; }]]) {
      r = run(pi, q, 90, easy214, fn, 70);
      const h = r.hits.find(x => x.side === 0 && x.mv === MV.BACK);
      ok(h && !h.blocked && r.g.f[1].st === ST.DOWN, `${id} 214 grab stopped by a ${what}`);
    }
    r = run(pi, q, 90, easy214, (f, i) => { if (f === 10) { i.up = true; } }, 70);
    ok(!r.hits.find(x => x.side === 0 && x.mv === MV.BACK), `${id} 214 grab caught a jumper`);
  } else if (b.kind === 'counter') {
    // the rival's heavy lands in the stance: caught (the rival is hit by MV.BACK, the stance owner is not hurt)
    r = run(pi, q, 100, easy214, (f, i) => { if (f === 10) i.hp = true; }, 90);
    const caught = r.hits.find(x => x.side === 0 && x.mv === MV.BACK), hurt = r.hits.find(x => x.side === 1);
    ok(caught && !hurt, `${id} 214 counter did not catch a heavy (caught ${!!caught}, hurt ${!!hurt})`);
    // a shot is not caught
    const sh = P.findIndex(p => p.special.kind === 'proj');
    r = run(pi, sh, 300, (f, i) => { motionAt(i, f, 10, P[pi], 'back', 1); }, (f, i) => { motionAt(i, f, 1, P[sh], 'special', -1); }, 90);
    ok(r.hits.find(x => x.side === 1) && !r.hits.find(x => x.side === 0), `${id} 214 counter caught a shot`);
  } else if (b.kind === 'field') {
    // the rival stands in the field: it bites more than once, and a crouch guard blocks it
    r = run(pi, q, b.at, easy214, none, 200);
    const n = r.hits.filter(x => x.side === 0).length;
    ok(n >= 2, `${id} 214 field bit ${n} times`);
    r = run(pi, q, b.at, easy214, (f, i) => { i.right = true; i.down = true; }, 200);
    ok(r.hits.filter(x => x.side === 0).every(x => x.blocked), `${id} 214 field not blocked crouching`);
    r = run(pi, q, b.at, easy214, (f, i) => { i.right = true; }, 200);
    ok(r.hits.filter(x => x.side === 0).some(x => !x.blocked), `${id} 214 field blocked standing (it is low)`);
  }
}
// light and heavy versions (KOF): the heavy button of the family starts the same skill, slower and further
for (let pi = 0; pi < P.length; pi++) for (const [slot, mv] of [['special', MV.SPECIAL], ['rise', MV.RISE], ['back', MV.BACK]]) {
  const t = P[pi][slot], hb = t.btn === 'k' ? 'hk' : 'hp', id = P[pi].id;
  const r = run(pi, (pi + 1) % P.length, 300, press(pi, slot, hb), none, 12);
  const a = r.g.f[0], hd = S.specOf(a, mv);
  ok(a.st === ST.MOVE && a.mv === mv && a.hv === 1, `${id} ${slot}: motion + ${hb} did not start the heavy version (mv ${a.mv} hv ${a.hv})`);
  ok(hd.startup === t.startup + C.HEAVY_V.startup && hd.dmg > t.dmg && hd.name === t.name, `${id} ${slot}: heavy version data ${hd.startup} ${hd.dmg}`);
}
// B4 supers: each painter's own move, started by 236236 + its button (or away + the Easy button + HP) with half the stage painted
// (MORE1: exactly the level 2 price: with more tiles the Easy button gives the level 3 super, see moves-more-check)
const fill = g => { for (let i = 0; i < C.TILES * C.SUPER_SHARE; i++) g.tiles[i] = 0; };
function runSup(pi, qi, gap, def, frames, how) {
  return run(pi, qi, gap, (f, i, g) => {
    if (f === 0) fill(g);
    if (how === 'motion') motionAt(i, f, 1, P[pi], 'sup', 1); else if (f === 1) { i.ez = i.hp = true; i.left = true; }
  }, def, frames);
}
for (let pi = 0; pi < P.length; pi++) {
  const id = P[pi].id, q = (pi + 1) % P.length, u = P[pi].sup;
  ok(u && u.name && u.kind, `${id} super: no move data`);
  for (const how of ['motion', 'easy']) {
    const r = runSup(pi, q, 300, none, 20, how);
    ok(r.moves.length && r.moves[0].mv === MV.SUPER, `${id} super ${how}: did not start (got ${r.moves.map(m => m.mv)})`);
  }
  { const g = S.makeGame(); S.resetRound(g, pi, q); g.f[0].mv = MV.SUPER; g.f[0].st = ST.MOVE; const md = S.moveData(g.f[0]); ok(md[0] >= C.TELL_MIN, `${id} super startup ${md[0]} under the tell`); }
  // no meter, no super
  { const r = run(pi, q, 300, (f, i) => { motionAt(i, f, 1, P[pi], 'sup', 1); }, none, 20); ok(!r.moves.some(m => m.mv === MV.SUPER), `${id} super started without the meter`); }
  // lands on a rival who stands still in its range; a guard blocks it (a grab super goes through); Easy deals less
  const gap = u.kind === 'melee' ? u.reach : u.kind === 'grab' ? C.BODY_W + u.reach - 20 : 260;
  let r = runSup(pi, q, gap, none, 160, 'motion');
  const h = r.hits.find(x => x.side === 0 && x.mv === MV.SUPER);
  ok(h && !h.blocked && h.dmg >= 20 && h.dmg <= 32, `${id} super did not land on a still rival at ${gap} px (dmg ${h && h.dmg})`);
  const he = runSup(pi, q, gap, none, 160, 'easy').hits.find(x => x.side === 0 && x.mv === MV.SUPER);
  ok(h && he && Math.abs(he.dmg - h.dmg * C.EASY_DMG) < 0.01, `${id} Easy super dmg ${he && he.dmg} (rolled ${h && h.dmg} x ${C.EASY_DMG})`);
  r = runSup(pi, q, gap, (f, i) => { i.right = true; }, 160, 'motion');
  const hb = r.hits.find(x => x.side === 0 && x.mv === MV.SUPER);
  if (u.kind === 'grab') ok(hb && !hb.blocked, `${id} grab super stopped by a guard`);
  else ok(hb && hb.blocked, `${id} super not blocked by a guard (${hb ? 'hit' : 'missed'})`);
  // (KO1: the super's own freeze comes first, so the dash is pressed that many steps later)
  // a set-down super can be dashed out of in its fuse (holding back near a live attack guards in place, so a walk does not leave)
  if (u.onFoe && !u.fall) {
    r = runSup(pi, q, gap, (f, i) => { if (f === 50 + C.SUPER_FREEZE || f === 52 + C.SUPER_FREEZE) i.right = true; }, 180, 'motion');
    ok(!r.hits.find(x => x.side === 0 && x.mv === MV.SUPER), `${id} set-down super caught a rival who dashed away in its fuse`);
  }
}
// rollback safety: every painter's fights with both neighbours replay the same, and a 623 or 214 shows in them (motions only: bots roll them)
function replay(p, q) {
  const B = require('../bot.js'), g = S.makeGame(); S.resetRound(g, p, q);
  const b0 = B.makeBot(B.PROFILES.expert, B.rng(3)), b1 = B.makeBot(B.PROFILES.expert, B.rng(4)), i0 = S.makeInput(), i1 = S.makeInput();
  let h = 0, n = 0; while (!g.over) { B.botInput(g, g.f[0], g.f[1], b0, i0); B.botInput(g, g.f[1], g.f[0], b1, i1); S.step(g, i0, i1); if (g.f[0].mv === MV.RISE || g.f[0].mv === MV.BACK || g.f[1].mv === MV.RISE || g.f[1].mv === MV.BACK) n++; h = (h * 31 + Math.round(g.f[0].x * 100) + g.f[1].hp * 7) % 1000000007; }
  return [h, n];
}
let used = 0;
for (let p = 0; p < P.length; p++) for (const q of [(p + 1) % P.length, (p + 6) % P.length]) {
  const a = replay(p, q), b2 = replay(p, q);
  ok(a[0] === b2[0], `same inputs gave different results (${p} vs ${q})`);
  used += a[1];
}
ok(used > 0, 'expert bots never used a 623 or 214');
console.log(`SPECIALS CHECK: ${fail ? 'FAIL ' + fail : 'PASS'} (${pass} of ${pass + fail})`);
process.exitCode = fail ? 1 : 0;
