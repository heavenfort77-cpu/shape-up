// Stage perf gate (batch S3): real play on every painted stage, headless Chromium (software GPU: correctness and
// counts only, fps is not a real-GPU number). Per stage: 6 s settle + 20 s timed with the player mashing keys vs the bot.
// Reports frame p50/p95/worst, drawImage calls per frame, JS heap start/end; control = same stage with STAGE_ART off.
// Gate: stage on adds at most CALLS_MAX drawImage calls per frame over the control, heap growth under HEAP_MB,
// no page errors, stage images decoded. Usage: node tools/stage-perf.js [seconds]   STAGES=0,1 = only these stages (the round splits the 7 over parallel jobs)
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
// timed seconds per run (rule: 6 s settle, 20 s timed)
const SETTLE = 6, TIMED = +(process.argv[2] || 20);
// pass marks: extra drawImage calls per frame from the stage (3 layers + up to a few wiping tiles), heap growth MB
const CALLS_MAX = 8, HEAP_MB = 8;
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(8765, res));
  // REAL_GPU=1 (macOS perf runner): new-headless Chromium on Metal, so frame times come from the real graphics chip
  const br = await chromium.launch(process.env.REAL_GPU ? { channel: 'chromium', args: ['--enable-precise-memory-info', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] } : { args: ['--enable-precise-memory-info'] });
  let fails = 0; const LIST = (process.env.STAGES || '0,1,2,3,4,5,6').split(',').map(Number);
  console.log('stage          art  p50ms p95ms worst  draws/f  heapMB start>end  decoded');
  for (const i of LIST) {
    for (const art of [false, true]) {
      const pg = await br.newPage({ viewport: { width: 960, height: 540 } });
      const errs = []; pg.on('pageerror', e => errs.push(e.message));
      await pg.addInitScript(() => {
        window.__perf = { draws: 0, frames: [], on: false };
        const d = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function () { if (this.canvas.id === 'c') window.__perf.draws++; return d.apply(this, arguments); };
      });
      await pg.goto('http://localhost:8765/index.html');
      // V1: with arcade.js wired the page opens on the mode menu; this check measures a versus-CPU fight (works with or without it)
      await pg.evaluate(([k, a]) => { VIEW.STAGE_ART = a; if (window.ShapeArcade) { ShapeArcade.A.mode = 'cpu'; scene = 'select'; } pick = k; }, [i, art]);
      await pg.keyboard.press('Enter');
      const id = await pg.evaluate(() => P[pick].id);
      const mash = setInterval(() => { const ks = ['KeyD', 'KeyA', 'KeyJ', 'KeyK', 'KeyL', 'KeyW', 'KeyI']; const k = ks[(Math.random() * ks.length) | 0]; pg.keyboard.down(k).then(() => setTimeout(() => pg.keyboard.up(k).catch(() => {}), 90)).catch(() => {}); }, 120);
      await pg.waitForTimeout(SETTLE * 1000);
      const h0 = await pg.evaluate(() => {
        const p = window.__perf; p.draws = 0; p.n = 0; p.frames = [];
        let last = performance.now();
        (function f(t) { p.frames.push(t - last); last = t; p.n++; requestAnimationFrame(f); })(last);
        return performance.memory.usedJSHeapSize;
      });
      await pg.waitForTimeout(TIMED * 1000);
      clearInterval(mash);
      const r = await pg.evaluate(() => ({ fr: window.__perf.frames.slice(1), draws: window.__perf.draws, n: window.__perf.n, heap: performance.memory.usedJSHeapSize, ready: STG.ready, scene, banner: scene === 'error' ? banner : '' }));
      const s = r.fr.sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.floor(s.length * p))];
      const dpf = r.draws / r.n;
      console.log(`${id.padEnd(14)} ${art ? 'on ' : 'off'}  ${q(.5).toFixed(1).padStart(5)} ${q(.95).toFixed(1).padStart(5)} ${s[s.length - 1].toFixed(0).padStart(5)}  ${dpf.toFixed(1).padStart(7)}  ${(h0 / 1e6).toFixed(1)}>${(r.heap / 1e6).toFixed(1)}  ${art ? r.ready : '-'} ${r.scene}`);
      if (errs.length) { console.log(`FAIL ${id}: page error ${errs[0]}`); fails++; }
      // T2: an error caught by the frame loop (error screen) is a failure too
      if (r.scene === 'error') { console.log(`FAIL ${id}: error screen: ${r.banner}`); fails++; }
      if (art) {
        if (r.ready < 4) { console.log(`FAIL ${id}: stage images not decoded (${r.ready} of 4)`); fails++; }
        if (dpf - prev > CALLS_MAX) { console.log(`FAIL ${id}: +${(dpf - prev).toFixed(1)} draws/frame over control`); fails++; }
        if ((r.heap - h0) / 1e6 > HEAP_MB) { console.log(`FAIL ${id}: heap grew ${((r.heap - h0) / 1e6).toFixed(1)} MB`); fails++; }
      } else var prev = dpf;
      await pg.close();
    }
  }
  await br.close(); srv.close();
  console.log(fails ? `STAGE PERF: FAIL ${fails}` : `STAGE PERF: PASS (${LIST.length} stages, art on vs off)`);
  process.exitCode = fails ? 1 : 0;
})();
