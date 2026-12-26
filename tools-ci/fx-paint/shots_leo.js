// the sheet for leo: node shots_leo.js <gameDir> <outDir> <painter ...>  (clean view, set-down supers shown before they hit)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const [, , dir, out, ...ids] = process.argv;
(async () => { const G = path.resolve(dir), web = await require(path.join(G, 'tools/serve.js'))(path.join(G, 'index.html'), G), b = await chromium.launch();
  await Promise.all(ids.map(async id => { const pg = await b.newPage({ viewport: { width: 960, height: 540 } }), er = []; pg.on('pageerror', e => er.push(e.message)); await pg.goto(web.url); await pg.waitForFunction(() => typeof FR === 'object'); await pg.evaluate(() => FR.all());
    await pg.evaluate(id => { const S0 = { swirl: 1, grid: 4, constellation: 4, mosaic: 0, wave: 5, howl: 0, dot: 1 }; pick = P.findIndex(p => p.id === id); cpu = S0[id]; FXART.want(id, P[cpu].id, null); ShapeArcade.steps = () => {}; S.resetRound(g, pick, cpu); loadStage(P[STAGEI = cpu].id, P[pick].id, P[cpu].id); newRound(); scene = 'fight'; }, id);
    await pg.waitForFunction(() => { if (STG.winReady >= 4 && STG.winBuilt < 4) stageBuildStep(); return STG.ready >= 4 && STG.winBuilt >= 4 && STG.tiles[0].complete; }, null, { timeout: 90000 }); await pg.waitForTimeout(2500); await pg.waitForFunction(() => FXART.ready());
    const shots = await pg.evaluate(() => { window.requestAnimationFrame = () => 0; COACH.drawChip = COACH.drawTags = () => {}; const R = [], M = S.MV, i0 = S.makeInput(), i1 = S.makeInput();
      for (const k of ['HEAVY', 'SPECIAL', 'RISE', 'BACK', 'SUPER']) { S.resetRound(g, pick, cpu); newRound(); scene = 'fight'; bannerT = 0; const a = g.f[0], f = g.f[1]; a.x = 370; f.x = 590; for (let i = 0; i < 90; i++) camUpdate(1);
        a.st = S.ST.MOVE; a.mv = M[k]; a.mf = 0; a.face = 1; const md = S.moveData(a), su = md[0], sp = S.isSpec(a.mv) ? S.specOf(a, a.mv) : null, fall = sp && sp.fall;
        for (let n = 0; n < 300; n++) { SIM_STEP(g, i0, i1); bannerT = 0; stageTiles(1 / 60); const pr = g.proj.filter(p => p.on), live = sp && (sp.kind === 'mine' || sp.kind === 'field'); if (pr.length && (live || fall)) f.x = 760; camUpdate(1 / 60);
          const go = fall ? pr.length && pr[Math.min(1, pr.length - 1)].y < 105 : live ? pr.length && pr[0].fuse === 0 && !(pr[0].hold > 0) : sp && sp.kind === 'proj' ? pr.length && a.mf > su + 5 : a.mf >= su + 3;
          if (go) { draw(); R.push([k, document.querySelector('canvas').toDataURL('image/png')]); break; } } }
      return R; });
    for (const [n, d] of shots) fs.writeFileSync(`${out}/${id}_${n}.png`, Buffer.from(d.split(',')[1], 'base64')); console.log(id, shots.length, er.slice(0, 1)); await pg.close(); }));
  await b.close(); web.close(); })().catch(e => { console.log('ERR', e.message.slice(0, 500)); process.exit(1); });
