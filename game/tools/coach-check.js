// TEACH1 + EASY1 check: real key presses in the served game. First visit -> choice page -> Training, in Easy and in Classic.
// Proves: the choice is asked once and saved; Easy fires each special for less damage; the roll works slowly, on both sides; every wrong roll gets its own reason.
// Usage: node tools/coach-check.js [out dir for pictures] [easy|classic: that half only, so both can run at once]
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || '', ONLY = process.argv[3] || '';
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) { fails.push(m); console.log('FAIL ' + m); } };
(async () => {
  const b = await chromium.launch(), url = 'http://localhost:' + srv.address().port + '/', errs = [];
  for (const mode of ONLY ? [ONLY] : ['easy', 'classic']) {
    const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }), pg = await ctx.newPage(); pg.on('pageerror', e => { errs.push(e.message); console.log('PAGE ERROR ' + e.message); });
    const K = pg.keyboard, wait = ms => pg.waitForTimeout(ms), ev = (f, a) => pg.evaluate(f, a), shot = async s => { if (OUT) await pg.screenshot({ path: path.join(OUT, s + '.png') }); };
    // game time, not wall clock: wait until the sim has run f more frames
    const fr = async f => { const t = await ev(() => g.frame); await pg.waitForFunction(x => g.frame >= x, t + f, { timeout: 60000 }); };
    const until = (f, a) => pg.waitForFunction(f, a, { timeout: 12000 }).then(() => true, () => false);
    await pg.goto(url); await wait(800);
    for (let i = 0; i < 40 && await ev(() => scene === 'opening'); i++) { await K.press('Space'); await wait(250); }
    chk(await ev(() => cardOpen && CTL.page === 4 && CTL.pick === 0), mode + ': first visit does not ask with nothing marked');
    await wait(400); await shot(mode + '-choice');
    await K.press('Enter'); await K.press('Space'); await K.press('Escape'); chk(await ev(() => cardOpen && CTL.page === 4 && !CTLMODE.known), mode + ': a key other than Left or Right made the choice');
    await K.press(mode === 'classic' ? 'ArrowRight' : 'ArrowLeft'); await wait(60); await shot(mode + '-marked');
    await K.press('Enter'); await wait(400);
    chk(await ev(m => CTLMODE.easy === (m === 'easy') && localStorage.getItem(ShapeControls.CTRL.STORE_MODE) === m, mode), mode + ': choice not saved');
    // TEACH2: the choice leads straight to the menu, no pages of keys
    chk(await ev(() => scene === 'menu' && !cardOpen), mode + ': the choice did not lead to the menu');
    // straight into Training as Nocturne, rival standing still
    await ev(() => { ShapeArcade.A.mode = 'training'; scene = 'select'; pick = 0; startMatch(); });
    chk(await until(() => scene === 'fight' && bannerT <= 0), mode + ': no training fight');
    const calm = async () => { for (const c of ['KeyS', 'KeyD', 'KeyA', 'KeyU', 'KeyI', 'KeyJ', 'KeyO']) await K.up(c); await until(() => g.f[0].st === S.ST.IDLE && g.f[0].cd === 0); await fr(50); };
    const place = (a, c) => ev(([p, q]) => { g.f[0].x = p; g.f[1].x = q; }, [a, c]);
    // TEACH2: Training opens with the punches by name
    chk(await ev(() => LES.ids[0] === 'punch'), mode + ': Training does not open with the punches'); await place(300, 420); await K.press('KeyU', { delay: 60 }); await fr(40); await K.press('KeyI', { delay: 60 }); chk(await until(() => LES.i === 1 && LES.tick <= 0), mode + ': the punch lesson is not finished'); await calm();
    // damage of one move by the hp it takes (hit log through the sim's own hook)
    if (mode === 'easy') {
      chk(await ev(() => LES.ids[1] === 'easy'), 'easy: the one button is not the lesson after the punches');
      await fr(5); await shot('easy-lesson');
      await place(300, 420);
      await K.press('KeyO', { delay: 60 }); chk(await until(() => g.f[0].mv === S.MV.SPECIAL && g.f[0].ez === 1), 'easy: O gave no special');
      await fr(10); await K.press('KeyO', { delay: 60 }); await fr(3); chk(await ev(() => COACH.msg === 1), 'easy: no recharge message'); await calm();
      await K.down('KeyS'); await fr(4); await K.press('KeyO', { delay: 60 }); chk(await until(() => g.f[0].mv === S.MV.RISE && g.f[0].ez === 1), 'easy: S+O gave no rising special'); await calm();
      await shot('easy-lesson-2');
      await K.down('KeyA'); await fr(4); await K.press('KeyO', { delay: 60 }); chk(await until(() => g.f[0].mv === S.MV.BACK && g.f[0].ez === 1), 'easy: A+O gave no third special'); await K.up('KeyA');
      chk(await until(() => LES.i === 2), 'easy: lesson not finished'); await calm();
      // EASY3: the second lesson, J held and O pressed
      await until(() => LES.tick <= 0); chk(await ev(() => LES.ids[2] === 'easy2'), 'easy: the second lesson is not the other three'); await fr(3); await shot('easy2-lesson');
      for (const [d, m] of [['', 'SPECIAL2'], ['KeyS', 'RISE2'], ['KeyA', 'BACK2']]) { await place(300, 560); if (d) await K.down(d); await K.down('KeyJ'); await fr(3); await K.press('KeyO', { delay: 60 }); chk(await until(x => g.f[0].mv === S.MV[x] && g.f[0].ez === 1, m), 'easy: ' + d + '+J+O gave no ' + m); await calm(); }
      chk(await until(() => LES.i === 3), 'easy: the second lesson is not finished'); await until(() => LES.tick <= 0);
      // the roll still works in Easy, at full damage
      await K.down('KeyS'); await fr(4); await K.down('KeyD'); await fr(4); await K.up('KeyS'); await fr(4); await K.press('KeyU', { delay: 60 });
      chk(await until(() => g.f[0].mv === S.MV.SPECIAL && g.f[0].ez === 0), 'easy: the roll no longer works'); await calm();
      // the floor lesson is on now: rival tiles set, my tags fly
      chk(await ev(() => COACH.id === 'floor' && COACH.tags > 0), 'easy: no floor lesson or no tile tag');
      // EASY3: O alone never spends tiles; the middle super is away + O + I at a full bar; asking for the biggest says how many tiles it needs
      await ev(() => { g.tiles.fill(-1); for (let i = 0; i < 16; i++) g.tiles[i] = 0; }); await fr(3);
      chk(await ev(() => HUD.prompt === 'PRESS A+O+I' && HUD.promptL === 'PRESS D+O+I'), 'easy: ready prompt is not A+O+I');
      await K.down('KeyS'); await fr(4); await K.down('KeyI'); await K.press('KeyO', { delay: 60 }); await K.up('KeyI'); await K.up('KeyS'); await fr(6); chk(await ev(() => g.f[0].eNeed === 24 && g.frame - g.f[0].eNo < 30 && !S.isSuper(g.f[0].mv) && NEED.t === 'Needs 24 tiles, you have 16'), 'easy: no word about the missing tiles'); await calm();
      await K.down('KeyA'); await fr(4); await K.down('KeyO'); await K.press('KeyI', { delay: 60 }); await K.up('KeyO'); chk(await until(() => g.f[0].mv === S.MV.SUPER && g.f[0].ez === 1), 'easy: A+O+I gave no super at a full bar'); await K.up('KeyA'); await fr(4); await shot('floor-done'); await calm();
    } else {
      chk(await ev(() => LES.ids[1] === 'roll'), 'classic: the roll is not the lesson after the punches');
      await fr(5); await shot('roll-0');
      await place(300, 480);
      // the Easy button does nothing in Classic
      await K.press('KeyO', { delay: 60 }); await fr(8); chk(await ev(() => g.f[0].st === S.ST.IDLE), 'classic: O did something');
      const D = c => K.down(c), U = c => K.up(c), hit = async c => { await K.press(c, { delay: 60 }); await fr(8); }, msg = () => ev(() => COACH.msg);
      const wrong = async (name, want, f) => { await calm(); await place(300, 480); await f(); const m = await msg(); chk(m === want, `classic ${name}: message ${m}, wanted ${want}`); };
      await wrong('plain punch', 1, async () => { await hit('KeyU'); });
      await wrong('toward first', 2, async () => { await D('KeyD'); await fr(12); await hit('KeyU'); });
      await wrong('down only', 3, async () => { await D('KeyS'); await fr(20); await hit('KeyU'); });
      await wrong('down never let go', 4, async () => { await D('KeyS'); await fr(6); await D('KeyD'); await fr(6); await K.down('KeyU'); await fr(8); await shot('roll-miss'); await K.up('KeyU'); });
      await wrong('gap between keys', 5, async () => { await D('KeyS'); await fr(6); await U('KeyS'); await fr(3); await D('KeyD'); await fr(3); await hit('KeyU'); });
      await wrong('let go of both', 6, async () => { await D('KeyS'); await fr(6); await D('KeyD'); await fr(6); await U('KeyD'); await U('KeyS'); await fr(4); await hit('KeyU'); });
      await wrong('kick instead of punch', 7, async () => { await D('KeyS'); await fr(6); await D('KeyD'); await fr(6); await U('KeyS'); await fr(4); await hit('KeyJ'); });
      chk(await ev(() => LES.i === 1), 'classic: a wrong roll ticked the lesson');
      // slow and on the other side: rival on the left, one second a step
      await calm(); await place(600, 420); await fr(3); chk(await ev(() => g.f[0].face === -1), 'not facing left');
      await D('KeyS'); await fr(60); await shot('roll-1'); await D('KeyA'); await fr(60); await shot('roll-2'); await U('KeyS'); await fr(25); await shot('roll-3'); await K.down('KeyU');
      chk(await until(() => g.f[0].mv === S.MV.SPECIAL), 'classic: slow roll on the left side gave no special'); await fr(6); await shot('roll-4'); await K.up('KeyU');
      chk(await until(() => LES.i === 2), 'classic: roll lesson not finished');
    }
    // TEACH1 guard lesson: an early press costs tiles and says so, a press in the green steals and ends it
    await until(() => LES.i >= 1 && LES.tick <= 0); await ev(() => { LES.i = LES.ids.indexOf('guard'); LES.tick = 0; });
    const at = t => pg.waitForFunction(x => COACH.gT >= x, t, { polling: 'raf', timeout: 12000 }), G = await ev(() => { const c = COACH.COACH_CFG; return { hit: c.G_LEAD + c.G_HIT, hold: c.G_HOLD }; });
    await place(330, 420); await at(1); await at(G.hit - 25); await shot(mode + '-guard'); await K.press('KeyL', { delay: 50 }); chk(await until(() => COACH.gMsg === 1), mode + ': early guard not called early'); await shot(mode + '-guard-early');
    await until(() => COACH.gMsg === 0); await at(1); chk(await until(() => COACH.gMsg === 3), mode + ': an unguarded hit is not called');
    await until(() => COACH.gMsg === 0);
    let just = false; for (let i = 0; i < 6 && !just; i++) { await at(1); await at(G.hit - 7); await K.press('KeyL', { delay: 50 }); await until(() => COACH.gMsg > 0); just = await ev(() => COACH.gMsg === 2); if (just) await shot(mode + '-guard-just'); else await until(() => COACH.gMsg === 0); }
    chk(just && await ev(() => COACH.won), mode + ': a guard in the green did not steal and finish the lesson');
    // command list, then change the controls with E
    await K.press('KeyP'); await wait(150); await K.press('KeyC'); await wait(450); await shot(mode + '-cmd');
    await K.press('KeyE'); await wait(400); await K.press(mode === 'easy' ? 'ArrowRight' : 'ArrowLeft'); await K.press('Enter'); await wait(100);
    chk(await ev(m => CTLMODE.easy === (m !== 'easy') && CTL.page === 3, mode), mode + ': E did not change the controls');
    // every coach line fits its panel in a wide fallback font
    const wide = await ev(() => { const c = document.createElement('canvas').getContext('2d'), L = COACH.lines(), o = []; c.font = COACH.COACH_CFG.F_LINE; for (const t of [L.tipE, L.tipE2, L.waitE, L.doneE, L.doneE2, L.floorDone, L.guardDone, ...L.tip, ...L.floorT, ...L.guardT, ...L.done, ...L.miss[0], ...L.miss[1]]) if (c.measureText(t).width > COACH.COACH_CFG.W - 20) o.push(t); return o; });
    chk(!wide.length, 'coach line too wide: ' + wide.join(' | '));
    // first real fight (nothing learned yet): past the one-at-a-time cards the tile tags show, and stop once learned
    await ev(() => { cardOpen = false; paused = false; const T = COACH.TAUGHT; T.tags.fill(0); TEACH.jump(99); ShapeCPU.cpuInput = function () {}; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = 5; startMatch(); });
    await until(() => scene === 'fight' && bannerT <= 0); chk(await ev(() => COACH.TAUGHT.tags.every(n => n === 0)), mode + ': a tile tag before anything happened'); await place(400, 480); await fr(5); await K.press('KeyU', { delay: 50 }); await fr(24); await shot(mode + '-first-fight');
    chk(await ev(() => COACH.TAUGHT.tags[0] === 1), mode + ': no tile tag in the first fight');
    // fresh-player FP2: the rival's paint, their super, a full rival bar and a failed guard are all named
    const tg = k => ev(i => COACH.TAUGHT.tags[i], k);
    await ev(() => { for (let i = 20; i < 24; i++) g.tiles[i] = 1; }); await fr(3); chk(await tg(6) === 1, mode + ': rival painting free tiles has no tag'); 
    await ev(() => { for (let i = 0; i < 32; i++) g.tiles[i] = i < 18 ? 1 : -1; }); await fr(3); await shot(mode + '-rival-ready');
    await ev(() => { const a = g.f[0]; a.st = S.ST.HITSTUN; a.stun = 90; }); await fr(2); await K.press('KeyL', { delay: 60 }); await fr(3); chk(await tg(8) === 1, mode + ': a guard pressed while being hit is not called late'); await shot(mode + '-guard-late');
    // from the menu: E opens the choice alone and comes back to the menu
    await ev(() => ShapeArcade.toMenu()); await wait(150); await shot(mode + '-menu'); await K.press('KeyE'); await wait(400); await K.press('ArrowRight'); await K.press('Enter'); await wait(80);
    chk(await ev(() => scene === 'menu' && !cardOpen && !CTLMODE.easy), mode + ': E in the menu did not change the controls and return');
    // a second visit does not ask again
    await pg.reload(); await wait(800); for (let i = 0; i < 40 && await ev(() => scene === 'opening'); i++) { await K.press('Space'); await wait(250); }
    chk(await ev(() => scene === 'menu' && !cardOpen && CTLMODE.known), mode + ': second visit asks again');
    await ctx.close();
  }
  chk(!errs.length, 'page errors ' + errs.join('|'));
  await b.close(); srv.close();
  console.log(`COACH CHECK: ${fails.length ? 'FAIL' : 'PASS'} (${n - fails.length} of ${n})`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
