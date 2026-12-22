// Net check: rollback online versus over a fake link (lag, jitter, loss, duplicates, reordering, clock drift), bots on both sides.
// PASS needs: 0 desyncs, every compared checksum equal, each side's final state equal to an offline replay of both input logs,
// stalls under the budget, and a mutation (rollback off) that must FAIL. Prints PASS/FAIL lines only. Usage: node tools/net-check.js [seeds]
'use strict';
const path = require('path');
const NET_PATH = process.env.NET_JS || path.join(__dirname, '..', 'net.js');
const S = require('../sim.js'), B = require('../bot.js'), MO = require('../modes.js'), N = require(NET_PATH);
const SEEDS = +process.argv[2] || 3;
// one-way lag ms, jitter ms, loss, duplicate, clock drift of side 1
const LINKS = [
  { name: 'lan', lag: 2, jit: 1, loss: 0, dup: 0, drift: 1.0 },
  { name: 'city 40ms', lag: 20, jit: 5, loss: 0.01, dup: 0.01, drift: 1.002 },
  { name: 'country 100ms', lag: 50, jit: 15, loss: 0.03, dup: 0.02, drift: 0.998 },
  { name: 'far 160ms', lag: 80, jit: 25, loss: 0.05, dup: 0.02, drift: 1.01 },
  { name: 'bad wifi 15% loss', lag: 40, jit: 40, loss: 0.15, dup: 0.05, drift: 1.0 },
];
// stall budget: share of ticks spent waiting, per link (beyond this the game feels frozen)
const STALL_MAX = { 'lan': 0.02, 'city 40ms': 0.03, 'country 100ms': 0.06, 'far 160ms': 0.15, 'bad wifi 15% loss': 0.2 };
const TICKS = 60 * 60;
// keep fighting the whole minute: many rounds, KOs and round resets inside the rollback window
MO.MODES_CONFIG.ROUNDS_TO_WIN = 99;

function runPair(link, seed) {
  const R = B.rng(seed * 7919 + 13);
  const ms = [MO.makeMatch(S), MO.makeMatch(S)];
  const p0 = seed % 7, p1 = (seed * 3 + 1) % 7;
  MO.matchStart(ms[0], p0, p1); MO.matchStart(ms[1], p0, p1);
  const q = [];
  const now = [0, 0];
  const sess = [0, 1].map(side => N.makeSession({ modes: MO, match: ms[side], side,
    send: (u8) => {
      if (R() < link.loss) return;
      const copies = R() < link.dup ? 2 : 1;
      for (let c = 0; c < copies; c++) q.push({ to: 1 - side, at: now[side] + link.lag + R() * link.jit, data: Uint8Array.from(u8) });
    } }));
  const bots = [0, 1].map(side => B.makeBot(B.PROFILES.average, B.rng(seed * 31 + side)));
  const inp = [S.makeInput(), S.makeInput()];
  const logs = [[], []];
  let t = 0; const adv = [0, 0], step = 1000 / 60;
  const next = [0, 0];
  for (let k = 0; k < TICKS * 2 && (adv[0] < TICKS || adv[1] < TICKS); k++) {
    // advance the virtual clock to the next side's tick
    const side = next[0] <= next[1] ? 0 : 1; t = next[side]; now[side] = t;
    // deliver packets due by now
    for (let i = q.length - 1; i >= 0; i--) if (q[i].at <= t) { const p = q[i]; q.splice(i, 1); sess[p.to].receive(p.data, now[p.to] = Math.max(now[p.to], p.at)); }
    now[side] = t;
    const m = ms[side];
    B.botInput(m.g, m.g.f[side], m.g.f[1 - side], bots[side], inp[side]);
    const bits = N.packInput(inp[side]);
    const before = sess[side].cur;
    if (sess[side].tick(bits, t)) { logs[side][before + N.NET_CONFIG.DELAY] = bits; adv[side]++; }
    next[side] += step * (side ? link.drift : 1);
  }
  return { sess, logs, ms, p0, p1 };
}

// offline replay of both input logs up to frame F, checksum at the start of F
function replay(logs, p0, p1, F) {
  const m = MO.makeMatch(S); MO.matchStart(m, p0, p1);
  const i0 = S.makeInput(), i1 = S.makeInput(), L = N.makeSnapLayout(m);
  for (let f = 0; f < F; f++) {
    N.unpackInput(logs[0][f] || 0, i0); N.unpackInput(logs[1][f] || 0, i1);
    MO.matchStep(m, i0, i1);
  }
  return N.checksum(L, m);
}

let fails = 0, lines = [];
for (const link of LINKS) {
  let desync = 0, compared = 0, stalls = 0, ticks = 0, rb = 0, maxD = 0, waits = 0, replayBad = 0, rounds = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = runPair(link, seed);
    for (const s of r.sess) { desync += s.stats.desyncs; stalls += s.stats.stalls; rb += s.stats.rollbacks; waits += s.stats.waits; if (s.stats.maxDepth > maxD) maxD = s.stats.maxDepth; ticks += s.cur + s.stats.stalls + s.stats.waits; }
    rounds += r.ms[0].round;
    // both sides' final checksums at their common checked frames
    const a = r.sess[0], b = r.sess[1], M = N.NET_CONFIG.RING - 1;
    for (let i = 0; i <= M; i++) { const f = a.chkTag[i]; if (f >= 0 && b.chkTag[f & M] === f) { compared++; if (a.chk[i] !== b.chk[f & M]) desync++; } }
    // offline replay must equal each side's confirmed state
    for (const s of r.sess) {
      let best = -1; for (let i = 0; i <= M; i++) if (s.chkTag[i] > best) best = s.chkTag[i];
      if (best > 0 && replay(r.logs, r.p0, r.p1, best) !== s.chk[best & M]) replayBad++;
    }
  }
  const stallShare = stalls / ticks;
  const ok = desync === 0 && replayBad === 0 && compared > 0 && stallShare <= STALL_MAX[link.name];
  if (!ok) fails++;
  lines.push(`${ok ? 'PASS' : 'FAIL'} ${link.name.padEnd(18)} desyncs ${desync} replay-mismatch ${replayBad} compared ${compared} stalls ${(stallShare * 100).toFixed(1)}% (max ${STALL_MAX[link.name] * 100}%) rollbacks/s ${(rb / (ticks / 60)).toFixed(1)} max depth ${maxD} waits ${waits} rounds ${rounds}`);
}
// determinism: the same inputs twice give the same checksum
{
  const logs = [[], []], R = B.rng(99);
  for (let f = 0; f < 4000; f++) { logs[0][f] = (R() * 128) | 0; logs[1][f] = (R() * 128) | 0; }
  const ok = replay(logs, 2, 5, 4000) === replay(logs, 2, 5, 4000);
  if (!ok) fails++;
  lines.push(`${ok ? 'PASS' : 'FAIL'} determinism (4000 random-input frames twice)`);
}
// R2 2026-12-22: rollback across a round win. A snapshot taken 10 frames before the win, loaded after it and replayed with the
// same inputs, must give the straight run's checksum (wins, round, banner restored). The bot fights above stopped crossing a win
// inside a rollback after the B2 timing changes (net-mutation "snapshot misses wins" not caught, run 51063964538); this keeps it covered.
{
  const m = MO.makeMatch(S); MO.matchStart(m, 2, 5); const L = N.makeSnapLayout(m), R = B.rng(4242);
  const ring = []; for (let k = 0; k < 11; k++) ring.push(N.makeSnap(L));
  const ins = []; for (let k = 0; k < 11; k++) ins.push([0, 0]);
  const i0 = S.makeInput(), i1 = S.makeInput(); let set = false, W = -1, ok = false, f = 0;
  for (; f < 8000 && W < 0; f++) {
    if (!set && !m.banner) { m.g.f[0].hp = 1; m.g.f[1].hp = 1; set = true; }
    const w0 = m.wins[0] + m.wins[1];
    N.saveSnap(L, m, ring[f % 11]); const a = (R() * 128) | 0, b = (R() * 128) | 0; ins[f % 11][0] = a; ins[f % 11][1] = b;
    N.unpackInput(a, i0); N.unpackInput(b, i1); MO.matchStep(m, i0, i1);
    if (m.wins[0] + m.wins[1] !== w0) W = f;
  }
  if (W >= 10) {
    // straight run is at frame W+1; go on to W+1 with the ring holding frames W-9..W; load the snapshot of frame W-9 and replay 10 frames
    const c1 = N.checksum(L, m), from = W - 9; N.loadSnap(L, m, ring[from % 11]);
    for (let k = from; k <= W; k++) { N.unpackInput(ins[k % 11][0], i0); N.unpackInput(ins[k % 11][1], i1); MO.matchStep(m, i0, i1); }
    ok = N.checksum(L, m) === c1;
  }
  if (!ok) fails++;
  lines.push(`${ok ? 'PASS' : 'FAIL'} rollback across a round win (win at frame ${W}; snapshot 10 frames before it, replayed)`);
}
// per-tick cost: worst case is a full MAX_ROLLBACK replay every tick
{
  const m = MO.makeMatch(S); MO.matchStart(m, 0, 1); m.banner = 0;
  const L = N.makeSnapLayout(m), sn = N.makeSnap(L), i0 = S.makeInput(), i1 = S.makeInput();
  const t0 = process.hrtime.bigint(); const reps = 2000;
  for (let r = 0; r < reps; r++) { N.saveSnap(L, m, sn); for (let f = 0; f <= N.NET_CONFIG.MAX_ROLLBACK; f++) { i0.lp = f & 1; MO.matchStep(m, i0, i1); } if (m.done) MO.matchStart(m, 0, 1); N.loadSnap(L, m, sn); }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / reps;
  const ok = ms < 2;
  if (!ok) fails++;
  lines.push(`${ok ? 'PASS' : 'FAIL'} worst tick (save + ${N.NET_CONFIG.MAX_ROLLBACK + 1} frames replayed) ${ms.toFixed(3)} ms in node (budget 2 ms)`);
}
for (const l of lines) console.log(l);
console.log(fails ? `NET CHECK: FAIL ${fails}` : `NET CHECK: PASS (${lines.length} of ${lines.length})`);
process.exitCode = fails ? 1 : 0;
