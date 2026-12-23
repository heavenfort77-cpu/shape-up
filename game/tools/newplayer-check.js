// New-player and adapting-rival check (leo 2026-12-23: "even in easy setting it is near unbeatable", "the first 2 cpu track how you play and
// subsequent fighter adjust accordingly ... challenging not die die", "the last one to be close shave").
// ladder-check's bots guard, space and punish every frame, so they won while leo lost. This check plays whole ladder runs the way the game does,
// with tools/beginner.js (a model of real new players, own code, Easy controls) next to the first-timer and human-like bots.
// Gates per difficulty and player: every run clears with retries; fight 1 and the later fights are won often enough, never "die die"; the last
// fight is close (third round, or the winner under 30 health) and either side can win it; reaction ramp <= 1.4x in a run; a player who does
// nothing never wins; mashing one button does not beat the run; versus matches on Easy are winnable. ADAPT=0 plays the old fixed CPU and must FAIL.
// Usage: node tools/newplayer-check.js [runs per painter] [easy|normal]
'use strict';
const S = require('../sim.js'), B = require('../bot.js'), MO = require('../modes.js'), CPU = require('../cpu.js'), { BEGINNERS, makeBeginner, beginnerInput } = require('./beginner.js');
const RUNS = +process.argv[2] || 4, ONLY = process.argv[3] || '', M = MO.MODES_CONFIG, NP = S.PAINTERS.length, CAP = 40;
if (process.env.ADAPT === '0') M.ADAPT = false;
// the two bots of ladder-check
const FIRST = { react: 25, spread: 8, skip: 0.4, noise: 0.12, aggro: 0.15, punish: 0.1, read: 0.05, counter: 0.1, wary: 0.15, duck: 0.1, jumpIn: 0.002, grab: 0.01, dash: 0.003, combo: 0.1, air: 1, duckPoke: 0 };
const HUMAN = { react: 15, spread: 6, skip: 0.25, noise: 0.08, aggro: 0.2, punish: 0.3, read: 0.2, counter: 0.25, wary: 0.3, duck: 0.3, jumpIn: 0.003, grab: 0.03, dash: 0.008, combo: 0.4, air: 1, duckPoke: 0 };
const bot = pr => seed => { const b = B.makeBot(pr, B.rng(seed)); return (g, a, o, i) => B.botInput(g, a, o, b, i); };
const newbie = (k, easy) => seed => { const b = makeBeginner(BEGINNERS[k], easy, seed); return (g, a, o, i) => beginnerInput(g, a, o, b, i); };
const mash = btn => () => (g, a, o, i) => { i.right = a.face === 1; i.left = !i.right; i[btn] = true; };
const PLAYERS = { attacker: newbie('attacker', true), 'attacker-classic': newbie('attacker', false), careful: newbie('careful', true), distance: newbie('distance', true), lost: newbie('lost', true), 'first-timer': bot(FIRST), human: bot(HUMAN), expert: bot(B.PROFILES.expert) };
let fails = 0, n = 0; const check = (ok, t) => { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t}`); };
const st = { atk: 0, frames: 0, lo: 99, hi: 0 };
function match(player, pick, opp, cpu, seed) {
  const m = MO.makeMatch(S), i0 = S.makeInput(), i1 = S.makeInput(); MO.matchStart(m, pick, opp); let play = null, round = -1, ms = -1;
  for (let f = 0; f < 21600 && !m.done; f++) {
    if (m.round !== round) { round = m.round; ms = -1; play = player && player(seed + 2 * round); CPU.cpuRound(cpu, seed + 2 * round + 1); }
    const a = m.g.f[0], o = m.g.f[1]; if (play) play(m.g, a, o, i0);
    CPU.cpuInput(m.g, o, a, cpu, i1, m.wins[1], m.wins[0]); MO.matchStep(m, i0, i1);
    if (!m.banner && !m.ko) { st.frames++; st.lo = Math.min(st.lo, cpu.prof.react); st.hi = Math.max(st.hi, cpu.prof.react); }
    if (o.st === S.ST.MOVE && o.mv !== S.MV.DEFENCE && o.moveStart !== ms) { ms = o.moveStart; st.atk++; }
  }
  return m;
}
// one ladder run as arcade.js plays it; r collects first-try wins per fight and the last fight's numbers
function ladder(player, pick, k, r) {
  const L = MO.makeLadder(NP, pick, 1000 * pick + k, B.rng), lv = MO.ladderLevels(); let seed = 50000 * pick + 977 * k, t = 0, last = -1;
  st.lo = 99; st.hi = 0;
  while (L.state === 'fight' && t < CAP) {
    t++; seed += 17; const at = L.idx; if (L.track) L.track.fight = at;
    const m = match(player, pick, MO.ladderOpponent(L), CPU.makeCpu(MO.ladderLevel(L), lv[5], seed + 1, L.track), seed), w = m.winner === 0;
    if (at !== last) { r.n[at]++; if (w) r.w[at]++; last = at; }
    if (at === 5) { const hp = m.g.f[m.winner].hp, third = m.wins[0] + m.wins[1] > 2; r.fn++; if (w) r.fw++; if (third) r.third++; if (third || hp < 0.3 * S.CONFIG.HP) r.close++; r.hp += hp; }
    MO.ladderResult(L, w);
  }
  r.runs++; r.tries += t; r.ramp = Math.max(r.ramp, st.hi / st.lo); if (L.state === 'champion') r.clear++;
}
const pc = (a, b) => b ? Math.round(100 * a / b) : 0;
function runs(player, k) { const r = { n: [0, 0, 0, 0, 0, 0], w: [0, 0, 0, 0, 0, 0], fn: 0, fw: 0, third: 0, close: 0, hp: 0, runs: 0, tries: 0, clear: 0, ramp: 0 }; st.atk = st.frames = 0; for (let p = 0; p < NP; p++) for (let i = 0; i < k; i++) ladder(player, p, i, r); return r; }
// floors: fight 1, fights 2-5, last fight (all tries); the bands leave room for about 28 runs of noise
const GATE = { easy: [80, 60, 35], normal: [40, 35, 30] };
for (const d of ['easy', 'normal']) {
  if (ONLY && ONLY !== d) continue; M.DIFFICULTY = d;
  for (const k in PLAYERS) {
    const r = runs(PLAYERS[k], RUNS), w = r.w.map((x, i) => pc(x, r.n[i])), fin = pc(r.fw, r.fn), close = pc(r.close, r.fn), G = GATE[d];
    const t = `${d.padEnd(6)} ${k.padEnd(16)} first-try wins ${w.join(' ')} | last fight: won ${fin}%, third round ${pc(r.third, r.fn)}%, close ${close}%, winner left ${r.fn ? Math.round(r.hp / r.fn) : 0} health | cleared ${r.clear}/${r.runs}, ${(r.tries / r.runs).toFixed(1)} fights a run | CPU attacks ${(st.atk / st.frames * 3600).toFixed(0)}/min, reaction ramp ${r.ramp.toFixed(2)}x`;
    // an expert walks through the early fights, but the last one must hold (leo 2026-12-23 "do all": a close shave for strong players too)
    const ok = r.clear === r.runs && r.ramp <= 1.4 && (k === 'expert' ? fin >= 35 && fin <= 80 && close >= 65 : w[0] >= G[0] && Math.min(w[1], w[2], w[3], w[4]) >= G[1] && fin >= G[2] && fin <= 92 && close >= 70);
    check(ok, t);
  }
  let idle = 0; for (let p = 0; p < NP; p++) { const x = { n: [0, 0, 0, 0, 0, 0], w: [0, 0, 0, 0, 0, 0], fn: 0, fw: 0, third: 0, close: 0, hp: 0, runs: 0, tries: 0, clear: 0, ramp: 0 }; ladder(null, p, 0, x); idle += x.w[0] + x.clear; }
  check(idle === 0, `${d}: a player who does nothing never wins a fight (${CAP} tries each)`);
  // spam (leo 2026-12-20 "spam must not win", 35%): the last fight against one-button mashing
  for (const b of ['lp', 'hp', 'lk']) { const r = runs(mash(b), 1); console.log(`INFO ${d} mashing ${b}: first-try wins ${r.w.map((x, i) => r.n[i] ? pc(x, r.n[i]) : '-').join(' ')}`); const lateW = r.w[2] + r.w[3] + r.w[4] + r.w[5], fl = r.fn ? pc(r.fw, r.fn) : 0; check(fl <= 35, `${d}: mashing ${b} wins the last fight ${fl}% (<= 35), ${lateW} first-try wins in fights 3-6`); }
  // versus matches: learning goes on from match to match
  for (const k of ['attacker', 'lost']) {
    let w = 0, t = 0; for (let p = 0; p < NP; p++) { const tr = MO.makeTrack(); for (let q = 0; q < 6; q++) { if (tr) tr.fight = q; t++; const lv = MO.cpuLevel(), pk = MO.ladderLevels()[5]; if (match(PLAYERS[k], p, (p + 1 + q % 6) % NP, CPU.makeCpu(lv, Math.max(lv, pk), 700 * p + q, tr), 900 * p + 31 * q).winner === 0) w++; } }
    check(pc(w, t) >= (d === 'easy' ? 60 : 40), `${d}: versus CPU, ${k} wins ${pc(w, t)}% of ${t}`);
  }
}
console.log(fails ? `NEW PLAYER CHECK: FAIL ${fails} of ${n}` : `NEW PLAYER CHECK: PASS (${n} of ${n})`); process.exitCode = fails ? 1 : 0;
