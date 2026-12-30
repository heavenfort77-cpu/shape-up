// T1 lesson check: plays the built game headless with REAL key presses: menu -> Training -> select -> fight,
// then does each lesson the way the panel tells a player, and checks that the panel ticks it and moves on.
// Usage: node tools/lesson-check.js [file, default build/shape-up.html]
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), FILE = process.argv[2] || 'build/shape-up.html';
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/' + FILE; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(+process.env.PORT || 8779);
const fails = []; const chk = (c, m) => { if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:' + (process.env.PORT || 8779) + '/'); await pg.waitForTimeout(1200);
  const K = pg.keyboard, wait = ms => pg.waitForTimeout(ms), ev = f => pg.evaluate(f);
  const tap = async (k, ms = 50) => { await K.down(k); await wait(ms); await K.up(k); };
  // opening -> controls card (2 pages) -> menu
  await tap('Space'); await pg.waitForFunction(() => scene !== 'opening', null, { timeout: 15000 }).catch(() => {});
  // EASY1: a new visit asks for the controls first and Enter alone picks nothing; LESSON_MODE=easy|classic (default classic) picks one
  for (let i = 0; i < 40 && await ev(() => scene === 'opening'); i++) { await tap('Space'); await wait(250); }
  await pg.waitForFunction(() => cardOpen && CTL.page === 4 && CTL.t > ShapeControls.CTRL.INPUT_GRACE);
  await tap('Enter'); chk(await ev(() => CTL.page === 4 && !CTLMODE.known), 'Enter picked a control choice nobody made');
  await tap(process.env.LESSON_MODE === 'easy' ? 'ArrowLeft' : 'ArrowRight');
  for (let i = 0; i < 6 && await ev(() => scene !== 'menu'); i++) { await wait(400); await tap('Enter'); }
  chk(await ev(() => scene === 'menu'), 'menu not reached');
  // the menu lists Training: walk down to it with real keys
  let found = false;
  for (let i = 0; i < 6 && !found; i++) { found = await ev(() => (() => { const C = ShapeArcade.AR_CONFIG, M = C.MODES; return M[ShapeArcade.A.menu] === 'training'; })()); if (!found) { await tap('ArrowDown'); await wait(120); } }
  if (process.env.LESSON_SHIM && !found) { await ev(() => { ShapeArcade.A.menu = 0; }); }
  chk(found || !!process.env.LESSON_SHIM, 'Training not found in the menu');
  await tap('Enter'); await wait(400); await tap('Enter');
  await pg.waitForFunction(() => scene === 'fight', null, { timeout: 15000 }).catch(() => {});
  // LESSON_SHIM (before arcade.js has Training): an idle dummy in any fight, for testing the lesson panel only
  if (process.env.LESSON_SHIM) { await pg.waitForFunction(() => scene === 'fight', null, { timeout: 20000 }).catch(() => {}); await ev(() => { ShapeCPU.cpuInput = function () {}; ShapeArcade.A.mode = 'training'; LES.i = 0; }); }
  chk(await ev(() => scene === 'fight' && ShapeArcade.A.mode === 'training'), 'training fight did not start');
  await pg.waitForFunction(() => bannerT <= 0, null, { timeout: 15000 }).catch(() => {});
  await wait(400);
  const lesson = () => ev(() => LES.i), close = async (d) => { for (let i = 0; i < 80 && await ev(() => g.f[1].x - g.f[0].x) > d; i++) { await K.down(KC.right); await wait(60); } await K.up(KC.right); await wait(150); };
  // B1: the player's keys come from the page's keymap (first key bound to each action), never hard-coded letters
  const KC = await ev(() => { const o = {}; for (const c in KEYMAP) if (!o[KEYMAP[c]]) o[KEYMAP[c]] = c; return o; });
  const mash = async (code, n) => { for (let i = 0; i < n; i++) { await tap(code, 25); await wait(25); } };
  // 236 rolled with real keys (rival on the right): down, down+right, right, then the button; the family is the played painter's special
  const fam = await ev(() => g.f[0].p.special.btn === 'k' ? { l: 'lk', h: 'hk' } : { l: 'lp', h: 'hp' });
  fam.l = KC[fam.l]; fam.h = KC[fam.h];
  const roll = async (code) => { await K.down(KC.down); await wait(34); await K.down(KC.right); await wait(34); await K.up(KC.down); await wait(34); await tap(code, 40); await K.up(KC.right); await wait(30); };
  const doLesson = {
    // TEACH2: light punch, then heavy punch, up close
    punch: async () => { await close(90); await tap(KC.lp, 50); await wait(500); await tap(KC.hp, 50); await wait(300); },
    // TEACH1: the special's roll (light button); EASY1: the one button, alone, with down, with away
    roll: async () => { await wait(300); await roll(fam.l); },
    easy: async () => { const z = KC.ez; for (const d of [null, KC.down, KC.left]) { if (d) { await K.down(d); await wait(80); } await tap(z, 60); await wait(60); if (d) await K.up(d); await pg.waitForFunction(() => g.f[0].cd === 0 && g.f[0].st === S.ST.IDLE); await wait(100); } },
    // EASY3: the same three with the light kick held
    easy2: async () => { const z = KC.ez; for (const d of [null, KC.down, KC.left]) { if (d) { await K.down(d); await wait(80); } await K.down(KC.lk); await wait(60); await tap(z, 60); await wait(60); await K.up(KC.lk); if (d) await K.up(d); await pg.waitForFunction(() => g.f[0].cd === 0 && g.f[0].st === S.ST.IDLE); await wait(100); } },
    // chain: LP, then HP pressed while the poke hits, then the special's motion + its light button while the heavy hits (leo 12-22: no SP key)
    combo: async () => { await close(100); await tap(KC.lp, 40); await wait(40); await mash(KC.hp, 5); for (let i = 0; i < 3; i++) await roll(fam.l); },
    crouch: async () => { await K.down(KC.down); await wait(250); await K.up(KC.down); },
    dash: async () => { await tap(KC.left, 40); await wait(400); await tap(KC.right, 40); await wait(160); await tap(KC.right, 40); },
    air: async () => { await tap(KC.up, 60); await wait(150); await tap(KC.lp, 60); },
    throw: async () => { await close(80); await K.down(KC.lp); await K.down(KC.lk); await wait(60); await K.up(KC.lp); await K.up(KC.lk); },
// TEACH1 floor: poke until the bar is full, then the super the way the panel says (Easy: the button with the heavy punch; Classic: the roll twice)
    floor: async () => {
      for (let i = 0; i < 40 && await ev(() => g.tiles.reduce((n, v) => n + (v === 0), 0) < 16); i++) { await close(85); await tap(KC.lp, 40); await wait(420); }
      await wait(300); if (await ev(() => CTLMODE.easy)) { await K.down(KC.hp); await tap(KC.ez, 60); await K.up(KC.hp); return; }
      for (let i = 0; i < 2; i++) { await K.down(KC.down); await wait(60); await K.down(KC.right); await wait(60); await K.up(KC.down); await wait(60); if (i) await tap(await ev(() => g.f[0].p.sup.btn === 'k') ? KC.lk : KC.lp, 50); await K.up(KC.right); }
    },
    // TEACH1 guard: press the guard as the line enters the green (the page's own strike count), as the panel says
    guard: async () => { await pg.waitForFunction(() => COACH.gT >= COACH.COACH_CFG.G_LEAD + COACH.COACH_CFG.G_HIT - COACH.COACH_CFG.G_FRESH[0], null, { polling: 'raf', timeout: 30000 }).catch(() => {}); await tap(KC.df, 60); await wait(500); },
    // the heavy special: the same motion ended on the heavy button of the move's family, as the panel says
    heavy: async () => { await wait(300); await roll(fam.h); },
  };
  // FP1: every lesson line fits inside the 620 px panel (600 px text room) at the panel's font
  const wide = await ev(() => { const c = document.createElement('canvas').getContext('2d'); c.font = 'bold 19px system-ui'; return LES.text.filter(t => c.measureText(t).width > 600); });
  chk(wide.length === 0, 'lesson text wider than the panel: ' + wide.join(' | '));
  const ids = await ev(() => LES.ids.slice());
  for (let i = 0; i < ids.length; i++) {
    const shown = await ev(() => LES.text[LES.i]);
    let ok = false;
    for (let tries = 0; tries < 6 && !ok; tries++) {
      await doLesson[ids[i]]();
      for (let w = 0; w < 30 && !ok; w++) { await wait(50); ok = await ev(n => LES.tick > 0 || LES.i > n, i); }
      if (!ok) { await wait(700); }
    }
    chk(ok, `lesson ${i + 1} (${ids[i]}: "${shown}") not ticked after 6 tries`);
    if (!ok) break;
    await pg.waitForFunction(n => LES.i === n, i + 1, { timeout: 5000 }).catch(() => {});
    console.log(`lesson ${i + 1} ${ids[i].padEnd(7)} ticked  ("${shown}")`);
    await wait(600);
  }
  chk(await lesson() === ids.length, 'not every lesson done: at ' + await lesson());
  chk(await ev(() => g.f[1].hp > 0 && scene === 'fight'), 'training dummy was knocked out or the fight ended');
  chk(errs.length === 0, 'page errors ' + errs.join('|'));
  await b.close(); srv.close();
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`LESSON CHECK: ${fails.length ? 'FAIL' : 'PASS'} (${ids.length} lessons, real key presses, ${FILE})`);
  process.exit(fails.length ? 1 : 0);
})();
