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
// B1 2026-12-22: patterns name actions (LP HP LK HK SP DEF), not keys, since the player can rebind keys.
// Old key patterns map over: J -> LP, K -> SP, L -> DEF, I -> SP+HP, U (throw) -> LP+LK, down+J -> down+LK and down+LP
const PATTERNS = [
  { name: 'SP', sp: 1, dir: 0 }, { name: 'SP+fwd', sp: 1, dir: 1 }, { name: 'SP+back', sp: 1, dir: -1 },
  { name: 'LP', lp: 1, dir: 0 }, { name: 'LP+fwd', lp: 1, dir: 1 }, { name: 'LP+back', lp: 1, dir: -1, near: 1 },
  { name: 'DEF', df: 1, dir: 0 }, { name: 'DEF+back', df: 1, dir: -1 },
  { name: 'all', lp: 1, hp: 1, lk: 1, hk: 1, sp: 1, df: 1, dir: 1 }, { name: 'SP+HP+back', sp: 1, hp: 1, dir: -1 },
  { name: 'jump+LP', lp: 1, up: 1, dir: 1 },
  { name: 'throw', lp: 1, lk: 1, dir: 0 }, { name: 'down+back', down: 1, dir: -1 }, { name: 'down+LK', down: 1, lk: 1, dir: 0 },
  { name: 'dash+throw', lp: 1, lk: 1, dash: 1 }, { name: 'LP,SP', lp: 1, sp: 1, alt: 1, dir: 1 },
  // B1 new normals: heavy punch, heavy kick, crouching LP, sweep, LP into HP chain
  { name: 'HP', hp: 1, dir: 0 }, { name: 'HP+fwd', hp: 1, dir: 1 }, { name: 'HK', hk: 1, dir: 0 }, { name: 'LK', lk: 1, dir: 0 },
  { name: 'down+LP', down: 1, lp: 1, dir: 0 }, { name: 'down+HK', down: 1, hk: 1, dir: 0 }, { name: 'LP,HP', lp: 1, hp: 1, alt: 2, dir: 1 },
];
function spamInput(g, me, inp, pt) {
  inp.left = inp.right = inp.up = false;
  const near = Math.abs(g.f[1].x - me.x) < C.LIGHT.reach + C.BODY_W - 5;
  inp.lp = !!pt.lp && (!pt.near || near); inp.hp = !!pt.hp; inp.lk = !!pt.lk; inp.hk = !!pt.hk; inp.sp = !!pt.sp; inp.df = !!pt.df; inp.up = !!pt.up; inp.down = !!pt.down;
  // alt 1: LP on even frames, SP on odd frames (poke, then cancel); alt 2: LP, then HP
  if (pt.alt === 1) { inp.lp = (g.frame & 1) === 0; inp.sp = !inp.lp; }
  if (pt.alt === 2) { inp.lp = (g.frame & 1) === 0; inp.hp = !inp.lp; }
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
