// every attack of a painter in the real fight view, one warning and one painted frame each: node shots_attacks.js <gameDir> <outDir> <painter ...>; the new moves instead: KEYS=SPECIAL2,RISE2,BACK2,SUPER1,SUPER3 node ...
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [, , dir, out, ...ids] = process.argv;
(async () => {
  const web = await require(path.join(path.resolve(dir), 'tools/serve.js'))(path.join(path.resolve(dir), 'index.html'), path.resolve(dir)); const b = await chromium.launch();
  await Promise.all(ids.map(async id => {
    const pg = await b.newPage({ viewport: { width: 960, height: 540 } }), er = []; pg.on('pageerror', e => er.push(e.message));
    await pg.goto(web.url); await pg.waitForFunction(() => typeof FR === 'object'); await pg.evaluate(() => FR.all());
    await pg.evaluate(id => { pick = P.findIndex(p => p.id === id); cpu = id === 'swirl' ? 1 : 0; FXART.want(id, P[cpu].id, null); ShapeArcade.steps = () => {}; S.resetRound(g, pick, cpu); loadStage(P[STAGEI = cpu].id, P[pick].id, P[cpu].id); newRound(); scene = 'fight'; }, id);
    await pg.waitForFunction(() => { if (STG.winReady >= 4 && STG.winBuilt < 4) stageBuildStep(); return STG.ready >= 4 && STG.winBuilt >= 4 && STG.tiles[0].complete; }, null, { timeout: 90000 });
    await pg.waitForTimeout(2500); await pg.waitForFunction(() => FXART.ready());
    const shots = await pg.evaluate(KEYS => {
      window.requestAnimationFrame = () => 0; const R = [], M = S.MV, i0 = S.makeInput(), i1 = S.makeInput();
      for (const k of KEYS) {
        if (M[k] === undefined) { R.push([k + '_missing', '']); continue; }
        S.resetRound(g, pick, cpu); newRound(); scene = 'fight'; bannerT = 0; const a = g.f[0], f = g.f[1]; a.x = 330; f.x = ['SPECIAL', 'BACK', 'SUPER'].includes(k) ? 640 : k === 'RISE2' || k === 'SUPER3' || k === 'SUPER1' ? 480 : 560; for (let i = 0; i < 90; i++) camUpdate(1);
        a.st = S.ST.MOVE; a.mv = M[k]; a.mf = 0; a.face = 1; if (k === "AIR") { a.y = 70; a.vy = 60; } const md = S.moveData(a), su = md[0], late = g.f[0].p, sp = S.isSpec(a.mv) ? S.specOf(a, a.mv) : null;
        const t0 = Math.max(2, Math.round(su * .7)), t1 = k === 'DEFENCE' ? su + 3 : su + 2 + (sp && sp.fuse ? sp.fuse : 0) + (sp && sp.kind === 'proj' ? 6 : 0), t2 = k === 'SUPER' && sp && sp.fall ? su + 26 : t1;
let got = 0, after = 0; for (let n = 1; n <= 260 && got < 2; n++) { const was = a.mf; SIM_STEP(g, i0, i1); bannerT = 0; stageTiles(1 / 60); camUpdate(1 / 60); if (a.mf === was && a.st === S.ST.MOVE && a.mf < t0) continue; after++; if ((got === 0 && a.mf >= t0) || (got === 1 && (sp && sp.kind === 'mine' && a.mv >= 12 ? g.proj.some((q, i) => q.fuse === 0 && q.mv === a.mv && q.life > 0 && FXART.shown(q, i, g.frame, f.st)) : a.mf >= t2 + (sp && sp.fall && a.mv >= 12 ? 11 : 0))) || (got === 1 && a.st !== S.ST.MOVE && !(sp && a.mv >= 12))) { draw(); R.push([k + (got ? '_b' : '_a'), document.querySelector('canvas').toDataURL('image/jpeg', .9)]); got++; } }
      }
      return R; }, (process.env.KEYS || 'LIGHT,HEAVY,LOW,SWEEP,AIR,SPECIAL,RISE,BACK,SUPER,DEFENCE').split(','));
    for (const [n, d] of shots) if (d) fs.writeFileSync(`${out}/${id}_${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); else console.log(id, n);
    console.log(id, shots.length, er.slice(0, 2)); await pg.close(); }));
  await b.close(); web.close();
})().catch(e => { console.log('ERR', e.message.slice(0, 600)); process.exit(1); });
