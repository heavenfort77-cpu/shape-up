// M3 key pause check (FP1 M3): on a keyboard (1280x720), in Training and in a versus-CPU fight:
// P pauses and stays in the fight, P resumes and the fight steps, Esc pauses and resumes the same way,
// Q on the pause screen reaches the menu. Texts: PAUSE_KEYS names P and Q, LESSON_ALL names Q,.
// Usage: node tools/key-pause-check.js [file, default build/shape-up.html]
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), FILE = process.argv[2] || 'build/shape-up.html';
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/' + FILE;
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8783);
const fails = []; let checks = 0;
const chk = (c, m) => { checks++; if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8783/'); await pg.waitForTimeout(1200);
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const press = async k => { await pg.keyboard.press(k); await wait(250); };
  const live = async () => { const s0 = await ev(() => window.__steps); await pg.waitForFunction(s => window.__steps > s + 10, s0, { timeout: 8000 }).catch(() => {}); return (await ev(() => window.__steps)) > s0 + 10; };
  const st = () => ev(() => ({ scene, paused, mode: ShapeArcade.A.mode, done: ShapeArcade.match.done }));
  for (const mode of ['training', 'cpu']) {
    await ev(m => { cardOpen = false; paused = false; ShapeArcade.A.mode = m; scene = 'select'; pick = 0; startMatch(); }, mode);
    await pg.waitForFunction(() => scene === 'fight', null, { timeout: 15000 }).catch(() => {});
    await ev(() => { if (!window.__steps) { window.__steps = 0; const o = S.step; S.step = function () { window.__steps++; return o.apply(this, arguments); }; } });
    chk(await live(), mode + ': fight not live');
    for (const k of ['KeyP', 'Escape']) {
      await press(k); let s = await st();
      chk(s.scene === 'fight' && s.paused && s.mode === mode && !s.done, `${mode} ${k}: did not pause in the fight ` + JSON.stringify(s));
      const n0 = await ev(() => window.__steps); await wait(500);
      chk(await ev(n => window.__steps === n, n0), `${mode} ${k}: the sim stepped while paused`);
      await press(k); s = await st();
      chk(s.scene === 'fight' && !s.paused, `${mode} ${k} again: did not resume ` + JSON.stringify(s));
      chk(await live(), `${mode} ${k} again: fight did not step after resume`);
    }
    // Q only acts on the pause screen
    await press('KeyQ'); chk((await st()).scene === 'fight', mode + ': Q left an unpaused fight');
    await press('KeyP'); await press('KeyQ'); const s = await st();
    chk(s.scene === 'menu' && !s.paused, mode + ': P then Q did not reach the menu ' + JSON.stringify(s));
  }
  const tx = await ev(() => ({ pk: VIEW.PAUSE_KEYS, all: VIEW.LESSON_ALL}));
  chk(/\bP\b/.test(tx.pk) && /\bQ\b/.test(tx.pk) && /menu/i.test(tx.pk), 'PAUSE_KEYS does not name P and Q: menu: ' + tx.pk);
  chk(/\bQ\b/.test(tx.all), 'LESSON_ALL does not name Q: ' + tx.all);
  chk(!/Esc: menu/.test(tx.all), 'LESSON_ALL still says Esc: menu (Esc only pauses): ' + tx.all);
  chk(errs.length === 0, 'page errors ' + errs.join('|'));
  await b.close(); srv.close();
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`KEY PAUSE CHECK: ${fails.length ? 'FAIL' : 'PASS'} (${checks - fails.length} of ${checks})`);
  process.exit(fails.length ? 1 : 0);
})();
