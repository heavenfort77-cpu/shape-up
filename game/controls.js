// Shape Up: controls card (after the title, before select; again from pause) and the in-fight key hint strip.
// Own file: index.html wires it in (integrator thread). Key names are read from the game's real KEYMAP and touch buttons.
// B1 2026-12-22 (leo: "allow rebind of key"): the keyboard map lives here (DEFAULT_KEYS), is saved between visits, and page 3
// of the card rebinds it. Attacks are named LP HP LK HK on screen, never by letter, so a rebind changes every prompt.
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
    ROW_Y0: 132, ROW_STEP: 40,
    // command list: first row, row step, name and note fonts (phone size: the 960 px card shrinks to about 0.75)
    CMD_Y0: 136, CMD_STEP: 70, CMD_NAME_FONT: 'bold 24px system-ui, sans-serif', CMD_NOTE_FONT: '17px system-ui, sans-serif',
    CMD_LABEL_FONT: 'bold 15px system-ui, sans-serif',
    // page 2 (more moves) row step, and the key page's first row and step (px)
    ROW_STEP2: 34, KEY_Y0: 112, KEY_STEP: 30,
    // key page: highlight of the chosen row, colour of the clash / refusal message
    SEL_BG: '#3a2f1a', MSG_COL: '#ffb36b',
    // localStorage key of the saved keyboard map (v1 = LP HP LK HK actions)
    STORE: 'shapeup.keys.v1',
    // hint strip: y of its centre line, background, fade time (s)
    STRIP_Y: 522, STRIP_BG: 'rgba(11,10,13,0.72)', STRIP_FADE: 0.6,
    // inputs ignored for this long after the card opens (so the key that opened it does not close it)
    INPUT_GRACE: 0.25,
    // the meter picture on the card: health, meter and ready colours (match the HUD)
    // touch '?' button size in px (44 px minimum touch target)
    HELP_PX: 44,
    HP_COL: '#8fe04a', METER_COL: '#4d93ff', READY_COL: '#ffd84a',
  };
  // every player-facing string; {keys} is filled from the real bindings
  const CTRL_TEXT = {
    TITLE: 'HOW TO FIGHT',
    HEAD_KEYS: 'Keyboard',
    HEAD_TOUCH: 'Touch buttons',
    MOVE: 'Walk',
    JUMP: 'Jump (add a direction to leap)',
    BLOCK: 'Block: hold AWAY from your rival',
    LP: 'LP light punch: fast poke',
    HP: 'HP heavy punch: slower, hits hard',
    LK: 'LK light kick (with down: low poke)',
    HK: 'HK heavy kick (with down: sweep, knocks down)',
    DF: 'DEF Wash Guard: paid in stage tiles, not health (well timed, it steals tiles)',
    SUPER: 'Super: the special motion twice + punch or kick (C: your list), bar READY',
    HEAD_METER: 'The Masterstroke bar',
    METER_1: 'Land hits to repaint the stage in your style.',
    METER_2: 'The bar under your health fills as you own the stage.',
    METER_3: 'When it says READY, press {super} for your super.',
    // one-line version for the two-player card
    METER_SHORT: 'Masterstroke bar: land hits to repaint the stage. When the bar under your health says READY, do your super.',
    PAUSE: 'Pause: {pause}.  See this card again: pause, then {card}.',
    PROMPT_TOUCH: 'Tap: continue',
    // the touch '?' button: pauses the fight and opens this card
    HELP_BTN: '?',
    HELP_LABEL: 'Pause and show controls',
    // gamepad line: {up} etc. are filled from the real pad mapping
    PAD_LINE: 'Gamepad: {left} / {right} walk, {up} jump, {lp} LP, {hp} HP, {lk} LK, {hk} HK, {df} DEF, {throw} throw. Skills: stick motion + an attack.',
    PAUSE_TOUCH: 'Pause and see this card again: the ? button, top right.',
    // N1 second page (new moves, 2026-12-21)
    TITLE2: 'MORE MOVES',
    CROUCH: 'Crouch: hold. Add AWAY for a low guard (block jump attacks standing)',
    DASH: 'Dash: tap toward twice (away twice: back-dash)',
    AIR: 'Air attack: any attack while in the air',
    THROW: 'Throw: LP + LK together up close (add away: throw behind)',
    BREAK: 'Break a throw: LP + LK as you are grabbed',
    LOW: 'Low poke: beats a standing guard',
    SWEEP: 'Sweep: low, knocks down',
    COMBO: 'Chain: LP, then HP as it hits, then a special (its motion + button)',
    CMDS: 'Specials and super: each painter has their own. Pause in a fight, then {card}: command list',
    // command list page (opens from pause, for the painter being played): rows, notes from the move data, prompts
    CMD_TITLE: 'COMMAND LIST',
    CMD_SPECIAL: 'Special', CMD_RISE: 'Rising special', CMD_BACK: 'Third special', CMD_DEF: 'Defence', CMD_SUPER: 'Super (bar READY)',
    CMD_WASH: 'Wash Guard',
    CMD_FACING: 'Arrows: directions with your rival on the right. Light button: quicker. Heavy button: slower, further, harder.',
    CMD_FACING_TOUCH: 'Arrows: roll your thumb on the D-pad, rival on the right. LP / LK quicker, HP / HK further and harder.',
    NOTE_proj: 'a shot', NOTE_mine: 'a mine set down ahead: it waits, then bursts', NOTE_field: 'a floor field that bites again and again',
    NOTE_grab: 'a grab: a guard cannot stop it', NOTE_counter: 'a stance: after its wind-up it catches a strike (not shots)',
    NOTE_melee: 'a strike', NOTE_LOW: 'hits low: block it crouching', NOTE_OVER: 'overhead: block it standing', NOTE_MULTI: '{n} hits',
    NOTE_LUNGE: 'lunges in', NOTE_RISEUP: 'rises: catches a jump-in', NOTE_ONFOE: 'lands where the rival stands', NOTE_FALL: 'falls from the sky',
    NOTE_WASH: 'costs stage tiles, not health; well timed, it steals tiles and',
    SOAK_reflect: 'sends a shot back', SOAK_stop: 'freezes the striker', SOAK_glance: 'knocks the striker off',
    SOAK_gild: 'gilds more tiles (but recovers slower)', SOAK_carry: 'sweeps the striker far back', SOAK_wrap: 'wraps and stuns the striker',
    SOAK_scatter: 'scatters dots onto your tiles',
    PROMPT_CMD_KEYS: 'Enter: how to fight    Esc: back',
    PROMPT_CMD_TOUCH: 'Tap: how to fight',
    PROMPT_MORE_KEYS: 'Enter: more moves',
    PROMPT_KEYS_PAGE: 'Enter: play    R: change keys',
    // key page (keyboard only)
    TITLE3: 'CHANGE KEYS',
    KEY_HELP: 'Up / Down arrows: choose.  Enter: change.  Esc: done.',
    KEY_WAIT: 'press the new key  (Esc: keep the old one)',
    KEY_NONE: '(none)',
    KEY_RESET: 'Reset all keys to default',
    KEY_DONE: 'Done',
    KEY_SWAP: '{key} was {old}: {old} now uses {prev}',
    KEY_LOST: '{key} was {old}: {old} now has no key',
    KEY_KEPT: '{key} is kept for {what}',
    KEY_SAME: '{key} is already {act}',
    KEY_RESET_DONE: 'All keys back to default',
    KEY_SAVED: 'Saved: {act} is {key}',
    KEY_UNSAVED: 'Changed, but this browser could not save it',
    PROMPT_MORE_TOUCH: 'Tap: more moves',
    TWICE: 'x2',
    STRIP_MOVE: 'move', STRIP_JUMP: 'jump', STRIP_BLOCK: 'hold back: block', STRIP_LP: 'LP', STRIP_HP: 'HP', STRIP_LK: 'LK', STRIP_HK: 'HK', STRIP_DF: 'DEF',
    STRIP_SPECIAL: 'special', STRIP_SUPER: 'super (bar READY)', STRIP_MOTION: '\u2193\u2198\u2192',
  };
  // keys that are not game actions but appear on the card (the game handles these in index.html)
  const EXTRA_KEYS = { pause: ['KeyP', 'Escape'], card: ['KeyC'], confirm: ['Enter', 'Space'] };
  // default keyboard map (leo 12-22 via coordinator: a 2x2 block under the right hand, punches over kicks, light left, heavy right;
  // throw = LP + LK = U + J; L = the painter's own defence (leo 12-22); no special key: skills are motions (leo 12-22)). Actions only: the sim, the net and the bots never see a key.
  const DEFAULT_KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyU: 'lp', KeyI: 'hp', KeyJ: 'lk', KeyK: 'hk', KeyL: 'df' };
  // keys a player cannot take: the game uses them for pause, this card, sound and menus ({what} in the refusal)
  const RESERVED = { Escape: 'pause', KeyP: 'pause', KeyC: 'this card', KeyM: 'sound', Enter: 'menus', Tab: 'the browser', F5: 'the browser' };
  // the key page lists these, in this order, with these names
  const KEY_ROWS = ['left', 'right', 'up', 'down', 'lp', 'hp', 'lk', 'hk', 'df', 'throw'];
  const ACT_NAME = { left: 'Left', right: 'Right', up: 'Jump', down: 'Crouch', lp: 'LP light punch', hp: 'HP heavy punch', lk: 'LK light kick', hk: 'HK heavy kick',
    df: 'DEF own defence', throw: 'Throw in one key (optional)' };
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
  function caps(g, x, y, s, labels, font, sep) {
    for (let i = 0; i < labels.length; i++) {
      if (i) { g.fillStyle = CTRL.DIM; g.font = CTRL.SMALL_FONT; g.textBaseline = 'middle'; g.fillText(sep || '/', x + 3, y); g.textBaseline = 'alphabetic'; x += 14; }
      x += cap(g, x, y, s, labels[i], font) + 2;
    }
    return x;
  }

  // the rows of the card, in order. keys: function(binding set) -> list of keycap labels; sep: drawn between caps ('/' = or)
  const ROWS = [
    { text: 'MOVE', keys: b => b.left.concat(b.right) },
    { text: 'JUMP', keys: b => b.up },
    { text: 'BLOCK', keys: b => b.left.concat(b.right), hold: true },
    { text: 'LP', keys: b => b.lp },
    { text: 'HP', keys: b => b.hp },
    { text: 'LK', keys: b => b.lk },
    { text: 'HK', keys: b => b.hk },
    { text: 'DF', keys: b => b.df },
    { text: 'SUPER', keys: b => [CTRL_TEXT.STRIP_MOTION + CTRL_TEXT.STRIP_MOTION, (b.lp[0] || 'LP') + '/' + (b.lk[0] || 'LK')], sep: '+' },
  ];
  // N1 + B1: page 2 rows (note = small text after the keycaps)
  const ROWS2 = [
    { text: 'CROUCH', keys: b => b.down, hold: true },
    { text: 'DASH', keys: b => b.right, note: 'TWICE' },
    { text: 'AIR', keys: b => b.up.slice(0, 1).concat(b.lp.slice(0, 1)), sep: ',' },
    // throw and break: the THROW button / throw key when there is one, else LP + LK together
    { text: 'THROW', keys: b => b.throw.length ? b.throw.slice(0, 1) : b.lp.slice(0, 1).concat(b.lk.slice(0, 1)), sep: '+' },
    { text: 'BREAK', keys: b => b.throw.length ? b.throw.slice(0, 1) : b.lp.slice(0, 1).concat(b.lk.slice(0, 1)), sep: '+' },
    { text: 'LOW', keys: b => b.down.slice(0, 1).concat(b.lk.slice(0, 1)), sep: '+' },
    { text: 'SWEEP', keys: b => b.down.slice(0, 1).concat(b.hk.slice(0, 1)), sep: '+' },
    { text: 'COMBO', keys: b => b.lp.slice(0, 1).concat(b.hp.slice(0, 1), [CTRL_TEXT.STRIP_MOTION]), sep: '>' },
    { text: 'CMDS', keys: b => [] },
  ];
  const ACTIONS = ['left', 'right', 'up', 'down', 'lp', 'hp', 'lk', 'hk', 'df', 'throw'];
  // command list rows for painter p (sim painter data), b = binding set (action -> labels). Pure: the check calls it for every painter.
  // keys: the motion (arrows), then the move's button family with the player's light / heavy keys (U/I punch, J/K kick; touch LP/HP, LK/HK)
  const MOTIONS = { special: ['\u2193', '\u2198', '\u2192'], rise: ['\u2192', '\u2193', '\u2198'], back: ['\u2193', '\u2199', '\u2190'], sup: ['\u2193', '\u2198', '\u2192', '\u2193', '\u2198', '\u2192'] };
  function moveNote(s) {
    const T = CTRL_TEXT, parts = [T['NOTE_' + s.kind] || T.NOTE_melee];
    if (s.multi) parts.push(fill(T.NOTE_MULTI, { n: String(s.multi) }));
    if (s.onFoe) parts.push(s.fall ? T.NOTE_FALL : T.NOTE_ONFOE);
    if (s.hl === 1) parts.push(T.NOTE_LOW); else if (s.hl === 2) parts.push(T.NOTE_OVER);
    if (s.lunge) parts.push(T.NOTE_LUNGE);
    return parts.join(', ');
  }
  function commandRows(p, b, touch) {
    const T = CTRL_TEXT, pk = [(b.lp[0] || 'LP') + '/' + (b.hp[0] || 'HP')], kk = [(b.lk[0] || 'LK') + '/' + (b.hk[0] || 'HK')];
    const row = (slot, label, s, note) => ({ slot, label, name: s.name, keys: MOTIONS[slot].concat('+', s.btn === 'k' ? kk : pk), note });
    const sup = p.sup && p.sup.kind ? p.sup : p.special;
    return [
      row('special', T.CMD_SPECIAL, p.special, moveNote(p.special)),
      row('rise', T.CMD_RISE, p.rise, moveNote(p.rise) + ', ' + T.NOTE_RISEUP),
      row('back', T.CMD_BACK, p.back, moveNote(p.back)),
      { slot: 'def', label: T.CMD_DEF, name: T.CMD_WASH, keys: b.df.slice(0, 1), note: T.NOTE_WASH + ' ' + T['SOAK_' + p.defence.soak] },
      row('sup', T.CMD_SUPER, p.sup, moveNote(sup)),
    ];
  }

  // ---- saved keyboard map: one object, changed in place, so the game's KEYMAP reference stays live ----
  let live = null;
  function validMap(m) {
    if (!m || typeof m !== 'object') return false;
    const has = Object.create(null);
    for (const c in m) { if (typeof c !== 'string' || RESERVED[c] || ACTIONS.indexOf(m[c]) < 0) return false; has[m[c]] = true; }
    for (const a of ACTIONS) if (a !== 'throw' && !has[a]) return false;
    return true;
  }
  function loadKeys() {
    if (live) return live;
    live = Object.create(null);
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(CTRL.STORE) || 'null'); } catch (e) { saved = null; }
    // leo 12-22: the SP action is gone; a map saved with it keeps its other keys (an action this build does not know is dropped)
    if (saved && typeof saved === 'object') for (const c in saved) if (ACTIONS.indexOf(saved[c]) < 0) delete saved[c];
    const src = validMap(saved) ? saved : DEFAULT_KEYS;
    for (const c in src) live[c] = src[c];
    return live;
  }
  function saveKeys(m) {
    try { localStorage.setItem(CTRL.STORE, JSON.stringify(m)); return true; } catch (e) { return false; }
  }
  // the super, said with the player's own keys: the motion twice + painter p's light button of its family (keyboard 'U', touch 'LP');
  // with no painter (pages 1-2) both families, 'U/J'
  function superText(keymap, touch, p) {
    const mo = CTRL_TEXT.STRIP_MOTION + CTRL_TEXT.STRIP_MOTION + '+', fam = p && p.sup ? [p.sup.btn === 'k' ? 'lk' : 'lp'] : ['lp', 'lk'];
    const m = touch ? null : keymap || loadKeys();
    return mo + fam.map(a => { const c = m && codesFor(m, a)[0]; return c ? keyName(c) : a.toUpperCase(); }).join('/');
  }
  // the throw (and its break) with the player's keys: keyboard 'U+J' (LP + LK), touch 'THROW'
  function throwText(keymap, touch) {
    if (touch) return 'THROW';
    const m = keymap || loadKeys(), lp = codesFor(m, 'lp')[0], lk = codesFor(m, 'lk')[0];
    return (lp ? keyName(lp) : 'LP') + '+' + (lk ? keyName(lk) : 'LK');
  }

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

  // opts: { keymap, pad (optional, action -> gamepad button indices), touchButtons [{k, label}], touch (bool), onHelp }
  function createControls(opts) {
    const W = 960, H = 540;
    const card = makeCanvas(W, H), card2 = makeCanvas(W, H), card3 = makeCanvas(W, H), card4 = makeCanvas(W, H), strip = makeCanvas(W, 30);
    // every string the card shows, kept for the instruction audit
    const shown = [];
    const st = { open: false, t: 0, hintA: 0, page: 0, card, card2, card3, strip, shown, sets: null, helpBtn: null,
      prompt: '', promptMore: '', sel: 0, wait: false, msg: '', keysPage: !opts.touch, cmdFor: null, shownCmd: [] };
    // draws pages 1-2 and the hint strip from the current bindings (at start and after a rebind; never per frame)
    function build() {
      shown.length = 0;
      const sets = [];
      if (opts.touch) sets.push({ head: CTRL_TEXT.HEAD_TOUCH, b: touchBindings(opts.touchButtons || []) });
      else {
        sets.push({ head: CTRL_TEXT.HEAD_KEYS, b: keyBindings(opts.keymap) });
      }
      st.sets = sets;
      const subs = { super: superText(opts.keymap, opts.touch), pause: EXTRA_KEYS.pause.map(keyName).join(' or '), card: keyName(EXTRA_KEYS.card[0]) };

      // ---- card: built once, and again only after a rebind ----
      const g = card.getContext('2d'); g.clearRect(0, 0, W, H);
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
          let x = caps(g, x0 + i * colW, y, CTRL.CAP, labels, CTRL.CAP_FONT, r.sep);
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
      st.prompt = opts.touch ? CTRL_TEXT.PROMPT_TOUCH : CTRL_TEXT.PROMPT_KEYS_PAGE;
      shown.push(st.prompt);
      // ---- N1 page 2 (new moves), built once, same columns as page 1 ----
      const subs2 = { card: opts.touch ? CTRL_TEXT.HELP_BTN : subs.card };
      const g2 = card2.getContext('2d'); g2.clearRect(0, 0, W, H);
      g2.fillStyle = CTRL.BG; g2.fillRect(0, 0, W, H);
      g2.strokeStyle = CTRL.EDGE; g2.lineWidth = 3; g2.strokeRect(14, 14, W - 28, H - 28);
      g2.fillStyle = CTRL.TEXT; g2.font = CTRL.TITLE_FONT; g2.textAlign = 'center'; g2.fillText(CTRL_TEXT.TITLE2, W / 2, 66); g2.textAlign = 'left';
      shown.push(CTRL_TEXT.TITLE2);
      g2.font = CTRL.HEAD_FONT; g2.fillStyle = CTRL.GOLD;
      sets.forEach((s, i) => g2.fillText(s.head, x0 + i * colW, 108));
      ROWS2.forEach((r, ri) => {
        const y = CTRL.ROW_Y0 + ri * CTRL.ROW_STEP2;
        sets.forEach((s, i) => {
          const labels = r.keys(s.b).filter(Boolean);
          const x = caps(g2, x0 + i * colW, y, CTRL.CAP, labels, CTRL.CAP_FONT, r.sep);
          shown.push(r.text + '#' + i + ':' + labels.join('|'));
          const note = r.hold ? 'hold' : r.note ? CTRL_TEXT[r.note] : '';
          if (note) { g2.fillStyle = CTRL.DIM; g2.font = CTRL.SMALL_FONT; g2.textBaseline = 'middle'; g2.fillText(note, x + 2, y); g2.textBaseline = 'alphabetic'; }
        });
        g2.fillStyle = CTRL.TEXT; g2.font = CTRL.ROW_FONT; g2.textBaseline = 'middle';
        const t2 = fill(CTRL_TEXT[r.text], subs2);
        wrap(g2, t2, textX, y - (g2.measureText(t2).width > W - 40 - textX ? 9 : 0), W - 40 - textX, 18); g2.textBaseline = 'alphabetic';
        shown.push(t2);
      });
      st.promptMore = opts.touch ? CTRL_TEXT.PROMPT_MORE_TOUCH : CTRL_TEXT.PROMPT_MORE_KEYS;
      shown.push(st.promptMore);

      // ---- hint strip, built once (first binding set, first key per action) ----
      const s2 = strip.getContext('2d'), b0 = sets[0].b; s2.clearRect(0, 0, W, 30);
      s2.fillStyle = CTRL.STRIP_BG; s2.fillRect(0, 0, W, 30);
      const items = [
        [[b0.left[0], b0.right[0]], CTRL_TEXT.STRIP_MOVE], [[b0.up[0]], CTRL_TEXT.STRIP_JUMP], [[], CTRL_TEXT.STRIP_BLOCK],
        [[b0.lp[0]], CTRL_TEXT.STRIP_LP], [[b0.hp[0]], CTRL_TEXT.STRIP_HP], [[b0.lk[0]], CTRL_TEXT.STRIP_LK], [[b0.hk[0]], CTRL_TEXT.STRIP_HK],
        [[b0.df[0]], CTRL_TEXT.STRIP_DF], [[CTRL_TEXT.STRIP_MOTION, b0.lp[0] + '/' + b0.lk[0]], CTRL_TEXT.STRIP_SPECIAL],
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

    }
    build();
    // ---- page 3: command list of painter p, drawn into card4 when it opens (an event, never per frame) ----
    function buildCmd(p) {
      st.cmdFor = p; st.shownCmd.length = 0;
      const k = card4.getContext('2d'), rows = commandRows(p, st.sets[0].b, !!opts.touch), sh = st.shownCmd;
      k.clearRect(0, 0, W, H); k.fillStyle = CTRL.BG; k.fillRect(0, 0, W, H);
      k.strokeStyle = CTRL.EDGE; k.lineWidth = 3; k.strokeRect(14, 14, W - 28, H - 28);
      k.fillStyle = CTRL.TEXT; k.font = CTRL.TITLE_FONT; k.textAlign = 'center'; k.fillText(CTRL_TEXT.CMD_TITLE, W / 2, 62);
      k.fillStyle = CTRL.GOLD; k.font = CTRL.HEAD_FONT; k.fillText(p.name, W / 2, 92); k.textAlign = 'left';
      sh.push(CTRL_TEXT.CMD_TITLE, p.name);
      rows.forEach((r, i) => {
        const y = CTRL.CMD_Y0 + i * CTRL.CMD_STEP;
        k.fillStyle = CTRL.DIM; k.font = CTRL.CMD_LABEL_FONT; k.fillText(r.label, 40, y - 12);
        k.fillStyle = CTRL.GOLD; k.font = CTRL.CMD_NAME_FONT; k.fillText(r.name, 40, y + 14);
        const x0 = 330; let x = x0;
        for (const l of r.keys) { if (l === '+') { k.fillStyle = CTRL.DIM; k.font = CTRL.HEAD_FONT; k.textBaseline = 'middle'; k.fillText('+', x + 2, y); k.textBaseline = 'alphabetic'; x += 18; } else x += cap(k, x, y, CTRL.CAP, l, CTRL.CAP_FONT) + 4; }
        k.fillStyle = CTRL.TEXT; k.font = CTRL.CMD_NOTE_FONT; k.fillText(r.note, 40, y + 37);
        sh.push(r.label, r.name, r.slot + ':' + r.keys.join('|'), r.note);
      });
      const foot = opts.touch ? CTRL_TEXT.CMD_FACING_TOUCH : CTRL_TEXT.CMD_FACING;
      k.fillStyle = CTRL.DIM; k.font = CTRL.SMALL_FONT; k.fillText(foot, 40, H - 54); sh.push(foot);
      st.promptCmd = opts.touch ? CTRL_TEXT.PROMPT_CMD_TOUCH : CTRL_TEXT.PROMPT_CMD_KEYS; sh.push(st.promptCmd);
    }
    // touch: a '?' button (pauses and opens this card), since phones have no pause key. Made once; the game passes onHelp.
    if (opts.touch && typeof document !== 'undefined') {
      const h = document.createElement('button');
      h.textContent = CTRL_TEXT.HELP_BTN; h.setAttribute('aria-label', CTRL_TEXT.HELP_LABEL);
      h.style.cssText = 'position:fixed;top:calc(min(56.25vw,100vh)*0.16 + 6px);right:8px;width:' + CTRL.HELP_PX + 'px;height:' + CTRL.HELP_PX +
        'px;border-radius:50%;border:2px solid ' + CTRL.EDGE + ';background:#000a;color:#fff;font:bold 22px system-ui;z-index:5;touch-action:none';
      h.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (opts.onHelp) opts.onHelp(); });
      document.body.appendChild(h);
      st.helpBtn = h;
    }
    // p (a painter, when a fight is on): open on that painter's command list; without one, on how to fight
    st.show = function (p) { st.open = true; st.t = 0; st.page = p ? 3 : 0; st.wait = false; st.msg = ''; if (p) buildCmd(p); };
    st.step = function (dt) { if (st.open) st.t += dt; };
    // a tap (touch, mouse): page 1 -> page 2 -> close. Returns 'close', 'page' or '' (ignored)
    st.input = function () {
      if (!st.open || st.t < CTRL.INPUT_GRACE) return '';
      if (st.page === 3) { st.page = 0; st.t = 0; return 'page'; }
      if (st.page === 0) { st.page = 1; st.t = 0; return 'page'; }
      st.open = false; return 'close';
    };

    // ---- page 3: change keys (keyboard only). Drawn into card3 on each key event, never per frame ----
    const KEY_ITEMS = KEY_ROWS.length + 2;
    function act(c) { return opts.keymap[c]; }
    function buildKeys() {
      const k = card3.getContext('2d'), m = opts.keymap;
      k.clearRect(0, 0, W, H);
      k.fillStyle = CTRL.BG; k.fillRect(0, 0, W, H);
      k.strokeStyle = CTRL.EDGE; k.lineWidth = 3; k.strokeRect(14, 14, W - 28, H - 28);
      k.fillStyle = CTRL.TEXT; k.font = CTRL.TITLE_FONT; k.textAlign = 'center'; k.fillText(CTRL_TEXT.TITLE3, W / 2, 66);
      k.font = CTRL.SMALL_FONT; k.fillStyle = CTRL.DIM; k.fillText(CTRL_TEXT.KEY_HELP, W / 2, 90); k.textAlign = 'left';
      for (let i = 0; i < KEY_ITEMS; i++) {
        const y = CTRL.KEY_Y0 + i * CTRL.KEY_STEP;
        if (i === st.sel) { k.fillStyle = CTRL.SEL_BG; k.fillRect(150, y - CTRL.KEY_STEP / 2 + 1, 660, CTRL.KEY_STEP - 2); }
        k.fillStyle = CTRL.TEXT; k.font = CTRL.ROW_FONT; k.textBaseline = 'middle';
        if (i < KEY_ROWS.length) {
          const a = KEY_ROWS[i];
          k.fillText(ACT_NAME[a], 170, y);
          if (st.wait && i === st.sel) { k.fillStyle = CTRL.GOLD; k.fillText(CTRL_TEXT.KEY_WAIT, 430, y); }
          else { const c = codesFor(m, a); if (c.length) caps(k, 430, y, 26, c.map(keyName), CTRL.CAP_FONT); else { k.fillStyle = CTRL.DIM; k.fillText(CTRL_TEXT.KEY_NONE, 430, y); } }
        } else k.fillText(i === KEY_ROWS.length ? CTRL_TEXT.KEY_RESET : CTRL_TEXT.KEY_DONE, 170, y);
        k.textBaseline = 'alphabetic';
      }
      if (st.msg) { k.fillStyle = CTRL.MSG_COL; k.font = CTRL.HEAD_FONT; k.textAlign = 'center'; k.fillText(st.msg, W / 2, H - 34); k.textAlign = 'left'; }
    }
    function changed(msg) {
      st.msg = saveKeys(opts.keymap) ? msg : CTRL_TEXT.KEY_UNSAVED;
      build(); buildKeys(); if (st.cmdFor) buildCmd(st.cmdFor);
      if (opts.onKeys) opts.onKeys();
    }
    // bind code to action a: it replaces a's first key; a key that belonged to another action swaps over (a clear answer, never two actions on one key)
    function bind(a, code) {
      const m = opts.keymap, prev = m[code];
      if (RESERVED[code]) { st.msg = fill(CTRL_TEXT.KEY_KEPT, { key: keyName(code), what: RESERVED[code] }); return; }
      if (prev === a) { st.msg = fill(CTRL_TEXT.KEY_SAME, { key: keyName(code), act: ACT_NAME[a] }); return; }
      const old = codesFor(m, a)[0];
      if (old) delete m[old];
      m[code] = a;
      if (!prev) { changed(fill(CTRL_TEXT.KEY_SAVED, { act: ACT_NAME[a], key: keyName(code) })); return; }
      if (old) m[old] = prev;
      changed(fill(old ? CTRL_TEXT.KEY_SWAP : CTRL_TEXT.KEY_LOST, { key: keyName(code), old: ACT_NAME[prev], prev: old ? keyName(old) : '' }));
    }
    function resetKeys() {
      const m = opts.keymap;
      for (const c in m) delete m[c];
      for (const c in DEFAULT_KEYS) m[c] = DEFAULT_KEYS[c];
      changed(CTRL_TEXT.KEY_RESET_DONE);
    }
    // a key press while the card is up. Returns 'close', 'page' or ''
    st.key = function (code) {
      if (!st.open) return '';
      if (st.page === 2) {
        if (st.wait) { st.wait = false; if (code !== 'Escape') bind(KEY_ROWS[st.sel], code); else st.msg = ''; buildKeys(); return ''; }
        if (code === 'ArrowUp') { st.sel = (st.sel + KEY_ITEMS - 1) % KEY_ITEMS; st.msg = ''; buildKeys(); return ''; }
        if (code === 'ArrowDown') { st.sel = (st.sel + 1) % KEY_ITEMS; st.msg = ''; buildKeys(); return ''; }
        if (code === 'Enter' || code === 'Space') {
          if (st.sel < KEY_ROWS.length) { st.wait = true; st.msg = ''; buildKeys(); return ''; }
          if (st.sel === KEY_ROWS.length) { resetKeys(); return ''; }
          st.open = false; return 'close';
        }
        if (code === 'Escape' || code === 'KeyC') { st.open = false; return 'close'; }
        return '';
      }
      if (st.t < CTRL.INPUT_GRACE) return '';
      if (code === 'Escape' || code === 'KeyC') { st.open = false; return 'close'; }
      // the key page opens only on its own key, so a returning player mashing Enter goes straight to play (flow-check 12-22)
      if (st.page === 1 && st.keysPage && code === 'KeyR') { st.page = 2; st.t = 0; st.sel = 0; st.wait = false; st.msg = ''; buildKeys(); return 'page'; }
      if (code !== 'Enter' && code !== 'Space') return '';
      if (st.page === 3) { st.page = 0; st.t = 0; return 'page'; }
      if (st.page === 0) { st.page = 1; st.t = 0; return 'page'; }
      st.open = false; return 'close';
    };
    st.draw = function (cx) {
      cx.save();
      cx.drawImage(st.page === 3 ? card4 : st.page === 2 ? card3 : st.page ? card2 : card, 0, 0);
      if (st.page !== 2) {
        cx.globalAlpha = 0.55 + 0.45 * Math.sin(st.t * 3.2);
        cx.fillStyle = CTRL.TEXT; cx.font = CTRL.PROMPT_FONT; cx.textAlign = 'right'; cx.fillText(st.page === 3 ? st.promptCmd : st.page ? st.prompt : st.promptMore, W - 40, H - 34);
      }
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

  root.ShapeControls = { CTRL, CTRL_TEXT, EXTRA_KEYS, DEFAULT_KEYS, RESERVED, ACTIONS, keyName, codesFor, keyBindings, touchBindings, commandRows, createControls, loadKeys, superText, throwText };
})(typeof window !== 'undefined' ? window : globalThis);
