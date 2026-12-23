// Same picture? Draws the opening at 8 moments and the VS card for 3 pairs in two builds and compares every pixel.
// Usage: node look.js <old game folder> <new game folder>; env CHANNEL, HEADED=1, MAX=<largest allowed mean difference, 0-255, default 0.5>
'use strict';
const { chromium } = require('playwright'); const path = require('path'), http = require('http'), fs = require('fs'); const MAX = +process.env.MAX || 0.5;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
(async () => {
  const b = await chromium.launch({ channel: process.env.CHANNEL || undefined, headless: process.env.HEADED !== '1', args: ['--ignore-gpu-blocklist'] }), out = [];
  for (const dir of [process.argv[2], process.argv[3]]) {
    const srv = http.createServer((q, r) => { const f = path.join(dir, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
    await new Promise(k => srv.listen(0, k)); const p = await b.newPage({ viewport: { width: 960, height: 540 } }); await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof ShapeVs === 'object' && typeof CARD_IMG === 'object' && CARD_IMG.every(i => i.complete && i.naturalWidth), null, { timeout: 60000 });
    out.push(await p.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 960; c.height = 540; const k = c.getContext('2d'), R = {}, P = {};
      const keep = n => { const d = k.getImageData(0, 0, 960, 540).data; let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode.apply(null, d.subarray(i, i + 8192)); R[n] = btoa(s); P[n] = c.toDataURL(); k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, 960, 540); };
      ShapeTitle.OP.TAP_GATE = false; ShapeTitle.OP.SKIP_IF_SEEN = false; const o = ShapeTitle.createOpening({}); o.begin(); let t = 0;
      for (const at of [1.5, 5, 9, 12, 16, 18.6, 19.5, 22]) { while (t < at) { o.step(1 / 60); t += 1 / 60; } o.draw(k); keep('opening ' + at + ' s'); }
      for (const [i, j] of [[0, 1], [2, 3], [5, 6]]) { ShapeVs.begin(i, j); ShapeVs.draw(k, 9, -1, ''); keep('VS ' + i + '-' + j); }
      return [R, P]; })); await p.close(); srv.close(); }
  let bad = 0; for (const n in out[0][0]) { const x = Buffer.from(out[0][0][n], 'base64'), y = Buffer.from(out[1][0][n], 'base64'); let sum = 0, m = 0, over = 0, ink = 0; for (let i = 0; i < x.length; i++) { const d = Math.abs(x[i] - y[i]); sum += d; if (d > m) m = d; if (d > 24) over++; if (x[i] > 40 && i % 4 < 3) ink++; }
    const mean = sum / x.length, ok = mean <= MAX && ink > 1000; if (!ok) bad++; if (process.env.PNG && /opening (9|22)|VS 0/.test(n)) for (const z of [0, 1]) fs.writeFileSync(path.join(process.env.PNG, `look-${n.replace(/\W+/g, '_')}-${z ? 'new' : 'old'}.png`), Buffer.from(out[z][1][n].split(',')[1], 'base64')); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: mean difference ${mean.toFixed(3)} of 255, largest ${m}, over 24: ${(over / x.length * 100).toFixed(2)}%, drawn ${(ink / 1000).toFixed(0)}k`); }
  await b.close(); console.log(bad ? `LOOK: FAIL ${bad}` : 'LOOK: PASS'); process.exit(bad ? 1 : 0);
})();
