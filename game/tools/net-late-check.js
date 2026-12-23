// LOAD1: an online fight whose other player is still loading (slow connection). One side starts LATE seconds after the other.
// PASS: nobody is called lost, no desync, both play on together and agree on every compared checksum. Usage: node tools/net-late-check.js
'use strict';
const S = require('../sim.js'), B = require('../bot.js'), MO = require('../modes.js'), N = require('../net.js');
let fails = 0;
for (const [side, late] of [[0, 3], [1, 15], [0, 40]]) {
  const ms = [MO.makeMatch(S), MO.makeMatch(S)]; for (const m of ms) MO.matchStart(m, 2, 5);
  const q = [], sess = [0, 1].map(i => N.makeSession({ modes: MO, match: ms[i], side: i, send: u8 => q.push({ to: 1 - i, at: t + 60, d: Uint8Array.from(u8) }) }));
  const bots = [0, 1].map(i => B.makeBot(B.PROFILES.average, B.rng(9 + i))), inp = [S.makeInput(), S.makeInput()]; let t = 0;
  for (let k = 0; k < (late + 20) * 60; k++) {
    t = k * 1000 / 60;
    while (q.length && q[0].at <= t) { const p = q.shift(); sess[p.to].receive(p.d, t); }
    for (let i = 0; i < 2; i++) { if (i === side && t < late * 1000) continue; B.botInput(ms[i].g, ms[i].g.f[i], ms[i].g.f[1 - i], bots[i], inp[i]); sess[i].tick(N.packInput(inp[i]), t); }
  }
  const a = sess[0], b = sess[1], ok = !a.stats.lost && !b.stats.lost && !a.stats.desyncs && !b.stats.desyncs && Math.min(a.cur, b.cur) > 18 * 60 && Math.abs(a.cur - b.cur) < 12;
  if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} player ${side + 1} loads ${late} s longer: frames ${a.cur} and ${b.cur}, lost ${a.stats.lost}/${b.stats.lost}, desyncs ${a.stats.desyncs}/${b.stats.desyncs}`);
}
console.log(fails ? `NET LATE CHECK: FAIL ${fails}` : 'NET LATE CHECK: PASS'); process.exitCode = fails ? 1 : 0;
