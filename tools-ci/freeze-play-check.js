// Does a long frame (the post-banner freeze, 49-79 ms on the laptop) change gameplay? Headless, the game's own frame loop
// driven with set frame times (rAF replaced). Usage: node tools-ci/freeze-play-check.js <game dir>
// A: same per-sim-frame inputs, steady 6 ms frames vs. one 79 ms frame after the banner: sim state compared frame by frame.
// B: a light-attack tap (keydown+keyup) that starts and ends inside one frozen frame vs. a tap spread over 2 frames.
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = process.argv[2];
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':f.endsWith('.webp')?'image/webp':'application/octet-stream'}); fs.createReadStream(f).pipe(r); }).listen(0);
async function page(b) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.addInitScript(() => { let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); const Q = []; window.requestAnimationFrame = f => { Q.push(f); return Q.length; }; window.__tick = ms => { window.__now = (window.__now || performance.now()) + ms; const fs = Q.splice(0); for (const f of fs) f(window.__now); }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => typeof ShapeArcade === 'object');
  await p.evaluate(() => { for (let i = 0; i < 200 && scene !== 'menu'; i++) { if (scene === 'opening') openingDone(); if (cardOpen) { cardOpen = false; scene = 'menu'; } __tick(16); } });
  return p;
}
// state at sim frame n: positions, hp, states of both fighters
const snap = () => g.f.map(a => [a.x.toFixed(3), a.y.toFixed(3), a.hp, a.st, a.mv | 0].join(',')).join(';') + ';t' + g.frame;
(async () => {
  const b = await chromium.launch(); let fails = 0;
  // A: scripted inputs per sim frame (both sides), so only the frame times differ between the two runs
  const runA = async freezeMs => { const p = await page(b); return p.evaluate(async ([fz, snapSrc]) => { const snap = eval(snapSrc);
    ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = 2;
    readPlayer = function (i) { const f = g.frame; i.left = (f >> 5) % 3 === 0; i.right = (f >> 5) % 3 === 1; i.up = f % 97 === 5; i.down = false; i.light = f % 23 < 3; i.special = f % 151 < 2; i.defence = f % 61 < 6; i.sup = false; };
    startMatch(); for (let i = 0; i < 2000 && scene !== 'fight'; i++) { __tick(6); await new Promise(r => setTimeout(r, 2)); }
    const S0 = []; let frozen = false; const want = 600;
    for (let i = 0; i < 20000 && g.frame < want; i++) { const m = ShapeArcade.A.m; if (fz && !frozen && m.banner === 0 && g.frame > 0) { frozen = true; __tick(fz); } else __tick(6); S0[g.frame] = snap(); }
    return S0; }, [freezeMs, snap.toString()]); };
  const a1 = await runA(0), a2 = await runA(79); let diff = 0, first = -1, n = 0;
  for (let f = 0; f < Math.max(a1.length, a2.length); f++) { if (a1[f] === undefined || a2[f] === undefined) continue; n++; if (a1[f] !== a2[f]) { diff++; if (first < 0) first = f; } }
  console.log(`${diff ? 'FAIL' : 'PASS'} A same inputs, one 79 ms frame after the banner: ${n} sim frames compared, ${diff} differ${diff ? ' (first at frame ' + first + ')' : ''}`); if (diff) fails++;
  // B: a real key tap through the page's keydown/keyup path
  const runB = async inside => { const p = await page(b); return p.evaluate(async inside => {
    ShapeArcade.A.mode = 'training'; scene = 'select'; pick = 2; startMatch(); for (let i = 0; i < 2000 && scene !== 'fight'; i++) { __tick(6); await new Promise(r => setTimeout(r, 2)); }
    for (let i = 0; i < 400 && ShapeArcade.A.m.banner > 0; i++) __tick(6); for (let i = 0; i < 20; i++) __tick(6);
    const a = g.f[0], st0 = a.st; let attacked = false; const key = t => dispatchEvent(new KeyboardEvent(t, { code: 'KeyJ' }));
    if (inside) { key('keydown'); key('keyup'); __tick(79); } else { key('keydown'); __tick(79); key('keyup'); __tick(6); }
    for (let i = 0; i < 30; i++) { if (a.st === S.ST.MOVE) attacked = true; __tick(6); }
    return scene + ' ' + attacked; }, inside); };
  const bOut = await runB(false), bIn = await runB(true);
  console.log(`INFO B tap held across a frame: attack ${/true/.test(bOut) ? 'started' : 'LOST'} (${bOut}); tap pressed and released inside one 79 ms frame: attack ${/true/.test(bIn) ? 'started' : 'LOST'} (${bIn})`);
  await b.close(); srv.close(); console.log(fails ? 'FREEZE PLAY CHECK: FAIL' : 'FREEZE PLAY CHECK: PASS (A)');
})();
