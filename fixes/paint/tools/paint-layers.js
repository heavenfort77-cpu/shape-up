// node paint-layers.js <gameDir> <outDir>: every painter's arena painted by every opponent, half fight and lost fight; writes <out>/<stage>_<opp>_<state>/<stage>_{far,near}.png
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2]), out = process.argv[3];
const CFG = JSON.parse(process.argv[4] || '{}'), PAIRS = process.argv[5] ? process.argv[5].split(',').map(Number) : [...Array(42).keys()], ONLY = process.argv[6];
const srv = http.createServer((q, r) => fs.readFile(path.join(dir, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': q.url.endsWith('.html') ? 'text/html' : q.url.endsWith('.js') ? 'text/javascript' : q.url.endsWith('.json') ? 'application/json' : 'image/webp' }); r.end(d); }));
const ST = { mixed: [[0, 8], [1, 10], [0, 12], [1, 3], [1, 11], [0, 3], [0, 10], [1, 8]], lost: [[0, 10], [1, 12], [1, 8], [0, 8], [1, 24], [1, 3], [1, 12], [1, 8], [0, 12], [1, 12], [1, 10], [1, 8]] };
(async () => { await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); let n = 0;
  await Promise.all([0, 1, 2, 3].map(async w => { const pg = await b.newPage({ viewport: { width: 960, height: 540 } }); await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => typeof PAINT !== 'undefined' && typeof KPS !== 'undefined'); await pg.evaluate(c => Object.assign(PAINT.PAINT_CONFIG, c), CFG);
    for (let z = w; z < PAIRS.length; z += 4) { const q = PAIRS[z], p = (q / 6) | 0, c = (p + 1 + q % 6) % 7;
      await pg.evaluate(([p, c]) => { pick = p; cpu = c; ShapeArcade.steps = () => {}; S.resetRound(g, p, c); loadStage(P[p].id, P[p].id, P[c].id); newRound(); scene = 'fight'; }, [p, c]);
      await pg.waitForFunction(() => STG.ready >= 4 && STG.winBuilt >= 4 && PAINT.ready(), null, { timeout: 60000 });
      for (const s in ST) { if (ONLY && s !== ONLY) continue; const r = await pg.evaluate(H => { S.resetRound(g, pick, cpu); newRound(); g.f[0].x = 400; g.f[1].x = 560; const tick = k => { for (; k > 0; k--) { g.frame++; stageTiles(1 / 60); } }; tick(10); for (const [o, d] of H) { g.f[1 - o].hp -= d; tick(45); } tick(300); return [P[pick].id, P[cpu].id, PAINT.far().toDataURL(), PAINT.near().toDataURL()]; }, ST[s]);
        const id = r[0] === 'swirl' ? 'nocturne' : r[0], d = `${out}/${id}_${r[1]}_${s}`; fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(`${d}/${id}_far.png`, Buffer.from(r[2].split(',')[1], 'base64')); fs.writeFileSync(`${d}/${id}_near.png`, Buffer.from(r[3].split(',')[1], 'base64')); fs.copyFileSync(`/tmp/col/s/${id}/${id}_layers.json`, `${d}/${id}_layers.json`); n++; } } }));
  console.log('layers', n); await b.close(); srv.close(); })();
