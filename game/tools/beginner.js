// Model of a real new player, written on its own (it shares no code with bot.js, so it has none of the bot's habits).
// Unlike the bots, it decides a few times a second instead of every frame, judges distance badly, holds buttons for human lengths,
// does not know cooldowns, never crouch-guards on reaction, never breaks throws, never punishes, and mostly forgets to guard.
// Profiles are kinds of new player seen in fighting games; all numbers are our guesses until leo's own fights are recorded.
//  apm: button decisions per second; react: seconds before a seen attack is answered; guard: chance to answer one at all;
//  gap: error in judged distance, px; toward: share of idle time spent walking in; easy: uses the one Easy button; jump: share of presses that are jumps
'use strict';
const S = require('../sim.js'), { rng } = require('../bot.js'), C = S.CONFIG, ST = S.ST;
const BEGINNERS = {
  // walks in and presses attack buttons, almost never guards
  attacker: { apm: 2.5, react: 0.6, guard: 0.1, gap: 45, toward: 0.8, spec: 0.25, jump: 0.08 },
  // tries to guard what they see, but late; attacks less
  careful: { apm: 1.6, react: 0.55, guard: 0.4, gap: 40, toward: 0.55, spec: 0.25, jump: 0.05 },
  // stays away and presses the special again and again, not knowing it recharges
  distance: { apm: 2, react: 0.6, guard: 0.15, gap: 50, toward: 0.35, spec: 0.6, jump: 0.1 },
  // first minutes with the keys: slow, misses distance a lot, sometimes stands still
  lost: { apm: 1.1, react: 0.8, guard: 0.1, gap: 70, toward: 0.5, spec: 0.2, jump: 0.15 },
};
function makeBeginner(prof, easy, seed) { return { pr: prof, easy, R: rng(seed), next: 20, dir: 0, dirTo: 0, press: null, pressTo: 0, seen: -1, guardAt: -1, guardTo: -1, roll: null, rollF: 0 }; }
const ROLL = { special: [2, 3, 6], rise: [6, 2, 3], back: [2, 1, 4] };
function beginnerInput(g, me, opp, b, i) {
  for (const k in i) i[k] = false;
  const f = g.frame, pr = b.pr, R = b.R, dist = Math.abs(opp.x - me.x), right = me.face === 1;
  const go = d => { if (d) { if ((d > 0) === right) i.right = true; else i.left = true; } };
  // a rolled special: three directions about 4 frames each, then the button; one roll in three comes out wrong
  if (b.roll) {
    const q = ROLL[b.roll.slot], k = Math.floor(b.rollF++ / 4);
    if (k < q.length) { const n = b.roll.bad && k === 1 ? 5 : q[k]; i.down = n < 4; go(n === 3 || n === 6 ? 1 : n === 1 || n === 4 ? -1 : 0); return; }
    if (b.rollF < q.length * 4 + 5) { i[me.p[b.roll.slot].btn === 'k' ? 'lk' : 'lp'] = true; return; }
    b.roll = null;
  }
  // sees an attack or a shot start, and answers it late by holding back
  let threat = opp.st === ST.MOVE && opp.mv !== S.MV.DEFENCE && dist < 260 ? opp.moveStart : -1;
  for (const p of g.proj) if (p.on && p.owner !== me.side) threat = p.moveStart;
  if (threat >= 0 && threat !== b.seen) { b.seen = threat; if (R() < pr.guard) { b.guardAt = f + Math.round(60 * pr.react * (0.8 + 0.4 * R())); b.guardTo = b.guardAt + 30; } }
  if (f >= b.guardAt && f < b.guardTo) { go(-1); return; }
  if (f < b.pressTo && b.press) { if (b.press === 'jump') { i.up = true; go(1); } else { i[b.press] = true; } return; }
  if (f >= b.dirTo) { const r = R(); b.dir = r < pr.toward ? 1 : r < pr.toward + (1 - pr.toward) * 0.5 ? -1 : 0; b.dirTo = f + 15 + Math.floor(R() * 40); }
  if (f >= b.next) {
    b.next = f + Math.round(60 / pr.apm * (0.5 + R()));
    const near = dist + (R() * 2 - 1) * pr.gap < C.HEAVY.reach + C.BODY_W, r = R();
    b.pressTo = f + 4 + Math.floor(R() * 5); b.press = null;
    if (r < pr.jump) { b.press = 'jump'; return; }
    if (r < pr.jump + pr.spec) {
      if (b.easy) { b.press = 'ez'; return; }
      b.roll = { slot: 'special', bad: R() < 0.33 }; b.rollF = 0; return;
    }
    if (near || R() < 0.25) { const k = R(); b.press = k < 0.4 ? 'lp' : k < 0.65 ? 'hp' : k < 0.85 ? 'lk' : 'hk'; }
  }
  // stops walking in once it is touching the rival
  if (b.dir > 0 && dist < C.BODY_W + 15) return;
  go(b.dir);
}
module.exports = { BEGINNERS, makeBeginner, beginnerInput };
