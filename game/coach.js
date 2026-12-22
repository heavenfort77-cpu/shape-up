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
  F_HEAD: 'bold 16px system-ui', F_CAP: 'bold 19px system-ui', F_STEP: 'bold 16px system-ui', F_LINE: 'bold 17px system-ui',
  // sim frames after an attack press before a miss is called (the special may start a frame or two later)
  JUDGE_F: 4,
  // sim frames a broken roll is remembered, so the next press can say what broke it
  LOST_F: 45,
};
// every player-facing string; {dn} {fw} = the player's down and toward keys, {at} = the attack keys of the painter's special
const COACH_TEXT = {
  HEAD: 'LESSON {n} of {total}: {move}',
  STEPS: ['Hold {dn}', 'Add {fw}', 'Let go of {dn}', 'Press {at}'],
  STEPS_TOUCH: ['Thumb down', 'Slide to the corner', 'Slide to the side', 'Tap {at}'],
  OR: ' or ',
  TIP: 'No rush: each step stays lit while you hold the keys.',
  TIP_TOUCH: 'No rush: keep your thumb on the pad.',
  // the C card always draws its arrows with the rival on the right, so these do too, whatever side the roll was done on
  DONE: '{move}! The C card draws this roll as \u2193\u2198\u2192 (rival on the right)',
  DONE_TOUCH: '{move}! The ? card draws this roll as \u2193\u2198\u2192 (rival on the right)',
  // EASY1: the one-button lesson: a box per special, ticked in any order
  HEAD_EASY: 'LESSON {n} of {total}: one button, three specials',
  EASY_TIP: 'Easy specials do {less}% less damage. Rolling them does full damage.',
  EASY_WAIT: 'A special needs a moment to recharge. Press {ez} again.',
  EASY_DONE: 'All three! With the Masterstroke bar full, {ez} alone is your super.',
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
const cap = [[], []], miss = [[], []], dn = ['', ''], fw = ['', ''], diag = ['\u2198', '\u2199'], at = ['', ''], done = ['', ''];
let head = '', tip = '', headE = '', tipE = '', waitE = '', doneE = '', ez = '';
// Easy lesson: names of the three specials, which came out (bit 1 special, 2 rising, 4 third); id = lesson shown
const names = ['', '', '']; let got = 0, id = 'roll';
// state: miss shown, last seen steps, what broke the last roll and when, the pending press (frame, reason, 0 = none)
let msg = 0, seen = 0, lost = 0, lostF = -999, pressF = -1, why = 0, btnWas = 0, won = false, lastF = 0;

function reset() { msg = 0; seen = 0; lost = 0; lostF = -999; pressF = -1; why = 0; btnWas = 15; won = false; got = 0; sig = -1; }
// key(action) gives the player's label; p = painter; ids = lesson order; less = percent less damage of Easy. Builds every string once (never per frame)
function label(isTouch, key, p, ids, less) {
  const n = ids.indexOf('roll') + 1, total = ids.length;
  touch = isTouch; kick = p.special.btn === 'k';
  if (!strip) { strip = document.createElement('canvas'); strip.width = Q.W * 2; strip.height = Q.H * 2; q = strip.getContext('2d'); q.scale(2, 2); }
  const move = p.special.name; at[0] = key(kick ? 'lk' : 'lp'); at[1] = key(kick ? 'hk' : 'hp');
  for (let s = 0; s < 2; s++) {
    dn[s] = touch ? '\u2193' : key('down'); fw[s] = touch ? (s ? '\u2190' : '\u2192') : key(s ? 'left' : 'right');
    const map = { dn: dn[s], fw: fw[s], at: at[0] + T.OR + at[1], move, n, total };
    const fill = t => t.replace(/\{(\w+)\}/g, (m, k) => map[k]);
    cap[s] = (touch ? T.STEPS_TOUCH : T.STEPS).map(fill); miss[s] = T.MISS.map(fill); done[s] = fill(touch ? T.DONE_TOUCH : T.DONE);
    if (!s) head = fill(T.HEAD);
  }
  tip = touch ? T.TIP_TOUCH : T.TIP;
  ez = touch ? 'SP' : key('ez'); names[0] = p.special.name; names[1] = p.rise.name; names[2] = p.back.name;
  const me = { n: ids.indexOf('easy') + 1, total, less, ez }, fe = t => t.replace(/\{(\w+)\}/g, (m, k) => me[k]);
  headE = fe(T.HEAD_EASY); tipE = fe(T.EASY_TIP); waitE = fe(T.EASY_WAIT); doneE = fe(T.EASY_DONE);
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
  if (lesson !== id) { id = lesson; reset(); }
  const a = g.f[0], f = g.frame, ST = S.ST, MV = S.MV;
  // a new round restarts the frame count
  if (f < lastF) { pressF = -1; lostF = -999; } lastF = f;
  if (won) return true;
  if (id === 'easy') {
    const bit = a.st === ST.MOVE && a.ez ? (a.mv === MV.SPECIAL ? 1 : a.mv === MV.RISE ? 2 : a.mv === MV.BACK ? 4 : 0) : 0;
    if (bit && !(got & bit)) { got |= bit; msg = 0; if (got === 7) won = true; }
    // a press that starts nothing: the last special is still recharging
    else if (k.ez && !btnWas && a.cd > 0 && (!bit || a.mf > Q.JUDGE_F)) msg = 1;
    btnWas = k.ez ? 1 : 0;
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
    if (a.st === ST.MOVE && S.isSpec(a.mv)) why = 9;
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
  q.fillText(won ? done[s] : msg ? miss[s][msg] : tip, Q.W / 2, Q.H - 16, Q.W - 20);
}
function redrawEasy(s, kd, kb, ke) {
  drawn++;
  q.clearRect(0, 0, Q.W, Q.H); q.fillStyle = Q.BG; q.fillRect(0, 0, Q.W, Q.H);
  q.strokeStyle = won ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(1, 1, Q.W - 2, Q.H - 2);
  q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = Q.F_HEAD; q.fillStyle = Q.HEAD; q.fillText(headE, Q.W / 2, 17);
  const w = (Q.W - 2 * Q.BOX_X - 2 * Q.BOX_GAP) / 3;
  for (let i = 0; i < 3; i++) {
    const x = Q.BOX_X + i * (w + Q.BOX_GAP), c = x + w / 2, y = Q.BOX_Y + 26, ok = (got >> i & 1) === 1;
    q.fillStyle = ok ? Q.BOX_OK : Q.BOX_NOW; q.fillRect(x, Q.BOX_Y, w, Q.BOX_H); q.strokeStyle = ok ? Q.OK : Q.EDGE; q.lineWidth = 2; q.strokeRect(x, Q.BOX_Y, w, Q.BOX_H);
    if (i) { key1(c - 30, y, i === 1 ? dn[s] : fw[1 - s], i === 1 ? kd : kb, false); q.fillStyle = Q.DIM; q.fillText('+', c, y + 1); key1(c + 30, y, ez, ke, false); } else key1(c, y, ez, ke && !kd && !kb, false);
    q.font = Q.F_STEP; q.fillStyle = ok ? Q.OK : Q.TEXT; q.fillText(names[i], c, Q.BOX_Y + 61, w - 8);
  }
  q.font = Q.F_LINE; q.fillStyle = won ? Q.OK : msg ? Q.MISS : Q.TEXT; q.fillText(won ? doneE : msg ? waitE : tipE, Q.W / 2, Q.H - 16, Q.W - 20);
}
function draw(cx, g, k) {
  const a = g.f[0], s = a.face === 1 ? 0 : 1, m = a.mq > 3 ? (a.mq - 1) % 3 + 1 : a.mq;
  const kd = k.down ? 1 : 0, kf = (s ? k.left : k.right) ? 1 : 0, kb = ((kick ? k.lk : k.lp) ? 1 : 0) | ((kick ? k.hk : k.hp) ? 2 : 0);
  if (id === 'easy') {
    const kw = (s ? k.right : k.left) ? 1 : 0, ke = k.ez ? 1 : 0, e = s | kd << 1 | kw << 2 | ke << 3 | got << 4 | msg << 7 | (won ? 1 : 0) << 11 | 1 << 12;
    if (e !== sig) { sig = e; redrawEasy(s, kd, kw, ke); }
    cx.drawImage(strip, Q.X, Q.Y, Q.W, Q.H); return;
  }
  const n = s | m << 1 | kd << 3 | kf << 4 | kb << 5 | msg << 7 | (won ? 1 : 0) << 11;
  if (n !== sig) { sig = n; redraw(s, m, kd, kf, kb); }
  cx.drawImage(strip, Q.X, Q.Y, Q.W, Q.H);
}
// msg, redraws, lines: read-only, for the check
root.COACH = { COACH_CFG, COACH_TEXT, reset, label, step, draw, get msg() { return msg; }, get won() { return won; }, get redraws() { return drawn; }, lines() { return { head, tip, cap, miss, done, headE, tipE, waitE, doneE }; } };
})(window);
