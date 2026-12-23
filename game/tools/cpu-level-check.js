// CPU level check (EASY2): in a real page, desktop keys and phone taps. 1 Easy controls start with the Easy CPU, Classic with Normal; a player who
// already had Easy controls and the default CPU is moved to Easy once; Hard is never touched; a level set afterwards stays, also after a reload.
// 2 the CPU button steps the level by tap on a phone and is 44 px or more high; left/right still work. 3 a ladder run starts with learning on, and
// a new run starts over. Usage: node tools/cpu-level-check.js [folder for screenshots]
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg' };
let fails = 0, n = 0; const check = (ok, t) => { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t}`); };
const level = p => p.evaluate(() => ShapeModes.MODES_CONFIG.DIFFICULTY);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, r)); const url = `http://127.0.0.1:${srv.address().port}/index.html`, browser = await chromium.launch(), errs = [];
  const KEYS = { width: 960, height: 540 }, PHONE = { width: 844, height: 390 };
  // open a page with saved settings and go to the menu; choice: the key pressed on the Easy / Classic page (null = already known)
  async function menu(phone, store, choice) {
    const ctx = await browser.newContext({ viewport: phone ? PHONE : KEYS, hasTouch: phone, isMobile: phone }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(s => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in s) localStorage.setItem(k, s[k]); } }, store); await p.goto(url); await into(p, choice); return p;
  }
  async function into(p, choice) {
    await p.waitForFunction(() => typeof ShapeArcade === 'object', null, { timeout: 30000 });
    for (let i = 0; i < 60 && await p.evaluate(() => scene !== 'menu'); i++) {
      if (await p.evaluate(() => cardOpen && CTL.page === 4)) { await p.keyboard.press(choice || 'ArrowLeft'); await p.waitForTimeout(100); if (OUT && choice === 'ArrowLeft') await p.screenshot({ path: path.join(OUT, 'choice.png') }); }
      await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    }
    await p.waitForFunction(() => scene === 'menu', null, { timeout: 15000 }); await p.waitForTimeout(300);
  }
  const E = { 'shapeup.controls.v1': 'easy' }, K = { 'shapeup.controls.v1': 'classic' };
  try {
    let p = await menu(false, {}, 'ArrowLeft'); check(await level(p) === 'easy', 'new player picks Easy controls: CPU ' + await level(p)); if (OUT) await p.screenshot({ path: path.join(OUT, 'menu.png') });
    await p.keyboard.press('ArrowRight'); check(await level(p) === 'normal', 'right key after that: CPU ' + await level(p));
    await p.reload(); await into(p); check(await level(p) === 'normal', 'the level the player set stays after a reload: CPU ' + await level(p));
    const run = () => p.evaluate(() => { const A = ShapeArcade.A, t = A.L && A.L.track; return t ? { push: t.push, fight: t.fight, frames: t.frames } : null; });
    await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); const r = await run();
    check(!!r && r.frames === 0 && r.fight === 0, 'a ladder run starts with learning on, nothing learned: ' + JSON.stringify(r));
    await p.keyboard.press('Enter'); const live = await p.waitForFunction(() => scene === 'fight' && ShapeArcade.A.L.track.frames > 60, null, { timeout: 60000 }).then(() => true, () => false);
    check(live && await p.evaluate(() => ShapeArcade.A.cpu.track === ShapeArcade.A.L.track), 'the rival in the fight is the one that learns'); await p.context().close();
    p = await menu(false, {}, 'ArrowRight'); check(await level(p) === 'normal', 'new player picks Classic controls: CPU ' + await level(p)); await p.context().close();
    p = await menu(false, E); check(await level(p) === 'easy', 'returning player with Easy controls who never set a level: CPU ' + await level(p)); await p.context().close();
    p = await menu(false, { ...E, 'shapeup.difficulty': 'hard' }); check(await level(p) === 'hard', 'returning player with Easy controls who set Hard: CPU ' + await level(p)); await p.context().close();
    p = await menu(true, K); if (OUT) await p.screenshot({ path: path.join(OUT, 'menu-phone.png') });
    const box = await p.evaluate(() => { const c = [...document.querySelectorAll('canvas')].map(e => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0], B = ShapeArcade.AR_CONFIG.BTN_DIFF, s = c.width / 960; return { x: c.x + (B[0] + B[2] / 2) * s, y: c.y + (B[1] + B[3] / 2) * s, h: B[3] * s }; });
    check(box.h >= 44, `phone: CPU button is ${box.h.toFixed(0)} px high (>= 44)`); const got = []; for (let i = 0; i < 3; i++) { await p.touchscreen.tap(box.x, box.y); await p.waitForTimeout(200); got.push(await level(p)); }
    check(got.join() === 'hard,easy,normal', 'phone: taps step the CPU level: ' + got.join(', ')); await p.context().close();
    check(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | '));
  } catch (e) { check(false, 'stopped: ' + String(e).split('\n')[0]); }
  await browser.close(); srv.close(); console.log(fails ? `CPU LEVEL CHECK: FAIL ${fails} of ${n}` : `CPU LEVEL CHECK: PASS (${n} of ${n})`); process.exitCode = fails ? 1 : 0;
})();
