// Long-frame profiler (I2): real versus-CPU play with mashed keys, 6 s settle + 20 s timed per stage. For every frame over
// LONG ms it prints the JS time spent in draw() and in the logic steps in that frame, and what happened in the 200 ms before
// (first draw of an image or canvas, round change, KO, special/super start). Software GPU: causes and counts, not real fps.
// Usage: node tools/longframe-profile.js [stage ids comma list] [seconds]
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const LONG = 33, SETTLE = +(process.env.SETTLE ?? 6), TIMED = +(process.argv[3] || 20);
const IDS = (process.argv[2] || 'swirl,grid,howl').split(',');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(8766, res));
  const br = await chromium.launch();
  for (const id of IDS) {
    const pg = await br.newPage({ viewport: { width: 960, height: 540 } });
    await pg.addInitScript(() => {
      const P = window.__lf = { ev: [], seen: new WeakSet(), firsts: 0, on: true };
      const d = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (im) {
        if (P.on && !P.seen.has(im)) { P.seen.add(im); const t0 = performance.now(); const r = d.apply(this, arguments); P.ev.push([t0, 'first draw ' + (im.width + 'x' + im.height) + ' ' + (im.constructor.name) + ' ' + (performance.now() - t0).toFixed(1) + 'ms']); return r; }
        return d.apply(this, arguments);
      };
    });
    await pg.goto('http://localhost:8766/index.html');
    // real journey: the first key press lands on the opening (unlocks audio there), then the player reaches the fight
    await pg.keyboard.press('Space'); await pg.waitForTimeout(+(process.env.OPENING_MS || 5000));
    await pg.evaluate(k => { if (window.ShapeArcade) { ShapeArcade.A.mode = 'cpu'; } scene = 'select'; pick = P.findIndex(p => p.id === k); }, id);
    if (process.env.TRACE) await br.startTracing(pg, { path: '/tmp/claude-0/sm/trace_' + id + '.json', categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'blink.user_timing'] });
    await pg.keyboard.press('Enter');
    const mash = setInterval(() => { const ks = ['KeyD', 'KeyA', 'KeyJ', 'KeyK', 'KeyL', 'KeyW', 'KeyI']; const k = ks[(Math.random() * ks.length) | 0]; pg.keyboard.down(k).then(() => setTimeout(() => pg.keyboard.up(k).catch(() => {}), 90)).catch(() => {}); }, 120);
    await pg.evaluate(() => { window.__lf.on = true; });
    await pg.evaluate(() => {
      const L = window.__lf; L.fr = [];
      // I3: log every warm-up slice that still runs once the fight is on (queue should be empty by then, apart from the stage layers)
      L.ev.push([performance.now(), 'fight start, warm drawn ' + WARM.drawn + ', queued ' + (WARM.n - WARM.i)]);
      const ow = window.warmStep; if (ow) window.warmStep = function () { if (WARM.i !== WARM.n) { const d0 = WARM.drawn; ow(); L.ev.push([performance.now(), 'warm ' + (WARM.drawn - d0) + ' in ' + scene]); } else ow(); };
      const od = window.draw; window.draw = function () { const t = performance.now(); od(); L.drawMs += performance.now() - t; };
      const os = ShapeArcade.steps; L.drawMs = 0; L.stepMs = 0;
      let lastRound = -1, lastMv = [0, 0];
      let last = performance.now();
      (function f(t) {
        const m = ShapeArcade.match; if (m.round !== lastRound) { L.ev.push([t, 'round ' + m.round]); lastRound = m.round; }
        for (let i = 0; i < 2; i++) { const a = g.f[i]; if (a.st === S.ST.MOVE && a.mf <= 2 && a.mv !== lastMv[i]) L.ev.push([t, 'side' + i + ' move ' + a.mv]); lastMv[i] = a.st === S.ST.MOVE ? a.mv : 0; if (a.st === S.ST.KO) L.ev.push([t, 'KO']); }
        L.fr.push([t, t - last, L.drawMs]); L.drawMs = 0; last = t; requestAnimationFrame(f);
      })(last);
    });
    await pg.waitForTimeout((SETTLE + TIMED) * 1000);
    clearInterval(mash);
    const r = await pg.evaluate(() => ({ fr: window.__lf.fr.slice(1), ev: window.__lf.ev, origin: performance.timeOrigin }));
    if (process.env.TRACE) { await br.stopTracing(); fs.writeFileSync('/tmp/claude-0/sm/long_' + id + '.json', JSON.stringify({ origin: r.origin, longs: r.fr.filter(x => x[1] > LONG) })); }
    const ints = r.fr.map(x => x[1]).sort((a, b) => a - b), q = p => ints[Math.floor(ints.length * p)];
    const longs = r.fr.filter(x => x[1] > LONG);
    console.log(`${id}: ${r.fr.length} frames, p50 ${q(.5).toFixed(1)} p95 ${q(.95).toFixed(1)} worst ${ints[ints.length - 1].toFixed(0)} ms, long ${longs.length}, max draw() JS ${Math.max(...r.fr.map(x => x[2])).toFixed(1)} ms`);
    for (const [t, dtf, dms] of longs) {
      const near = r.ev.filter(e => e[0] > t - dtf - 200 && e[0] <= t).map(e => e[1]);
      console.log(`  long ${dtf.toFixed(0)} ms (draw JS ${dms.toFixed(1)} ms) before: ${near.join(' | ') || 'nothing logged'}`);
    }
    await pg.close();
  }
  await br.close(); srv.close();
})();
