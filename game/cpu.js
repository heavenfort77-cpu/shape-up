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
  // ---- ADAPT (leo 2026-12-23: first 2 rivals learn, the rest adjust; modes.js holds the learning, this is what it changes) ----
  // measured cause of "near unbeatable": every CPU level started 58-68 attacks a minute, because the bot rolls its random presses and pokes on
  // every free frame. An adapting CPU rests after each attack instead; it still walks, jumps, guards and breaks throws.
  // frames between two attack starts at push 0 (230 = 3.8 s); it shrinks evenly to none at push 1
  REST_MAX: 230,
  // random share of the rest, either way, so its rhythm cannot be counted
  REST_VARY: 0.3,
  // frames at the start of a round before its first attack, while it rests at all
  REST_OPEN: 45,
  // habits, used from the first rival after the learning ones: most extra chance to throw a player who guards, to meet a jump-in, and to
  // guard or jump a shot; each is reached when the player guards every hit, or does HABIT_JUMPS / HABIT_SHOTS a minute
  HABIT_GRAB: 0.04, HABIT_AIR: 0.3, HABIT_SHOT: 0.25, HABIT_JUMPS: 20, HABIT_SHOTS: 20,
  // ---- MIX (a player on the build before 2026-12-23: "Vektor keeps shooting"; measured there 20-22 shots a minute, one every 2.2 s, for all four
  // painters whose 236 is a shot, because the bot fires at any range as soon as it can and never walks in from far) ----
  // frames between two shots that are not part of a combo (240 = 4 s), and the random share of it either way; 0 = off
  SHOT_GAP: 240, SHOT_VARY: 0.35,
  // when it would have shot again too soon: chance to use its 214 skill instead, if that reaches; otherwise it walks in
  SHOT_BACK: 0.25,
  // a rival who starts the same attack this many times in a row (counted across rounds) is shot at freely: walking into a mashed heavy punch lost 57-81% on Hard
  SHOT_SPAM: 3,
  // it walks in down to this distance (world px) instead of waiting far away for the next shot
  SHOT_WALK: 200,
  // switch: rubber band and visible defence on (false = the plain tested bot)
  ON: true,
};

// one CPU: the tested bot plus its band state; base = the level the difficulty sets for this fight
// track (optional) = what earlier rounds taught (modes.js makeTrack); it then sets the base level
function makeCpu(base, peak, seed, track) {
  if (track) { base = MO.trackLevel(track, track.push); peak = MO.trackLevel(track, MO.trackTop(track)); }
  const prof = MO.ladderProfile(B.PROFILES, base, {});
  return { base, peak, level: base, prof, bot: B.makeBot(prof, B.rng(seed)), R: B.rng(seed ^ 0x5bd1e995), hpKey: -1, lastBlock: 0, seenMs: new Int32Array(64).fill(-1), seenBorn: new Int32Array(64).fill(-1), act: 0, actAt: -1, aaSeen: -1, aaOn: false, shotMs: -1, shotTo: 0, foeMs: -1, foeMv: -1, foeRun: 0, track: track || null, push: 1, reactMin: track ? Math.ceil(MO.ladderProfile(B.PROFILES, MO.trackLevel(track, 0), {}).react / MO.MODES_CONFIG.ADAPT_REACT_CAP) : 0, restTo: 0, restMs: -1, hGrab: 0, hAir: 0, hShot: 0 };
}
// new round: fresh bot memory (it is keyed on the round's frame count), band kept
function cpuRound(c, seed) { c.bot = B.makeBot(c.prof, B.rng(seed)); c.seenMs.fill(-1); c.seenBorn.fill(-1); c.actAt = -1; c.aaSeen = -1; c.aaOn = false; c.hpKey = -1; c.lastBlock = 0; c.shotMs = -1; c.shotTo = 0; c.foeMs = -1; if (c.track) trackOpen(c); }
// wins: [cpu rounds won, player rounds won]
// B1: the CPU decides in intents like the bots (bot.js turns them into LP HP LK HK / DEF presses and motions)
// a per-level chance list (trainee, newbie, average, expert), read at the CPU's level between them
function byLevel(c, A) {
  const lv = c.level < -1 ? -1 : c.level > 2 ? 2 : c.level, i = Math.floor(lv + 1), t = lv + 1 - i;
  return A[i] + ((A[i + 1] === undefined ? A[i] : A[i + 1]) - A[i]) * t;
}

function cpuInput(g, me, opp, c, inp, myWins, oppWins) {
  c.bot.mpress = 0;
  if (c.track) watch(g, me, opp, c.track);
  cpuIntent(g, me, opp, c, c.bot.it, myWins, oppWins);
  if (me.p.special.kind === 'proj' && CPU_CONFIG.SHOT_GAP) mix(g, me, opp, c, c.bot.it);
  if (c.track) rest(g, me, opp, c, c.bot.it);
  B.toAct(g, me, c.bot.it, inp, c.bot.mpress);
}
// a new round with what was learned so far
function trackOpen(c) {
  const K = CPU_CONFIG, t = c.track, min = t.frames / 3600;
  // level -9 = none yet, so the first frame of the round builds the profile (with the reaction cap and the habits)
  c.level = -9; t.open = true; c.push = MO.trackPush(t, 0, 0); t.air = false; t.st = 0; t.ms = -1; c.restMs = -1; c.restTo = c.push < 1 ? K.REST_OPEN : 0;
  if (t.fight < MO.MODES_CONFIG.ADAPT_FIGHTS || min <= 0) return;
  const hits = t.guarded + t.eaten;
  c.hGrab = hits ? K.HABIT_GRAB * t.guarded / hits : 0;
  c.hAir = K.HABIT_AIR * Math.min(1, t.jumps / min / K.HABIT_JUMPS); c.hShot = K.HABIT_SHOT * Math.min(1, t.shots / min / K.HABIT_SHOTS);
}
// how the player plays, counted from the fight itself; p = the player
function watch(g, me, p, t) {
  if (!t.open) return;
  if (g.over || me.hp <= 0 || p.hp <= 0) { t.open = false; MO.trackRound(t, C.HP - me.hp, C.HP - p.hp); return; }
  t.frames++;
  if (p.y > 0 !== t.air) { t.air = p.y > 0; if (t.air && p.st !== ST.HITSTUN && p.st !== ST.DOWN) t.jumps++; }
  if (p.st !== t.st) { t.st = p.st; if (p.st === ST.BLOCKSTUN) t.guarded++; else if (p.st === ST.HITSTUN) t.eaten++; }
  if (p.st === ST.MOVE && p.moveStart !== t.ms) { t.ms = p.moveStart; if (p.mv !== S.MV.DEFENCE) { t.attacks++; t.moves[p.mv]++; } if (S.isSpec(p.mv) && S.specOf(p, p.mv).kind === 'proj') t.shots++; }
}
// a painter with a shot does not live off it: between shots it comes closer and uses its other moves
function mix(g, me, opp, c, inp) {
  const K = CPU_CONFIG, f = g.frame, b = c.bot;
  if (me.st === ST.MOVE && me.mv === S.MV.SPECIAL && me.moveStart !== c.shotMs) { c.shotMs = me.moveStart; c.shotTo = f + Math.round(K.SHOT_GAP * (1 + (c.R() * 2 - 1) * K.SHOT_VARY)); }
  if (opp.st === ST.MOVE && opp.mv !== S.MV.DEFENCE && opp.moveStart !== c.foeMs) { c.foeMs = opp.moveStart; c.foeRun = opp.mv === c.foeMv ? c.foeRun + 1 : 1; c.foeMv = opp.mv; }
  if (c.foeRun >= K.SHOT_SPAM) return;
  // (a shot rolled during a hit is a combo and stays)
  if (f >= c.shotTo || me.st !== ST.IDLE || me.y !== 0 || me.hs > 0 || opp.hs > 0) return;
  const d = Math.abs(opp.x - me.x);
  if (inp.special || (b.mseq > 0 && b.mbtn === 'special')) {
    b.mseq = 0; inp.special = inp.left = inp.right = inp.down = false;
    const s = me.p.back, r = s.kind === 'melee' ? s.reach + Math.min(s.lunge || 0, C.LUNGE_MAX) + C.BODY_W - 10 : s.kind === 'mine' || s.kind === 'field' ? s.at + 60 : s.kind === 'grab' ? s.reach + C.BODY_W - 4 : 0;
    if (me.cd === 0 && d < r && d > r - 160 && c.R() < K.SHOT_BACK) { b.mbtn = 'back'; b.mseq = 1; return; }
  }
  if (d > K.SHOT_WALK && f >= b.blockUntil && b.mseq === 0 && !b.dashStep && !inp.up && !inp.down && !inp.defence && !inp.light && !inp.heavy && !inp.left && !inp.right) { if (me.face === 1) inp.right = true; else inp.left = true; }
}
// after each attack an adapting CPU holds its attacks back for a while
function rest(g, me, opp, c, inp) {
  const K = CPU_CONFIG, f = g.frame;
  if (me.st === ST.MOVE && me.mv !== S.MV.DEFENCE && me.moveStart !== c.restMs) {
    c.restMs = me.moveStart;
    c.restTo = c.push < 1 ? f + Math.round(K.REST_MAX * (1 - c.push) * (1 + (c.R() * 2 - 1) * K.REST_VARY)) : 0;
  }
  if (f >= c.restTo || me.st === ST.GRABBED) return;
  if (c.bot.mseq === 0 && !inp.light && !inp.heavy && !inp.special && !inp.rise && !inp.back && !inp.sup && !inp.x) return;
  // a motion the bot began is dropped, so it never rolls a special it may not finish
  if (c.bot.mseq > 0) { c.bot.mseq = 0; inp.left = inp.right = inp.down = false; }
  if (inp.light) inp.defence = false;
  inp.light = inp.heavy = inp.special = inp.rise = inp.back = inp.sup = false; inp.x = '';
}
function cpuIntent(g, me, opp, c, inp, myWins, oppWins) {
  const K = CPU_CONFIG;
  // FEEL1: no new choices during the sim's hitstop freeze (see bot.js botInput)
  if (me.hs > 0 || opp.hs > 0) { inp.left = inp.right = inp.up = inp.down = inp.light = inp.special = inp.defence = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.x = ''; return; }
  if (K.ON) {
    // rubber band, recomputed only when health or score changes
    const key = me.hp * 4096 + opp.hp * 16 + (myWins - oppWins + 8);
    if (key !== c.hpKey) {
      c.hpKey = key;
      let band = -K.BAND_HP * (me.hp - opp.hp) / C.HP - K.BAND_ROUND * (myWins - oppWins);
      band = band < -K.BAND_MAX ? -K.BAND_MAX : band > K.BAND_MAX ? K.BAND_MAX : band;
      let lv = c.base + band;
      // an adapting CPU has one dial for all of it
      if (c.track) { c.push = MO.trackPush(c.track, (me.hp - opp.hp) / C.HP, myWins - oppWins); lv = MO.trackLevel(c.track, c.push); }
      if (lv > c.peak) lv = c.peak;
      if (lv < -1) lv = -1;
      if (lv !== c.level) { c.level = lv; MO.ladderProfile(B.PROFILES, lv, c.prof); c.prof.grab += c.hGrab; if (c.track) MO.trackSharp(c.track, c.push, c.prof); if (c.prof.react < c.reactMin) c.prof.react = c.reactMin; }
    }
  }
  B.botIntent(g, me, opp, c.bot, inp);
  if (!K.ON) return;
  const f = g.frame, R = c.R;
  // the bot just chose to block a close attack: sometimes show the defence move instead (armour or wall)
  const newBlock = c.bot.blockUntil > c.lastBlock && c.bot.blockUntil - f >= 20;
  c.lastBlock = c.bot.blockUntil;
  if (newBlock && me.st === ST.IDLE && me.y === 0 && R() < K.DEF_MELEE) { inp.left = inp.right = inp.up = inp.light = inp.special = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.x = ''; inp.defence = true; return; }
  // a planned jump or defence fires on its frame
  if (c.actAt === f) { inp.left = inp.right = inp.light = inp.special = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.x = ''; if (c.act === 1) inp.up = true; else inp.defence = true; return; }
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
    if (p.ground) { if (R() < K.JUMP_SHOT + c.hShot) { c.act = 1; c.actAt = f + Math.max(1, Math.round(t) - 10); } }
    else if (R() < (me.p.defence.kind === 'reflect' ? K.DEF_SHOT : K.DEF_SHOT_SOAK) + c.hShot && t > ws + 1 && S.shareOf(g, me.side) * C.TILES >= C.WASH.costHeavy) { c.act = 2; c.actAt = f + Math.max(1, Math.round(t) - ws - 4); }
  }
  // N1 anti-air: an opponent jumping in is met with a poke as it comes down (decided once per jump, after the reaction time)
  if (opp.y > 0 && opp.vy < 0) {
    if (c.aaSeen !== g.frame - opp.airT) { c.aaSeen = g.frame - opp.airT; c.aaOn = R() < byLevel(c, K.ANTI_AIR) + c.hAir; }
    const dx = Math.abs(opp.x - me.x);
    if (c.aaOn && opp.airT >= c.prof.react && dx < C.LIGHT.reach + C.BODY_W + 10 && opp.y < 90) { inp.left = inp.right = inp.up = inp.down = inp.special = inp.defence = inp.sup = inp.heavy = inp.rise = inp.back = false; inp.x = ''; inp.light = true; c.aaOn = false; return; }
  }
  // hop in from mid range while walking forward
  const fwd = me.face === 1 ? inp.right : inp.left, dist0 = Math.abs(opp.x - me.x);
  if (fwd && !inp.up && dist0 > K.HOP_MIN && dist0 < K.HOP_MAX && R() < K.HOP) inp.up = true;
}

const API = { CPU_CONFIG, makeCpu, cpuRound, cpuInput };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeCPU = API;
})(typeof window !== 'undefined' ? window : globalThis);
