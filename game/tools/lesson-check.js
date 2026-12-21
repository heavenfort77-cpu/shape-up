// T1 lesson check: plays the built game headless with REAL key presses: menu -> Training -> select -> fight,
// then does each lesson the way the panel tells a player, and checks that the panel ticks it and moves on.
// Usage: node tools/lesson-check.js [file, default build/shape-up.html]
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), FILE = process.argv[2] || 'build/shape-up.html';
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/' + FILE; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8779);
const fails = []; const chk = (c, m) => { if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8779/'); await pg.waitForTimeout(1200);
  const K = pg.keyboard, wait = ms => pg.waitForTimeout(ms), ev = f => pg.evaluate(f);
  const tap = async (k, ms = 50) => { await K.down(k); await wait(ms); await K.up(k); };
  // opening -> controls card (2 pages) -> menu
  await tap('Space'); await pg.waitForFunction(() => scene !== 'opening', null, { timeout: 15000 }).catch(() => {});
  for (let i = 0; i < 6 && await ev(() => scene !== 'menu'); i++) { await wait(400); await tap('Enter'); }
  chk(await ev(() => scene === 'menu'), 'menu not reached');
  // the menu lists Training: walk down to it with real keys
  let found = false;
  for (let i = 0; i < 6 && !found; i++) { found = await ev(() => (() => { const C = ShapeArcade.AR_CONFIG, M = C.MODES.filter(m => m !== 'local' || C.LOCAL_2P); return M[ShapeArcade.A.menu] === 'training'; })()); if (!found) { await tap('ArrowDown'); await wait(120); } }
  if (process.env.LESSON_SHIM && !found) { await ev(() => { ShapeArcade.A.menu = 0; }); }
  chk(found || !!process.env.LESSON_SHIM, 'Training not found in the menu');
  await tap('Enter'); await wait(400); await tap('Enter');
  await pg.waitForFunction(() => scene === 'fight', null, { timeout: 15000 }).catch(() => {});
  // LESSON_SHIM (before arcade.js has Training): an idle dummy in any fight, for testing the lesson panel only
  if (process.env.LESSON_SHIM) { await pg.waitForFunction(() => scene === 'fight', null, { timeout: 20000 }).catch(() => {}); await ev(() => { ShapeCPU.cpuInput = function () {}; ShapeArcade.A.mode = 'training'; LES.i = 0; }); }
  chk(await ev(() => scene === 'fight' && ShapeArcade.A.mode === 'training'), 'training fight did not start');
  await pg.waitForFunction(() => bannerT <= 0, null, { timeout: 15000 }).catch(() => {});
  await wait(400);
  const lesson = () => ev(() => LES.i), close = async (d) => { for (let i = 0; i < 80 && await ev(() => g.f[1].x - g.f[0].x) > d; i++) { await K.down('KeyD'); await wait(60); } await K.up('KeyD'); await wait(150); };
  const doLesson = {
    combo: async () => { await close(100); await tap('KeyJ', 40); await wait(70); await tap('KeyK', 120); },
    crouch: async () => { await K.down('KeyS'); await wait(250); await K.up('KeyS'); },
    dash: async () => { await tap('KeyA', 40); await wait(400); await tap('KeyD', 40); await wait(160); await tap('KeyD', 40); },
    air: async () => { await tap('KeyW', 60); await wait(150); await tap('KeyJ', 60); },
    throw: async () => { await close(80); await tap('KeyU', 60); },
    motion: async () => { await K.down('KeyS'); await wait(50); await K.down('KeyD'); await wait(50); await K.up('KeyS'); await wait(40); await tap('KeyK', 60); await K.up('KeyD'); },
  };
  // FP1: every lesson line fits inside the 620 px panel (600 px text room) at the panel's font
  const wide = await ev(() => { const c = document.createElement('canvas').getContext('2d'); c.font = 'bold 19px system-ui'; return LES.text.filter(t => c.measureText(t).width > 600); });
  chk(wide.length === 0, 'lesson text wider than the panel: ' + wide.join(' | '));
  const ids = await ev(() => VIEW.LESSON_LIST.map(l => l[0]));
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
