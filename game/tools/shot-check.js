// Shot check (a player on the build before 2026-12-23: "Vektor keeps shooting"). Every painter whose 236 is a shot, played by the CPU over whole
// Normal ladder runs against an attacking and a distance-keeping beginner and a human-like bot. Gates: shots a minute, shots as a share of all
// attacks, and the usual gap between two shots. That build: 15-23 a minute, 26-34%, 2.0-3.1 s. SHOT_GAP=0 turns the mix off and must FAIL.
// Usage: node tools/shot-check.js [runs per painter]
'use strict';
const S = require('../sim.js'), B = require('../bot.js'), MO = require('../modes.js'), CPU = require('../cpu.js'), { BEGINNERS, makeBeginner, beginnerInput } = require('./beginner.js');
// most shots a minute, largest share of attacks, shortest median gap in seconds
const MAX_RATE = 14, MAX_SHARE = 0.26, MIN_GAP = 3.3;
const RUNS = +process.argv[2] || 3, NP = S.PAINTERS.length;
if (process.env.SHOT_GAP) CPU.CPU_CONFIG.SHOT_GAP = +process.env.SHOT_GAP;
MO.MODES_CONFIG.DIFFICULTY = 'normal';
const HUMAN = { tech: 0.4, react: 15, spread: 6, skip: 0.25, noise: 0.08, aggro: 0.2, punish: 0.3, read: 0.2, counter: 0.25, wary: 0.3, duck: 0.3, jumpIn: 0.003, grab: 0.03, dash: 0.008, combo: 0.4, air: 1, duckPoke: 0, aa: 0.2, b214: 0.2 };
let fails = 0, n = 0;
for (const who of ['attacker', 'distance', 'human']) {
  const T = S.PAINTERS.map(() => ({ fr: 0, sh: 0, at: 0, gap: [] }));
  for (let pick = 0; pick < NP; pick++) for (let r = 0; r < RUNS; r++) {
    const L = MO.makeLadder(NP, pick, 1000 * pick + r, B.rng); let seed = 50000 * pick + 977 * r, t = 0;
    while (L.state === 'fight' && t < 40) {
      t++; seed += 17; const op = MO.ladderOpponent(L), q = T[op], lv = MO.ladderLevels(); L.track.fight = L.idx;
      const c = CPU.makeCpu(MO.ladderLevel(L), lv[5], seed + 1, L.track), m = MO.makeMatch(S), i0 = S.makeInput(), i1 = S.makeInput(); MO.matchStart(m, pick, op);
      let p = null, round = -1, ms = -1, last = -1;
      for (let f = 0; f < 21600 && !m.done; f++) {
        if (m.round !== round) { round = m.round; ms = last = -1; p = who === 'human' ? B.makeBot(HUMAN, B.rng(seed + 2 * round)) : makeBeginner(BEGINNERS[who], true, seed + 2 * round); CPU.cpuRound(c, seed + 2 * round + 1); }
        const a = m.g.f[0], o = m.g.f[1];
        if (who === 'human') B.botInput(m.g, a, o, p, i0); else beginnerInput(m.g, a, o, p, i0);
        CPU.cpuInput(m.g, o, a, c, i1, m.wins[1], m.wins[0]); MO.matchStep(m, i0, i1);
        if (m.banner || m.ko) continue; q.fr++;
        if (o.st !== S.ST.MOVE || o.moveStart === ms) continue;
        ms = o.moveStart; if (o.mv === S.MV.DEFENCE) continue; q.at++;
        if (S.isSpec(o.mv) && S.specOf(o, o.mv).kind === 'proj') { q.sh++; if (last >= 0) q.gap.push(m.g.frame - last); last = m.g.frame; }
      }
      MO.ladderResult(L, m.winner === 0);
    }
  }
  T.forEach((q, i) => {
    if (S.PAINTERS[i].special.kind !== 'proj') return;
    q.gap.sort((a, b) => a - b); const rate = q.sh / (q.fr / 3600), share = q.sh / q.at, gap = q.gap.length ? q.gap[q.gap.length >> 1] / 60 : 99, ok = q.at > 0 && q.sh > 0 && rate <= MAX_RATE && share <= MAX_SHARE && gap >= MIN_GAP;
    n++; if (!ok) fails++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${S.PAINTERS[i].name.padEnd(9)} against ${who.padEnd(8)}: ${rate.toFixed(1)} shots a minute, ${(100 * share).toFixed(0)}% of attacks, one every ${gap.toFixed(1)} s`);
  });
}
// the other side of it: a CPU that walks in more must not lose to one mashed heavy on Hard (leo 2026-12-20: spam must not win, 35%)
MO.MODES_CONFIG.DIFFICULTY = 'hard'; const H = MO.ladderLevels();
for (const btn of ['hp', 'hk']) for (const lv of [H[0], H[5]]) {
  let w = 0, k = 0;
  for (let o = 0; o < NP; o++) if (S.PAINTERS[o].special.kind === 'proj') for (let p = 0; p < NP; p++) if (p !== o) for (let s = 0; s < 5 * RUNS; s++) {
    const m = MO.makeMatch(S), c = CPU.makeCpu(lv, H[5], s * 31 + p, null), i0 = S.makeInput(), i1 = S.makeInput(); MO.matchStart(m, p, o); let r = -1;
    for (let f = 0; f < 21600 && !m.done; f++) { if (m.round !== r) { r = m.round; CPU.cpuRound(c, s * 77 + p * 5 + o + r); } const a = m.g.f[0]; i0.right = a.face === 1; i0.left = !i0.right; i0[btn] = true; CPU.cpuInput(m.g, m.g.f[1], a, c, i1, m.wins[1], m.wins[0]); MO.matchStep(m, i0, i1); }
    k++; if (m.winner === 0) w++;
  }
  const pct = 100 * w / k; n++; if (pct > 35) fails++; console.log(`${pct <= 35 ? 'PASS' : 'FAIL'} mashing ${btn} on Hard, fight ${lv === H[0] ? 1 : 6}: wins ${pct.toFixed(0)}% of ${k} (at most 35%)`);
}
console.log(`SHOT CHECK: ${fails ? 'FAIL ' + fails : 'PASS'} (${n - fails} of ${n}; at most ${MAX_RATE} a minute, ${100 * MAX_SHARE}%, gap at least ${MIN_GAP} s)`); process.exitCode = fails ? 1 : 0;
