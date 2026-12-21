// v3: adds a Chrome trace (main-thread tasks, GC, JS CPU samples) and names what ran in each task over LIMIT ms.
// v2: adds Long Animation Frame attribution (script vs render, top scripts), GC drops, fight start, first draws on any canvas, first call of any ShapeAudio function.
// Real-GPU long-frame trace of the heaviest scene (perf-controls rung 5: art on, expert bot vs CPU).
// Usage: node tools-ci/longframe3.js <game dir> [seconds=60] [limit ms=30]; CHANNEL=msedge HEADED=1 on the Windows laptop.
// For every frame over the limit it prints what happened in the 200 ms before: first draws (with size), first 'color' blend, sounds, KO/round.
// rung-5 scenario (art on, expert bot vs CPU) with a long-frame log: what happened in the 200 ms before each frame over LIMIT ms
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = process.argv[2]; const SECS = +process.argv[3] || 60, LIMIT = +process.argv[4] || 30;
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':f.endsWith('.webp')?'image/webp':'application/octet-stream'}); fs.createReadStream(f).pipe(r); }).listen(0);
(async () => { const L = process.env.CHANNEL ? { channel: process.env.CHANNEL, headless: !process.env.HEADED, args: ['--ignore-gpu-blocklist'] } : {}; const b = await chromium.launch(L); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
 await p.addInitScript(() => {
  const E = window.__E = []; const t = () => performance.now();
  const seen = new WeakSet(); const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) { if (src && typeof src === 'object' && !seen.has(src)) { seen.add(src); E.push([t(), 'first draw ' + (src.width + 'x' + src.height) + (this.canvas && this.canvas.id ? '' : ' (offscreen)')]); } return di.call(this, src, ...a); };
  const tag = (o, name) => { const f = o[name]; o[name] = function (...a) { const s = t(); const r = f.apply(this, a); const d = t() - s; if (d > 2) E.push([s, name + ' ' + d.toFixed(1) + ' ms']); return r; }; };
  const gco = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'globalCompositeOperation'); const usedOps = new Set();
  Object.defineProperty(CanvasRenderingContext2D.prototype, 'globalCompositeOperation', { get() { return gco.get.call(this); }, set(v) { if (!usedOps.has(v)) { usedOps.add(v); E.push([t(), 'first blend ' + v]); } gco.set.call(this, v); } });
  { const cs = AudioBufferSourceNode.prototype.start; const sb = new WeakSet(); AudioBufferSourceNode.prototype.start = function (...a) { const s0 = t(); const r = cs.apply(this, a); const d = t() - s0; const bf = this.buffer; E.push([s0, (bf && !sb.has(bf) ? 'first ' : '') + 'audio start ' + (bf ? (bf.duration * 1000 | 0) + 'ms buf' : '') + (d > 1 ? ' took ' + d.toFixed(1) + ' ms' : '')]); if (bf) sb.add(bf); return r; }; }
  window.__wrapAudio = () => { try { const pg = g.onHit; g.onHit = function (...a) { E.push([t(), 'hit']); return pg.apply(this, a); }; } catch (e) {} const A = window.ShapeAudio; for (const k of Object.keys(A)) if (typeof A[k] === 'function' && k !== 'play') { const f0 = A[k]; let once = false; A[k] = function (...a) { if (!once) { once = true; E.push([t(), 'first call audio.' + k]); } return f0.apply(this, a); }; } for (const k of ['play', 'step', 'setIntensity', 'startTheme']) if (typeof A[k] === 'function') tag(A, k); const op = A.play; A.play = function (pa, ev, ...r) { E.push([t(), 'sound ' + (A.EV_NAMES ? A.EV_NAMES[ev] : ev)]); return op.call(this, pa, ev, ...r); }; };
  window.__F = []; let l = 0; let rd = -1, bn = -1, hp = 0; window.__L = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__L.push({ s: e.startTime, d: e.duration, rs: e.renderStart, ss: e.styleAndLayoutStart, bl: e.blockingDuration, sc: (e.scripts || []).map(x => [x.duration | 0, x.invoker, x.sourceFunctionName, (x.sourceURL || '').split('/').pop(), x.sourceCharPosition]).sort((a, b) => b[0] - a[0]).slice(0, 3) }); }).observe({ type: 'long-animation-frame', buffered: true }); } catch (e) { window.__L = null; } (function f(ts) { try { const h = performance.memory && performance.memory.usedJSHeapSize; if (h && hp && hp - h > 1e6) E.push([ts, 'GC freed ' + ((hp - h) / 1e6).toFixed(1) + ' MB']); hp = h; const m0 = window.ShapeArcade && ShapeArcade.A.m; if (m0) { if (bn > 0 && m0.banner === 0) { E.push([ts, 'fight start (banner ends)']); performance.mark('lf-fight-start'); } bn = m0.banner; } } catch (e) {} if (l) { const d = ts - l; if (d > 0) window.__F.push([ts, d]); } l = ts; try { const m = window.ShapeArcade && ShapeArcade.A.m; if (m && m.round !== rd) { rd = m.round; E.push([ts, 'round ' + rd]); performance.mark('lf-round-' + rd); } } catch (e) {} requestAnimationFrame(f); })(0);
 });
 await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => typeof ShapeArcade === 'object');
 await p.evaluate(() => window.__wrapAudio());
 for (let i = 0; i < 30 && await p.evaluate(() => scene !== 'menu'); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
 await p.evaluate(() => { ShapeModes.MODES_CONFIG.ROUNDS_TO_WIN = 99; VIEW.ROUNDS_TO_WIN = 99; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = 4; let pb = null, rd = -1; readPlayer = function (i) { const m = ShapeArcade.A.m; if (m.round !== rd) { rd = m.round; pb = B.makeBot(B.PROFILES.expert, B.rng(rd + 7)); } B.botInput(g, g.f[0], g.f[1], pb, i); }; });
 const cdp = await p.context().newCDPSession(p);
 await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { includedCategories: ['toplevel', 'devtools.timeline', 'v8.execute', 'disabled-by-default-v8.gc', 'blink.user_timing', 'disabled-by-default-v8.cpu_profiler', 'v8', 'blink', 'cc', 'gpu', 'skia', 'media', 'webaudio', 'disabled-by-default-devtools.timeline'], excludedCategories: ['*'] } });
 const t0 = await p.evaluate(() => { performance.mark('lf-t0'); return performance.now(); }); await p.keyboard.press('Enter');
 await p.waitForTimeout(SECS * 1000);
 const r = await p.evaluate(([t0, LIMIT]) => { const F = window.__F.filter(x => x[0] > t0), E = window.__E; const out = []; let worst = 0; for (const [ts, d] of F) { worst = Math.max(worst, d); if (d > LIMIT) { const ev = E.filter(e => e[0] > ts - d - 200 && e[0] <= ts).map(e => ((e[0] - ts) | 0) + 'ms ' + e[1]); out.push(`frame ${d.toFixed(0)} ms at +${((ts - t0) / 1000).toFixed(2)} s: ${ev.join(' | ') || '(nothing logged)'}`); } } const s = F.map(x => x[1]).sort((a, b) => a - b); return { n: F.length, p95: s[Math.floor(s.length * 0.95)], worst, out: out.slice(0, 25), scene, round: ShapeArcade.A.m && ShapeArcade.A.m.round }; }, [t0, LIMIT]);
 const fd = await p.evaluate((t0) => window.__E.filter(e => e[0] > t0 && /first draw|first blend|round|sound|fight start|first call|GC|first audio/.test(e[1])).map(e => ((e[0] - t0) / 1000).toFixed(2) + ' s ' + e[1]), t0); const fdd = fd.filter(x => !/first draw/.test(x) || +x.split(' ')[0] > 3); console.log('events after the first 3 s (first draws, first blends, rounds): ' + fdd.length); for (const x of fdd.slice(0, 40)) console.log('  ' + x);
 const LF = await p.evaluate(([t0, LIMIT]) => window.__L ? window.__L.filter(e => e.s > t0 && e.d > LIMIT).slice(0, 25).map(e => `LoAF ${e.d | 0} ms at +${((e.s - t0) / 1000).toFixed(2)} s: script ${(e.rs ? e.rs - e.s : e.d) | 0} ms, style/layout ${e.ss && e.rs ? (e.ss - e.rs) | 0 : 0} ms, paint ${e.ss ? (e.s + e.d - e.ss) | 0 : 0} ms, blocking ${e.bl | 0} | ${e.sc.map(x => x.join(' ')).join(' ; ')}`) : ['LoAF not supported'], [t0, LIMIT]);
 console.log(`frames ${r.n} p95 ${r.p95.toFixed(1)} worst ${r.worst.toFixed(0)} scene ${r.scene} round ${r.round}`); for (const l of r.out) console.log(l); for (const l of LF) console.log(l);
 const done = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); const { stream } = await done;
 const parts = []; for (;;) { const c = await cdp.send('IO.read', { handle: stream, size: 1 << 22 }); parts.push(c.base64Encoded ? Buffer.from(c.data, 'base64').toString() : c.data); if (c.eof) break; } await cdp.send('IO.close', { handle: stream });
 await b.close(); srv.close(); analyse(JSON.parse(parts.join('')), LIMIT); })();
// trace analysis: the renderer main thread's tasks over LIMIT ms, with self time by event and JS samples by function
function analyse(tr, LIMIT) {
 const ev = tr.traceEvents || tr; const names = new Map(); for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') names.set(e.pid + ':' + e.tid, e.args.name);
 const cnt = new Map(); for (const e of ev) { const k = e.pid + ':' + e.tid; if (names.get(k) === 'CrRendererMain' && e.ph === 'X') cnt.set(k, (cnt.get(k) || 0) + 1); }
 let main = ''; let mx = 0; for (const [k, n] of cnt) if (n > mx) { mx = n; main = k; }
 const M = ev.filter(e => e.pid + ':' + e.tid === main && e.ph === 'X' && e.dur >= 0).sort((a, b) => a.ts - b.ts || b.dur - a.dur);
 const mark = n => { const e = ev.find(x => x.name === n && x.pid + ':' + x.tid === main); return e ? e.ts : null; }; const T0 = mark('lf-t0');
 const marks = ev.filter(e => /^lf-(fight|round)/.test(e.name) && e.pid + ':' + e.tid === main).map(e => [e.ts, e.name]).sort((a, b) => a[0] - b[0]);
 // JS samples: node table + sample times
 const nodes = new Map(), samp = []; let st = null; const chunks = ev.filter(e => e.name === 'ProfileChunk' || e.name === 'Profile').sort((a, b) => a.ts - b.ts);
 const prof = new Map(); for (const e of chunks) { const id = e.id + ':' + e.pid; if (e.name === 'Profile') { prof.set(id, e.args.data.startTime); continue; } const d = e.args.data, cp = d.cpuProfile || {}; for (const n of cp.nodes || []) nodes.set(id + '#' + n.id, n); let t = prof.get(id); const td = d.timeDeltas || [], sm = cp.samples || []; for (let i = 0; i < sm.length; i++) { t += td[i]; samp.push([t, id + '#' + sm[i], id]); } prof.set(id, t); }
 samp.sort((a, b) => a[0] - b[0]);
 const fn = k => { const n = nodes.get(k); if (!n) return '?'; const c = n.callFrame; return (c.functionName || '(anon)') + (c.url ? ' ' + c.url.split('/').pop() + ':' + (c.lineNumber + 1) : ''); };
 const stack = k => { const out = []; let n = nodes.get(k); const id = k.split('#')[0]; while (n && out.length < 6) { out.push(fn(id + '#' + n.id)); n = n.parent !== undefined ? nodes.get(id + '#' + n.parent) : null; } return out.join(' < '); };
 const tops = M.filter(e => (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') && e.dur > LIMIT * 1000);
 // keep outermost tasks only
 const T = []; let end = 0; for (const e of tops) { if (e.ts >= end) { T.push(e); end = e.ts + e.dur; } }
 console.log(`TRACE main thread ${main}, events ${M.length}, JS samples ${samp.length}, tasks over ${LIMIT} ms: ${T.length}`);
 const rel = ts => T0 === null ? '?' : ((ts - T0) / 1e6).toFixed(2);
 for (const t of T.slice(0, 20)) {
  const a = t.ts, b = t.ts + t.dur; const inn = M.filter(e => e.ts >= a && e.ts + e.dur <= b && e !== t);
  // self time per event label (children subtracted)
  const self = new Map(); const stk = []; for (const e of inn) { while (stk.length && stk[stk.length - 1].ts + stk[stk.length - 1].dur <= e.ts) stk.pop(); const d = e.args && e.args.data; const lab = e.name + (d && d.functionName ? ' ' + d.functionName : '') + (d && d.url ? ' ' + String(d.url).split('/').pop() + ':' + d.lineNumber : '') + (e.name === 'TimerFire' || e.name === 'FireAnimationFrame' ? '' : ''); e.__l = lab; e.__s = e.dur; if (stk.length) stk[stk.length - 1].__s -= e.dur; stk.push(e); }
  for (const e of inn) self.set(e.__l, (self.get(e.__l) || 0) + e.__s);
  const topSelf = [...self].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([l, us]) => `${(us / 1000).toFixed(1)} ${l}`);
  const js = new Map(); let n = 0; const hot = new Map(); for (const [ts, k] of samp) { if (ts < a || ts > b) continue; n++; const f = fn(k); if (f.startsWith('(idle)') || f.startsWith('(program)')) { js.set(f, (js.get(f) || 0) + 1); continue; } js.set(f, (js.get(f) || 0) + 1); hot.set(k, (hot.get(k) || 0) + 1); }
  const topJs = [...js].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([f, c]) => `${c} ${f}`);
  const hk = [...hot].sort((x, y) => y[1] - x[1])[0];
  const near = marks.filter(m => m[0] <= a && a - m[0] < 3e6).map(m => `${((a - m[0]) / 1000) | 0} ms after ${m[1]}`).pop() || '';
  console.log(`TASK ${(t.dur / 1000).toFixed(0)} ms at +${rel(a)} s ${near}`);
  console.log('  self ms: ' + topSelf.join(' | '));
  console.log(`  JS samples (${n}): ` + topJs.join(' | '));
  if (hk) console.log('  hottest stack: ' + stack(hk[0]));
 }
}
