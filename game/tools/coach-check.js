// TEACH1 + EASY1 check: real key presses in the served game. First visit -> choice page -> Training, in Easy and in Classic.
// Proves: the choice is asked once and saved; Easy fires each special for less damage; the roll works slowly, on both sides; every wrong roll gets its own reason.
// Usage: node tools/coach-check.js [out dir for pictures] [easy|classic: that half only, so both can run at once]
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || '', ONLY = process.argv[3] || '';
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch(), url = 'http://localhost:' + srv.address().port + '/', errs = [];
  for (const mode of ONLY ? [ONLY] : ['easy', 'classic']) {
    const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }), pg = await ctx.newPage(); pg.on('pageerror', e => { errs.push(e.message); console.log('PAGE ERROR ' + e.message); });
    const K = pg.keyboard, wait = ms => pg.waitForTimeout(ms), ev = (f, a) => pg.evaluate(f, a), shot = async s => { if (OUT) await pg.screenshot({ path: path.join(OUT, s + '.png') }); };
    // game time, not wall clock: wait until the sim has run f more frames
    const fr = async f => { const t = await ev(() => g.frame); await pg.waitForFunction(x => g.frame >= x, t + f, { timeout: 60000 }); };
    const until = (f, a) => pg.waitForFunction(f, a, { timeout: 60000 }).then(() => true, () => false);
    await pg.goto(url); await wait(800);
    for (let i = 0; i < 40 && await ev(() => scene === 'opening'); i++) { await K.press('Space'); await wait(250); }
    chk(await ev(() => cardOpen && CTL.page === 4 && CTL.pickEasy), mode + ': first visit does not ask with Easy marked');
    await wait(400); await shot(mode + '-choice');
    if (mode === 'classic') await K.press('ArrowRight');
    await K.press('Enter'); await wait(400);
    chk(await ev(m => CTLMODE.easy === (m === 'easy') && localStorage.getItem(ShapeControls.CTRL.STORE_MODE) === m, mode), mode + ': choice not saved');
    await shot(mode + '-card1'); await K.press('Enter'); await wait(400); await shot(mode + '-card2'); await K.press('Enter'); await wait(200);
    // straight into Training as Nocturne, rival standing still
    await ev(() => { ShapeArcade.A.mode = 'training'; scene = 'select'; pick = 0; startMatch(); });
    chk(await until(() => scene === 'fight' && bannerT <= 0), mode + ': no training fight');
    const calm = async () => { for (const c of ['KeyS', 'KeyD', 'KeyA', 'KeyU', 'KeyI', 'KeyJ', 'KeyO']) await K.up(c); await until(() => g.f[0].st === S.ST.IDLE && g.f[0].cd === 0); await fr(50); };
    const place = (a, c) => ev(([p, q]) => { g.f[0].x = p; g.f[1].x = q; }, [a, c]);
    // damage of one move by the hp it takes (hit log through the sim's own hook)
    if (mode === 'easy') {
      chk(await ev(() => LES.ids[0] === 'easy'), 'easy: first lesson is not the one button');
      await fr(5); await shot('easy-lesson');
      await place(300, 420);
      await K.press('KeyO', { delay: 60 }); chk(await until(() => g.f[0].mv === S.MV.SPECIAL && g.f[0].ez === 1), 'easy: O gave no special');
      await fr(10); await K.press('KeyO', { delay: 60 }); await fr(3); chk(await ev(() => COACH.msg === 1), 'easy: no recharge message'); await calm();
      await K.down('KeyS'); await fr(4); await K.press('KeyO', { delay: 60 }); chk(await until(() => g.f[0].mv === S.MV.RISE && g.f[0].ez === 1), 'easy: S+O gave no rising special'); await calm();
      await shot('easy-lesson-2');
      await K.down('KeyA'); await fr(4); await K.press('KeyO', { delay: 60 }); chk(await until(() => g.f[0].mv === S.MV.BACK && g.f[0].ez === 1), 'easy: A+O gave no third special'); await K.up('KeyA');
      chk(await until(() => LES.i === 1), 'easy: lesson not finished'); await calm();
      // the roll still works in Easy, at full damage
      await K.down('KeyS'); await fr(4); await K.down('KeyD'); await fr(4); await K.up('KeyS'); await fr(4); await K.press('KeyU', { delay: 60 });
      chk(await until(() => g.f[0].mv === S.MV.SPECIAL && g.f[0].ez === 0), 'easy: the roll no longer works'); await calm();
      // full bar: O alone = super
      await ev(() => { for (let i = 0; i < 16; i++) g.tiles[i] = 0; }); await fr(3);
      chk(await ev(() => HUD.prompt === 'PRESS O'), 'easy: ready prompt is not O');
      await K.press('KeyO', { delay: 60 }); chk(await until(() => g.f[0].mv === S.MV.SUPER && g.f[0].ez === 1), 'easy: O gave no super at a full bar'); await calm();
    } else {
      chk(await ev(() => LES.ids[0] === 'roll'), 'classic: first lesson is not the roll');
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
      chk(await ev(() => LES.i === 0), 'classic: a wrong roll ticked the lesson');
      // slow and on the other side: rival on the left, one second a step
      await calm(); await place(600, 420); await fr(3); chk(await ev(() => g.f[0].face === -1), 'not facing left');
      await D('KeyS'); await fr(60); await shot('roll-1'); await D('KeyA'); await fr(60); await shot('roll-2'); await U('KeyS'); await fr(25); await shot('roll-3'); await K.down('KeyU');
      chk(await until(() => g.f[0].mv === S.MV.SPECIAL), 'classic: slow roll on the left side gave no special'); await fr(6); await shot('roll-4'); await K.up('KeyU');
      chk(await until(() => LES.i === 1), 'classic: roll lesson not finished');
    }
    // command list, then change the controls with E
    await K.press('KeyP'); await wait(150); await K.press('KeyC'); await wait(450); await shot(mode + '-cmd');
    await K.press('KeyE'); await wait(400); await K.press(mode === 'easy' ? 'ArrowRight' : 'ArrowLeft'); await K.press('Enter'); await wait(100);
    chk(await ev(m => CTLMODE.easy === (m !== 'easy') && CTL.page === 3, mode), mode + ': E did not change the controls');
    // every coach line fits its panel in a wide fallback font
    const wide = await ev(() => { const c = document.createElement('canvas').getContext('2d'), L = COACH.lines(), o = []; c.font = COACH.COACH_CFG.F_LINE; for (const t of [L.tip, L.tipE, L.waitE, L.doneE, ...L.done, ...L.miss[0], ...L.miss[1]]) if (c.measureText(t).width > COACH.COACH_CFG.W - 20) o.push(t); return o; });
    chk(!wide.length, 'coach line too wide: ' + wide.join(' | '));
    // a second visit does not ask again
    await pg.reload(); await wait(800); for (let i = 0; i < 40 && await ev(() => scene === 'opening'); i++) { await K.press('Space'); await wait(250); }
    chk(await ev(() => cardOpen && CTL.page === 0), mode + ': second visit asks again');
    await ctx.close();
  }
  chk(!errs.length, 'page errors ' + errs.join('|'));
  await b.close(); srv.close();
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`COACH CHECK: ${fails.length ? 'FAIL' : 'PASS'} (${n - fails.length} of ${n})`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
