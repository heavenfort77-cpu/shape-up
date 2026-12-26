// screens.js ID CARD.png OUTPREFIX : the real select and VS screens, now and new
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const [id, card, out] = process.argv.slice(2), D = '/home/user/shape-up/game/';
execSync(`python3 -c "from PIL import Image; i=Image.open('${card}'); i.resize((390,340),Image.LANCZOS).save('/tmp/c_${id}.jpg',quality=84); i.resize((640,560),Image.LANCZOS).save('/tmp/v_${id}.webp',quality=86)"`);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json' };
let neu = false;
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; let f = D + u; if (neu && u.startsWith('/cards/' + id)) f = `/tmp/c_${id}.jpg`; if (neu && u.startsWith('/vs/' + id)) f = `/tmp/v_${id}.webp`; fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let t = b; if (neu && u === '/cards.js') t = b.toString().replace(new RegExp(`(${id}: ')data:[^']*'`), (_, a) => a + 'data:image/jpeg;base64,' + fs.readFileSync(`/tmp/c_${id}.jpg`).toString('base64') + "'"); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(t); }); });
srv.listen(0, async () => {
  const b = await chromium.launch();
  for (const n of [0, 1]) {
    neu = !!n; const c = await b.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1.5 }), p = await c.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof ShapeVs === 'object' && typeof FR === 'object'); await p.waitForFunction(() => CARD_IMG.every(i => i.complete && i.naturalWidth));
    await p.evaluate(() => { scene = 'menu'; ShapeVs.warm(); }); await p.waitForFunction(() => ShapeVs.pics.every(q => q.im), null, { timeout: 40000 });
    const k = await p.evaluate(id => { ShapeArcade.A.mode = 'cpu'; pick = P.findIndex(q => q.id === id); scene = 'select'; return pick; }, id); await p.waitForTimeout(500); await p.screenshot({ path: `${out}_sel${n}.png` });
    for (const side of [0, 1]) {
      await p.evaluate(([k, side]) => { const o = (k + 3) % P.length; window.__a = side ? o : k; window.__b = side ? k : o; ShapeVs.begin(__a, __b); const cv = document.createElement('canvas'); cv.id = 'zz'; cv.width = cx.canvas.width; cv.height = cx.canvas.height; cv.style = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999'; document.body.append(cv); const g = cv.getContext('2d'); g.setTransform(cx.getTransform()); ShapeVs.draw(g, 1, 0, ''); }, [k, side]);
      await p.waitForTimeout(300); await p.screenshot({ path: `${out}_vs${side}${n}.png` }); await p.evaluate(() => document.getElementById('zz').remove());
    }
    await c.close();
  }
  await b.close(); srv.close();
});
