// Controls card instruction audit (game-instruction-audit method). Usage: node tools/controls-audit.js
// 1. Builds the card in a browser from the REAL KEYMAP and touch buttons parsed out of index.html.
// 2. A literal fresh player reads ONLY the card rows and maps each keycap back to a key code; every cap must be a real
//    binding for that row's action, and every bound action must be on the card.
// 3. That player then drives sim.js with those keys only: jump, block (hold away), special and super read off the painter's command
//    list (arrows one a frame, rival on the right, then the first key of its pair; leo 12-22 motions only), super after READY,
//    for all 7 painters. Misreaders (block toward the rival, super before white) must fail, proving the wording matters.
// 4. Card/strip per-frame draw makes 0 canvases or gradients. Every CTRL_TEXT key is non-empty.
// 5. B1 (leo 12-22 "allow rebind of key"): the key page rebinds, swaps a clash, refuses reserved keys, saves, survives a reload,
//    resets; the card shows the new keys. Attack rows carry their plain names, never by letter.
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const G = path.join(__dirname, '..');
const S = require(path.join(G, 'sim.js'));
const { CONFIG: C, PAINTERS: P, ST, MV } = S;
const html = fs.readFileSync(path.join(G, 'index.html'), 'utf8');
const ctrlSrc = fs.readFileSync(path.join(G, 'controls.js'), 'utf8');
const fails = []; let checks = 0;
const chk = (ok, msg) => { checks++; if (!ok) fails.push(msg); };

// real bindings: the default map in controls.js, which index.html loads (B1)
const km = ctrlSrc.match(/const DEFAULT_KEYS = (\{[^}]*\})/);
chk(!!km, 'DEFAULT_KEYS not found in controls.js');
chk(/const KEYMAP = ShapeControls\.loadKeys\(\)/.test(html), 'index.html does not load the keymap from controls.js');
const KEYMAP = Function('return ' + km[1])();
const TOUCH = [...html.matchAll(/<button data-k="(\w+)">([^<]+)<\/button>/g)].map(m => ({ k: m[1], label: m[2] }));
chk(TOUCH.length >= 7, 'touch buttons not found');
// the bar's ready rule must be the same condition the sim uses for super (before HUD1: white bar in index.html; after: READY in hud.js)
const HUD1 = fs.existsSync(path.join(G, 'hud.js')) && /HUD\.draw\(\)/.test(html);
const hudSrc = HUD1 ? fs.readFileSync(path.join(G, 'hud.js'), 'utf8') : '', gName = HUD1 ? hudSrc.match(/GAUGE_NAME: '([^']+)'/)[1].toLowerCase() : '';
if (HUD1) chk(/need = C\.SUPER_SHARE \* C\.TILES/.test(hudSrc) && /ready = s\[2\] >= need/.test(hudSrc), 'HUD READY no longer uses C.SUPER_SHARE');
else chk(/sh >= C\.SUPER_SHARE \? '#fff'/.test(html), 'HUD white Shape bar no longer uses C.SUPER_SHARE');

(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  // served from a real origin so localStorage works (the saved keymap is part of what is checked)
  const PAGE = `<body style="margin:0"><canvas id=c width=960 height=540></canvas><script>${ctrlSrc}</script></body>`;
  await pg.route('http://shape.test/**', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await pg.goto('http://shape.test/');
  await pg.evaluate(() => localStorage.clear()); await pg.reload();
  const res = await pg.evaluate(({ KEYMAP, TOUCH }) => {
    const SC = ShapeControls, out = {};
    out.emptyText = Object.keys(SC.CTRL_TEXT).filter(k => !SC.CTRL_TEXT[k]);
    const kb = SC.createControls({ keymap: KEYMAP }), tc = SC.createControls({ touch: true, touchButtons: TOUCH, keymap: KEYMAP });
    out.kb = kb.shown; out.tc = tc.shown; out.easy = SC.createControls({ keymap: KEYMAP, mode: { easy: true, known: true }, easyLess: 20 }).shown;
    // touch '?' button: on screen, >= 44 px, calls onHelp; keyboard build has none
    let helped = 0; const tc2 = SC.createControls({ touch: true, touchButtons: TOUCH, keymap: KEYMAP, onHelp: () => helped++ });
    const hb = tc2.helpBtn, rr = hb && hb.getBoundingClientRect();
    if (hb) hb.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    out.help = { has: !!hb, w: rr ? rr.width : 0, h: rr ? rr.height : 0, inView: rr ? rr.right <= innerWidth && rr.top >= 0 : false, helped, kbNone: kb.helpBtn === null };
    out.pretty = {}; for (const c in KEYMAP) out.pretty[c] = SC.keyName(c);
    // per-frame allocation count
    let allocs = 0; const wrap = (o, k) => { const f = o[k]; o[k] = function () { allocs++; return f.apply(this, arguments); }; };
    wrap(document, 'createElement'); wrap(CanvasRenderingContext2D.prototype, 'createLinearGradient');
    wrap(CanvasRenderingContext2D.prototype, 'createRadialGradient');
    const OC = window.OffscreenCanvas; window.OffscreenCanvas = function (w, h) { allocs++; return new OC(w, h); };
    const cx = document.getElementById('c').getContext('2d');
    kb.show(); out.grace = kb.input() === '';
    for (let i = 0; i < 120; i++) { kb.step(1 / 60); kb.draw(cx); }
    // N1: the first input turns to page 2 (new moves), the next one (after the grace) closes
    out.page = kb.input() === 'page' && kb.open && kb.page === 1;
    out.grace2 = kb.input() === '';
    for (let i = 0; i < 30; i++) { kb.step(1 / 60); kb.draw(cx); }
    out.close = kb.input() === 'close' && !kb.open;
    // TEACH2 (leo 2026-12-30): the key strip across the fight is gone; teach.js teaches instead
    out.hintGone = !('hintStep' in kb) && !('hintDraw' in kb);
    out.allocs = allocs;
    // keyboard paging: Enter -> page 2 -> R key page; Esc closes; Enter on page 2 plays; taps never reach the key page
    const k2 = SC.createControls({ keymap: SC.loadKeys() }); k2.show();
    out.kgrace = k2.key('Enter') === ''; k2.t = 1;
    out.kpage = k2.key('Enter') === 'page' && k2.page === 1; k2.t = 1;
    out.kkeys = k2.key('KeyR') === 'page' && k2.page === 2;
    out.kesc = k2.key('Escape') === 'close' && !k2.open;
    const k3 = SC.createControls({ keymap: SC.loadKeys() }); k3.show(); k3.t = 1; k3.key('Enter'); k3.t = 1;
    out.kmash = k3.key('Enter') === 'close' && !k3.open;
    // rebinding on the key page (rows in KEY_ROWS order: left right up down lp hp lk hk df throw, then reset, done)
    let told = 0; const live = SC.loadKeys();
    const kc = SC.createControls({ keymap: live, onKeys: () => told++ }); kc.show(); kc.t = 1; kc.key('Enter'); kc.t = 1; kc.key('KeyR');
    const pick = n => { for (let i = 0; i < 20 && kc.sel !== n; i++) kc.key('ArrowDown'); };
    pick(4); kc.key('Enter'); kc.key('KeyF');
    out.bindF = live.KeyF === 'lp' && !live.KeyU && told === 1 && kc.shown.includes('LP#0:F');
    pick(5); kc.key('Enter'); kc.key('KeyJ');
    out.swap = live.KeyJ === 'hp' && live.KeyI === 'lk' && /J was Light Kick/.test(kc.msg) && kc.shown.includes('LK#0:I');
    pick(4); kc.key('Enter'); kc.key('KeyP');
    out.reserved = live.KeyP === undefined && /kept for pause/.test(kc.msg);
    pick(4); kc.key('Enter'); kc.key('Escape');
    out.cancel = live.KeyF === 'lp' && kc.open;
    out.saved = localStorage.getItem(SC.CTRL.STORE) || '';
    out.superText = SC.superText(live); out.throwText = SC.throwText(live); out.superK = SC.superText(live, false, { sup: { btn: 'k' } });
    let one = new Set(); for (const c in live) one.add(c);
    out.oneAction = one.size === Object.keys(live).length;
    return out;
  }, { KEYMAP, TOUCH });
  // a reload keeps the rebind; reset brings the defaults back and saves them
  await pg.reload();
  const re = await pg.evaluate(() => { const SC = ShapeControls, m = SC.loadKeys(); const r = { F: m.KeyF, J: m.KeyJ, I: m.KeyI };
    const kc = SC.createControls({ keymap: m }); kc.show(); kc.t = 1; kc.key('Enter'); kc.t = 1; kc.key('KeyR');
    for (let i = 0; i < 20 && kc.sel !== SC.ACTIONS.length; i++) kc.key('ArrowDown'); kc.key('Enter'); r.reset = JSON.stringify(m) === JSON.stringify(SC.DEFAULT_KEYS); r.msg = kc.msg;
    r.store = localStorage.getItem(SC.CTRL.STORE); return r; });
  await b.close();
  chk(errs.length === 0, 'page errors ' + errs.join('|'));
  chk(res.emptyText.length === 0, 'empty text keys ' + res.emptyText);
  chk(res.allocs === 0, 'allocations in card/strip draw: ' + res.allocs);
  chk(res.grace, 'card closed inside the input grace');
  chk(res.page, 'card did not turn to the new-moves page on the first input');
  chk(res.grace2, 'page 2 closed inside the input grace');
  chk(res.close, 'card did not close on input');
  chk(res.kgrace && res.kpage && res.kkeys && res.kesc, `keyboard paging: grace ${res.kgrace} page ${res.kpage} keys ${res.kkeys} esc ${res.kesc}`);
  chk(res.kmash, 'Enter on page 2 did not close the card (a returning player mashing Enter must reach play)');
  chk(res.bindF, 'rebinding LP to F did not take, or the card or the game was not told');
  chk(res.swap, 'binding a key that LK had did not swap LK onto the old HP key with a clear message');
  chk(res.reserved, 'the pause key P could be taken');
  chk(res.cancel, 'Esc while waiting for a key did not keep the old key');
  chk(res.oneAction, 'a key ended up on two actions');
  chk(/"KeyF":"lp"/.test(res.saved), 'the rebind was not saved');
  const MM = '\u2193\u2198\u2192\u2193\u2198\u2192+';
  chk(res.superText === MM + 'F/I' && res.superK === MM + 'I' && res.throwText === 'F+I', `prompts do not follow the new keys: super ${res.superText} / ${res.superK}, throw ${res.throwText}`);
  chk(re.F === 'lp' && re.J === 'hp' && re.I === 'lk', 'the rebind did not survive a reload ' + JSON.stringify(re));
  chk(re.reset && /default/.test(re.msg) && re.store && JSON.parse(re.store).KeyU === 'lp', 'reset did not restore and save the default keys');
  chk(res.hintGone, 'the key strip is still there');
  chk(res.help.has && res.help.w >= 44 && res.help.h >= 44 && res.help.inView, 'touch ? button missing, under 44 px or off screen ' + JSON.stringify(res.help));
  chk(res.help.helped === 1, 'touch ? button did not call onHelp');
  chk(res.help.kbNone, 'keyboard build made a ? button');
  chk(res.tc.some(l => /\?/.test(l) && /again/.test(l)), 'touch card does not say how to reopen it');

  // literal reader: card rows -> key codes; a motion cap (arrows) is not a key, a pair 'U/J' is two keys
  const ARROW = { '\u2193': ['down'], '\u2198': ['down', 'right'], '\u2192': ['right'], '\u2199': ['down', 'left'], '\u2190': ['left'] };
  const keyNames = t => t.split('/').filter(n => n && ![...n].every(ch => ARROW[ch]));
  const ROWACT = { MOVE: ['left', 'right'], JUMP: ['up'], BLOCK: ['left', 'right'], LP: ['lp'], HP: ['hp'], LK: ['lk'], HK: ['hk'], DF: ['df'], SUPER: ['lp', 'lk'],
    CROUCH: ['down'], THROW: ['lp', 'lk', 'throw'], BREAK: ['lp', 'lk', 'throw'], LOW: ['down', 'lk'], SWEEP: ['down', 'hk'], COMBO: ['lp', 'hp'], AIR: ['up', 'lp'], MOTION: ['down', 'right', 'lp'] };
  const name2codes = {}; for (const c in res.pretty) (name2codes[res.pretty[c]] = name2codes[res.pretty[c]] || []).push(c);
  const read = {};
  for (const line of res.kb) {
    const m = line.match(/^([A-Z]+)#0:(.*)$/); if (!m || !ROWACT[m[1]]) continue;
    const codes = m[2].split('|').flatMap(keyNames).flatMap(n => name2codes[n] || ['?' + n]);
    read[m[1]] = codes;
    for (const c of codes) chk(ROWACT[m[1]].includes(KEYMAP[c]), `card row ${m[1]} shows ${c}, bound to ${KEYMAP[c]}`);
  }
  // EASY1: the Easy button is on the card only when Easy is chosen (Classic does not use it), so it is checked on the Easy card
  chk(res.easy.includes('SPEC_EASY#0:O') && res.easy.includes('SPEC2_EASY#0:O|J') && res.easy.includes('SUPER_EASY#0:O|I') && res.easy.includes('COMBO#0:U|I|O') && !res.kb.some(t => /#0:.*\bO\b/.test(t)), 'Easy button: missing on the Easy card, or shown on the Classic card');
  for (const act of new Set(Object.values(KEYMAP))) if (act !== 'ez') chk(Object.values(read).flat().some(c => KEYMAP[c] === act), `bound action ${act} missing from the card`);
  // touch card: every row's labels are real touch buttons for that action
  for (const line of res.tc) {
    const m = line.match(/^([A-Z]+)#0:(.*)$/); if (!m || !ROWACT[m[1]]) continue;
    const labels = m[2].split('|').flatMap(keyNames);
    chk(labels.length > 0, `touch row ${m[1]} has no button`);
    // 'Punch' and 'Kick' mean either button of that name
    for (const l of labels) chk((l === 'Punch' || l === 'Kick') ? TOUCH.some(t => t.label.endsWith(l) && ROWACT[m[1]].includes(t.k)) : TOUCH.some(t => t.label === l && ROWACT[m[1]].includes(t.k)), `touch row ${m[1]} shows ${l}, not a button for it`);
  }
  // leo 2026-12-21: 2 players play online, each on their own device with the solo keys; no shared-keyboard card
  chk(res.kb.some(l => /AWAY/.test(l)), 'card does not say to hold AWAY to block');
  if (HUD1) {
    chk(res.kb.some(l => /READY/.test(l)) && !res.kb.some(l => /white|Shape bar/.test(l)), 'card does not say when super works');
    chk(res.kb.some(l => l.toLowerCase().includes(gName)) && res.tc.some(l => l.toLowerCase().includes(gName)), 'card does not use the power bar name shown in the fight');
  } else chk(res.kb.some(l => /white/.test(l)), 'card does not say when super works');
  // attack rows say the plain names (leo 2026-12-30: players did not know LP and HP), and no row uses the short ones
  for (const t of ['Light Punch', 'Heavy Punch', 'Light Kick', 'Heavy Kick']) chk(res.kb.some(l => l.startsWith(t)), `card has no ${t} row text`);
  chk(![...res.kb, ...res.tc].some(l => !/^[A-Z0-9_]+#/.test(l) && /\b(LP|HP|LK|HK|SP|SP2|DEF)\b/.test(l)), 'a row still says a short name');

  // the fresh player plays with keys read from the card only
  const keyOf = (row, action) => read[row].find(c => KEYMAP[c] === action);
  // a command list row read literally: one arrow a frame (rival on the right), then the first key of the pair after '+'
  require(path.join(G, 'controls.js')); const SCN = globalThis.ShapeControls;
  const dirCode = d => d === 'down' ? read.CROUCH[0] : keyOf('MOVE', d);
  function rowSeq(keys) {
    const seq = [];
    for (const k of keys) {
      if (k === '+') continue;
      if ([...k].every(ch => ARROW[ch])) { for (const ch of k) seq.push(ARROW[ch].map(dirCode)); }
      else seq.push([(name2codes[k.split('/')[0]] || ['?'])[0]]);
    }
    return seq;
  }
  function playSeq(g, i0, i1, seq) { for (const c of seq) { press(i0, c); S.step(g, i0, i1); } }
  // the game's own mapping (index.html readPlayer): a throw key = LP + LK
  function press(inp, codes) { for (const k in inp) inp[k] = false; for (const c of codes) { const a = KEYMAP[c]; if (a === 'throw') { inp.lp = true; inp.lk = true; } else inp[a] = true; } }
  const results = [];
  for (let pi = 0; pi < P.length; pi++) {
    const r = { name: P[pi].name };
    // jump
    let g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % P.length); let i0 = S.makeInput(), i1 = S.makeInput();
    press(i0, [read.JUMP[0]]); let maxY = 0; for (let f = 0; f < 30; f++) { S.step(g, i0, i1); maxY = Math.max(maxY, g.f[0].y); }
    r.jump = maxY > 1;
    // block: rival walks in and pokes; the reader holds AWAY (rival is to the right, so the row's left key)
    const blockRun = (dirAction) => {
      const g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % P.length); const a = S.makeInput(), d = S.makeInput(); let blocked = 0, hit = 0;
      g.onHit = (g, att, def, mv, dmg, bl) => { if (def.side === 0) { if (bl) blocked++; else hit++; } };
      for (let f = 0; f < 600 && !g.over; f++) {
        press(a, [keyOf('BLOCK', dirAction)]);
        for (const k in d) d[k] = false;
        if (g.f[1].x - g.f[0].x > 70) d.left = true; else d.lp = (f % 20) < 2;
        S.step(g, a, d);
      }
      return { blocked, hit };
    };
    const good = blockRun('left'), bad = blockRun('right');
    r.block = good.blocked > 0 && good.hit === 0; r.blockToward = bad.hit > 0;
    // special
    g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % P.length); i0 = S.makeInput(); i1 = S.makeInput();
    const rows = SCN.commandRows(P[pi], SCN.keyBindings(KEYMAP), false), spSeq = rowSeq(rows.find(r => r.slot === 'special').keys), supSeq = rowSeq(rows.find(r => r.slot === 'sup').keys);
    let sp = false; playSeq(g, i0, i1, spSeq); press(i0, []); for (let f = 0; f < 10; f++) { S.step(g, i0, i1); if (g.f[0].mv === MV.SPECIAL) sp = true; }
    r.special = sp;
    // super: press it at once (bar not white: must not fire), then walk in and land lights until the bar is white, then press it
    g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % P.length); i0 = S.makeInput(); i1 = S.makeInput();
    let early = false; playSeq(g, i0, i1, supSeq); press(i0, []); for (let f = 0; f < 10; f++) { S.step(g, i0, i1); if (g.f[0].mv === MV.SUPER) early = true; }
    r.superEarlyBlocked = !early;
    let white = -1, sup = false;
    for (let f = 0; f < 60 * 90 && !g.over; f++) {
      if (S.shareOf(g, 0) >= C.SUPER_SHARE && white < 0) white = f;
      if (white >= 0 && g.f[0].st === ST.IDLE) { playSeq(g, i0, i1, supSeq); press(i0, []); S.step(g, i0, i1); }
      else { if (g.f[1].x - g.f[0].x > 60) press(i0, [keyOf('MOVE', 'right')]); else press(i0, f % 10 < 2 ? [read.LP[0]] : []); S.step(g, i0, i1); }
      if (g.f[0].mv === MV.SUPER) { sup = true; break; }
      if (g.f[1].hp <= 0 || g.over) { S.resetRound(g, pi, (pi + 1) % P.length); }
    }
    r.super = sup; r.whiteAt = white;
    // N1: crouch from the card key; throw from the card key, up close to an idle rival
    g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % P.length); i0 = S.makeInput(); i1 = S.makeInput();
    press(i0, [read.CROUCH[0]]); for (let f = 0; f < 5; f++) S.step(g, i0, i1);
    r.crouch = g.f[0].crouch === true;
    g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % P.length); i0 = S.makeInput(); i1 = S.makeInput();
    let held = false;
    for (let f = 0; f < 600 && !held; f++) {
      if (g.f[1].x - g.f[0].x > C.BODY_W + 20) press(i0, [keyOf('MOVE', 'right')]); else press(i0, f % 4 === 0 ? read.THROW : []);
      S.step(g, i0, i1); if (g.f[1].st === S.ST.GRABBED) held = true;
    }
    r.throw = held;
    chk(r.crouch, `${r.name}: crouch key from the card did not crouch`);
    chk(r.throw, `${r.name}: throw key from the card did not grab the rival`);
    results.push(r);
    chk(r.jump, `${r.name}: jump from the card key did not leave the ground`);
    chk(r.block, `${r.name}: holding AWAY did not block (${JSON.stringify(good)})`);
    chk(r.blockToward, `${r.name}: misreader holding TOWARD still blocked everything`);
    chk(r.special, `${r.name}: special key did not start the special`);
    chk(r.superEarlyBlocked, `${r.name}: super fired before the bar was white`);
    chk(r.super, `${r.name}: super did not fire after the bar turned white (white at f${white})`);
  }
  console.log(`CONTROLS AUDIT: ${fails.length ? 'FAIL' : 'PASS'}, ${checks - fails.length} of ${checks} checks`);
  for (const r of results) console.log(`  ${r.name.padEnd(10)} jump ${r.jump ? 'ok' : 'NO'}  block ${r.block ? 'ok' : 'NO'}  toward-misread blocked ${r.blockToward ? 'no (good)' : 'YES'}  special ${r.special ? 'ok' : 'NO'}  super ${r.super ? 'ok at bar white f' + r.whiteAt : 'NO'}  early super ${r.superEarlyBlocked ? 'refused' : 'FIRED'}`);
  fails.forEach(f => console.log('FAIL ' + f));
  process.exit(fails.length ? 1 : 0);
})();
