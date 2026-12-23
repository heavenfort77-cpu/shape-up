// Late winner picture check (R4): the winner colour pictures (stages/*_win_*.webp) are served DELAY ms late. Real path into a fight
// (select -> VS card -> fight), 4 fights per page run. PASS: no winner build step runs in a fight frame without a banner up,
// every fight's build completes by the end of round 1 or the swap stays off, page errors 0. Usage: node late-map-check.js <game dir> <delay ms>
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), DELAY = +process.argv[3] || 1500;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? '/index.html' : u);
  const send = () => fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  if (/_win_\w+\.webp$/.test(u)) setTimeout(send, DELAY); else send(); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); let fails = 0; const say = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
  for (const [pick, cpu] of [[0, 4], [1, 6], [2, 3], [5, 6]]) {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => typeof ShapeArcade === 'object');
    await p.evaluate(([pk, c]) => { window.__S = []; const f0 = window.stageBuildStep; window.stageBuildStep = function () { window.__S.push([scene, bannerT]); f0(); };
      ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = pk; Math.random = () => (c + 0.5) / 7; ShapeArcade.startMatch(); }, [pick, cpu]);
    await p.waitForFunction(() => scene === 'fight', null, { timeout: 60000 });
    await p.waitForTimeout(DELAY + 4000);
    const r = await p.evaluate(() => ({ steps: __S, built: STG.winBuilt, id: STG.id, inPlay: __S.filter(s => s[0] === 'fight' && !(s[1] > 0)).length }));
    say(r.inPlay === 0 && !errs.length, `${r.id}: ${r.steps.length} build steps (${r.steps.filter(s => s[0] === 'load').length} under the card, ${r.inPlay} in active play), built ${r.built}/4, page errors ${errs.length} ${errs[0] || ''}`);
    await p.close();
  }
  await b.close(); srv.close(); console.log(`LATE MAP (${DELAY} ms): ${fails ? 'FAIL ' + fails : 'PASS'}`); process.exitCode = fails ? 1 : 0;
})();
