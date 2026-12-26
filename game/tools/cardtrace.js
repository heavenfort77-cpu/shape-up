// VS card trace: node cardtrace.js <new game dir> <live game dir> <out dir>. One fresh browser per row; names what runs in every card frame over 30 ms. Files only go to <out dir>
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const NEW = process.argv[2], LIVE = process.argv[3], OUT = process.argv[4]; fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const log = fs.createWriteStream(path.join(OUT, 'cardtrace.txt')), say = t => { console.log(t); log.write(t + '\n'); };
// each control changes one thing
const ROWS = [['live', LIVE, ''], ['new', NEW, ''], ['new again', NEW, ''], ['new, 960 x 540', NEW, 'LOW'], ['new, third time', NEW, '']];
const CAT = ['devtools.timeline', 'cc', 'blink', 'toplevel', 'gpu', 'viz', 'skia', 'blink.user_timing', 'disabled-by-default-gpu.service', 'disabled-by-default-skia', 'disabled-by-default-skia.gpu', 'disabled-by-default-skia.gpu.cache', 'disabled-by-default-skia.shaders', 'disabled-by-default-v8.gc'];
(async () => {
  for (const [name, dir, pre] of ROWS) {
    const s = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); }); await new Promise(r => s.listen(0, r));
    const b = await chromium.launch({ headless: !process.env.CHANNEL, channel: process.env.CHANNEL || undefined, args: ['--start-maximized'] });
    try {
      const p = await b.newPage(process.env.CHANNEL ? { viewport: null } : { viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 }); p.on('pageerror', e => say('ERR ' + e.message));
      await p.addInitScript(() => { window.SHARP_TEST = !location.hash; }); await p.goto('http://localhost:' + s.address().port + '/index.html' + (pre === 'LOW' ? '#low' : ''));
      await p.waitForFunction(() => typeof FR === 'object' && typeof ShapeArcade === 'object' && FR.state.every(s => s.buf && (!s.hd || s.hd.buf)), null, { timeout: 180000 });
      await p.waitForTimeout(3000); if (pre && pre !== 'LOW') await p.evaluate(pre);
      await b.startTracing(p, { categories: CAT });
      await p.evaluate(() => {
        const wrap = (o, k, n) => { const f = o && o[k]; if (typeof f !== 'function') return; o[k] = function () { const a = performance.now(), r = f.apply(this, arguments), d = performance.now() - a; if (d > 4) __w.push([a, d, n]); return r; }; }; window.__w = [];
        for (const k of ['drawFight', 'drawStage', 'stageTiles', 'warmStep', 'drawHud', 'stageBuildStep', 'loadStage']) wrap(window, k, k);
        wrap(PAINT, 'step', 'PAINT.step'); wrap(ShapeVs, 'draw', 'VS.draw'); wrap(ShapeVs, 'begin', 'VS.begin'); wrap(ShapeVs, 'cutIn', 'VS.cutIn');
        const D = CanvasRenderingContext2D.prototype; for (const k of ['drawImage', 'getImageData', 'fillRect', 'putImageData', 'fillText']) wrap(D, k, k);
        wrap(HTMLCanvasElement.prototype, 'getContext', 'getContext');
        // every new KIND of draw (target, call, blend, source, turned, see-through, smoothing) the first time it is seen: a graphics program is built for new kinds
        const seen = new Set(); window.__k = []; const kind = o => o instanceof HTMLCanvasElement ? 'canvas' : o instanceof ImageBitmap ? 'bitmap' : o instanceof HTMLImageElement ? 'image' : '';
        const st = v => typeof v === 'string' ? '' : v && v.constructor.name; for (const k of ['drawImage', 'fillRect', 'fill', 'stroke', 'strokeRect', 'fillText', 'strokeText', 'clip', 'clearRect']) { const f = D[k]; D[k] = function (a) { const m = this.getTransform(), c = this.canvas, s = [c === cv ? 'SCREEN' : c.width + 'x' + c.height, k, this.globalCompositeOperation, k === 'drawImage' ? kind(a) + (Math.abs(m.a) < 0.7 ? ' small' : '') : st(k.startsWith('stroke') ? this.strokeStyle : this.fillStyle), m.b ? 'turned' : '', this.globalAlpha < 1 ? 'alpha' : '', this.imageSmoothingQuality === 'low' ? '' : this.imageSmoothingQuality, this.filter === 'none' ? '' : 'filter', this.shadowBlur ? 'shadow' : ''].filter(Boolean).join(' '); if (!seen.has(s)) { seen.add(s); __k.push([performance.now(), s]); } return f.apply(this, arguments); }; }
        scene = 'menu'; ShapeArcade.A.mode = 'cpu'; pick = 2; const R = Math.random; Math.random = () => (((4 - 2 - 1 + 7) % 7) + 0.5) / 6; performance.mark('cardA'); ShapeArcade.startMatch(); Math.random = R;
        window.__f = []; let l = 0; const L = ShapeArcade.LW, H = ShapeArcade.RH || {}; (function f(t) { performance.mark('fr'); if (l) __f.push([l, t - l, FR.busy() ? 'load' : WARM.i !== WARM.n ? 'warm' : L.ws < 55 ? 'states' + L.ws : 'reh' + (H.r || 0) / 6]); l = t; if (scene === 'load') requestAnimationFrame(f); })(performance.now()); });
      await p.waitForFunction(() => scene === 'fight', null, { timeout: 90000 }); await p.waitForTimeout(200);
      const v = await p.evaluate(() => ({ f: __f, w: __w, k: __k, now: performance.now(), t: ShapeArcade.LW.t, o: performance.getEntriesByName('cardA')[0].startTime, c: [cv.width, cv.height] }));
      const tr = JSON.parse((await b.stopTracing()).toString()).traceEvents, th = {}; for (const e of tr) if (e.name === 'thread_name') th[e.pid + ':' + e.tid] = e.args.name;
      const A = tr.find(e => e.name === 'cardA').ts, at = ms => A + (ms - v.o) * 1000, slow = v.f.filter(x => x[1] > 30);
      say(`== ${name}: canvas ${v.c}, card ${v.t.toFixed(2)} s, ${v.f.length} frames, worst ${Math.max(...v.f.map(x => x[1])).toFixed(0)} ms, over 30 ms ${slow.length}`);
      const X = tr.filter(e => e.ph === 'X' && e.dur > 3000 && e.ts >= A - 1e5), skip = /RunTask|ThreadPool_|TaskGraph|^RunNormal|ProfileChunk|Scheduler::Run/;
      for (const [t0, d, ph] of slow) {
        const a = at(t0) - 12000, z = at(t0 + d); say(` frame at ${(t0 - v.o).toFixed(0)} ms, ${d.toFixed(0)} ms, ${ph} | page: ${v.w.filter(w => w[0] + w[1] > t0 - 12 && w[0] < t0 + d).map(w => w[2] + ' ' + w[1].toFixed(0)).join(', ')}`);
        say('    new kinds of draw in the 40 ms before and in it: ' + v.k.filter(q => q[0] > t0 - 40 && q[0] < t0 + d).map(q => (q[0] - v.o).toFixed(0) + ' ' + q[1]).join(' | '));
        for (const e of X.filter(e => e.ts + e.dur > a && e.ts < z && !skip.test(e.name)).sort((x, y) => y.dur - x.dur).slice(0, 14)) say(`    ${(th[e.pid + ':' + e.tid] || '?').slice(0, 22)} | ${e.name} ${(e.dur / 1000).toFixed(0)} ms @${((e.ts - A) / 1000).toFixed(0)} ${JSON.stringify(e.args || {}).slice(0, 110)}`);
      }
      // everything long over the whole card, by thread and name
      const S = {}; for (const e of tr) if (e.ph === 'X' && e.ts >= A && e.ts <= at(v.now) && !skip.test(e.name)) { const k = (th[e.pid + ':' + e.tid] || '?').slice(0, 22) + ' ' + e.name, o = S[k] = S[k] || [0, 0, 0]; o[0]++; o[1] += e.dur / 1000; o[2] = Math.max(o[2], e.dur / 1000); }
      say('  totals: ' + Object.entries(S).sort((a, b) => b[1][1] - a[1][1]).slice(0, 26).map(([k, o]) => `${k} n${o[0]} ${o[1].toFixed(0)}/${o[2].toFixed(0)}`).join(' ; '));
      fs.writeFileSync(path.join(OUT, name.replace(/\W+/g, '-') + '.json'), JSON.stringify(tr.filter(e => e.ph === 'M' || (e.dur > 1000 && e.ts >= A - 1e5))));
    } catch (e) { say(name + ': FAIL ' + e.message.split('\n')[0]); } finally { await b.close(); s.close(); }
  }
  say('DONE'); log.end();
})();
