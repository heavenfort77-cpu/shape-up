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
// B1 12-22: tech = chance to try a throw break at all (our guess, as SF CPUs tech by level). Before B1, L was also the guard move,
// so a held L ate about 1 in 7 break taps (12 of 14 grabs broken, expert v average); the free LP+LK made it 12 of 12 and throws never landed
// N1 2026-12-21 new moves: duck = chance to crouch-guard a seen poke; jumpIn = chance per frame at mid range to jump in (air attack on the way down);
// air = 1 to air-attack on the way down; duckPoke = 1 to crouch-guard at poke range after being poked (in-game CPU answer to poke mashing); grab = chance per frame to throw a guarding opponent up close; dash = chance per frame to dash in from far; combo = chance to cancel a poke that hit into the special
  expert:  { tech: 0.8, react: 14, spread: 3, skip: 0.05, noise: 0.02, aggro: 0.25, punish: 0.85, read: 0.8, counter: 0.9, wary: 0.8, duck: 0.6, jumpIn: 0.004, grab: 0.06, dash: 0.02, combo: 0.8, air: 1, duckPoke: 0, aa: 0.5, b214: 0.5 },
// K4 2026-12-20: the in-game CPU reacts in 0.30 s (was 0.37 s, too close to the 0.4 s tell floor) and misses 10% of threats (was 15%)
  average: { tech: 0.6, react: 18, spread: 5, skip: 0.10, noise: 0.05, aggro: 0.18, punish: 0.5, read: 0.4, counter: 0.5, wary: 0.5, duck: 0.4, jumpIn: 0.003, grab: 0.04, dash: 0.01, combo: 0.5, air: 1, duckPoke: 1, aa: 0.3, b214: 0.35 },
  newbie:  { tech: 0.2, react: 32, spread: 8, skip: 0.30, noise: 0.10, aggro: 0.12, punish: 0.15, read: 0.1, counter: 0.15, wary: 0.1, duck: 0.1, jumpIn: 0.002, grab: 0.015, dash: 0.003, combo: 0.1, air: 1, duckPoke: 0, aa: 0, b214: 0 },
  masher:  { masher: true },
};

// share of aggro used per frame for pokes at close range (1 = a poke about every 5 frames, a masher's rate)
const POKE_RATE = 0.3;
// B2: chance per neutral frame (times the profile's b214) to use the 214 special when its range fits
const B214_RATE = 0.04;
function actionableBot(a) { return a.st === ST.IDLE && a.y === 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeBot(prof, R) {
  return { prof, R, notices: [], blockUntil: 0, jumpAt: -1, defAt: -1, lastOppMoveStart: -1, same: 0, sameMv: -1, mash: 0, mashMv: -1, seenProj: new Set(), tracked: [], punishMs: -1, punishFrom: -1, punishOn: false, readMs: -1, readOn: false, inBlock: false, counterOn: false, pokeBlocked: false, pokedAt: -999, low: false, dashStep: 0, breakAt: -1, grabSeen: false, comboMs: -1, comboOn: false, oppAtkAt: -99, duckPoked: false, mseq: 0, mbtn: 'special', mpress: 0, wasDown: false, it: makeIntent(), pL: false, pR: false, tL: -99, tR: -99, aaJump: -1, zoneMs: -1, zoneOn: false, zoneAt: 0 };
}

function sampleReactN(pr, R) { return Math.max(6, Math.round(pr.react + (R() * 2 - 1) * pr.spread)); }
function threatReach(opp) {
  const s = opp.p.special;
  if (opp.mv === MV.LIGHT) return C.LIGHT.reach + C.BODY_W;
  if (opp.mv === MV.AIR) return opp.p.air.dx + opp.p.air.w / 2 + C.BODY_W;
  if (opp.mv === MV.THROW) return C.BODY_W + C.THROW.reach;
  // B1 normals: heavy punch, low poke, sweep (reach past the body)
  if (opp.mv === MV.HEAVY) return C.HEAVY.reach + C.BODY_W;
  if (opp.mv === MV.LOW) return C.LOW.reach + C.BODY_W;
  if (opp.mv === MV.SWEEP) return C.SWEEP.reach + C.BODY_W;
  if (opp.mv === MV.SPECIAL) return s.kind === 'proj' ? 9999 : s.reach + Math.min(s.lunge || 0, C.LUNGE_MAX) + C.BODY_W;
  // B2 623 and 214: a set-down or flying shot is answered when it flies (tracked); a grab or a counter stance is no strike to guard
  if (S.isSpec(opp.mv)) {
    const t = S.specOf(opp, opp.mv);
    // MORE1: a mine set down ahead is guarded from its wind-up on
    if (t.kind === 'mine' && !t.onFoe) return t.at + (t.lunge || 0) + t.size + C.BODY_W / 2;
    return t.kind === 'melee' && t.around ? t.reach / 2 : t.kind === 'melee' ? t.reach + Math.min(t.lunge || 0, C.LUNGE_MAX) + C.BODY_W : 0;
  }
  return 0;
}

// N1: a bot flicking a direction key would double-tap by accident and dash; only planned dashes (bot.dashStep) may tap twice
function botIntent(g, me, opp, bot, inp) {
  // FEEL1: during the sim's hitstop freeze the bot presses nothing and rolls no new choices (a press here would be buffered;
  // spam-check run 50855131441: random presses buffered in the freeze lifted Vektor's back-off K spam to 38-41%)
  if (me.hs > 0 || opp.hs > 0) { inp.left = inp.right = inp.up = inp.down = inp.light = inp.special = inp.defence = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.x = ''; return; }
  const planned = bot.dashStep === 2;
  const f = g.frame;
  // motion in progress (leo 12-22: no special button): one numpad step per frame, then the move's own button (toAct presses it).
  // A combo cancel rolls its motion during the poke (MOVE), so only a hit, a fall or leaving the ground stops it.
  if (bot.mseq > 0) {
    inp.left = inp.right = inp.up = inp.down = inp.light = inp.special = inp.defence = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.x = '';
    const q = MSEQ[bot.mbtn], k = bot.mseq - 1;
    if ((me.st !== ST.IDLE && me.st !== ST.MOVE) || me.y !== 0) bot.mseq = 0;
    else if (k < q.length) { const n = q[k]; inp.down = n < 4; const fw = n === 3 || n === 6, bk = n === 1 || n === 4; inp.right = me.face === 1 ? fw : bk; inp.left = me.face === 1 ? bk : fw; bot.mseq++; }
    else { if (bot.mbtn in MORE) inp.x = bot.mbtn; else inp[bot.mbtn] = true; bot.mpress = 1; bot.mseq = 0; }
    bot.pL = inp.left; bot.pR = inp.right;
    return;
  }
  botCore(g, me, opp, bot, inp);
  if (bot.prof.masher) return;
  // every special, rising special, third special and super is a motion (3 or 6 frames) then the button
  const want = inp.sup ? 'sup' : inp.special ? 'special' : inp.rise ? 'rise' : inp.back ? 'back' : inp.x;
  // inside a rival's heavy reach a 3-frame motion plus the special's startup gets poked out (spam-check 12-22: HP mashing won 29-31% vs the
  // average CPU, 16-18% before motions), so there, while the rival keeps attacking, the CPU pokes instead (low at a crouching rival: a standing
  // poke let crouch-poke mashing win 40%), as a player would; a combo cancel (rolled during its poke) still goes
  const close = want === 'special' && me.st === ST.IDLE && Math.abs(opp.x - me.x) < C.HEAVY.reach + C.BODY_W + 20 && g.frame - bot.oppAtkAt < 20;
  if (close) { inp.special = false; inp.light = true; if (opp.crouch) inp.down = true; }
  else if (want && me.y === 0 && (me.st === ST.IDLE || (want === 'special' && me.st === ST.MOVE)) && (NEED[want] ? S.shareOf(g, me.side) >= C[NEED[want]] : me.cd === 0)) {
    bot.mbtn = want === 'special' && me.st === ST.IDLE ? mixed(g, me, opp, bot) : want; bot.mseq = 1;
    return botIntent(g, me, opp, bot, inp);
  }
  if (want) inp.special = inp.sup = inp.rise = inp.back = false; inp.x = '';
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
// B1 buttons (leo 12-22: four attack buttons LP HP LK HK, no special on them): bots still decide in intents (light, special, defence, sup, heavy)
// and toAct turns them into the button actions (LP HP LK HK SP DEF) a player would press, so bots play exactly as before
// numpad steps of each motion facing right (6 forward, 3 down-forward, 2 down, 1 down-back, 4 back)
const MSEQ = { special: [2, 3, 6], rise: [6, 2, 3], back: [2, 1, 4], sup: [2, 3, 6, 2, 3, 6],
  special2: [2, 3, 6], rise2: [6, 2, 3], back2: [2, 1, 4], sup1: [2, 3, 6, 2, 3, 6], sup3: [2, 1, 4, 2, 1, 4] };
// MORE1: the skills a bot asks for by slot name (intent x), and the bar each super needs
const MORE = { special2: 1, rise2: 1, back2: 1, sup1: 1, sup3: 1 }, NEED = { sup: 'SUPER_SHARE', sup1: 'SUPER1_SHARE', sup3: 'SUPER3_SHARE' };
// MORE1: chance per neutral frame (times the profile's b214) for a second special, and for a super whose range fits
const MORE_RATE = 0.08, SUPER1_RATE = 0.012, SUPER3_RATE = 0.05;
// a long strike is used near its tip, not in the rival's face (share of its reach a bot keeps)
const NEAR_K = 0.7;
const PICK = ['special2', 'rise2', 'back2'];
// MORE1: against a rival who does one move this many times in a row a bot keeps to its best skill
const SAME_MAX = 2;
// MORE1: share of the shots Wail's bot answers with Swallowed Echo; share of a bot's 236 skills that turn into another one (times the profile's b214), and the ones it picks from
const ECHO_RATE = 0.3, MIX_RATE = 0.6, MIX = ['special2', 'rise2', 'back2', 'back'];
// would this skill reach a rival d px away (up = the rival is in the air)?
function fits(me, slot, d, opp, g, f, bot) {
  const s = me.p[slot], up = opp.y > 0;
  if (s.kind === 'melee') return !up && (s.around ? d < s.reach / 2 + C.BODY_W / 2 - 10 : d < s.reach + Math.min(s.lunge || 0, C.LUNGE_MAX) + C.BODY_W - 10 && (s.reach + (s.lunge || 0) < 140 || d > (s.reach + (s.lunge || 0)) * NEAR_K));
  if (s.kind === 'proj') return s.fall ? Math.abs(d - s.at) < 70 : s.grav ? d > 170 && d < 300 : d > 170;
  if (s.kind === 'mine') return s.onFoe ? d < C.SUPER_RANGE : Math.abs(d + (s.lunge ? -s.lunge : 0) - s.at) < s.size + 40;
  if (s.kind === 'grab') return !s.air && d < C.BODY_W + s.reach - 4 && !up;
  if (s.kind === 'step') return s.dist < 0 ? d < 130 && f - bot.oppAtkAt < 60 : d > 90 && d < 170;
  if (s.kind === 'paint') return d > 250;
  if (s.kind === 'counter') { if (!s.shots) return d < C.HEAVY.reach + C.BODY_W + 40 && f - bot.oppAtkAt < 40; for (let i = 0; i < g.proj.length; i++) { const p = g.proj[i]; if (p.on && p.owner !== me.side && p.life < 0) { const t = (me.x - p.x) * Math.sign(p.vx) / Math.max(1, Math.abs(p.vx)) * 60; if (t > 16 && t < 38) return true; } } return false; }
  return false;
}
// MORE1: a rival that knows its whole list: a share of its 236 skills becomes another skill whose range fits (tried from a random one on)
function mixed(g, me, opp, bot) {
  if (!C.MORE_MOVES || !bot.prof.b214 || bot.same >= SAME_MAX || bot.mash >= SAME_MAX || bot.R() >= MIX_RATE * bot.prof.b214) return 'special';
  const n = MIX.length, k0 = Math.floor(bot.R() * n), d = Math.abs(opp.x - me.x);
  for (let i = 0; i < n; i++) if (fits(me, MIX[(k0 + i) % n], d, opp, g, g.frame, bot)) return MIX[(k0 + i) % n];
  return 'special';
}
function makeIntent() { return { left: false, right: false, up: false, down: false, light: false, special: false, defence: false, sup: false, heavy: false, rise: false, back: false, x: '' }; }
function toAct(g, me, it, o, mp) {
  o.left = it.left; o.right = it.right; o.up = it.up; o.down = it.down;
  o.lp = o.lk = o.hp = o.hk = o.df = false;
  if (it.light && it.defence) { o.lp = o.lk = true; o.down = false; }
  else if (it.defence && me.st === ST.GRABBED) { o.lp = o.lk = true; }
  // the end of a motion: the move's own button (btn 'k' = kick), no direction (the motion's steps are already read)
  else if (mp && (it.sup || it.special || it.rise || it.back || it.x)) {
    // the heavy version (HP / HK) when the rival is far, for its longer reach; the light one up close (KOF)
    const m = me.p[it.x ? it.x : it.sup ? 'sup' : it.special ? 'special' : it.rise ? 'rise' : 'back'], far = Math.abs(g.f[1 - me.side].x - me.x) > C.BOT_HEAVY_V_DIST;
    if (m.btn === 'k') { if (far) o.hk = true; else o.lk = true; } else if (far) o.hp = true; else o.lp = true;
    o.down = o.left = o.right = false;
  }
  else if (it.defence) o.df = true;
  else if (it.heavy) { if (it.down) o.hk = true; else o.hp = true; }
  else if (it.light) o.lp = true;
  // B1: holding back (guarding or stepping away) next to a crouching rival guards low, since a crouching rival pokes low
  const opp = g.f[1 - me.side], back = me.face === 1 ? o.left : o.right;
  const none = !o.up && !o.lp && !o.hp && !o.lk && !o.hk && !o.df, near = Math.abs(opp.x - me.x) < C.SWEEP.reach + C.BODY_W + 30;
  if (back && none && opp.crouch && opp.y === 0 && me.y === 0 && near) o.down = true;
  // B1: standing still in a grounded rival's reach is down-back (the crouch guard blocks every ground attack), as SF players hold
  if (none && !o.left && !o.right && !o.down && me.st === ST.IDLE && me.y === 0 && opp.y === 0 && near) {
    o.down = true; if (me.face === 1) o.left = true; else o.right = true;
  }
}
function botInput(g, me, opp, bot, inp) {
  bot.mpress = 0;
  botIntent(g, me, opp, bot, bot.it);
  toAct(g, me, bot.it, inp, bot.mpress);
}
function botCore(g, me, opp, bot, inp) {
  inp.left = inp.right = inp.up = inp.down = inp.light = inp.special = inp.defence = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.x = '';
  const pr = bot.prof, R = bot.R, f = g.frame;
  if (pr.masher) {
    const k = Math.floor(R() * 10);
    if (k === 0) inp.left = true; else if (k === 1) inp.right = true; else if (k === 2) inp.up = R() < .2;
    else if (k === 3) inp.light = true; else if (k === 4) { if (R() < .5) inp.special = true; else if (R() < .5) inp.rise = true; else inp.back = true; } else if (k === 5) inp.defence = R() < .3; else if (k === 6) { if (R() < .5) inp.sup = true; else inp.x = R() < .5 ? PICK[Math.floor(R() * 3)] : R() < .5 ? 'sup1' : 'sup3'; }
    else if (k === 8) inp.down = true; else if (k === 9) { inp.light = true; inp.defence = R() < .3; }
    return;
  }
  // N1: held by a throw: press L after my reaction time (the hold is 0.4 s)
  if (me.st === ST.GRABBED) {
    if (!bot.grabSeen) { bot.grabSeen = true; bot.breakAt = R() < pr.tech ? f + sampleReactN(pr, R) : -1; }
    if (f === bot.breakAt) inp.defence = true;
    return;
  }
  bot.grabSeen = false;
  // B1 wake-up: an attack the rival started while I was down was seen coming, so I rise guarding (low for a ground attack)
  if (me.st === ST.DOWN) { bot.wasDown = true; return; }
  if (bot.wasDown) {
    bot.wasDown = false;
    if (opp.st === ST.MOVE && opp.mv !== MV.DEFENCE && Math.abs(opp.x - me.x) < threatReach(opp) + 40 && R() >= pr.skip) {
      bot.blockUntil = f + 30; bot.low = opp.y === 0 && opp.mv !== MV.AIR;
    }
  }
  // B1 chain: light or low poke hit -> heavy (HP); heavy hit -> special (decided once per move)
  if (me.st === ST.MOVE && (me.mv === MV.LIGHT || me.mv === MV.LOW || me.mv === MV.HEAVY) && opp.st === ST.HITSTUN && me.comboUntil >= f) {
    if (bot.comboMs !== me.moveStart) { bot.comboMs = me.moveStart; bot.comboOn = R() < pr.combo; }
    if (bot.comboOn) { if (me.mv === MV.HEAVY) { if (me.cd === 0) inp.special = true; } else inp.heavy = true; return; }
  }
  // N1 air attack: falling toward the opponent, strike once in reach
  if (pr.air && me.y > 0 && me.st === ST.IDLE && !me.airUsed && me.vy < 0 && Math.abs(opp.x - me.x) < me.p.air.dx + me.p.air.w / 2 + C.BODY_W) { inp.light = true; return; }
  // N1 dash: finish a started double tap (press, release, press)
  if (bot.dashStep) { bot.dashStep++; if (bot.dashStep === 3) { bot.dashStep = 0; if (me.face === 1) inp.right = true; else inp.left = true; } return; }
  const sampleReact = () => sampleReactN(pr, R);
  // notice opponent move starts
  if (opp.st === ST.MOVE && opp.moveStart !== bot.lastOppMoveStart && opp.mv !== MV.DEFENCE) {
    bot.lastOppMoveStart = opp.moveStart;
    // MORE1: how often in a row the rival did the same skill (the normals between them do not count)
    // and how often in a row the same move of any kind: a mashed heavy is answered with the plain game too
    bot.mash = opp.mv === bot.mashMv ? bot.mash + 1 : 0; bot.mashMv = opp.mv;
    if (S.isSpec(opp.mv)) { bot.same = opp.mv === bot.sameMv ? bot.same + 1 : 0; bot.sameMv = opp.mv; }
    if (R() >= pr.skip) bot.notices.push({ at: f + sampleReact(), kind: 'move', ms: opp.moveStart });
  }
  // notice projectiles flying at me
  for (const p of g.proj) {
    if (!p.on || p.owner === me.side) continue;
    // (a shot that has turned round is a new threat)
    const key = p.born * 64 + g.proj.indexOf(p) + p.moveStart * 4096 + (p.vx < 0 ? 0.5 : 0);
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
        bot.low = opp.mv === MV.LIGHT && opp.y === 0 && R() < pr.duck;
        // B1: a low or sweep must be guarded crouching
        // (a noticed low is guarded low: misses are already modelled by the reaction time and pr.skip)
        if ((opp.mv === MV.LOW || opp.mv === MV.SWEEP)) bot.low = true;
        // B2: a low or overhead special (Night Flame, Undertow; Panel Drop) is guarded crouching or standing
        if (S.isSpec(opp.mv)) { const hl = S.specOf(opp, opp.mv).hl || 0; if (hl) bot.low = hl === 1; }
      }
    } else bot.tracked.push(n);
  }
  // tracked projectiles: answer by time to contact (jump a ground wave, raise a reflect or wall, or block)
  for (let i = bot.tracked.length - 1; i >= 0; i--) {
    const n = bot.tracked[i], p = n.ref;
    if (!p.on || p.owner === me.side || p.moveStart !== n.ms) { bot.tracked.splice(i, 1); continue; }
    const dist = (me.x - p.x) * Math.sign(p.vx), t = dist / Math.max(1, Math.abs(p.vx)) * 60;
    if (dist < -30) { bot.tracked.splice(i, 1); continue; }
    if (p.ground && n.plan < .6 && t < 14 && t > 4) { bot.jumpAt = f; continue; }
    // MORE1 Swallowed Echo: a shot seen early enough is taken into the stance and sent back
    if (C.MORE_MOVES && me.p.back2.shots && pr.b214 && n.plan < ECHO_RATE && me.cd === 0 && me.st === ST.IDLE && me.y === 0 && t < 30 && t > C.STEP_MIN + 5) { bot.echoAt = f; continue; }
    // B2: every painter's wash takes a shot (Nocturne's fresh wash sends it back)
    // a wash with too few tiles is thin (chip), so then it blocks and keeps walking in between shots instead
    if (n.plan >= .4 && t < 22 && t > C.WASH.startup + 1 && S.shareOf(g, me.side) * C.TILES >= C.WASH.costHeavy) { bot.defAt = f; continue; }
    if (t < 30) bot.blockUntil = Math.max(bot.blockUntil, f + 6);
  }
  const back = () => { if (me.face === 1) inp.left = true; else inp.right = true; };
  const fwd = () => { if (me.face === 1) inp.right = true; else inp.left = true; };
  if (bot.jumpAt === f) { inp.up = true; return; }
  if (bot.defAt === f) { inp.defence = true; return; }
  if (bot.echoAt === f) { inp.x = 'back2'; return; }
  // B2 anti-air: a rival jumping in is met with the 623 (decided once per jump, after the reaction time; it is 0.4 s slow, so early)
  if (opp.y > 0 && opp.airT >= pr.react && bot.aaJump !== f - opp.airT) {
    bot.aaJump = f - opp.airT;
    const dx = opp.x - me.x, coming = opp.vx * dx < 0;
    if (actionableBot(me) && me.cd === 0 && coming && Math.abs(dx) < 240 && opp.airT < 20 && R() < (pr.aa || 0)) { const r2 = me.p.rise2; if (C.MORE_MOVES && !r2.hop && r2.kind !== 'mine' && R() < 0.4) inp.x = 'rise2'; else inp.rise = true; return; }
  }
  // B2 Dot Field: a rival field on the floor is low; standing in it, guard crouching; walking up to it, hop over or hold short
  for (let i = 0; i < g.proj.length; i++) {
    const p = g.proj[i];
    if (!p.on || p.owner === me.side || p.shape !== 'field' || p.fuse > 0 || !actionableBot(me)) continue;
    const gap = Math.abs(p.x - me.x) - p.size / 2 - C.BODY_W / 2, ahead = (p.x - me.x) * (opp.x - me.x) > 0;
    if (gap < 0) { if (R() < 0.5 && ahead) { inp.up = true; fwd(); } else { back(); inp.down = true; bot.low = true; } return; }
    if (ahead && gap < 40) { if (R() < pr.jumpIn * 20) { inp.up = true; fwd(); } else if (R() < 0.5) back(); return; }
  }
  // B4: a super set on my spot (Composition, Convergence) gathers there for its fuse: seen in time (once per super), step or dash out of it
  for (let i = 0; i < g.proj.length; i++) {
    const p = g.proj[i];
    // MORE1: a rival's mine on the floor is not walked into: guard beside it until it has burst
    if (p.on && p.owner !== me.side && p.life >= 0 && p.shape !== 'field' && !S.isSuper(p.mv) && f - p.born >= pr.react && actionableBot(me) && Math.abs(p.x - me.x) < p.size + C.BODY_W + 6) { back(); return; }
    if (!p.on || p.owner === me.side || !S.isSuper(p.mv) || p.life < 0 || p.fuse <= 0) continue;
    if (bot.zoneMs !== p.moveStart) { bot.zoneMs = p.moveStart; bot.zoneOn = R() >= pr.skip && R() < pr.wary + 0.2; bot.zoneAt = f + sampleReact(); }
    if (!bot.zoneOn || f < bot.zoneAt || !actionableBot(me) || Math.abs(p.x - me.x) > p.size + C.BODY_W) continue;
    if (me.x < p.x) inp.left = true; else inp.right = true;
    return;
  }
  const dist0 = Math.abs(opp.x - me.x), s0 = me.p.special;
  // poked: an opponent who just hit me with a poke is waiting at poke range, so I stop at its edge and use reach instead of walking in
  if (me.st === ST.HITSTUN && opp.mv === MV.LIGHT) { if (bot.pokedAt !== f - 1) bot.duckPoked = R() < pr.duck; bot.pokedAt = f; }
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
        // (a crouching attacker is under a standing poke: answer low)
        if (dist0 < C.LIGHT.reach + C.BODY_W - 5) { inp.light = true; if (opp.crouch) inp.down = true; return; }
        if (me.cd === 0 && s0.kind === 'proj') { inp.special = true; return; }
      }
      // B1: a blocked normal that leaves the attacker still recovering hands me the turn: my low poke comes out first
      else if (leftc > 0 && dist0 < C.LOW.reach + C.BODY_W - 5) { inp.light = true; inp.down = true; return; }
    }
  }
  // punish: once the opponent's special is in recovery (seen after a reaction time), rush in and hit before it ends
  // (B1: the heavy and the sweep have long recoveries too, so they are punished the same way)
  if (opp.st === ST.MOVE && (S.isSpec(opp.mv) || opp.mv === MV.HEAVY || opp.mv === MV.SWEEP) && opp.moveStart !== bot.punishMs) {
    const md = S.moveData(opp);
    if (opp.mf > md[0] + md[1]) {
      bot.punishMs = opp.moveStart; bot.punishOn = R() < pr.punish;
      // a normal's whiff is read from its first frame (the wind-up is visible), a special's from its recovery as before
      const normal = opp.mv === MV.HEAVY || opp.mv === MV.SWEEP;
      bot.punishFrom = normal ? Math.max(f, opp.moveStart + sampleReact()) : f + sampleReact();
    }
  }
  if (bot.punishOn && opp.moveStart === bot.punishMs && f >= bot.punishFrom) {
    // frames the opponent is still stuck for; a move that is safe (recovers before my hit lands) is not punished
    const md = S.moveData(opp), left = md[0] + md[1] + md[2] - opp.mf, near = C.LIGHT.reach + C.BODY_W - 5;
    const myStart = Math.max(C.TELL_MIN, s0.startup), walkPx = C.WALK * (s0.kind === 'melee' ? C.MELEE_WALK : 1) / 60;
    if (opp.st !== ST.MOVE || f > bot.punishFrom + 40) bot.punishOn = false;
    // (a whiffed normal is no threat once its active frames are over, so stop guarding and go)
    else if (f >= bot.blockUntil || dist0 < near || ((opp.mv === MV.HEAVY || opp.mv === MV.SWEEP) && opp.mf > md[0] + md[1])) {
      if (dist0 < near && left > C.LIGHT.startup) { inp.light = true; if (opp.crouch) inp.down = true; return; }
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
    // B1: an opponent crouching close is likely to poke low, so guard crouching
    // (a crouching opponent mid-attack is poking low too: guard crouching, as SF players do by default against a ground opponent)
    back(); if ((bot.low || opp.crouch) && opp.y === 0 && opp.mv !== MV.AIR) inp.down = true; return;
  }
  bot.low = false;
  if (opp.st === ST.MOVE && opp.mv !== MV.DEFENCE) bot.oppAtkAt = f;
  if (actionableBot(me)) {
    const d = Math.abs(opp.x - me.x);
    // throw an opponent who sits in guard up close (not one who keeps pressing buttons: a poke beats a throw)
    if (d < C.BODY_W + C.THROW.reach - 4 && opp.y === 0 && opp.protect === 0 && opp.st === ST.IDLE && opp.blocking && f - bot.oppAtkAt > 20 && R() < pr.grab) { inp.light = true; inp.defence = true; return; }
    // jump in from mid range, dash in from far
    if (d > 150 && d < 260 && R() < pr.jumpIn) { inp.up = true; fwd(); return; }
    if (d > 260 && R() < pr.dash) { bot.dashStep = 1; fwd(); return; }
  }
  if (R() < pr.noise) { const k = Math.floor(R() * 4); if (k === 0) inp.light = true; else if (k === 1) inp.special = true; else if (k === 2) inp.up = true; else fwd(); return; }
  const dist = Math.abs(opp.x - me.x), s = me.p.special;
  // B1: never start my own move into a rival attack I have already seen winding up (it lands first): guard instead
  if (opp.st === ST.MOVE && opp.mv !== MV.DEFENCE && f - opp.moveStart >= pr.react && opp.mf <= S.moveData(opp)[0] && dist < threatReach(opp) + 20) {
    // B2 Scream Counter: a strike seen early enough is caught instead of guarded
    const b4 = me.p.back;
    if (b4.kind === 'counter' && me.cd === 0 && actionableBot(me) && opp.mv !== MV.THROW && opp.mf + b4.startup + 4 < S.moveData(opp)[0] && R() < (pr.b214 || 0) * 0.5) { inp.back = true; return; }
    back(); if (opp.y === 0 && opp.mv !== MV.AIR && (opp.crouch || bot.low)) inp.down = true; return;
  }
  // B2 the 214 special where its range fits: a low lunge at mid range, a mine or a field ahead, the command grab on a guard up close
  const b4 = me.p.back;
  if (me.cd === 0 && actionableBot(me) && R() < (pr.b214 || 0) * B214_RATE) {
    if (b4.kind === 'melee' && dist > C.LIGHT.reach + C.BODY_W && dist < b4.reach + Math.min(b4.lunge || 0, C.LUNGE_MAX) + C.BODY_W - 10) { inp.back = true; return; }
    if ((b4.kind === 'mine' || b4.kind === 'field') && dist > 140 && dist < b4.at + 120) { inp.back = true; return; }
    if (b4.kind === 'grab' && dist < C.BODY_W + b4.reach - 4 && opp.y === 0 && opp.st === ST.IDLE && opp.blocking) { inp.back = true; return; }
    // Scream Counter is set ahead of a rival who keeps striking up close (its catch comes after a 0.4 s wind-up)
    if (b4.kind === 'counter' && dist < C.HEAVY.reach + C.BODY_W + 40 && f - bot.oppAtkAt < 60) { inp.back = true; return; }
  }
  // MORE1: a second special where its range fits, then the supers (a bot with half the bar sometimes waits for level 3)
  if (C.MORE_MOVES && bot.same < SAME_MAX && bot.mash < SAME_MAX && actionableBot(me)) {
    if (me.cd === 0 && R() < (pr.b214 || 0) * MORE_RATE) { const k = PICK[Math.floor(R() * 3)]; if (fits(me, k, dist, opp, g, f, bot)) { inp.x = k; return; } }
    const sh = S.shareOf(g, me.side), sm = pr.b214 ? 1 : 0.3;
    if (sh >= C.SUPER3_SHARE && R() < SUPER3_RATE * sm && fits(me, 'sup3', dist, opp, g, f, bot)) { inp.x = 'sup3'; return; }
    if (sh >= C.SUPER1_SHARE && sh < C.SUPER_SHARE && R() < SUPER1_RATE * sm && fits(me, 'sup1', dist, opp, g, f, bot)) { inp.x = 'sup1'; return; }
  }
  if (S.shareOf(g, me.side) >= C.SUPER_SHARE && R() < .05) { inp.sup = true; return; }
  if (dist < C.LIGHT.reach + C.BODY_W - 5) {
    if (R() < pr.aggro * POKE_RATE) {
      // B1: mix the light poke with the low poke, the heavy and the sweep
      // a crouching opponent ducks standing pokes: answer low (low poke or sweep)
      const k = opp.crouch ? (R() < 0.75 ? 0.5 : 0.95) : R();
      if (k < 0.45) inp.light = true; else if (k < 0.7) { inp.light = true; inp.down = true; } else if (k < 0.9) inp.heavy = true; else { inp.heavy = true; inp.down = true; }
    } else if (R() < .3) back();
    return;
  }
  // B1: the heavy reaches further than the light poke
  if (dist < C.HEAVY.reach + C.BODY_W - 5 && R() < pr.aggro * POKE_RATE * 0.6) { inp.heavy = true; return; }
  const specReach = s.kind === 'proj' ? 9999 : s.reach + Math.min(s.lunge || 0, C.LUNGE_MAX) + C.BODY_W - 10;
  // no shooting into a raised reflect or wall (the shot would come back or die): walk in to poke instead
  const shield = s.kind === 'proj' && opp.st === ST.MOVE && opp.mv === MV.DEFENCE;
  if (shield) { fwd(); return; }
  if (dist < specReach && R() < pr.aggro * 0.5) { inp.special = true; return; }
  if (s.kind === 'proj' && dist > 300) { if (R() < .3) back(); return; }
  fwd();
}

const API = { PROFILES, rng, makeBot, botInput, botIntent, makeIntent, toAct };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeBot = API;
})(this);
