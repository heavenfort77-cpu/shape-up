// Shape Up touch pad (FP1 M2, M6, m8). Own file: the integrator wires it into index.html.
// M2: phone portrait lost L, I and THROW off screen -> two pads that fit a 360 px wide phone (d-pad left, 3x2 buttons right).
// M6: a thumb sliding from down to right never pressed right (implicit touch capture kept "down" held) ->
//     every pointer is hit-tested on each move, and the d-pad reads 8 ways from its centre, so down, down+right, right come out in order.
// m8: THROW label clipped -> small font on long labels, no padding.
// leo 12-22 (motions only, card "phone gets a D-pad"): no SP button; the pad is drawn as one 8-way D-pad on a round base,
//     with the four diagonal cells shown and lit, so a thumb can roll 236, 623 and 214 and see each step.
// Keeps the game's existing #touch buttons (labels read by the controls card and lessons stay the same).
(function (root) {
'use strict';
// ===================== TOUCH CONFIG =====================
const TOUCH_CFG = {
  // size of every touch button, css px (44 px minimum target; 52 keeps both pads inside a 360 px wide phone)
  CELL: 52,
  // a phone held sideways (screen lower than PHONE_H): the least that keeps 44 px targets, close to the sides, so the fighters stay in view (leo 2026-12-30)
  PHONE_H: 480, PHONE_CELL: 44, PHONE_ACT: 48, PHONE_GAP: 3, PHONE_SIDE: 4, PHONE_BOTTOM: 6,
  // and a clearer button, so a fighter behind one still shows
  PHONE_FILL: '#0005',
  // gap between the action buttons, css px
  GAP: 6,
  // distance of the pads from the screen sides, css px
  SIDE: 10,
  // distance of the pads from the screen bottom, css px
  BOTTOM: 10,
  // d-pad dead zone round its centre, as a share of one cell
  DEAD: 0.35,
  // how far a sliding thumb may leave the d-pad and still steer it, css px
  SLOP: 28,
  // d-pad sectors: minor axis / major axis above this counts both directions (tan 22.5 deg = 8 equal sectors)
  DIAG: 0.4142,
  // label font for one-letter buttons, css px
  FONT: 18,
  // label font for long labels such as THROW, css px
  SMALL_FONT: 11.5,
  // button fill
  FILL: '#0008',
  // edge of the Easy special button
  EASY_EDGE: '#f3d98b',
  // button edge
  EDGE: '#888',
  // fill of a held button
  LIT: '#fff5',
  // most fingers tracked at once
  MAX_POINTERS: 10,
  // D-pad base disc behind the 8 cells
  PAD_BASE: '#0006',
  // diagonal cell fill (dimmer than the four main arrows, as on a real pad)
  DIAG_FILL: '#0005',
  // diagonal cell size as a share of one cell
  DIAG_SIZE: 0.72,
  // diagonal arrow font, css px
  DIAG_FONT: 14,
};
// key name -> bit (d-pad first, then actions)
// B1 2026-12-22 (leo: four attack buttons): lp, hp, lk, hk, df = own defence, throw = LP+LK in one touch (no special button: motions only)
const NAMES = ['left', 'up', 'down', 'right', 'lp', 'lk', 'hp', 'hk', 'df', 'throw', 'ez', 'ez2', 'ezs'];
const BIT = Object.create(null); for (let i = 0; i < NAMES.length; i++) BIT[NAMES[i]] = 1 << i;
// d-pad cell of each direction (col, row in a 3 x 3 cross)
const PAD_CELL = { up: [1, 0], left: [0, 1], right: [2, 1], down: [1, 2] };
// the four diagonal cells (drawn only: the 8-way read comes from the thumb's angle): cell, arrow, the two direction bits
const DIAG_CELL = [[0, 0, '\u2196', 'up', 'left'], [2, 0, '\u2197', 'up', 'right'], [0, 2, '\u2199', 'down', 'left'], [2, 2, '\u2198', 'down', 'right']];
// action grid like the keyboard's 2x2 block: punches over kicks, light left, heavy right; DEF and THROW on the right
const ACT_AREA = { lp: 'lp', hp: 'hp', lk: 'lk', hk: 'hk', df: 'df', throw: 'throw', ez: 'ez', ez2: 'ez2', ezs: 'ezs' };

function css(C) {
  // --c d-pad cell, --a action button, --g gap: every size below is made of these three
  const v = (c, a, g, s, b) => '--c:' + c + 'px;--a:' + a + 'px;--g:' + g + 'px;padding:0 ' + s + 'px;bottom:' + b + 'px', D = Math.round(C.DIAG_SIZE * 100) / 100;
  return '#touch.tp{' + v(C.CELL, C.CELL, C.GAP, C.SIDE, C.BOTTOM) + '}@media(max-height:' + C.PHONE_H + 'px){#touch.tp{' + v(C.PHONE_CELL, C.PHONE_ACT, C.PHONE_GAP, C.PHONE_SIDE, C.PHONE_BOTTOM) + '}#touch.tp .tp-act button{border-width:1px}#touch.tp button{background:' + C.PHONE_FILL + ';text-shadow:0 0 3px #000,0 0 3px #000}#touch.tp button.tp-small{letter-spacing:-.3px}}' +
    '#touch.tp{left:0;right:0;justify-content:space-between;align-items:flex-end;pointer-events:none}' +
    '#touch.tp .tp-pad{position:relative;display:block;width:calc(3*var(--c));height:calc(3*var(--c));pointer-events:auto;touch-action:none}' +
    '#touch.tp .tp-act{display:grid;grid-template-columns:repeat(3,var(--a));grid-auto-rows:var(--a);gap:var(--g);width:calc(3*var(--a) + 2*var(--g));' +
    // EASY1 + EASY3: a row over the block, shown only with Easy controls: the special, the other special of the pair, the super (one thumb each)
    'grid-template-areas:"lp hp df" "lk hk throw";pointer-events:auto;touch-action:none}' +
    '#touch.tp.tp-easy .tp-act{grid-template-areas:"ez ez2 ezs" "lp hp df" "lk hk throw"}' +
    '#touch.tp button{box-sizing:border-box;width:var(--a);height:var(--a);padding:0;margin:0;border-radius:12px;border:2px solid ' + C.EDGE +
    ';background:' + C.FILL + ';color:#fff;font:bold ' + C.FONT + 'px system-ui,sans-serif;overflow:hidden;white-space:normal;line-height:1.15;touch-action:none;pointer-events:none}' +
    '#touch.tp .tp-act button[data-k^=ez]{display:none;border-color:' + C.EASY_EDGE + '}#touch.tp.tp-easy .tp-act button[data-k^=ez]{display:block}' +
    '#touch.tp .tp-pad button{position:absolute;width:var(--c);height:var(--c)}' +
    '#touch.tp .tp-base{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:50%;background:' + C.PAD_BASE + ';border:2px solid ' + C.EDGE + ';box-sizing:border-box}' +
    '#touch.tp .tp-diag{position:absolute;box-sizing:border-box;width:calc(var(--c)*' + D + ');height:calc(var(--c)*' + D + ');border-radius:50%;border:2px solid ' + C.EDGE +
    ';background:' + C.DIAG_FILL + ';color:#fff;font:bold ' + C.DIAG_FONT + 'px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;pointer-events:none}' +
    '#touch.tp .tp-diag.tp-on{background:' + C.LIT + '}' +
    '#touch.tp button.tp-small{font-size:' + C.SMALL_FONT + 'px}' +
    '#touch.tp button.tp-on{background:' + C.LIT + '}';
}

// el: the #touch div with its 10 buttons (data-k); keys: the game's held-key object; onFirst: called on every touch down (audio unlock)
function attach(el, keys, onFirst, cfg) {
  const C = Object.assign({}, TOUCH_CFG, cfg || {});
  if (typeof document !== 'undefined' && !document.getElementById('tp-style')) {
    const st = document.createElement('style'); st.id = 'tp-style'; st.textContent = css(C); document.head.appendChild(st);
  }
  // rebuild the layout once from the existing buttons
  const btn = Object.create(null);
  for (const b of el.querySelectorAll('button')) btn[b.dataset.k] = b;
  const pad = document.createElement('div'); pad.className = 'tp-pad';
  const act = document.createElement('div'); act.className = 'tp-act';
  const base = document.createElement('div'); base.className = 'tp-base'; pad.appendChild(base);
  // diagonal cells sit in the pad's corners, pulled toward its centre so the 8 cells read as one round pad
  const dOff = (1 - C.DIAG_SIZE) / 2, dIn = 0.18, diag = [], at = n => 'calc(var(--c)*' + n.toFixed(3) + ')';
  for (const d of DIAG_CELL) {
    const e = document.createElement('div'); e.className = 'tp-diag'; e.textContent = d[2];
    e.style.left = at(d[0] + dOff + (d[0] ? -dIn : dIn)); e.style.top = at(d[1] + dOff + (d[1] ? -dIn : dIn));
    pad.appendChild(e); diag.push({ e, m: BIT[d[3]] | BIT[d[4]], on: false });
  }
  for (const k in PAD_CELL) { const b = btn[k]; if (!b) continue; b.style.left = at(PAD_CELL[k][0]); b.style.top = at(PAD_CELL[k][1]); pad.appendChild(b); }
  for (const k in ACT_AREA) { const b = btn[k]; if (!b) continue; b.style.gridArea = ACT_AREA[k]; if (b.textContent.length > 2) b.classList.add('tp-small'); act.appendChild(b); }
  while (el.firstChild) el.removeChild(el.firstChild);
  el.appendChild(pad); el.appendChild(act); el.classList.add('tp');

  // fixed state, no allocation per event
  const MAXP = C.MAX_POINTERS;
  const pid = new Float64Array(MAXP).fill(-1), pmask = new Uint16Array(MAXP);
  const ACT_KEYS = ['lp', 'lk', 'hp', 'hk', 'df', 'throw', 'ez', 'ez2', 'ezs'];
  const padR = new Float64Array(4), actR = new Float64Array(ACT_KEYS.length * 4);
  const btnList = NAMES.map(k => btn[k] || null);
  let applied = 0, dirty = true;

  function readRects() {
    const r = pad.getBoundingClientRect(); if (!r.width) return false;
    padR[0] = r.left; padR[1] = r.top; padR[2] = r.width; padR[3] = r.height;
    for (let i = 0; i < ACT_KEYS.length; i++) {
      const b = btn[ACT_KEYS[i]]; const q = b ? b.getBoundingClientRect() : null;
      // a hidden button (Easy off) has no size and catches nothing
      const shown = q && q.width > 0;
      actR[i * 4] = shown ? q.left : -1e9; actR[i * 4 + 1] = shown ? q.top : -1e9; actR[i * 4 + 2] = shown ? q.width : 0; actR[i * 4 + 3] = shown ? q.height : 0;
    }
    dirty = false; return true;
  }
  function hit(x, y) {
    if (dirty && !readRects()) return 0;
    const s = C.SLOP;
    if (x >= padR[0] - s && x <= padR[0] + padR[2] + s && y >= padR[1] - s && y <= padR[1] + padR[3] + s) {
      const dx = (x - (padR[0] + padR[2] / 2)) / padR[2] * 3, dy = (y - (padR[1] + padR[3] / 2)) / padR[3] * 3;
      const ax = dx < 0 ? -dx : dx, ay = dy < 0 ? -dy : dy;
      if (ax < C.DEAD && ay < C.DEAD) return 0;
      let m = 0;
      if (ax > C.DIAG * ay) m |= dx < 0 ? BIT.left : BIT.right;
      if (ay > C.DIAG * ax) m |= dy < 0 ? BIT.up : BIT.down;
      return m;
    }
    for (let i = 0; i < ACT_KEYS.length; i++) {
      const o = i * 4;
      if (x >= actR[o] && x <= actR[o] + actR[o + 2] && y >= actR[o + 1] && y <= actR[o + 1] + actR[o + 3]) return BIT[ACT_KEYS[i]];
    }
    return 0;
  }
  // write keys and lit classes only for bits that changed
  function apply() {
    let m = 0; for (let i = 0; i < MAXP; i++) if (pid[i] >= 0) m |= pmask[i];
    const ch = m ^ applied; if (!ch) return;
    for (let i = 0; i < NAMES.length; i++) {
      const bit = 1 << i; if (!(ch & bit)) continue;
      const on = (m & bit) !== 0; keys[NAMES[i]] = on;
      const b = btnList[i]; if (b) { if (on) b.classList.add('tp-on'); else b.classList.remove('tp-on'); }
    }
    applied = m;
    // a diagonal cell is lit while both of its directions are held (written only when it changes)
    for (let i = 0; i < diag.length; i++) { const d = diag[i], on = (m & d.m) === d.m; if (on !== d.on) { d.on = on; if (on) d.e.classList.add('tp-on'); else d.e.classList.remove('tp-on'); } }
  }
  function slot(id) { for (let i = 0; i < MAXP; i++) if (pid[i] === id) return i; return -1; }
  function down(e) {
    e.preventDefault(); if (onFirst) onFirst();
    let i = slot(e.pointerId); if (i < 0) i = slot(-1); if (i < 0) return;
    pid[i] = e.pointerId; pmask[i] = hit(e.clientX, e.clientY); apply();
  }
  function move(e) {
    const i = slot(e.pointerId); if (i < 0) return;
    const m = hit(e.clientX, e.clientY); if (m === pmask[i]) return;
    pmask[i] = m; apply();
  }
  function up(e) { const i = slot(e.pointerId); if (i < 0) return; pid[i] = -1; pmask[i] = 0; apply(); }
  // blur, hidden tab, pause: forget every finger (the game also clears keys)
  function release() { pid.fill(-1); pmask.fill(0); applied = 0; for (let i = 0; i < btnList.length; i++) if (btnList[i]) btnList[i].classList.remove('tp-on'); for (let i = 0; i < diag.length; i++) { diag[i].on = false; diag[i].e.classList.remove('tp-on'); } }
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  if (typeof addEventListener === 'function') { addEventListener('resize', () => { dirty = true; }); addEventListener('orientationchange', () => { dirty = true; }); }
  function setEasy(on) { el.classList.toggle('tp-easy', on); dirty = true; }
  return { release, setEasy, held: () => applied, hit, CFG: C };
}

const api = { attach, TOUCH_CFG, NAMES };
if (typeof module !== 'undefined') module.exports = api; else root.ShapeTouch = api;
})(typeof window !== 'undefined' ? window : globalThis);
