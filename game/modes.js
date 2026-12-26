// Shape Up modes: match flow (rounds, banner, KO pause) and the arcade ladder. Pure logic, no DOM, runs in node and the browser.
// The match is one plain state object stepped once per sim frame, so online rollback can save and restore it whole.
'use strict';
(function (root) {

// room for one count per sim move (S.MV); moves-more-check fails if the sim grows past it
const MOVE_SLOTS = 32;
const MODES_CONFIG = {
  // rounds a painter needs to win the match
  ROUNDS_TO_WIN: 2,
  // frames the "Round N" banner holds the fight before inputs count (90 = 1.5 s)
  BANNER_FRAMES: 90,
  // frames between a KO or time-out and the next round. KO1 (leo 2026-12-26 "needs a floor pose and a win pose"): 45 -> 120 (2 s), so the fall,
  // the floor picture and the win picture are all seen
  KO_FRAMES: 120,
  // ladder opponents beaten in a run (the other 6 painters)
  LADDER_FIGHTS: 6,
  // CPU difficulty: 'easy', 'normal' or 'hard' (leo 2026-12-21: "have not won a single match", so the CPU starts beatable; the menu can change it)
  DIFFICULTY: 'normal',
  // CPU strength per ladder fight: -1 = trainee, 0 = newbie, 1 = average, 2 = expert profile, blended in between.
  // Each run ramps at most 1.4x in CPU reaction speed from the first fight to the last (ladder-check gates it).
  LADDER_LEVELS: {
    easy: [-1, -0.9, -0.8, -0.7, -0.6, -0.5],
    normal: [-0.4, -0.2, 0, 0.15, 0.3, 0.45],
    // hard: the first fight went from 0.5 to 0.55 with MORE1 (a CPU that uses its whole list lost more to a mashed heavy punch)
    // FIT2: last fight 1.0 -> 1.05 (the human-like bot won 59% of it after the hit areas were fitted, 55% before; now 53%)
    hard: [0.55, 0.6, 0.7, 0.8, 0.9, 1.05],
  },
  // CPU strength of a single versus-CPU match per difficulty (hard = the old default "average" CPU)
  CPU_LEVEL: { easy: -0.5, normal: 0.25, hard: 1.0 },
  // weakest CPU (level -1): slow to react, misses half the threats, never punishes
  TRAINEE: { tech: 0, react: 42, spread: 10, skip: 0.5, noise: 0.15, aggro: 0.08, punish: 0, read: 0, counter: 0, wary: 0, duck: 0, jumpIn: 0.001, grab: 0.005, dash: 0, combo: 0, air: 1, duckPoke: 0, aa: 0, b214: 0 },
  // ADAPT (leo 2026-12-23 "can it be set the first 2 cpu track how you play and subsequent fighter adjust accordingly. i want it to be
  // challenging not die die"): the CPU's push (0 = gentlest, 1 = the old fixed CPU of that difficulty) follows how the player does.
  // It moves the CPU's level inside the difficulty's own LADDER_LEVELS row and how often it attacks, never damage or health.
  // Hard keeps its fixed levels. false = every difficulty as before
  ADAPT: true,
  // push the first rival starts with, per difficulty (a difficulty not listed here does not adapt)
  ADAPT_START: { easy: 0.15, normal: 0.35 },
  // CPU level at push 0 and at push 1, and the highest push for a strong player: 1.5 on Easy is level 0.65 (Hard starts at 0.5), 1.65 on Normal is level 1 (Hard's last).
  // Past the 1.4x cap in reaction speed (ladder rule) the reaction stops; only choices such as punishing and combos keep growing
  ADAPT_LEVELS: { easy: [-1, 0.1], normal: [-0.4, 0.45] },
  ADAPT_TOP: { easy: 1.5, normal: 1.65 },
  ADAPT_REACT_CAP: 1.4,
  // share of the damage in a round the player should deal, per ladder fight: above it the next round pushes harder, below it softer
  ADAPT_AIM: { easy: [0.6, 0.58, 0.55, 0.53, 0.52, 0.5], normal: [0.57, 0.54, 0.53, 0.52, 0.52, 0.52] },
  // how far one round moves the push: in the rivals that learn, and in the later ones
  ADAPT_LEARN: 1.2, ADAPT_LATER: 0.7,
  // rivals that learn before the rest use what they saw (leo: "the first 2 cpu")
  ADAPT_FIGHTS: 2,
  // inside a fight: how much a full-health lead and a round lead soften the CPU (and a deficit hardens it), in push
  ADAPT_HP: 0.4, ADAPT_ROUND: 0.1,
  // the same in the last ladder fight (leo 2026-12-23 "the last one to be close shave"): stronger, so it goes to the last round and to low health
  FINAL_HP: 1.8, FINAL_ROUND: 0.3,
  // strong players (leo 2026-12-23 "do all": the last fight a close shave for them too). A player who has pushed the CPU past 1 meets a last rival
  // lifted by this much per push over 1, up to FINAL_TOP, who also makes sharper choices: values its profile moves to (skip = attacks it
  // overlooks, punish, counter after a block, combo), fully at FINAL_SHARP_AT. Reaction cap, attack warnings, damage and health stay as they are
  FINAL_LIFT: { easy: 3, normal: 2 },
  FINAL_TOP: { easy: 2.8, normal: 2.8 },
  FINAL_SHARP: { skip: 0, punish: 1, counter: 1, combo: 1 }, FINAL_SHARP_AT: 1.8,
  // spam must not win (leo 2026-12-20): a player whose attacks are this share one single move (after SPAM_MIN attacks) is never eased below SPAM_PUSH
  SPAM_SHARE: 0.8, SPAM_MIN: 12, SPAM_PUSH: 1,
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

// ---------- what the CPU has learned about the player ----------
// one per ladder run (and one for versus matches while the page is open); null = this difficulty does not adapt. cpu.js fills it, round by round.
// push 0-1; fight = rivals met so far (0 = the first); round counters: frames, damage dealt and taken by the player, jumps, shots, hits guarded and eaten
function makeTrack(ladder) {
  const M = MODES_CONFIG, d = M.DIFFICULTY, s = M.ADAPT_START[d];
  if (!M.ADAPT || s === undefined) return null;
  return { diff: d, push: s, ladder: !!ladder, fight: 0, open: false, frames: 0, jumps: 0, shots: 0, guarded: 0, eaten: 0, air: false, st: 0, ms: -1, attacks: 0, moves: new Int32Array(MOVE_SLOTS) };
}
function trackLevel(t, push) { const lv = MODES_CONFIG.ADAPT_LEVELS[t.diff]; return lv[0] + (lv[1] - lv[0]) * push; }
// does this player press one single attack again and again?
function trackSpam(t) {
  let m = 0; for (let i = 0; i < t.moves.length; i++) if (t.moves[i] > m) m = t.moves[i];
  return t.attacks >= MODES_CONFIG.SPAM_MIN && m >= t.attacks * MODES_CONFIG.SPAM_SHARE;
}
// the last rival's sharper choices, written into the CPU's profile (o); k = how far, 0-1
const SHARP = Object.keys(MODES_CONFIG.FINAL_SHARP);
function trackSharp(t, push, o) {
  const M = MODES_CONFIG; if (!t.ladder || t.fight !== M.LADDER_FIGHTS - 1 || push <= 1) return;
  const k = Math.min(1, (push - 1) / (M.FINAL_SHARP_AT - 1));
  for (let i = 0; i < SHARP.length; i++) o[SHARP[i]] += (M.FINAL_SHARP[SHARP[i]] - o[SHARP[i]]) * k;
}
// highest push of this fight
function trackTop(t) { const M = MODES_CONFIG; return (t.ladder && t.fight === M.LADDER_FIGHTS - 1 ? M.FINAL_TOP : M.ADAPT_TOP)[t.diff]; }
// push right now: what was learned, softer while the CPU leads (health -1..1, rounds) and harder while it trails
function trackPush(t, lead, rounds) {
  const M = MODES_CONFIG, fin = t.ladder && t.fight === M.LADDER_FIGHTS - 1, top = trackTop(t), low = trackSpam(t) ? M.SPAM_PUSH : 0;
  const p = Math.max(t.push, low) + (fin && t.push > 1 ? M.FINAL_LIFT[t.diff] * (t.push - 1) : 0) - (fin ? M.FINAL_HP : M.ADAPT_HP) * lead - (fin ? M.FINAL_ROUND : M.ADAPT_ROUND) * rounds;
  return p < low ? low : p > top ? top : p;
}
// a round ended: dealt and taken = health the CPU and the player lost
function trackRound(t, dealt, taken) {
  const M = MODES_CONFIG, aim = M.ADAPT_AIM[t.diff], a = aim[t.fight < aim.length ? t.fight : aim.length - 1], top = M.ADAPT_TOP[t.diff];
  if (dealt + taken <= 0) return;
  const p = t.push + (t.fight < M.ADAPT_FIGHTS ? M.ADAPT_LEARN : M.ADAPT_LATER) * (dealt / (dealt + taken) - a);
  t.push = p < 0 ? 0 : p > top ? top : p;
}

// ---------- arcade ladder ----------
function makeLadder(nPainters, pick, seed, rngFn) {
  const order = [];
  for (let i = 0; i < nPainters; i++) if (i !== pick) order.push(i);
  const R = rngFn(seed >>> 0);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
  order.length = Math.min(order.length, MODES_CONFIG.LADDER_FIGHTS);
  return { pick, order, idx: 0, state: 'fight', losses: 0, track: makeTrack(true), continuesLeft: MODES_CONFIG.CONTINUES, seed: seed >>> 0 };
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
const PROFILE_KEYS = ['tech', 'react', 'spread', 'skip', 'noise', 'aggro', 'punish', 'read', 'counter', 'wary', 'duck', 'jumpIn', 'grab', 'dash', 'combo', 'air', 'duckPoke', 'aa', 'b214'];
function ladderProfile(profiles, level, out) {
  const ladder = [MODES_CONFIG.TRAINEE, profiles.newbie, profiles.average, profiles.expert];
  const lv = (level < -1 ? -1 : level > 2 ? 2 : level) + 1, i = Math.min(2, Math.floor(lv)), t = lv - i, a = ladder[i], b = ladder[i + 1];
  for (const k of PROFILE_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  // reaction times and spreads are whole frames in bot.js
  out.react = Math.round(out.react); out.spread = Math.round(out.spread);
  return out;
}

const API = { MODES_CONFIG, makeMatch, matchStart, matchNewRound, matchStep, makeLadder, ladderOpponent, ladderLevel, ladderLevels, cpuLevel, ladderResult, ladderProfile, PROFILE_KEYS, makeTrack, trackLevel, trackRound, trackPush, trackSpam, trackTop, trackSharp };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeModes = API;
})(typeof window !== 'undefined' ? window : globalThis);
