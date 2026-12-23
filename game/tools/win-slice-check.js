// Batch S5 check: the winner-palette build never makes a long frame. For each of the 7 stages (desktop and phone size),
// starts a match and times every stageBuildStep call (the only palette work) and every frame for 4 s.
// Gate: worst build step <= BUDGET_MS, all 4 fields built, no frame over LONG_MS that contains a build step, no page errors.
// The first draws of the winner pictures (warm-up and loading card) are held to the same limit, so the work cannot move there.
// Control: the same run with the swap off (one difference) is printed for comparison. Headless software GPU:
// frame times are correctness only. Usage: node tools/win-slice-check.js
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
// pass marks: build ms per frame (one small field per frame), long frame ms
const BUDGET_MS = 6, LONG_MS = 40;
const ROOT = path.join(__dirname, '..');
const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.webp') ? 'image/webp' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(8769, r)); const br = await chromium.launch(); let fails = 0, base = 0;
  console.log('size     stage          built  steps  worst-step-ms  frames  worst-frame-ms  >' + LONG_MS + 'ms');
  for (const [w, h, name] of [[960, 540, 'desktop'], [640, 360, 'phone']]) for (let k = 0; k < 7; k++) for (const on of [false, true]) {
    const pg = await br.newPage({ viewport: { width: w, height: h } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto('http://localhost:8769/');
    await pg.evaluate(([k, on]) => {
      VIEW.STAGE_WIN_SWAP = on;
      window.__w = { steps: [], frames: [], at: [], ft: [] }; const f0 = window.stageBuildStep;
      window.stageBuildStep = function () { const a = performance.now(); f0(); window.__w.steps.push(performance.now() - a); window.__w.at.push(a); };
      window.__w.draws = []; const d0 = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (im) { if (scene === 'load' && STG.winIm.indexOf(im) >= 0) { const a = performance.now(); d0.apply(this, arguments); window.__w.draws.push(performance.now() - a); } else d0.apply(this, arguments); };
      let last = performance.now(); (function f(t) { window.__w.frames.push(t - last); window.__w.ft.push(t); last = t; requestAnimationFrame(f); })(last);
      pick = k; startMatch();
    }, [k, on]);
    await pg.waitForTimeout(4000);
    const r = await pg.evaluate(() => ({ d: __w.draws, s: __w.steps, at: __w.at, f: __w.frames.slice(2), ft: __w.ft.slice(2), built: STG.winBuilt, id: P[pick].id }));
    const ws = Math.max(0, ...r.s), wf = Math.max(...r.f), long = r.f.filter(x => x > LONG_MS).length;
    // long frames that contain a build step (the only ones the swap can cause)
    const byBuild = r.f.filter((x, i) => x > LONG_MS && r.at.some(a => a > r.ft[i] - x && a <= r.ft[i])).length;
    console.log(`${name.padEnd(8)} ${(r.id + (on ? ' win' : ' off')).padEnd(18)} ${r.built}      ${String(r.s.length).padStart(4)}  ${ws.toFixed(1).padStart(12)}  ${String(r.f.length).padStart(6)}  ${wf.toFixed(1).padStart(14)}  ${long}`);
    if (!on) { base = long; await pg.close(); continue; }
    if (r.built < 4) { console.log(`FAIL ${name} ${r.id}: built ${r.built} of 4`); fails++; }
    if (ws > BUDGET_MS) { console.log(`FAIL ${name} ${r.id}: build step ${ws.toFixed(1)} ms`); fails++; }
    const wd = Math.max(0, ...r.d); console.log(`         first draws of winner pictures: ${r.d.length}, worst ${wd.toFixed(1)} ms`);
    if (r.d.length < 4) { console.log(`FAIL ${name} ${r.id}: only ${r.d.length} first draws of winner pictures seen`); fails++; }
    if (wd > BUDGET_MS) { console.log(`FAIL ${name} ${r.id}: first draw of a winner picture ${wd.toFixed(1)} ms`); fails++; }
    if (byBuild) { console.log(`FAIL ${name} ${r.id}: ${byBuild} long frames contain a build step`); fails++; }
    else if (long) console.log(`note ${name} ${r.id}: ${long} long frame(s) with no build step in them (swap off run: ${base})`);
    if (errs.length) { console.log(`FAIL ${name} ${r.id}: ${errs[0]}`); fails++; }
    await pg.close();
  }
  await br.close(); srv.close();
  console.log(fails ? `WIN SLICE: FAIL ${fails}` : 'WIN SLICE: PASS (7 stages x 2 sizes)'); process.exitCode = fails ? 1 : 0;
})();
