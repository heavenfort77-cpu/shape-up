// Shape Up: controls card (after the title, before select; again from pause).
// Own file: index.html wires it in (integrator thread). Key names are read from the game's real KEYMAP and touch buttons.
// B1 2026-12-22 (leo: "allow rebind of key"): the keyboard map lives here (DEFAULT_KEYS), is saved between visits, and page 3
// of the card rebinds it. Attacks are named Light Punch, Heavy Punch, Light Kick, Heavy Kick on screen (never LP or HP: a player did not know them, 2026-12-30), so a rebind changes every prompt.
// The cards are drawn ONCE into offscreen canvases; per frame = drawImage + one prompt fillText.
(function (root) {
  'use strict';

  // ===================== CONTROLS CONFIG =====================
  const CTRL = {
    // card colours
    BG: '#0b0a0d', PANEL: '#17141a', EDGE: '#c9962b', TEXT: '#f4ecd8', DIM: '#a39a8a', GOLD: '#f3d98b',
    // keycap colours
    CAP_BG: '#2a2530', CAP_EDGE: '#f3d98b', CAP_TEXT: '#ffffff',
    // fonts (fixed strings, nothing built per frame)
    TITLE_FONT: '32px ' + (root.LOOK ? root.LOOK.FONT : 'system-ui'),
    HEAD_FONT: 'bold 18px system-ui, sans-serif',
    ROW_FONT: '16px system-ui, sans-serif',
    CAP_FONT: 'bold 16px system-ui, sans-serif',
    SMALL_FONT: '14px system-ui, sans-serif',
    PROMPT_FONT: '18px system-ui, sans-serif',
    // keycap size on the card (px)
    CAP: 30,
    // card rows start here and step this far (px)
    ROW_Y0: 132, ROW_STEP: 40,
    // command list on Easy: where 'or roll' and the roll start (further right when the player's keys have long names)
    CMD_OR_X: 478, CMD_ROLL_X: 536,
    // choice page: the example keys
    // text size of the upright phone's choice page: follows the narrower of width and height
    TALL_FONT: 'min(4.8vw,2.5vh)', TALL_SIDE: 'min(2.5vw,4.6vh)',
    CH_CAP: 52, CH_CAP_FONT: 'bold 24px system-ui, sans-serif',
    // specials page and Easy panel: keycap size, and how far the keys stand above the row's middle on the specials page, clear of the notes (px)
    CAP_TIGHT: 26, CMD_KEY_UP: 3,
    // command list: first row and row step of its two pages (specials, supers), name and note fonts (phone size: the 960 px card shrinks to about 0.75)
    CMD_Y0: [126, 140], CMD_STEP: [57, 80], CMD_NAME_FONT: 'bold 24px system-ui, sans-serif', CMD_NOTE_FONT: '17px system-ui, sans-serif',
    CMD_LABEL_FONT: 'bold 15px system-ui, sans-serif',
    // page 2 (more moves) row step, and the key page's first row and step (px)
    ROW_STEP2: 34, KEY_Y0: 110, KEY_STEP: 28,
    // key page: highlight of the chosen row, colour of the clash / refusal message
    SEL_BG: '#3a2f1a', MSG_COL: '#ffb36b',
    // localStorage key of the saved keyboard map (v1 = LP HP LK HK actions)
    STORE: 'shapeup.keys.v1',
    // EASY1 (leo 2026-12-22): localStorage key of the chosen controls ('easy' or 'classic'), and the page asks a new player, with neither one marked
    // (leo 2026-12-22 "player choose"). Until the answer the game behaves as Classic
    STORE_MODE: 'shapeup.controls.v1',
    // choice page: the two panels [x, y, w, h], and the colours of the damage lines (less, full)
    CH_BOX: [[40, 104, 430, 340], [490, 104, 430, 340]], CH_LESS: '#ffb36b', CH_FULL: '#8fe08a',
    // the line on the cards that shows the chosen controls; clicking or tapping it opens the choice page [x, y, w, h]
    MODE_BOX: [36, 486, 440, 34],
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
    LP: 'Light Punch: fast',
    HP: 'Heavy Punch: slower, hits hard',
    LK: 'Light Kick (with down: low kick)',
    HK: 'Heavy Kick (with down: sweep, knocks down)',
    DF: 'Wash Guard: paid in stage tiles, not health (well timed, it steals tiles)',
    SUPER: 'Super: the special motion twice + punch or kick, bar READY',
    HEAD_METER: 'The Masterstroke bar',
    METER_1: 'Land hits to repaint the stage in your style.',
    METER_2: 'The bar under your health fills as you own the stage.',
    METER_3: 'When it says READY, press {super} for your super.',
    // EASY3: {sup1} {sup} {sup3} = the player's keys, {n1} {n2} {n3} = the tiles each one costs
    METER_3_EASY: 'READY is {n2} tiles: {sup}. READY 3 is {n3} tiles: {sup3}. The small super costs {n1}: {sup1}.',
    // one-line version for the two-player card
    METER_SHORT: 'Masterstroke bar: land hits to repaint the stage. When the bar under your health says READY, do your super.',
    PAUSE: 'Pause: {pause}.  See this card again: pause, then {card}.',
    PROMPT_TOUCH: 'Tap: continue',
    // the touch '?' button: pauses the fight and opens this card
    HELP_BTN: '?',
    HELP_LABEL: 'Pause and show controls',
    // gamepad line: {up} etc. are filled from the real pad mapping
    PAD_LINE: 'Gamepad: {left} / {right} walk, {up} jump, {lp} light punch, {hp} heavy punch, {lk} light kick, {hk} heavy kick, {df} guard, {throw} throw.',
    PAUSE_TOUCH: 'Pause and see this card again: the ? button, top right.',
    // N1 second page (new moves, 2026-12-21)
    TITLE2: 'MORE MOVES',
    // EASY1: choice page. {pct} comes from the sim's EASY_DMG, so the text can never differ from the real damage
    CH_TITLE: 'CHOOSE YOUR CONTROLS',
    CH_EASY: 'EASY', CH_CLASSIC: 'CLASSIC',
    CH_EASY_SUB: 'One button for special moves', CH_CLASSIC_SUB: 'Roll two keys, then attack', CH_CLASSIC_SUB_TOUCH: 'Roll your thumb, then attack',
    // EASY2: the CPU level each choice starts with (arcade.js linkDiff)
    CH_CPU_EASY: 'The computer rival starts on Easy.', CH_CPU_CLASSIC: 'The computer rival starts on Normal.',
    CH_LESS_1: 'Specials and super do {pct}% less damage.', CH_LESS_2: 'Rolling them works too, at full damage.',
    CH_FULL_1: 'Specials and super do full damage.', CH_FULL_2: 'Training shows the roll step by step.',
    CH_PROMPT: 'Left / Right: choose    Enter: OK', CH_PROMPT_NONE: 'Press Left for Easy or Right for Classic', CH_NUDGE: 'Nothing picked yet: press Left for Easy or Right for Classic', CH_PROMPT_TOUCH: 'Tap one', CH_LATER: 'You can change this later in the menu, or in a fight: pause, C, then E.', CH_LATER_TOUCH: 'You can change this later in the menu, or on the ? card.',
    MODE_EASY: 'Easy controls: specials do {pct}% less damage', MODE_CLASSIC: 'Classic controls: full damage', MODE_KEY: 'E: change', MODE_TAP: 'Tap: change',
    CMD_EASY: 'Easy: {pct}% less damage. Roll the arrows instead for full damage.', CMD_OR: 'or roll',
    PUNCH_EASY: 'Light Punch: fast. Heavy Punch: slower, hits hard', KICK_EASY: 'Light Kick. Heavy Kick (with down: sweep, knocks down)',
    SPEC_EASY: 'Special. Add DOWN or AWAY: two more', SPEC2_EASY: 'The other special of each: hold {lk} too', SPEC2_EASY_TOUCH: 'The other special of each',
    SUPER_EASY: 'Super. Add AWAY or DOWN: a bigger one', COMBO_EASY: 'Chain: Light Punch, then Heavy Punch as it hits, then the special',
    CROUCH: 'Crouch: hold. Add AWAY for a low guard (block jump attacks standing)',
    DASH: 'Dash: tap toward twice (away twice: back-dash)',
    AIR: 'Air attack: any attack while in the air',
    THROW: 'Throw: Light Punch + Light Kick together, up close (add away: throw behind)', THROW_TOUCH: 'Throw: up close (add away: throw behind)',
    BREAK: 'Break a throw: the same, as you are grabbed',
    LOW: 'Low poke: beats a standing guard',
    SWEEP: 'Sweep: low, knocks down',
    COMBO: 'Chain: Light Punch, then Heavy Punch as it hits, then a special (its motion + button)',
    CMDS: 'Specials and super: each painter has their own. Pause in a fight, then {card}: command list',
    // command list page (opens from pause, for the painter being played): rows, notes from the move data, prompts
    CMD_TITLE: 'COMMAND LIST',
    CMD_SPECIAL: 'Special', CMD_RISE: 'Rising special', CMD_BACK: 'Third special', CMD_DEF: 'Defence',
    // MORE1: the three supers with their price in stage tiles; the two pages of the list
    CMD_SUPER1: 'Super 1: {n} tiles', CMD_SUPER: 'Super 2: {n} tiles, bar READY', CMD_SUPER3: 'Super 3: {n} tiles, bar READY 3',
    CMD_PART: ['SPECIALS', 'SUPERS AND DEFENCE'],
    CMD_WASH: 'Wash Guard',
    SIDE_R: 'right', SIDE_L: 'left',
    CMD_FACING: 'Arrows: directions with your rival on the {side}, as now. Light: quicker. Heavy: slower, further, harder.',
    CMD_FACING_TOUCH: 'Arrows: roll your thumb on the D-pad, rival on the {side}. Light: quicker. Heavy: further, harder.',
    NOTE_proj: 'a shot', NOTE_mine: 'a mine set down ahead: it waits, then bursts', NOTE_field: 'a floor field that bites again and again',
    NOTE_grab: 'a grab: a guard cannot stop it', NOTE_counter: 'a stance: after its wind-up it catches a strike (not shots)',
    NOTE_step: 'a slide through shots and past your rival', NOTE_step_back: 'a slide away from the rival', NOTE_paint: 'paints the stage under you, hits nobody',
    NOTE_AIRGRAB: 'a grab in the air: catches a jumping rival', NOTE_SHOTS: 'a stance: swallows a shot and sends it back along the floor',
    NOTE_HOP: 'hops over low attacks', NOTE_PULL: 'pulls the rival in', NOTE_ARMOR: 'walks through a light punch', NOTE_KD: 'knocks down', NOTE_AROUND: 'hits on both sides',
    NOTE_LOB: 'thrown in an arc', NOTE_TURN: 'flies back again', NOTE_WALL: 'stops shots',
    NOTE_melee: 'a strike', NOTE_LOW: 'hits low: block it crouching', NOTE_OVER: 'overhead: block it standing', NOTE_MULTI: '{n} hits',
    NOTE_LUNGE: 'lunges in', NOTE_RISEUP: 'rises: catches a jump-in', NOTE_ONFOE: 'lands where the rival stands', NOTE_FALL: 'falls from the sky',
    NOTE_WASH: 'costs stage tiles, not health; well timed, it steals tiles and',
    SOAK_reflect: 'sends a shot back', SOAK_stop: 'freezes the striker', SOAK_glance: 'knocks the striker off',
    SOAK_gild: 'gilds more tiles (but recovers slower)', SOAK_carry: 'sweeps the striker far back', SOAK_wrap: 'wraps and stuns the striker',
    SOAK_scatter: 'scatters dots onto your tiles',
    PROMPT_CMD_KEYS: ['Enter: supers    Esc: back', 'Enter: how to fight    Esc: back'],
    PROMPT_CMD_TOUCH: ['Tap: supers', 'Tap: how to fight'],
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
    // a phone's motion rows: either punch button, either kick button
    ANY_PUNCH: 'Punch', ANY_KICK: 'Kick',
    MOTION_R: '\u2193\u2198\u2192', MOTION_L: '\u2193\u2199\u2190',
  };
  // keys that are not game actions but appear on the card (the game handles these in index.html)
  const EXTRA_KEYS = { pause: ['KeyP', 'Escape'], card: ['KeyC'], confirm: ['Enter', 'Space'] };
  // leo 2026-12-23: "add in space as jump along with w": W stays the main jump key, Space is a second one
  // default keyboard map (leo 12-22 via coordinator: a 2x2 block under the right hand, punches over kicks, light left, heavy right;
  // throw = LP + LK = U + J; L = the painter's own defence (leo 12-22); no special key: skills are motions (leo 12-22)). Actions only: the sim, the net and the bots never see a key.
  const DEFAULT_KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', Space: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyU: 'lp', KeyI: 'hp', KeyJ: 'lk', KeyK: 'hk', KeyL: 'df', KeyO: 'ez' };
  // keys a player cannot take: the game uses them for pause, this card, sound and menus ({what} in the refusal)
  const RESERVED = { Escape: 'pause', KeyP: 'pause', KeyC: 'this card', KeyM: 'sound', Enter: 'menus', Tab: 'the browser', F5: 'the browser' };
  // EASY1: keys tried for the Easy button when a map saved before it existed is loaded (the first free one)
  const EASY_KEYS = ['KeyO', 'KeyY', 'KeyH', 'KeyN', 'KeyB', 'KeyG'];
  // the key page lists these, in this order, with these names
  const KEY_ROWS = ['left', 'right', 'up', 'down', 'lp', 'hp', 'lk', 'hk', 'df', 'throw', 'ez'];
  const ACT_NAME = { left: 'Left', right: 'Right', up: 'Jump', down: 'Crouch', lp: 'Light Punch', hp: 'Heavy Punch', lk: 'Light Kick', hk: 'Heavy Kick',
    df: 'Wash Guard', throw: 'Throw in one key (optional)', ez: 'Special button (Easy only)' };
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
  // codes bound to an action: letters first (the main layout), then Space, then the rest
  const RANK = c => /^Key/.test(c) ? 0 : c === 'Space' ? 1 : 2;
  function codesFor(keymap, action) {
    const out = [];
    for (const c in keymap) if (keymap[c] === action) out.push(c);
    out.sort((a, b) => RANK(a) - RANK(b));
    return out;
  }

  // LOOK1: root.LOOK.s times the pixels on a sharp screen; every painting keeps its own units
  const X = root.LOOK ? root.LOOK.s : 1;
  function makeCanvas(w, h) {
    let c; if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(w * X, h * X); else { c = document.createElement('canvas'); c.width = w * X; c.height = h * X; }
    c.getContext('2d').scale(X, X); return c;
  }

  function cap(g, x, y, s, label, font) {
    g.font = font; const w = Math.max(s, g.measureText(label).width + 14);
    g.fillStyle = CTRL.CAP_BG; g.strokeStyle = CTRL.CAP_EDGE; g.lineWidth = 2;
    g.beginPath(); g.roundRect ? g.roundRect(x, y - s / 2, w, s, 6) : g.rect(x, y - s / 2, w, s); g.fill(); g.stroke();
    g.fillStyle = CTRL.CAP_TEXT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x + w / 2, y + 1);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    return w;
  }
  // room (optional): the row is drawn smaller when its keys are wider than that (a phone's buttons carry whole names)
  function caps(g, x, y, s, labels, font, sep, room) {
    if (room) {
      g.font = font; let w = labels.length * 2 + (labels.length - 1) * 14; for (const l of labels) w += Math.max(s, g.measureText(l).width + 14);
      if (w > room) { const z = room / w; g.save(); g.translate(x, y); g.scale(z, z); caps(g, 0, 0, s, labels, font, sep); g.restore(); return x + room; }
    }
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
    { text: 'SUPER', keys: b => [CTRL_TEXT.MOTION_R + CTRL_TEXT.MOTION_R, b.throw.length ? CTRL_TEXT.ANY_PUNCH + '/' + CTRL_TEXT.ANY_KICK : (b.lp[0] || '?') + '/' + (b.lk[0] || '?')], sep: '+' },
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
    { text: 'COMBO', keys: b => b.lp.slice(0, 1).concat(b.hp.slice(0, 1), [CTRL_TEXT.MOTION_R]), sep: '>' },
    { text: 'CMDS', keys: b => [] },
  ];
  // EASY3: page 1 on Easy, as many rows as Classic: punches and kicks share a row each, and the Easy button has three
  const ROWS_EASY = ROWS.slice(0, 3).concat([
    { text: 'PUNCH_EASY', keys: b => b.lp.slice(0, 1).concat(b.hp.slice(0, 1)) },
    { text: 'KICK_EASY', keys: b => b.lk.slice(0, 1).concat(b.hk.slice(0, 1)) },
  ], ROWS.filter(r => r.text === 'DF'), [
    { text: 'SPEC_EASY', keys: b => b.ez.slice(0, 1) },
    { text: 'SPEC2_EASY', keys: b => b.ez2 ? b.ez2.slice(0, 1) : [b.ez[0], b.lk[0]], sep: '+' },
    { text: 'SUPER_EASY', keys: b => b.ezs ? b.ezs.slice(0, 1) : [b.ez[0], b.hp[0]], sep: '+' },
  ]);
  const ACTIONS = ['left', 'right', 'up', 'down', 'lp', 'hp', 'lk', 'hk', 'df', 'throw', 'ez'];
  // command list rows for painter p (sim painter data), b = binding set (action -> labels). Pure: the check calls it for every painter.
  // keys: the motion (arrows), then the move's button family with the player's light / heavy keys (U/I punch, J/K kick; touch LP/HP, LK/HK)
  const MOTIONS = { special: ['\u2193', '\u2198', '\u2192'], rise: ['\u2192', '\u2193', '\u2198'], back: ['\u2193', '\u2199', '\u2190'], sup: ['\u2193', '\u2198', '\u2192', '\u2193', '\u2198', '\u2192'] };
  MOTIONS.special2 = MOTIONS.special; MOTIONS.rise2 = MOTIONS.rise; MOTIONS.back2 = MOTIONS.back; MOTIONS.sup1 = MOTIONS.sup; MOTIONS.sup3 = MOTIONS.back.concat(MOTIONS.back);
  function moveNote(s) {
    const T = CTRL_TEXT, parts = [s.kind === 'step' && s.dist < 0 ? T.NOTE_step_back : s.kind === 'grab' && s.air ? T.NOTE_AIRGRAB : s.kind === 'counter' && s.shots ? T.NOTE_SHOTS : T['NOTE_' + s.kind] || T.NOTE_melee];
    if (s.grav) parts.push(T.NOTE_LOB); if (s.turn) parts.push(T.NOTE_TURN);
    if (s.kind === 'mine' && s.life > 60) parts.push(T.NOTE_WALL);
    if (s.around) parts.push(T.NOTE_AROUND); if (s.armor) parts.push(T.NOTE_ARMOR);
    if (s.hop) parts.push(T.NOTE_HOP); if (s.pull) parts.push(T.NOTE_PULL); if (s.kd) parts.push(T.NOTE_KD);
    if (s.multi) parts.push(fill(T.NOTE_MULTI, { n: String(s.multi) }));
    if (s.onFoe) parts.push(s.fall ? T.NOTE_FALL : T.NOTE_ONFOE);
    if (s.hl === 1) parts.push(T.NOTE_LOW); else if (s.hl === 2) parts.push(T.NOTE_OVER);
    if (s.lunge > 0) parts.push(T.NOTE_LUNGE);
    return parts.join(', ');
  }
  // easy: the Easy button's keys come first, then the roll (the full-damage way)
  // the same motions with the rival on the left
  const MIRROR = { '\u2192': '\u2190', '\u2190': '\u2192', '\u2198': '\u2199', '\u2199': '\u2198', '\u2193': '\u2193' }, MOTIONS_L = {};
  for (const m in MOTIONS) MOTIONS_L[m] = MOTIONS[m].map(c => MIRROR[c]);
  // EASY3: every slot on the Easy button: the direction (down, away), the button, and its partner key: light kick = the other special of the pair,
  // heavy punch = a super. A phone has one button for each of the three
  function easyKeys(slot, b, face, touch) {
    const sup = /^sup/.test(slot), two = /2$/.test(slot), away = (face < 0 ? b.right : b.left)[0], d = /^rise/.test(slot) || slot === 'sup3' ? b.down[0] : /^back/.test(slot) || slot === 'sup' ? away : '';
    const k = touch ? [(sup ? b.ezs : two ? b.ez2 : b.ez)[0]] : sup ? [b.ez[0], '+', b.hp[0]] : two ? [b.ez[0], '+', b.lk[0]] : [b.ez[0]];
    return (d ? [d, '+'] : []).concat(k.map(x => x || '?'));
  }
  // face: 1 (or left out) = the rival is on the right, -1 = on the left
  function commandRows(p, b, touch, easy, face) {
    const T = CTRL_TEXT, MO = face < 0 ? MOTIONS_L : MOTIONS, pk = [touch ? T.ANY_PUNCH : (b.lp[0] || '?') + '/' + (b.hp[0] || '?')], kk = [touch ? T.ANY_KICK : (b.lk[0] || '?') + '/' + (b.hk[0] || '?')];
    // Easy: the Easy button does every one of them; the roll stands behind it
    const row = (slot, label, s, note) => ({ slot, label, name: s.name, keys: (easy ? easyKeys(slot, b, face, touch).concat('~') : []).concat(MO[slot], '+', s.btn === 'k' ? kk : pk), note });
    const C = root.ShapeSim ? root.ShapeSim.CONFIG : null, up = ', ' + T.NOTE_RISEUP, cost = (t, share) => fill(t, { n: C ? String(Math.ceil(C.TILES * share)) : '?' });
    return [
      row('special', T.CMD_SPECIAL, p.special, moveNote(p.special)),
      row('special2', T.CMD_SPECIAL, p.special2, moveNote(p.special2)),
      row('rise', T.CMD_RISE, p.rise, moveNote(p.rise) + up),
      row('rise2', T.CMD_RISE, p.rise2, moveNote(p.rise2) + (p.rise2.kind === 'melee' && !p.rise2.hop && p.rise2.y > 100 ? up : '')),
      row('back', T.CMD_BACK, p.back, moveNote(p.back)),
      row('back2', T.CMD_BACK, p.back2, moveNote(p.back2)),
      row('sup1', cost(T.CMD_SUPER1, C ? C.SUPER1_SHARE : 0), p.sup1, moveNote(p.sup1)),
      row('sup', cost(T.CMD_SUPER, C ? C.SUPER_SHARE : 0), p.sup, moveNote(p.sup)),
      row('sup3', cost(T.CMD_SUPER3, C ? C.SUPER3_SHARE : 0), p.sup3, moveNote(p.sup3)),
      { slot: 'def', label: T.CMD_DEF, name: T.CMD_WASH, keys: b.df.slice(0, 1), note: T.NOTE_WASH + ' ' + T['SOAK_' + p.defence.soak] },
    ];
  }

  // ---- saved keyboard map: one object, changed in place, so the game's KEYMAP reference stays live ----
  let live = null;
  function validMap(m) {
    if (!m || typeof m !== 'object') return false;
    const has = Object.create(null);
    for (const c in m) { if (typeof c !== 'string' || RESERVED[c] || ACTIONS.indexOf(m[c]) < 0) return false; has[m[c]] = true; }
    for (const a of ACTIONS) if (a !== 'throw' && a !== 'ez' && !has[a]) return false;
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
    // a map saved before Space jumped gets it, unless the player has already put another action on Space
    if (!live.Space) live.Space = 'up';
    if (!codesFor(live, 'ez').length) { const c = EASY_KEYS.find(k => !live[k]); if (c) live[c] = 'ez'; }
    return live;
  }
  // EASY1: the chosen controls, one object changed in place. known = the player has chosen (false: ask once)
  let mode = null;
  function loadMode() {
    if (mode) return mode;
    let v = null;
    try { v = localStorage.getItem(CTRL.STORE_MODE); } catch (e) { v = null; }
    mode = { known: v === 'easy' || v === 'classic', easy: v === 'easy' };
    return mode;
  }
  function saveMode(m) { m.known = true; try { localStorage.setItem(CTRL.STORE_MODE, m.easy ? 'easy' : 'classic'); } catch (e) { return false; } return true; }
  function saveKeys(m) {
    try { localStorage.setItem(CTRL.STORE, JSON.stringify(m)); return true; } catch (e) { return false; }
  }
  // the super, said with the player's own keys: the motion twice + painter p's light button of its family (keyboard 'U', touch 'Punch');
  // with no painter (pages 1-2) both families, 'U/J'
  // which = 'sup3': the biggest super (its motion is the third special's, twice); 'sup1' (Easy only) the small one. b, face: Easy only, the labels and the side
  function superText(keymap, touch, p, easy, which, b, face) {
    if (easy) return easyKeys(which || 'sup', b || keyBindings(keymap || loadKeys()), face, touch).join('');
    const big = which === 'sup3', one = big ? CTRL_TEXT.MOTION_L : CTRL_TEXT.MOTION_R, mo = one + one + '+', sp = p && (big ? p.sup3 : p.sup), fam = sp ? [sp.btn === 'k' ? 'lk' : 'lp'] : ['lp', 'lk'];
    const m = touch ? null : keymap || loadKeys();
    return mo + fam.map(a => { const c = m && codesFor(m, a)[0]; return c ? keyName(c) : m ? '?' : a[1] === 'k' ? CTRL_TEXT.ANY_KICK : CTRL_TEXT.ANY_PUNCH; }).join('/');
  }
  // the throw (and its break) with the player's keys: keyboard 'U+J' (LP + LK), touch 'Throw'
  function throwText(keymap, touch) {
    if (touch) return 'Throw';
    const m = keymap || loadKeys(), lp = codesFor(m, 'lp')[0], lk = codesFor(m, 'lk')[0];
    return (lp ? keyName(lp) : '?') + '+' + (lk ? keyName(lk) : '?');
  }

  // binding sets: action -> keycap labels
  function keyBindings(keymap) {
    const b = {};
    for (const a of ACTIONS) b[a] = codesFor(keymap, a).map(keyName);
    return b;
  }
  function touchBindings(buttons) {
    const b = {};
    // ez2, ezs: a phone's own buttons for O + light kick and O + heavy punch (EASY3)
    for (const a of ACTIONS) b[a] = []; b.ez2 = []; b.ezs = [];
    for (const t of buttons) if (b[t.k]) b[t.k].push(t.label);
    return b;
  }
  function fill(s, map) { return s.replace(/\{(\w+)\}/g, (m, k) => map[k] || m); }

  // opts: { keymap, pad (optional, action -> gamepad button indices), touchButtons [{k, label}], touch (bool), onHelp }
  function createControls(opts) {
    const W = 960, H = 540;
    const card = makeCanvas(W, H), card2 = makeCanvas(W, H), card3 = makeCanvas(W, H), card4 = makeCanvas(W, H), card5 = makeCanvas(W, H);
    // every string the card shows, kept for the instruction audit
    const shown = [];
    const st = { open: false, t: 0, page: 0, card, card2, card3, shown, sets: null, helpBtn: null,
      prompt: '', promptMore: '', sel: 0, wait: false, msg: '', face: 1, keysPage: !opts.touch, cmdFor: null, part: 0, shownCmd: [] };
    // draws pages 1-2 from the current bindings (at start and after a rebind; never per frame)
    function build() {
      shown.length = 0;
      const sets = [];
      if (opts.touch) sets.push({ head: CTRL_TEXT.HEAD_TOUCH, b: touchBindings(opts.touchButtons || []) });
      else {
        sets.push({ head: CTRL_TEXT.HEAD_KEYS, b: keyBindings(opts.keymap) });
      }
      st.sets = sets;
      const easy = !!(opts.mode && opts.mode.easy);
      const C = root.ShapeSim ? root.ShapeSim.CONFIG : null, B0 = sets[0].b, sup = w => superText(opts.keymap, opts.touch, null, easy, w, B0, 1), tl = s => C ? String(Math.ceil(C.TILES * C[s])) : '?';
      const subs = { super: sup('sup'), sup1: sup('sup1'), sup: sup('sup'), sup3: sup('sup3'), n1: tl('SUPER1_SHARE'), n2: tl('SUPER_SHARE'), n3: tl('SUPER3_SHARE'), lk: B0.lk[0] || '?', pause: EXTRA_KEYS.pause.map(keyName).join(' or '), card: keyName(EXTRA_KEYS.card[0]) };
      st.subs = subs;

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
      (easy ? ROWS_EASY : ROWS).forEach((r, ri) => {
        const y = CTRL.ROW_Y0 + ri * CTRL.ROW_STEP;
        sets.forEach((s, i) => {
          const labels = r.keys(s.b);
          let x = caps(g, x0 + i * colW, y, CTRL.CAP, labels, CTRL.CAP_FONT, r.sep, colW - 12);
          shown.push(r.text + '#' + i + ':' + labels.join('|'));
          if (r.hold) { g.fillStyle = CTRL.DIM; g.font = CTRL.SMALL_FONT; g.textBaseline = 'middle'; g.fillText('hold', x + 2, y); g.textBaseline = 'alphabetic'; }
        });
        g.fillStyle = CTRL.TEXT; g.font = CTRL.ROW_FONT; g.textBaseline = 'middle';
        const t1 = fill(CTRL_TEXT[opts.touch && r.text === 'SPEC2_EASY' ? 'SPEC2_EASY_TOUCH' : r.text], subs);
        // the meter panel starts at x 606: a longer line wraps instead of running under it
        const room = sets.length > 1 ? 640 : 322; wrap(g, t1, textX, y - (g.measureText(t1).width > room ? 9 : 0), room, 18); g.textBaseline = 'alphabetic';
        shown.push(t1);
      });
      // meter panel (right side, or under the rows when there are two key columns)
      const px = sets.length > 1 ? 40 : 620, py = sets.length > 1 ? 440 : 112, pw = sets.length > 1 ? 880 : 300;
      if (sets.length === 1) {
        g.fillStyle = CTRL.PANEL; g.fillRect(px - 14, py - 6, pw + 4, 318);
        g.fillStyle = CTRL.GOLD; g.font = CTRL.HEAD_FONT; g.fillText(CTRL_TEXT.HEAD_METER, px, py + 18); shown.push(CTRL_TEXT.HEAD_METER);
        // picture: health bar, filling meter, white ready meter
        const bx = px, bw = 220;
        g.fillStyle = '#333'; g.fillRect(bx, py + 40, bw, 14); g.fillStyle = CTRL.HP_COL; g.fillRect(bx, py + 40, bw * 0.7, 14);
        g.fillStyle = '#333'; g.fillRect(bx, py + 58, bw, 8); g.fillStyle = CTRL.METER_COL; g.fillRect(bx, py + 58, bw * 0.45, 8);
        g.fillStyle = '#333'; g.fillRect(bx, py + 84, bw, 14); g.fillStyle = CTRL.HP_COL; g.fillRect(bx, py + 84, bw * 0.55, 14);
        g.fillStyle = CTRL.READY_COL; g.fillRect(bx, py + 102, bw, 8);
        g.fillStyle = CTRL.DIM; g.font = CTRL.SMALL_FONT; g.fillText('filling', bx + bw + 8, py + 66); g.fillText('ready', bx + bw + 8, py + 110);
        g.fillStyle = CTRL.TEXT; g.font = CTRL.ROW_FONT;
        const lines = [CTRL_TEXT.METER_1, CTRL_TEXT.METER_2, fill(easy ? CTRL_TEXT.METER_3_EASY : CTRL_TEXT.METER_3, subs)];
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
        g.fillText(pauseLine, 40, CTRL.ROW_Y0 + ROWS.length * CTRL.ROW_STEP + (sets.length > 1 ? -2 : opts.mode ? -11 : 4)); shown.push(pauseLine);
      }
      st.prompt = opts.touch ? CTRL_TEXT.PROMPT_TOUCH : CTRL_TEXT.PROMPT_KEYS_PAGE;
      shown.push(st.prompt);
      // ---- N1 page 2 (new moves), built once, same columns as page 1 ----
      const subs2 = { card: opts.touch ? CTRL_TEXT.HELP_BTN : subs.card };
      const g2 = card2.getContext('2d'); g2.clearRect(0, 0, W, H);
      g2.fillStyle = CTRL.BG; g2.fillRect(0, 0, W, H);
      g2.strokeStyle = CTRL.EDGE; g2.lineWidth = 3; g2.strokeRect(14, 14, W - 28, H - 28);
      g2.fillStyle = CTRL.TEXT; g2.font = CTRL.TITLE_FONT; g2.textAlign = 'center'; g2.fillText(CTRL_TEXT.TITLE2, W / 2, 66); g2.textAlign = 'left';
      shown.push(CTRL_TEXT.TITLE2); const pr1 = [], pr2 = []; st.rows = [pr1, pr2];
      g2.font = CTRL.HEAD_FONT; g2.fillStyle = CTRL.GOLD;
      sets.forEach((s, i) => g2.fillText(s.head, x0 + i * colW, 108));
      ROWS2.forEach((r, ri) => {
        const y = CTRL.ROW_Y0 + ri * CTRL.ROW_STEP2;
        sets.forEach((s, i) => {
          const labels = r.keys(s.b).filter(Boolean);
          if (easy && r.text === 'COMBO') labels[labels.length - 1] = s.b.ez[0] || '?';
          const x = caps(g2, x0 + i * colW, y, CTRL.CAP, labels, CTRL.CAP_FONT, r.sep, colW - 12);
          shown.push(r.text + '#' + i + ':' + labels.join('|'));
          const note = r.hold ? 'hold' : r.note ? CTRL_TEXT[r.note] : '';
          if (note) { g2.fillStyle = CTRL.DIM; g2.font = CTRL.SMALL_FONT; g2.textBaseline = 'middle'; g2.fillText(note, x + 2, y); g2.textBaseline = 'alphabetic'; }
        });
        g2.fillStyle = CTRL.TEXT; g2.font = CTRL.ROW_FONT; g2.textBaseline = 'middle';
        const t2 = fill(CTRL_TEXT[easy && r.text === 'COMBO' ? 'COMBO_EASY' : opts.touch && r.text === 'THROW' ? 'THROW_TOUCH' : r.text], subs2);
        wrap(g2, t2, textX, y - (g2.measureText(t2).width > W - 40 - textX ? 9 : 0), W - 40 - textX, 18); g2.textBaseline = 'alphabetic';
        shown.push(t2); pr2.push({ keys: r.keys(sets[0].b).filter(Boolean).map((c, i, L) => easy && r.text === 'COMBO' && i === L.length - 1 ? sets[0].b.ez[0] || '?' : c), sep: r.sep, text: t2 });
      });
      st.promptMore = opts.touch ? CTRL_TEXT.PROMPT_MORE_TOUCH : CTRL_TEXT.PROMPT_MORE_KEYS;
      shown.push(st.promptMore);

      (easy ? ROWS_EASY : ROWS).forEach(r => pr1.push({ keys: r.keys(sets[0].b), sep: r.sep, text: fill(CTRL_TEXT[opts.touch && r.text === 'SPEC2_EASY' ? 'SPEC2_EASY_TOUCH' : r.text], subs) }));
      if (opts.mode) { modeLine(g); modeLine(g2); buildChoice(); }

    }
    // EASY1: the chosen controls, with what they cost, on every card (bottom left)
    function pct(t) { return fill(t, { pct: String(opts.easyLess) }); }
    function modeLine(k) {
      const B = CTRL.MODE_BOX, e = opts.mode.easy, t = pct(e ? CTRL_TEXT.MODE_EASY : CTRL_TEXT.MODE_CLASSIC), c = opts.touch ? CTRL_TEXT.MODE_TAP : CTRL_TEXT.MODE_KEY;
      k.fillStyle = CTRL.BG; k.fillRect(B[0] - 2, B[1] - 2, B[2] + 4, B[3] + 4);
      k.strokeStyle = CTRL.EDGE; k.lineWidth = 1; k.strokeRect(B[0], B[1], B[2], B[3]);
      k.textBaseline = 'middle'; k.textAlign = 'left'; k.font = CTRL.SMALL_FONT; k.fillStyle = e ? CTRL.CH_LESS : CTRL.CH_FULL; k.fillText(t, B[0] + 10, B[1] + B[3] / 2 + 1);
      k.textAlign = 'right'; k.fillStyle = CTRL.GOLD; k.fillText(c, B[0] + B[2] - 10, B[1] + B[3] / 2 + 1); k.textAlign = 'left'; k.textBaseline = 'alphabetic';
    }
    // TALL1 (coordinator 2026-12-30): on an upright phone the 16:9 card is a tiny strip, so the choice is two big page buttons over the whole screen.
    // CSS alone picks upright or sideways; the page is written only when the choice opens, changes or closes
    let tall = null, tallB = [];
    function buildTall() {
      const T = CTRL_TEXT, C = CTRL, css = document.createElement('style'), mk = (tag, cls, up, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text || ''; up.appendChild(e); return e; };
      css.textContent = `#tall{display:none;position:fixed;inset:0;z-index:8;box-sizing:border-box;padding:max(1em,env(safe-area-inset-top)) 1em max(1em,env(safe-area-inset-bottom));flex-direction:column;gap:.9em;background:${C.BG};color:${C.TEXT};font:600 ${C.TALL_FONT} system-ui,sans-serif;text-align:center;touch-action:none}` +
        `@media (orientation:portrait){#tall.on{display:flex}}@media (orientation:landscape){body.ph #tall.on{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto 1fr auto;font-size:${C.TALL_SIDE}}#tall .th,#tall .tf{grid-column:1/3}}#tall .th{font:1.35em "Shape Display",system-ui,sans-serif}` +
        `#tall button{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.7em;padding:.6em;border:3px solid ${C.EDGE};border-radius:.8em;background:${C.PANEL};color:inherit;font:inherit;touch-action:none}#tall button.pick{border-color:${C.GOLD};background:${C.SEL_BG}}` +
        `#tall .tn{font:1.9em "Shape Display",system-ui,sans-serif;color:${C.GOLD}}#tall .tk{display:flex;align-items:center;gap:.4em}#tall kbd{font:inherit;padding:.3em .6em;border:2px solid ${C.CAP_EDGE};border-radius:.4em;background:${C.CAP_BG};color:${C.CAP_TEXT}}#tall .td{font-weight:400;line-height:1.4}#tall .tf{font-weight:400;color:${C.DIM}}`;
      document.head.appendChild(css);
      tall = document.createElement('div'); tall.id = 'tall'; mk('div', 'th', tall, T.CH_TITLE);
      for (let i = 0; i < 2; i++) {
        const b = document.createElement('button'), B = C.CH_BOX[i]; b.tabIndex = -1; tall.appendChild(b);
        mk('div', 'tn', b, i ? T.CH_CLASSIC : T.CH_EASY); mk('div', '', b, i ? T.CH_CLASSIC_SUB_TOUCH : T.CH_EASY_SUB);
        const keys = mk('div', 'tk', b), d = mk('div', 'td', b);
        mk('div', '', d, i ? T.CH_CPU_CLASSIC : T.CH_CPU_EASY); const p = mk('div', '', d, i ? T.CH_FULL_1 : pct(T.CH_LESS_1)); p.style.color = i ? C.CH_FULL : C.CH_LESS; p.style.fontWeight = '700';
        const go = e => { e.preventDefault(); e.stopPropagation(); if (st.open && st.page === 4 && opts.onPick && window.PHONE.mine(e)) opts.onPick(B[0] + B[2] / 2, B[1] + B[3] / 2); };
        b.addEventListener('click', go); tallB.push({ b, keys });
      }
      mk('div', 'tf', tall, T.CH_LATER_TOUCH); document.body.appendChild(tall);
    }
    function showTall(on) {
      if (!opts.touch || !opts.onPick || typeof document === 'undefined') return;
      if (!on) { if (tall) tall.className = ''; return; }
      if (!tall) buildTall();
      const b = st.sets[0].b, f = a => b[a][0] || a.toUpperCase();
      for (let i = 0; i < 2; i++) { const r = tallB[i]; r.b.className = st.pick === i + 1 ? 'pick' : ''; r.keys.textContent = ''; for (const c of i ? [f('down'), f('right'), f('lp')] : [f('ez')]) { const k = document.createElement('kbd'); k.textContent = c; r.keys.appendChild(k); } }
      tall.className = 'on';
    }
    // ---- page 4: Easy or Classic. Drawn into card5 on each change, never per frame ----
    function buildChoice() {
      if (st.open && st.page === 4) showTall(true);
      const k = card5.getContext('2d'), b = st.sets[0].b, T = CTRL_TEXT, f = a => b[a][0] || a.toUpperCase();
      k.clearRect(0, 0, W, H); k.fillStyle = CTRL.BG; k.fillRect(0, 0, W, H);
      k.strokeStyle = CTRL.EDGE; k.lineWidth = 3; k.strokeRect(14, 14, W - 28, H - 28);
      k.fillStyle = CTRL.TEXT; k.font = CTRL.TITLE_FONT; k.textAlign = 'center'; k.fillText(T.CH_TITLE, W / 2, 72);
      for (let i = 0; i < 2; i++) {
        const B = CTRL.CH_BOX[i], on = st.pick === i + 1, x = B[0] + 24;
        k.fillStyle = on ? CTRL.SEL_BG : CTRL.PANEL; k.fillRect(B[0], B[1], B[2], B[3]);
        k.strokeStyle = on ? CTRL.GOLD : CTRL.CAP_BG; k.lineWidth = on ? 4 : 2; k.strokeRect(B[0], B[1], B[2], B[3]);
        k.textAlign = 'left'; k.fillStyle = on ? CTRL.GOLD : CTRL.TEXT; k.font = CTRL.TITLE_FONT; k.fillText(i ? T.CH_CLASSIC : T.CH_EASY, x, B[1] + 44);
        k.fillStyle = CTRL.TEXT; k.font = CTRL.HEAD_FONT; k.fillText(i ? (opts.touch ? T.CH_CLASSIC_SUB_TOUCH : T.CH_CLASSIC_SUB) : T.CH_EASY_SUB, x, B[1] + 74);
        // TEACH2: one example each, big; the moves themselves are taught in the first fight
        const ex = i ? [f('down'), '>', f('right'), '>', f('lp')] : [f('ez')]; let cx0 = x;
        for (const c of ex) { if (c === '>') { k.fillStyle = CTRL.DIM; k.font = CTRL.HEAD_FONT; k.textBaseline = 'middle'; k.fillText('\u203a', cx0 + 4, B[1] + 150); cx0 += 20; } else cx0 += cap(k, cx0, B[1] + 150, CTRL.CH_CAP, c, CTRL.CH_CAP_FONT) + 4; }
        k.fillStyle = CTRL.TEXT; k.font = CTRL.ROW_FONT; k.fillText(i ? T.CH_CPU_CLASSIC : T.CH_CPU_EASY, x, B[1] + 264);
        k.fillStyle = i ? CTRL.CH_FULL : CTRL.CH_LESS; k.font = CTRL.HEAD_FONT; k.fillText(i ? T.CH_FULL_1 : pct(T.CH_LESS_1), x, B[1] + 290);
        k.fillStyle = CTRL.TEXT; k.font = CTRL.ROW_FONT; k.fillText(i ? T.CH_FULL_2 : T.CH_LESS_2, x, B[1] + 316);
      }
      k.textAlign = 'center'; k.fillStyle = CTRL.DIM; k.font = CTRL.ROW_FONT; k.fillText(opts.touch ? T.CH_LATER_TOUCH : T.CH_LATER, W / 2, 474);
      k.fillStyle = st.nudge && !st.pick ? CTRL.GOLD : CTRL.TEXT; k.font = CTRL.PROMPT_FONT; k.fillText(opts.touch ? T.CH_PROMPT_TOUCH : st.pick ? T.CH_PROMPT : st.nudge ? T.CH_NUDGE : T.CH_PROMPT_NONE, W / 2, 504); k.textAlign = 'left';
    }
    // back: the page to return to, -1 = close the card. pick: 0 nothing marked (a new player), 1 Easy, 2 Classic
    function openChoice(back) { st.back = back; st.page = 4; st.t = 0; st.nudge = false; st.pick = opts.mode.known ? (opts.mode.easy ? 1 : 2) : 0; buildChoice(); return 'page'; }
    // the choice is made: save it, redraw every card with it, go back to the page it was opened from
    function choose() {
      if (!st.pick) { st.nudge = true; buildChoice(); return ''; }
      opts.mode.easy = st.pick === 1; saveMode(opts.mode);
      build(); if (st.cmdFor) buildCmd(st.cmdFor);
      if (opts.onKeys) opts.onKeys();
      showTall(false);
      if (st.back < 0) { st.open = false; return 'close'; }
      st.page = st.back; st.t = 0; return 'page';
    }
    st.pick = 0; st.back = 0;
    build();
    // MORE1: two parts, the six specials (part 0) and the three supers with the defence (part 1)
    // ---- page 3: command list of painter p, drawn into card4 when it opens (an event, never per frame) ----
    // PHONE1: the same rows as text, for phone.js: the painter's own moves when the card was opened in a fight, then how to fight
    st.phoneRows = function () {
      const T = CTRL_TEXT, parts = [], p = st.page === 3 ? st.cmdFor : null, easy = !!(opts.mode && opts.mode.easy), add = (head, rows) => parts.push({ head, rows });
      if (p) add('', commandRows(p, st.sets[0].b, !!opts.touch, easy, st.face).map(r => ({ name: r.name, keys: r.keys, text: r.note })));
      add(p ? T.TITLE : '', st.rows[0]); add(T.HEAD_METER, [T.METER_1, T.METER_2, fill(easy ? T.METER_3_EASY : T.METER_3, st.subs)].map(t => ({ keys: [], text: t }))); add(T.TITLE2, st.rows[1]);
      return { who: p ? p.name : T.TITLE, parts };
    };
    function buildCmd(p) {
      st.cmdFor = p; st.shownCmd.length = 0;
      const k = card4.getContext('2d'), easy = !!(opts.mode && opts.mode.easy), rows = commandRows(p, st.sets[0].b, !!opts.touch, easy, st.face).filter(r => /^(sup|def)/.test(r.slot) === (st.part === 1)), sh = st.shownCmd;
      k.clearRect(0, 0, W, H); k.fillStyle = CTRL.BG; k.fillRect(0, 0, W, H);
      k.strokeStyle = CTRL.EDGE; k.lineWidth = 3; k.strokeRect(14, 14, W - 28, H - 28);
      k.fillStyle = CTRL.TEXT; k.font = CTRL.TITLE_FONT; k.textAlign = 'center'; k.fillText(CTRL_TEXT.CMD_TITLE, W / 2, 62);
      k.fillStyle = CTRL.GOLD; k.font = CTRL.HEAD_FONT; k.fillText(p.name + '  ' + (st.part + 1) + '/2  ' + CTRL_TEXT.CMD_PART[st.part], W / 2, 92); k.textAlign = 'left';
      sh.push(CTRL_TEXT.CMD_TITLE, p.name, CTRL_TEXT.CMD_PART[st.part]);
      rows.forEach((r, i) => {
        let y = CTRL.CMD_Y0[st.part] + i * CTRL.CMD_STEP[st.part], up = st.part ? 14 : 7;
        // the specials need no label: their arrows say which is which
        if (st.part) { k.fillStyle = CTRL.DIM; k.font = CTRL.CMD_LABEL_FONT; k.fillText(r.label, 40, y - 12); }
        k.fillStyle = CTRL.GOLD; k.font = CTRL.CMD_NAME_FONT; k.fillText(r.name, 40, y + up);
        const x0 = 330, y0 = y; let x = x0; y -= st.part ? 0 : CTRL.CMD_KEY_UP;
        for (const l of r.keys) { if (l === '~') { const ox = Math.max(CTRL.CMD_OR_X, x + 6); k.fillStyle = CTRL.DIM; k.font = CTRL.SMALL_FONT; k.textBaseline = 'middle'; k.fillText(CTRL_TEXT.CMD_OR, ox, y); k.textBaseline = 'alphabetic'; x = ox + CTRL.CMD_ROLL_X - CTRL.CMD_OR_X; } else if (l === '+') { k.fillStyle = CTRL.DIM; k.font = CTRL.HEAD_FONT; k.textBaseline = 'middle'; k.fillText('+', x + 2, y); k.textBaseline = 'alphabetic'; x += 18; } else x += cap(k, x, y, st.part ? CTRL.CAP : CTRL.CAP_TIGHT, l, CTRL.CAP_FONT) + 4; }
        k.fillStyle = CTRL.TEXT; k.font = CTRL.CMD_NOTE_FONT; k.fillText(r.note, 40, y0 + up + 23);
        sh.push(r.label, r.name, r.slot + ':' + r.keys.join('|'), r.note);
      });
      if (opts.mode) modeLine(k);
      const foot = easy ? pct(CTRL_TEXT.CMD_EASY) : fill(opts.touch ? CTRL_TEXT.CMD_FACING_TOUCH : CTRL_TEXT.CMD_FACING, { side: st.face < 0 ? CTRL_TEXT.SIDE_L : CTRL_TEXT.SIDE_R });
      k.fillStyle = CTRL.DIM; k.font = CTRL.SMALL_FONT; k.fillText(foot, 40, H - (opts.mode ? 64 : 54)); sh.push(foot);
      st.promptCmd = (opts.touch ? CTRL_TEXT.PROMPT_CMD_TOUCH : CTRL_TEXT.PROMPT_CMD_KEYS)[st.part]; sh.push(st.promptCmd);
    }
    // touch: a '?' button (pauses and opens this card), since phones have no pause key. Made once; the game passes onHelp.
    if (opts.touch && typeof document !== 'undefined') {
      const h = document.createElement('button');
      h.id = 'helpbtn'; h.textContent = CTRL_TEXT.HELP_BTN; h.setAttribute('aria-label', CTRL_TEXT.HELP_LABEL);
      h.style.cssText = 'position:fixed;top:calc(min(56.25vw,100vh)*0.16 + 6px);right:8px;width:' + CTRL.HELP_PX + 'px;height:' + CTRL.HELP_PX +
        'px;border-radius:50%;border:2px solid ' + CTRL.EDGE + ';background:#000a;color:#fff;font:bold 22px system-ui;z-index:5;touch-action:none';
      h.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (opts.onHelp) opts.onHelp(); });
      document.body.appendChild(h);
      st.helpBtn = h;
    }
    // p (a painter, when a fight is on): open on that painter's command list; without one, on how to fight
    st.show = function (p, ask) { showTall(false); st.open = true; st.t = 0; st.page = p ? 3 : 0; st.wait = false; st.msg = ''; st.part = 0; if (p) buildCmd(p); if (ask) openChoice(ask === 'menu' ? -1 : 0); };
    st.step = function (dt) { if (st.open) st.t += dt; };
    // a tap (touch, mouse): page 1 -> page 2 -> close. Returns 'close', 'page' or '' (ignored)
    // x, y: where on the 960x540 card (choice page and the controls line need it)
    st.input = function (x, y) {
      if (!st.open || st.t < CTRL.INPUT_GRACE) return '';
      const inB = B => x >= B[0] && x <= B[0] + B[2] && y >= B[1] && y <= B[1] + B[3];
      if (st.page === 4) {
        for (let i = 0; i < 2; i++) if (inB(CTRL.CH_BOX[i])) { st.pick = i + 1; return choose(); }
        return '';
      }
      if (opts.mode && st.page !== 2 && inB(CTRL.MODE_BOX)) return openChoice(st.page);
      if (st.page === 3) { st.t = 0; if (st.part === 0) { st.part = 1; buildCmd(st.cmdFor); } else st.page = 0; return 'page'; }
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
      // Space is a spare jump key: taking it for another action leaves W as it is and moves nothing onto the old key
      if (!prev || (code === 'Space' && prev === 'up' && codesFor(m, 'up').length)) { changed(fill(CTRL_TEXT.KEY_SAVED, { act: ACT_NAME[a], key: keyName(code) })); return; }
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
      if (st.page === 4) {
        const l = code === 'ArrowLeft' || act(code) === 'left', r = code === 'ArrowRight' || act(code) === 'right';
        if (l || r) { st.pick = l ? 1 : 2; buildChoice(); return ''; }
        return code === 'Enter' || code === 'Space' ? choose() : '';
      }
      if (opts.mode && code === 'KeyE') return openChoice(st.page);
      if (code === 'Escape' || code === 'KeyC') { st.open = false; return 'close'; }
      // the key page opens only on its own key, so a returning player mashing Enter goes straight to play (flow-check 12-22)
      if (st.page === 1 && st.keysPage && code === 'KeyR') { st.page = 2; st.t = 0; st.sel = 0; st.wait = false; st.msg = ''; buildKeys(); return 'page'; }
      if (code !== 'Enter' && code !== 'Space') return '';
      if (st.page === 3) { st.t = 0; if (st.part === 0) { st.part = 1; buildCmd(st.cmdFor); } else st.page = 0; return 'page'; }
      if (st.page === 0) { st.page = 1; st.t = 0; return 'page'; }
      st.open = false; return 'close';
    };
    st.draw = function (cx) {
      cx.save();
      cx.drawImage(st.page === 4 ? card5 : st.page === 3 ? card4 : st.page === 2 ? card3 : st.page ? card2 : card, 0, 0, W, H);
      if (st.page !== 2 && st.page !== 4) {
        cx.globalAlpha = 0.55 + 0.45 * Math.sin(st.t * 3.2);
        cx.fillStyle = CTRL.TEXT; cx.font = CTRL.PROMPT_FONT; cx.textAlign = 'right'; cx.fillText(st.page === 3 ? st.promptCmd : st.page ? st.prompt : st.promptMore, W - 40, H - 34);
      }
      cx.restore();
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

  root.ShapeControls = { CTRL, CTRL_TEXT, EXTRA_KEYS, DEFAULT_KEYS, RESERVED, ACTIONS, keyName, codesFor, keyBindings, touchBindings, commandRows, createControls, loadKeys, loadMode, superText, throwText };
})(typeof window !== 'undefined' ? window : globalThis);
