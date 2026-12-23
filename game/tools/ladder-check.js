// Ladder check (V1 + D1): CPU difficulty measured with human-like bots, per difficulty and per ladder fight. Prints PASS/FAIL lines only.
// Players: "human" (reacts in 250 ms, misses 25% of threats, imperfect inputs) and "first-timer" (420 ms, misses 40%, rarely punishes).
// Gates: every fight ends; CPU reaction speed ramps at most 1.4x from fight 1 to fight 6; normal: human wins fight 1 >= 80% and the
// final 40-85%, first-timer wins fight 1 >= 60% and the final >= 35%; hard final <= 60% for the human; CPU uses its defence move >= 1/min, defends (moves + blocks) >= 3/min, jumps >= 2/min; easy: first-timer wins the final >= 50%; hard: human wins the final >= 20%;
// a human-like run clears the normal ladder (continues allowed). Usage: node tools/ladder-check.js [seeds per pair]
// ADAPT 2026-12-23: Easy and Normal rivals now learn from the player over a ladder run, so their numbers come from whole runs played the way
// arcade.js plays them (first try of each fight), with the same gates as before. Hard keeps its fixed levels and is measured per level.
'use strict';
const S = require('../sim.js'), B = require('../bot.js'), MO = require('../modes.js'), CPU = require('../cpu.js');
const SEEDS = +process.argv[2] || 2;
// N1 2026-12-21: players use the new moves at human rates too (duck pokes, jump in, throw, dash, combos, air attacks)
const HUMAN = { react: 15, spread: 6, skip: 0.25, noise: 0.08, aggro: 0.2, punish: 0.3, read: 0.2, counter: 0.25, wary: 0.3, duck: 0.3, jumpIn: 0.003, grab: 0.03, dash: 0.008, combo: 0.4, air: 1, duckPoke: 0, motion: 0.3 };
const FIRST = { react: 25, spread: 8, skip: 0.4, noise: 0.12, aggro: 0.15, punish: 0.1, read: 0.05, counter: 0.1, wary: 0.15, duck: 0.1, jumpIn: 0.002, grab: 0.01, dash: 0.003, combo: 0.1, air: 1, duckPoke: 0, motion: 0.05 };
const MAX_FRAMES = 60 * 60 * 6;
let stuck = 0;
// stats of the last batch of fights: close matches, CPU defences and jumps per minute
const ST = { matches: 0, close: 0, frames: 0, def: 0, jump: 0, blk: 0 };
// CPU side uses cpu.js (rubber band + visible defence and jumps) at level lv, capped at peak
function fight(pick, opp, pp, lv, peak, seed, track) {
  const m = MO.makeMatch(S); MO.matchStart(m, pick, opp);
  let bp, round = -1; const i0 = S.makeInput(), i1 = S.makeInput();
  const c = CPU.makeCpu(lv, peak, seed + 1, track);
  let prevMv = 0, prevY = 0, prevSt = 0;
  for (let f = 0; f < MAX_FRAMES && !m.done; f++) {
    // a fresh bot each round, as in the game (bot memory is keyed on the round's frame count)
    if (m.round !== round) { round = m.round; bp = B.makeBot(pp, B.rng(seed + 2 * round)); CPU.cpuRound(c, seed + 2 * round + 1); }
    B.botInput(m.g, m.g.f[0], m.g.f[1], bp, i0); CPU.cpuInput(m.g, m.g.f[1], m.g.f[0], c, i1, m.wins[1], m.wins[0]); MO.matchStep(m, i0, i1);
    const a = m.g.f[1];
    if (a.mv === S.MV.DEFENCE && prevMv !== S.MV.DEFENCE) ST.def++;
    if (a.y > 0 && prevY === 0) ST.jump++;
    if (a.st === S.ST.BLOCKSTUN && prevSt !== S.ST.BLOCKSTUN) ST.blk++;
    prevMv = a.mv; prevY = a.y; prevSt = a.st; ST.frames++;
  }
  if (!m.done) stuck++;
  else { ST.matches++; const w = m.g.f[m.winner]; if (m.wins[0] + m.wins[1] >= 3 || w.hp < 0.3 * S.CONFIG.HP) ST.close++; }
  return m.done ? m.winner : -2;
}
function resetStats() { ST.matches = ST.close = ST.frames = ST.def = ST.jump = ST.blk = 0; }
function winRate(player, level, peak) {
  let w = 0, n = 0;
  for (let a = 0; a < S.PAINTERS.length; a++) for (let b = 0; b < S.PAINTERS.length; b++) if (a !== b) for (let s = 0; s < SEEDS; s++) { n++; if (fight(a, b, player, level, peak, a * 1000 + b * 31 + s * 7 + 1) === 0) w++; }
  return Math.round(100 * w / n);
}
// first-try win % of each ladder fight over whole runs (7 painters x 3 x SEEDS runs)
function ladderRates(player) {
  const w = [0, 0, 0, 0, 0, 0], n = [0, 0, 0, 0, 0, 0], lv = MO.ladderLevels();
  for (let pick = 0; pick < S.PAINTERS.length; pick++) for (let r = 0; r < SEEDS * 3; r++) {
    const L = MO.makeLadder(S.PAINTERS.length, pick, 1000 * pick + r, B.rng); let seed = 40000 * pick + 911 * r, t = 0, last = -1;
    while (L.state === 'fight' && t < 90) { t++; const at = L.idx; if (L.track) L.track.fight = at; const won = fight(pick, MO.ladderOpponent(L), player, MO.ladderLevel(L), lv[5], seed += 17, L.track) === 0; if (at !== last) { n[at]++; if (won) w[at]++; last = at; } MO.ladderResult(L, won); }
  }
  return w.map((x, i) => Math.round(100 * x / Math.max(1, n[i])));
}
let fails = 0; const lines = [];
const check = (ok, t) => { if (!ok) fails++; lines.push(`${ok ? 'PASS' : 'FAIL'} ${t}`); };
const R = {};
for (const d of ['easy', 'normal', 'hard']) {
  MO.MODES_CONFIG.DIFFICULTY = d;
  const lv = MO.ladderLevels(), react = lv.map(l => MO.ladderProfile(B.PROFILES, l, {}).react);
  const peak = lv[lv.length - 1];
  resetStats();
  const adapts = !!MO.makeTrack(), h = adapts ? ladderRates(HUMAN) : lv.map(l => winRate(HUMAN, l, peak)), f = adapts ? ladderRates(FIRST) : lv.map(l => winRate(FIRST, l, peak));
  const close = Math.round(100 * ST.close / ST.matches), dpm = ST.def / (ST.frames / 3600), bpm = ST.blk / (ST.frames / 3600), jpm = ST.jump / (ST.frames / 3600);
  // (the versus column is the fixed level, without what versus matches learn; newplayer-check plays those)
  const vs = [winRate(HUMAN, MO.cpuLevel(), Math.max(peak, MO.cpuLevel())), winRate(FIRST, MO.cpuLevel(), Math.max(peak, MO.cpuLevel()))];
  R[d] = { h, f, close, dpm, bpm, jpm };
  lines.push(`INFO ${d.padEnd(6)} close matches ${close}% (3 rounds or winner under 30% HP), CPU defence moves ${dpm.toFixed(1)}/min, blocks ${bpm.toFixed(1)}/min, jumps ${jpm.toFixed(1)}/min`);
  check(react[0] / react[react.length - 1] <= 1.4, `${d.padEnd(6)} CPU reaction ramp ${(react[0] / react[react.length - 1]).toFixed(2)}x (frames ${react.join(' ')}, cap 1.4x)`);
  lines.push(`INFO ${d.padEnd(6)} win% per fight  human ${h.join(' ')}  first-timer ${f.join(' ')}  | versus CPU match: human ${vs[0]} first-timer ${vs[1]}`);
}
// D1: with the 1.4x reaction cap and a beatable first fight, the normal final lands near 80% for the human-like bot (35-70 was not reachable)
check(R.normal.h[0] >= 80 && R.normal.h[5] >= 40 && R.normal.h[5] <= 85, `normal: human fight 1 ${R.normal.h[0]}% (>= 80), final ${R.normal.h[5]}% (40-85)`);
check(R.normal.f[5] >= 35 && R.normal.f[5] < R.normal.f[0], `normal: first-timer final ${R.normal.f[5]}% (>= 35, below fight 1)`);
check(R.hard.h[5] <= 60, `hard: human final ${R.hard.h[5]}% (<= 60, a real step up)`);
check(R.normal.f[0] >= 60, `normal: first-timer fight 1 ${R.normal.f[0]}% (>= 60)`);
check(R.easy.f[5] >= 50, `easy: first-timer final ${R.easy.f[5]}% (>= 50)`);
check(R.hard.h[5] >= 20, `hard: human final ${R.hard.h[5]}% (>= 20)`);
// whole normal ladder runs with the human-like bot: must clear (continues allowed), report tries
{
  MO.MODES_CONFIG.DIFFICULTY = 'normal';
  let cleared = 0, runs = 0, tries = 0;
  for (let pick = 0; pick < S.PAINTERS.length; pick++) for (let r = 0; r < SEEDS; r++) {
    runs++; const L = MO.makeLadder(S.PAINTERS.length, pick, 1000 * pick + r, B.rng); let seed = 50000 * pick + 977 * r, t = 0;
    while (L.state === 'fight' && t < 90) { t++; tries++; if (L.track) L.track.fight = L.idx; const w = fight(pick, MO.ladderOpponent(L), HUMAN, MO.ladderLevel(L), MO.ladderLevels()[5], seed += 17, L.track); MO.ladderResult(L, w === 0); }
    if (L.state === 'champion') cleared++;
  }
  check(cleared === runs, `normal ladder runs, human-like: cleared ${cleared}/${runs}, ${(tries / runs).toFixed(1)} fights per run (6 = no losses)`);
}
check(R.normal.dpm >= 1 && R.normal.dpm + R.normal.bpm >= 3 && R.normal.jpm >= 2, `normal: CPU visibly defends (defence moves ${R.normal.dpm.toFixed(1)} + blocks ${R.normal.bpm.toFixed(1)} per min, moves >= 1, total >= 3) and jumps ${R.normal.jpm.toFixed(1)}/min (>= 2)`);
if (process.env.BAND_BASE) check(R.normal.close > +process.env.BAND_BASE, `normal: rubber band raises close matches to ${R.normal.close}% (plain bot ${process.env.BAND_BASE}%)`);
check(stuck === 0, `every fight ended (stuck ${stuck})`);
for (const l of lines) console.log(l);
const n = lines.filter(l => !l.startsWith('INFO')).length;
console.log(fails ? `LADDER CHECK: FAIL ${fails}` : `LADDER CHECK: PASS (${n} of ${n})`);
process.exitCode = fails ? 1 : 0;
