// FEEL1 clip: plays one scripted exchange (Nocturne vs Quadra: poke, poke into special combo, blocked poke, super)
// step by step on the real page and saves every drawn frame. Usage: node tools/feel-clip.js <index.html> <outdir>
// Works on builds with and without feel.js. Prints FEEL-CLIP: PASS/FAIL and the hitstop frames seen.
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
// script length in drawn frames (60 per second)
const FRAMES = 240;
(async () => {
  const page = path.resolve(process.argv[2]), out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  const web = await require('./serve.js')(page); await pg.goto(web.url);
  // leo 12-22 (no special button): the clip's special and super are rolled motions, from the shared test helper
  await pg.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'motion-input.js'), 'utf8').replace('module.exports = { SEQ, motionAt };', 'window.motionAt = motionAt;') });
  await pg.waitForFunction(() => typeof FR === 'object'); await pg.evaluate(() => FR.all());
  await pg.waitForFunction(() => typeof MFR !== 'undefined' && MFR.every(fr => fr.every(o => o.img || !o.w)), null, { timeout: 120000 });
  // run the page's own loop in a fight first so the stage decodes and warms (its STG.ready counts the stage layers drawn)
  await pg.evaluate(() => { pick = 0; cpu = 1; S.resetRound(g, pick, cpu); scene = 'fight'; ShapeArcade.steps = () => {}; newRound(); });
  await pg.waitForFunction(() => STG.ready >= 4, null, { timeout: 60000 }).catch(() => console.log('stage art not ready: flat floor'));
  await pg.evaluate(() => {
    // stop the page's own loop: this tool steps the sim and draws itself
    window.requestAnimationFrame = () => 0;
    window.__cap = { i0: S.makeInput(), i1: S.makeInput(), frozen: 0 };
    pick = 0; cpu = 1; S.resetRound(g, pick, cpu); scene = 'fight'; newRound(); bannerT = 0;
    g.f[0].x = 420; g.f[1].x = 500; camUpdate(1);
  });
  await new Promise(r => setTimeout(r, 300));
  for (let f = 0; f < FRAMES; f++) {
    const url = await pg.evaluate((f) => {
      const c = __cap, i0 = c.i0, i1 = c.i1;
      // p0: poke (f 4-8), poke into special combo (f 50-54, 236 + its button f 57-60), blocked poke (f 120-124), super 236236 with a full meter (f 164-170)
      i0.lp = (f >= 4 && f <= 8) || (f >= 50 && f <= 54) || (f >= 120 && f <= 124);
      i0.right = f >= 30 && f <= 46;
      i0.down = i0.left = i0.lk = false;
      if (f >= 57 && f <= 60) motionAt(i0, f, 57, g.f[0].p, 'special', g.f[0].face);
      if (f >= 164 && f <= 170) motionAt(i0, f, 164, g.f[0].p, 'sup', g.f[0].face);
      // p1 stands still, then guards (holds away = right, it faces left) from f 100 to 150
      i1.right = f >= 100 && f <= 150;
      if (f === 165) g.tiles.fill(0);
      if (g.f[0].hs || g.f[1].hs) c.frozen++;
      S.step(g, i0, i1);
      if (typeof FEEL !== 'undefined') FEEL.step(1 / 60);
      camUpdate(1 / 60); bannerT = 0; draw();
      return document.querySelector('canvas').toDataURL('image/png');
    }, f);
    fs.writeFileSync(path.join(out, 'f' + String(f).padStart(3, '0') + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  }
  const r = await pg.evaluate(() => ({ frozen: __cap.frozen, hp: [g.f[0].hp, g.f[1].hp] }));
  console.log(`frames ${FRAMES}, hitstop frames ${r.frozen}, hp ${r.hp[0].toFixed(1)} / ${r.hp[1].toFixed(1)}`);
  console.log(errs.length ? 'FEEL-CLIP: FAIL page errors: ' + errs.join(' | ') : 'FEEL-CLIP: PASS');
  await b.close(); web.close();
  process.exitCode = errs.length ? 1 : 0;
})().catch(e => { console.log('FEEL-CLIP: FAIL ' + e.message); process.exit(1); });
