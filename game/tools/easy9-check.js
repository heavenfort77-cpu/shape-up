// EASY3 check, sim part (leo 2026-12-27: all 9 moves on Easy without rolling). For all 7 painters, both facings:
//  1. each of the 9 comes out of O, O + light kick, O + heavy punch with no direction / down / away, whichever of the two keys lands first,
//     up to EASY_PAIR steps apart (the partner may also be held long before), at EASY_DMG, and nothing else comes out before or after it;
//  2. tiles short by one: no move at all, no tiles spent, and the reason (a.eNeed) is the super's price;
//  3. O alone never spends a tile; the chain LP, HP, O with the punch still down stays a chain; Classic keys (no O) give what they gave.
// The browser part (real keys, touch, gamepad) is tools/easy9-play-check.js.
'use strict';
const S = require('../sim.js'), N = require('../net.js'), C = S.CONFIG, MV = S.MV, ST = S.ST, P = S.PAINTERS;
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) fails.push(m); };
const NAME = i => S.MOVE_NAMES[i];
const NINE = [['SPECIAL', '', ''], ['RISE', 'down', ''], ['BACK', 'away', ''], ['SPECIAL2', '', 'lk'], ['RISE2', 'down', 'lk'], ['BACK2', 'away', 'lk'], ['SUPER1', '', 'hp'], ['SUPER', 'away', 'hp'], ['SUPER3', 'down', 'hp']];
const cost = mv => S.isSuper(mv) ? Math.ceil(C.TILES * S.superNeed(mv)) : 0;
// keys(f) -> list of actions held at step f ('away' / 'toward' by facing); returns every move started, in order
function run(p, face, tiles, frames, keys, setup) {
  const g = S.makeGame(); S.resetRound(g, p, (p + 1) % 7); const a = g.f[0], b = g.f[1], i = S.makeInput(), o = S.makeInput(), w = S.makeInput(), out = []; let last = -1;
  a.x = face === 1 ? 250 : 710; b.x = face === 1 ? 700 : 260; a.face = face; b.face = -face;
  for (let t = 0; t < tiles; t++) g.tiles[t] = 0;
  if (setup) setup(g, a, b);
  for (let f = 0; f < frames; f++) {
    for (const k in i) i[k] = false;
    for (const k of keys(f)) i[k === 'away' ? (face === 1 ? 'left' : 'right') : k === 'toward' ? (face === 1 ? 'right' : 'left') : k] = true;
    N.unpackInput(N.packInput(i), w); S.step(g, w, o);
    if (a.st === ST.MOVE && a.moveStart !== last) { last = a.moveStart; out.push({ mv: a.mv, f, ez: a.ez, hv: a.hv, combo: a.combo }); }
  }
  let mine = 0; for (const t of g.tiles) if (t === 0) mine++;
  return { out, a, g, mine };
}
const LATE = C.EASY_PAIR, T0 = 30;
for (let p = 0; p < 7; p++) for (const face of [1, -1]) for (const [mv, dir, key] of NINE) {
  const who = `${P[p].name} ${face === 1 ? 'right' : 'left'} ${mv}`, want = MV[mv];
  // d: steps the partner lands after O (minus = before); hold: it is let go together with O, or long after
  const plans = key ? [-LATE, -2, -1, 0, 1, 2, LATE].map(d => [d, 8]).concat([[0, 60], [-1, 60], [2, 2]]) : [[0, 8]];
  if (key === 'lk') plans.push([-40, 60], [-9, 8]);
  for (const [d, hold] of plans) for (const dd of dir ? [-6, 0, 2] : [0]) {
    const r = run(p, face, cost(want), 260, f => { const k = []; if (f >= T0 && f < T0 + 6) k.push('ez'); if (key && f >= T0 + d && f < T0 + Math.max(d, 0) + hold) k.push(key); if (dir && f >= T0 + dd && f < T0 + 8) k.push(dir); return k; });
    const main = r.out.filter(m => m.ez), other = r.out.filter(m => !m.ez), tag = `${who} (partner ${d}, held ${hold}, direction ${dd})`;
    chk(main.length === 1 && main[0].mv === want && main[0].hv === 0, `${tag}: got ${r.out.map(m => NAME(m.mv))}`);
    // a partner key pressed first starts its own kick or punch for those few steps; nothing may follow the Easy move, and nothing comes first otherwise
    chk(other.every(m => m.f < main[0].f) && (d < 0 || !other.length), `${tag}: a stray move, ${r.out.map(m => NAME(m.mv) + '@' + m.f)}`);
    if (d < 0 && d >= -LATE) chk(other.every(m => m.f < T0), `${tag}: a stray move after O, ${r.out.map(m => NAME(m.mv) + '@' + m.f)}`);
  }
  // too few tiles
  if (key === 'hp') {
    const need = cost(want), r = run(p, face, need - 1, 200, f => { const k = []; if (f >= T0 && f < T0 + 6) k.push('ez'); if (f >= T0 + 1 && f < T0 + 40) k.push('hp'); if (dir && f >= T0 - 3 && f < T0 + 8) k.push(dir); return k; });
    chk(!r.out.length && r.mine === need - 1 && r.a.eNeed === need && r.a.eNo > 0, `${who} with ${need - 1} tiles: moves ${r.out.map(m => NAME(m.mv))}, tiles left ${r.mine}, says ${r.a.eNeed}`);
  } else if (!key) {
    // O alone with a full stage: the special, and no tile spent (it paints some itself)
    const r = run(p, face, C.TILES, 60, f => { const k = f >= T0 && f < T0 + 6 ? ['ez'] : []; if (dir && f >= T0 - 3 && f < T0 + 8) k.push(dir); return k; });
    chk(r.out.length === 1 && r.out[0].mv === want && r.mine === C.TILES, `${who} with all tiles: ${r.out.map(m => NAME(m.mv))}, tiles left ${r.mine}`);
  }
}
for (let p = 0; p < 7; p++) {
  const who = P[p].name;
  // toward + O stays the first special
  let r = run(p, 1, 0, 60, f => f >= 30 && f < 36 ? ['ez', 'toward'] : []); chk(r.out.length === 1 && r.out[0].mv === MV.SPECIAL, `${who}: toward + O gave ${r.out.map(m => NAME(m.mv))}`);
  // chain up close with a full bar: LP, HP as it hits, O while the punch is still down: chain, no super, no tiles spent
  let at = 0; r = run(p, 1, 24, 160, f => f < 4 ? [] : f < 8 ? ['lp'] : f >= 14 && f < 40 ? (f >= 24 && f < 30 ? ['hp', 'ez'] : ['hp']) : [], (g, a, b) => { a.x = 300; b.x = 365; });
  const seq = r.out.map(m => m.mv); chk(seq[0] === MV.LIGHT && seq[1] === MV.HEAVY && seq[2] === MV.SPECIAL && r.out[2].combo === 1 && r.out[2].ez === 1 && !seq.some(S.isSuper), `${who}: chain LP, HP, O gave ${seq.map(NAME)}`);
  // Classic keys: light kick and heavy punch alone, and LP + LK, are what they were
  for (const [k, m] of [[['lk'], MV.LIGHT], [['hp'], MV.HEAVY], [['lp', 'lk'], MV.THROW], [['down', 'lk'], MV.LOW]]) { r = run(p, 1, 24, 40, f => f >= 10 && f < 14 ? k : []); chk(r.out.length === 1 && r.out[0].mv === m, `${who}: ${k} gave ${r.out.map(x => NAME(x.mv))}`); }
}
for (const f of fails.slice(0, 25)) console.log('FAIL ' + f);
console.log(`EASY9 CHECK: ${fails.length ? 'FAIL ' + fails.length : 'PASS'} (${n - fails.length} of ${n})`); process.exitCode = fails.length ? 1 : 0;
