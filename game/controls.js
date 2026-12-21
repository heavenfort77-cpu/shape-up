// Shape Up: controls card (after the title, before select; again from pause) and the in-fight key hint strip.
// Own file: index.html wires it in (integrator thread). Key names are read from the game's real KEYMAP and touch buttons.
// Card and strip are drawn ONCE into offscreen canvases; per frame = drawImage + one prompt fillText.
(function (root) {
  'use strict';

  // ===================== CONTROLS CONFIG =====================
  const CTRL = {
    // card colours
    BG: '#0b0a0d', PANEL: '#17141a', EDGE: '#c9962b', TEXT: '#f4ecd8', DIM: '#a39a8a', GOLD: '#f3d98b',
    // keycap colours
    CAP_BG: '#2a2530', CAP_EDGE: '#f3d98b', CAP_TEXT: '#ffffff',
    // fonts (fixed strings, nothing built per frame)
    TITLE_FONT: '900 36px "Arial Black", Impact, system-ui, sans-serif',
    HEAD_FONT: 'bold 18px system-ui, sans-serif',
    ROW_FONT: '16px system-ui, sans-serif',
    CAP_FONT: 'bold 16px system-ui, sans-serif',
    SMALL_FONT: '14px system-ui, sans-serif',
    PROMPT_FONT: '18px system-ui, sans-serif',
    STRIP_FONT: '13px system-ui, sans-serif',
    STRIP_CAP_FONT: 'bold 12px system-ui, sans-serif',
    // keycap size on the card and on the strip (px)
    CAP: 30, STRIP_CAP: 20,
    // card rows start here and step this far (px)
    ROW_Y0: 132, ROW_STEP: 44,
    // hint strip: y of its centre line, background, fade time (s)
    STRIP_Y: 522, STRIP_BG: 'rgba(11,10,13,0.72)', STRIP_FADE: 0.6,
    // inputs ignored for this long after the card opens (so the key that opened it does not close it)
    INPUT_GRACE: 0.25,
    // the meter picture on the card: health, meter and ready colours (match the HUD)
    // touch '?' button size in px (44 px minimum touch target)
    HELP_PX: 44,
    HP_COL: '#d8453a', METER_COL: '#dddc8e', READY_COL: '#ffffff',
  };
  // every player-facing string; {keys} is filled from the real bindings
  const CTRL_TEXT = {
    TITLE: 'HOW TO FIGHT',
    HEAD_KEYS: 'Keyboard',
    HEAD_TOUCH: 'Touch buttons',
    HEAD_P1: 'Player 1',
    HEAD_P2: 'Player 2',
    MOVE: 'Walk',
    JUMP: 'Jump (add a direction to leap)',
    BLOCK: 'Block: hold AWAY from your rival',
    LIGHT: 'Light attack: fast poke',
    SPECIAL: 'Special: signature attack',
    DEFENCE: 'Defence: reflect, wall or armour',
    SUPER: 'Super: when your Shape bar is white',
    HEAD_METER: 'The Shape bar',
    METER_1: 'Land hits to repaint the stage in your style.',
    METER_2: 'The thin bar under your health fills as you own the stage.',
    METER_3: 'When it turns white, press {super} for your super.',
    // one-line version for the two-player card
    METER_SHORT: 'Shape bar: land hits to repaint the stage. When the thin bar under your health turns white, press your super key.',
    PAUSE: 'Pause: {pause}.  See this card again: pause, then {card}.',
    PROMPT_KEYS: 'Enter: continue',
    PROMPT_TOUCH: 'Tap: continue',
    // the touch '?' button: pauses the fight and opens this card
    HELP_BTN: '?',
    HELP_LABEL: 'Pause and show controls',
    // gamepad line (local 2P): {up} etc. are filled from the real pad mapping
    PAD_LINE: 'Gamepads (pad 1 = Player 1, pad 2 = Player 2): {left} / {right} walk, {up} jump, {light} light, {special} special, {defence} defence, {sup} super.',
    PAUSE_TOUCH: 'Pause and see this card again: the ? button, top right.',
    // N1 second page (new moves, 2026-12-21)
    TITLE2: 'MORE MOVES',
    CROUCH: 'Crouch: hold. Add AWAY for a low guard (block jump attacks standing)',
    DASH: 'Dash: tap toward twice (away twice: back-dash)',
    AIR: 'Air attack: light while in the air',
    THROW: 'Throw: up close, beats any guard (or light + defence)',
    BREAK: 'Break a throw: defence when grabbed',
    COMBO: 'Combo: up close, light, then special as the poke hits',
    MOTION: 'Motion: down, down-forward, forward + special (stronger); twice + super',
    PROMPT_MORE_KEYS: 'Enter: more moves',
    PROMPT_MORE_TOUCH: 'Tap: more moves',
    TWICE: 'x2',
    STRIP_MOVE: 'move', STRIP_JUMP: 'jump', STRIP_BLOCK: 'hold back: block', STRIP_LIGHT: 'light',
    STRIP_SPECIAL: 'special', STRIP_DEFENCE: 'defence', STRIP_SUPER: 'super (white bar)',
  };
  // keys that are not game actions but appear on the card (the game handles these in index.html)
  const EXTRA_KEYS = { pause: ['KeyP', 'Escape'], card: ['KeyC'], confirm: ['Enter', 'Space'] };
  // ===================== end CONTROLS CONFIG =====================

  const PRETTY = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Escape: 'Esc', Enter: 'Enter', Space: 'Space',
    Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']' };
  // standard gamepad button names by index
  const PAD_NAMES = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 12: 'D-pad up', 13: 'D-pad down', 14: 'D-pad left', 15: 'D-pad right' };
  function keyName(code) {
    if (PRETTY[code]) return PRETTY[code];
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad\d$/.test(code)) return 'Num ' + code.slice(6);
    return code;
  }
  // codes bound to an action, letters first (WASD + JKLI is the main layout)
  function codesFor(keymap, action) {
    const out = [];
    for (const c in keymap) if (keymap[c] === action) out.push(c);
    out.sort((a, b) => (/^Key/.test(b) ? 1 : 0) - (/^Key/.test(a) ? 1 : 0));
    return out;
  }

  function makeCanvas(w, h) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  function cap(g, x, y, s, label, font) {
    g.font = font; const w = Math.max(s, g.measureText(label).width + 14);
    g.fillStyle = CTRL.CAP_BG; g.strokeStyle = CTRL.CAP_EDGE; g.lineWidth = 2;
    g.beginPath(); g.roundRect ? g.roundRect(x, y - s / 2, w, s, 6) : g.rect(x, y - s / 2, w, s); g.fill(); g.stroke();
    g.fillStyle = CTRL.CAP_TEXT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x + w / 2, y + 1);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    return w;
  }
  function caps(g, x, y, s, labels, font) {
    for (let i = 0; i < labels.length; i++) {
      if (i) { g.fillStyle = CTRL.DIM; g.font = CTRL.SMALL_FONT; g.textBaseline = 'middle'; g.fillText('/', x + 3, y); g.textBaseline = 'alphabetic'; x += 14; }
      x += cap(g, x, y, s, labels[i], font) + 2;
    }
    return x;
  }

  // the rows of the card, in order. keys: function(binding set) -> list of keycap labels
  const ROWS = [
    { text: 'MOVE', keys: b => b.left.concat(b.right) },
    { text: 'JUMP', keys: b => b.up },
    { text: 'BLOCK', keys: b => b.left.concat(b.right), hold: true },
    { text: 'LIGHT', keys: b => b.light },
    { text: 'SPECIAL', keys: b => b.special },
    { text: 'DEFENCE', keys: b => b.defence },
    { text: 'SUPER', keys: b => b.sup },
  ];
  // N1: page 2 rows (note = small text after the keycaps)
  const ROWS2 = [
    { text: 'CROUCH', keys: b => b.down, hold: true },
    { text: 'DASH', keys: b => b.right, note: 'TWICE' },
    { text: 'AIR', keys: b => b.up.concat(b.light) },
    { text: 'THROW', keys: b => b.throw },
    { text: 'BREAK', keys: b => b.defence },
    { text: 'COMBO', keys: b => b.light.concat(b.special) },
    { text: 'MOTION', keys: b => b.down.concat(b.right, b.special) },
  ];
  const ACTIONS = ['left', 'right', 'up', 'down', 'light', 'special', 'defence', 'sup', 'throw'];

  // binding sets: action -> keycap labels
  function keyBindings(keymap) {
    const b = {};
    for (const a of ACTIONS) b[a] = codesFor(keymap, a).map(keyName);
    return b;
  }
  function touchBindings(buttons) {
    const b = {};
    for (const a of ACTIONS) b[a] = [];
    for (const t of buttons) if (b[t.k]) b[t.k].push(t.label);
    return b;
  }
  function fill(s, map) { return s.replace(/\{(\w+)\}/g, (m, k) => map[k] || m); }

  // opts: { keymap, keymap2 (optional, local P2), pad (optional, action -> gamepad button indices), touchButtons [{k, label}], touch (bool), onHelp }
  function createControls(opts) {
    const W = 960, H = 540;
    const sets = [];
    if (opts.touch) sets.push({ head: CTRL_TEXT.HEAD_TOUCH, b: touchBindings(opts.touchButtons || []) });
    else {
      sets.push({ head: opts.keymap2 ? CTRL_TEXT.HEAD_P1 : CTRL_TEXT.HEAD_KEYS, b: keyBindings(opts.keymap) });
      if (opts.keymap2) sets.push({ head: CTRL_TEXT.HEAD_P2, b: keyBindings(opts.keymap2) });
    }
    const superKey = sets[0].b.sup[0] || '?';
    const subs = { super: superKey, pause: EXTRA_KEYS.pause.map(keyName).join(' or '), card: keyName(EXTRA_KEYS.card[0]) };
    // every string the card shows, kept for the instruction audit
    const shown = [];

    // ---- card, built once ----
    const card = makeCanvas(W, H), g = card.getContext('2d');
    g.fillStyle = CTRL.BG; g.fillRect(0, 0, W, H);
    g.strokeStyle = CTRL.EDGE; g.lineWidth = 3; g.strokeRect(14, 14, W - 28, H - 28);
    g.fillStyle = CTRL.TEXT; g.font = CTRL.TITLE_FONT; g.textAlign = 'center'; g.fillText(CTRL_TEXT.TITLE, W / 2, 66); g.textAlign = 'left';
    shown.push(CTRL_TEXT.TITLE);
    // rows: one keycap column per binding set, then the text
    const colW = sets.length > 1 ? 215 : 230, x0 = 40, textX = x0 + colW * sets.length + 6;
    g.font = CTRL.HEAD_FONT; g.fillStyle = CTRL.GOLD;
    sets.forEach((s, i) => { g.fillText(s.head, x0 + i * colW, 108); shown.push(s.head); });
    ROWS.forEach((r, ri) => {
      const y = CTRL.ROW_Y0 + ri * CTRL.ROW_STEP;
      sets.forEach((s, i) => {
        const labels = r.keys(s.b);
        let x = caps(g, x0 + i * colW, y, CTRL.CAP, labels, CTRL.CAP_FONT);
        shown.push(r.text + '#' + i + ':' + labels.join('|'));
        if (r.hold) { g.fillStyle = CTRL.DIM; g.font = CTRL.SMALL_FONT; g.textBaseline = 'middle'; g.fillText('hold', x + 2, y); g.textBaseline = 'alphabetic'; }
      });
      g.fillStyle = CTRL.TEXT; g.font = CTRL.ROW_FONT; g.textBaseline = 'middle';
      g.fillText(CTRL_TEXT[r.text], textX + (sets.length > 1 ? 0 : 0), y); g.textBaseline = 'alphabetic';
      shown.push(CTRL_TEXT[r.text]);
    });
    // meter panel (right side, or under the rows when there are two key columns)
    const px = sets.length > 1 ? 40 : 620, py = sets.length > 1 ? 440 : 112, pw = sets.length > 1 ? 880 : 300;
    if (sets.length === 1) {
      g.fillStyle = CTRL.PANEL; g.fillRect(px - 14, py - 6, pw + 4, 300);
      g.fillStyle = CTRL.GOLD; g.font = CTRL.HEAD_FONT; g.fillText(CTRL_TEXT.HEAD_METER, px, py + 18); shown.push(CTRL_TEXT.HEAD_METER);
      // picture: health bar, filling meter, white ready meter
      const bx = px, bw = 220;
      g.fillStyle = '#333'; g.fillRect(bx, py + 40, bw, 14); g.fillStyle = CTRL.HP_COL; g.fillRect(bx, py + 40, bw * 0.7, 14);
      g.fillStyle = '#333'; g.fillRect(bx, py + 58, bw, 8); g.fillStyle = CTRL.METER_COL; g.fillRect(bx, py + 58, bw * 0.45, 8);
      g.fillStyle = '#333'; g.fillRect(bx, py + 84, bw, 14); g.fillStyle = CTRL.HP_COL; g.fillRect(bx, py + 84, bw * 0.55, 14);
      g.fillStyle = CTRL.READY_COL; g.fillRect(bx, py + 102, bw, 8);
      g.fillStyle = CTRL.DIM; g.font = CTRL.SMALL_FONT; g.fillText('filling', bx + bw + 8, py + 66); g.fillText('ready', bx + bw + 8, py + 110);
      g.fillStyle = CTRL.TEXT; g.font = CTRL.ROW_FONT;
      const lines = [CTRL_TEXT.METER_1, CTRL_TEXT.METER_2, fill(CTRL_TEXT.METER_3, subs)];
      let ly = py + 146;
      for (const l of lines) { ly = wrap(g, l, px, ly, pw - 16, 22) + 8; shown.push(l); }
    }
    else {
      g.fillStyle = CTRL.TEXT; g.font = CTRL.ROW_FONT;
      g.fillText(CTRL_TEXT.METER_SHORT, 40, CTRL.ROW_Y0 + ROWS.length * CTRL.ROW_STEP + 28); shown.push(CTRL_TEXT.METER_SHORT);
    }
    // gamepad line, when the game passes its pad mapping (action -> button indices)
    if (opts.pad && !opts.touch) {
      const pm = {}; for (const a of ACTIONS) pm[a] = (opts.pad[a] || []).map(i => PAD_NAMES[i] || ('button ' + i)).join(' or ');
      const padLine = fill(CTRL_TEXT.PAD_LINE, pm);
      g.fillStyle = CTRL.DIM; g.font = CTRL.SMALL_FONT; wrap(g, padLine, 40, CTRL.ROW_Y0 + ROWS.length * CTRL.ROW_STEP + 52, 720, 18); shown.push(padLine);
    }
    // pause line: keys on keyboard, the '?' button on touch
    {
      g.fillStyle = CTRL.DIM; g.font = CTRL.SMALL_FONT;
      const pauseLine = opts.touch ? CTRL_TEXT.PAUSE_TOUCH : fill(CTRL_TEXT.PAUSE, subs);
      g.fillText(pauseLine, 40, CTRL.ROW_Y0 + ROWS.length * CTRL.ROW_STEP + (sets.length > 1 ? -2 : 4)); shown.push(pauseLine);
    }
    const prompt = opts.touch ? CTRL_TEXT.PROMPT_TOUCH : CTRL_TEXT.PROMPT_KEYS;
    shown.push(prompt);
    // ---- N1 page 2 (new moves), built once, same columns as page 1 ----
    const card2 = makeCanvas(W, H), g2 = card2.getContext('2d');
    g2.fillStyle = CTRL.BG; g2.fillRect(0, 0, W, H);
    g2.strokeStyle = CTRL.EDGE; g2.lineWidth = 3; g2.strokeRect(14, 14, W - 28, H - 28);
    g2.fillStyle = CTRL.TEXT; g2.font = CTRL.TITLE_FONT; g2.textAlign = 'center'; g2.fillText(CTRL_TEXT.TITLE2, W / 2, 66); g2.textAlign = 'left';
    shown.push(CTRL_TEXT.TITLE2);
    g2.font = CTRL.HEAD_FONT; g2.fillStyle = CTRL.GOLD;
    sets.forEach((s, i) => g2.fillText(s.head, x0 + i * colW, 108));
    ROWS2.forEach((r, ri) => {
      const y = CTRL.ROW_Y0 + ri * CTRL.ROW_STEP;
      sets.forEach((s, i) => {
        const labels = r.keys(s.b).filter(Boolean);
        const x = caps(g2, x0 + i * colW, y, CTRL.CAP, labels, CTRL.CAP_FONT);
        shown.push(r.text + '#' + i + ':' + labels.join('|'));
        const note = r.hold ? 'hold' : r.note ? CTRL_TEXT[r.note] : '';
        if (note) { g2.fillStyle = CTRL.DIM; g2.font = CTRL.SMALL_FONT; g2.textBaseline = 'middle'; g2.fillText(note, x + 2, y); g2.textBaseline = 'alphabetic'; }
      });
      g2.fillStyle = CTRL.TEXT; g2.font = CTRL.ROW_FONT; g2.textBaseline = 'middle';
      wrap(g2, CTRL_TEXT[r.text], textX, y - (g2.measureText(CTRL_TEXT[r.text]).width > W - 40 - textX ? 9 : 0), W - 40 - textX, 18); g2.textBaseline = 'alphabetic';
      shown.push(CTRL_TEXT[r.text]);
    });
    const promptMore = opts.touch ? CTRL_TEXT.PROMPT_MORE_TOUCH : CTRL_TEXT.PROMPT_MORE_KEYS;
    shown.push(promptMore);

    // ---- hint strip, built once (first binding set, first key per action) ----
    const strip = makeCanvas(W, 30), s2 = strip.getContext('2d'), b0 = sets[0].b;
    s2.fillStyle = CTRL.STRIP_BG; s2.fillRect(0, 0, W, 30);
    const items = [
      [[b0.left[0], b0.right[0]], CTRL_TEXT.STRIP_MOVE], [[b0.up[0]], CTRL_TEXT.STRIP_JUMP], [[], CTRL_TEXT.STRIP_BLOCK],
      [[b0.light[0]], CTRL_TEXT.STRIP_LIGHT], [[b0.special[0]], CTRL_TEXT.STRIP_SPECIAL],
      [[b0.defence[0]], CTRL_TEXT.STRIP_DEFENCE], [[b0.sup[0]], CTRL_TEXT.STRIP_SUPER],
    ];
    // measure, then centre
    let total = 0;
    s2.font = CTRL.STRIP_FONT;
    for (const it of items) total += it[0].length * (CTRL.STRIP_CAP + 4) + s2.measureText(it[1]).width + 22;
    let sx = Math.max(8, (W - total) / 2);
    for (const it of items) {
      for (const k of it[0]) sx += cap(s2, sx, 15, CTRL.STRIP_CAP, k || '?', CTRL.STRIP_CAP_FONT) + 4;
      s2.fillStyle = CTRL.TEXT; s2.font = CTRL.STRIP_FONT; s2.textBaseline = 'middle'; s2.fillText(it[1], sx + 2, 16); s2.textBaseline = 'alphabetic';
      sx += s2.measureText(it[1]).width + 22;
    }

    const st = { open: false, t: 0, hintA: 0, page: 0, card, card2, strip, shown, sets, helpBtn: null };
    // touch: a '?' button (pauses and opens this card), since phones have no pause key. Made once; the game passes onHelp.
    if (opts.touch && typeof document !== 'undefined') {
      const h = document.createElement('button');
      h.textContent = CTRL_TEXT.HELP_BTN; h.setAttribute('aria-label', CTRL_TEXT.HELP_LABEL);
      h.style.cssText = 'position:fixed;top:8px;right:8px;width:' + CTRL.HELP_PX + 'px;height:' + CTRL.HELP_PX +
        'px;border-radius:50%;border:2px solid ' + CTRL.EDGE + ';background:#000a;color:#fff;font:bold 22px system-ui;z-index:5;touch-action:none';
      h.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (opts.onHelp) opts.onHelp(); });
      document.body.appendChild(h);
      st.helpBtn = h;
    }
    st.show = function () { st.open = true; st.t = 0; st.page = 0; };
    st.step = function (dt) { if (st.open) st.t += dt; };
    // returns 'close' when the card is dismissed, 'page' when it turns to page 2 (N1 new moves), '' when the input is ignored
    st.input = function () {
      if (!st.open || st.t < CTRL.INPUT_GRACE) return '';
      if (st.page === 0) { st.page = 1; st.t = 0; return 'page'; }
      st.open = false; return 'close';
    };
    st.draw = function (cx) {
      cx.save();
      cx.drawImage(st.page ? card2 : card, 0, 0);
      cx.globalAlpha = 0.55 + 0.45 * Math.sin(st.t * 3.2);
      cx.fillStyle = CTRL.TEXT; cx.font = CTRL.PROMPT_FONT; cx.textAlign = 'right'; cx.fillText(st.page ? prompt : promptMore, W - 40, H - 34);
      cx.restore();
    };
    // hint strip: on = (fight scene and first round). Fades; nothing drawn once faded.
    st.hintStep = function (dt, on) {
      const k = dt / CTRL.STRIP_FADE;
      st.hintA = on ? Math.min(1, st.hintA + k) : Math.max(0, st.hintA - k);
    };
    st.hintDraw = function (cx) {
      if (st.hintA <= 0) return;
      cx.save(); cx.globalAlpha = st.hintA; cx.drawImage(strip, 0, CTRL.STRIP_Y - 15); cx.restore();
    };
    return st;
  }

  function wrap(g, text, x, y, maxW, lh) {
    const words = text.split(' '); let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t;
    }
    if (line) g.fillText(line, x, y);
    return y + lh;
  }

  root.ShapeControls = { CTRL, CTRL_TEXT, EXTRA_KEYS, keyName, codesFor, createControls };
})(typeof window !== 'undefined' ? window : globalThis);
