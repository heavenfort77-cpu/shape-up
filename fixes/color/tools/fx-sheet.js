// draws every painter's 5 attack shapes from the real game functions. Usage: node fx-sheet.js <gameDir> <out.png>
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'); const dir = path.resolve(process.argv[2]);
const srv = http.createServer((q, r) => fs.readFile(path.join(dir, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': q.url.endsWith('.html') ? 'text/html' : q.url.endsWith('.js') ? 'text/javascript' : 'image/webp' }); r.end(d); }));
(async () => { await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => typeof fxBox !== 'undefined');
  const u = await pg.evaluate(() => { window.requestAnimationFrame = () => 0; cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#17193a'; cx.fillRect(0, 0, 960, 540); S.resetRound(g, 0, 1); g.frame = 20;
    P.forEach((p, i) => { const K = KPS[i], y = 45 + i * 74, A = VIEW.COLOR ? 1 : 0.9; cx.fillStyle = '#fff'; cx.font = '15px system-ui'; cx.fillText(p.name, 12, y + 5);
      cx.globalAlpha = A; fxBox(K, 160, y, 46, 12, false, 1, true); cx.globalAlpha = 1;
      if (p.special.kind === 'melee') { cx.globalAlpha = A; fxBox(K, 330, y, 80, 26, p.special.shape === 'circle' , 1, true); cx.globalAlpha = 1; } else fxProj(K, p.special.shape, 330, y, p.special.shape === 'square' ? 50 : 28, 1, true);
      cx.save(); cx.beginPath(); cx.rect(430, y - 36, 130, 72); cx.clip(); fxDefence(K, p.defence.kind, 490, y, 32, 1, true); cx.restore();
      FEEL.reset(); const F = FEEL.FEEL_CONFIG; FEEL.onHit(g, Object.assign({}, g.f[0], { p, x: 640, mv: 4 }), Object.assign({}, g.f[1], { x: 660, y: 0 }), 4, 1, false, false); for (let k = 0; k < 9; k++) FEEL.step(1 / 60);
      cx.save(); cx.beginPath(); cx.rect(590, y - 36, 340, 72); cx.clip(); cx.translate(0, y); FEEL.draw(cx, h => 62 - h); cx.restore(); });
    return cv.toDataURL(); }); fs.writeFileSync(process.argv[3], Buffer.from(u.split(',')[1], 'base64')); await b.close(); srv.close(); })().catch(e => { console.log('FAIL', e.message); process.exit(1); });
