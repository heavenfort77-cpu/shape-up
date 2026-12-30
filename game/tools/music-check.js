// Whose music plays in the fight: the player's own fighter's, in every mode (leo 2026-12-30; before, the arena set it, so Arcade played the rival's).
// Real fights through the real VS card: all seven fighters in Arcade, one each in Versus and Training. The first music heard must be the player's own,
// and be on from the fight's first frame unless the loading card ran into its time limit (a slow test machine).
// Online, the second player's device: tools/net-rtc-check.js. Usage: node tools/music-check.js   (MUT=arena: the arena's painter again, must FAIL)
'use strict';
const { chromium } = require('playwright'), serve = require('./serve.js'), path = require('path');
(async () => {
  // MUT needs one fight only to show the fault
  const s = await serve(path.join(__dirname, '..', 'index.html')), b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  let bad = 0, n = 0; const chk = (v, t) => { n++; if (!v) { bad++; console.log('FAIL ' + t); } };
  const RUNS = [[['arcade', 0], ['arcade', 1], ['cpu', 0]], [['arcade', 2], ['arcade', 3], ['training', 0]], [['arcade', 4], ['arcade', 5], ['arcade', 6]]];
  if (process.env.MUT) RUNS.splice(0, 3, [['arcade', 6]]);
  await Promise.all(RUNS.map(async runs => {
    const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    await p.addInitScript(() => localStorage.setItem('shapeup.controls.v1', 'easy')); await p.goto(s.url);
    await p.waitForFunction(() => { try { return BOOT_EL === null; } catch (e) { return false; } }, null, { timeout: 60000 });
    await p.evaluate(async mut => {
      cardOpen = false; TEACH.jump(99); SA.unlock(); window.FIRST = window.OPENED = null;
      const sa = window.sceneAudio, k0 = SA.startFight;
      if (mut) SA.startFight = () => k0(STG.id.replace('_2x', ''));
      window.sceneAudio = function () { const enter = scene === 'fight' && lastScene !== 'fight'; sa(); if (enter) { OPENED = [ShapeArcade.A.prep, SA.fightMusic]; } if (!FIRST && scene === 'fight' && SA.fightMusic) FIRST = SA.fightMusic; };
    }, process.env.MUT === 'arena');
    for (const [mode, i] of runs) {
      await p.evaluate(([mode, i]) => { FIRST = OPENED = null; ShapeArcade.toMenu(); ShapeArcade.chooseMode(mode); pick = i; startMatch(); if (scene === 'ladder') ShapeArcade.key({ code: 'Enter' }); }, [mode, i]);
      const ok = await p.waitForFunction(() => FIRST !== null, null, { timeout: 60000 }).then(() => true, () => false);
      const r = await p.evaluate(i => [P[i].id, FIRST, STG.id, P[cpu].id, OPENED], i);
      chk(ok && r[1] === r[0], `${mode} as ${r[0]}: the fight opens with the music of ${r[1] || 'nobody'} (arena ${r[2]})`);
      chk(r[4] && (!r[4][0] || r[4][1] === r[0]), `${mode} as ${r[0]}: loaded, but the first frame has the music of ${(r[4] || [])[1] || 'nobody'}`);
      if (mode === 'arcade') chk(r[2].startsWith(r[3]) && r[3] !== r[0], `${mode} as ${r[0]}: the arena is ${r[2]}, not the rival ${r[3]}'s`);
    }
    chk(!er.length, 'page errors ' + er.slice(0, 2));
  }));
  console.log(`MUSIC-CHECK: ${bad ? 'FAIL' : 'PASS'} (${n - bad} of ${n})`); await b.close(); process.exit(bad ? 1 : 0);
})();
