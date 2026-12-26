// one move at chosen frames in the fight: node shots_steps.js GAME OUT painter MOVE f1,f2,... [rival x]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [, , dir, out, id, k, F, fx] = process.argv;
(async () => {
  const web = await require(path.join(path.resolve(dir), 'tools/serve.js'))(path.join(path.resolve(dir), 'index.html'), path.resolve(dir)); const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 960, height: 540 } }); pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.goto(web.url); await pg.waitForFunction(() => typeof FR === 'object'); await pg.evaluate(() => FR.all());
  await pg.evaluate(id => { pick = P.findIndex(p => p.id === id); cpu = id === 'swirl' ? 1 : 0; FXART.want(id, P[cpu].id, null); ShapeArcade.steps = () => {}; S.resetRound(g, pick, cpu); loadStage(P[STAGEI = cpu].id, P[pick].id, P[cpu].id); newRound(); scene = 'fight'; }, id);
  await pg.waitForFunction(() => { if (STG.winReady >= 4 && STG.winBuilt < 4) stageBuildStep(); return STG.ready >= 4 && STG.winBuilt >= 4; }, null, { timeout: 60000 }); await pg.waitForTimeout(1500); await pg.waitForFunction(() => FXART.ready());
  const R = await pg.evaluate(([k, F, fx]) => { window.requestAnimationFrame = () => 0; const i0 = S.makeInput(), i1 = S.makeInput(), R = []; S.resetRound(g, pick, cpu); newRound(); scene = 'fight'; const a = g.f[0]; a.x = 330; g.f[1].x = fx; for (let i = 0; i < 90; i++) camUpdate(1); a.st = S.ST.MOVE; a.mv = S.MV[k]; a.mf = 0; a.face = 1;
    for (let n = 0; n < 300 && F.length; n++) { SIM_STEP(g, i0, i1); bannerT = 0; stageTiles(1 / 60); camUpdate(1 / 60); if (a.mf >= F[0] || a.st !== S.ST.MOVE) { draw(); R.push([F.shift(), document.querySelector('canvas').toDataURL('image/jpeg', .92)]); } } return R; }, [k, F.split(',').map(Number), +(fx || 560)]);
  for (const [f, d] of R) fs.writeFileSync(`${out}/${id}_${k}_${f}.jpg`, Buffer.from(d.split(',')[1], 'base64')); await b.close(); web.close();
})().catch(e => { console.log('ERR', e.message.slice(0, 400)); process.exit(1); });
