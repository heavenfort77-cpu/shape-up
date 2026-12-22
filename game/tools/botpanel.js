// Headless bot panel: matchups, skill sweep, warning time per hit, invariants. Usage: node tools/botpanel.js [seeds]
'use strict';
const S = require('../sim.js');
const { CONFIG: C, PAINTERS: P, ST, MV, MOVE_NAMES } = S;
const SEEDS = +(process.argv[2] || 3);

const { PROFILES, rng, makeBot, botInput } = require('../bot.js');

function play(p0, p1, prof0, prof1, seed, stats) {
  const g = S.makeGame(), R = rng(seed);
  S.resetRound(g, p0, p1);
  const bots = [makeBot(PROFILES[prof0], rng(seed * 7 + 1)), makeBot(PROFILES[prof1], rng(seed * 13 + 5))];
  const inps = [S.makeInput(), S.makeInput()];
  g.onHit = (g, att, def, mv, dmg, blocked, isProj, start) => {
    if (!stats) return;
    const w = g.frame - start;
    if (!isProj && !(att.st === ST.MOVE)) stats.inv.push(`hit outside a move by ${att.p.id} f${g.frame}`);
    // B2: a guard-height mixup in blockstun is a real hit (a low special on a standing guard, an overhead on a crouching one); any other is a bug
    const hl = (mv === MV.RISE || mv === MV.BACK) ? (S.specOf(att, mv).hl || 0) : mv === MV.LOW || mv === MV.SWEEP ? 1 : mv === MV.AIR ? 2 : 0;
    const mix = (hl === 1 && !def.crouch) || (hl === 2 && def.crouch);
    if (!blocked && def.st === ST.BLOCKSTUN && !mix) stats.inv.push(`unblocked hit during blockstun by ${att.p.id} f${g.frame}`);
    // N1: a held (grabbed) or knocked-down fighter can only take the throw's own toss
    if (mv !== MV.THROW && (def.st === ST.GRABBED || def.st === ST.DOWN)) stats.inv.push(`hit on a ${def.st === ST.DOWN ? 'downed' : 'held'} fighter by ${att.p.id} f${g.frame}`);
    if (blocked) { stats.blocked++; return; }
    // N1: a combo follow-up (poke hit -> special) is listed on its own: it has no tell of its own by design (leo 2026-12-21)
    const key = `${att.p.id}.${MOVE_NAMES[mv]}${att.combo && mv === MV.SPECIAL ? '+combo' : ''}`;
    (stats.cause[key] = stats.cause[key] || []).push(w);
  };
  g.inv = (g) => {
    if (!stats) return;
    for (const a of g.f) {
      if (!(a.hp >= 0 && a.hp <= C.HP)) stats.inv.push(`hp out of range ${a.hp} f${g.frame}`);
      if (!(a.x >= C.WALL - 0.01 && a.x <= C.ARENA_W - C.WALL + 0.01) || Number.isNaN(a.x + a.y)) stats.inv.push(`position ${a.x},${a.y} f${g.frame}`);
      if (a.y < 0) stats.inv.push(`below ground f${g.frame}`);
    }
    const s0 = S.shareOf(g, 0), s1 = S.shareOf(g, 1); if (s0 + s1 > 1.0001) stats.inv.push('tile share > 1');
  };
  while (!g.over) {
    botInput(g, g.f[0], g.f[1], bots[0], inps[0]);
    botInput(g, g.f[1], g.f[0], bots[1], inps[1]);
    S.step(g, inps[0], inps[1]);
  }
  return { winner: g.winner, frames: g.frame, hp: [g.f[0].hp, g.f[1].hp] };
}
let _lastProj = 0;
function lastProjStart(g, att) {
  // the projectile that just hit was switched off this frame: the newest switched-off one from this owner
  let best = -1;
  for (const p of g.proj) if (!p.on && p.owner === att.side && p.moveStart > best) best = p.moveStart;
  return best < 0 ? att.moveStart : best;
}

function newStats() { return { cause: {}, inv: [], blocked: 0 }; }
function pct(a, lim) { return a.length ? Math.round(100 * a.filter(x => x < lim).length / a.length) : 0; }
function median(a) { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; }

module.exports = { play, PROFILES, newStats, pct, median, rng };

if (require.main === module) {
  const stats = newStats();
  // 1. matchup matrix, expert vs expert, both sides
  const N = P.length, win = [...Array(N)].map(() => Array(N).fill(0)), games = [...Array(N)].map(() => Array(N).fill(0));
  let rounds = 0, timeouts = 0, totalFrames = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let s = 1; s <= SEEDS; s++) {
    const r = play(i, j, 'expert', 'expert', s * 1000 + i * 10 + j, stats);
    rounds++; totalFrames += r.frames; if (r.frames >= C.ROUND_FRAMES) timeouts++;
    if (r.winner === 0) win[i][j]++; else if (r.winner === 1) win[j][i]++;
    games[i][j]++; games[j][i]++;
  }
  console.log(`MATCHUPS expert v expert, ${rounds} rounds, ${SEEDS} seeds per side; median round ${(totalFrames / rounds / 60).toFixed(1)} s; timeouts ${timeouts}`);
  console.log('row win % vs column (mirror = 50 ideal)');
  console.log('          ' + P.map(p => p.id.slice(0, 6).padStart(7)).join(''));
  const overall = [];
  for (let i = 0; i < N; i++) {
    let w = 0, gsum = 0;
    const row = P.map((_, j) => { w += win[i][j]; gsum += games[i][j]; return (games[i][j] ? Math.round(100 * win[i][j] / games[i][j]) : 0).toString().padStart(7); });
    overall.push([P[i].id, Math.round(100 * w / gsum)]);
    console.log(P[i].id.padEnd(10) + row.join(''));
  }
  console.log('OVERALL win %: ' + overall.map(o => `${o[0]} ${o[1]}`).join(', '));
  // 2. skill sweep: each profile vs average, every painter pair sample
  console.log('SKILL SWEEP vs average bot (all painters, random pairs)');
  for (const prof of Object.keys(PROFILES)) {
    let w = 0, n = 0; const R = rng(99);
    for (let k = 0; k < 64 * SEEDS / 2; k++) {
      const i = Math.floor(R() * N), j = Math.floor(R() * N), side = k % 2;
      const r = side ? play(j, i, 'average', prof, 5000 + k, stats) : play(i, j, prof, 'average', 5000 + k, stats);
      n++; if (r.winner === side) w++;
    }
    console.log(`  ${prof.padEnd(8)} wins ${Math.round(100 * w / n)}% of ${n}`);
  }
  // 3. cause table: warning time per hit (frames from the attacker's first visible tell to contact)
  console.log('CAUSES (unblocked hits): cause, count, median warning s, % <0.25 s, % <0.4 s');
  const rows = Object.entries(stats.cause).map(([k, a]) => [k, a.length, median(a) / 60, pct(a, 15), pct(a, 24)]).sort((a, b) => b[3] - a[3] || b[1] - a[1]);
  for (const r of rows) console.log(`  ${r[0].padEnd(20)} ${String(r[1]).padStart(5)}  ${r[2].toFixed(2)}  ${String(r[3]).padStart(3)}%  ${String(r[4]).padStart(3)}%`);
  console.log(`blocked hits ${stats.blocked}`);
  console.log(`INVARIANTS: ${stats.inv.length ? 'FAIL ' + stats.inv.length + ' e.g. ' + stats.inv.slice(0, 3).join(' | ') : 'PASS'}`);
}
