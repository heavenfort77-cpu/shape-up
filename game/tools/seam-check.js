// Hit marks at the line where an arena's near picture begins: node tools/seam-check.js [picture folder]. All seven arenas, a fight's worth of hits, camera at the wall.
// 1: PAINT_CONFIG.SEAM is where the near picture really begins; 2: at that line both pictures are the clean arena (nothing to cut); 3: the arena is still painted above and below.
// MUT=nofade takes the fade away and must FAIL. Finding of 2026-12-30: marks were cut and shifted along that line.
'use strict';
const { chromium } = require('playwright'), serve = require('./serve.js'), path = require('path');
const OUT = process.argv[2] || '', MUT = process.env.MUT || ''; let bad = 0, n = 0;
const chk = (ok, m) => { n++; if (!ok) { bad++; console.log('  FAIL ' + m); } };
async function arena(b, url, i) {
  const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(); p.on('pageerror', e => chk(false, 'page error ' + e.message));
  await p.goto(url); await p.waitForFunction(() => { try { return BOOT_EL === null; } catch (e) { return false; } }, null, { timeout: 90000 });
  await p.evaluate(([i, mut]) => { if (mut === 'nofade') PAINT.PAINT_CONFIG.SEAM_FADE = 0; cardOpen = false; TEACH.jump(99); ShapeArcade.A.mode = 'training'; scene = 'select'; pick = i; startMatch(); }, [i, MUT]);
  await p.waitForFunction(() => scene === 'fight' && bannerT <= 0 && PAINT.ready(), null, { timeout: 90000 });
  await p.evaluate(() => { ShapeArcade.steps = () => {}; g.f[0].x = 850; g.f[1].x = 920; for (const f of g.f) { f.st = S.ST.IDLE; f.y = 0; } }); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    for (let h = 0; h < 14; h++) { g.f[h & 1].hp -= 6; for (let k = 0; k < 110; k++) { g.frame++; stageTiles(1 / 60); } }
    const K = PAINT.PAINT_CONFIG, px = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const w = STG.near.width, h = STG.near.height, id = STG.id.split('_')[0], a = px(STG.near); let row = 0;
    for (; row < h; row++) { let c = 0; for (let x = 0; x < w; x++) if (a[(row * w + x) * 4 + 3] > 200) c++; if (c > w * 0.9) break; }
    const seam = (K.SEAM[id] - K.Y0) / (K.Y1 - K.Y0) * h, o = { id, real: row, seam, d: [] };
    // mean change per pixel against the clean picture in a band of rows
    for (const [im, cl] of [[PAINT.near(), STG.near], [PAINT.far(), STG.far]]) { const u = px(im), v = px(cl), W = cl.width, dif = (y0, y1) => { let s = 0, m = 0; for (let y = Math.round(y0); y < y1; y++) for (let x = 0; x < W; x++) { const q = (y * W + x) * 4; if (!v[q + 3]) continue; s += Math.abs(u[q] - v[q]) + Math.abs(u[q + 1] - v[q + 1]) + Math.abs(u[q + 2] - v[q + 2]); m++; } return m ? s / m / 3 : 0; };
      o.d.push([dif(seam - 1, seam + 1), dif(seam - 130, seam - 70), dif(seam + 40, seam + 70)]); }
    return o;
  });
  chk(Math.abs(r.real - r.seam) <= 2, `${r.id}: the near picture begins at row ${r.real}, the config says ${r.seam.toFixed(1)}`);
  r.d.forEach((d, L) => chk(d[0] <= 3, `${r.id} ${L ? 'far' : 'near'} picture: paint reaches the line (change ${d[0].toFixed(1)} of 255)`));
  chk(r.d[1][1] > 6, `${r.id}: nothing painted above the line (${r.d[1][1].toFixed(1)})`); chk(r.d[0][2] > 4, `${r.id}: nothing painted below the line (${r.d[0][2].toFixed(1)})`);
  console.log(`  ${r.id}: line ${r.d.map(d => d[0].toFixed(1)).join(' / ')}, above ${r.d[1][1].toFixed(1)}, below ${r.d[0][2].toFixed(1)}`);
  if (OUT) { await p.waitForTimeout(200); await p.screenshot({ path: path.join(OUT, 'seam_' + r.id + (MUT ? '_' + MUT : '') + '.png') }); }
  await p.close(); return r.id;
}
(async () => {
  const s = await serve(path.join(__dirname, '../index.html')), b = await chromium.launch(), ids = new Set();
  // 4: no round-shaped mark ends in a flat base or a straight side (Quadra's and Gilda's marks are made of squares on purpose); no step paints outside the finished mark (up to 20 px of rounding on the rim)
  const p = await b.newPage(); await p.goto(s.url); await p.waitForFunction(() => typeof PAINT === 'object');
  for (const id of ['swirl', 'constellation', 'wave', 'howl', 'dot']) {
    const [flat, side, out] = await p.evaluate(id => {
      const m = PAINT.shape(id), G = PAINT.PAINT_CONFIG.GROW, w = m.width / G, h = m.height, x = m.getContext('2d'), F = x.getImageData((G - 1) * w, 0, w, h).data, on = (D, a, b) => D[(b * w + a) * 4 + 3] > 127;
      let x0 = w, x1 = 0, y0 = h, y1 = 0, out = 0; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (on(F, a, b)) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
      let lo = 0, hi = 0, l = 0, r = 0; for (let a = x0; a <= x1; a++) { if (on(F, a, y1)) lo++; if (on(F, a, y0)) hi++; } for (let b = y0; b <= y1; b++) { if (on(F, x0, b)) l++; if (on(F, x1, b)) r++; }
      for (let s = 0; s < G - 1; s++) { const D = x.getImageData(s * w, 0, w, h).data; for (let i = 3; i < D.length; i += 4) if (D[i] > 127 && F[i] <= 127) out++; }
      return [Math.max(lo, hi) / (x1 - x0), Math.max(l, r) / (y1 - y0), out];
    }, id);
    console.log(`  mark of ${id}: flat ${(flat * 100).toFixed(0)}%, side ${(side * 100).toFixed(0)}%, outside ${out}`);
    chk(flat < 0.3 && side < 0.3, `${id}: the mark ends in a flat edge`); chk(out <= 20, `${id}: ${out} px painted outside the finished mark`);
  }
  await p.close();
  for (let i = 0; i < 7; i++) ids.add(await arena(b, s.url, i));
  chk(ids.size === 7, 'arenas seen: ' + [...ids].join(' '));
  console.log(`SEAM CHECK: ${bad ? 'FAIL ' + bad : 'PASS ' + n} of ${n}`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('SEAM CHECK: FAIL', e.message); process.exit(1); });
