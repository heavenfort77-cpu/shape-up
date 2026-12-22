// Shape Up bots: shared by the game (opponent) and the headless bot panel.
(function (root) {
'use strict';
const S = (typeof module !== 'undefined' && module.exports) ? require('./sim.js') : root.ShapeSim;
const { CONFIG: C, ST, MV } = S;
// bot profiles: reaction frames (mean, spread), chance to miss a threat, chance of a random press per decision, aggression
const PROFILES = {
// punish: chance to rush in and hit a painter stuck in a special's recovery; read: chance to walk in while the opponent's special is on cooldown
// wary: chance to guard after its own poke was blocked (pressing again would be 3 frames late and lose to a lunge)
// counter: chance to hit back the moment its own blockstun ends, when the blocked attacker is still stuck long enough (no reaction needed: the block itself is the cue)
// N1 2026-12-21 new moves: duck = chance to crouch-guard a seen poke; jumpIn = chance per frame at mid range to jump in (air attack on the way down);
// air = 1 to air-attack on the way down; motion = chance a special or super press is done as a motion input (D, DF, F); duckPoke = 1 to crouch-guard at poke range after being poked (in-game CPU answer to poke mashing); grab = chance per frame to throw a guarding opponent up close; dash = chance per frame to dash in from far; combo = chance to cancel a poke that hit into the special
  expert:  { react: 14, spread: 3, skip: 0.05, noise: 0.02, aggro: 0.25, punish: 0.85, read: 0.8, counter: 0.9, wary: 0.8, duck: 0.6, jumpIn: 0.004, grab: 0.06, dash: 0.02, combo: 0.8, air: 1, duckPoke: 0, motion: 0.7 },
// K4 2026-12-20: the in-game CPU reacts in 0.30 s (was 0.37 s, too close to the 0.4 s tell floor) and misses 10% of threats (was 15%)
  average: { react: 18, spread: 5, skip: 0.10, noise: 0.05, aggro: 0.18, punish: 0.5, read: 0.4, counter: 0.5, wary: 0.5, duck: 0.4, jumpIn: 0.003, grab: 0.04, dash: 0.01, combo: 0.5, air: 1, duckPoke: 1, motion: 0.4 },
  newbie:  { react: 32, spread: 8, skip: 0.30, noise: 0.10, aggro: 0.12, punish: 0.15, read: 0.1, counter: 0.15, wary: 0.1, duck: 0.1, jumpIn: 0.002, grab: 0.015, dash: 0.003, combo: 0.1, air: 1, duckPoke: 0, motion: 0.05 },
  masher:  { masher: true },
};

// share of aggro used per frame for pokes at close range (1 = a poke about every 5 frames, a masher's rate)
const POKE_RATE = 0.3;
function actionableBot(a) { return a.st === ST.IDLE && a.y === 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeBot(prof, R) {
  return { prof, R, notices: [], blockUntil: 0, jumpAt: -1, defAt: -1, lastOppMoveStart: -1, seenProj: new Set(), tracked: [], punishMs: -1, punishFrom: -1, punishOn: false, readMs: -1, readOn: false, inBlock: false, counterOn: false, pokeBlocked: false, pokedAt: -999, low: false, dashStep: 0, breakAt: -1, grabSeen: false, comboMs: -1, comboOn: false, oppAtkAt: -99, duckPoked: false, mseq: 0, mbtn: 'special', pL: false, pR: false, tL: -99, tR: -99 };
}

function sampleReactN(pr, R) { return Math.max(6, Math.round(pr.react + (R() * 2 - 1) * pr.spread)); }
function threatReach(opp) {
  const s = opp.p.special;
  if (opp.mv === MV.LIGHT) return C.LIGHT.reach + C.BODY_W;
  if (opp.mv === MV.AIR) return opp.p.air.dx + opp.p.air.w / 2 + C.BODY_W;
  if (opp.mv === MV.THROW) return C.BODY_W + C.THROW.reach;
  if (opp.mv === MV.SPECIAL || opp.mv === MV.SUPER) return s.kind === 'proj' ? 9999 : s.reach * (opp.mv === MV.SUPER ? 1.6 : 1) + Math.min(s.lunge || 0, C.LUNGE_MAX) + C.BODY_W;
  return 0;
}

// N1: a bot flicking a direction key would double-tap by accident and dash; only planned dashes (bot.dashStep) may tap twice
function botInput(g, me, opp, bot, inp) {
  // FEEL1: during the sim's hitstop freeze the bot presses nothing and rolls no new choices (a press here would be buffered;
  // spam-check run 50855131441: random presses buffered in the freeze lifted Vektor's back-off K spam to 38-41%)
  if (me.hs > 0 || opp.hs > 0) { inp.left = inp.right = inp.up = inp.down = inp.light = inp.special = inp.defence = inp.sup = false; return; }
  const planned = bot.dashStep === 2;
  const f = g.frame;
  // N1 motion input in progress: down, down-forward, forward (twice for the super), then the button
  if (bot.mseq > 0) {
    inp.left = inp.right = inp.up = inp.down = inp.light = inp.special = inp.defence = inp.sup = false;
    const n = bot.mbtn === 'sup' ? 6 : 3, k = bot.mseq - 1;
    if (me.st !== ST.IDLE || me.y !== 0) { bot.mseq = 0; }
    else if (k < n) { const step = k % 3; inp.down = step < 2; if (step > 0) { if (me.face === 1) inp.right = true; else inp.left = true; } bot.mseq++; }
    else { inp[bot.mbtn] = true; bot.mseq = 0; }
    bot.pL = inp.left; bot.pR = inp.right;
    return;
  }
  botCore(g, me, opp, bot, inp);
  if (!C.MOVES2 || bot.prof.masher) return;
  // some special and super presses become motion inputs (more damage, 3-6 frames later)
  // (only with room to spare: up close a 3-6 frame motion would be poked out)
  if ((inp.special || inp.sup) && me.st === ST.IDLE && me.y === 0 && Math.abs(opp.x - me.x) > 160 && bot.R() < (bot.prof.motion || 0)) {
    bot.mbtn = inp.sup ? 'sup' : 'special'; bot.mseq = 1;
    inp.special = inp.sup = false; inp.down = true; inp.left = inp.right = false; bot.mseq = 2;
    bot.pL = false; bot.pR = false;
    return;
  }
  // a short unplanned step BACK is held on until DASH_HOLD frames (unless the bot turns or ducks), so sim never reads it as a first tap
  // and the bot keeps its guard; forward steps keep the drop filter below (holding them on too moved fairness to 46-56)
  if (!bot.dashStep && me.face === 1 && bot.pL && !inp.left && !inp.right && !inp.down && f - bot.tL <= C.DASH_HOLD) inp.left = true;
  if (!bot.dashStep && me.face === -1 && bot.pR && !inp.right && !inp.left && !inp.down && f - bot.tR <= C.DASH_HOLD) inp.right = true;
  // mirror sim DASH_HOLD: a long hold let go is not a first tap, so the next press is safe
  if (bot.pL && !inp.left && f - bot.tL > C.DASH_HOLD) bot.tL = -99;
  if (bot.pR && !inp.right && f - bot.tR > C.DASH_HOLD) bot.tR = -99;
  if (inp.left && !bot.pL && !inp.down) { if (!planned && f - bot.tL <= C.DASH_TAP) inp.left = false; else bot.tL = f; }
  if (inp.right && !bot.pR && !inp.down) { if (!planned && f - bot.tR <= C.DASH_TAP) inp.right = false; else bot.tR = f; }
  bot.pL = inp.left; bot.pR = inp.right;
}
function botCore(g, me, opp, bot, inp) {
  inp.left = inp.right = inp.up = inp.down = inp.light = inp.special = inp.defence = inp.sup = false;
  const pr = bot.prof, R = bot.R, f = g.frame, M2 = C.MOVES2;
  if (pr.masher) {
    const k = Math.floor(R() * (M2 ? 10 : 8));
    if (k === 0) inp.left = true; else if (k === 1) inp.right = true; else if (k === 2) inp.up = R() < .2;
    else if (k === 3) inp.light = true; else if (k === 4) inp.special = true; else if (k === 5) inp.defence = R() < .3; else if (k === 6) inp.sup = true;
    else if (k === 8) inp.down = true; else if (k === 9) { inp.light = true; inp.defence = R() < .3; }
    return;
  }
  // N1: held by a throw: press L after my reaction time (the hold is 0.4 s)
  if (me.st === ST.GRABBED) {
    if (!bot.grabSeen) { bot.grabSeen = true; bot.breakAt = R() >= pr.skip ? f + sampleReactN(pr, R) : -1; }
    if (f === bot.breakAt) inp.defence = true;
    return;
  }
  bot.grabSeen = false;
  // N1 combo: my poke just hit, so cancel into the special (decided once per poke)
  if (M2 && me.st === ST.MOVE && me.mv === MV.LIGHT && opp.st === ST.HITSTUN && me.comboUntil >= f && me.cd === 0) {
    if (bot.comboMs !== me.moveStart) { bot.comboMs = me.moveStart; bot.comboOn = R() < pr.combo; }
    if (bot.comboOn) { inp.special = true; return; }
  }
  // N1 air attack: falling toward the opponent, strike once in reach
  if (M2 && pr.air && me.y > 0 && me.st === ST.IDLE && !me.airUsed && me.vy < 0 && Math.abs(opp.x - me.x) < me.p.air.dx + me.p.air.w / 2 + C.BODY_W) { inp.light = true; return; }
  // N1 dash: finish a started double tap (press, release, press)
  if (bot.dashStep) { bot.dashStep++; if (bot.dashStep === 3) { bot.dashStep = 0; if (me.face === 1) inp.right = true; else inp.left = true; } return; }
  const sampleReact = () => sampleReactN(pr, R);
  // notice opponent move starts
  if (opp.st === ST.MOVE && opp.moveStart !== bot.lastOppMoveStart && opp.mv !== MV.DEFENCE) {
    bot.lastOppMoveStart = opp.moveStart;
    if (R() >= pr.skip) bot.notices.push({ at: f + sampleReact(), kind: 'move', ms: opp.moveStart });
  }
  // notice projectiles flying at me
  for (const p of g.proj) {
    if (!p.on || p.owner === me.side) continue;
    const key = p.born * 64 + g.proj.indexOf(p) + p.moveStart * 4096;
    if (bot.seenProj.has(key)) continue;
    bot.seenProj.add(key);
    if (R() >= pr.skip) bot.notices.push({ at: f + sampleReact(), kind: 'proj', ref: p, ms: p.moveStart, plan: R() });
  }
  // act on notices that are due
  for (let i = bot.notices.length - 1; i >= 0; i--) {
    const n = bot.notices[i]; if (n.at > f) continue;
    bot.notices.splice(i, 1);
    if (n.kind === 'move') {
      if (opp.st === ST.MOVE && opp.moveStart === n.ms && Math.abs(opp.x - me.x) < threatReach(opp) + 40) {
        bot.blockUntil = f + 30;
        // a ground poke: duck under it (crouch guard); anything from the air is guarded standing
        bot.low = M2 && opp.mv === MV.LIGHT && opp.y === 0 && R() < pr.duck;
      }
    } else bot.tracked.push(n);
  }
  // tracked projectiles: answer by time to contact (jump a ground wave, raise a reflect or wall, or block)
  for (let i = bot.tracked.length - 1; i >= 0; i--) {
    const n = bot.tracked[i], p = n.ref;
    if (!p.on || p.owner === me.side || p.moveStart !== n.ms) { bot.tracked.splice(i, 1); continue; }
    const dist = (me.x - p.x) * Math.sign(p.vx), t = dist / Math.max(1, Math.abs(p.vx)) * 60;
    if (dist < -30) { bot.tracked.splice(i, 1); continue; }
    const d = me.p.defence;
    if (p.ground && n.plan < .6 && t < 14 && t > 4) { bot.jumpAt = f; continue; }
    if ((d.kind === 'reflect' || d.kind === 'wall') && n.plan >= .4 && t < 22 && t > d.startup + 1) { bot.defAt = f; continue; }
    if (t < 30) bot.blockUntil = Math.max(bot.blockUntil, f + 6);
  }
  const back = () => { if (me.face === 1) inp.left = true; else inp.right = true; };
  const fwd = () => { if (me.face === 1) inp.right = true; else inp.left = true; };
  if (bot.jumpAt === f) { inp.up = true; return; }
  if (bot.defAt === f) { inp.defence = true; return; }
  const dist0 = Math.abs(opp.x - me.x), s0 = me.p.special;
  // poked: an opponent who just hit me with a poke is waiting at poke range, so I stop at its edge and use reach instead of walking in
  if (me.st === ST.HITSTUN && opp.mv === MV.LIGHT) { if (bot.pokedAt !== f - 1) bot.duckPoked = M2 && R() < pr.duck; bot.pokedAt = f; }
  if (f - bot.pokedAt < 90 && f >= bot.blockUntil && actionableBot(me) && dist0 < C.LIGHT.reach + C.BODY_W + 60) {
    // N1: a poker waits at poke range, so duck the next poke (crouch guard) and punish it from there
    if (pr.duckPoke && bot.duckPoked && opp.y === 0 && dist0 < C.LIGHT.reach + C.BODY_W + 10) { bot.low = true; bot.blockUntil = f + 12; back(); inp.down = true; return; }
    const sReach = s0.kind === 'proj' ? 9999 : s0.reach + Math.min(s0.lunge || 0, C.LUNGE_MAX) + C.BODY_W - 10;
    if (me.cd === 0 && dist0 < sReach && R() < 0.2) { inp.special = true; return; }
    if (dist0 > C.LIGHT.reach + C.BODY_W - 5) { if (R() < 0.5) back(); return; }
  }
  // wary: my poke was blocked, so guard for a moment once it ends instead of poking again
  if (me.st === ST.MOVE && me.mv === MV.LIGHT && opp.st === ST.BLOCKSTUN) bot.pokeBlocked = true;
  if (bot.pokeBlocked && me.st !== ST.MOVE) { bot.pokeBlocked = false; if (R() < pr.wary) bot.blockUntil = Math.max(bot.blockUntil, f + 12); }
  // counter after a block: if the attacker is still stuck for longer than my poke takes, poke (or fire) at once
  if (me.st === ST.BLOCKSTUN) { if (!bot.inBlock) bot.counterOn = R() < pr.counter; bot.inBlock = true; }
  else if (bot.inBlock) {
    bot.inBlock = false;
    if (bot.counterOn && opp.st === ST.MOVE && opp.mv !== MV.DEFENCE) {
      const mdc = S.moveData(opp), leftc = mdc[0] + mdc[1] + mdc[2] - opp.mf;
      if (opp.mf > mdc[0] + mdc[1] && leftc > C.LIGHT.startup) {
        if (dist0 < C.LIGHT.reach + C.BODY_W - 5) { inp.light = true; return; }
        if (me.cd === 0 && s0.kind === 'proj') { inp.special = true; return; }
      }
    }
  }
  // punish: once the opponent's special is in recovery (seen after a reaction time), rush in and hit before it ends
  if (opp.st === ST.MOVE && (opp.mv === MV.SPECIAL || opp.mv === MV.SUPER) && opp.moveStart !== bot.punishMs) {
    const md = S.moveData(opp);
    if (opp.mf > md[0] + md[1]) { bot.punishMs = opp.moveStart; bot.punishOn = R() < pr.punish; bot.punishFrom = f + sampleReact(); }
  }
  if (bot.punishOn && opp.moveStart === bot.punishMs && f >= bot.punishFrom) {
    // frames the opponent is still stuck for; a move that is safe (recovers before my hit lands) is not punished
    const md = S.moveData(opp), left = md[0] + md[1] + md[2] - opp.mf, near = C.LIGHT.reach + C.BODY_W - 5;
    const myStart = Math.max(C.TELL_MIN, s0.startup), walkPx = C.WALK * (s0.kind === 'melee' ? C.MELEE_WALK : 1) / 60;
    if (opp.st !== ST.MOVE || f > bot.punishFrom + 40) bot.punishOn = false;
    else if (f >= bot.blockUntil || dist0 < near) {
      if (dist0 < near && left > C.LIGHT.startup) { inp.light = true; return; }
      if (me.cd === 0 && s0.kind === 'proj') { inp.special = true; return; }
      if (me.cd === 0 && left > myStart && dist0 < s0.reach + Math.min(s0.lunge || 0, C.LUNGE_MAX) + C.BODY_W - 10) { inp.special = true; return; }
      if (left > C.LIGHT.startup + (dist0 - near) / walkPx) { fwd(); return; }
      bot.punishOn = false;
    }
  }
  // read: the opponent's special is on cooldown, so walk in (once per special, by chance)
  if (opp.cd > 20 && opp.moveStart !== bot.readMs) { bot.readMs = opp.moveStart; bot.readOn = R() < pr.read; }
  if (bot.readOn && opp.cd > 20 && f >= bot.blockUntil && dist0 > C.LIGHT.reach + C.BODY_W) { fwd(); return; }
  if (f < bot.blockUntil) {
    // ducked a poke: it whiffs over me, so hit back while it recovers (duck, then punish)
    if (bot.low && opp.st === ST.MOVE && opp.mv === MV.LIGHT && actionableBot(me)) {
      const mdl = S.moveData(opp), leftl = mdl[0] + mdl[1] + mdl[2] - opp.mf;
      if (opp.mf > mdl[0] + mdl[1] && leftl > C.LIGHT.startup && Math.abs(opp.x - me.x) < C.LIGHT.reach + C.BODY_W - 5) { bot.blockUntil = f; inp.light = true; return; }
    }
    back(); if (bot.low && opp.y === 0 && opp.mv !== MV.AIR) inp.down = true; return;
  }
  bot.low = false;
  if (M2 && opp.st === ST.MOVE && opp.mv !== MV.DEFENCE) bot.oppAtkAt = f;
  if (M2 && actionableBot(me)) {
    const d = Math.abs(opp.x - me.x);
    // throw an opponent who sits in guard up close (not one who keeps pressing buttons: a poke beats a throw)
    if (d < C.BODY_W + C.THROW.reach - 4 && opp.y === 0 && opp.protect === 0 && opp.st === ST.IDLE && opp.blocking && f - bot.oppAtkAt > 20 && R() < pr.grab) { inp.light = true; inp.defence = true; return; }
    // jump in from mid range, dash in from far
    if (d > 150 && d < 260 && R() < pr.jumpIn) { inp.up = true; fwd(); return; }
    if (d > 260 && R() < pr.dash) { bot.dashStep = 1; fwd(); return; }
  }
  if (R() < pr.noise) { const k = Math.floor(R() * 4); if (k === 0) inp.light = true; else if (k === 1) inp.special = true; else if (k === 2) inp.up = true; else fwd(); return; }
  const dist = Math.abs(opp.x - me.x), s = me.p.special;
  if (S.shareOf(g, me.side) >= C.SUPER_SHARE && R() < .05) { inp.sup = true; return; }
  if (dist < C.LIGHT.reach + C.BODY_W - 5) { if (R() < pr.aggro * POKE_RATE) inp.light = true; else if (R() < .3) back(); return; }
  const specReach = s.kind === 'proj' ? 9999 : s.reach + Math.min(s.lunge || 0, C.LUNGE_MAX) + C.BODY_W - 10;
  // no shooting into a raised reflect or wall (the shot would come back or die): walk in to poke instead
  const shield = s.kind === 'proj' && opp.st === ST.MOVE && opp.mv === MV.DEFENCE && opp.p.defence.kind !== 'armor';
  if (shield) { fwd(); return; }
  if (dist < specReach && R() < pr.aggro * 0.5) { inp.special = true; return; }
  if (s.kind === 'proj' && dist > 300) { if (R() < .3) back(); return; }
  fwd();
}

const API = { PROFILES, rng, makeBot, botInput };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeBot = API;
})(this);
