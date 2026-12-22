// Controls card instruction audit (game-instruction-audit method). Usage: node tools/controls-audit.js
// 1. Builds the card in a browser from the REAL KEYMAP and touch buttons parsed out of index.html.
// 2. A literal fresh player reads ONLY the card rows and maps each keycap back to a key code; every cap must be a real
//    binding for that row's action, and every bound action must be on the card.
// 3. That player then drives sim.js with those keys only: jump, block (hold away), special, super (after the bar is white),
//    for all 7 painters. Misreaders (block toward the rival, super before white) must fail, proving the wording matters.
// 4. Card/strip per-frame draw makes 0 canvases or gradients. Every CTRL_TEXT key is non-empty.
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

// real bindings from index.html
const km = html.match(/const KEYMAP = (\{[^}]*\})/);
chk(!!km, 'KEYMAP not found in index.html');
const KEYMAP = Function('return ' + km[1])();
const TOUCH = [...html.matchAll(/<button data-k="(\w+)">([^<]+)<\/button>/g)].map(m => ({ k: m[1], label: m[2] }));
chk(TOUCH.length >= 7, 'touch buttons not found');
// HUD1 (2026-12-22): the bar's READY rule must be the same condition the sim uses for super, and the card must use the bar's name
const hudSrc = fs.readFileSync(path.join(G, 'hud.js'), 'utf8'), gName = hudSrc.match(/GAUGE_NAME: '([^']+)'/)[1].toLowerCase();
chk(/need = C\.SUPER_SHARE \* C\.TILES/.test(hudSrc) && /ready = s\[2\] >= need/.test(hudSrc) && /HUD\.draw\(\)/.test(html), 'HUD READY no longer uses C.SUPER_SHARE');

(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.setContent(`<body style="margin:0"><canvas id=c width=960 height=540></canvas><script>${ctrlSrc}</script></body>`);
  const res = await pg.evaluate(({ KEYMAP, TOUCH }) => {
    const SC = ShapeControls, out = {};
    out.emptyText = Object.keys(SC.CTRL_TEXT).filter(k => !SC.CTRL_TEXT[k]);
    const kb = SC.createControls({ keymap: KEYMAP }), tc = SC.createControls({ touch: true, touchButtons: TOUCH, keymap: KEYMAP });
    out.kb = kb.shown; out.tc = tc.shown;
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
    for (let i = 0; i < 120; i++) { kb.step(1 / 60); kb.draw(cx); kb.hintStep(1 / 60, true); kb.hintDraw(cx); }
    // N1: the first input turns to page 2 (new moves), the next one (after the grace) closes
    out.page = kb.input() === 'page' && kb.open && kb.page === 1;
    out.grace2 = kb.input() === '';
    for (let i = 0; i < 30; i++) { kb.step(1 / 60); kb.draw(cx); }
    out.close = kb.input() === 'close' && !kb.open;
    for (let i = 0; i < 60; i++) kb.hintStep(1 / 60, false);
    out.hintGone = kb.hintA === 0;
    out.allocs = allocs;
    return out;
  }, { KEYMAP, TOUCH });
  await b.close();
  chk(errs.length === 0, 'page errors ' + errs.join('|'));
  chk(res.emptyText.length === 0, 'empty text keys ' + res.emptyText);
  chk(res.allocs === 0, 'allocations in card/strip draw: ' + res.allocs);
  chk(res.grace, 'card closed inside the input grace');
  chk(res.page, 'card did not turn to the new-moves page on the first input');
  chk(res.grace2, 'page 2 closed inside the input grace');
  chk(res.close, 'card did not close on input');
  chk(res.hintGone, 'hint strip did not fade out after round 1');
  chk(res.help.has && res.help.w >= 44 && res.help.h >= 44 && res.help.inView, 'touch ? button missing, under 44 px or off screen ' + JSON.stringify(res.help));
  chk(res.help.helped === 1, 'touch ? button did not call onHelp');
  chk(res.help.kbNone, 'keyboard build made a ? button');
  chk(res.tc.some(l => /\?/.test(l) && /again/.test(l)), 'touch card does not say how to reopen it');

  // literal reader: card rows -> key codes
  const ROWACT = { MOVE: ['left', 'right'], JUMP: ['up'], BLOCK: ['left', 'right'], LIGHT: ['light'], SPECIAL: ['special'], DEFENCE: ['defence'], SUPER: ['sup'], CROUCH: ['down'], THROW: ['throw'] };
  const name2codes = {}; for (const c in res.pretty) (name2codes[res.pretty[c]] = name2codes[res.pretty[c]] || []).push(c);
  const read = {};
  for (const line of res.kb) {
    const m = line.match(/^([A-Z]+)#0:(.*)$/); if (!m || !ROWACT[m[1]]) continue;
    const codes = m[2].split('|').filter(Boolean).flatMap(n => name2codes[n] || ['?' + n]);
    read[m[1]] = codes;
    for (const c of codes) chk(ROWACT[m[1]].includes(KEYMAP[c]), `card row ${m[1]} shows ${c}, bound to ${KEYMAP[c]}`);
  }
  for (const act of new Set(Object.values(KEYMAP))) chk(Object.values(read).flat().some(c => KEYMAP[c] === act), `bound action ${act} missing from the card`);
  // touch card: every row's labels are real touch buttons for that action
  for (const line of res.tc) {
    const m = line.match(/^([A-Z]+)#0:(.*)$/); if (!m || !ROWACT[m[1]]) continue;
    const labels = m[2].split('|').filter(Boolean);
    chk(labels.length > 0, `touch row ${m[1]} has no button`);
    for (const l of labels) chk(TOUCH.some(t => t.label === l && ROWACT[m[1]].includes(t.k)), `touch row ${m[1]} shows ${l}, not a button for it`);
  }
  // leo 2026-12-21: 2 players play online, each on their own device with the solo keys; no shared-keyboard card
  chk(res.kb.some(l => /AWAY/.test(l)), 'card does not say to hold AWAY to block');
  chk(res.kb.some(l => /READY/.test(l)) && !res.kb.some(l => /white|Shape bar/.test(l)), 'card does not say when super works');
  chk(res.kb.some(l => l.toLowerCase().includes(gName)) && res.tc.some(l => l.toLowerCase().includes(gName)), 'card does not use the power bar name shown in the fight');

  // the fresh player plays with keys read from the card only
  const keyOf = (row, action) => read[row].find(c => KEYMAP[c] === action);
  // the game's own mapping (index.html readPlayer): throw = light + defence
  function press(inp, codes) { for (const k in inp) inp[k] = false; for (const c of codes) { const a = KEYMAP[c]; if (a === 'throw') { inp.light = true; inp.defence = true; } else inp[a] = true; } }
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
        if (g.f[1].x - g.f[0].x > 70) d.left = true; else d.light = (f % 20) < 2;
        S.step(g, a, d);
      }
      return { blocked, hit };
    };
    const good = blockRun('left'), bad = blockRun('right');
    r.block = good.blocked > 0 && good.hit === 0; r.blockToward = bad.hit > 0;
    // special
    g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % P.length); i0 = S.makeInput(); i1 = S.makeInput();
    press(i0, [read.SPECIAL[0]]); let sp = false; for (let f = 0; f < 10; f++) { S.step(g, i0, i1); if (g.f[0].mv === MV.SPECIAL) sp = true; }
    r.special = sp;
    // super: press it at once (bar not white: must not fire), then walk in and land lights until the bar is white, then press it
    g = S.makeGame(); S.resetRound(g, pi, (pi + 1) % P.length); i0 = S.makeInput(); i1 = S.makeInput();
    let early = false; press(i0, [read.SUPER[0]]); for (let f = 0; f < 10; f++) { S.step(g, i0, i1); if (g.f[0].mv === MV.SUPER) early = true; }
    r.superEarlyBlocked = !early;
    let white = -1, sup = false;
    for (let f = 0; f < 60 * 90 && !g.over; f++) {
      if (S.shareOf(g, 0) >= C.SUPER_SHARE && white < 0) white = f;
      if (white >= 0) press(i0, [read.SUPER[0]]);
      else if (g.f[1].x - g.f[0].x > 60) press(i0, [keyOf('MOVE', 'right')]);
      else press(i0, f % 30 < 2 ? [read.SPECIAL[0]] : (f % 10 < 2 ? [read.LIGHT[0]] : []));
      S.step(g, i0, i1);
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
      if (g.f[1].x - g.f[0].x > C.BODY_W + 20) press(i0, [keyOf('MOVE', 'right')]); else press(i0, f % 4 === 0 ? [read.THROW[0]] : []);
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
