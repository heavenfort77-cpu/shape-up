// Keyboard focus check: the game inside a frame (as on claude.ai and itch.io) must keep the keyboard. Tab is pressed on the VS card, in the fight's
// controls card, on the pause screen and round the settings panel; after each the fighter must still walk on D. When focus is really taken away
// the "Click the game" line must show, and one click must bring the keys back.
// Usage: node tools/focus-check.js [game folder, default this one]
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const OUTER = '<body style="margin:0"><button id="a">a</button><br><iframe src="/" style="width:960px;height:540px;border:0" allow="autoplay"></iframe><button>b</button>';
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0]; if (u === '/outer') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(OUTER); }
  const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const fails = []; let checks = 0;
const chk = (c, m) => { checks++; if (!c) fails.push(m); };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch(process.env.CHANNEL ? { channel: process.env.CHANNEL, headless: !process.env.HEADED } : {});
  const pg = await b.newPage({ viewport: { width: 1000, height: 640 } }), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:' + srv.address().port + '/outer');
  const fr = pg.frames()[1], K = pg.keyboard, ev = (f, a) => fr.evaluate(f, a), until = (f, a) => fr.waitForFunction(f, a, { timeout: 15000 }).catch(async () => {
    throw new Error('waited 15 s for ' + f + ' in ' + JSON.stringify(await ev(() => ({ scene, paused, cardOpen, bannerT, frame: g && g.frame, set: COMFORT.isOpen, dummy: ShapeDummy.open }))));
  });
  await until(() => typeof ShapeDummy !== 'undefined' && typeof CTL !== 'undefined' && typeof g !== 'undefined' && scene === 'opening');
  const click = () => pg.mouse.click(480, 300);
  // walks on a held D for 12 steps of game time
  const walks = async () => {
    const a = await ev(() => ({ f: g.frame, x: g.f[0].x })); await K.down('KeyD');
    await fr.waitForFunction(n => g.frame > n + 12, a.f, { timeout: 5000 }).catch(() => {});
    await K.up('KeyD'); return (await ev(() => g.f[0].x)) > a.x + 5;
  };
  const enter = async () => {
    await ev(() => { CTLMODE.easy = true; CTLMODE.known = true; cardOpen = false; paused = false; ShapeArcade.A.mode = 'training'; scene = 'select'; pick = 0; startMatch(); });
    await until(() => scene === 'load');
  };
  const live = () => until(() => scene === 'fight' && !(bannerT > 0) && g.frame > 5);
  await click(); await enter();
  // 1: Tab on the VS card
  await K.press('Tab'); await live();
  chk(await walks(), 'Tab on the VS card: the fighter no longer answers the keys');
  await click();
  // 2: Tab on the controls card opened from pause
  await K.press('KeyP'); await K.press('KeyC'); await until(() => cardOpen && CTL.t > 0.3); await K.press('Tab'); await K.press('KeyC');
  await fr.waitForFunction(() => !cardOpen, null, { timeout: 4000 }).catch(() => {}); await K.press('KeyP');
  chk(await ev(() => !cardOpen && !paused), 'Tab on the controls card: the card or the pause stays up');
  await click(); await ev(() => { cardOpen = false; paused = false; }); chk(await walks(), 'after the controls card: no walking');
  // 3: Tab right round the settings panel, both ways
  for (const key of ['Tab', 'Shift+Tab']) {
    await K.press('KeyP'); await until(() => paused); await K.press('KeyO'); await until(() => COMFORT.isOpen); for (let i = 0; i < 14; i++) await K.press(key);
    chk(await ev(() => document.hasFocus() && COMFORT.isOpen), key + ' in the settings: the keyboard left the game');
    await click(); await ev(() => COMFORT.close()); await until(() => !COMFORT.isOpen); await ev(() => { paused = false; });
    chk(await walks(), key + ' after the settings: no walking');
  }
  // 4: focus really taken by the page around the game
  await pg.focus('#a');
  const shown = () => ev(() => { const e = document.getElementById('away'); return !!e && e.style.display === 'block' && e.textContent.length > 0; });
  chk(await shown(), 'keyboard outside the game: no line tells the player to click');
  await click(); chk(!(await shown()), 'the line stays after a click'); chk(await walks(), 'a click does not bring the keys back');
  // 5: Tab still opens the dummy menu
  await K.press('Tab'); chk(await ev(() => ShapeDummy.open), 'Tab does not open the dummy menu in the fight');
  chk(!errs.length, 'page errors ' + errs.slice(0, 2));
  await b.close(); srv.close();
  console.log(fails.length ? 'FAIL focus-check ' + fails.length + ' of ' + checks + '\n  ' + fails.join('\n  ') : 'PASS focus-check ' + checks + ' of ' + checks);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL focus-check ' + e.message.split('\n')[0]); process.exit(1); });
