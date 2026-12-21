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
  expert:  { react: 14, spread: 3, skip: 0.05, noise: 0.02, aggro: 0.25, punish: 0.85, read: 0.8, counter: 0.9, wary: 0.8 },
// K4 2026-12-20: the in-game CPU reacts in 0.30 s (was 0.37 s, too close to the 0.4 s tell floor) and misses 10% of threats (was 15%)
  average: { react: 18, spread: 5, skip: 0.10, noise: 0.05, aggro: 0.18, punish: 0.5, read: 0.4, counter: 0.5, wary: 0.5 },
  newbie:  { react: 32, spread: 8, skip: 0.30, noise: 0.10, aggro: 0.12, punish: 0.15, read: 0.1, counter: 0.15, wary: 0.1 },
  masher:  { masher: true },
};

// share of aggro used per frame for pokes at close range (1 = a poke about every 5 frames, a masher's rate)
const POKE_RATE = 0.3;
function actionableBot(a) { return a.st === ST.IDLE && a.y === 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeBot(prof, R) {
  return { prof, R, notices: [], blockUntil: 0, jumpAt: -1, defAt: -1, lastOppMoveStart: -1, seenProj: new Set(), tracked: [], punishMs: -1, punishFrom: -1, punishOn: false, readMs: -1, readOn: false, inBlock: false, counterOn: false, pokeBlocked: false, pokedAt: -999 };
}

function threatReach(opp) {
  const s = opp.p.special;
  if (opp.mv === MV.LIGHT) return C.LIGHT.reach + C.BODY_W;
  if (opp.mv === MV.SPECIAL || opp.mv === MV.SUPER) return s.kind === 'proj' ? 9999 : s.reach * (opp.mv === MV.SUPER ? 1.6 : 1) + Math.min(s.lunge || 0, C.LUNGE_MAX) + C.BODY_W;
  return 0;
}

function botInput(g, me, opp, bot, inp) {
  inp.left = inp.right = inp.up = inp.light = inp.special = inp.defence = inp.sup = false;
  const pr = bot.prof, R = bot.R, f = g.frame;
  if (pr.masher) {
    const k = Math.floor(R() * 8);
    if (k === 0) inp.left = true; else if (k === 1) inp.right = true; else if (k === 2) inp.up = R() < .2;
    else if (k === 3) inp.light = true; else if (k === 4) inp.special = true; else if (k === 5) inp.defence = R() < .3; else if (k === 6) inp.sup = true;
    return;
  }
  const sampleReact = () => Math.max(6, Math.round(pr.react + (R() * 2 - 1) * pr.spread));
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
      if (opp.st === ST.MOVE && opp.moveStart === n.ms && Math.abs(opp.x - me.x) < threatReach(opp) + 40) bot.blockUntil = f + 30;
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
  if (me.st === ST.HITSTUN && opp.mv === MV.LIGHT) bot.pokedAt = f;
  if (f - bot.pokedAt < 90 && f >= bot.blockUntil && actionableBot(me) && dist0 < C.LIGHT.reach + C.BODY_W + 60) {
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
  if (f < bot.blockUntil) { back(); return; }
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
