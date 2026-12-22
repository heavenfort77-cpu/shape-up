// COLOR1 capture: real page + painted stage, one scripted exchange per matchup, saves full frame and stage-only frame.
// Usage: node color-cap.js <gameDir> <outDir> <pairs p0-p1,...>
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2]), out = process.argv[3], pairs = process.argv[4].split(',').map(s => s.split('-').map(Number));
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : 'image/webp' }); r.end(d); } }); });
// frames saved: neutral, light hit, special out, special hit, super
const SHOTS = [2, 22, 74, 100, 172, 190];
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); let bad = 0;
  for (const [p, c] of pairs) {
    const pg = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto(`http://localhost:${srv.address().port}/index.html`);
    await pg.waitForFunction(() => typeof MFR !== 'undefined' && MFR.every(fr => fr.every(o => o.img || !o.w)), null, { timeout: 120000 });
    await pg.evaluate(([p, c]) => { pick = p; cpu = c; S.resetRound(g, pick, cpu); ShapeArcade.steps = () => {}; loadStage(P[p].id, P[p].id, P[c].id); newRound(); scene = 'fight'; }, [p, c]);
    await pg.waitForFunction(() => STG.ready >= 4, null, { timeout: 60000 });
    await pg.evaluate(() => { window.requestAnimationFrame = () => 0; });
    await new Promise(r => setTimeout(r, 200));
    await pg.evaluate(() => { S.resetRound(g, pick, cpu); newRound(); bannerT = 0; g.f[0].x = 410; g.f[1].x = 500; camUpdate(1); window.__i = [S.makeInput(), S.makeInput()]; });
    const res = await pg.evaluate((SHOTS) => {
      const o = [], cv = document.querySelector('canvas'), [i0, i1] = __i;
      for (let f = 0; f <= SHOTS[SHOTS.length - 1]; f++) {
        i0.light = f >= 4 && f <= 7; i0.special = f >= 50 && f <= 53; i0.sup = f >= 140 && f <= 143;
        i1.special = f >= 56 && f <= 59;
        if (f === 0) for (let t = 0; t < 32; t++) if (t < 9 || t > 22) g.tiles[t] = t < 16 ? 0 : 1;
        if (f === 138) for (let t = 0; t < 32; t++) g.tiles[t] = t < 22 ? 0 : 1;
        S.step(g, i0, i1); FEEL.step(1 / 60); camUpdate(1 / 60); stageTiles(1 / 60); bannerT = 0;
        if (SHOTS.includes(f)) { draw(); const full = cv.toDataURL(); cx.setTransform(1, 0, 0, 1, 0, 0); drawStage(); o.push([f, full, cv.toDataURL(), STG.ready]); }
      } return o;
    }, SHOTS);
    const n = await pg.evaluate(() => P[pick].id + '_' + P[cpu].id);
    for (const [f, a, s] of res) { fs.writeFileSync(`${out}/${n}_f${f}.png`, Buffer.from(a.split(',')[1], 'base64')); fs.writeFileSync(`${out}/${n}_f${f}_stage.png`, Buffer.from(s.split(',')[1], 'base64')); }
    console.log(n, res.length, 'ready', res[0][3], errs.length ? 'ERR ' + errs[0] : 'ok'); if (errs.length) bad = 1; await pg.close();
  }
  await b.close(); srv.close(); console.log('COLOR-CAP:', bad ? 'FAIL' : 'PASS');
})().catch(e => { console.log('COLOR-CAP: FAIL', e.message); process.exit(1); });
