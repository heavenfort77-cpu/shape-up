// FXART check: node fxart-check.js <gameDir with fxart.js wired>. Fallback before load, cover of the hit circle both ways, tell differs from the active look,
// one picture draw per frame in flight, draw time against the flat circle, one missing picture = flat shape and no error.
'use strict';
const { chromium } = require('playwright'), path = require('path'); const dir = path.resolve(process.argv[2]);
const MIN_COVER = 0.9;
(async () => {
  const web = await require(path.join(dir, 'tools/serve.js'))(path.join(dir, 'index.html'), dir), b = await chromium.launch(); let bad = 0;
  const say = (ok, t) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + t); };
  const open = async block => { const pg = await b.newPage({ viewport: { width: 960, height: 540 } }); pg.er = []; pg.on('pageerror', e => pg.er.push(e.message)); if (block) await pg.route('**/fx/wave_super2*', r => r.abort()); await pg.goto(web.url); await pg.waitForFunction(() => typeof FR === 'object'); return pg; };
  const pg = await open(false);
  say(await pg.evaluate(() => !FXART.proj(cx, 'wave', 'circle', 400, 300, 140, 1, true, 0)), 'before the pictures load the flat shape draws');
  await pg.evaluate(() => { let n = 0; FXART.want('wave', 'dot', () => { window.__w = ++n; }); }); await pg.waitForFunction(() => FXART.ready(), null, { timeout: 20000 });
  say(await pg.evaluate(() => window.__w) === 5, 'all 5 pictures went to the warm-up');
  const r = await pg.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 540; const q = c.getContext('2d', { willReadFrequently: true }), out = {};
    const pix = (s, f, on, t) => { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 960, 540); FXART.proj(q, 'wave', 'circle', 480, 330, s, f, on, t); const m = q.getTransform(); return [q.getImageData(0, 0, 960, 540).data, m.a]; };
    out.cover = []; for (const f of [1, -1]) for (let k = 0; k < 4; k++) { const [d, a] = pix(140, f, true, k * 7); let n = 0, h = 0; for (let y = 190; y < 400; y++) for (let x = 340; x < 620; x++) if ((x - 480) ** 2 + (y - 330) ** 2 < 19600) { n++; if (d[(y * 960 + x) * 4 + 3] > 40) h++; } out.cover.push(h / n); if (a !== 1) out.cover.push(0); }
    const area = d => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; }; out.half = area(pix(70, 1, false, 0)[0]) / area(pix(140, 1, true, 0)[0]);
    const di = cx.drawImage; let n = 0; cx.drawImage = function () { n++; return di.apply(cx, arguments); }; FXART.proj(cx, 'wave', 'circle', 480, 330, 140, 1, true, 0); out.n = n; delete cx.drawImage;
    const time = fn => { const v = []; for (let j = 0; j < 9; j++) { const t0 = performance.now(); for (let i = 0; i < 200; i++) fn(i); q.getImageData(0, 0, 1, 1); v.push((performance.now() - t0) / 200); } return v.sort((x, y) => x - y)[4]; };
    out.img = time(i => FXART.proj(q, 'wave', 'circle', 480, 330, 140, 1, true, i)); out.flat = time(() => { q.beginPath(); q.arc(480, 330, 140, 0, 6.2832); q.fillStyle = '#2f6fd6'; q.fill(); q.strokeStyle = '#fff'; q.lineWidth = 3; q.stroke(); });
    FXART.want('swirl', 'dot', null); out.gone = !FXART.proj(cx, 'wave', 'circle', 400, 300, 140, 1, true, 0); return out; });
  say(Math.min(...r.cover) >= MIN_COVER, `the wave covers ${(100 * Math.min(...r.cover)).toFixed(0)}% of the hit circle above the floor, both ways (min ${100 * MIN_COVER}%)`);
  say(r.half > 0.1 && r.half < 0.8, `half way through the wind-up it covers ${(100 * r.half).toFixed(0)}% of its flying size`);
  say(r.n === 1, `${r.n} picture draw a frame in flight`); say(r.gone, 'pictures are let go when no Namiko fights');
  console.log(`INFO software canvas: picture ${r.img.toFixed(3)} ms, flat circle ${r.flat.toFixed(3)} ms a draw (real speed: laptop run by the integrator)`);
  say(!pg.er.length, 'no page error ' + (pg.er[0] || ''));
  const p2 = await open(true); await p2.evaluate(() => FXART.want('wave', 'dot', null)); await p2.waitForTimeout(1500);
  say(await p2.evaluate(() => !FXART.proj(cx, 'wave', 'circle', 400, 300, 140, 1, true, 0) && FXART.ready()) && !p2.er.length, 'one missing picture: flat shape, nothing waits, no error');
  console.log('FXART CHECK:', bad ? 'FAIL ' + bad : 'PASS'); await b.close(); web.close(); process.exitCode = bad ? 1 : 0;
})().catch(e => { console.log('FXART CHECK: FAIL', e.message.slice(0, 400)); process.exit(1); });
