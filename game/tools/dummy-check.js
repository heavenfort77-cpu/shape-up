// Training dummy, logic: every choice of dummy.js does what its name says, for every painter, on both sides, at full speed (no browser).
// MUT=1 plants a fault (the dummy never crouches its guard): the check must then fail.
'use strict';
const S = require('../sim.js'), C = S.CONFIG, MV = S.MV, ST = S.ST;
global.COACH = { ticks: 0, tick() { this.ticks++; }, sync() {}, reset() {} }; global.addEventListener = () => {};
require('../dummy.js'); const { D, tick, DUMMY_CFG: Q, DUMMY_TEXT: X } = global.ShapeDummy, { motionAt } = require('./motion-input.js');
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) fails.push(m); };
const KIND = { light: MV.LIGHT, low: MV.LOW, heavy: MV.HEAVY, sweep: MV.SWEEP, air: MV.AIR, throw: MV.THROW, special: MV.SPECIAL, rise: MV.RISE, back: MV.BACK, super: MV.SUPER,
  // MORE1 2026-12-26: second skill per motion, small and big super
  special2: MV.SPECIAL2, rise2: MV.RISE2, back2: MV.BACK2, super1: MV.SUPER1, super3: MV.SUPER3 };
const SUPERS = { super1: 'sup1', super: 'sup', super3: 'sup3' }, slotOf = m => SUPERS[m] || m, SKILL = m => !!S.SLOT[KIND[m]];
const NAME = i => S.MOVE_NAMES[i];
// runs `len` steps; me(f, g, input) fills the player's input. Counts the dummy's moves, clean and blocked hits per side
function run(p0, p1, act, move, len, me, x0, x1) {
  const g = S.makeGame(), a = S.makeInput(), b = S.makeInput(), r = { started: {}, hit: [0, 0], blk: [0, 0], thrown: 0, jumps: 0, pressed: 0, bad: '', clean: {} };
  S.resetRound(g, p0, p1); g.f[0].x = x0; g.f[1].x = x1; g.f[0].face = x1 > x0 ? 1 : -1; g.f[1].face = -g.f[0].face; C.ROUND_FRAMES = 1e9;
  D.act = act; D.move = move || 'light'; D.p = null; D.seed = 7; D.hush = false;
  g.onHit = (_, att, def, mv, dmg, blocked) => { (blocked ? r.blk : r.hit)[att.side]++; if (!blocked && att.side === 0) r.clean[NAME(mv)] = (r.clean[NAME(mv)] || 0) + 1; };
  let was = -1, air = false;
  for (let f = 0; f < len; f++) {
    for (const k in a) a[k] = false; if (me) me(f, g, a);
    tick(g, S, b, a); if (process.env.MUT) b.down = b.down && act !== 'block';
    for (const k in b) if (b[k]) r.pressed++;
    if (g.f[1].hp < 50) g.f[1].hp = 100; if (g.f[0].hp < 50) g.f[0].hp = 100;
    S.step(g, a, b); const d = g.f[1];
    if (d.st === ST.MOVE && d.moveStart !== was) { was = d.moveStart; r.started[NAME(d.mv)] = (r.started[NAME(d.mv)] || 0) + 1; }
    if (d.y > 0 && !air) r.jumps++; air = d.y > 0;
    if (g.over) { r.bad = 'knocked out'; break; }
  }
  return r;
}
const W = S.PAINTERS;
for (let p = 0; p < W.length; p++) for (const [x0, x1] of [[300, 660], [660, 300]]) {
  const o = (p + 2) % W.length, at = `${W[p].name}, dummy ${x1 > x0 ? 'right' : 'left'}`;
  let r = run(o, p, 'stand', '', 600, null, x0, x1); chk(!r.pressed && !r.bad, `${at}: stand pressed ${r.pressed}`);
  r = run(o, p, 'jump', '', 900, null, x0, x1); chk(r.jumps >= 8 && !Object.keys(r.started).length, `${at}: jump ${r.jumps} ${JSON.stringify(r.started)}`);
  // repeat: only that move, again and again, and it reaches a player who stands still (a counter stance, a step, gold leaf and a grab for jumpers cannot)
  for (const m of Q.MOVES) {
    r = run(o, p, 'repeat', m, 1500, null, x0, x1); const k = NAME(KIND[m]), others = Object.keys(r.started).filter(z => z !== k);
    const d = SKILL(m) ? W[p][slotOf(m)] : {}, stance = ['counter', 'step', 'paint'].includes(d.kind) || !!d.air;
    chk((r.started[k] || 0) >= 4 && !others.length && !r.bad, `${at}: repeat ${m} started ${JSON.stringify(r.started)} ${r.bad}`);
    chk(stance || r.hit[1] >= 3, `${at}: repeat ${m} hit ${r.hit[1]} of ${r.started[k]}`);
  }
  r = run(o, p, 'attack', '', 9000, null, x0, x1);
  for (const m of Q.MOVES) chk(SUPERS[m] ? !r.started[NAME(KIND[m])] : r.started[NAME(KIND[m])] > 0, `${at}: attack mix ${m} ${r.started[NAME(KIND[m])] || 0}`);
  chk(!r.bad, `${at}: attack ${r.bad}`);
  // block: this painter attacks a blocking dummy with everything; only throws and grabs get through
  for (const m of Q.MOVES) for (const gap of [70, 200]) {
    // a level 3 super freezes and recovers longer, so its rounds are longer
    const slot = slotOf(m), T = m === 'super3' ? 200 : 130;
    r = run(p, o, 'block', '', T * 8, (f, g, i) => {
      const t = f % T, a = g.f[0], b = g.f[1];
      if (t === 0) { g.f[1].x = 480; g.f[0].x = 480 + (x1 > x0 ? -gap : gap); g.f[0].cd = 0; if (SUPERS[m]) g.tiles.fill(0); }
      if (SKILL(m)) { motionAt(i, t, 20, W[p], slot, b.x >= a.x ? 1 : -1); return; }
      if (m === 'air') { if (t === 20) { i.up = true; if (b.x > a.x) i.right = true; else i.left = true; } if (t === 32) i.lp = true; return; }
      if (t !== 20) return;
      if (m === 'light') i.lp = true; else if (m === 'heavy') i.hp = true; else if (m === 'low') { i.down = i.lk = true; } else if (m === 'sweep') { i.down = i.hk = true; } else { i.lp = i.lk = true; }
    }, x0, x1);
    const through = m === 'throw' || (SKILL(m) && W[p][slot].kind === 'grab' && !W[p][slot].air);
    if (through) chk(gap > 100 || r.hit[0] >= 6, `${at}: ${m} does not get through the block (${r.hit[0]})`);
    else { chk(r.hit[0] === 0, `${W[p].name} ${m} from ${gap}: ${r.hit[0]} clean hits on the blocking dummy, ${r.blk[0]} blocked`); if (gap === 70) r.any = r.blk[0]; }
    chk(!Object.keys(r.started).length, `${at}: the blocking dummy moved ${JSON.stringify(r.started)}`);
  }
}
D.act = 'lessons'; COACH.ticks = 0; tick(S.makeGame(), S, S.makeInput(), S.makeInput()); chk(COACH.ticks === 1, 'lessons: the coach does not drive the rival');
chk(global.ShapeDummy.free === false, 'lessons: free is on');
// every string exists
for (const a of Q.ACTS) chk(X.ACT[a] && X.TIP[a], 'no text for ' + a);
for (const m of Q.MOVES) chk(X.MOVE[m] || W.every(p => (p[slotOf(m)] || {}).name), 'no name for ' + m);
for (const f of fails.slice(0, 40)) console.log('FAIL ' + f);
console.log(`DUMMY CHECK: ${fails.length ? 'FAIL' : 'PASS'} ${n - fails.length} of ${n}`); process.exitCode = fails.length ? 1 : 0;
