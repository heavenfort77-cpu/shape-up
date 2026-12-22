// Opening check: fixed 60 Hz steps, beat frames, skip, returning player, no allocation in draw/step, text keys exist.
const { chromium } = require('playwright');
const fs = require('fs');
const G = require('path').join(__dirname, '..') + '/';
const title = fs.readFileSync(G + 'title.js', 'utf8'), sim = fs.readFileSync(G + 'sim.js', 'utf8');
const out = process.argv[2] || G + 'reports/l1';
fs.mkdirSync(out, { recursive: true });
const fails = [];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const html = `<body style="margin:0"><canvas id=c width=960 height=540></canvas><script>${sim}</script><script>${title}</script></body>`;
  await p.route('http://op.test/', rt => rt.fulfill({ contentType: 'text/html', body: html }));
  await p.goto('http://op.test/');
  const r = await p.evaluate(() => {
    const T = ShapeTitle, OP = T.OP, cx = document.getElementById('c').getContext('2d');
    try { localStorage.clear(); } catch (e) {}
    const res = { missing: [], allocs: 0, frames: 0, maxDrawMs: 0 };
    for (const k of ['OP_FRAME','OP_SEVEN','OP_TAKE','OP_LAST','GAME_TITLE','PRESS','SKIP']) if (!T.TEXT[k]) res.missing.push(k);
    const cues = []; const op = T.createOpening({ painters: ShapeSim.PAINTERS, onCue: n => cues.push(n + '@' + op.t.toFixed(4)), onStart: () => { res.started = (res.started || 0) + 1; }, onSkip: () => { res.skipped = (res.skipped || 0) + 1; } });
    // count allocations of canvases/gradients/images during step+draw
    const undo = []; const wrap = (o, k) => { const f = o[k]; undo.push(() => { o[k] = f; }); o[k] = function () { res.allocs++; return f.apply(this, arguments); }; };
    wrap(document, 'createElement'); wrap(CanvasRenderingContext2D.prototype, 'createLinearGradient');
    wrap(CanvasRenderingContext2D.prototype, 'createRadialGradient'); wrap(CanvasRenderingContext2D.prototype, 'createPattern');
    const OC = window.OffscreenCanvas; undo.push(() => { window.OffscreenCanvas = OC; }); window.OffscreenCanvas = function (w, h) { res.allocs++; return new OC(w, h); };
    op.begin(); res.startT = op.t;
    // press-to-begin gate: the clock waits until the first press, which reports 'begin' (sound unlocks there)
    res.gated = op.gated; for (let i = 0; i < 120; i++) op.step(1 / 60); res.gateHeld = op.t === 0 && cues.length === 0;
    res.beginRet = op.input(); res.cuesBefore = cues.length;
    res.graceIgnored = op.input() === '';
    let n = 0;
    while (!op.atTitle && n < 60 * 40) { op.step(1 / 60); const t0 = performance.now(); op.draw(cx); cx.getImageData(0, 0, 1, 1); const dms = performance.now() - t0; if (n === 0) res.firstDrawMs = dms; else res.maxDrawMs = Math.max(res.maxDrawMs, dms); if (dms > 20) (res.slow = res.slow || []).push(op.t.toFixed(2) + ":" + dms.toFixed(0)); n++; }
    undo.forEach(f => f());
    res.cues = cues.join(','); res.cueWant = JSON.stringify(OP.CUES);
    res.cueOk = cues.length === OP.CUES.length && cues.every((c, i) => { const [nm, tt] = c.split('@'); return nm === OP.CUES[i][1] && Math.abs(+tt - OP.CUES[i][0]) <= 1 / 60 + 1e-3; });
    res.titleT = OP.T_TITLE; res.frames = n;
    res.cueTie = OP.CUES.find(c => c[1] === 'CUT')[0] === OP.T_CUT && OP.CUES.find(c => c[1] === 'TITLE')[0] === OP.T_TITLE; res.reachedTitle = op.atTitle; res.seen = localStorage.getItem(OP.SEEN_KEY);
    res.titleInput = op.input();
    // skip from mid-opening
    localStorage.clear(); let sk = 0; const o2 = T.createOpening({ painters: ShapeSim.PAINTERS, onSkip: () => sk++ }); o2.begin(); o2.input();
    for (let i = 0; i < 300; i++) o2.step(1 / 60);
    res.skip = o2.input(); res.skipCb = sk; res.skipAtTitle = o2.atTitle; res.skipSeen = localStorage.getItem(OP.SEEN_KEY);
    // returning player
    const o3 = T.createOpening({ painters: ShapeSim.PAINTERS }); o3.begin(); res.returnAtTitle = o3.atTitle;
    // names from sim
    res.names = ShapeSim.PAINTERS.map(q => q.name).join(',');
    return res;
  });
  let nChk = 0; const chk = (ok, msg) => { nChk++; if (!ok) fails.push(msg); };
  chk(errs.length === 0, 'page errors: ' + errs.join('|'));
  chk(r.missing.length === 0, 'missing text keys ' + r.missing);
  chk(r.startT === 0, 'fresh player did not start at 0');
  chk(r.graceIgnored, 'input inside grace was not ignored');
  chk(r.gated && r.gateHeld && r.beginRet === 'begin' && r.started === 1, 'press-to-begin gate: ' + JSON.stringify([r.gated, r.gateHeld, r.beginRet, r.started]));
  // every cue fires once, in order, within one 60 Hz step of its listed time (times come from OP.CUES)
  chk(r.cueTie, 'CUT/TITLE cue times differ from T_CUT/T_TITLE');
  chk(r.cueOk, 'cues out of order or time: ' + r.cues + ' expected ' + r.cueWant);
  chk(r.skipCb === 1, 'skip did not call onSkip once');
  chk(r.reachedTitle && Math.abs(r.frames - 60 * r.titleT) <= 2, 'title not reached at T_TITLE, frames ' + r.frames);
  chk(r.seen === '1', 'seen not saved after full view');
  chk(r.titleInput === 'start', 'title input did not return start');
  chk(r.skip === 'skip' && r.skipAtTitle && r.skipSeen === '1', 'skip failed');
  chk(r.returnAtTitle, 'returning player not sent to title');
  chk(r.allocs === 0, 'allocations in step/draw: ' + r.allocs);
  // beat frames for the contact sheet
  const shots = [1.3, 4.2, 7.0, 10.6, 13.3, 15.6, 17.8];
  for (const s of shots) {
    await p.evaluate(s => { localStorage.clear(); if (!window.__op) window.__op = ShapeTitle.createOpening({ painters: ShapeSim.PAINTERS });
      const op = window.__op; op.begin(); op.gated = false; op.t = 0; op.atTitle = false; const n = Math.round(s * 60); for (let i = 0; i < n; i++) op.step(1/60);
      op.draw(document.getElementById('c').getContext('2d')); }, s);
    await p.screenshot({ path: `${out}/op_${String(s).replace('.', '_')}.png` });
  }
  console.log(`opening check: ${fails.length ? 'FAIL' : 'PASS'} (${nChk} checks, frames ${r.frames}, first draw ${(r.firstDrawMs || 0).toFixed(1)} ms, max later draw ${r.maxDrawMs.toFixed(2)} ms, software GPU, allocs ${r.allocs}) slow ${r.slow}`);
  fails.forEach(f => console.log('FAIL ' + f));
  await b.close(); process.exit(fails.length ? 1 : 0);
})();
