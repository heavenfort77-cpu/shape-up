// PAINT1 cost: the heaviest real fight (expert bot against the CPU, painted arena, all effects) with the painting switched off and on, taking turns so
// machine drift hits both. Same page code, same painters; the only difference is PAINT_CONFIG.ON. 6 s settle and 20 s timed per run (env SETTLE_MS, TIME_MS).
// node tools/paint-perf.js [pairs of runs, default 3]. CHANNEL=msedge HEADED=1 for a real graphics chip (fps from a software GPU is not a game number).
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' };
const SETTLE = +process.env.SETTLE_MS || 6000, TIMED = +process.env.TIME_MS || 20000, REP = +process.argv[2] || 3, STEP = 60000;
// a long frame in ms (two missed frames at 60 Hz), and the pass marks: p95 and median long frames against the off runs, heap growth in a run
const LONG = 34, P95_MS = 1.5, LONG_MORE = 1, HEAP_MB = 8;
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(d); }));
  await new Promise(r => srv.listen(0, r));
  const ARGS = ['--enable-precise-memory-info', '--ignore-gpu-blocklist'], br = await chromium.launch(process.env.CHANNEL ? { channel: process.env.CHANNEL, headless: !process.env.HEADED, args: ARGS } : { args: ARGS });
  const R = { off: [], on: [] };
  console.log('run   fps    p50   p95   p99  worst  long  load ms  heap MB        steps  patches  draws/f  damage  paused frames');
  for (let k = 0; k < REP * 2; k++) {
    const on = ((k + (k >> 1)) & 1) === 1, pg = await br.newPage({ viewport: { width: 960, height: 540 } }), er = []; pg.on('pageerror', e => er.push(e.message));
    await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html`, { waitUntil: 'domcontentloaded', timeout: STEP }); await pg.waitForFunction(() => typeof ShapeArcade === 'object' && typeof PAINT === 'object', null, { timeout: STEP });
    if (k === 0) console.log('GPU: ' + await pg.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'), e = c && c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; }));
    const end = Date.now() + STEP; while (await pg.evaluate(() => scene) !== 'menu') { if (Date.now() > end) throw new Error('menu never reached'); if (await pg.evaluate(() => cardOpen && CTL.page === 4)) await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(250); }
    await pg.evaluate(on => { PAINT.PAINT_CONFIG.ON = on; ShapeModes.MODES_CONFIG.ROUNDS_TO_WIN = 99; VIEW.ROUNDS_TO_WIN = 99; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = 4; let pb = null, rd = -1;
      readPlayer = function (i) { const m = ShapeArcade.A.m; if (m.round !== rd) { rd = m.round; pb = B.makeBot(B.PROFILES.expert, B.rng(rd + 7)); } B.botInput(g, g.f[0], g.f[1], pb, i); };
      const di = CanvasRenderingContext2D.prototype.drawImage; window.__n = 0; CanvasRenderingContext2D.prototype.drawImage = function () { window.__n++; return di.apply(this, arguments); };
      window.__dmg = 0; window.__stop = 0; let h0 = -1, h1 = -1; window.__ft = []; window.__t0 = performance.now(); window.__load = 0; let l = performance.now(); (function f(t) { window.__ft.push(t - l); l = t; const a = g.f[0].hp, b = g.f[1].hp; if (a < h0) window.__dmg += h0 - a; if (b < h1) window.__dmg += h1 - b; h0 = a; h1 = b; if (paused || document.hidden) window.__stop++; if (!window.__load && scene === 'fight') window.__load = performance.now() - window.__t0; requestAnimationFrame(f); })(l); }, on);
    await pg.keyboard.press('Enter'); await pg.waitForFunction(() => window.__load > 0, null, { timeout: STEP }); await pg.waitForTimeout(SETTLE);
    const a = await pg.evaluate(() => { window.__ft.length = 0; window.__n = 0; window.__dmg = 0; window.__stop = 0; return [performance.memory ? performance.memory.usedJSHeapSize : 0, PAINT.stamps(), ShapeArcade.A.m.round]; }); await pg.waitForTimeout(TIMED);
    const z = await pg.evaluate(() => ({ ft: window.__ft.slice(), n: window.__n, h: performance.memory ? performance.memory.usedJSHeapSize : 0, s: PAINT.stamps(), p: PAINT.patches(), load: window.__load, scene, dmg: window.__dmg, stop: window.__stop }));
    const ft = z.ft.slice().sort((x, y) => x - y), q = p => ft[Math.min(ft.length - 1, Math.floor(ft.length * p))], o = { p50: q(0.5), p95: q(0.95), p99: q(0.99), worst: ft[ft.length - 1], long: ft.filter(v => v >= LONG).length, load: z.load, h0: a[0] / 1048576, h1: z.h / 1048576, steps: z.s - a[1], err: er[0], scene: z.scene, dmg: z.dmg, stop: z.stop };
    R[on ? 'on' : 'off'].push(o); const f = (v, n, d = 1) => v.toFixed(d).padStart(n);
    console.log(`${on ? 'ON ' : 'off'} ${f(1000 * ft.length / ft.reduce((x, y) => x + y, 0), 6)} ${f(o.p50, 5)} ${f(o.p95, 5)} ${f(o.p99, 5)} ${f(o.worst, 6)} ${f(o.long, 5, 0)} ${f(o.load, 8, 0)}  ${f(o.h0, 5)} > ${f(o.h1, 5)} ${f(o.steps, 6, 0)} ${f(z.p, 8, 0)} ${f(z.n / ft.length, 8)} ${f(z.dmg, 7, 0)} ${f(z.stop, 7, 0)}${er[0] ? ' ERR ' + er[0] : ''}`); await pg.close();
  }
  const med = (k, m) => { const v = R[k].map(o => o[m]).sort((x, y) => x - y); return v[v.length >> 1]; };
  for (const m of ['p50', 'p95', 'p99', 'worst', 'long', 'load']) console.log(`median ${m.padEnd(5)} off ${med('off', m).toFixed(1)}  on ${med('on', m).toFixed(1)}`);
  // a run without damage or with the game paused measured no painting: it says nothing either way
  const void_ = R.on.concat(R.off).filter(o => o.dmg <= 0 || o.stop > 0).length; if (void_) console.log(`${void_} run(s) not valid: no damage dealt, or the game was paused`);
  const ok = !void_ && med('on', 'p95') <= med('off', 'p95') + P95_MS && med('on', 'long') <= med('off', 'long') + LONG_MORE && R.on.every(o => o.steps > 0 && o.h1 - o.h0 < HEAP_MB && !o.err) && R.off.every(o => o.steps === 0 && !o.err);
  console.log('PAINT-PERF:', ok ? 'PASS' : 'FAIL'); await br.close(); srv.close(); process.exitCode = ok ? 0 : 1;
})().catch(e => { console.log('PAINT-PERF: FAIL', e.message); process.exit(1); });
