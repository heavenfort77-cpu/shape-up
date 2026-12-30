// KO1 + LOOK1 check (leo 2026-12-26): what a knockout, a hit, a super, the shadows and the sharp canvas put on screen, for every painter.
// Real page and real drawing; the clock is driven by hand (60 and 165 pictures a second), so nothing waits on wall time. Prints PASS/FAIL lines only.
// MUT=cam | flash | freeze | pose puts one old fault back and must make this fail.
'use strict';
const { chromium } = require('playwright'), MUT = process.env.MUT || '';
(async () => {
  const web = await require('./serve.js')(require('path').join(__dirname, '..', 'index.html')), b = await chromium.launch(), fails = []; let n = 0;
  const open = async (init, view, dpr) => {
    const c = await b.newContext({ viewport: view || { width: 1280, height: 720 }, deviceScaleFactor: dpr || 1 }), p = await c.newPage(); p.on('pageerror', e => fails.push('page error: ' + e));
    if (init) await p.addInitScript(init); await p.goto(web.url); await p.waitForFunction(() => typeof FR === 'object' && LOOK.back); return p;
  };
  const p = await open(); await p.evaluate(() => FR.all());
  const r = await p.evaluate(MUT => {
    window.requestAnimationFrame = () => 0; const out = [], ST = S.ST, MV = S.MV, F = FEEL.F, K = FEEL.FEEL_CONFIG, inn = [S.makeInput(), S.makeInput()]; let n = 0;
    const ok = (v, m) => { n++; if (!v) out.push(m); };
    if (MUT === 'flash') K.FLASH_S = 12 / 60; if (MUT === 'freeze') C.SUPER_FREEZE = 0;
    ShapeArcade.A.mode = 'cpu'; scene = 'fight';
    const setup = (i, j, x0, x1) => { pick = i; cpu = j; S.resetRound(g, i, j); newRound(); FEEL.reset(); bannerT = 0; for (const o of inn) for (const k in o) o[k] = false; g.f[0].x = x0; g.f[1].x = x1; camUpdate(1); };
    const step = () => SIM_STEP(g, inn[0], inn[1]);
    // hits the rival with a light punch until something lands
    const punch = () => { inn[0].lp = true; let k = 0; while (k++ < 40 && g.f[1].st !== ST.HITSTUN && !g.over) step(); inn[0].lp = false; };
    for (let i = 0; i < P.length; i++) {
      const j = (i + 1) % P.length, id = P[i].id;
      for (const [x0, x1, where] of [[C.ARENA_W - 100, C.ARENA_W - 34, 'right corner'], [100, 34, 'left corner'], [480, 540, 'middle']]) for (const hz of [60, 165]) {
        setup(i, j, x0, x1); g.f[1].hp = 1; punch(); ok(g.over && g.winner === 0, id + ' ' + where + ': no knockout'); if (!g.over) continue;
        const poses = [], win = []; let off = 0, wOff = 0;
        for (let t = 0; t < 2; t += 1 / hz) {
          FEEL.step(1 / hz); camUpdate(1 / hz); if (MUT === 'cam') camX = (g.f[0].x + g.f[1].x) / 2 < 480 ? 480 : 480;
          draw();
          const z = VIEW.ZOOM * F.zoom, sx = 480 + z * (F.kx[1] - camX), wx = 480 + z * (F.kx[0] - camX);
          // standing: half a body (30 px) stays inside; falling or lying: the whole painted picture
          const e = MFR[j][LASTFI[1]], lie = LASTFI[1] !== 22, l = lie ? (F.koFace > 0 ? e.ax : e.w - e.ax) * e.k : 30, rr = lie ? (F.koFace > 0 ? e.w - e.ax : e.ax) * e.k : 30;
          off = Math.max(off, Math.round(Math.max(l * z - sx, sx + rr * z - 960)));
          if (F.koT > K.KO_OUT_AT + K.KO_OUT && (wx < 40 || wx > 920)) wOff++;
          if (poses[poses.length - 1] !== LASTFI[1]) poses.push(LASTFI[1]); if (win[win.length - 1] !== LASTFI[0]) win.push(LASTFI[0]);
        }
        if (MUT === 'pose') poses.push(0);
        const floor = MFR[j][60].img ? 60 : 14, seq = [22, 14].concat(floor === 60 ? [60] : []), at = `${id} beats ${P[j].id}, ${where}, ${hz} fps: `;
        ok(poses.join() === seq.join(), at + 'the loser showed ' + poses.map(q => MOVE_POSES[q]).join(' > '));
        ok(off <= 4, at + 'the loser was ' + off + ' px outside the picture'); ok(wOff === 0, at + 'the winner was outside the picture at the end');
        const rest = MFR[i][61].img ? [61] : [0, 49]; ok(rest.indexOf(LASTFI[0]) >= 0, at + 'the winner ends on ' + MOVE_POSES[LASTFI[0]]);
        ok(Math.abs(F.kx[1] - F.kx[0]) >= 100, at + 'the winner stands on the loser (' + Math.round(Math.abs(F.kx[1] - F.kx[0])) + ' px)');
        ok(F.kx[1] >= K.KO_EDGE && F.kx[1] <= C.ARENA_W - K.KO_EDGE, at + 'the body lies outside the arena');
        ok(Math.abs(F.zoom - 1) < 1e-6, at + 'the camera did not open again');
      }
      // a new round clears the knockout view
      setup(i, j, 400, 460); FEEL.step(1 / 60); draw(); ok(!F.koSeen && F.zoom === 1 && LASTFI[1] !== 14, id + ': the knockout view stayed into the next round');
      // a round lost on time: nobody falls
      setup(i, j, 400, 560); g.f[1].hp = 40; g.frame = C.ROUND_FRAMES; step(); for (let k = 0; k < 90; k++) { FEEL.step(1 / 60); camUpdate(1 / 60); draw(); }
      ok(g.over && g.f[1].st !== ST.KO && [0, 49].indexOf(LASTFI[1]) >= 0 && F.kx[1] === g.f[1].x, id + ': the loser on time was drawn as ' + MOVE_POSES[LASTFI[1]]);
      // hit flash: white for 2 or 3 drawn frames at 60, then the painted hit pose while the hit still freezes the fight
      setup(i, j, 440, 500); punch(); { let white = 0, pose = 0; const im = MFR[j][22], d = cx.drawImage; cx.drawImage = function (o) { if (o === im.flash) white++; else if (o === im.img) pose++; return d.apply(cx, arguments); };
        for (let k = 0; k < 14; k++) { FEEL.step(1 / 60); draw(); step(); } cx.drawImage = d; ok(white >= 2 && white <= 3, `${id} hits ${P[j].id}: white for ${white} frames`); ok(pose >= 6, `${id} hits ${P[j].id}: the painted hit pose showed for ${pose} of 14 frames`); }
      // super, by level: the fight stands still for its own freeze, the arena is darker, its plate slides in and is gone when the fight goes on. Level 3 leans the camera in and out, both fighters stay in the picture
      for (let lv = 0; lv < 3; lv++) for (const [xa, xb] of lv === 2 ? [[380, 560], [60, 150], [910, 700], [80, 880]] : [[380, 560]]) {
        const mv = [MV.SUPER1, MV.SUPER, MV.SUPER3][lv], nm = id + ' level ' + (lv + 1) + ' at ' + xa, fz = [14, 24, 38][lv]; setup(i, j, xa, xb); const a = g.f[0]; a.face = xb > xa ? 1 : -1; a.st = ST.MOVE; a.mv = mv; a.mf = 0; step();
        let still = 0, cuts = 0, top = 1; const x1 = g.f[1].x, c0 = ShapeVs.cutIn; ShapeVs.cutIn = (c, s, u, l) => { cuts++; ok(s === 0 && l === lv && u >= 0 && u <= 1, nm + ': wrong super plate'); c0(c, s, u, l); };
        const look = () => { FEEL.step(1 / 60); camUpdate(1 / 60); draw(); top = Math.max(top, F.zoom); const h = 480 / (VIEW.ZOOM * F.zoom); if (lv === 2) ok(Math.abs(a.x - camX) <= h - 20 && Math.abs(g.f[1].x - camX) <= h - 20, nm + ': a fighter left the picture'); else ok(F.zoom === 1, nm + ': the camera moved in'); };
        inn[1].left = true; while (a.mf === 1 && still < 60) { still++; if (superDark(a) <= 0) out.push(nm + ': no darker arena in the freeze'); look(); step(); } inn[1].left = false; ShapeVs.cutIn = c0;
        ok(Math.abs(still - fz) <= 2, nm + ': super freeze of ' + still + ' steps'); ok(cuts >= still - 1, nm + ': super plate in ' + cuts + ' of ' + still + ' frames'); ok(Math.abs(g.f[1].x - x1) < 8, nm + ': the rival walked during the freeze');
        if (lv === 2) { ok(xa !== 380 || top > 1.15, nm + ': the camera went in to ' + top.toFixed(2)); ok(top < 1.17, nm + ': too close ' + top); for (let k = 0; k < 18; k++) look(); ok(F.zoom === 1, nm + ': the camera stayed in'); }
        const md = S.moveData(a); ok(md[0] >= C.TELL_MIN, nm + ': tell after the freeze only ' + md[0]); a.mf = md[0] + VIEW.SUPER_DARK_OUT + 1; ok(superDark(a) === 0, nm + ': the arena stays dark'); }
      // shadows: one each, smaller in the air
      setup(i, j, 400, 560); { const seen = [], d = cx.drawImage; cx.drawImage = function (o, x, y, w) { if (o.width === 128 && o.height === 32) seen.push(w); return d.apply(cx, arguments); }; draw(); g.f[0].y = 120; draw(); cx.drawImage = d; ok(seen.length === 4 && seen[2] < seen[0] * 0.8 && seen[3] === seen[1], id + ': shadows ' + seen.map(Math.round).join()); }
    }
    ok(document.fonts.check('40px "Shape Display"'), 'the display font is not loaded');
    return { out, n };
  }, MUT);
  fails.push(...r.out); n += r.n; await p.context().close();
  const ok = (v, m) => { n++; if (!v) fails.push(m); };
  if (!MUT) {
    // sharp canvas: the size per window; never on a phone, in a small window, or once the machine was too slow
    for (const [w, h, d, want, coarse] of [[1536, 864, 1.25, 1920], [1920, 1080, 1, 1920], [2560, 1440, 2, 1920], [960, 540, 1, 960], [1366, 768, 1, 1365], [844, 390, 3, 960, true]]) {
      const q = await open(coarse ? () => { window.SHARP_TEST = true; const m = window.matchMedia.bind(window); window.matchMedia = s => /coarse/.test(s) ? { matches: true, addEventListener() {} } : m(s); } : () => { window.SHARP_TEST = true; }, { width: w, height: h }, d);
      const s = await q.evaluate(() => [cv.width, cv.height, cx.getTransform().a, LOOK.k]); ok(Math.abs(s[0] - want) <= 1 && Math.abs(s[1] - want * 9 / 16) <= 1, `window ${w}x${h} at ${d}: canvas ${s[0]}x${s[1]}, not ${want} wide`);
      if (w === 1536) {
        const t = await q.evaluate(() => { window.requestAnimationFrame = () => 0; const o = []; S.resetRound(g, 0, 1); newRound(); scene = 'fight'; ShapeArcade.A.mode = 'cpu'; let k = 0; while (!LOOK.tooSlow(1 / 30) && k < 1000) k++; o.push(k); resize(); o.push(cv.width, LOOK.k); draw(); LOOK.slow = false; LOOK.slowT = 0; for (let i = 0; i < 1200; i++) if (LOOK.tooSlow(1 / 60)) o.push('60 fps stepped down'); resize(); o.push(cv.width); return o; });
        ok(t[0] > 60 && t[0] < 120 && t[1] === 960 && t[2] === 1 && t[3] === 1920 && t.length === 4, 'slow machine test: ' + t.join());
      }
      await q.context().close();
    }
    // a whole start on the sharp canvas: double-size arena, the rehearsal restores the match, hits paint the arena; and the same with those files missing
    for (const gone of [false, true]) {
      const q = await open(() => { window.SHARP_TEST = true; }, { width: 1536, height: 864 }, 1.25); if (gone) await q.route(/_2x\.webp/, x => x.abort());
      await q.evaluate(() => { ShapeArcade.A.mode = 'cpu'; pick = 0; ShapeArcade.startMatch(); }); await q.waitForFunction(() => scene === 'fight', null, { timeout: 60000 });
      const t = await q.evaluate(() => { window.requestAnimationFrame = () => 0; g.f[1].hp -= 30; for (let i = 0; i < 90; i++) { g.frame++; PAINT.step(1 / 60, g.f[0].hp, g.f[1].hp, C.HP, g.frame, 400, 560); } draw(); return [STG.sc, STG.far.naturalWidth, STG.near.naturalWidth, ShapeArcade.RH.ok, ShapeArcade.RH.bad, PAINT.stamps() > 0 ? 1 : 0, FEEL.F.koSeen ? 1 : 0, bannerT > 0 || scene === 'fight' ? 1 : 0]; });
      const want = gone ? [1, 1431, 1745, 1, 0, 1, 0, 1] : [2, 2862, 3490, 1, 0, 1, 0, 1]; ok(t.join() === want.join(), 'a start on the sharp canvas' + (gone ? ' without the double-size arena' : '') + ': ' + t.join() + ', not ' + want.join());
      await q.context().close();
    }
    // double-size fighters: fetched in the menus after the normal files, used from the next fight on, same size on screen; a missing file keeps the normal one
    { const q = await open(() => { window.SHARP_TEST = true; }, { width: 1536, height: 864 }, 1.25); await q.route(/grid_n?400_/, x => x.abort());
      const start = async k => { await q.evaluate(k => { scene = 'menu'; ShapeArcade.A.mode = 'cpu'; pick = k; ShapeArcade.startMatch(); }, k); await q.waitForFunction(() => scene === 'fight', null, { timeout: 60000 }); };
      const size = () => q.evaluate(() => [pick, cpu].map(i => ({ id: P[i].id, sharp: FR.state[i].sharp, base: FR.state[i].t[2], hi: FR.state[i].u ? FR.state[i].t[2] / FR.state[i].u * 110 : 110, px: MFR[i][0].img.height, tall: MFR[i][0].h * MFR[i][0].k, foot: MFR[i][24].ay * MFR[i][24].k, ax: MFR[i][24].ax * MFR[i][24].k, all: MFR[i].filter(e => e.w && !e.img).length })));
      await start(0); const first = await size(); ok(first.every(f => !f.sharp && f.px === f.base && f.all === 0), 'the first fight did not start with the normal files: ' + JSON.stringify(first));
      const n0 = await q.evaluate(() => FR.state.filter(s => s.hd && s.hd.buf).length); await q.waitForTimeout(700); ok(await q.evaluate(() => FR.state.filter(s => s.hd && s.hd.buf).length) <= n0 + 1, 'double-size files were fetched during a fight');
      await q.evaluate(() => { scene = 'menu'; }); await q.waitForFunction(() => FR.state.filter(s => s.hd && s.hd.buf).length === 6, null, { timeout: 60000 }).catch(() => ok(false, 'the double-size files did not all arrive'));
      for (const k of [0, 1]) { await start(k); for (const f of await size()) { const want = f.id !== 'grid'; ok(f.sharp === want && f.px === (want ? 2 : 1) * f.base && f.all === 0 && Math.abs(f.tall - f.hi) < 0.01, 'second fight: ' + JSON.stringify(f)); const o = first.find(x => x.id === f.id); if (o) ok(Math.abs(o.foot - f.foot) < 0.01 && Math.abs(o.ax - f.ax) < 0.01, f.id + ': anchor moved with the double-size file'); } }
      await q.context().close(); }
    // the taps and clicks still land where the picture shows them
    const q = await open(() => { window.SHARP_TEST = true; }, { width: 1536, height: 864 }, 1.25); await q.evaluate(() => { scene = 'menu'; }); await q.waitForTimeout(50); await q.mouse.click(480 * 1.6, (196 + 62 + 25) * 1.6); await q.waitForTimeout(50);
    ok(await q.evaluate(() => ShapeArcade.A.menuMode()) === 'training', 'a click on the second menu row did not pick it on the sharp canvas');
  }
  await b.close(); web.close && web.close();
  for (const f of fails.slice(0, 25)) console.log('FAIL ' + f); console.log(`KO CHECK: ${fails.length ? 'FAIL ' + fails.length : 'PASS'} (${n - Math.min(n, fails.length)} of ${n})`); process.exit(fails.length ? 1 : 0);
})();
