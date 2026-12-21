const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/mnt/project-files/game'; const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(8781);
(async () => { const b = await chromium.launch(); let hits = 0;
for (let run = 0; run < 10; run++) { const pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  await pg.goto('http://localhost:8781/index.html');
  await pg.evaluate(([k, a]) => { VIEW.STAGE_ART = a; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = k; window.__err = ''; for (const [o, k] of [[window, 'draw'], [ShapeArcade, 'steps'], [window, 'sceneAudio'], [window, 'lessonStep']]) { const f = o[k]; o[k] = function () { try { return f.apply(this, arguments); } catch (e) { window.__stk = window.__stk || (k + ': ' + e.stack); throw e; } }; } setInterval(() => { if (scene === 'error' && !window.__err) window.__err = banner + ' @frame ' + g.frame; }, 50); }, [4, false]);
  await pg.keyboard.press('Enter');
  const mash = setInterval(() => { const ks = ['KeyD', 'KeyA', 'KeyJ', 'KeyK', 'KeyL', 'KeyW', 'KeyI']; const k = ks[(Math.random() * ks.length) | 0]; pg.keyboard.down(k).then(() => setTimeout(() => pg.keyboard.up(k).catch(() => {}), 90)).catch(() => {}); }, 120);
  await pg.waitForTimeout(20000); clearInterval(mash);
  const e = await pg.evaluate(() => window.__err && (window.__err + '\n' + window.__stk)); console.log('run', run, e || 'no error'); if (e) hits++; await pg.close(); }
await b.close(); srv.close(); })();
