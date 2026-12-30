// VS1 check: the painted VS card. All 49 pairings (every painter on both sides, same painter twice), always opaque, picture on both halves,
// missing / hanging pictures, a real fight start, a rematch, the bar, memory. Usage: node tools/vs-check.js [game dir]   SHOTS=dir: also saves pictures
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..')), OUT = process.env.SHOTS;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
let fails = 0, n = 0; const say = (ok, m) => { n++; console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
// mode: '' all files, 'novs' large pictures 404, 'nocards' both sets 404, 'hang' large pictures never answer, 'slow' fighters drip
async function open(b, mode, opt) {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u), vs = u.startsWith('/vs/');
    if (mode === 'hang' && vs) return; if ((mode === 'novs' || mode === 'nocards') && vs || mode === 'nocards' && u.startsWith('/cards/')) { r.writeHead(404); return r.end(); }
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); if (e) return r.end();
      if (mode !== 'slow' || !/^\/frames\/(?!spare)/.test(u)) return r.end(d); let i = 0; const z = Math.ceil(d.length / 40), t = setInterval(() => { r.write(d.subarray(i, i += z)); if (i >= d.length) { clearInterval(t); r.end(); } }, 100); }); });
  await new Promise(ok => srv.listen(0, ok)); const c = await b.newContext(opt || { viewport: { width: 960, height: 540 } }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e).slice(0, 160)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => typeof ShapeVs === 'object' && typeof FR === 'object'); p.end = async () => { await c.close(); srv.closeAllConnections(); srv.close(); }; return p;
}
const pics = p => p.evaluate(() => { scene = 'menu'; ShapeVs.warm(); }).then(() => p.waitForFunction(() => ShapeVs.pics.every(q => q.im), null, { timeout: 40000 }));
const start = (p, a, c) => p.evaluate(([a, c]) => { ShapeArcade.A.mode = 'cpu'; pick = a; const n = P.length; Math.random = () => (((c - a - 1 + n) % n) + 0.5) / (n - 1); ShapeArcade.startMatch(); }, [a, c]);
// colour variety in both outer thirds: a flat fill has a few colours, a painting has hundreds; and no see-through pixel over a magenta ground
const LOOK = () => { const o = document.createElement('canvas'); o.width = 960; o.height = 540; const k = o.getContext('2d', { willReadFrequently: true });
  window.vsLook = t => { k.setTransform(1, 0, 0, 1, 0, 0); k.fillStyle = '#ff00ff'; k.fillRect(0, 0, 960, 540); ShapeVs.draw(k, t, -1, ''); const d = k.getImageData(0, 0, 960, 540).data, L = new Set(), R = new Set(); let see = 0;
    for (let y = 0; y < 400; y += 3) for (let x = 0; x < 960; x += 3) { const i = (y * 960 + x) * 4, q = d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3; if (d[i] > 245 && d[i + 1] < 12 && d[i + 2] > 245) see++; if (x < 300) L.add(q); if (x > 660) R.add(q); } return [see, L.size, R.size]; }; };
(async () => {
  const b = await chromium.launch(); let p = await open(b, '');
  await pics(p); await p.evaluate(LOOK);
  let r = await p.evaluate(() => { let see = 0, min = 1e9, ms = 0; const bad = []; for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++) { const t0 = performance.now(); ShapeVs.begin(i, j); ms = Math.max(ms, performance.now() - t0); for (const t of [0, 0.05, 0.12, 0.2, 0.3, 2]) { const v = vsLook(t); see += v[0]; if (t > 0.25) { min = Math.min(min, v[1], v[2]); if (Math.min(v[1], v[2]) < 60) bad.push(P[i].id + '-' + P[j].id); } } } return { see, min, bad, ms }; });
  say(r.see === 0, `49 pairings x 6 moments: nothing shows through (${r.see} px)`); say(!r.bad.length, `both halves are a painting in 49 of 49 pairings (fewest colours on a side ${r.min}) ${r.bad}`);
  say(r.ms < 60, `painting a pairing blocks at most ${r.ms.toFixed(1)} ms (limit 60)`);
  r = await p.evaluate(() => { const f = CanvasRenderingContext2D.prototype.drawImage; let k = 0; CanvasRenderingContext2D.prototype.drawImage = function () { k++; return f.apply(this, arguments); }; ShapeVs.draw(cx, 1, -1, ''); k = 0; ShapeVs.draw(cx, 1, 0.5, 'x'); const s = k; k = 0; ShapeVs.draw(cx, 0.2, -1, ''); CanvasRenderingContext2D.prototype.drawImage = f; return [s, k]; }); say(r[0] === 4 && r[1] <= 4, `a card frame is ${r[0]} drawImage call when still, ${r[1]} while moving (4, 4: the card is always drawn from its 4 pictures, CARD3)`);
  // the real way in: the card shows, then the fight; then a rematch and another pairing
  for (const [a, c] of [[0, 4], [0, 4], [6, 1]]) { await start(p, a, c); const u = await p.evaluate(() => [scene, ShapeVs.used()]); await p.waitForFunction(() => document.body.classList.contains('vs'), null, { timeout: 5000 }); await p.waitForFunction(() => scene === 'fight', null, { timeout: 40000 }); const v = await p.evaluate(() => [ShapeArcade.LW.t, ShapeArcade.LW.capped]); say(u[0] === 'load' && u[1] === `${a}|${c}|LL` && !v[1], `real fight ${a} against ${c}: card ${u[1]}, up ${v[0].toFixed(2)} s, not capped`); }
  await p.waitForTimeout(100); say(!await p.evaluate(() => document.body.classList.contains('vs')), 'the touch pad is back in the fight');
  say(!p.errs.length, 'no page errors ' + p.errs); await p.end();
  for (const [m, want] of [['novs', 'SS'], ['hang', 'SS'], ['nocards', 'CC']]) {
    p = await open(b, m); if (m !== 'nocards') await p.waitForFunction(() => CARD_IMG.every(i => i.complete && i.naturalWidth)); await p.evaluate(() => { scene = 'menu'; ShapeVs.warm(); }); await p.waitForTimeout(500); await p.evaluate(LOOK); await start(p, 3, 5);
    r = await p.evaluate(() => [ShapeVs.used(), vsLook(1)]); const f = await p.waitForFunction(() => scene === 'fight', null, { timeout: 40000 }).then(() => true, () => false);
    say(r[0] === '3|5|' + want && r[1][0] === 0 && Math.min(r[1][1], r[1][2]) > (want === 'CC' ? 12 : 60) && f && !p.errs.length, `${m}: card ${r[0]}, colours ${r[1][1]}/${r[1][2]}, fight starts ${f} ${p.errs}`); await p.end();
  }
  // a slow download: the bar shows
  p = await open(b, 'slow'); await start(p, 2, 0); r = await p.waitForFunction(() => scene === 'load' && ShapeArcade.LW.t > 1.2 && FR.busy() && cv.getContext('2d').getImageData(3, 535, 1, 1).data[0] > 200, null, { timeout: 30000 }).then(() => true, () => false); say(r, 'slow download: the progress bar shows'); if (OUT) await p.screenshot({ path: OUT + '/bar.png' }); await p.end();
  if (OUT) for (const [name, opt] of [['desktop', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }], ['landscape', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }], ['portrait', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }]]) {
    p = await open(b, '', opt); await pics(p); for (const [a, c] of name === 'desktop' ? [['swirl', 'wave'], ['grid', 'howl'], ['mosaic', 'constellation'], ['howl', 'swirl'], ['dot', 'dot']] : [['swirl', 'wave']]) {
      const ix = await p.evaluate(([a, c]) => [P.findIndex(q => q.id === a), P.findIndex(q => q.id === c)], [a, c]); await p.evaluate(() => { ShapeArcade.steps = () => {}; }); const own = a === c;
      if (own) await p.evaluate(ix => { ShapeVs.begin(ix[0], ix[1]); const d = ShapeVs.draw; ShapeVs.begin = () => {}; }, ix); await start(p, ix[0], own ? (ix[1] + 1) % 7 : ix[1]); await p.evaluate(() => { ShapeArcade.LW.t = 0.6; }); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${name}-${a}-${c}.png` }); }
    await p.end(); }
  await b.close(); console.log(`VS CHECK: ${fails ? 'FAIL ' + fails : 'PASS'} (${n} checks)`); process.exitCode = fails ? 1 : 0;
})();
