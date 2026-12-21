// Spam audit: one side mashes a single button pattern, the other side is a reacting bot.
// Every pattern x every fighter x every opponent, vs the expert and the average (in-game) bot.
// FAIL if any pattern wins more than LIMIT of its rounds vs either bot. Usage: node tools/spam-check.js [seeds]
'use strict';
const S = require('../sim.js');
const { PROFILES, rng, makeBot, botInput } = require('../bot.js');
const { CONFIG: C, PAINTERS: P } = S;
// 32 seeds = 224 rounds per cell (about +-3%); fewer seeds made cells near the limit flip by noise
const SEEDS = +(process.argv[2] || 32);
// optional: only audit this fighter (name), for quick tuning; the full run is the gate
const ONLY = process.argv[3] || '';
// a one-button pattern may win at most this share of rounds vs a reacting bot
const LIMIT = 0.35;
// patterns: which buttons are held every frame; dir: 0 none, 1 forward, -1 back
const PATTERNS = [
  { name: 'K', k: 1, dir: 0 }, { name: 'K+fwd', k: 1, dir: 1 }, { name: 'K+back', k: 1, dir: -1 },
  { name: 'J', j: 1, dir: 0 }, { name: 'J+fwd', j: 1, dir: 1 }, { name: 'J+back', j: 1, dir: -1, near: 1 },
  { name: 'L', l: 1, dir: 0 }, { name: 'L+back', l: 1, dir: -1 },
  { name: 'JKLI', j: 1, k: 1, l: 1, i: 1, dir: 1 }, { name: 'KI+back', k: 1, i: 1, dir: -1 },
  { name: 'jump+J', j: 1, up: 1, dir: 1 },
  // N1 2026-12-21 new moves: throw mash (J+L), crouch-guard turtle, crouch + J mash, double-tap dash + throw, poke into special (J,K) mash
  { name: 'U', j: 1, l: 1, dir: 0 }, { name: 'down+back', down: 1, dir: -1 }, { name: 'down+J', down: 1, j: 1, dir: 0 },
  { name: 'dash+U', j: 1, l: 1, dash: 1 }, { name: 'J,K', j: 1, k: 1, alt: 1, dir: 1 },
];
function spamInput(g, me, inp, pt) {
  inp.left = inp.right = inp.up = false;
  const near = Math.abs(g.f[1].x - me.x) < C.LIGHT.reach + C.BODY_W - 5;
  inp.light = !!pt.j && (!pt.near || near); inp.special = !!pt.k; inp.defence = !!pt.l; inp.sup = !!pt.i; inp.up = !!pt.up; inp.down = !!pt.down;
  // alt: J on even frames, K on odd frames (poke, then cancel)
  if (pt.alt) { inp.light = (g.frame & 1) === 0; inp.special = !inp.light; }
  let dir = pt.dir;
  // dash: tap forward twice (on, off, on, off...) every frame pair, which dashes whenever the fighter is free
  if (pt.dash) dir = (g.frame & 1) ? 1 : 0;
  if (dir) { const right = (dir === 1) === (me.face === 1); if (right) inp.right = true; else inp.left = true; }
}
function play(pSpam, pOpp, prof, seed, pt) {
  const g = S.makeGame(); S.resetRound(g, pSpam, pOpp);
  const bot = makeBot(PROFILES[prof], rng(seed));
  const i0 = S.makeInput(), i1 = S.makeInput();
  while (!g.over) { spamInput(g, g.f[0], i0, pt); botInput(g, g.f[1], g.f[0], bot, i1); S.step(g, i0, i1); }
  return g.winner === 0;
}
let fails = 0, cells = 0;
for (const prof of ['expert', 'average']) {
  console.log(`SPAM vs ${prof} bot, win % per pattern: ${PATTERNS.map(p => p.name).join(' / ')}`);
  for (let i = 0; i < P.length; i++) {
    if (ONLY && P[i].name !== ONLY) continue;
    const out = []; let bad = [];
    for (const pt of PATTERNS) {
      let w = 0, n = 0;
      for (let j = 0; j < P.length; j++) for (let s = 1; s <= SEEDS; s++) { n++; if (play(i, j, prof, s * 100 + j, pt)) w++; }
      cells++; if (w / n > LIMIT) { fails++; bad.push(pt.name); }
      out.push(String(Math.round(100 * w / n)).padStart(3));
    }
    console.log(`  ${P[i].name.padEnd(10)} ${out.join(' ')}  ${bad.length ? 'FAIL ' + bad.join(',') : 'PASS'}`);
  }
}
console.log(`SPAM CHECK: ${fails ? 'FAIL' : 'PASS'}, ${cells - fails} of ${cells} cells pass (pattern win <= ${LIMIT * 100}%)`);
process.exitCode = fails ? 1 : 0;
