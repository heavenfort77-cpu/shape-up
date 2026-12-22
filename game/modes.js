// Shape Up modes: match flow (rounds, banner, KO pause) and the arcade ladder. Pure logic, no DOM, runs in node and the browser.
// The match is one plain state object stepped once per sim frame, so online rollback can save and restore it whole.
'use strict';
(function (root) {

const MODES_CONFIG = {
  // rounds a painter needs to win the match
  ROUNDS_TO_WIN: 2,
  // frames the "Round N" banner holds the fight before inputs count (90 = 1.5 s)
  BANNER_FRAMES: 90,
  // frames the fight freezes after a KO or time-out before the next round (45 = 0.75 s)
  KO_FRAMES: 45,
  // ladder opponents beaten in a run (the other 6 painters)
  LADDER_FIGHTS: 6,
  // CPU difficulty: 'easy', 'normal' or 'hard' (leo 2026-12-21: "have not won a single match", so the CPU starts beatable; the menu can change it)
  DIFFICULTY: 'normal',
  // CPU strength per ladder fight: -1 = trainee, 0 = newbie, 1 = average, 2 = expert profile, blended in between.
  // Each run ramps at most 1.4x in CPU reaction speed from the first fight to the last (ladder-check gates it).
  LADDER_LEVELS: {
    easy: [-1, -0.9, -0.8, -0.7, -0.6, -0.5],
    normal: [-0.4, -0.2, 0, 0.15, 0.3, 0.45],
    hard: [0.5, 0.6, 0.7, 0.8, 0.9, 1.0],
  },
  // CPU strength of a single versus-CPU match per difficulty (hard = the old default "average" CPU)
  CPU_LEVEL: { easy: -0.5, normal: 0.25, hard: 1.0 },
  // weakest CPU (level -1): slow to react, misses half the threats, never punishes
  TRAINEE: { tech: 0, react: 42, spread: 10, skip: 0.5, noise: 0.15, aggro: 0.08, punish: 0, read: 0, counter: 0, wary: 0, duck: 0, jumpIn: 0.001, grab: 0.005, dash: 0, combo: 0, air: 1, duckPoke: 0, motion: 0, aa: 0, b214: 0 },
  // continues per ladder run (-1 = unlimited; a lost fight is retried from its start)
  CONTINUES: -1,
};

// ---------- match ----------
// g: an existing game object to drive (the view keeps drawing the same one), or a new one
function makeMatch(sim, g) {
  return { sim, g: g || sim.makeGame(), p0: 0, p1: 1, wins: [0, 0], round: 0, banner: 0, ko: 0, done: false, winner: -1, lastRound: -1 };
}
function matchStart(m, p0, p1) {
  m.p0 = p0; m.p1 = p1; m.wins[0] = m.wins[1] = 0; m.round = 0; m.done = false; m.winner = -1; m.lastRound = -1; m.ko = 0;
  matchNewRound(m);
}
function matchNewRound(m) {
  m.sim.resetRound(m.g, m.p0, m.p1); m.round++; m.banner = MODES_CONFIG.BANNER_FRAMES; m.ko = 0;
}
// one fixed step. The view polls m.round, m.ko and m.done to reset its own state; no callbacks, so replayed frames stay silent.
function matchStep(m, in0, in1) {
  if (m.done) return;
  if (m.banner > 0) { m.banner--; return; }
  if (m.ko > 0) {
    m.ko--;
    if (m.ko === 0) {
      const R = MODES_CONFIG.ROUNDS_TO_WIN;
      if (m.wins[0] >= R || m.wins[1] >= R) { m.done = true; m.winner = m.wins[0] >= R ? 0 : 1; }
      else matchNewRound(m);
    }
    return;
  }
  m.sim.step(m.g, in0, in1);
  if (m.g.over) {
    if (m.g.winner >= 0) m.wins[m.g.winner]++;
    m.lastRound = m.g.winner;
    m.ko = MODES_CONFIG.KO_FRAMES > 0 ? MODES_CONFIG.KO_FRAMES : 1;
  }
}

// ---------- arcade ladder ----------
function makeLadder(nPainters, pick, seed, rngFn) {
  const order = [];
  for (let i = 0; i < nPainters; i++) if (i !== pick) order.push(i);
  const R = rngFn(seed >>> 0);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
  order.length = Math.min(order.length, MODES_CONFIG.LADDER_FIGHTS);
  return { pick, order, idx: 0, state: 'fight', losses: 0, continuesLeft: MODES_CONFIG.CONTINUES, seed: seed >>> 0 };
}
function ladderOpponent(L) { return L.order[L.idx]; }
function ladderLevels() { return MODES_CONFIG.LADDER_LEVELS[MODES_CONFIG.DIFFICULTY] || MODES_CONFIG.LADDER_LEVELS.normal; }
function ladderLevel(L) { const lv = ladderLevels(); return lv[Math.min(L.idx, lv.length - 1)]; }
function cpuLevel() { const c = MODES_CONFIG.CPU_LEVEL[MODES_CONFIG.DIFFICULTY]; return c === undefined ? MODES_CONFIG.CPU_LEVEL.normal : c; }
// result of the current fight: 'next' (more fights), 'champion' (ladder cleared), 'retry' (lost, continue) or 'over' (no continues left)
function ladderResult(L, won) {
  if (won) {
    L.idx++;
    L.state = L.idx >= L.order.length ? 'champion' : 'fight';
    return L.state === 'champion' ? 'champion' : 'next';
  }
  L.losses++;
  if (L.continuesLeft === 0) { L.state = 'over'; return 'over'; }
  if (L.continuesLeft > 0) L.continuesLeft--;
  L.state = 'fight';
  return 'retry';
}
// CPU profile for a level: blend of the trainee (-1) and the tested bot profiles (newbie 0, average 1, expert 2), written into out
// N1 2026-12-21: new-move keys (duck, jumpIn, grab, dash, combo, air, duckPoke) so CPU levels use crouch, jump-ins, throws, dashes and combos
const PROFILE_KEYS = ['tech', 'react', 'spread', 'skip', 'noise', 'aggro', 'punish', 'read', 'counter', 'wary', 'duck', 'jumpIn', 'grab', 'dash', 'combo', 'air', 'duckPoke', 'motion', 'aa', 'b214'];
function ladderProfile(profiles, level, out) {
  const ladder = [MODES_CONFIG.TRAINEE, profiles.newbie, profiles.average, profiles.expert];
  const lv = (level < -1 ? -1 : level > 2 ? 2 : level) + 1, i = Math.min(2, Math.floor(lv)), t = lv - i, a = ladder[i], b = ladder[i + 1];
  for (const k of PROFILE_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  // reaction times and spreads are whole frames in bot.js
  out.react = Math.round(out.react); out.spread = Math.round(out.spread);
  return out;
}

const API = { MODES_CONFIG, makeMatch, matchStart, matchNewRound, matchStep, makeLadder, ladderOpponent, ladderLevel, ladderLevels, cpuLevel, ladderResult, ladderProfile, PROFILE_KEYS };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeModes = API;
})(typeof window !== 'undefined' ? window : globalThis);
