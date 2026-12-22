// Shape Up CPU layer (D1, leo 2026-12-21: "tune it like a rubber band that there is a fight, and I don't see them defend or jump").
// Wraps the tested bot (bot.js, unchanged) with:
//  1 rubber band: the CPU eases off while it leads and pushes while it trails (HP gap and round score), never past the
//    difficulty's own peak (so a run still ramps at most 1.4x in reaction speed) and never below the trainee floor;
//  2 visible defence and jumps: after its human-like reaction time it jumps ground shots, raises its defence move against
//    incoming shots, and sometimes hops in from mid range. Its attacks are the same moves as the player's, so every tell keeps its floor.
'use strict';
(function (root) {
const S = (typeof module !== 'undefined' && module.exports) ? require('./sim.js') : root.ShapeSim;
const B = (typeof module !== 'undefined' && module.exports) ? require('./bot.js') : root.ShapeBot;
const MO = (typeof module !== 'undefined' && module.exports) ? require('./modes.js') : root.ShapeModes;
const C = S.CONFIG, ST = S.ST;

const CPU_CONFIG = {
  // rubber band: CPU level change for a full-health lead (negative while ahead, positive while behind)
  BAND_HP: 0.6,
  // rubber band: level change per round the CPU leads or trails
  BAND_ROUND: 0.2,
  // rubber band: largest change either way (levels: -1 trainee, 0 newbie, 1 average, 2 expert)
  BAND_MAX: 0.4,
  // chance to jump a ground shot it has noticed (bot.js alone jumps 60%)
  JUMP_SHOT: 0.75,
  // chance to raise its Wash Guard against a shot it has noticed, for a painter whose wash sends shots back (swirl)
  DEF_SHOT: 0.5,
  // chance to raise its Wash Guard against a shot it has noticed, for the other painters (they walk or jump in instead)
  DEF_SHOT_SOAK: 0.3,
  // chance to raise its Wash Guard instead of only blocking when it sees a close attack start
  // B2: 0.5 keeps the normal ladder's first-timer final at 35% or more (0.4: 30-32%, ladder-check)
  DEF_MELEE: 0.5,
  // chance per frame to hop in while walking forward at mid range (0.012 = about one hop every 1.4 s of walking)
  HOP: 0.012,
  // mid range for hops, world px between the fighters
  HOP_MIN: 200, HOP_MAX: 380,
  // N1 anti-air: chance per jump-in (seen after the CPU's reaction time) to meet it with a poke instead of only guarding, by level (-1..2)
  ANTI_AIR: [0, 0.1, 0.35, 0.6],
  // switch: rubber band and visible defence on (false = the plain tested bot)
  ON: true,
};

// one CPU: the tested bot plus its band state; base = the level the difficulty sets for this fight
function makeCpu(base, peak, seed) {
  const prof = MO.ladderProfile(B.PROFILES, base, {});
  return { base, peak, level: base, prof, bot: B.makeBot(prof, B.rng(seed)), R: B.rng(seed ^ 0x5bd1e995), hpKey: -1, lastBlock: 0, seenMs: new Int32Array(64).fill(-1), seenBorn: new Int32Array(64).fill(-1), act: 0, actAt: -1, aaSeen: -1, aaOn: false };
}
// new round: fresh bot memory (it is keyed on the round's frame count), band kept
function cpuRound(c, seed) { c.bot = B.makeBot(c.prof, B.rng(seed)); c.seenMs.fill(-1); c.seenBorn.fill(-1); c.actAt = -1; c.aaSeen = -1; c.aaOn = false; c.hpKey = -1; c.lastBlock = 0; }
// wins: [cpu rounds won, player rounds won]
// B1: the CPU decides in intents like the bots (bot.js turns them into LP HP LK HK / DEF presses and motions)
// a per-level chance list (trainee, newbie, average, expert), read at the CPU's level between them
function byLevel(c, A) {
  const lv = c.level < -1 ? -1 : c.level > 2 ? 2 : c.level, i = Math.floor(lv + 1), t = lv + 1 - i;
  return A[i] + ((A[i + 1] === undefined ? A[i] : A[i + 1]) - A[i]) * t;
}

function cpuInput(g, me, opp, c, inp, myWins, oppWins) {
  c.bot.mpress = 0;
  cpuIntent(g, me, opp, c, c.bot.it, myWins, oppWins);
  B.toAct(g, me, c.bot.it, inp, c.bot.mpress);
}
function cpuIntent(g, me, opp, c, inp, myWins, oppWins) {
  const K = CPU_CONFIG;
  // FEEL1: no new choices during the sim's hitstop freeze (see bot.js botInput)
  if (me.hs > 0 || opp.hs > 0) { inp.left = inp.right = inp.up = inp.down = inp.light = inp.special = inp.defence = inp.sup = inp.heavy = inp.rise = inp.back = false; return; }
  if (K.ON) {
    // rubber band, recomputed only when health or score changes
    const key = me.hp * 4096 + opp.hp * 16 + (myWins - oppWins + 8);
    if (key !== c.hpKey) {
      c.hpKey = key;
      let band = -K.BAND_HP * (me.hp - opp.hp) / C.HP - K.BAND_ROUND * (myWins - oppWins);
      band = band < -K.BAND_MAX ? -K.BAND_MAX : band > K.BAND_MAX ? K.BAND_MAX : band;
      let lv = c.base + band;
      if (lv > c.peak) lv = c.peak;
      if (lv < -1) lv = -1;
      if (lv !== c.level) { c.level = lv; MO.ladderProfile(B.PROFILES, lv, c.prof); }
    }
  }
  B.botIntent(g, me, opp, c.bot, inp);
  if (!K.ON) return;
  const f = g.frame, R = c.R;
  // the bot just chose to block a close attack: sometimes show the defence move instead (armour or wall)
  const newBlock = c.bot.blockUntil > c.lastBlock && c.bot.blockUntil - f >= 20;
  c.lastBlock = c.bot.blockUntil;
  if (newBlock && me.st === ST.IDLE && me.y === 0 && R() < K.DEF_MELEE) { inp.left = inp.right = inp.up = inp.light = inp.special = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.defence = true; return; }
  // a planned jump or defence fires on its frame
  if (c.actAt === f) { inp.left = inp.right = inp.light = inp.special = inp.sup = inp.heavy = inp.rise = inp.back = false; if (c.act === 1) inp.up = true; else inp.defence = true; return; }
  if (me.st !== ST.IDLE || me.y !== 0) return;
  // shots flying at me: decide once per shot, after the CPU's own reaction time from the shot's birth
  for (let i = 0; i < g.proj.length && i < 64; i++) {
    const p = g.proj[i];
    if (!p.on || p.owner === me.side) continue;
    if (c.seenMs[i] === p.moveStart && c.seenBorn[i] === p.born) continue;
    if (f - p.born < c.prof.react) continue;
    // time to contact: measured edge to edge (shot's half size plus half the body), not centre to centre
    const dist = (me.x - p.x) * (p.vx > 0 ? 1 : -1), t = (dist - p.size / 2 - C.BODY_W / 2) / Math.max(1, Math.abs(p.vx)) * 60;
    if (dist < 0 || t > 30) continue;
    c.seenMs[i] = p.moveStart; c.seenBorn[i] = p.born;
    const ws = C.WASH.startup;
    if (p.ground) { if (R() < K.JUMP_SHOT) { c.act = 1; c.actAt = f + Math.max(1, Math.round(t) - 10); } }
    else if (R() < (me.p.defence.kind === 'reflect' ? K.DEF_SHOT : K.DEF_SHOT_SOAK) && t > ws + 1 && S.shareOf(g, me.side) * C.TILES >= C.WASH.costHeavy) { c.act = 2; c.actAt = f + Math.max(1, Math.round(t) - ws - 4); }
  }
  // N1 anti-air: an opponent jumping in is met with a poke as it comes down (decided once per jump, after the reaction time)
  if (opp.y > 0 && opp.vy < 0) {
    if (c.aaSeen !== g.frame - opp.airT) { c.aaSeen = g.frame - opp.airT; c.aaOn = R() < byLevel(c, K.ANTI_AIR); }
    const dx = Math.abs(opp.x - me.x);
    if (c.aaOn && opp.airT >= c.prof.react && dx < C.LIGHT.reach + C.BODY_W + 10 && opp.y < 90) { inp.left = inp.right = inp.up = inp.down = inp.special = inp.defence = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.light = true; c.aaOn = false; return; }
  }
  // hop in from mid range while walking forward
  const fwd = me.face === 1 ? inp.right : inp.left, dist0 = Math.abs(opp.x - me.x);
  if (fwd && !inp.up && dist0 > K.HOP_MIN && dist0 < K.HOP_MAX && R() < K.HOP) inp.up = true;
}

const API = { CPU_CONFIG, makeCpu, cpuRound, cpuInput };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeCPU = API;
})(typeof window !== 'undefined' ? window : globalThis);
