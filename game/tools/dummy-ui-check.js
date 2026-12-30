// Training dummy, in the real page: menu by keyboard, touch (360 px portrait and 640x360 landscape) and gamepad; lessons first and kept; pause and exit still work.
// Usage: node tools/dummy-ui-check.js [out dir for pictures] [desktop|portrait|landscape: that one only]
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const G = path.join(__dirname, '..'), OUT = process.argv[2] || '', T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = G + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) { fails.push(m); console.log('FAIL ' + m); } };
const DEVS = [['desktop', { viewport: { width: 960, height: 540 } }], ['portrait', { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['landscape', { viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }]];
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (const [dev, opt] of DEVS.filter(d => !process.argv[3] || d[0] === process.argv[3])) {
    const touch = !!opt.hasTouch, ctx = await b.newContext(opt), pg = await ctx.newPage(), K = pg.keyboard, ev = (f, a) => pg.evaluate(f, a);
    pg.on('pageerror', e => chk(false, dev + ': page error ' + e.message));
    const shot = async s => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await pg.screenshot({ path: path.join(OUT, dev + '-' + s + '.png') }); } };
    const until = f => pg.waitForFunction(f, null, { timeout: 60000 }).then(() => true, () => false), fr = () => ev(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    // a fake standard pad, present from the start; buttons are set by the test
    await pg.addInitScript(() => { window.PAD = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.PAD]; });
    await pg.goto('http://localhost:' + srv.address().port + '/'); await until(() => typeof ShapeDummy !== 'undefined' && typeof CTL !== 'undefined' && scene === 'opening');
    const go = async () => { await ev(() => { CTLMODE.easy = true; CTLMODE.known = true; cardOpen = false; ShapeArcade.A.mode = 'training'; scene = 'select'; pick = 0; startMatch(); }); chk(await until(() => scene === 'fight' && bannerT <= 0), dev + ': no training fight'); await fr(); };
    await go();
    const st = () => ev(() => ({ open: ShapeDummy.open, act: ShapeDummy.D.act, move: ShapeDummy.D.move, who: ShapeDummy.D.who, paused, scene, cpu, coach: COACH.id, i: LES.i, vis: (q => q && getComputedStyle(q).display !== 'none')(document.getElementById('dummymenu')) }));
    let s = await st(); chk(s.act === 'lessons' && s.i === 0 && await ev(() => LES.ids[0] === 'punch') && !s.open, dev + ': Training does not start with the lessons');
    // TEACH2 (leo 2026-12-30): the punches come first and need no coach; the one after them does
    await ev(() => { LES.i = 1; LES.tick = 0; }); await fr(); chk((await st()).coach === 'easy', dev + ': the coach does not start with the second lesson'); await shot('1-lessons');
    const open = () => touch ? pg.tap('#dummybtn') : K.press('Tab');
    // one step of a row: 0 dummy, 1 move, 2 painter
    let row = 0;
    const step = async (r, d) => {
      if (touch) { await pg.locator('#dummymenu button').nth(r * 2 + (d > 0 ? 1 : 0)).tap(); return; }
      while (row !== r) { await K.press('ArrowDown'); row = await ev(() => [...document.querySelectorAll('#dummymenu button')].slice(0, 6).filter((_, i) => i % 2 === 0).findIndex(q => q.parentElement.style.background !== '')); if (row < 0) row = 3; }
      await K.press(d > 0 ? 'ArrowRight' : 'ArrowLeft');
    };
    const close = async () => { if (touch) await pg.locator('#dummymenu button').last().tap(); else await K.press('Enter'); row = 0; await fr(); };
    await open(); await fr(); s = await st(); chk(s.open && s.vis && s.paused, dev + ': the menu does not open and pause'); await shot('2-menu');
    // sizes, inside the screen, no text cut
    const small = await ev(t => { const o = []; for (const q of document.querySelectorAll('#dummymenu button, #dummybtn')) { const r = q.getBoundingClientRect(); if (!r.width) continue; if (r.width < 44 || r.height < 44) o.push(q.textContent + ' ' + r.width + 'x' + r.height); if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) o.push(q.textContent + ' off screen'); } const x = document.querySelector('#dummymenu > div'); if (x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1) o.push('menu scrolls'); return o; });
    chk(!small.length, dev + ': menu ' + small.join(', '));
    const f0 = await ev(() => g.frame); await pg.waitForTimeout(200); chk(await ev(() => g.frame) === f0, dev + ': the fight runs behind the menu');
    await ev(() => { document.dispatchEvent(new Event('visibilitychange')); }); await fr(); chk((await st()).paused, dev + ': back from another tab the fight runs behind the menu');
    // stand, block
    await step(0, 1); chk((await st()).act === 'stand', dev + ': stand not chosen'); await step(0, 1); await close();
    s = await st(); chk(s.act === 'block' && !s.open && !s.paused && !s.vis && s.coach === '', dev + ': block not on, or still paused ' + JSON.stringify(s)); await fr(); await shot('3-block');
    chk(await ev(() => ShapeDummy.chip.includes(keyLabel('throw')) && !/[{}]/.test(ShapeDummy.chip)), dev + ': the block line lacks the throw keys');
    // the real punch button on a blocking dummy: blocked
    await ev(() => { window.HITS = []; const old = g.onHit; g.onHit = function (_, a, d, mv, dm, bl) { HITS.push([a.side, mv, bl]); if (old) return old.apply(this, arguments); }; g.f[1].x = 480; g.f[0].x = 410; });
    if (touch) { await ev(() => { keys.lp = true; }); await until(() => g.f[0].st === S.ST.MOVE); await ev(() => { keys.lp = false; }); } else await K.press('KeyU', { delay: 80 });
    chk(await until(() => HITS.length > 0) && await ev(() => HITS[0][0] === 0 && HITS[0][2] === true), dev + ': the punch was not blocked ' + JSON.stringify(await ev(() => HITS)));
    // attack: hits the standing player
    await open(); await step(0, 1); await step(0, 1); await close(); chk((await st()).act === 'attack', dev + ': attack not on'); await ev(() => { HITS.length = 0; });
    chk(await until(() => HITS.some(h => h[0] === 1)), dev + ': the dummy never hit'); await shot('4-attack');
    // repeat a chosen move of another painter; the lessons stay where they were
    await open(); await step(0, 1); for (let i = 0; i < 6; i++) await step(1, 1); s = await st(); chk(s.act === 'repeat' && s.move === 'special', dev + ': move not chosen ' + s.move);
    const who = s.who; await step(2, 1); s = await st(); chk(s.who !== who && s.who !== 0, dev + ': painter not changed'); await fr(); await shot('5-repeat-menu'); await close();
    chk(await until(() => scene === 'fight' && bannerT <= 0) && (s = await st()).cpu === s.who && s.act === 'repeat', dev + ': the new painter did not come');
    chk(await until(() => g.f[1].st === S.ST.MOVE && g.f[1].mv === S.MV.SPECIAL), dev + ': the special is not repeated'); await fr(); await shot('6-repeat');
    chk(await ev(() => ShapeDummy.chip.includes(P[ShapeDummy.D.who].special.name)), dev + ': the line does not name the move');
    // the player's own painter can be the dummy too
    await open(); for (let i = 0; i < 6 && (await st()).who !== 0; i++) await step(2, 1); await close(); chk(await until(() => scene === 'fight' && bannerT <= 0) && await ev(() => g.f[0].p === g.f[1].p), dev + ': no dummy of the same painter'); await shot('9-same');
    // gamepad: Back opens; the button that closes the menu does not also attack
    await ev(() => { ShapeArcade.A.pads = true; PAD.buttons[8].pressed = true; }); await fr(); chk((await st()).open, dev + ': pad Back does not open the menu');
    await ev(() => { PAD.buttons[8].pressed = false; PAD.buttons[0].pressed = true; window.F0 = g.frame; g.f[0].x = 100; ShapeDummy.close(); }); await until(() => g.frame >= F0 + 8); chk(await ev(() => g.f[0].st !== S.ST.MOVE), dev + ': closing with A also kicked'); await ev(() => { PAD.buttons[0].pressed = false; });
    // the whole menu by gamepad (settings.js turns the pad into the menu's keys): Back opens, D-pad changes, A closes without a kick, B closes too
    const tapPad = async i => { await ev(i => { PAD.buttons[i].pressed = true; }, i); await fr(); await ev(i => { PAD.buttons[i].pressed = false; }, i); await fr(); };
    await ev(() => window.dispatchEvent(new Event('gamepadconnected'))); await tapPad(8); s = await st(); chk(s.open && s.act === 'repeat', dev + ': pad Back lost the menu ' + JSON.stringify(s));
    await tapPad(15); await tapPad(15); chk((await st()).act === 'stand', dev + ': pad right does not change the dummy, ' + (await st()).act);
    await ev(() => { g.f[0].x = 100; PAD.buttons[0].pressed = true; }); await fr(); s = await st(); chk(!s.open && !s.paused, dev + ': pad A does not close the menu'); await ev(() => { window.F0 = g.frame; }); await until(() => g.frame >= F0 + 8); chk(await ev(() => g.f[0].st !== S.ST.MOVE), dev + ': pad A closed the menu and kicked'); await ev(() => { PAD.buttons[0].pressed = false; }); await fr();
    await tapPad(8); await tapPad(14); await tapPad(1); s = await st(); chk(!s.open && !s.paused && s.act === 'lessons', dev + ': pad B does not close the menu');
    await open(); for (let i = 0; i < 5; i++) await step(0, 1); await close(); chk((await st()).act === 'repeat', dev + ': repeat not back on');
    // back to the lessons: they go on; all done: the card says what is next
    await open(); await step(0, 1); await close(); s = await st(); await fr(); chk((await st()).act === 'lessons' && (await st()).coach === 'easy', dev + ': the lessons did not come back');
    await ev(() => { LES.i = LES.text.length; }); await fr(); await shot('7-all-done');
    // pause and exit
    if (touch) {
      chk(await ev(() => { const r = CTL.helpBtn.getBoundingClientRect(), q = document.getElementById('dummybtn').getBoundingClientRect(); return q.right <= r.left; }), dev + ': DUMMY sits on the ? button');
      await ev(() => CTL.helpBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))); await fr(); chk(await ev(() => cardOpen && getComputedStyle(document.getElementById('dummybtn')).display === 'none'), dev + ': ? does not open the card, or DUMMY stays over it');
      await ev(() => { cardDone(); }); await fr(); chk((await st()).paused, dev + ': not paused after the card');
      const M = await ev(() => { const r = cv.getBoundingClientRect(), m = VIEW.PAUSE_MENU_BOX; if (PHONE.up) { const q = document.querySelectorAll('#phb button')[1].getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; } return [r.left + (m[0] + m[2] / 2) / 960 * r.width, r.top + (m[1] + m[3] / 2) / 540 * r.height]; }); await pg.touchscreen.tap(M[0], M[1]);
    } else {
      await K.press('Escape'); await fr(); chk((await st()).paused, dev + ': Esc does not pause'); await shot('8-pause'); await K.press('Tab'); await fr(); chk((await st()).open, dev + ': Tab on the pause screen does not open the menu');
      await K.press('Escape'); await fr(); s = await st(); chk(!s.open && !s.paused, dev + ': Esc does not close the menu'); await K.press('KeyP'); await fr(); await K.press('KeyQ');
    }
    await fr(); s = await st(); chk(s.scene === 'menu' && !s.open, dev + ': no exit to the menu, scene ' + s.scene);
    if (touch) chk(await ev(() => getComputedStyle(document.getElementById('dummybtn')).display === 'none'), dev + ': DUMMY shows on the menu');
    // not in another mode
    await ev(() => { ShapeArcade.A.mode = 'cpu'; scene = 'select'; startMatch(); }); await until(() => scene === 'fight' && bannerT <= 0); await K.press('Tab'); await fr(); chk(!(await st()).open, dev + ': the menu opens outside Training'); await ctx.close();
  }
  await b.close(); srv.close();
  console.log(`DUMMY UI CHECK: ${fails.length ? 'FAIL' : 'PASS'} ${n - fails.length} of ${n}`); process.exitCode = fails.length ? 1 : 0;
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
