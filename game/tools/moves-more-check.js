// MORE1 check (leo 2026-12-26): 6 specials and 3 supers per painter on the same buttons. For every painter: each motion gives one move on a punch and another
// on a kick; every opener keeps its tell; heavy versions; what each new kind of move does; the three supers' motions, prices and Easy choice.
// Also: the move counter has room for every move, names are all different, and a match with them replays the same. MUT=1 = level 3 super at the level 2 price (must FAIL).
'use strict';
const fs = require('fs'), path = require('path'), { motionAt } = require('./motion-input.js');
const G = path.join(__dirname, '..');
let S;
if (process.env.MUT === '1') {
  const src = fs.readFileSync(path.join(G, 'sim.js'), 'utf8'), bad = src.replace('fam(P, MV.SUPER3, punch, kick) && share >= CONFIG.SUPER3_SHARE', 'fam(P, MV.SUPER3, punch, kick) && share >= CONFIG.SUPER_SHARE');
  if (bad === src) { console.log('FAIL mutation target not found'); process.exit(1); }
  const tmp = path.join(G, '.sim_mutm_' + process.pid + '.js'); fs.writeFileSync(tmp, bad); S = require(tmp); fs.unlinkSync(tmp);
} else S = require('../sim.js');
const C = S.CONFIG, MV = S.MV, ST = S.ST, P = S.PAINTERS, N = P.length;
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } }
// side 0 at x 300 facing right, the rival gap px away; own = tiles painted by side 0 at the start
function run(pi, qi, gap, own, att, def, frames) {
  const g = S.makeGame(); S.resetRound(g, pi, qi); g.f[0].x = 300; g.f[1].x = 300 + gap; g.f[0].face = 1; g.f[1].face = -1;
  for (let i = 0; i < C.TILES; i++) g.tiles[i] = i < own ? 0 : -1;
  const i0 = S.makeInput(), i1 = S.makeInput(), r = { g, hits: [], moves: [], x: [], own: [] }; let last = -1;
  g.onHit = (g2, a, d, mv, dmg, blocked, isProj) => r.hits.push({ f: g2.frame, side: a.side, mv, dmg, blocked, isProj, st: d.st });
  for (let f = 0; f < frames && !g.over; f++) {
    for (const k in i0) { i0[k] = false; i1[k] = false; }
    att(f, i0, g); def(f, i1, g); S.step(g, i0, i1); r.x.push([g.f[0].x, g.f[1].x]); r.own.push(g.tiles.filter(t => t === 0).length);
    const a = g.f[0]; if (a.st === ST.MOVE && a.moveStart !== last) { last = a.moveStart; r.moves.push(a.mv); }
  }
  return r;
}
const none = () => {}, roll = (pi, slot, btn, f0) => (f, i) => { motionAt(i, f, f0 || 1, P[pi], slot, 1, btn); };
const mine = (r, mv) => r.hits.filter(h => h.side === 0 && h.mv === mv);
const data = (pi, mv) => { const g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % N); g.f[0].st = ST.MOVE; g.f[0].mv = mv; const m = S.moveData(g.f[0]); return [m[0], m[1], m[2]]; };
const PAIRS = [['special', 'special2', MV.SPECIAL, MV.SPECIAL2], ['rise', 'rise2', MV.RISE, MV.RISE2], ['back', 'back2', MV.BACK, MV.BACK2]];

// 1. the numbers leo asked for: 6 specials and 3 supers each, all with their own name
const names = new Set(); let count = 0;
for (const p of P) for (const s of S.SLOT) if (s) { count++; ok(p[s] && p[s].name && p[s].kind, `${p.id} ${s}: no move`); names.add(p[s] && p[s].name); }
ok(count === N * 9 && names.size === count, `${count} moves, ${names.size} names, expected ${N * 9}`);
ok(+/MOVE_SLOTS = (\d+)/.exec(fs.readFileSync(path.join(G, 'modes.js'), 'utf8'))[1] >= S.MOVE_NAMES.length, 'modes.js MOVE_SLOTS is smaller than the number of moves');

for (let pi = 0; pi < N; pi++) {
  const p = P[pi], id = p.id, q = (pi + 1) % N;
  // 2. each motion: one family of buttons gives one move, the other family the other; light and heavy
  for (const [s1, s2, m1, m2] of PAIRS) {
    ok((p[s1].btn === 'k') !== (p[s2].btn === 'k'), `${id} ${s1} and ${s2} sit on the same buttons`);
    for (const [s, m] of [[s1, m1], [s2, m2]]) for (const hv of [0, 1]) {
      const b = p[s].btn === 'k' ? (hv ? 'hk' : 'lk') : hv ? 'hp' : 'lp', r = run(pi, q, 400, 0, roll(pi, s, b), none, 12), a = r.g.f[0];
      ok(r.moves[0] === m && a.mv === m && !!a.hv === !!hv, `${id} ${s} + ${b}: got move ${r.moves} heavy ${a.hv}`);
    }
    // 3. the tell: 0.4 s for whatever can hurt, STEP_MIN for a step, Gold Leaf and the shot stance, which cannot
    const soft = /^(step|paint)$/.test(p[s2].kind) || p[s2].shots; ok(data(pi, m2)[0] >= (soft ? C.STEP_MIN : C.TELL_MIN), `${id} ${s2}: wind-up ${data(pi, m2)[0]}`);
  }
  // 4. what each new special does
  for (const [s, m] of [['special2', MV.SPECIAL2], ['rise2', MV.RISE2], ['back2', MV.BACK2]]) {
    const d = p[s], go = roll(pi, s), what = `${id} ${s} (${d.name})`;
    if (d.kind === 'step') {
      let r = run(pi, q, d.dist > 0 ? 90 : 300, 0, go, none, 60); const moved = r.x[59][0] - 300;
      ok(Math.abs(moved) > 60 && moved > 0 === d.dist > 0 && !r.hits.length, `${what}: moved ${moved.toFixed(0)}, hits ${r.hits.length}`);
      if (d.dist > 0) ok(r.x[59][0] > r.x[59][1], `${what}: did not pass the rival`);
      // a shot goes through the loose body, and hits one who stands still
      const sh = P.findIndex(x => x.id === 'swirl'); let safe = 0;
      for (let f0 = 1; f0 < 40; f0++) { r = run(pi, sh, 260, 0, roll(pi, s, null, f0), roll2(sh, 'special', 1), 90); if (r.moves.includes(m) && !r.hits.some(h => h.side === 1)) safe++; }
      if (d.dist > 0) ok(safe >= 1, `${what}: never lets a shot through`);
    } else if (d.kind === 'paint') {
      const r = run(pi, q, 120, 0, go, none, 60); ok(r.own[59] === d.tiles && !r.hits.length, `${what}: painted ${r.own[59]} tiles, hits ${r.hits.length}`);
    } else if (d.kind === 'grab') {
      let r = run(pi, q, 90, 0, go, none, 70); ok(!mine(r, m).length, `${what}: caught a rival on the ground`);
      let got = 0; for (let j = 1; j < 30; j++) { r = run(pi, q, 90, 0, go, (f, i) => { i.up = f === j; }, 90); if (mine(r, m).length) got++; } ok(got >= 3, `${what}: caught a jumper at ${got} of 29 timings`);
    } else if (d.kind === 'counter') {
      const sh = P.findIndex(x => x.id === 'swirl'); let back = 0, r;
      for (let f0 = 1; f0 < 40; f0++) { r = run(pi, sh, 260, 0, roll(pi, s, null, f0), roll2(sh, 'special', 1), 140); if (r.hits.some(h => h.side === 0) && !r.hits.some(h => h.side === 1)) back++; }
      ok(back >= 3, `${what}: sent a shot back at ${back} of 39 timings`);
      r = run(pi, q, 90, 0, go, (f, i) => { i.hp = f === 14; }, 80); ok(r.hits.some(h => h.side === 1), `${what}: caught a strike (it is for shots)`);
    } else {
      const g0 = d.at ? d.at : d.kind === 'proj' ? 200 : 40 + Math.min(d.reach / 2, 120) + Math.max(0, d.lunge || 0) * 0.6; let r = null, gap = 0;
      for (gap of [g0, g0 * 0.8, g0 * 1.2, g0 * 0.6]) { r = run(pi, q, Math.max(56, gap), 0, go, d.hop && !d.hl ? (f, i) => { i.up = f === 4; } : /^rise/.test(s) && d.y > 100 ? (f, i) => { i.up = f === 12; } : none, 170); if (mine(r, m).length) break; }
      const h = mine(r, m)[0]; ok(h && !h.blocked && h.f >= C.TELL_MIN, `${what}: no hit near ${g0.toFixed(0)} px`); if (!h) continue;
      if (d.multi) ok(mine(r, m).length > 1, `${what}: ${mine(r, m).length} hit of ${d.multi}`);
      if (d.kd) ok(h.st === ST.DOWN || run(pi, q, gap, 0, go, none, 40).g.f[1].st === ST.DOWN, `${what}: no knockdown`);
      if (d.pull) ok(r.x[Math.min(r.x.length - 1, h.f + 20)][1] < 300 + gap, `${what}: did not pull the rival in`);
      if (d.hl) { const low = d.hl === 1, st = run(pi, q, gap, 0, go, (f, i) => { i.right = true; }, 170), cr = run(pi, q, gap, 0, go, (f, i) => { i.right = i.down = true; }, 170), a = mine(st, m)[0], b = mine(cr, m)[0];
        ok(a && b && a.blocked === !low && b.blocked === low, `${what}: ${low ? 'low' : 'overhead'} but standing guard ${a && a.blocked}, crouch guard ${b && b.blocked}`); }
      if (d.around) { const g = S.makeGame(); r = run(pi, q, 100, 0, (f, i, g) => { go(f, i); if (f === 10) g.f[1].x = 200; }, none, 60); ok(mine(r, m).length, `${what}: missed a rival behind`); }
      if (d.turn) { let turned = 0, sg = 0; run(pi, q, 600, 0, (f, i, g) => { go(f, i); const o = g.proj.find(z => z.on); if (o) { const v = Math.sign(o.vx); if (sg && v && v !== sg) turned++; if (v) sg = v; } }, none, 170); ok(turned === 1, `${what}: turned ${turned} times`); }
      if (d.armor) { r = run(pi, q, 100, 0, go, (f, i) => { i.lp = f === 14; }, 60); ok(mine(r, m).length, `${what}: a light punch stopped it`); }
    }
  }
  // 5. supers: each has its own motion and button, needs its tiles and pays them; the tell; a hit; the damage steps up
  const T = n => Math.ceil(C.TILES * n), dmg = [];
  for (const [s, m] of [['sup1', MV.SUPER1], ['sup', MV.SUPER], ['sup3', MV.SUPER3]]) {
    const need = T(S.superNeed(m)), what = `${id} ${s} (${p[s].name})`, d = p[s];
    let r = run(pi, q, 300, need, roll(pi, s), none, 12); ok(r.moves[0] === m, `${what}: did not start with ${need} tiles (${r.moves})`);
    ok(r.own[11] === need - Math.round(C.TILES * S.superWipe(m)), `${what}: left ${r.own[11]} of ${need} tiles, price ${S.superWipe(m)}`);
    r = run(pi, q, 300, need - 1, roll(pi, s), none, 12); ok(r.moves[0] !== m, `${what}: started with ${need - 1} tiles`);
    ok(data(pi, m)[0] >= C.TELL_MIN, `${what}: wind-up ${data(pi, m)[0]}`);
    const gap = d.kind === 'grab' ? C.BODY_W + d.reach - 20 : d.kind === 'counter' ? 90 : d.kind === 'melee' ? Math.min(200, d.reach * 0.7 + 20) : 200;
    r = run(pi, q, gap, need, roll(pi, s), d.kind === 'counter' ? (f, i) => { i.hp = f === 8 + S.superFreeze(m) + 20; } : none, 200); const h = mine(r, m)[0];
    ok(h && !h.blocked, `${what}: did not land at ${gap} px`); dmg.push(h ? h.dmg : 0);
    if (h && d.kind !== 'grab' && d.kind !== 'counter') { r = run(pi, q, gap, need, roll(pi, s), (f, i) => { i.right = true; }, 200); const b = mine(r, m)[0]; ok(!b || b.blocked, `${what}: went through a guard`); }
  }
  ok(dmg[0] < dmg[1] && dmg[1] < dmg[2], `${id}: super damage ${dmg}`);
  // EASY3: the Easy button alone is the special whatever the tiles; with HP the direction picks the super (every timing: easy9-check)
  for (const [n, m] of [[C.TILES, MV.SPECIAL], [T(C.SUPER1_SHARE), MV.SUPER1], [T(C.SUPER_SHARE), MV.SUPER], [T(C.SUPER3_SHARE), MV.SUPER3]]) { const r = run(pi, q, 300, n, (f, i) => { i.ez = f === 1; i.hp = f === 1 && m !== MV.SPECIAL; i.left = m === MV.SUPER && f < 6; i.down = m === MV.SUPER3 && f < 6; }, none, 12); ok(r.moves[0] === m && r.g.f[0].ez === 1, `${id} Easy with ${n} tiles: got ${r.moves}`); }
}
function roll2(qi, slot, f0) { return (f, i) => { motionAt(i, f, f0, P[qi], slot, -1); }; }

// Gilded Snatch and Swallowed Echo need their chance: a rival who keeps jumping in, a rival who keeps shooting
function chance(id, how) {
  const sw = P.findIndex(p => p.id === 'swirl'), me = P.findIndex(p => p.id === id);
  for (let s = 0; s < 20; s++) {
    const g = S.makeGame(); S.resetRound(g, me, sw); const b = B.makeBot(B.PROFILES.expert, B.rng(s * 31 + 3)), i0 = S.makeInput(), i1 = S.makeInput();
    while (!g.over) {
      B.botInput(g, g.f[0], g.f[1], b, i0); for (const k in i1) i1[k] = false; const fw = g.f[1].x > g.f[0].x ? -1 : 1;
      if (how === 'jump') { i1.up = g.frame % 50 < 2; i1[fw < 0 ? 'left' : 'right'] = true; } else motionAt(i1, g.frame % 70, 10, P[sw], 'special', fw);
      S.step(g, i0, i1); if (g.f[0].st === ST.MOVE) seen.add(id + g.f[0].mv);
    }
  }
}
// 6. whole fights with the new moves: used by the bots, never out of rules, and the same inputs give the same fight
const B = require('../bot.js'), seen = new Set();
function fight(p, q, s) {
  const g = S.makeGame(); S.resetRound(g, p, q); const b0 = B.makeBot(B.PROFILES.expert, B.rng(s)), b1 = B.makeBot(B.PROFILES.expert, B.rng(s + 1)), i0 = S.makeInput(), i1 = S.makeInput(); let h = 0;
  while (!g.over) { B.botInput(g, g.f[0], g.f[1], b0, i0); B.botInput(g, g.f[1], g.f[0], b1, i1); S.step(g, i0, i1); for (const a of g.f) { if (a.st === ST.MOVE) seen.add(a.p.id + a.mv); h = (h * 31 + Math.round(a.x * 100) + Math.round(a.hp * 100)) | 0; } }
  return h;
}
for (let p = 0; p < N; p++) for (let s = 0; s < 12; s++) { const q = (p + 1 + s % (N - 1)) % N, h = fight(p, q, 100 + s * 7); if (!s) ok(h === fight(p, q, 100), `${P[p].id}: the same inputs gave another fight`); }
chance('mosaic', 'jump'); chance('howl', 'shot');
for (const p of P) for (const m of [MV.SPECIAL2, MV.RISE2, MV.BACK2]) ok(seen.has(p.id + m), `${p.id}: bots never used ${S.specOf({ p }, m).name}`);
for (const m of [MV.SUPER1, MV.SUPER3]) ok(P.some(p => seen.has(p.id + m)), `bots never used ${S.MOVE_NAMES[m]}`);
// 7. SIZE1 (leo 2026-12-26 "super should not take up such large space"): no attack takes more room at one moment than ATTACK_W x ATTACK_H, light or heavy, and a strike still gets to its full reach
{
  if (process.env.MUT) C.ATTACK_W = 400;
  const LW = 132, LH = 138;
  for (let i = 0; i < N; i++) for (const m of [MV.SPECIAL, MV.RISE, MV.BACK, MV.SPECIAL2, MV.RISE2, MV.BACK2, MV.SUPER1, MV.SUPER, MV.SUPER3]) for (const hv of S.isSuper(m) ? [0] : [0, 1]) {
    const g = S.makeGame(); S.resetRound(g, i, (i + 1) % N); const a = g.f[0], d = S.specOf({ p: P[i], hv }, m), what = `${P[i].id} ${d.name}${hv ? ' heavy' : ''}`; g.f[1].x = a.x + 260;
    a.st = ST.MOVE; a.mv = m; a.hv = hv; a.mf = 0; a.hitDone = 0; a.moveStart = g.frame; a.multiLeft = d.multi || 1;
    const i0 = S.makeInput(), i1 = S.makeInput(), md = S.moveData(a); let w = 0, h = 0, far = 0;
    for (let f = 0; f < 200; f++) {
      S.step(g, i0, i1); let lo = 1e9, hi = -1e9;
      for (const q of g.proj) if (q.on && q.owner === 0) { const r = q.shape === 'rect' || q.shape === 'field' ? q.size / 2 : q.size; lo = Math.min(lo, q.x - r); hi = Math.max(hi, q.x + r); h = Math.max(h, q.shape === 'field' ? 16 : 2 * r); }
      if (hi > lo) w = Math.max(w, hi - lo);
      if (d.kind === 'melee' && a.st === ST.MOVE && a.mv === m && a.mf > md[0] && a.mf <= md[0] + md[1]) { const b = S.meleeBox(a); w = Math.max(w, 2 * b[2] * (b[5] ? 2 : 1)); h = Math.max(h, 2 * b[3]); far = Math.max(far, Math.abs(b[0] - a.x) + b[2]); }
    }
    ok(w <= LW && h <= LH, `${what} takes ${Math.round(w)} x ${Math.round(h)} px at once (at most ${LW} x ${LH})`);
    if (d.kind === 'melee') ok(Math.abs(far - (d.around ? d.reach / 2 : C.BODY_W / 2 + d.reach)) < 1, `${what} gets ${Math.round(far)} px far, its reach is ${d.reach}`);
  }
}
console.log(`MOVES MORE CHECK: ${fail ? 'FAIL ' + fail : 'PASS'} (${pass} of ${pass + fail})`);
process.exitCode = fail ? 1 : 0;
