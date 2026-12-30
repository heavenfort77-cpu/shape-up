// The first picture of every round shows that round (leo's laptop test 2026-12-30: a new fight opened with the last match's "Round 3" and one fighter off
// camera). Plays a real match to round 3, then a second one, and looks at the first drawn frame of each round: its words, both fighters whole on screen,
// the camera where the next frame has it. Usage: node tools/first-frame-check.js   (MUT=late: the look comes with the first step again, must FAIL)
'use strict';
const { chromium } = require('playwright'), serve = require('./serve.js'), path = require('path');
(async () => {
  const s = await serve(path.join(__dirname, '..', 'index.html')), b = await chromium.launch(); let bad = 0, n = 0; const chk = (v, t) => { n++; if (!v) { bad++; console.log('FAIL ' + t); } };
  for (const touch of [false, true]) {
    const p = await (await b.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 960, height: 540 } })).newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    await p.addInitScript(() => localStorage.setItem('shapeup.controls.v1', 'easy')); await p.goto(s.url); await p.waitForFunction(() => { try { return BOOT_EL === null; } catch (e) { return false; } });
    await p.evaluate(late => {
      cardOpen = false; TEACH.jump(99); ShapeArcade.A.mode = 'cpu'; window.OUT = []; window.MATCH = 0; let seen = '';
      if (late) { const real = window.roundLook; window.roundLook = () => {}; window.newRound = () => real(); }
      const draw0 = window.drawFight; window.drawFight = function () {
        draw0(); if (scene !== 'fight') return; const m = ShapeArcade.match, k = MATCH + ':' + m.round, z = VIEW.ZOOM, last = OUT[OUT.length - 1];
        const x = g.f.map(f => 480 + z * (f.x - camX) + (typeof padX === 'number' ? padX : 0));
        if (k !== seen) { seen = k; OUT.push({ k, round: m.round, banner, t: bannerT, x, next: null }); } else if (last && !last.next) last.next = x;
      };
    }, process.env.MUT === 'late');
    const start = i => p.evaluate(i => { MATCH++; scene = 'select'; pick = i; startMatch(); }, i);
    await start(0); await p.waitForFunction(() => scene === 'fight', null, { timeout: 60000 });
    // the fighters stand in a corner when a round ends: the next one starts in the middle, so an old camera shows
    for (const r of [2, 3]) {
      await p.waitForFunction(() => scene === 'fight' && bannerT <= 0, null, { timeout: 30000 }); await p.evaluate(() => { g.f[0].x = 860; g.f[1].x = 915; }); await p.waitForTimeout(700);
      await p.evaluate(() => { ShapeArcade.match.ko = 2; }); await p.waitForFunction(r => ShapeArcade.match.round === r, r, { timeout: 30000 });
    }
    await p.waitForFunction(() => bannerT <= 0, null, { timeout: 30000 }); await p.evaluate(() => { g.f[0].x = 860; g.f[1].x = 915; });
    await p.waitForTimeout(700); await p.evaluate(() => ShapeArcade.toMenu()); await start(4); await p.waitForFunction(() => scene === 'fight' && OUT.length && OUT[OUT.length - 1].k === '2:1' && OUT[OUT.length - 1].next, null, { timeout: 60000 });
    const o = await p.evaluate(() => OUT), tag = touch ? 'phone ' : 'desktop ';
    chk(o.map(f => f.k).join() === '1:1,1:2,1:3,2:1', tag + 'rounds seen: ' + o.map(f => f.k));
    for (const f of o) {
      chk(f.t > 0 && f.banner === 'Round ' + f.round, `${tag}match:round ${f.k}: the first frame says "${f.banner}"`);
      chk(f.x.every(x => x > 60 && x < 900), `${tag}match:round ${f.k}: fighters at ${f.x.map(Math.round)} on the first frame`);
      chk(!f.next || f.x.every((x, i) => Math.abs(x - f.next[i]) < 30), `${tag}match:round ${f.k}: the camera jumps after the first frame, ${f.x.map(Math.round)} to ${(f.next || []).map(Math.round)}`);
    }
    chk(!er.length, tag + 'page errors ' + er.slice(0, 2));
  }
  console.log(`FIRST-FRAME-CHECK: ${bad ? 'FAIL' : 'PASS'} (${n - bad} of ${n})`); await b.close(); process.exit(bad ? 1 : 0);
})();
