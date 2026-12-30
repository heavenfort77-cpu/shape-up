// HUD1 contrast check: draws the real fight HUD over every arena (colour; grey arenas removed 2026-12-22) and flat worst-case fields, then measures WCAG contrast.
// Usage: node hud-check.js <gameDir> [outDir] [phone] (phone = touch layout; its pictures are real phone screens, sideways: the game is not played upright, leo 2026-12-30). Gate 3:1 (WCAG 1.4.11 for graphics) for every number; prints PASS/FAIL.
//  edge = every pixel just outside a bar against the best of the two pixels rows of its frame; worst pixel reported
//  fill = filled part against empty part; hp-power = health colour against power colour
'use strict';
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2]), out = process.argv[3]; if (out) fs.mkdirSync(out, { recursive: true });
const GATE = 3, FLAT = ['#ffffff', '#000000', '#808080', '#767676', '#ffd800', '#f0231a', '#2f7bff', '#2fa36b', '#ff6a1a'];
const T = { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp' };
const srv = http.createServer((q, r) => fs.readFile(path.join(dir, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': T[q.url.split('.').pop()] || 'application/octet-stream' }); r.end(d); } }));
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); let bad = 0;
  const phone = process.argv[4] === 'phone', pg = await b.newPage(phone ? devices['Pixel 7 landscape'] : { viewport: { width: 960, height: 540 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(`http://localhost:${srv.address().port}/index.html`);
  await pg.waitForFunction(() => typeof FR === 'object'); await pg.evaluate(() => FR.all());
  await pg.waitForFunction(() => typeof MFR !== 'undefined' && MFR.every(fr => fr.every(o => o.img || !o.w)), null, { timeout: 120000 });
  await pg.evaluate(() => { window.requestAnimationFrame = () => 0; ShapeArcade.steps = () => {}; });
  const rows = [];
  for (let k = 0; k < 7 + FLAT.length; k++) for (const color of [true]) {
    const has = await pg.evaluate(([k, color]) => { if (k >= 7) return true; 
      pick = k; cpu = (k + 1) % 7; STG.id = ''; STG.ready = 0; S.resetRound(g, pick, cpu); loadStage(P[k].id, P[k].id, P[cpu].id); newRound(); scene = 'fight'; return true; }, [k, color]);
    if (!has) continue;
    if (k < 7) await pg.waitForFunction(() => { if (typeof warmStep === 'function') warmStep(); return STG.ready >= 4; }, null, { timeout: 60000 });
    const res = await pg.evaluate(([k, flat]) => {
      const cv = document.querySelector('canvas'), o = {}; bannerT = 0; wins[0] = 1; g.frame = 700;
      const L = (d, i) => { let s = 0; for (let c = 0; c < 3; c++) { const v = d[i + c] / 255; s += [0.2126, 0.7152, 0.0722][c] * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); } return s; };
      const cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const bg = () => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; if (flat) { cx.fillStyle = flat; cx.fillRect(0, 0, 960, 540); } else drawStage(); cx.setTransform(1, 0, 0, 1, 0, 0); };
      g.f[0].hp = 60; g.f[1].hp = 60; for (let t = 0; t < 32; t++) g.tiles[t] = t < 9 ? 0 : t > 22 ? 1 : -1;
      if (window.HUD) { const F = g.frame; drawHud(); for (let i = 1; i < 120; i++) { g.frame = F + i; drawHud(); } }
      bg(); const A = cx.getImageData(0, 0, 960, 90).data; drawHud(); const B = cx.getImageData(0, 0, 960, 90).data; const at = (x, y) => (y * 960 + x) * 4;
      const H = window.HUD && HUD.HUD_CFG;
      // bar rows and columns: outside row above and below, frame rows to look at, fill and track sample points (left side)
      const bars = H ? { health: { y0: H.HP_Y - 5, y1: H.HP_Y + H.HP_H + 5, x0: 40, x1: 380, d: 5, fy: H.HP_Y + 12, fx: 60, tx: 400 }, power: { y0: H.GA_Y - 5, y1: H.GA_Y + H.GA_H + 5, x0: 40, x1: H.SIDE + H.GA_W - 12, d: 5, fy: H.GA_Y + 8, fx: 40, tx: H.SIDE + H.GA_W - 20 } }
        : { health: { y0: 19, y1: 39, x0: 60, x1: 420, d: 4, fy: 30, fx: 60, tx: 400 }, power: { y0: 44, y1: 52, x0: 60, x1: 420, d: 3, fy: 48, fx: 60, tx: 400 } };
      for (const n in bars) { const r = bars[n]; let min = 99, ok = 0, tot = 0;
        for (const side of [0, 1]) for (let x = r.x0; x < r.x1; x++) for (const [y, s] of [[r.y0 - 1, 1], [r.y1, -1]]) { const X = side ? 959 - x : x, l = L(A, at(X, y)); let best = 1; for (let j = 1; j <= r.d; j++) best = Math.max(best, cr(l, L(B, at(X, y + s * j)))); tot++; if (best >= 3) ok++; if (best < min) min = best; }
        const f = [0, 1].map(s => cr(L(B, at(s ? 959 - r.fx : r.fx, r.fy)), L(B, at(s ? 959 - r.tx : r.tx, r.fy))));
        o[n] = { edge: min, pct: 100 * ok / tot, fill: Math.min(...f) }; }
      return { id: flat || P[k].id + ' colour', o };
    }, [k, k < 7 ? null : FLAT[k - 7]]);
    rows.push(res); const v = res.o, w = Math.min(v.health.edge, v.health.fill, v.power.edge, v.power.fill), f = w < GATE; if (f) bad++;
    console.log(`${f ? 'FAIL' : 'pass'} ${res.id.padEnd(22)} health edge ${v.health.edge.toFixed(1)} (${v.health.pct.toFixed(0)}% ok) fill ${v.health.fill.toFixed(1)} | power edge ${v.power.edge.toFixed(1)} (${v.power.pct.toFixed(0)}% ok) fill ${v.power.fill.toFixed(1)}`);
    if (out && k < 7) { const u = await pg.evaluate(() => { g.f[0].hp = 60; g.f[1].hp = 24; for (let t = 0; t < 32; t++) g.tiles[t] = t < 16 ? 0 : t > 21 ? 1 : -1; g.f[0].x = 410; g.f[1].x = 540; camUpdate(1);
      if (window.HUD) { drawHud(); for (let i = 0; i < 200; i++) { g.frame++; drawHud(); } g.f[1].hp = 14; g.frame++; } draw(); return document.querySelector('canvas').toDataURL(); }); if (phone) await pg.screenshot({ path: `${out}/${res.id.replace(' ', '_')}_phone.png` }); fs.writeFileSync(`${out}/${res.id.replace(' ', '_')}.png`, Buffer.from(u.split(',')[1], 'base64')); }
  }
  // redraw only on change: 600 still frames must redraw nothing but the clock (10 s) and nothing per frame
  const still = await pg.evaluate(() => { if (!window.HUD) return -1; wins[0] = 0; g.tiles.fill(-1); g.f[0].hp = g.f[1].hp = 100; g.frame = 0; drawHud(); const n = HUD.redraws; for (let i = 0; i < 600; i++) { g.frame++; drawHud(); } return HUD.redraws - n; });
  if (still >= 0) { const f = still > 11; if (f) bad++; console.log(`${f ? 'FAIL' : 'pass'} still fight: ${still} part redraws in 600 frames (clock only)`); }
  if (phone) for (const [w, h] of [[640, 360], [740, 360], [844, 390], [915, 412]]) {
    await pg.setViewportSize({ width: w, height: h });
    const gap = await pg.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(), t = CTL.helpBtn.getBoundingClientRect(), k = c.width / 960; return Math.max(t.top - (c.top + 86 * k), t.left - (c.left + 942 * k)); });
    if (gap < 0) bad++; console.log(`${gap < 0 ? 'FAIL' : 'pass'} phone ${w}x${h}: '?' button is ${gap.toFixed(0)} css px clear of the bars`);
  }
  // the ready prompt follows a rebind while the bar is full (MORE1: exactly the level 2 price; more tiles show READY 3 with the level 3 roll), and '' leaves plain READY
  const pr = await pg.evaluate(() => { if (!window.HUD) return null; const seen = [], P2 = CanvasRenderingContext2D.prototype, f = P2.fillText; P2.fillText = function (t) { if (/^READY/.test(t)) seen.push(t); return f.apply(this, arguments); };
    const old = HUD.prompt; g.tiles.fill(-1); g.tiles.fill(0, 0, ShapeSim.CONFIG.TILES * ShapeSim.CONFIG.SUPER_SHARE); drawHud(); for (const t of ['PRESS \u2193\u2198\u2192\u2193\u2198\u2192+J', '236236 + P', '']) { HUD.setPrompt(t); drawHud(); drawHud(); } HUD.setPrompt(old); P2.fillText = f; return seen.join('|'); });
  if (pr !== null) { const f = !pr.endsWith('READY: PRESS \u2193\u2198\u2192\u2193\u2198\u2192+J|READY: 236236 + P|READY'); if (f) bad++; console.log(`${f ? 'FAIL' : 'pass'} ready prompt after rebinds: ${pr}`); }
  if (errs.length) { bad++; console.log('FAIL page error', errs[0]); }
  await b.close(); srv.close(); console.log(`HUD-CHECK: ${bad ? 'FAIL ' + bad : 'PASS'} (${rows.length} backgrounds, gate ${GATE}:1)`); process.exitCode = bad ? 1 : 0;
})().catch(e => { console.log('HUD-CHECK: FAIL', e.message); process.exit(1); });
