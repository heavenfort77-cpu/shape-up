// Move list check: every special in sim.js has its line on the command list, by its real name, with the player's own keys.
// Usage: node tools/movelist-check.js   (MUT=1: self-test, one planted fault must FAIL)
const fs = require('fs'), path = require('path');
const G = path.join(__dirname, '..');
const S = require(path.join(G, 'sim.js'));
require(path.join(G, 'controls.js'));
const SC = globalThis.ShapeControls;
let fails = 0, passes = 0;
function ok(c, msg) { if (c) passes++; else { fails++; console.log('FAIL ' + msg); } }

// MUT=1 plants a fault: a rise move loses its name (the list must catch it)
if (process.env.MUT) S.PAINTERS[2].rise.name = '';

const T = SC.CTRL_TEXT, MV = S.MV;
// the arrows each row must show (facing right): 236, 623, 214, 236236
const MOT = { special: '\u2193\u2198\u2192', rise: '\u2192\u2193\u2198', back: '\u2193\u2199\u2190', sup: '\u2193\u2198\u2192\u2193\u2198\u2192' };
// MORE1 2026-12-26: each motion has a second skill on the other buttons, and there are three supers
MOT.special2 = MOT.special; MOT.rise2 = MOT.rise; MOT.back2 = MOT.back; MOT.sup1 = MOT.sup; MOT.sup3 = MOT.back + MOT.back;
const SLOTS = ['special', 'special2', 'rise', 'rise2', 'back', 'back2', 'sup1', 'sup', 'sup3'];
ok(!('sp' in S.makeInput()) && SC.ACTIONS.indexOf('sp') < 0 && !Object.values(SC.DEFAULT_KEYS).includes('sp'), 'an SP action is still in the sim input, the actions or the default keys');
// 1. the specials the sim has: a new special kind must get a row (the list cannot go stale)
const specMv = Object.keys(MV).filter(k => S.isSpec(MV[k]));
ok(specMv.sort().join() === 'BACK,BACK2,RISE,RISE2,SPECIAL,SPECIAL2,SUPER,SUPER1,SUPER3', 'the sim has specials the command list does not know: ' + specMv.join());
ok(!('MOTION' in T) && !('SUPMOTION' in T), 'the old motion rows are still in the card text');
const names = new Set(), html = fs.readFileSync(path.join(G, 'index.html'), 'utf8');
const kb = SC.keyBindings(SC.DEFAULT_KEYS);
const tb = SC.touchBindings([...html.matchAll(/<button data-k="(\w+)">([^<]+)<\/button>/g)].map(m => ({ k: m[1], label: m[2] })));
const touchLabels = new Set(Object.values(tb).flat().concat('+', 'Punch', 'Kick', '\u2193', '\u2198', '\u2192', '\u2199', '\u2190'));
ok(!('sp' in tb) && !/data-k="sp"/.test(html), 'the touch grid still has an SP button');
for (const p of S.PAINTERS) {
  const id = p.id;
  for (const slot of SLOTS) {
    const n = p[slot] && p[slot].name;
    ok(typeof n === 'string' && n.length > 1, `${id} ${slot} has no name`);
    ok(!names.has(n), `${id} ${slot} name ${n} is used twice`); names.add(n);
  }
  ok(typeof T['SOAK_' + p.defence.soak] === 'string', `${id}: no text for wash soak ${p.defence.soak}`);
  for (const slot of SLOTS) ok(typeof T['NOTE_' + p[slot].kind] === 'string' || p[slot].kind === 'melee', `${id}: no note text for kind ${p[slot].kind}`);
  const rows = SC.commandRows(p, kb, false), rt = SC.commandRows(p, tb, true);
  ok(rows.map(r => r.slot).join() === SLOTS.concat('def').join(), `${id}: rows ${rows.map(r => r.slot)}`);
  for (const r of rows) {
    if (r.slot === 'def') { ok(r.name === T.CMD_WASH && r.keys.join() === 'L', `${id}: defence row ${r.name} ${r.keys}`); continue; }
    ok(r.name === p[r.slot].name, `${id} ${r.slot}: row says ${r.name}, sim says ${p[r.slot].name}`);
    // leo 12-22 (motions only, KOF light / heavy): each row ends on its own family, U/I (LP/HP) or J/K (LK/HK), as the sim reads it
    const fam = p[r.slot].btn === 'k' ? 'J/K' : 'U/I';
    ok(r.keys[r.keys.length - 1] === fam && r.keys[r.keys.length - 2] === '+', `${id} ${r.slot}: row does not end on + ${fam} (${r.keys})`);
    ok(r.keys.slice(0, -2).join('') === MOT[r.slot], `${id} ${r.slot}: motion ${r.keys.slice(0, -2).join('')}, sim reads ${MOT[r.slot]}`);
    ok(r.note && r.note.indexOf('undefined') < 0, `${id} ${r.slot}: bad note "${r.note}"`);
  }
  ok(rows.every(r => !('alt' in r)), `${id}: a row still offers an easy press`);
  for (const r of rt) if (r.slot !== 'def') ok(r.keys[r.keys.length - 1] === (p[r.slot].btn === 'k' ? 'Kick' : 'Punch') && r.keys.slice(0, -2).join('') === MOT[r.slot], `${id} ${r.slot}: touch row ${r.keys}`);
  for (const r of rt) for (const l of r.keys) ok(touchLabels.has(l), `${id} ${r.slot}: touch row shows ${l}, not a touch button`);
}
// EASY3 (leo 2026-12-27 "the move list also need to change"): on Easy every one of the nine shows its own keys first, then the roll, on both sides
// TEACH2 (leo 2026-12-30): phone buttons carry the plain names
const EK = { special: 'O', rise: 'S+O', back: 'A+O', special2: 'O+J', rise2: 'S+O+J', back2: 'A+O+J', sup1: 'O+I', sup: 'A+O+I', sup3: 'S+O+I' };
const ET = { special: 'Special', rise: '\u25bc+Special', back: '\u25c0+Special', special2: 'Special 2', rise2: '\u25bc+Special 2', back2: '\u25c0+Special 2', sup1: 'Super', sup: '\u25c0+Super', sup3: '\u25bc+Super' };
for (const p of S.PAINTERS) for (const face of [1, -1]) for (const touch of [false, true]) for (const r of SC.commandRows(p, touch ? tb : kb, touch, true, face)) {
  if (r.slot === 'def') continue;
  let w = (touch ? ET : EK)[r.slot]; if (face < 0) w = w.replace('A+', 'D+').replace('\u25c0', '\u25b6');
  const cut = r.keys.indexOf('~'); ok(r.keys.slice(0, cut).join('') === w && r.keys.length - cut === (/^sup/.test(r.slot) ? 9 : 6), `${p.id} ${r.slot} Easy, side ${face}${touch ? ', touch' : ''}: ${r.keys.join(' ')}`);
}
// 2. a rebind changes the list: LP on F, LK on ; (punch rows read F/I, kick rows ;/K)
const m = Object.assign({}, SC.DEFAULT_KEYS); delete m.KeyU; delete m.KeyJ; m.KeyF = 'lp'; m.Semicolon = 'lk';
const rr = SC.commandRows(S.PAINTERS[0], SC.keyBindings(m), false);
{ const re = SC.commandRows(S.PAINTERS[0], SC.keyBindings(m), false, true); ok(re[1].keys.slice(0, 3).join('') === 'O+;', 'the Easy keys do not follow a rebind: ' + re[1].keys); }
ok(rr[0].keys.includes('F/I') && rr[1].keys.includes(';/K'), 'command list does not follow rebound keys ' + JSON.stringify([rr[0].keys, rr[1].keys]));
// 2b. a key map saved before (with O = SP) keeps its other keys: the unknown action is dropped, not the whole map (EASY1: the freed O becomes the Easy button)
{ const st = {}; globalThis.localStorage = { getItem: k => st[k] || null, setItem: (k, v) => { st[k] = v; } };
  const old = Object.assign({}, SC.DEFAULT_KEYS, { KeyO: 'sp' }); delete old.KeyU; old.KeyF = 'lp'; st['shapeup.keys.v1'] = JSON.stringify(old);
  const got = SC.loadKeys(); ok(got.KeyF === 'lp' && got.KeyO === 'ez' && !Object.values(got).includes('sp'), 'an old saved map with SP is not kept: ' + JSON.stringify(got));
  delete globalThis.localStorage; }
// 3. index.html opens the list for the played painter from pause (key C and the touch ? button)
ok((html.match(/CTL\.show\(scene === 'fight' \? myPainter\(\) : null\)/g) || []).length === 2, 'pause does not open the command list (C and ?)');
ok(/function myPainter\(\) \{ const A = ShapeArcade\.A; return g\.f\[A\.mode === 'online' \? A\.net\.side : 0\]\.p; \}/.test(html), 'myPainter() missing or changed');

// 4. in a browser: opens on the list, Enter goes to how to fight, every line fits the card (phone size), redraws on a rebind
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.setContent('<body style="margin:0"><canvas id=c width=960 height=540></canvas></body>');
  await pg.addScriptTag({ content: fs.readFileSync(path.join(G, 'sim.js'), 'utf8') + ';window.SIMX = window.ShapeSim;' });
  await pg.addScriptTag({ content: fs.readFileSync(path.join(G, 'controls.js'), 'utf8') });
  const res = await pg.evaluate(({ MUT, SLOTS }) => {
    const SC = ShapeControls, P = SIMX.PAINTERS, out = [];
    if (MUT) P[2].rise.name = '';
    const tbs = [['left', '\u25c0'], ['up', '\u25b2'], ['down', '\u25bc'], ['right', '\u25b6'], ['lp', 'Light Punch'], ['hp', 'Heavy Punch'], ['lk', 'Light Kick'], ['hk', 'Heavy Kick'], ['df', 'Guard'], ['throw', 'Throw'], ['ez', 'Special'], ['ez2', 'Special 2'], ['ezs', 'Super']].map(a => ({ k: a[0], label: a[1] }));
    const cx = document.getElementById('c').getContext('2d');
    for (const easy of [false, true]) for (const touch of [false, true]) for (const p of P) {
      const c = SC.createControls({ keymap: Object.assign({}, SC.DEFAULT_KEYS), touch, touchButtons: tbs, easyLess: 20, mode: easy ? { easy: true, known: true } : undefined });
      c.show(p); c.draw(cx);
      let wide = 0; cx.font = SC.CTRL.CMD_NOTE_FONT; for (const t of c.shownCmd) wide = Math.max(wide, cx.measureText(t).width);
      cx.font = SC.CTRL.CMD_NAME_FONT; for (const t of c.shownCmd) if (t === p.rise.name) wide = Math.max(wide, cx.measureText(t).width);
      let page3 = c.open && c.page === 3, names = SLOTS.slice(0, 6).every(s => c.shownCmd.includes(p[s].name));
      // MORE1: the list has two pages, the six specials and then the supers with the defence
      c.t = 1; const mid = touch ? c.input() : c.key('Enter'); page3 = page3 && mid === 'page' && c.page === 3; names = names && SLOTS.slice(6).every(s => c.shownCmd.includes(p[s].name));
      cx.font = SC.CTRL.CMD_NOTE_FONT; for (const t of c.shownCmd) wide = Math.max(wide, cx.measureText(t).width);
      c.t = 1; const next = touch ? c.input() : c.key('Enter');
      out.push({ id: p.id, touch, page3, names, toHow: next === 'page' && c.page === 0, wide: Math.round(wide) });
      if (!touch) { const k = SC.createControls({ keymap: Object.assign({}, SC.DEFAULT_KEYS) }); k.show(p); k.t = 1; out[out.length - 1].esc = k.key('Escape') === 'close' && !k.open; }
    }
    const plain = SC.createControls({ keymap: Object.assign({}, SC.DEFAULT_KEYS) }); plain.show();
    return { out, plain: plain.page === 0 };
  }, { MUT: !!process.env.MUT, SLOTS });
  await b.close();
  for (const r of res.out) {
    ok(r.page3 && r.names, `${r.id}${r.touch ? ' touch' : ''}: card did not open on the command list with its names`);
    ok(r.toHow, `${r.id}${r.touch ? ' touch' : ''}: Enter / tap did not go on to how to fight`);
    ok(r.wide <= 880, `${r.id}${r.touch ? ' touch' : ''}: a line is ${r.wide} px, wider than the card`);
    if (!r.touch) ok(r.esc, `${r.id}: Esc did not close the command list`);
  }
  ok(res.plain, 'the card without a painter (after the opening) no longer opens on how to fight');
  ok(errs.length === 0, 'page errors ' + errs.join('|'));
  console.log(`MOVELIST CHECK: ${fails ? 'FAIL ' + fails : 'PASS'} (${passes} of ${passes + fails})`);
  process.exitCode = fails ? 1 : 0;
})();
