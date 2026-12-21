// Real-GPU long-frame trace of the heaviest scene (perf-controls rung 5: art on, expert bot vs CPU).
// Usage: node tools-ci/longframe.js <game dir> [seconds=60] [limit ms=30]; CHANNEL=msedge HEADED=1 on the Windows laptop.
// For every frame over the limit it prints what happened in the 200 ms before: first draws (with size), first 'color' blend, sounds, KO/round.
// rung-5 scenario (art on, expert bot vs CPU) with a long-frame log: what happened in the 200 ms before each frame over LIMIT ms
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = process.argv[2]; const SECS = +process.argv[3] || 60, LIMIT = +process.argv[4] || 30;
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':f.endsWith('.webp')?'image/webp':'application/octet-stream'}); fs.createReadStream(f).pipe(r); }).listen(0);
(async () => { const L = process.env.CHANNEL ? { channel: process.env.CHANNEL, headless: !process.env.HEADED, args: ['--ignore-gpu-blocklist'] } : {}; const b = await chromium.launch(L); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
 await p.addInitScript(() => {
  const E = window.__E = []; const t = () => performance.now();
  const seen = new WeakSet(); const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) { if (src && typeof src === 'object' && !seen.has(src)) { seen.add(src); if (this.canvas && this.canvas.id) E.push([t(), 'first draw ' + (src.width + 'x' + src.height)]); } return di.call(this, src, ...a); };
  const tag = (o, name) => { const f = o[name]; o[name] = function (...a) { const s = t(); const r = f.apply(this, a); const d = t() - s; if (d > 2) E.push([s, name + ' ' + d.toFixed(1) + ' ms']); return r; }; };
  const gco = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'globalCompositeOperation'); const usedOps = new Set();
  Object.defineProperty(CanvasRenderingContext2D.prototype, 'globalCompositeOperation', { get() { return gco.get.call(this); }, set(v) { if (!usedOps.has(v)) { usedOps.add(v); E.push([t(), 'first blend ' + v]); } gco.set.call(this, v); } });
  window.__wrapAudio = () => { const A = window.ShapeAudio; for (const k of ['play', 'step', 'setIntensity', 'startTheme']) if (typeof A[k] === 'function') tag(A, k); const op = A.play; A.play = function (pa, ev, ...r) { E.push([t(), 'sound ' + (A.EV_NAMES ? A.EV_NAMES[ev] : ev)]); return op.call(this, pa, ev, ...r); }; };
  window.__F = []; let l = 0; let rd = -1; (function f(ts) { if (l) { const d = ts - l; if (d > 0) window.__F.push([ts, d]); } l = ts; try { const m = window.ShapeArcade && ShapeArcade.A.m; if (m && m.round !== rd) { rd = m.round; E.push([ts, 'round ' + rd]); } } catch (e) {} requestAnimationFrame(f); })(0);
 });
 await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => typeof ShapeArcade === 'object');
 await p.evaluate(() => window.__wrapAudio());
 for (let i = 0; i < 30 && await p.evaluate(() => scene !== 'menu'); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
 await p.evaluate(() => { ShapeModes.MODES_CONFIG.ROUNDS_TO_WIN = 99; VIEW.ROUNDS_TO_WIN = 99; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = 4; let pb = null, rd = -1; readPlayer = function (i) { const m = ShapeArcade.A.m; if (m.round !== rd) { rd = m.round; pb = B.makeBot(B.PROFILES.expert, B.rng(rd + 7)); } B.botInput(g, g.f[0], g.f[1], pb, i); }; });
 const t0 = await p.evaluate(() => performance.now()); await p.keyboard.press('Enter');
 await p.waitForTimeout(SECS * 1000);
 const r = await p.evaluate(([t0, LIMIT]) => { const F = window.__F.filter(x => x[0] > t0), E = window.__E; const out = []; let worst = 0; for (const [ts, d] of F) { worst = Math.max(worst, d); if (d > LIMIT) { const ev = E.filter(e => e[0] > ts - d - 200 && e[0] <= ts).map(e => ((e[0] - ts) | 0) + 'ms ' + e[1]); out.push(`frame ${d.toFixed(0)} ms at +${((ts - t0) / 1000).toFixed(2)} s: ${ev.join(' | ') || '(nothing logged)'}`); } } const s = F.map(x => x[1]).sort((a, b) => a - b); return { n: F.length, p95: s[Math.floor(s.length * 0.95)], worst, out: out.slice(0, 25), scene, round: ShapeArcade.A.m && ShapeArcade.A.m.round }; }, [t0, LIMIT]);
 const fd = await p.evaluate((t0) => window.__E.filter(e => e[0] > t0 && /first draw|first blend|round|sound/.test(e[1])).map(e => ((e[0] - t0) / 1000).toFixed(2) + ' s ' + e[1]), t0); const fdd = fd.filter(x => !/first draw/.test(x) || +x.split(' ')[0] > 3); console.log('events after the first 3 s (first draws, first blends, rounds): ' + fdd.length); for (const x of fdd.slice(0, 40)) console.log('  ' + x);
 console.log(`frames ${r.n} p95 ${r.p95.toFixed(1)} worst ${r.worst.toFixed(0)} scene ${r.scene} round ${r.round}`); for (const l of r.out) console.log(l);
 await b.close(); srv.close(); })();
