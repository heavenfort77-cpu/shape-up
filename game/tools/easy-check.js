// EASY1 check (sim only): for every painter, each special and the super done with the Easy button deals EASY_DMG times the same move rolled
// on the light button, starts the same move with the same cooldown, and the Easy press survives the net packing.
'use strict';
const S = require('../sim.js'), N = require('../net.js'), { SEQ, motionAt } = require('./motion-input.js'), C = S.CONFIG, MV = S.MV;
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) fails.push(m); };
// first hit's damage of one move; dist = gap to a rival standing still (a counter needs a strike, so the rival pokes)
function run(p, slot, easy, dist) {
  const g = S.makeGame(); S.resetRound(g, p, (p + 1) % 7); const a = g.f[0], b = g.f[1], P = a.p;
  a.x = 300; b.x = 300 + dist; let dmg = 0, mv = 0, cd = 0, ez = 0;
  g.onHit = (gg, att, def, m, d) => { if (att === a && !dmg) dmg = d; };
  if (slot === 'sup') for (let t = 0; t < 16; t++) g.tiles[t] = 0;
  const i = S.makeInput(), o = S.makeInput(), bi = S.makeInput(), counter = P[slot].kind === 'counter';
  for (let f = 0; f < 260 && !dmg; f++) {
    for (const k in i) i[k] = false; for (const k in o) o[k] = false;
    if (easy) { if (f >= 1 && f <= 4) { i.ez = f === 3; i.down = slot === 'rise'; i.left = slot === 'back'; } } else motionAt(i, f, 0, P, slot, 1);
    N.unpackInput(N.packInput(i), bi); // the rival's poke lands inside the stance's active frames
    if (counter && a.mv === MV.BACK) o.lp = a.mf === P.back.startup;
    S.step(g, bi, o);
    if (!mv && a.st === S.ST.MOVE && S.isSpec(a.mv) || !mv && a.mv === MV.SUPER) { mv = a.mv; cd = a.cd; ez = a.ez; }
  }
  return { dmg, mv, cd, ez };
}
for (let p = 0; p < 7; p++) for (const slot of ['special', 'rise', 'back', 'sup']) {
  const who = S.PAINTERS[p].name + ' ' + slot, want = { special: MV.SPECIAL, rise: MV.RISE, back: MV.BACK, sup: MV.SUPER }[slot];
  let r = null, e = null; for (const d of [60, 90, 130, 180, 240, 300]) { r = run(p, slot, false, d); e = run(p, slot, true, d); if (r.dmg && e.dmg) break; }
  chk(r.mv === want && e.mv === want && r.ez === 0 && e.ez === 1, `${who}: wrong move (roll ${r.mv}, easy ${e.mv})`);
  chk(r.cd === e.cd, `${who}: cooldown ${r.cd} rolled, ${e.cd} easy`);
  chk(r.dmg > 0 && Math.abs(e.dmg / r.dmg - C.EASY_DMG) < 1e-9, `${who}: rolled ${r.dmg}, easy ${e.dmg}`);
}
for (const f of fails) console.log('FAIL ' + f);
console.log(`EASY CHECK: ${fails.length ? 'FAIL' : 'PASS'} (${n - fails.length} of ${n}, factor ${C.EASY_DMG})`); process.exitCode = fails.length ? 1 : 0;
