// TRACE copy of game/tools/win-slice-check.js (same gate, same runs): prints every build step with its kind, time, scene, card time and JS heap change.
// Usage: node tools-ci/winslice-trace.js <game dir>
// Batch S5 check: the winner-palette build never makes a long frame. For each of the 7 stages (desktop and phone size),
// starts a match and times every stageBuildStep call (the only palette work) and every frame for 4 s.
// Gate: worst build step <= BUDGET_MS, all 4 fields built, no frame over LONG_MS that contains a build step, no page errors.
// Control: the same run with the swap off (one difference) is printed for comparison. Headless software GPU:
// frame times are correctness only. Usage: node tools/win-slice-check.js
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
// pass marks: build ms per frame (one small field per frame), long frame ms
const BUDGET_MS = 6, LONG_MS = 40;
const ROOT = path.resolve(process.argv[2]); const SLOW = 3;
const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.webp') ? 'image/webp' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(8769, r)); const br = await chromium.launch({ args: ['--enable-precise-memory-info'] }); let fails = 0, base = 0;
  console.log('size     stage          built  steps  worst-step-ms  frames  worst-frame-ms  >' + LONG_MS + 'ms');
  for (const [w, h, name] of [[960, 540, 'desktop'], [640, 360, 'phone']]) for (let k = 0; k < 7; k++) for (const on of [false, true]) {
    const pg = await br.newPage({ viewport: { width: w, height: h } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto('http://localhost:8769/');
    await pg.evaluate(([k, on]) => {
      VIEW.STAGE_WIN_SWAP = on;
      window.__w = { steps: [], frames: [], at: [], ft: [] }; const f0 = window.stageBuildStep;
      window.__w.tr = []; let n = 0; const t0 = performance.now(); const heap = () => (performance.memory ? performance.memory.usedJSHeapSize : 0);
      window.stageBuildStep = function () { const kind = WIN.step === 0 ? 'lut' : 'field' + STG.winBuilt; const h0 = heap(), a = performance.now(); f0(); const d = performance.now() - a, h1 = heap();
        window.__w.steps.push(d); window.__w.at.push(a); window.__w.tr.push([n++, kind, d.toFixed(2), scene, (typeof ShapeArcade === 'object' && ShapeArcade.LW ? ShapeArcade.LW.t.toFixed(2) : '?'), ((a - t0) | 0), ((h1 - h0) / 1024) | 0]); };
      let last = performance.now(); (function f(t) { window.__w.frames.push(t - last); window.__w.ft.push(t); last = t; requestAnimationFrame(f); })(last);
      pick = k; startMatch();
    }, [k, on]);
    await pg.waitForTimeout(4000);
    const r = await pg.evaluate(() => ({ tr: __w.tr, s: __w.steps, at: __w.at, f: __w.frames.slice(2), ft: __w.ft.slice(2), built: STG.winBuilt, id: P[pick].id }));
    if (on) for (const x of r.tr) console.log(`STEP ${name} ${r.id} #${x[0]} ${x[1]} ${x[2]} ms scene=${x[3]} cardT=${x[4]} at=${x[5]}ms heapDeltaKB=${x[6]}${+x[2] > SLOW ? ' SLOW' : ''}${+x[2] > BUDGET_MS ? ' OVER' : ''}`); const ws = Math.max(0, ...r.s), wf = Math.max(...r.f), long = r.f.filter(x => x > LONG_MS).length;
    // long frames that contain a build step (the only ones the swap can cause)
    const byBuild = r.f.filter((x, i) => x > LONG_MS && r.at.some(a => a > r.ft[i] - x && a <= r.ft[i])).length;
    console.log(`${name.padEnd(8)} ${(r.id + (on ? ' win' : ' off')).padEnd(18)} ${r.built}      ${String(r.s.length).padStart(4)}  ${ws.toFixed(1).padStart(12)}  ${String(r.f.length).padStart(6)}  ${wf.toFixed(1).padStart(14)}  ${long}`);
    if (!on) { base = long; await pg.close(); continue; }
    if (r.built < 4) { console.log(`FAIL ${name} ${r.id}: built ${r.built} of 4`); fails++; }
    if (ws > BUDGET_MS) { console.log(`FAIL ${name} ${r.id}: build step ${ws.toFixed(1)} ms`); fails++; }
    if (byBuild) { console.log(`FAIL ${name} ${r.id}: ${byBuild} long frames contain a build step`); fails++; }
    else if (long) console.log(`note ${name} ${r.id}: ${long} long frame(s) with no build step in them (swap off run: ${base})`);
    if (errs.length) { console.log(`FAIL ${name} ${r.id}: ${errs[0]}`); fails++; }
    await pg.close();
  }
  await br.close(); srv.close();
  console.log(fails ? `WIN SLICE: FAIL ${fails}` : 'WIN SLICE: PASS (7 stages x 2 sizes)'); process.exitCode = fails ? 1 : 0;
})();
