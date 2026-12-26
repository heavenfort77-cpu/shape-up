// Shape Up Training dummy (leo 2026-12-23 "do all", item 4 "thin Training mode"): the rival in Training can stand, block, jump, attack or repeat one move,
// and be any painter. Own file. The lessons (coach.js) stay the first thing: 'lessons' is the start value and nothing here runs until the player picks another.
// index.html calls ShapeDummy.frame() per frame; arcade.js calls ShapeDummy.tick() per sim step and ShapeDummy.rival() at the start.
// The dummy only presses buttons (the same input object a player fills), so every tell and rule of the sim holds. Moves and names come from sim.js.
(function (root) {
'use strict';
// ===================== DUMMY CONFIG =====================
const DUMMY_CFG = {
  // choices in menu order; the first is the start value
  ACTS: ['lessons', 'stand', 'block', 'jump', 'attack', 'repeat'],
  // moves it can repeat (names of the painter's own nine come from sim.js); 'attack' mixes all of them but the supers, which stay last
  MOVES: ['light', 'low', 'heavy', 'sweep', 'air', 'throw', 'special', 'special2', 'rise', 'rise2', 'back', 'back2', 'super1', 'super', 'super3'],
  // idle sim ticks between two jumps, two mixed attacks, two repeats
  REST_JUMP: 40, REST_ATTACK: 55, REST_REPEAT: 45,
  // longest walk up to its range (ticks): after that it attacks from where it stands
  WALK_MAX: 150,
  // shortest time a guard is held (ticks). Above the sim's DASH_HOLD, so two guards in a row never read as a back-dash
  GUARD_HOLD: 12,
  // a set-down shot (Orbit Mine, Dot Field) is guarded this far past its edge (px) and this many ticks before it goes live
  MINE_NEAR: 60, MINE_LEAD: 8,
  // air attack: take-off distance (px), ticks after take-off at which it presses
  AIR_RANGE: 150, AIR_PRESS: 16,
  // ranges (px, centre to centre): shots, the longest walk-in for a melee special, safety inside a throw's reach, a stance
  R_SHOT: 330, R_MAX: 300, R_THROW_IN: 12, R_STANCE: 120, R_RISE_SHOT: 75,
  // key that opens the menu in Training (Tab is never a fight key: controls.js reserves it), gamepad button (Back / View)
  KEY: 'Tab', PAD: 8,
  // line over the fight [x, y, w, h], its font; the key hint under the dummy's name [right x, y, widest], its font
  CHIP: [170, 86, 620, 40], F_CHIP: 'bold 18px system-ui', HINT: [944, 106, 128], F_HINT: 'bold 14px system-ui',
  // extra line of the pause screen (Training, keyboard): y, font
  PAUSE_Y: 306, F_PAUSE: '20px system-ui',
  // colours: panel, edge, text, quiet text, chosen row
  BG: 'rgba(11,10,13,0.8)', PANEL: '#0b0a0d', EDGE: '#f3d98b', TEXT: '#f4ecd8', DIM: '#a39a8a', ROW: '#3a2f1a',
  // smallest tap target, css px (44 is the floor); touch button width, css px
  TAP: 46, BTN_W: 46,
};
// every string shown to the player ({throw}, {down} = the player's own keys; {move} = the repeated move)
const DUMMY_TEXT = {
  TITLE: 'Training dummy', ROW_ACT: 'Dummy', ROW_MOVE: 'Move', ROW_WHO: 'Painter', DONE: 'Fight', PREV: 'Previous', NEXT: 'Next',
  BTN: 'DUMMY', BTN_LABEL: 'Change what the training dummy does',
  ACT: { lessons: 'Lessons', stand: 'Stands still', block: 'Blocks', jump: 'Jumps', attack: 'Attacks', repeat: 'Repeats a move' },
  TIP: {
    lessons: 'Learn your moves step by step',
    stand: 'Dummy stands still: try any move on it',
    block: 'Dummy blocks. Get through: walk up close and press {throw}',
    jump: 'Dummy jumps. Hit it in the air or as it lands',
    attack: 'Dummy attacks. Hold back: block. Add {down}: low block',
    repeat: 'Dummy repeats: {move}',
  },
  MOVE: { light: 'Light punch', low: 'Low kick', heavy: 'Heavy punch', sweep: 'Sweep', air: 'Air attack', throw: 'Throw' },
  HELP_KEYS: 'Arrows: change    Enter: fight',
  HINT: 'Tab: dummy menu', PAUSE: 'Tab: change the training dummy',
  AFTER_KEYS: 'Next: press Tab and make the dummy fight back', AFTER_TOUCH: 'Next: tap DUMMY and make it fight back',
};
// ===================== end CONFIG =====================
const Q = DUMMY_CFG, X = DUMMY_TEXT;
// numpad steps of each motion, facing right (6 forward, 3 down-forward, 2 down, 1 down-back, 4 back)
const SEQ = { special: [2, 3, 6], rise: [6, 2, 3], back: [2, 1, 4], super: [2, 3, 6, 2, 3, 6], super3: [2, 1, 4, 2, 1, 4] };
SEQ.special2 = SEQ.special; SEQ.rise2 = SEQ.rise; SEQ.back2 = SEQ.back; SEQ.super1 = SEQ.super;
// painter data slot and sim move of each super
const SUP = { super1: 'sup1', super: 'sup', super3: 'sup3' }, SUPMV = { super1: 'SUPER1', super: 'SUPER', super3: 'SUPER3' }, MIXED = Q.MOVES.indexOf('super1');
const D = {
  act: Q.ACTS[0], move: Q.MOVES[0], who: -1, chosen: false, open: false,
  // running state: painter the ranges were built for, ticks of rest left, walk ticks, motion step, move being done, guard ticks left, low guard
  p: null, rest: 0, walk: 0, k: 0, cur: 0, hold: 0, low: false, hush: false, seed: 1, did: 0,
};
// distance each move is done from, by index in MOVES; rebuilt when the dummy's painter changes
const RANGE = Q.MOVES.map(() => 0);
let chip = '', dirty = true, cardWas = false, btnOn = false, padWas = false, row = 0, ui = null, btn = null, actWas = D.act, whoWas = -1;

function idle(o) { o.left = o.right = o.up = o.down = o.lp = o.lk = o.hp = o.hk = o.df = o.ez = false; }
function rnd(n) { D.seed = (Math.imul(D.seed, 1664525) + 1013904223) >>> 0; return Math.floor(D.seed / 4294967296 * n); }
// the move data of a slot
function dataOf(p, m) { return p[SUP[m] || m]; }
function specRange(C, s) {
  const half = C.BODY_W / 2;
  if (s.kind === 'grab') return C.BODY_W + s.reach - Q.R_THROW_IN;
  if (s.kind === 'counter' || s.kind === 'step') return Q.R_STANCE;
  if (s.kind === 'paint') return Q.R_SHOT;
  // a trap set while hopping back lies that much nearer; a returning shot must reach before it turns; a strike all round reaches half its width
  if (s.at) return s.at + Math.min(0, s.lunge || 0);
  if (s.turn) return s.speed * s.turn / C.HZ - s.size;
  if (s.around) return s.reach / 2;
  if (s.kind === 'proj') return s.rise ? Q.R_RISE_SHOT : Q.R_SHOT;
  return Math.min(Q.R_MAX, half + (s.reach || 0) + (s.lunge || 0) * 0.7);
}
function build(S, p) {
  const C = S.CONFIG, half = C.BODY_W / 2;
  D.p = p; reset();
  for (let i = 0; i < Q.MOVES.length; i++) {
    const m = Q.MOVES[i];
    RANGE[i] = m === 'light' ? half + C.LIGHT.reach : m === 'low' ? half + C.LOW.reach : m === 'heavy' ? half + C.HEAVY.reach : m === 'sweep' ? half + C.SWEEP.reach
      : m === 'air' ? Q.AIR_RANGE : m === 'throw' ? C.BODY_W + C.THROW.reach - Q.R_THROW_IN : specRange(C, dataOf(p, m));
  }
}
function reset() { D.rest = 0; D.walk = 0; D.k = 0; D.hold = 0; D.low = false; D.cur = pickMove(); }
function pickMove() { return D.act === 'repeat' ? Q.MOVES.indexOf(D.move) : rnd(MIXED); }

// one sim step in Training, before the step: o = the dummy's input, me = the player's
function tick(g, S, o, me) {
  idle(o);
  // the pad button that closed the menu does not attack: attack buttons count again once all of them are up
  if (D.hush) { D.hush = me.lp || me.lk || me.hp || me.hk || me.df || me.ez; me.lp = me.lk = me.hp = me.hk = me.df = me.ez = false; }
  if (D.act === 'lessons') { root.COACH.tick(g, S, o); return; }
  const a = g.f[0], b = g.f[1];
  if (b.p !== D.p) build(S, b.p);
  // the hit freeze: a press now would be kept for the first step after it
  if (a.hs > 0 || b.hs > 0) return;
  if (D.act === 'block') guard(g, S, a, b, o);
  else if (D.act === 'jump') hop(S, b, o);
  else if (D.act === 'attack' || D.act === 'repeat') strike(g, S, a, b, o);
}
function hop(S, b, o) {
  if (b.st !== S.ST.IDLE || b.y > 0) return;
  if (D.rest > 0) { D.rest--; return; }
  o.up = true; D.rest = Q.REST_JUMP;
}
// blocks every strike and shot: crouching against low ones, standing against the rest. Throws and grabs go through, as for a player
function guard(g, S, a, b, o) {
  const MV = S.MV, C = S.CONFIG;
  let see = false, low = false;
  if (a.st === S.ST.MOVE && a.mv !== MV.DEFENCE && Math.abs(a.x - b.x) < C.GUARD_R) {
    see = true;
    low = a.mv === MV.LOW || a.mv === MV.SWEEP || (S.isSpec(a.mv) && S.specOf(a, a.mv).hl === 1);
  }
  for (let i = 0; i < g.proj.length; i++) {
    const p = g.proj[i], d = Math.abs(p.x - b.x);
    if (!p.on || p.owner === 1) continue;
    if (p.life >= 0 ? d < p.size + Q.MINE_NEAR && p.fuse <= Q.MINE_LEAD : d < C.GUARD_R && (p.x - b.x) * p.vx <= 0) { see = true; low = p.hl === 1; }
  }
  if (see) { D.hold = Q.GUARD_HOLD; D.low = low; } else if (D.hold > 0) D.hold--;
  if (D.hold <= 0) return;
  if (a.x >= b.x) o.left = true; else o.right = true;
  o.down = D.low;
}
// walks into range, does the move with real presses, rests, goes again
function strike(g, S, a, b, o) {
  const ST = S.ST, m = Q.MOVES[D.cur], fwd = a.x >= b.x;
  if (b.y > 0) {
    if (m === 'air' && b.st === ST.IDLE && !b.airUsed && b.airT >= Q.AIR_PRESS) { o.lp = true; if (D.act === 'attack') D.cur = pickMove(); }
    return;
  }
  if (b.st !== ST.IDLE) { D.k = 0; D.walk = 0; return; }
  if (D.k === 0) {
    // the bar is full before the super comes, so the player gets the same warning as in a fight
    if (SUP[m] && S.shareOf(g, 1) < S.superNeed(S.MV[SUPMV[m]])) { fillBar(g, S, S.superNeed(S.MV[SUPMV[m]])); root.COACH.sync(g); }
    if (D.rest > 0) { D.rest--; return; }
    if (a.st === ST.DOWN || a.st === ST.GRABBED) return;
    if (SEQ[m] && !SUP[m] && b.cd > 0) return;
    if (Math.abs(a.x - b.x) > RANGE[D.cur] && D.walk < Q.WALK_MAX) { D.walk++; if (fwd) o.right = true; else o.left = true; return; }
  }
  const q = SEQ[m];
  if (q && D.k < q.length) {
    const n = q[D.k++], f = n === 3 || n === 6, r = n === 1 || n === 4;
    o.down = n < 4; o.right = fwd ? f : r; o.left = fwd ? r : f;
    return;
  }
  press(b.p, m, o);
  if (m === 'air') { if (fwd) o.right = true; else o.left = true; }
  D.k = 0; D.walk = 0; D.did++;
  D.rest = D.act === 'repeat' ? Q.REST_REPEAT : Q.REST_ATTACK;
  // the air attack is picked anew once it is pressed in the air
  if (D.act === 'attack' && m !== 'air') D.cur = pickMove();
}
function press(p, m, o) {
  if (m === 'light') o.lp = true;
  else if (m === 'low') { o.down = true; o.lk = true; }
  else if (m === 'heavy') o.hp = true;
  else if (m === 'sweep') { o.down = true; o.hk = true; }
  else if (m === 'air') o.up = true;
  else if (m === 'throw') { o.lp = true; o.lk = true; }
  else if (dataOf(p, m).btn === 'k') o.lk = true;
  else o.lp = true;
}
// gives the dummy enough tiles for its super: bare ones first, then the player's, from the right end
function fillBar(g, S, share) {
  let need = Math.ceil(S.CONFIG.TILES * share); const T = g.tiles;
  for (let i = 0; i < T.length; i++) if (T[i] === 1) need--;
  for (let own = -1; own <= 0; own++) for (let i = T.length - 1; i >= 0 && need > 0; i--) if (T[i] === own) { T[i] = 1; need--; }
}

// the painter in Training: the one picked in the menu (the player's own too: same-painter matches are on, leo 2026-12-23), else the next after the player's
function rival(pick, n) { if (!D.chosen) D.who = (pick + 1) % n; D.p = null; return D.who; }
function training() { return scene === 'fight' && root.ShapeArcade.A.mode === 'training'; }

// ---------- menu ----------
function moveName(m) { return X.MOVE[m] || (D.who >= 0 ? dataOf(P[D.who], m).name : m); }
function fill(t) { return t.replace('{throw}', keyLabel('throw')).replace('{down}', keyLabel('down')).replace('{move}', moveName(D.move)); }
function el(tag, css, txt) { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; return e; }
function makeUi() {
  const cap = 'min-width:' + Q.TAP + 'px;height:' + Q.TAP + 'px;border:2px solid ' + Q.EDGE + ';border-radius:8px;background:#000a;color:' + Q.TEXT + ';font:bold 18px system-ui;touch-action:manipulation;padding:0;cursor:pointer';
  const back = el('div', 'position:fixed;inset:0;z-index:20;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,0.8);font-family:system-ui;user-select:none;-webkit-user-select:none');
  back.id = 'dummymenu'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-label', X.TITLE);
  const box = el('div', 'box-sizing:border-box;width:min(440px,96vw);max-height:98vh;overflow:auto;padding:10px 14px;border:3px solid ' + Q.EDGE + ';background:' + Q.PANEL + ';color:' + Q.TEXT + ';text-align:center');
  box.appendChild(el('div', 'font:bold 20px system-ui;margin-bottom:6px;color:' + Q.EDGE, X.TITLE));
  const rows = [];
  for (const [i, name] of [X.ROW_ACT, X.ROW_MOVE, X.ROW_WHO].entries()) {
    const r = el('div', 'display:flex;align-items:center;gap:8px;padding:3px 6px;border-radius:8px'), v = el('div', 'flex:1;font:bold 18px system-ui'), l = el('button', cap, '\u25c0'), n = el('button', cap, '\u25b6');
    l.setAttribute('aria-label', X.PREV + ': ' + name); n.setAttribute('aria-label', X.NEXT + ': ' + name);
    l.onclick = () => { row = i; change(-1); }; n.onclick = () => { row = i; change(1); };
    r.append(el('div', 'width:66px;text-align:left;font:15px system-ui;color:' + Q.DIM, name), l, v, n); box.appendChild(r); rows.push({ r, v, l, n });
  }
  const tip = el('div', 'min-height:40px;margin:4px 0;font:15px/20px system-ui;display:flex;align-items:center;justify-content:center'), ok = el('button', cap + ';width:100%', X.DONE);
  tip.setAttribute('aria-live', 'polite');
  ok.onclick = close; box.append(tip, ok);
  if (!TOUCH) box.appendChild(el('div', 'margin-top:6px;font:14px system-ui;color:' + Q.DIM, X.HELP_KEYS));
  back.appendChild(box);
  // no focus on the buttons: the arrow keys move the menu, and Space or Enter must not press a button twice
  back.addEventListener('mousedown', e => e.preventDefault());
  for (const b of back.querySelectorAll('button')) b.tabIndex = -1;
  document.body.appendChild(back);
  ui = { back, rows, tip, ok };
}
function paintUi() {
  const v = [X.ACT[D.act], moveName(D.move), P[D.who].name];
  for (let i = 0; i < 3; i++) { ui.rows[i].v.textContent = v[i]; ui.rows[i].r.style.background = i === row ? Q.ROW : ''; }
  ui.rows[1].r.style.opacity = D.act === 'repeat' ? 1 : 0.4;
  ui.ok.style.background = row === 3 ? Q.ROW : '#000a';
  ui.tip.textContent = fill(X.TIP[D.act]);
}
function next(list, v, d) { return list[(list.indexOf(v) + d + list.length) % list.length]; }
function change(d) {
  if (row === 0) D.act = next(Q.ACTS, D.act, d);
  // picking a move means: repeat it
  else if (row === 1) { if (D.act === 'repeat') D.move = next(Q.MOVES, D.move, d); D.act = 'repeat'; }
  else if (row === 2) { D.who = (D.who + d + P.length) % P.length; D.chosen = true; }
  SA.play(0, SA.EV.UI_MOVE, 0); paintUi();
}
function show() {
  if (!training() || cardOpen || D.open) return;
  if (!ui) makeUi();
  D.open = true; actWas = D.act; whoWas = D.who; row = 0; paused = true; SA.pause(true); releaseAll();
  ui.back.style.display = 'flex'; paintUi();
}
function hide() { D.open = false; if (ui) ui.back.style.display = 'none'; dirty = true; }
function close() {
  if (!D.open) return;
  hide(); paused = false; SA.pause(false); releaseAll(); D.hush = true;
  if ((D.act === 'lessons') !== (actWas === 'lessons')) {
    // the lessons start again only when all were done; otherwise they go on where they stopped
    root.COACH.reset(); LES.tick = 0; if (LES.i >= LES.text.length) LES.i = 0;
  }
  reset();
  if (D.who !== whoWas) root.ShapeArcade.startMatch();
}
// before the page's own key listener: while the menu is up no key reaches the paused fight
root.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const c = e.code;
  if (!D.open) {
    if (c !== Q.KEY || typeof scene === 'undefined' || !training() || cardOpen) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) show();
    return;
  }
  if (c === 'KeyM' || /^F\d/.test(c)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const k = KEYMAP[c];
  if (c === 'ArrowUp' || k === 'up') { row = (row + 3) % 4; if (row === 1 && D.act !== 'repeat') row = 0; paintUi(); }
  else if (c === 'ArrowDown' || k === 'down') { row = (row + 1) % 4; if (row === 1 && D.act !== 'repeat') row = 2; paintUi(); }
  else if (c === 'ArrowLeft' || k === 'left') change(-1);
  else if (c === 'ArrowRight' || k === 'right') change(1);
  else if (!e.repeat && (c === 'Enter' || c === 'Space' || c === 'Escape' || c === Q.KEY)) close();
});

// ---------- per frame ----------
// first line of the page's frame: the touch button, the pad's Back button, and the menu's hold on the pause
function frame() {
  const on = training();
  if (D.open) {
    if (!on) hide();
    // coming back to the tab un-pauses the page: not while the menu is up
    else if (!paused) { paused = true; SA.pause(true); }
  }
  if (cardWas !== cardOpen) { cardWas = cardOpen; dirty = true; }
  const b = TOUCH && on && !paused && !cardOpen;
  if (b !== btnOn) { btnOn = b; if (!btn) makeBtn(); btn.style.display = b ? 'block' : 'none'; }
  if (on && !D.open && root.ShapeArcade.A.pads) {
    const ps = navigator.getGamepads(), p = ps && ps[0], d = !!(p && p.connected && p.buttons[Q.PAD] && p.buttons[Q.PAD].pressed);
    if (d && !padWas && !paused) show();
    padWas = d;
  }
}
// the mirror of controls.js' ? button, on the left
function makeBtn() {
  btn = el('button', 'position:fixed;top:calc(min(56.25vw,100vh)*0.16 + 6px);left:4px;width:' + Q.BTN_W + 'px;height:' + Q.TAP + 'px;padding:0;border-radius:10px;border:2px solid ' + Q.EDGE + ';background:#000a;color:#fff;font:bold 10px system-ui;z-index:5;touch-action:manipulation', X.BTN);
  btn.id = 'dummybtn'; btn.setAttribute('aria-label', X.BTN_LABEL); btn.tabIndex = -1;
  btn.addEventListener('mousedown', e => e.preventDefault()); btn.onclick = show;
  document.body.appendChild(btn);
}
// over the fight: what the dummy does (not during the lessons: their card is there) and, on a keyboard, the menu key under its name
function draw(cx) {
  if (dirty) { dirty = false; if (D.who >= 0) chip = fill(X.TIP[D.act]); }
  if (!TOUCH) {
    const H = Q.HINT; cx.font = Q.F_HINT; cx.textAlign = 'right'; cx.lineWidth = 4; cx.strokeStyle = Q.PANEL; cx.fillStyle = Q.EDGE;
    cx.strokeText(X.HINT, H[0], H[1], H[2]); cx.fillText(X.HINT, H[0], H[1], H[2]); cx.textAlign = 'left';
  }
  if (D.act === 'lessons') return;
  const B = Q.CHIP;
  cx.fillStyle = Q.BG; cx.fillRect(B[0], B[1], B[2], B[3]); cx.strokeStyle = Q.EDGE; cx.lineWidth = 2; cx.strokeRect(B[0], B[1], B[2], B[3]);
  cx.fillStyle = Q.TEXT; cx.font = Q.F_CHIP; cx.textAlign = 'center'; cx.fillText(chip, B[0] + B[2] / 2, B[1] + 26, B[2] - 20); cx.textAlign = 'left';
}
// pause screen, Training on a keyboard: one more line
function drawPause(cx) {
  if (TOUCH || !training()) return;
  cx.font = Q.F_PAUSE; cx.fillStyle = Q.EDGE; cx.textAlign = 'center'; cx.fillText(X.PAUSE, 480, Q.PAUSE_Y); cx.textAlign = 'left';
}

root.ShapeDummy = { DUMMY_CFG, DUMMY_TEXT, D, RANGE, tick, rival, frame, draw, drawPause, show, close, build, reset,
  // true while the player practises freely (the lesson cards and their ticks stand aside)
  get free() { return D.act !== 'lessons'; }, get open() { return D.open; }, get chip() { return chip; } };
})(typeof window !== 'undefined' ? window : globalThis);
