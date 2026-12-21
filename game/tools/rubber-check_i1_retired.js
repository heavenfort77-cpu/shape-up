// I1 rubber-band check: a newbie-bot player (stand-in for a new human) plays best-of-3 matches against the CPU,
// fixed 'average' vs rubber band (same formula and numbers as index.html rubber()). Prints win rates and PASS/FAIL.
'use strict';
const S = require('../sim.js'), B = require('../bot.js'), fs = require('fs');
const src = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const num = k => Number(src.match(new RegExp(k + ':\\s*([\\d.]+)'))[1]);
const V = { BASE: +(process.env.RB_BASE || num('RUBBER_BASE')), HP: +(process.env.RB_HP || num('RUBBER_HP')), ROUND: +(process.env.RB_ROUND || num('RUBBER_ROUND')), MIN: num('RUBBER_MIN'), MAX: +(process.env.RB_MAX || num('RUBBER_MAX')) };
const FLOOR = Function('return ' + src.match(/RUBBER_FLOOR:\s*(\{[^}]*\})/)[1])();
const PR = B.PROFILES, KEYS = Object.keys(PR.average);
function rubber(RB, g, wins) {
  let t = V.BASE + V.HP * (g.f[0].hp - g.f[1].hp) / S.CONFIG.HP + V.ROUND * (wins[0] - wins[1]);
  t = Math.min(V.MAX, Math.max(V.MIN, t));
  const lo = t < .5 ? FLOOR : PR.average, hi = t < .5 ? PR.average : PR.expert, u = t < .5 ? t * 2 : t * 2 - 1;
  for (const k of KEYS) RB[k] = lo[k] + (hi[k] - lo[k]) * u;
}
function match(seed, p0, p1, rub, prof0) {
  const g = S.makeGame(), wins = [0, 0], RB = Object.assign({}, PR.average);
  const i0 = S.makeInput(), i1 = S.makeInput();
  while (wins[0] < 2 && wins[1] < 2) {
    S.resetRound(g, p0, p1); if (rub) rubber(RB, g, wins);
    const b0 = B.makeBot(PR[prof0], B.rng(seed * 7 + wins[0] * 3 + wins[1])), b1 = B.makeBot(rub ? RB : PR.average, B.rng(seed * 13 + wins[0] + wins[1] * 5));
    for (let f = 0; f < S.CONFIG.ROUND_FRAMES + 10 && !g.over; f++) { if (rub) rubber(RB, g, wins); B.botInput(g, g.f[0], g.f[1], b0, i0); B.botInput(g, g.f[1], g.f[0], b1, i1); S.step(g, i0, i1); }
    wins[g.winner >= 0 ? g.winner : (g.f[0].hp >= g.f[1].hp ? 0 : 1)]++;
  }
  return wins[0] === 2;
}
const N = +(process.argv[2] || 140), n = S.PAINTERS.length, out = {};
for (const prof0 of ['newbie', 'average', 'expert']) for (const rub of [false, true]) {
  let w = 0; for (let i = 0; i < N; i++) if (match(i + 1, i % n, (i * 3 + 1) % n, rub, prof0)) w++;
  out[prof0 + (rub ? ' vs rubber' : ' vs average')] = w / N;
}
for (const k in out) console.log(k.padEnd(20), (out[k] * 100).toFixed(0) + '%');
// gate: a newbie wins a fair share against the rubber band, an expert still wins most (the band never hands out wins)
const ok = out['newbie vs rubber'] >= 0.3 && out['newbie vs rubber'] <= 0.55 && out['expert vs rubber'] >= 0.6;
console.log(`RUBBER CHECK: ${ok ? 'PASS' : 'FAIL'} (${N} matches each, newbie 30-55% and expert >= 60% vs rubber)`);
process.exitCode = ok ? 0 : 1;
