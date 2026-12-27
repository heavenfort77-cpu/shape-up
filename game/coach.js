// Shape Up coach (TEACH1, leo 2026-12-22 "not clear in game"): teaches the special's roll with the player's own keys, on the side they face.
// Own file; index.html calls COACH.label() at load, after a rebind and when the painter changes, COACH.step() and COACH.draw() per frame.
// It only READS the fighter (a.mq = steps of the roll done) and the keys. The panel is redrawn on change only; every frame is one drawImage.
(function (root) {
'use strict';
// ===================== COACH CONFIG =====================
const COACH_CFG = {
  // panel place and size on the 960x540 canvas (px)
  X: 150, Y: 90, W: 660, H: 142,
  // panel fill, edge
  BG: 'rgba(11,10,13,0.86)', EDGE: '#f3d98b',
  // text: normal, quiet, header, done, what went wrong
  TEXT: '#f4ecd8', DIM: '#a39a8a', HEAD: '#f3d98b', OK: '#8fe08a', MISS: '#ffb36b',
  // step box: idle fill, fill of the step to do now, fill of a step done
  BOX: '#17141a', BOX_NOW: '#3a2f1a', BOX_OK: '#1d3a22',
  // keycap: up, held down right now, a key to let go of
  CAP: '#2a2530', CAP_EDGE: '#f3d98b', CAP_HELD: '#f3d98b', CAP_HELD_TEXT: '#0b0a0d', CAP_OFF: '#6b6472',
  // step boxes: first x, y, width, height, gap (px); keycap size (px)
  BOX_X: 14, BOX_Y: 32, BOX_W: 146, BOX_H: 76, BOX_GAP: 16, CAP_PX: 34,
  // fonts: header, keycap, caption, bottom line
  F_HEAD: 'bold 16px system-ui', F_CAP: 'bold 19px system-ui', F_STEP: 'bold 16px system-ui', F_LINE: 'bold 16px system-ui',
  // sim frames after an attack press before a miss is called (the special may start a frame or two later)
  JUDGE_F: 4,
  // sim frames a broken roll is remembered, so the next press can say what broke it
  LOST_F: 45,
  // ---- floor lesson: tiles the standing rival owns at the start, so painting over them can be seen ----
  RIVAL_TILES: 8,
  // ---- guard lesson: the rival's strike. ticks shown before the attack press, gap it strikes from (px), rest between strikes (ticks) ----
  G_LEAD: 50, G_NEAR: 85, G_REST: 80,
  // rest before the very first strike, to read the card (ticks); the green is drawn this many ticks short, so a press on its right edge still counts
  G_FIRST: 180, G_TRIM: 2,
  // ticks from the heavy attack press to the hit (0.4 s tell floor); the guard steals when pressed 2 to 7 ticks before the hit, and holds for 37
  G_HIT: 25, G_FRESH: [7, 2], G_HOLD: 37,
  // tiles each side has at least when a strike starts; guards paid for before the lesson moves on anyway
  G_TILES: 6, G_ENOUGH: 8,
  // timing track inside the panel [x, y, w, h], zone colours: early, just in time; moving line; where the player pressed
  TRACK: [20, 40, 620, 40], T_BG: '#17141a', T_EARLY: '#6b4a1f', T_FRESH: '#3f9a4a', T_HIT: '#8a2f2a', T_LINE: '#ffffff', T_PRESS: '#f3d98b',
  // ---- tags in the fight: seconds they stay, seconds of the flight to the bar, times each kind shows in real fights ----
  TAG_S: 1.5, TAG_FLY: 0.45, TAG_JOIN: 0.85, TAG_TIMES: 8,
  F_TAG: 'bold 22px system-ui', TAG_EDGE: '#0b0a0d',
  // height above the floor (world px) where a tag starts; middle of the player's and the rival's Masterstroke bar on screen
  TAG_H: 30, BAR_XY: [166, 50], BAR2_X: 794,
  // sim frames after a guard in which a hit is called 'ran out'; rival supers after which the warning chip stops
  G_LATE_F: 45, WARN_TIMES: 3,
  // ---- hint chip at the top of the first real fights ----
  CHIP: [170, 90, 620, 40], CHIP_CAP: 26, F_CHIP: 'bold 15px system-ui', F_CHIP_CAP: 'bold 15px system-ui',
  // localStorage key of what this player has already done
  STORE: 'shapeup.taught.v1',
};
// every player-facing string; {dn} {fw} = the player's down and toward keys, {at} = the attack keys of the painter's special
const COACH_TEXT = {
  HEAD: 'LESSON {n} of {total}: {move}',
  STEPS: ['Hold {dn}', 'Add {fw}', 'Let go of {dn}', 'Press {at}'],
  STEPS_TOUCH: ['Thumb down', 'Slide to the corner', 'Slide to the side', 'Tap {at}'],
  OR: ' or ',
  // {bk} = the other side's toward key
  TIP: 'No rush. {fw} is toward your rival. On your other side, use {bk}.',
  TIP_TOUCH: 'No rush. Roll toward your rival, whichever side they are on.',
  // the C card always draws its arrows with the rival on the right, so these do too, whatever side the roll was done on
  DONE: '{move}! On the C card: \u2193\u2198\u2192 (rival on the right)',
  DONE_TOUCH: '{move}! On the ? card: \u2193\u2198\u2192 (rival on the right)',
  // EASY1: the one-button lesson: a box per special, ticked in any order
  HEAD_EASY: 'LESSON {n} of {total}: one button, three specials',
  EASY_TIP: 'Easy specials do {less}% less damage. Rolled ones do full damage.',
  EASY_WAIT: 'A special needs a moment to recharge. Press {ez} again.',
  EASY_DONE: 'All three! {ez} never spends your tiles.',
  // EASY3: the second lesson, the other special of each: {lk} = the light kick key; on a phone one button does it
  HEAD_EASY2: 'LESSON {n} of {total}: hold {lk} too, three more', HEAD_EASY2_TOUCH: 'LESSON {n} of {total}: {ez2}, three more',
  EASY2_TIP: 'Keep {lk} down, then press {ez}. Together works too.', EASY2_TIP_TOUCH: '{ez2} is the other special of each direction.',
  EASY2_DONE: 'All six! The supers come next.',
  // floor lesson. Numbers come from the sim's CONFIG
  HEAD_FLOOR: 'LESSON {n} of {total}: own the floor',
  FLOOR_1: 'Walk up and hit', FLOOR_2: 'Own {need} of {all} tiles', FLOOR_3: 'Use your super',
  FLOOR_T1: 'Each hit paints {hit} tiles, {block} if blocked. Some moves hit several times.',
  FLOOR_T2: 'Your tiles fill your Masterstroke bar. Paint over theirs to empty it.',
  // EASY3: the three supers: {s} = the super keys, {n1} {n2} {n3} their prices
  FLOOR_T3: '{s}: small, {n1} tiles. Hold away: {n2} tiles. Hold down: the biggest, {n3}.', FLOOR_T3_ROLL: 'Bar full: do the whole roll twice (let go of {fw} between), then {sat}.',
  FLOOR_ROLL: ['Roll twice, then {s1}', 'Good, once more', 'Now press {s1}'],
  FLOOR_DONE: 'A super is paid with your tiles. Paint more for the next one.',
  // guard lesson (one name everywhere: Wash Guard, as on the C card)
  HEAD_GUARD: 'LESSON {n} of {total}: the Wash Guard',
  GUARD: ['Press {df} when the white line is in the green.',
    'Too early: no damage, but the guard cost you {cost} tiles.',
    'Just in time! No damage, and you stole {steal} tiles.',
    'That hit got through. Press {df} as the line enters the green.',
    'Stay close, so the strike can reach you.',
    'Far too early: the guard ran out. Wait for the green.'],
  GUARD_DONE: 'Early costs tiles, just in time steals them. It works in every fight.',
  G_EARLY: 'early: costs tiles', G_FRESH: 'steal', G_HIT: 'hit',
  // tags in the fight ({n} = tiles)
  TAG_HIT: '+{n} tiles', TAG_STOLE: '+{n} tiles from your rival', TAG_SUPER: '-{n} tiles: the super used them',
  TAG_JUST: 'Just in time! +{n} tiles', TAG_EARLY: 'Guard too early: -{n} tiles', TAG_LOST: 'Rival took {n} of your tiles',
  TAG_RIVAL: 'Rival: +{n} tiles', TAG_RSUPER: 'Rival used their super: -{n} tiles',
  TAG_LATE: 'Too late: guard before the hit lands', TAG_RANOUT: 'Guarded too soon: it ran out', TAG_THROWN: 'A throw beats a guard',
  // chips in the first real fights
  CHIP_ROLL: 'Special:',
  CHIP_TOUCH: ['Thumb down', 'to the corner', 'to the side', 'tap {at}'],
  CHIP_EASY: ['special', 'rising', 'third', 'the other of each'],
  CHIP_GUARD: 'just before a hit lands: no damage, steal {steal} tiles',
  CHIP_WARN: 'Rival\'s bar is full. Press {df} just before their super hits.',
  CHIP_SUPER: 'Bar full: hold AWAY from your rival and press {s} for your super', CHIP_SUPER_ROLL: 'Bar full: the whole roll twice, then {sat}',
  // what went wrong, by the number coachMiss returns
  MISS: ['',
    'That was a plain attack. Start by holding {dn}.',
    'Start with {dn} alone, then add {fw}.',
    'Add {fw} while you hold {dn}, then let go of {dn}.',
    'You still held {dn}. Let go of it before {at}.',
    'Keep {dn} held until {fw} is down too.',
    'Keep {fw} held until you press {at}.',
    'Good roll, wrong button. Finish with {at}.',
    'Good roll! The special was still recharging. Try again.',
    'That was a different special. Start with {dn} alone.'],
};
// ===================== end COACH CONFIG =====================
const Q = COACH_CFG, T = COACH_TEXT;
let strip = null, q = null, touch = false, kick = false, sig = -1, drawn = 0;
// per side (0 = rival on the right, 1 = rival on the left): captions, miss lines, keycap labels
const cap = [[], []], chipCap = [[], []], miss = [[], []], dn = ['', ''], fw = ['', ''], diag = ['\u2198', '\u2199'], at = ['', ''], done = ['', ''];
const tip = ['', ''];
let head = '', headE = '', tipE = '', waitE = '', doneE = '', ez = '';
// EASY3: the second Easy lesson's lines; ez2 = the phone's own button ('' on a keyboard), lk, ss = light kick, super keys
let headE2 = '', tipE2 = '', doneE2 = '', ez2 = '', lk = '', ss = '';
// Easy lesson: names of the three specials, which came out (bit 1 special, 2 rising, 4 third); id = lesson shown
const names = ['', '', '', '', '', '']; let got = 0, id = '';
// floor and guard strings, tag strings by kind and tile count, built in label()
let headF = '', headG = '', floorB = ['', '', ''], floorT = ['', '', ''], floorRoll = ['', '', ''], floorDone = '', guardT = [], guardDone = '', chipG = '', chipS = '', chipW = '', df = '', s1 = '', easy = false, need = 16;
const KIND = ['HIT', 'STOLE', 'SUPER', 'JUST', 'EARLY', 'LOST', 'RIVAL', 'RSUPER', 'LATE', 'RANOUT', 'THROWN'], tagText = KIND.map(() => []), tagHalf = KIND.map(() => 0), TAG_COL = [Q.OK, Q.OK, Q.HEAD, Q.OK, Q.MISS, Q.MISS, Q.MISS, Q.HEAD, Q.MISS, Q.MISS, Q.MISS];
// bar a kind of tag flies to: 1 mine, 2 the rival's, 0 none
const FLY = [1, 1, 0, 1, 0, 2, 2, 0, 0, 0, 0];
// guard lesson: tick of the strike (-1 = walking up), rest left, line shown, tick of the press, my tiles and health at the start, guards paid
let gT = -1, gRest = 0, gMsg = 0, gPress = -1, gOwn = 0, gHp = 0, gPaid = 0, setup = false, wasGuard = false;
// tags: fixed pool; tiles as last seen
const TAGS = [0, 1, 2, 3].map(() => ({ t: 0, k: 0, n: 0, x: 0 }));
// prevF starts past any frame, so the first look only copies the floor. hpWas, guardF, lateF: my health, last frame my guard was up, last guard press while being hit
let prev = null, prevF = 1e9, count = 0, hpWas = 0, guardF = -999, lateF = -999, dfWas = false, rSuper = false, wasSt = -1;
// what the player has done or been shown, saved between visits: tag kinds shown, then specials, guards, supers done
const TAUGHT = { tags: KIND.map(() => 0), special: 0, guard: 0, sup: 0, warn: 0 };
let saved = false, chip = null, cq = null, chipSig = -1, chipEnd = 0, wasMv = -1;
// state: miss shown, last seen steps, what broke the last roll and when, the pending press (frame, reason, 0 = none)
let msg = 0, seen = 0, lost = 0, lostF = -999, pressF = -1, why = 0, btnWas = 0, won = false, lastF = 0;

function reset() { msg = 0; seen = 0; lost = 0; lostF = -999; pressF = -1; why = 0; btnWas = 15; won = false; got = 0; sig = -1; id = ''; gT = -1; gRest = Q.G_FIRST; gMsg = 0; gPress = -1; gPaid = 0; setup = false; for (let i = 0; i < TAGS.length; i++) TAGS[i].t = 0; }
function load() {
  saved = true; let o = null;
  try { o = JSON.parse(localStorage.getItem(Q.STORE) || 'null'); } catch (e) { o = null; }
  if (!o || !Array.isArray(o.tags)) return;
  for (let i = 0; i < KIND.length; i++) TAUGHT.tags[i] = +o.tags[i] || 0;
  TAUGHT.special = +o.special || 0; TAUGHT.guard = +o.guard || 0; TAUGHT.sup = +o.sup || 0; TAUGHT.warn = +o.warn || 0;
}
function save() { try { localStorage.setItem(Q.STORE, JSON.stringify(TAUGHT)); } catch (e) { return; } }
// key(action) gives the player's label; p = painter; ids = lesson order; less = percent less damage of Easy; C = the sim's CONFIG; isEasy = Easy controls chosen. Builds every string once (never per frame)
function label(isTouch, key, p, ids, less, C, isEasy) {
  if (!saved) load();
  if (!prev) { prev = new Int8Array(C.TILES); chip = document.createElement('canvas'); chip.width = Q.CHIP[2] * 2; chip.height = Q.CHIP[3] * 2; cq = chip.getContext('2d'); cq.scale(2, 2); }
  const n = ids.indexOf('roll') + 1, total = ids.length;
  touch = isTouch; kick = p.special.btn === 'k';
  if (!strip) { strip = document.createElement('canvas'); strip.width = Q.W * 2; strip.height = Q.H * 2; q = strip.getContext('2d'); q.scale(2, 2); }
  const move = p.special.name; at[0] = key(kick ? 'lk' : 'lp'); at[1] = key(kick ? 'hk' : 'hp');
  for (let s = 0; s < 2; s++) {
    dn[s] = key('down'); fw[s] = key(s ? 'left' : 'right');
    const map = { dn: dn[s], fw: fw[s], at: at[0] + T.OR + at[1], bk: key(s ? 'right' : 'left'), move, n, total };
    const fill = t => t.replace(/\{(\w+)\}/g, (m, k) => map[k]);
    cap[s] = (touch ? T.STEPS_TOUCH : T.STEPS).map(fill); chipCap[s] = touch ? T.CHIP_TOUCH.map(fill) : cap[s]; miss[s] = T.MISS.map(fill); done[s] = fill(touch ? T.DONE_TOUCH : T.DONE);
    tip[s] = fill(touch ? T.TIP_TOUCH : T.TIP);
    if (!s) head = fill(T.HEAD);
  }
  ez = touch ? 'SP' : key('ez'); names[0] = p.special.name; names[1] = p.rise.name; names[2] = p.back.name; names[3] = p.special2.name; names[4] = p.rise2.name; names[5] = p.back2.name;
  ez2 = touch ? key('ez2') : ''; lk = key('lk'); ss = touch ? key('ezs') : ez + '+' + key('hp');
  easy = isEasy; df = key('df'); chipSig = -1;
  const W = C.WASH, sk = p.sup.btn === 'k'; s1 = key(sk ? 'lk' : 'lp'); need = C.TILES * C.SUPER_SHARE;
  const me = { n: ids.indexOf('easy') + 1, total, less, ez2, lk, s: ss, n1: C.TILES * C.SUPER1_SHARE, n2: need, n3: C.TILES * C.SUPER3_SHARE, ez, df, s1, sat: s1 + T.OR + key(sk ? 'hk' : 'hp'), fw: fw[0], need, all: C.TILES, hit: C.PAINT_HIT, block: C.PAINT_BLOCK,
    cost: W.costHeavy, steal: p.defence.soak === 'gild' ? W.gild : W.steal }, fe = t => t.replace(/\{(\w+)\}/g, (m, k) => me[k]);
  headE = fe(T.HEAD_EASY); tipE = fe(T.EASY_TIP); waitE = fe(T.EASY_WAIT); doneE = fe(T.EASY_DONE);
  floorB = [fe(T.FLOOR_1), fe(T.FLOOR_2), fe(T.FLOOR_3)]; floorT = [fe(T.FLOOR_T1), fe(T.FLOOR_T2), fe(easy ? T.FLOOR_T3 : T.FLOOR_T3_ROLL)]; floorRoll = T.FLOOR_ROLL.map(fe); floorDone = fe(T.FLOOR_DONE);
  guardT = T.GUARD.map(fe); guardDone = fe(T.GUARD_DONE); chipG = fe(T.CHIP_GUARD); chipW = fe(T.CHIP_WARN); chipS = fe(easy ? T.CHIP_SUPER : T.CHIP_SUPER_ROLL);
  me.n = ids.indexOf('easy2') + 1; headE2 = fe(touch ? T.HEAD_EASY2_TOUCH : T.HEAD_EASY2); tipE2 = fe(touch ? T.EASY2_TIP_TOUCH : T.EASY2_TIP); doneE2 = fe(T.EASY2_DONE);
  me.n = ids.indexOf('floor') + 1; headF = fe(T.HEAD_FLOOR); me.n = ids.indexOf('guard') + 1; headG = fe(T.HEAD_GUARD);
  if (!tagText[0].length) for (let k = 0; k < KIND.length; k++) for (let n = 0; n <= C.TILES; n++) { const t = T['TAG_' + KIND[k]].replace('{n}', n); tagText[k].push(n === 1 ? t.replace('1 tiles', '1 tile') : t); }
  // half the width of each kind's longest tag, so none is cut at the screen edge
  q.font = Q.F_TAG; for (let k = 0; k < KIND.length; k++) tagHalf[k] = q.measureText(tagText[k][C.TILES]).width / 2 + 10;
  sig = -1;
}
// why an attack press right now would not be the special (0 = it should work)
function coachMiss(a, k, btn, f) {
  const right = a.face === 1, f0 = right ? k.right : k.left, m = a.mq > 3 ? (a.mq - 1) % 3 + 1 : a.mq;
  if (m === 3) return (btn & (kick ? 12 : 3)) === 0 ? 7 : a.cd > 0 ? 8 : 0;
  if (m === 2) return k.down ? 4 : 6;
  // both were held and both are up again (toward went first): the roll ended one step early
  if (m === 1) return !k.down && lost === 6 && f - lostF < Q.LOST_F ? 6 : 3;
  if (f - lostF < Q.LOST_F) return lost;
  return k.down || f0 ? 2 : 1;
}
// one drawn frame: g = sim state, k = held keys (actions). Returns true once the special came out
function step(g, S, k, lesson) {
  if (lesson !== id) { reset(); id = lesson; }
  const a = g.f[0], f = g.frame, ST = S.ST, MV = S.MV;
  // a new round restarts the frame count
  if (f < lastF) { pressF = -1; lostF = -999; } lastF = f;
  if (won) return true;
  if (id === 'floor') {
    if (!setup) { setup = true; g.tiles.fill(-1); give(g, 1, g.f[1].x, Q.RIVAL_TILES); sync(g); }
    const n = mine(g, 0); if (n > 0) got |= 1; if (n >= need) got |= 2;
    if (a.st === ST.MOVE && S.isSuper(a.mv)) { got = 7; won = true; }
    return won;
  }
  // the guard lesson is judged per sim tick, in tick()
  if (id === 'guard') { setup = true; return won; }
  if (id === 'easy' || id === 'easy2') {
    const two = id === 'easy2', z = k.ez || k.ez2 || k.ezs;
    const bit = a.st === ST.MOVE && a.ez ? (a.mv === (two ? MV.SPECIAL2 : MV.SPECIAL) ? 1 : a.mv === (two ? MV.RISE2 : MV.RISE) ? 2 : a.mv === (two ? MV.BACK2 : MV.BACK) ? 4 : 0) : 0;
    if (bit && !(got & bit)) { got |= bit; msg = 0; if (got === 7) won = true; }
    // a press that starts nothing: the last special is still recharging
    else if (z && !btnWas && a.cd > 0 && (!bit || a.mf > Q.JUDGE_F)) msg = 1;
    btnWas = z ? 1 : 0;
    return won;
  }
  if (a.st === ST.MOVE && a.mv === MV.SPECIAL) { won = true; msg = 0; return true; }
  const m = a.mq > 3 ? (a.mq - 1) % 3 + 1 : a.mq, right = a.face === 1, fwd = right ? k.right : k.left;
  if (m < seen && m <= 1) {
    if (seen === 3) lost = 6; else if (seen === 2) lost = 6; else lost = fwd && !k.down ? 5 : 0;
    if (lost) lostF = f;
  }
  // a new roll begins: the last one's reason goes away
  if (m === 1 && seen === 0) msg = 0;
  seen = m;
  const btn = (k.lp ? 1 : 0) | (k.hp ? 2 : 0) | (k.lk ? 4 : 0) | (k.hk ? 8 : 0), fresh = btn & ~btnWas; btnWas = btn;
  if (fresh && pressF < 0 && (a.st === ST.IDLE || (a.st === ST.MOVE && a.mf <= Q.JUDGE_F))) { why = coachMiss(a, k, fresh, f); pressF = f; }
  if (pressF >= 0 && f - pressF >= Q.JUDGE_F) {
    if (a.st === ST.MOVE && S.isSpec(a.mv)) why = a.mv === MV.SPECIAL2 ? 7 : 9;
    if (why) msg = why;
    pressF = -1; lostF = -999;
  }
  return false;
}
function key1(x, y, t, held, off) {
  const s = Q.CAP_PX; q.font = Q.F_CAP; const w = Math.max(s, q.measureText(t).width + 16);
  q.fillStyle = held ? Q.CAP_HELD : Q.CAP; q.strokeStyle = off ? Q.CAP_OFF : Q.CAP_EDGE; q.lineWidth = 2;
  q.beginPath(); q.roundRect(x - w / 2, y - s / 2, w, s, 7); q.fill(); q.stroke();
  q.fillStyle = held ? Q.CAP_HELD_TEXT : off ? Q.CAP_OFF : '#fff'; q.fillText(t, x, y + 1);
  if (off && !held) { q.strokeStyle = Q.MISS; q.lineWidth = 3; q.beginPath(); q.moveTo(x - w / 2 + 3, y + s / 2 - 3); q.lineTo(x + w / 2 - 3, y - s / 2 + 3); q.stroke(); }
}
function redraw(s, m, kd, kf, kb) {
  drawn++;
  q.clearRect(0, 0, Q.W, Q.H); q.fillStyle = Q.BG; q.fillRect(0, 0, Q.W, Q.H);
  q.strokeStyle = won ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(1, 1, Q.W - 2, Q.H - 2);
  q.textAlign = 'center'; q.textBaseline = 'middle';
  q.font = Q.F_HEAD; q.fillStyle = Q.HEAD; q.fillText(head, Q.W / 2, 17);
  for (let i = 0; i < 4; i++) {
    const x = Q.BOX_X + i * (Q.BOX_W + Q.BOX_GAP), c = x + Q.BOX_W / 2, y = Q.BOX_Y + 26, ok = won || i < m, now = !won && i === m;
    q.fillStyle = ok ? Q.BOX_OK : now ? Q.BOX_NOW : Q.BOX; q.fillRect(x, Q.BOX_Y, Q.BOX_W, Q.BOX_H);
    if (ok || now) { q.strokeStyle = ok ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(x, Q.BOX_Y, Q.BOX_W, Q.BOX_H); }
    if (i === 3) { key1(c - 24, y, at[0], kb & 1, false); key1(c + 24, y, at[1], kb & 2, false); }
    else if (touch) key1(c, y, i === 0 ? dn[s] : i === 1 ? diag[s] : fw[s], i === 0 ? kd && !kf : i === 1 ? kd && kf : kf && !kd, false);
    else if (i === 0) key1(c, y, dn[s], kd, false);
    else { key1(c - 24, y, dn[s], kd, i === 2); key1(c + 24, y, fw[s], kf, false); }
    q.font = Q.F_STEP; q.fillStyle = ok ? Q.OK : now ? Q.TEXT : Q.DIM; q.fillText(cap[s][i], c, Q.BOX_Y + 61, Q.BOX_W - 8);
    if (i < 3) { q.fillStyle = ok ? Q.OK : Q.DIM; q.fillText('\u203a', x + Q.BOX_W + Q.BOX_GAP / 2, Q.BOX_Y + Q.BOX_H / 2); }
  }
  q.font = Q.F_LINE; q.fillStyle = won ? Q.OK : msg ? Q.MISS : Q.TEXT;
  q.fillText(won ? done[s] : msg ? miss[s][msg] : tip[s], Q.W / 2, Q.H - 16, Q.W - 20);
}
function mine(g, side) { let n = 0; for (let i = 0; i < g.tiles.length; i++) if (g.tiles[i] === side) n++; return n; }
// lesson set-up: side owns n more tiles, nearest x first
function give(g, side, x, n) {
  const N = g.tiles.length, c = Math.max(0, Math.min(N - 1, Math.floor(x / (960 / N))));
  for (let r = 0; r < N && n > 0; r++) for (let s = -1; s <= 1 && n > 0; s += 2) { const t = c + s * r; if (t >= 0 && t < N && g.tiles[t] === -1) { g.tiles[t] = side; n--; } }
}
function sync(g) { for (let i = 0; i < prev.length; i++) prev[i] = g.tiles[i]; prevF = g.frame; }
// guard lesson, once per sim tick in Training, before the step: walks the rival up and strikes on a fixed count; o = the rival's input
function tick(g, S, o) {
  if (id !== 'guard' || won || !setup) return;
  const a = g.f[0], b = g.f[1], ST = S.ST, MV = S.MV, guard = a.st === ST.MOVE && a.mv === MV.DEFENCE;
  if (gRest > 0) { gRest--; wasGuard = guard; return; }
  if (gT < 0) {
    wasGuard = guard;
    if (Math.abs(b.x - a.x) > Q.G_NEAR) { if (b.x > a.x) o.left = true; else o.right = true; return; }
    if (b.st !== ST.IDLE || a.y > 0 || a.st !== ST.IDLE) return;
    if (mine(g, 0) < Q.G_TILES) give(g, 0, a.x, Q.G_TILES); if (mine(g, 1) < Q.G_TILES) give(g, 1, b.x, Q.G_TILES);
    sync(g); gT = 0; gMsg = 0; gPress = -1; gOwn = mine(g, 0); gHp = a.hp; return;
  }
  gT++;
  if (guard && !wasGuard && gPress < 0) gPress = gT - 1;
  wasGuard = guard;
  if (gT === Q.G_LEAD) o.hp = true;
  let r = 0;
  if (gT > Q.G_LEAD && guard && a.washMs === b.moveStart) r = mine(g, 0) > gOwn ? 2 : 1;
  else if (a.hp < gHp) r = gPress >= 0 && gT - gPress > Q.G_HOLD ? 5 : 3;
  else if (b.st === ST.HITSTUN || b.st === ST.DOWN || b.st === ST.GRABBED) { gT = -1; gRest = Q.G_REST; return; }
  else if (gT > Q.G_LEAD + Q.G_HIT + 10) r = 4;
  if (!r) return;
  gMsg = r; gT = -1; gRest = Q.G_REST;
  if (r === 1) gPaid++;
  if (r === 2 || gPaid >= Q.G_ENOUGH) { won = true; got = r; }
}
// one drawn frame of any fight that is not online: what changed on the floor becomes a tag; what the player did in a real fight is remembered; k = held keys
function view(dt, g, S, lessons, k) {
  const a = g.f[0], b = g.f[1], MV = S.MV, ST = S.ST, mv = a.st === ST.MOVE ? a.mv : -1, hurt = a.st === ST.HITSTUN;
  if (mv !== wasMv) {
    wasMv = mv;
    if (!lessons && (mv === MV.SPECIAL || mv === MV.SPECIAL2) && !TAUGHT.special) { TAUGHT.special = 1; save(); }
    if (!lessons && S.isSuper(mv) && !TAUGHT.sup) { TAUGHT.sup = 1; save(); }
  }
  for (let i = 0; i < TAGS.length; i++) if (TAGS[i].t > 0) TAGS[i].t = Math.max(0, TAGS[i].t - dt);
  if (g.frame < prevF) { sync(g); hpWas = a.hp; guardF = lateF = -999; dfWas = !!k.df; wasSt = a.st; rSuper = false; return; }
  prevF = g.frame;
  let gain = 0, took = 0, gone = 0, taken = 0, theirs = 0, spent = 0, gx = 0, lx = 0, rx = 0, sx = 0;
  const tw = 960 / prev.length, bs = b.st === ST.MOVE && S.isSuper(b.mv);
  for (let i = 0; i < prev.length; i++) {
    const p = prev[i], n = g.tiles[i]; if (p === n) continue;
    if (n === 0) { gain++; gx += i; if (p === 1) took++; } else if (p === 0) { gone++; lx += i; if (n === 1) taken++; }
    if (n === 1) { theirs++; rx += i; } else if (p === 1 && n === -1) { spent++; sx += i; }
    prev[i] = n;
  }
  if (gain) add(mv === MV.DEFENCE ? 3 : took === gain ? 1 : 0, gain, (gx / gain + 0.5) * tw, lessons);
  if (gone > taken) add(S.isSuper(mv) ? 2 : 4, gone - taken, (lx / gone + 0.5) * tw, lessons);
  if (theirs) add(taken === theirs ? 5 : 6, theirs, (rx / theirs + 0.5) * tw, lessons);
  if (spent && bs) add(7, spent, (sx / spent + 0.5) * tw, lessons);
  if (bs && !rSuper && !lessons && TAUGHT.warn < Q.WARN_TIMES) { TAUGHT.warn++; save(); }
  rSuper = bs;
  // a guard that did not help says why: up too soon, pressed after the hit, or thrown. In the guard lesson the card says it
  const df = !!k.df;
  if (id !== 'guard' || !lessons) {
    if (df && !dfWas && hurt && g.frame - lateF > Q.G_LATE_F) { lateF = g.frame; if (g.frame - guardF > Q.G_LATE_F) add(8, 1, a.x, lessons); }
    if (a.st === ST.GRABBED && wasSt !== a.st) { if (g.frame - guardF < Q.JUDGE_F) add(10, 1, a.x, lessons); guardF = -999; }
    else if (a.hp < hpWas && (hurt || a.st === ST.DOWN) && g.frame - guardF < Q.G_LATE_F) { add(9, 1, a.x, lessons); guardF = -999; }
  }
  if (mv === MV.DEFENCE) guardF = g.frame;
  dfWas = df; hpWas = a.hp; wasSt = a.st;
}
function add(k, n, x, lessons) {
  if (!lessons && (k === 3 || k === 4) && !TAUGHT.guard) { TAUGHT.guard = 1; save(); }
  // hits of one combo (within about half a second) add up in one tag instead of stacking
  for (let i = 0; i < TAGS.length; i++) { const o = TAGS[i]; if (o.k === k && o.t > Q.TAG_S - Q.TAG_JOIN) { o.n = Math.min(prev.length, o.n + n); o.t = Math.max(o.t, Q.TAG_S - 0.35); return; } }
  if (!lessons) { if (TAUGHT.tags[k] >= Q.TAG_TIMES) return; TAUGHT.tags[k]++; save(); }
  let o = TAGS[0]; for (let i = 1; i < TAGS.length; i++) if (TAGS[i].t < o.t) o = TAGS[i];
  o.t = Q.TAG_S; o.k = k; o.n = n; o.x = x; count++;
}
// z, camX, floorY: the fight camera (world to screen). Tiles won fly to the bar they fill
function drawTags(cx, z, camX, floorY) {
  for (let i = 0; i < TAGS.length; i++) {
    const o = TAGS[i]; if (o.t <= 0) continue;
    const hw = tagHalf[o.k], x0 = Math.max(hw, Math.min(960 - hw, 480 + z * (o.x - camX))), y0 = floorY - z * Q.TAG_H - 26 - i * 26;
    const to = FLY[o.k], fly = to ? Math.max(0, 1 - o.t / Q.TAG_FLY) : 0, e = fly * fly;
    cx.globalAlpha = fly ? 1 - e * 0.6 : Math.min(1, o.t * 4); cx.font = Q.F_TAG; cx.textAlign = 'center'; cx.lineWidth = 5; cx.lineJoin = 'round';
    const x = x0 + ((to === 2 ? Q.BAR2_X : Q.BAR_XY[0]) - x0) * e, y = y0 + (Q.BAR_XY[1] - y0) * e, t = tagText[o.k][o.n];
    cx.strokeStyle = Q.TAG_EDGE; cx.strokeText(t, x, y); cx.fillStyle = TAG_COL[o.k]; cx.fillText(t, x, y);
  }
  cx.globalAlpha = 1; cx.textAlign = 'left';
}
let held2 = false;
// chip in the first real fights: the super when it is ready for the first time, the warning while the rival's is, else the special, else the guard; nothing once all are done
function drawChip(cx, g, k) {
  const a = g.f[0], s = a.face === 1 ? 0 : 1, ready = !TAUGHT.sup && mine(g, 0) >= need;
  const what = ready ? 3 : TAUGHT.warn < Q.WARN_TIMES && mine(g, 1) >= need ? 4 : !TAUGHT.special ? 1 : !TAUGHT.guard ? 2 : 0; if (!what) return;
  const m = a.mq > 3 ? (a.mq - 1) % 3 + 1 : a.mq, kd = k.down ? 1 : 0, kf = (s ? k.left : k.right) ? 1 : 0, kb = (s ? k.right : k.left) ? 1 : 0;
  const n = what === 1 ? what | s << 2 | m << 3 | kd << 5 | kf << 6 | kb << 7 | (k.ez ? 1 : 0) << 8 | (ez2 ? k.ez2 : k.lk) << 9 : what;
  if (n !== chipSig) { chipSig = n; held2 = !!(ez2 ? k.ez2 : k.lk); redrawChip(what, s, m, kd, kf, kb, k.ez ? 1 : 0); }
  cx.drawImage(chip, Q.CHIP[0], Q.CHIP[1], Q.CHIP[2], Q.CHIP[3]);
}
// one small keycap, returns the x after it
function ckey(x, t, held, off) {
  const s = Q.CHIP_CAP; cq.font = Q.F_CHIP_CAP; const w = Math.max(s, cq.measureText(t).width + 12), y = Q.CHIP[3] / 2;
  cq.fillStyle = held ? Q.CAP_HELD : Q.CAP; cq.strokeStyle = off ? Q.CAP_OFF : Q.CAP_EDGE; cq.lineWidth = 2; cq.beginPath(); cq.roundRect(x, y - s / 2, w, s, 6); cq.fill(); cq.stroke();
  cq.fillStyle = held ? Q.CAP_HELD_TEXT : '#fff'; cq.textAlign = 'center'; cq.fillText(t, x + w / 2, y + 1); cq.textAlign = 'left';
  return x + w + 5;
}
function ctext(x, t, col) { cq.font = Q.F_CHIP; cq.fillStyle = col; cq.textAlign = 'left'; cq.fillText(t, x, Q.CHIP[3] / 2 + 1); return x + cq.measureText(t).width + 12; }
// the chip is laid out once to measure, then drawn scaled to fit, so its last step is never cut off
function redrawChip(what, s, m, kd, kf, kb, ke) {
  chipX(what, s, m, kd, kf, kb, ke, 1); if (chipEnd > Q.CHIP[2] - 12) chipX(what, s, m, kd, kf, kb, ke, (Q.CHIP[2] - 26) / (chipEnd - 14));
}
function chipX(what, s, m, kd, kf, kb, ke, fit) {
  const W = Q.CHIP[2], H = Q.CHIP[3]; drawn++; chipEnd = 0;
  cq.clearRect(0, 0, W, H); cq.fillStyle = Q.BG; cq.fillRect(0, 0, W, H); cq.strokeStyle = Q.EDGE; cq.lineWidth = 2; cq.strokeRect(1, 1, W - 2, H - 2); cq.textBaseline = 'middle';
  let x = 14;
  cq.save(); cq.translate(14, H / 2); cq.scale(fit, fit); cq.translate(-14, -H / 2); x = chipRow(what, s, m, kd, kf, kb, ke, x, W, H); cq.restore(); chipEnd = x;
}
function chipRow(what, s, m, kd, kf, kb, ke, x, W, H) {
  if (what === 3) { cq.font = Q.F_CHIP; cq.textAlign = 'center'; cq.fillStyle = Q.HEAD; cq.fillText(chipS, W / 2, H / 2 + 1, W - 24); return 0; }
  if (what === 4) { cq.font = Q.F_CHIP; cq.textAlign = 'center'; cq.fillStyle = Q.MISS; cq.fillText(chipW, W / 2, H / 2 + 1, W - 24); return 0; }
  if (what === 2) { x = ckey(x, df, 0, false); return ctext(x + 4, chipG, Q.TEXT) - 12; }
  if (easy) {
    x = ckey(x, ez, ke && !kd && !kb, false); x = ctext(x, T.CHIP_EASY[0], Q.TEXT) + 6;
    x = ckey(x, dn[s], kd, false); x = ckey(x, ez, ke && kd, false); x = ctext(x, T.CHIP_EASY[1], Q.TEXT) + 6;
    x = ckey(x, fw[1 - s], kb, false); x = ckey(x, ez, ke && kb, false); x = ctext(x, T.CHIP_EASY[2], Q.TEXT) + 6;
    x = ckey(x, ez2 || '+' + lk, held2, false); return ctext(x, T.CHIP_EASY[3], Q.TEXT) - 12;
  }
  // the four steps of the roll, short: green once done
  x = ctext(x, T.CHIP_ROLL, Q.TEXT);
  for (let i = 0; i < 4; i++) x = ctext(x, chipCap[s][i], i < m ? Q.OK : i === m ? Q.HEAD : Q.DIM) + (i < 3 ? 6 : 0);
  return x - 12;
}
function redrawFloor(n, mq) {
  drawn++;
  q.clearRect(0, 0, Q.W, Q.H); q.fillStyle = Q.BG; q.fillRect(0, 0, Q.W, Q.H);
  q.strokeStyle = won ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(1, 1, Q.W - 2, Q.H - 2);
  q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = Q.F_HEAD; q.fillStyle = Q.HEAD; q.fillText(headF, Q.W / 2, 17);
  const w = (Q.W - 2 * Q.BOX_X - 2 * Q.BOX_GAP) / 3, now = !(got & 1) ? 0 : !(got & 2) || n < need ? 1 : 2;
  for (let i = 0; i < 3; i++) {
    const x = Q.BOX_X + i * (w + Q.BOX_GAP), c = x + w / 2, y = Q.BOX_Y + 26, ok = won || i < now;
    q.fillStyle = ok ? Q.BOX_OK : i === now ? Q.BOX_NOW : Q.BOX; q.fillRect(x, Q.BOX_Y, w, Q.BOX_H);
    if (ok || i === now) { q.strokeStyle = ok ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(x, Q.BOX_Y, w, Q.BOX_H); }
    if (i === 0) key1(c, y, at[0], false, false);
    // the 16 tiles the bar needs, filling as they are painted
    else if (i === 1) { const cw = (w - 24) / need; for (let t = 0; t < need; t++) { q.fillStyle = won || t < n ? Q.OK : Q.CAP; q.fillRect(x + 12 + t * cw, y - 11, cw - 2, 22); } }
    else if (easy) key1(c, y, ss, false, false);
    else { q.font = Q.F_STEP; q.fillStyle = ok ? Q.OK : i === now ? Q.TEXT : Q.DIM; q.fillText(floorRoll[mq === 6 ? 2 : mq >= 3 ? 1 : 0], c, y, w - 8); }
    q.font = Q.F_STEP; q.fillStyle = ok ? Q.OK : i === now ? Q.TEXT : Q.DIM; q.fillText(floorB[i], c, Q.BOX_Y + 61, w - 8);
  }
  q.font = Q.F_LINE; q.fillStyle = won ? Q.OK : Q.TEXT; q.fillText(won ? floorDone : floorT[now], Q.W / 2, Q.H - 16, Q.W - 20);
}
function redrawGuard() {
  drawn++;
  const R = Q.TRACK, tot = Q.G_LEAD + Q.G_HIT, u = R[2] / tot, f0 = tot - Q.G_FRESH[0], f1 = tot - Q.G_FRESH[1] + 1 - Q.G_TRIM, e0 = tot - Q.G_HOLD;
  q.clearRect(0, 0, Q.W, Q.H); q.fillStyle = Q.BG; q.fillRect(0, 0, Q.W, Q.H);
  q.strokeStyle = won ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(1, 1, Q.W - 2, Q.H - 2);
  q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = Q.F_HEAD; q.fillStyle = Q.HEAD; q.fillText(headG, Q.W / 2, 17);
  q.fillStyle = Q.T_BG; q.fillRect(R[0], R[1], R[2], R[3]);
  q.fillStyle = Q.T_EARLY; q.fillRect(R[0] + e0 * u, R[1], (f0 - e0) * u, R[3]);
  q.fillStyle = Q.T_FRESH; q.fillRect(R[0] + f0 * u, R[1], (f1 - f0) * u, R[3]);
  q.fillStyle = Q.T_HIT; q.fillRect(R[0] + R[2] - 4, R[1], 6, R[3]);
  q.font = Q.F_CHIP; q.fillStyle = Q.TEXT; q.fillText(T.G_HIT, R[0] + R[2] - 2, R[1] + R[3] + 13); q.fillText(T.G_EARLY, R[0] + (e0 + f0) / 2 * u, R[1] + R[3] + 13); q.fillStyle = Q.OK; q.fillText(T.G_FRESH, R[0] + (f0 + f1) / 2 * u, R[1] + R[3] + 13);
  q.font = Q.F_LINE; q.fillStyle = won || gMsg === 2 ? Q.OK : gMsg ? Q.MISS : Q.TEXT; q.fillText(won && got !== 2 ? guardDone : guardT[gMsg], Q.W / 2, Q.H - 18, Q.W - 20);
}
function drawGuard(cx) {
  const e = 1 << 14 | gMsg | (won ? 8 : 0); if (e !== sig) { sig = e; redrawGuard(); }
  cx.drawImage(strip, Q.X, Q.Y, Q.W, Q.H);
  const R = Q.TRACK, u = R[2] / (Q.G_LEAD + Q.G_HIT), x0 = Q.X + R[0], y = Q.Y + R[1];
  if (gPress >= 0) { cx.fillStyle = Q.T_PRESS; cx.fillRect(x0 + gPress * u - 3, y - 4, 6, R[3] + 8); }
  if (gT >= 0) { cx.fillStyle = Q.T_LINE; cx.fillRect(x0 + Math.min(R[2], gT * u) - 2, y - 6, 4, R[3] + 12); }
}
// o = 0 the first three, 3 the other three (EASY3); kk = the light kick is down
function redrawEasy(s, kd, kb, ke, o, kk) {
  drawn++;
  q.clearRect(0, 0, Q.W, Q.H); q.fillStyle = Q.BG; q.fillRect(0, 0, Q.W, Q.H);
  q.strokeStyle = won ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(1, 1, Q.W - 2, Q.H - 2);
  q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = Q.F_HEAD; q.fillStyle = Q.HEAD; q.fillText(o ? headE2 : headE, Q.W / 2, 17);
  const w = (Q.W - 2 * Q.BOX_X - 2 * Q.BOX_GAP) / 3;
  for (let i = 0; i < 3; i++) {
    const x = Q.BOX_X + i * (w + Q.BOX_GAP), c = x + w / 2, y = Q.BOX_Y + 26, ok = (got >> i & 1) === 1;
    q.fillStyle = ok ? Q.BOX_OK : Q.BOX_NOW; q.fillRect(x, Q.BOX_Y, w, Q.BOX_H); q.strokeStyle = ok ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(x, Q.BOX_Y, w, Q.BOX_H);
    // the keys of this box: the direction, the button, and on a keyboard the light kick of the second three
    const d = i ? 1 : 0, two = o && !ez2 ? 1 : 0, h = o && ez2 ? 36 : 29, zx = c + (d - two) * h;
    if (d) { key1(zx - 2 * h, y, i === 1 ? dn[s] : fw[1 - s], i === 1 ? kd : kb, false); q.fillStyle = Q.DIM; q.fillText('+', zx - h - (h > 29 ? 5 : 0), y + 1); }
    key1(zx, y, o && ez2 ? ez2 : ez, ke && (d ? (i === 1 ? kd : kb) : !kd && !kb), false);
    if (two) { q.fillStyle = Q.DIM; q.fillText('+', zx + 29, y + 1); key1(zx + 58, y, lk, kk, false); }
    q.font = Q.F_STEP; q.fillStyle = ok ? Q.OK : Q.TEXT; q.fillText(names[i + o], c, Q.BOX_Y + 61, w - 8);
  }
  q.font = Q.F_LINE; q.fillStyle = won ? Q.OK : msg ? Q.MISS : Q.TEXT; q.fillText(won ? (o ? doneE2 : doneE) : msg ? waitE : o ? tipE2 : tipE, Q.W / 2, Q.H - 16, Q.W - 20);
}
function draw(cx, g, k, lesson) {
  if (lesson !== id) { reset(); id = lesson; }
  if (id === 'guard') { drawGuard(cx); return; }
  if (id === 'floor') { const n = Math.min(need, mine(g, 0)), mq = g.f[0].mq, e = 1 << 13 | n | mq << 5 | got << 8 | (won ? 1 : 0) << 11; if (e !== sig) { sig = e; redrawFloor(n, mq); } cx.drawImage(strip, Q.X, Q.Y, Q.W, Q.H); return; }
  const a = g.f[0], s = a.face === 1 ? 0 : 1, m = a.mq > 3 ? (a.mq - 1) % 3 + 1 : a.mq;
  const kd = k.down ? 1 : 0, kf = (s ? k.left : k.right) ? 1 : 0, kb = ((kick ? k.lk : k.lp) ? 1 : 0) | ((kick ? k.hk : k.hp) ? 2 : 0);
  if (id === 'easy' || id === 'easy2') {
    const o = id === 'easy2' ? 3 : 0, kk = o && k.lk ? 1 : 0;
    const kw = (s ? k.right : k.left) ? 1 : 0, ke = (o && ez2 ? k.ez2 : k.ez) ? 1 : 0, e = s | kd << 1 | kw << 2 | ke << 3 | got << 4 | msg << 7 | (won ? 1 : 0) << 11 | 1 << 12 | kk << 15 | o << 16;
    if (e !== sig) { sig = e; redrawEasy(s, kd, kw, ke, o, kk); }
    cx.drawImage(strip, Q.X, Q.Y, Q.W, Q.H); return;
  }
  const n = s | m << 1 | kd << 3 | kf << 4 | kb << 5 | msg << 7 | (won ? 1 : 0) << 11;
  if (n !== sig) { sig = n; redraw(s, m, kd, kf, kb); }
  cx.drawImage(strip, Q.X, Q.Y, Q.W, Q.H);
}
// msg, redraws, lines: read-only, for the check
root.COACH = { COACH_CFG, COACH_TEXT, TAUGHT, LESSONS: ['roll', 'easy', 'easy2', 'floor', 'guard'], reset, label, step, draw, tick, view, sync, get onFloor() { return (id === 'floor' || id === 'guard') && setup; }, drawTags, drawChip, get id() { return id; }, get gT() { return gT; }, get gMsg() { return gMsg; }, get tags() { return count; }, get msg() { return msg; }, get won() { return won; }, get redraws() { return drawn; }, lines() { return { head, tip, cap, miss, done, headE, headE2, tipE, tipE2, waitE, doneE, doneE2, floorT, floorDone, guardT, guardDone, chipG, chipS, chipW }; } };
})(window);
