// EASY1 check (sim only): for every painter, each of the nine moves done with the Easy button deals EASY_DMG times the same move rolled
// on the light button, starts the same move with the same cooldown, and the Easy press survives the net packing.
'use strict';
const S = require('../sim.js'), N = require('../net.js'), { SEQ, motionAt } = require('./motion-input.js'), C = S.CONFIG, MV = S.MV;
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) fails.push(m); };
// first hit's damage of one move; dist = gap to a rival standing still (a counter needs a strike, so the rival pokes)
function run(p, slot, easy, dist) {
  const g = S.makeGame(); S.resetRound(g, p, S.PAINTERS[p][slot].shots && p ? 0 : (p + 1) % 7); const a = g.f[0], b = g.f[1], P = a.p;
  a.x = 300; b.x = 300 + dist; let dmg = 0, mv = 0, cd = 0, ez = 0;
  g.onHit = (gg, att, def, m, d) => { if (att === a && !dmg) dmg = d; };
  if (/^sup/.test(slot)) for (let t = 0; t < 24; t++) g.tiles[t] = 0;
  const i = S.makeInput(), o = S.makeInput(), bi = S.makeInput(), counter = P[slot].kind === 'counter';
  for (let f = 0; f < 260 && !dmg; f++) {
    for (const k in i) i[k] = false; for (const k in o) o[k] = false;
    if (easy) { if (f >= 1 && f <= 4) { i.ez = f === 3; i.down = /^rise|sup3/.test(slot); i.left = /^back|sup$/.test(slot); i.lk = f === 3 && /2$/.test(slot); i.hp = f === 3 && /^sup/.test(slot); } } else motionAt(i, f, 0, P, slot, 1);
    N.unpackInput(N.packInput(i), bi); // the rival's poke lands inside the stance's active frames
    if (counter && S.SLOT[a.mv] === slot) o.lp = a.mf === P[slot].startup;
    // a grab in the air needs a jumping rival, a stance that swallows shots a shot
    if (P[slot].air) o.up = true; if (P[slot].shots) o.ez = f === 2;
    S.step(g, bi, o);
    if (!mv && a.st === S.ST.MOVE && S.isSpec(a.mv)) { mv = a.mv; cd = a.cd; ez = a.ez; }
  }
  return { dmg, mv, cd, ez };
}
for (let p = 0; p < 7; p++) for (const slot of ['special', 'rise', 'back', 'special2', 'rise2', 'back2', 'sup1', 'sup', 'sup3']) {
  const who = S.PAINTERS[p].name + ' ' + slot, want = S.SLOT.indexOf(slot);
  let r = null, e = null; for (const d of [60, 75, 90, 110, 130, 150, 180, 210, 240, 300, 360, 420]) { r = run(p, slot, false, d); e = run(p, slot, true, d); if (r.dmg && e.dmg) break; }
  chk(r.mv === want && e.mv === want && r.ez === 0 && e.ez === 1, `${who}: wrong move (roll ${r.mv}, easy ${e.mv})`);
  chk(r.cd === e.cd, `${who}: cooldown ${r.cd} rolled, ${e.cd} easy`);
  // a slide or a painting move hits nobody: there is no damage to compare
  const none = /^(step|paint)$/.test(S.PAINTERS[p][slot].kind); if (none) chk(!r.dmg && !e.dmg, `${who}: a move without a hit did damage`); else chk(r.dmg > 0 && Math.abs(e.dmg / r.dmg - C.EASY_DMG) < 1e-9, `${who}: rolled ${r.dmg}, easy ${e.dmg}`);
}
for (const f of fails) console.log('FAIL ' + f);
console.log(`EASY CHECK: ${fails.length ? 'FAIL' : 'PASS'} (${n - fails.length} of ${n}, factor ${C.EASY_DMG})`); process.exitCode = fails.length ? 1 : 0;
