// First-player check (TEACH2, 2026-12-30: "wall of text", "didn't know what LP or HP meant", "one small strip across the middle").
// Plays the start as someone new, with real keys and touches: opening, Easy or Classic, menu, first fight, every hint card in turn.
// Proves: no page of keys before the menu; no LP HP LK HK DEF SP anywhere on the way; the rival stands still until the first card is done; a missed or a
// blocked punch ticks nothing; each card ticks on its own move and the next one comes; the card is big enough, inside the screen, over no health bar,
// no standing fighter, no button; it goes away for pause; a second visit does not start over. In the page's own font and in a wide one.
// Usage: node tools/teach-check.js [outdir] [desk-easy|desk-classic|land|small]     MUT=blocked|calm|names plants a fault: the check must fail
'use strict';
const { chromium } = require('playwright'), path = require('path'), serve = require('./serve.js');
const G = path.join(__dirname, '..'), OUT = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : '', ONLY = process.argv[3] || '', MUT = process.env.MUT || '';
const ph = (w, h) => ({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const RUNS = { 'desk-easy': [{ viewport: { width: 1280, height: 720 } }, true, false], 'desk-classic': [{ viewport: { width: 960, height: 540 } }, false, true], land: [ph(740, 360), true, true], small: [ph(568, 320), true, true] };
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) { fails.push(m); console.log('FAIL ' + m); } };
// every text painted on a canvas while on, for the abbreviation search; wide: the fallback font of a Linux runner
const HOOK = wide => {
  window.SEEN = new Set(); if (wide) document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#teach,#touch button{font-family:"DejaVu Sans"!important}'; document.documentElement.appendChild(s); });
  for (const P of [CanvasRenderingContext2D.prototype, OffscreenCanvasRenderingContext2D.prototype]) { const f = P.fillText; P.fillText = function (t) { SEEN.add(String(t)); return f.apply(this, arguments); }; }
};
(async () => {
  const srv = await serve(path.join(G, 'index.html')), b = await chromium.launch();
  await Promise.all(Object.keys(RUNS).filter(r => !ONLY || r === ONLY).map(async run => {
    const [opt, easy, wide] = RUNS[run], touch = !!opt.hasTouch, ctx = await b.newContext(opt), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.addInitScript(HOOK, wide);
    const ev = (f, a) => pg.evaluate(f, a), until = (f, a, ms) => pg.waitForFunction(f, a, { timeout: ms || 20000 }).then(() => true, () => false);
    const fr = async f => { const t = await ev(() => g.frame); await until(x => g.frame >= x, t + f, 60000); };
    const cdp = touch ? await ctx.newCDPSession(pg) : null, KEY = { left: 'KeyA', right: 'KeyD', down: 'KeyS', lp: 'KeyU', hp: 'KeyI', lk: 'KeyJ', hk: 'KeyK', df: 'KeyL', ez: 'KeyO' }, held = new Map(); let fid = 1;
    const pts = () => [...held.values()];
    const down = async k => { if (!touch) return pg.keyboard.down(KEY[k]); const p = await ev(k => { const r = document.querySelector('#touch button[data-k="' + k + '"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, k); held.set(k, { ...p, id: fid++ }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts() }); };
    const up = async k => { if (!touch) return pg.keyboard.up(KEY[k]); held.delete(k); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: pts() }); };
    const press = async k => { await down(k); await fr(4); await up(k); };
    const shot = s => OUT ? pg.screenshot({ path: path.join(OUT, `teach-${run}-${s}.png`) }) : null;
    const card = () => ev(() => ({ id: TEACH.id, got: TEACH.got, shown: TEACH.shown, hp0: g.f[0].hp, hp1: g.f[1].hp }));
    // ---- the way to the first fight ----
    await pg.goto(srv.url); await until(() => typeof TEACH !== 'undefined' && scene === 'opening', null, 60000);
    await ev(m => { if (m === 'blocked') { const s = TEACH.step; TEACH.step = (dt, on, g2, S2, k) => { const o = g2 && g2.f[1], st = o && o.st; if (o && st === S.ST.BLOCKSTUN) o.st = S.ST.HITSTUN; s(dt, on, g2, S2, k); if (o) o.st = st; }; } if (m === 'calm') TEACH.TEACH_CFG.CALM_F = 0; if (m === 'names') TEACH.TEACH_TEXT.LP = 'LP'; }, MUT);
    const seen = []; let last = '';
    for (let i = 0; i < 80; i++) {
      const s = await ev(() => scene + (cardOpen ? CTL.page : '')); if (s !== last) { seen.push(s); last = s; } if (s === 'fight') break;
      const at = async (x, y) => { const p = await ev(([x, y]) => { const r = cv.getBoundingClientRect(); return [r.left + r.width * x, r.top + r.height * y]; }, [x, y]); await pg.touchscreen.tap(p[0], p[1]); };
      if (s === 'controls4') { await pg.waitForTimeout(350); await shot('choice'); if (touch) { await pg.locator('#tall button').nth(easy ? 0 : 1).tap(); } else { await pg.keyboard.press(easy ? 'ArrowLeft' : 'ArrowRight'); await pg.keyboard.press('Enter'); } }
      // PHONE1: the phone's own pages: Arcade is the first entry of the menu, Fight on the painters and on the ladder; the opening takes a tap anywhere
      else if (touch) { const q = { menu: '#ph .modes button', select: '#ph .act button', ladder: '#ph .two button' }[s]; if (q) await pg.locator(q).first().tap(); else await at(0.5, 0.5); } else await pg.keyboard.press('Enter');
      await pg.waitForTimeout(400);
    }
    chk(last === 'fight', `${run}: never reached a fight: ${seen.join(' > ')}`); chk(!seen.some(s => /^controls[0123]$/.test(s)), `${run}: a page of keys before the menu: ${seen.join(' > ')}`); chk(seen.includes('controls4') && seen.includes('menu'), `${run}: the choice or the menu was skipped`);
    chk(await ev(e => CTLMODE.easy === e && (ShapeArcade.A.mode === 'arcade' || ShapeArcade.A.mode === 'cpu'), easy), run + ': wrong controls or mode');
    chk(await until(() => scene === 'fight' && bannerT <= 0 && TEACH.shown, null, 60000), run + ': no hint card in the first fight');
    // ---- where the card sits, for every card ----
    const place = async id => {
      const R = await ev(() => { const q = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, e = document.getElementById('teach'), c = q(cv), k = (c[3] - c[1]) / 540, z = SX_Z;
        return { e: q(e), c, k, over: [...e.querySelectorAll('.ti:not(.off) kbd:not(.off),.ti:not(.off) span,.ts')].filter(x => x.textContent).map(x => [x.textContent, q(x), parseFloat(getComputedStyle(x).fontSize)]), sw: e.scrollWidth - e.clientWidth, head: c[1] + (VIEW.GROUND_SCREEN - 110 * z) * k,
          btn: [...document.querySelectorAll('#touch button')].filter(x => x.offsetWidth).map(q).concat(CTL.helpBtn ? [q(CTL.helpBtn)] : []), w: innerWidth, h: innerHeight, txt: e.innerText }; });
      const e = R.e;
      chk(e[0] >= 0 && e[2] <= R.w && e[3] <= R.h, `${run} ${id}: the card leaves the screen ${e.map(Math.round)}`); chk(R.sw <= 0, `${run} ${id}: text wider than the card by ${R.sw}`);
      for (const [t, r, px] of R.over) { chk(r[0] >= e[0] && r[2] <= e[2] && r[3] <= e[3] + 1, `${run} ${id}: "${t}" sticks out of the card`); chk(px >= 13, `${run} ${id}: "${t}" is ${px} px`); }
      chk(e[1] >= R.c[1] + 88 * R.k, `${run} ${id}: the card covers the health bars`); chk(e[3] <= R.head, `${run} ${id}: the card covers a standing fighter (${Math.round(e[3])} > ${Math.round(R.head)})`);
      for (const q of R.btn) chk(e[2] <= q[0] || e[0] >= q[2] || e[3] <= q[1] || e[1] >= q[3], `${run} ${id}: the card is on a button`);
      await shot(id);
    };
    // ---- card 1: nothing is asked of a player who only looks; then a miss, a blocked punch, a real one ----
    await ev(() => { TEACH.reset(); }); await until(() => TEACH.shown); await place('punch');
    const p1 = await ev(() => [g.f[0].hp, g.f[1].x, g.frame]); await fr(150); const p2 = await ev(() => [g.f[0].hp, g.f[1].x]); chk(p1[2] > 300 || (p2[0] === p1[0] && p2[1] === p1[1]), `${run}: the rival moved or hit during the first card`);
    await press('lp'); await fr(20); chk(!((await card()).got & 2), run + ': a punch in the air ticked');
    await down('right'); const near = await until(() => g.f[1].x - g.f[0].x < 75); await up('right'); chk(near, run + ': could not walk to the rival'); chk((await card()).got & 1, run + ': walking did not tick');
    // a rival that guards
    await ev(() => { window.CI = ShapeCPU.cpuInput; window.CALM = TEACH.calm; TEACH.calm = () => false; ShapeCPU.cpuInput = (g, a, o, c, i) => { i.left = i.up = i.down = i.lp = i.hp = i.lk = i.hk = i.df = i.ez = false; i.right = true; }; g.f[1].x = g.f[0].x + 60; }); await fr(2);
    await down('lp'); const bl = await until(() => g.f[1].st === S.ST.BLOCKSTUN, null, 4000); await up('lp'); await fr(20); chk(bl, run + ': the rival never blocked (test set-up)'); chk(!((await card()).got & 2), run + ': a blocked punch ticked "land a punch"');
    await ev(() => { ShapeCPU.cpuInput = (g, a, o, c, i) => { for (const k in i) i[k] = false; }; }); await fr(30);
    const close = () => ev(() => { const a = g.f[0], b = g.f[1]; a.x = 400; b.x = 460; a.hp = b.hp = 100; a.cd = 0; });
    const idle = () => until(() => g.f[0].st === S.ST.IDLE && g.f[1].st === S.ST.IDLE && g.f[0].y === 0);
    await close(); await fr(2); await press('lp'); chk(await until(() => TEACH.got === 3 || TEACH.id !== 'punch', null, 4000), run + ': a punch that landed did not tick'); await shot('nice');
    // ---- the other cards, each with its own move ----
    const roll = async () => { await down('down'); await fr(4); await down('right'); await fr(4); await up('down'); await fr(3); await press(await ev(() => g.f[0].p.special.btn === 'k' ? 'lk' : 'lp')); await up('right'); };
    const DO = { heavy: [['hp']], kick: [['lk'], ['hk']], special: [['ez']], more: [['down', 'ez'], ['left', 'ez']], guard: [['df']], super: [touch ? ['ezs'] : ['ez', 'hp']] };
    const order = await ev(e => TEACH.ORDER[e ? 'easy' : 'classic'], easy);
    for (let i = 1; i < order.length; i++) {
      const id = order[i]; chk(await until(x => TEACH.id === x && TEACH.shown, id), `${run}: card ${id} did not come (at ${(await card()).id})`); await idle(); await close(); await fr(2);
      if (id === 'super') { await ev(() => g.tiles.fill(-1)); await fr(3); await place('super-short'); await ev(() => { for (let i = 0; i < 10; i++) g.tiles[i] = 0; }); await fr(3); }
      if (id === 'guard') await ev(() => { for (let i = 0; i < 10; i++) g.tiles[i] = 0; });
      await place(id); chk((await card()).got === 0, `${run}: card ${id} came already ticked`);
      if (id === 'block') { await ev(() => { ShapeCPU.cpuInput = (g, a, o, c, i) => { for (const k in i) i[k] = false; if (a.x - o.x > 70) i.left = true; else if (g.frame % 40 < 3) i.lp = true; }; }); await down('left'); const ok = await until(() => TEACH.got === 1 || TEACH.id !== 'block'); await up('left'); await ev(() => { ShapeCPU.cpuInput = (g, a, o, c, i) => { for (const k in i) i[k] = false; }; }); chk(ok, run + ': blocking did not tick'); }
      else if (id === 'roll') { await roll(); chk(await until(() => TEACH.id !== 'roll' || TEACH.got === 1, null, 6000), run + ': the roll did not tick'); }
      else for (let m = 0; m < DO[id].length; m++) {
        await idle(); await close(); await until(() => g.f[0].cd === 0); await fr(2); for (const k of DO[id][m]) { await down(k); if (k === 'down' || k === 'left') await fr(3); } await fr(3); for (const k of DO[id][m]) await up(k);
        chk(await until(([x, m]) => TEACH.id !== x || TEACH.got >> m & 1, [id, m], 6000), `${run}: ${DO[id][m].join('+')} did not tick on card ${id}`);
      }
    }
    chk(await until(() => TEACH.id === 'last' && TEACH.shown), run + ': no last card'); await place('last');
    // ---- pause hides it; the end; a second visit ----
    await ev(() => { paused = true; }); chk(await until(() => !TEACH.shown && getComputedStyle(document.getElementById('teach')).visibility === 'hidden'), run + ': the card stays over the pause screen'); await ev(() => { paused = false; });
    chk(await until(() => TEACH.id === '' && !TEACH.shown, null, 30000), run + ': the last card never goes');
    const w = await ev(() => TEACH.writes); await fr(60); chk(await ev(() => TEACH.writes) === w, run + ': the page is written while no card is up');
    const words = await ev(() => [...SEEN, ...[...document.querySelectorAll('#touch button')].map(b => b.textContent), ...Object.values(TEACH.TEACH_TEXT)]), bad = words.filter(t => /\b(LP|HP|LK|HK|DEF|SP|SP2)\b/.test(t)); chk(!bad.length, `${run}: short names a new player does not know: ${[...new Set(bad)].slice(0, 6).join(' | ')}`); chk(words.length > 40, run + ': no text was recorded');
    await pg.reload(); await until(() => typeof TEACH !== 'undefined' && scene === 'opening', null, 60000); for (let i = 0; i < 40 && await ev(() => scene === 'opening'); i++) { if (touch) await pg.touchscreen.tap(100, 100); else await pg.keyboard.press('Space'); await pg.waitForTimeout(250); }
    chk(await ev(() => scene === 'menu' && !cardOpen && TEACH.id === ''), run + ': a second visit does not go straight to the menu, or starts the hints over');
    chk(!errs.length, run + ': page errors ' + errs.join('|')); await ctx.close(); console.log(run + ' done');
  }));
  await b.close(); srv.close(); console.log(`TEACH CHECK: ${fails.length ? 'FAIL' : 'PASS'} (${n - fails.length} of ${n})`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
