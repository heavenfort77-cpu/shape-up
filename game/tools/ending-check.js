// Winner ending + defeat check. Usage: node tools/ending-check.js [dir with sim.js title.js ending.js]
// All 7 winners (canvas paintings, no figure): every painting approved by leo (EN.APPROVED; Namiko is a placeholder until
// approved, so this FAILS), 7 layers, the winner's free share and each rival colour >= MIN_COVER of the canvas, a custom
// beaten order is used as given, rival blooms in order on the beat, name on a bar, last bloom before the name, cues in order,
// grace, hold at T.PROMPT, skip (onSkip once, straight to the finished painting), continue returns 'done', 0 canvases or
// gradients made in step/draw. Defeat (lost fight and game over): cues, rest time, skip, 'done' at rest, 0 allocations.
// Every END_TEXT key non-empty.
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const D = process.argv[2] || path.join(__dirname, '..');
const pick = f => fs.existsSync(path.join(D, f)) ? path.join(D, f) : path.join('/mnt/project-files/work/combined', f);
const src = ['sim.js', 'title.js', 'ending.js'].map(f => fs.readFileSync(pick(f), 'utf8'));
const html = `<body style="margin:0"><canvas id=c width=960 height=540></canvas>${src.map(s => `<script>${s}</script>`).join('')}</body>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('http://e.test/', rt => rt.fulfill({ contentType: 'text/html', body: html })); await p.goto('http://e.test/');
  const r = await p.evaluate(async () => {
    const out = { fails: [], n: 0, buildMs: [], maxDraw: 0 }, chk = (ok, m) => { out.n++; if (!ok) out.fails.push(m); };
    const E = ShapeEnding, cx = document.getElementById('c').getContext('2d');
    for (const k in E.END_TEXT) chk(!!E.END_TEXT[k], 'empty text ' + k);
    let allocs = 0; const undo = [];
    const wrap = (o, k) => { const f = o[k]; undo.push(() => { o[k] = f; }); o[k] = function () { allocs++; return f.apply(this, arguments); }; };
    const arm = () => { allocs = 0; wrap(document, 'createElement'); wrap(CanvasRenderingContext2D.prototype, 'createLinearGradient'); wrap(CanvasRenderingContext2D.prototype, 'createRadialGradient'); const OC = window.OffscreenCanvas; undo.push(() => { window.OffscreenCanvas = OC; }); window.OffscreenCanvas = function (w, h) { allocs++; return new OC(w, h); }; };
    const disarm = () => { while (undo.length) undo.pop()(); };
    for (const P of ShapeSim.PAINTERS) {
      // smallest share of the canvas one colour region may have (fraction); Vektor's smallest shape is ~0.02
      const MIN_COVER = 0.015;
      chk(E.EN.APPROVED[P.id] === true, P.id + ': painting not approved by leo (placeholder, must not ship)');
      const order = ShapeSim.PAINTERS.map(q => q.id).filter(id => id !== P.id).reverse();
      const eo = E.createEnding(P.id, { painters: ShapeSim.PAINTERS, rivals: order });
      chk(eo.rivals.join() === order.join(), P.id + ': custom beaten order not used');
      for (const bpm of [0, 134, 152]) {
        const cues = []; let skips = 0, starts = 0;
        const t0 = performance.now();
        const e = E.createEnding(P.id, { painters: ShapeSim.PAINTERS, bpm, onCue: n => cues.push(n), onSkip: () => skips++, onStart: () => starts++ });
        out.buildMs.push(performance.now() - t0);
        chk(e.cover.length === 7 && e.cover.every(c => c >= MIN_COVER), P.id + ': a colour covers under ' + MIN_COVER + ' of the canvas ' + e.cover.map(c => c.toFixed(3)));
        chk(e.rivalT.length === 6 && e.rivalT.every((x, i) => !i || x > e.rivalT[i - 1]) && e.rivalT[0] > e.T.PAINT, P.id + ': rival times ' + e.rivalT);
        chk([e.T.PAINT].concat(e.rivalT).every(x => Math.abs(x / e.beat - Math.round(x / e.beat)) < 1e-6) && Math.abs((e.T.NAME / e.beat) % 4) < 1e-6, P.id + ': blooms off the beat or name off the bar');
        chk(e.rivalT[5] + E.EN.BLOOM <= e.T.NAME, P.id + ': last bloom ends after the name');
        e.begin(); chk(starts === 1, P.id + ': onStart');
        chk(e.input() === '', P.id + ': input inside grace not ignored');
        arm();
        let n = 0; while (!e.held && n < 60 * 30) { e.step(1 / 60); const a = performance.now(); e.draw(cx); cx.getImageData(0, 0, 1, 1); out.maxDraw = Math.max(out.maxDraw, performance.now() - a); n++; }
        disarm();
        chk(allocs === 0, P.id + ': allocations in step/draw ' + allocs);
        chk(Math.abs(n - 60 * e.T.PROMPT) <= 2, P.id + ': hold not reached at T_PROMPT, frames ' + n);
        chk(cues.join(',') === e.cues.map(c => c[1]).join(','), P.id + ': cues ' + cues);
        chk(e.input() === 'done', P.id + ': continue did not return done');
        const e2 = E.createEnding(P.id, { painters: ShapeSim.PAINTERS, onSkip: () => skips++ }); e2.begin();
        for (let i = 0; i < 120; i++) e2.step(1 / 60);
        chk(e2.input() === 'skip' && e2.held && skips === 1, P.id + ': skip');
      }
    }
    for (const over of [false, true]) {
      const cues = []; let sk = 0;
      const d = E.createDefeat('swirl', 'grid', { painters: ShapeSim.PAINTERS, gameOver: over, onCue: n => cues.push(n), onSkip: () => sk++ });
      d.begin(); chk(d.input() === '', 'defeat grace');
      arm(); let n = 0; while (!d.rest && n < 600) { d.step(1 / 60); d.draw(cx); n++; } disarm();
      chk(allocs === 0, 'defeat allocations ' + allocs);
      chk(Math.abs(n - 60 * (over ? E.DF.T_REST_OVER : E.DF.T_REST)) <= 2, 'defeat rest frames ' + n);
      chk(cues.join(',') === (over ? E.DF.CUES_OVER : E.DF.CUES).map(c => c[1]).join(','), 'defeat cues ' + cues);
      chk(d.input() === 'done', 'defeat done at rest');
      const d2 = E.createDefeat('dot', 'howl', { painters: ShapeSim.PAINTERS, gameOver: over, onSkip: () => sk++ }); d2.begin();
      for (let i = 0; i < 30; i++) d2.step(1 / 60);
      chk(d2.input() === 'skip' && d2.rest && sk === 1, 'defeat skip');
    }
    return out;
  });
  await b.close();
  const fails = r.fails.concat(errs.map(e => 'page error ' + e));
  console.log(`ENDING CHECK: ${fails.length ? 'FAIL' : 'PASS'}, ${r.n - r.fails.length} of ${r.n} checks (+ page errors ${errs.length}); build max ${Math.max(...r.buildMs).toFixed(1)} ms, draw max ${r.maxDraw.toFixed(1)} ms (software GPU)`);
  fails.forEach(f => console.log('FAIL ' + f));
  process.exit(fails.length ? 1 : 0);
})();
