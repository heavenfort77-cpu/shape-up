// Touch pad check (FP1 M2 portrait buttons, M6 thumb slide, m8 THROW clipped), with REAL touches (CDP).
// Usage: node touch-check.js <game dir> [build file inside it, default build/shape-up.html]
// Prints "OK"/"FAIL <line>" per check and "touch-check: N of N" at the end; exit 1 on any FAIL.
'use strict';
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || '.'), FILE = process.argv[3] || 'build/shape-up.html';
const PORT = 8790 + Math.floor(Math.random() * 200);
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/' + FILE;
  const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const fails = []; let checks = 0;
const chk = (c, m) => { checks++; if (!c) fails.push(m); };
const KEYS = ['left', 'up', 'down', 'right', 'lp', 'hp', 'lk', 'hk', 'df', 'throw'];
// phones held sideways (the game is not played upright, leo 2026-12-30): the FP1 Pixel 7, a small 740 x 360 one and the smallest iPhone
const DEVS = [['Pixel 7 landscape', devices['Pixel 7 landscape']],
  ['iPhone SE landscape', devices['iPhone SE landscape']], ['Galaxy S8 landscape', devices['Galaxy S8 landscape']]];
(async () => {
  const b = await chromium.launch();
  for (const [dev, opt] of DEVS) {
    let ezR = null, ezB = null; const portrait = opt.viewport.height > opt.viewport.width;
    const ctx = await b.newContext({ ...opt }); const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto('http://localhost:' + PORT + '/'); await pg.waitForTimeout(1200);
    const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
    // ---- 1. layout: every button on screen, >= 44 px, not overlapping, label not clipped (M2, m8) ----
    // EASY1 (leo 12-22 "player choose"): once with Classic (10 buttons, SP hidden) and once with Easy (13, SP, SP2 and SUPER over the block)
    let L = null;
    for (const easy of [true, false]) {
    await ev(e => { CTLMODE.easy = e; keysChanged(); }, easy);
    L = await ev(() => {
      const r = e => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; };
      const bs = [...document.querySelectorAll('#touch button')].filter(e => e.offsetWidth > 0).map(e => ({ k: e.dataset.k, r: r(e), clip: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, vis: getComputedStyle(e).visibility !== 'hidden' }));
      const help = CTL.helpBtn ? r(CTL.helpBtn) : null, cv = r(document.getElementById('c'));
      // PHONE1: on a small phone the buttons are gone while the game is paused (touch-pause-gaps.js taps the edges of both zones there)
      const B = document.body.classList, was = B.contains('phoff'); B.add('phoff'); const gone = B.contains('ph') && [...document.querySelectorAll('#touch button')].every(e => getComputedStyle(e).visibility === 'hidden'); if (!was) B.remove('phoff');
      return { gone, bs, help, cv, vw: innerWidth, vh: innerHeight, pr: VIEW.PAUSE_RESUME_BOX, pm: VIEW.PAUSE_MENU_BOX };
    });
    const ov = (a, c) => a[0] < c[0] + c[2] && c[0] < a[0] + a[2] && a[1] < c[1] + c[3] && c[1] < a[1] + a[3];
    const toPage = bx => [L.cv[0] + bx[0] / 960 * L.cv[2], L.cv[1] + bx[1] / 540 * L.cv[3], bx[2] / 960 * L.cv[2], bx[3] / 540 * L.cv[3]];
    chk(L.bs.length === (easy ? 13 : 10) && L.bs.some(x => x.k === 'ez') === easy, dev + (easy ? ' Easy' : ' Classic') + ': found ' + L.bs.length + ' touch buttons');
    chk(await ev(() => document.querySelectorAll('#touch .tp-diag').length) === 4, dev + ': the D-pad does not show its 4 diagonal cells');
    for (const x of L.bs) {
      const [l, t, w, h] = x.r;
      chk(w > 0 && l >= 0 && t >= 0 && l + w <= L.vw + 0.5 && t + h <= L.vh + 0.5, dev + ': ' + x.k + ' off screen ' + x.r.map(Math.round));
      chk(w >= 44 && h >= 44, dev + ': ' + x.k + ' smaller than 44 px ' + Math.round(w) + 'x' + Math.round(h));
      chk(!x.clip, dev + ': ' + x.k + ' label clipped');
      if (L.help) chk(!ov(x.r, L.help), dev + ': ' + x.k + ' covers the ? button');
      chk(L.gone || !ov(x.r, toPage(L.pr)) && !ov(x.r, toPage(L.pm)), dev + ': ' + x.k + ' covers a pause tap zone');
      if (portrait) chk(!ov(x.r, L.cv), dev + ': ' + x.k + ' covers the game in portrait');
    }
    for (let i = 0; i < L.bs.length; i++) for (let j = i + 1; j < L.bs.length; j++) chk(!ov(L.bs[i].r, L.bs[j].r), dev + ': ' + L.bs[i].k + ' overlaps ' + L.bs[j].k);
    if (easy) L.ez = L.bs.find(x => x.k === 'ez').r;
    if (easy) { ezR = L.ez; ezB = L.bs; }
    }

    // ---- 2. fight: Training by a state jump (this check is about touch input, not menus) ----
    await ev(() => { cardOpen = false; paused = false; ShapeArcade.A.mode = 'training'; scene = 'select'; pick = 0; startMatch(); });
    await pg.waitForFunction(() => scene === 'fight', null, { timeout: 15000 }).catch(() => {});
    await ev(() => { if (!window.__steps) { window.__steps = 0; const o = S.step; S.step = function () { window.__steps++; return o.apply(this, arguments); }; } window.__s0 = window.__steps; });
    const live = await pg.waitForFunction(() => window.__steps > window.__s0 + 10 && !(bannerT > 0), null, { timeout: 20000 }).then(() => true, () => false);
    chk(live, dev + ': training fight not live');
    const cdp = await ctx.newCDPSession(pg);
    const pts = {};
    const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: Object.values(pts) });
    const tdown = (id, n, xy) => { pts[id] = { x: xy[0], y: xy[1], id: n }; return send('touchStart'); };
    const tmove = (id, xy) => { pts[id].x = xy[0]; pts[id].y = xy[1]; return send('touchMove'); };
    // touchEnd lists only the lifted point (FP1 round 3: listing the others released the wrong finger)
    const tup = id => { const t = pts[id]; delete pts[id]; return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [t] }); };
    const xy = k => { const x = L.bs.find(q => q.k === k).r; return [x[0] + x[2] / 2, x[1] + x[3] / 2]; };
    const held = () => ev(K => K.filter(k => keys[k]).join('+') || '-', KEYS);
    // ---- 3. thumb slide down -> right, straight line in 4 moves (as FP1), then LP with a second finger (M6; B1: a motion + punch is the special) ----
    await ev(() => { g.f[0].cd = 0; });
    const a = xy('down'), c = xy('right'), seq = [];
    await tdown('m', 1, a); await wait(60); seq.push(await held());
    for (let i = 1; i <= 4; i++) { await tmove('m', [a[0] + (c[0] - a[0]) * i / 4, a[1] + (c[1] - a[1]) * i / 4]); await wait(40); seq.push(await held()); }
    const face = await ev(() => g.f[0].face);
    await tdown('k', 2, xy('lp')); await wait(60); seq.push(await held()); await tup('k'); await wait(50); await tup('m');
    const iD = seq.indexOf('down'), iDR = seq.indexOf('down+right'), iR = seq.indexOf('right');
    chk(iD >= 0 && iDR > iD && iR > iDR, dev + ': slide gave ' + seq.join(' > ') + ' (want down > down+right > right)');
    chk(seq[seq.length - 1] === 'right+lp', dev + ': second finger LP while sliding thumb holds right gave ' + seq[seq.length - 1]);
    chk(face === 1, dev + ': player not facing right at the start (slide test assumes it)');
    // leo 12-22 (motions only): a thumb rolls 236, 623 and 214 on the D-pad, both facings, and a second finger ends it on the move's own
    // button; the move must start, and the diagonal cell under the thumb must light. Path: through the cell centres, 4 moves per leg.
    const P0 = await ev(() => { const r = document.querySelector('#touch .tp-pad').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, ShapeTouch.TOUCH_CFG.CELL]; });
    const at = (dx, dy) => [P0[0] + dx * P0[2] * (dx && dy ? 0.85 : 1), P0[1] + dy * P0[2] * (dx && dy ? 0.85 : 1)];
    const ROLL = { special: [[0, 1], [1, 1], [1, 0]], rise: [[1, 0], [0, 1], [1, 1]], back: [[0, 1], [-1, 1], [-1, 0]] };
    const MVS = { special: 'SPECIAL', rise: 'RISE', back: 'BACK' };
    for (const fc of [1, -1]) {
      if (fc === -1) { await ev(() => { g.f[0].x = 640; g.f[1].x = 300; }); await pg.waitForFunction(() => g.f[0].face === -1, null, { timeout: 3000 }).catch(() => {}); }
      for (const slot of ['special', 'rise', 'back']) {
        await ev(() => { const a = g.f[0]; a.cd = 0; a.mq = 0; a.m6 = 0; a.m4 = 0; });
        await pg.waitForFunction(() => g.f[0].st === S.ST.IDLE, null, { timeout: 3000 }).catch(() => {});
        const way = ROLL[slot].map(([dx, dy]) => at(dx * fc, dy));
        let litDiag = 0;
        await tdown('m', 1, way[0]); await wait(30);
        for (let w = 1; w < way.length; w++) for (let i = 1; i <= 4; i++) {
          await tmove('m', [way[w - 1][0] + (way[w][0] - way[w - 1][0]) * i / 4, way[w - 1][1] + (way[w][1] - way[w - 1][1]) * i / 4]); await wait(16);
          if (i === 4 && ROLL[slot][w][0] && ROLL[slot][w][1]) litDiag = await ev(() => document.querySelectorAll('#touch .tp-diag.tp-on').length);
        }
        const btn = await ev(sl => g.f[0].p[sl].btn === 'k' ? 'lk' : 'lp', slot);
        await tdown('k', 2, xy(btn)); await wait(50); await tup('k'); await wait(30); await tup('m');
        const ok = await pg.waitForFunction(m => g.f[0].mv === S.MV[m], MVS[slot], { timeout: 1500 }).then(() => true, () => false);
        chk(ok, dev + ': thumb roll ' + slot + ' facing ' + fc + ' + ' + btn + ' did not start it (mv ' + await ev(() => g.f[0].mv) + ')');
        chk(litDiag === 1, dev + ': ' + slot + ' facing ' + fc + ': diagonal cell under the thumb not lit (' + litDiag + ')');
        await pg.waitForFunction(() => g.f[0].st === S.ST.IDLE, null, { timeout: 3000 }).catch(() => {});
        await wait(200);
      }
    }
    await wait(400);
    chk(await held() === '-', dev + ': keys still held after both fingers lifted: ' + await held());
    // ---- 3b. EASY1 + EASY3: all nine by touch: SP, SP2, SUPER alone, with down, with away; then SP with LK and HP under two fingers of the same hand ----
    await ev(() => { CTLMODE.easy = true; keysChanged(); });
    const eb = k => { const r = ezB.find(x => x.k === k).r; return [r[0] + r[2] / 2, r[1] + r[3] / 2]; };
    const NINE = [['', 'SPECIAL', ['ez']], ['down', 'RISE', ['ez']], ['left', 'BACK', ['ez']], ['', 'SPECIAL2', ['ez2']], ['down', 'RISE2', ['ez2']], ['left', 'BACK2', ['ez2']],
      ['', 'SUPER1', ['ezs']], ['left', 'SUPER', ['ezs']], ['down', 'SUPER3', ['ezs']], ['', 'SPECIAL2', ['ez', 'lk']], ['down', 'RISE2', ['lk', 'ez']], ['left', 'SUPER', ['ez', 'hp']], ['down', 'SUPER3', ['hp', 'ez']]];
    for (const [dir, mv, bs] of NINE) {
      await pg.waitForFunction(() => g.f[0].cd === 0 && g.f[0].st === S.ST.IDLE && g.f[1].st === S.ST.IDLE, null, { timeout: 8000 }).catch(() => {});
      await ev(() => { g.f[0].x = 300; g.f[1].x = 560; g.f[0].face = 1; for (let t = 0; t < 24; t++) g.tiles[t] = 0; });
      if (dir) { await tdown('m', 1, xy(dir)); await wait(60); }
      await tdown('k', 2, eb(bs[0])); if (bs[1]) await tdown('k2', 3, eb(bs[1])); await wait(60); if (bs[1]) await tup('k2'); await tup('k');
      const ok = await pg.waitForFunction(m => g.f[0].mv === S.MV[m] && g.f[0].ez === 1, mv, { timeout: 2000 }).then(() => true, () => false);
      if (dir) await tup('m');
      chk(ok, dev + ': ' + bs.join('+') + ' ' + (dir || 'alone') + ' did not start ' + mv);
    }
    await ev(() => { CTLMODE.easy = false; keysChanged(); }); await wait(400);
    // ---- 4. hold down with one finger, tap LP with another; lifting LP keeps down ----
    await tdown('d', 3, xy('down')); await wait(50); await tdown('j', 4, xy('lp')); await wait(50);
    const two = await held(); await tup('j'); await wait(50); const one = await held(); await tup('d'); await wait(50);
    chk(two === 'down+lp' && one === 'down', dev + ': two fingers gave ' + two + ', then ' + one + ' (want down+lp, then down)');
    // ---- 5. blur with a finger still down (its lift is lost): a later tap must not bring the old key back ----
    await tdown('r', 5, xy('right')); await wait(50);
    await ev(() => dispatchEvent(new Event('blur'))); await wait(30);
    // the old finger keeps moving (onto down): it must press nothing and nothing may stay lit, until it is lifted
    await tmove('r', xy('down')); await wait(50); const moved = await held(); const lit = await ev(() => document.querySelectorAll('#touch .tp-on').length);
    await tdown('j2', 6, xy('lp')); await wait(50); const afterBlur = await held(); await tup('j2'); await tup('r'); await wait(30);
    chk(moved === '-' && lit === 0, dev + ': after blur the old finger still steers: ' + moved + ', lit buttons ' + lit + ' (want -, 0)');
    chk(afterBlur === 'lp', dev + ': after blur a new tap gave ' + afterBlur + ' (want lp only)');
    chk(errs.length === 0, dev + ': page errors: ' + errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close(); srv.close();
  for (const f of fails) console.log('FAIL ' + f);
  console.log('touch-check: ' + (checks - fails.length) + ' of ' + checks + (fails.length ? '  FAIL' : '  PASS'));
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + (e && e.stack || e)); process.exit(1); });
