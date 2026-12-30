// PAINT1 check: node tools/paint-check.js [gameDir]. Real pages, desktop and phone. One hit = one patch; never more than one step a frame; clean arena
// after a new round; nothing while paused; training refill; an online correction leaves no trace; both players see the same picture; warmed under the VS card.
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const srv = http.createServer((q, r) => fs.readFile(path.join(dir, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': q.url.endsWith('.html') ? 'text/html' : q.url.endsWith('.js') ? 'text/javascript' : q.url.endsWith('.json') ? 'application/json' : 'image/webp' }); r.end(d); }));
let bad = 0; const say = (n, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'} ${n}: ${x}`); };
async function run(b, name, opt) {
  const pg = await b.newPage(opt), er = []; pg.on('pageerror', e => er.push(e.message)); await pg.goto(`http://localhost:${srv.address().port}/index.html`);
  await pg.waitForFunction(() => typeof FR === 'object'); await pg.evaluate(() => FR.all());
  await pg.waitForFunction(() => typeof MFR !== 'undefined' && MFR.every(fr => fr.every(o => o.img || !o.w)), null, { timeout: 90000 });
  // the real way into a fight: VS card and rehearsal
  await pg.evaluate(() => { ShapeArcade.A.mode = 'training'; scene = 'select'; pick = 6; ShapeArcade.startMatch(); });
  await pg.waitForFunction(() => scene === 'fight', null, { timeout: 60000 });
  const w = await pg.evaluate(() => [PAINT.stamps(), PAINT.patches(), PAINT.own.every(v => v < 0)]);
  say(name + ' warmed under the VS card', w[0] > 0 && w[1] === 0 && w[2], `${w[0]} steps drawn there, ${w[1]} patches left on the arena`);
  await pg.evaluate(() => { window.requestAnimationFrame = () => 0; ShapeArcade.steps = () => {}; });
  const r = await pg.evaluate(() => {
    const o = {}, C2 = S.CONFIG, sum = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 7; for (let i = 0; i < d.length; i += 3) h = (h * 31 + d[i]) | 0; return h; };
    const clean = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); return c; };
    const fresh = () => { S.resetRound(g, 6, 0); newRound(); for (let i = 0; i < 6; i++) { g.frame++; stageTiles(1 / 60); } };
    let most = 0; const tick = (n, dt) => { for (; n > 0; n--) { const s = PAINT.stamps(); g.frame++; stageTiles(dt || 1 / 60); most = Math.max(most, PAINT.stamps() - s); } };
    const c0 = sum(clean(STG.near)), f0 = sum(clean(STG.far));
    // 1: a plain hit, a six-hit rush (2 frames apart), a three-shot volley (6 frames apart)
    fresh(); g.f[1].hp -= 7.3; tick(60); o.one = PAINT.patches(); for (let i = 0; i < 6; i++) { g.f[1].hp -= 2; tick(2); } tick(60); o.rush = PAINT.patches() - o.one; for (let i = 0; i < 3; i++) { g.f[0].hp -= 4; tick(6); } tick(120); o.volley = PAINT.patches() - o.one - o.rush;
    // 2: a finished arena stays still, and the draws of the stage stay two
    const s1 = PAINT.stamps(); tick(120); o.idle = PAINT.stamps() - s1; o.painted = sum(PAINT.near()) !== c0;
    // 3: new round
    fresh(); o.clean = sum(PAINT.near()) === c0 && sum(PAINT.far()) === f0 && PAINT.patches() === 0;
    // 4: training refill
    g.f[1].hp -= 10; tick(60); g.f[1].hp = C2.HP; tick(60); o.refill = PAINT.patches(); g.f[1].hp -= 10; tick(60); o.after = PAINT.patches();
    // 5: same fight on both devices; the second sees a wrong guess for 6 frames that is taken back, and runs at half the frame rate
    const fight = (guess, half) => { fresh(); for (const [a, d] of [[1, 8], [0, 12], [1, 3], [1, 20], [0, 9], [1, 11], [0, 24]]) { if (guess) { g.f[1 - a].hp -= 7; tick(6); g.f[1 - a].hp += 7; tick(24); } else tick(30); g.f[a].hp -= d; if (half) for (let i = 0; i < 45; i++) { g.frame += 2; stageTiles(1 / 30); } else tick(90); } tick(400); return [PAINT.patches(), sum(PAINT.near()), sum(PAINT.far())].join(); };
    o.a = fight(false, false); o.b = fight(true, true);
    // 6: graphics memory lost: rebuilt, clean, still working
    PAINT.lost(); tick(6); o.lost = PAINT.ready() && sum(PAINT.near()) === c0; g.f[0].hp -= 10; tick(60); o.lostHit = PAINT.patches();
    o.most = most; o.mem = (PAINT.near().width * PAINT.near().height + PAINT.far().width * PAINT.far().height) * 4 / 1048576;
    // 8: switch off = the plain arena
    PAINT.PAINT_CONFIG.ON = false; o.off = PAINT.near() === STG.near; PAINT.PAINT_CONFIG.ON = true; return o;
  });
  say(name + ' one hit, one patch', r.one === 1 && r.rush === 1 && r.volley === 1, `hit ${r.one}, six-hit rush ${r.rush}, three-shot volley ${r.volley}`);
  say(name + ' cost per frame', r.most <= 1 && r.idle === 0, `at most ${r.most} step a frame, ${r.idle} steps in 120 frames once painted`);
  say(name + ' new round is clean', r.painted && r.clean, r.clean); say(name + ' training refill', r.refill === 1 && r.after === 2, `${r.refill} then ${r.after}`);
  say(name + ' both players see the same', r.a === r.b, `${r.a} | ${r.b}`); say(name + ' graphics memory lost', r.lost && r.lostHit === 1, `${r.lost}, ${r.lostHit} patch after`); say(name + ' switch off', r.off, r.off);
  // pause: the real frame loop, a patch half spread
  const p = await pg.evaluate(() => { S.resetRound(g, 6, 0); newRound(); for (let i = 0; i < 10; i++) { g.frame++; stageTiles(1 / 60); } g.f[1].hp -= 20; for (let i = 0; i < 30; i++) { g.frame++; stageTiles(1 / 60); } paused = true; const a = PAINT.stamps(); for (let i = 0; i < 30; i++) frame(performance.now() + i * 17); const b = PAINT.stamps(); paused = false; for (let i = 0; i < 30; i++) { g.frame++; stageTiles(1 / 60); } return [b - a, PAINT.stamps() - b]; });
  say(name + ' paused', p[0] === 0 && p[1] > 0, `${p[0]} steps while paused, ${p[1]} after`); say(name + ' page errors', !er.length, er[0] || 'none');
  console.log(`info ${name}: two combined pictures ${r.mem.toFixed(1)} MB`); await pg.close();
}
(async () => { await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); await Promise.all([run(b, 'desktop', { viewport: { width: 960, height: 540 } }), run(b, 'phone', devices['Pixel 7 landscape'])]);
  console.log('PAINT-CHECK:', bad ? 'FAIL ' + bad : 'PASS'); await b.close(); srv.close(); process.exitCode = bad ? 1 : 0; })().catch(e => { console.log('PAINT-CHECK: FAIL', e.message); process.exit(1); });
