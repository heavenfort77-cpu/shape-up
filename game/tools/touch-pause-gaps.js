// GAPS add-on (pause QA): the pause screen on touch draws Resume and Menu and no keyboard line; each zone is at least 44 css px.
// P1 touch pause check (FP1 B1, B2): on a phone (Pixel 7 landscape and portrait), with REAL taps:
// the ? button pauses and opens the card; closing the card shows the pause zones; Resume resumes the fight;
// ? -> close -> Menu reaches the menu, from Training and from a versus-CPU fight. Also: the touch end-of-lessons text fits its panel.
// Usage: node tools/touch-pause-check.js [file, default build/shape-up.html]
'use strict';
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), FILE = process.argv[2] || 'build/shape-up.html';
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/' + FILE;
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8784);
const fails = []; let checks = 0;
const chk = (c, m) => { checks++; if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch();
  for (const dev of ['Pixel 7 landscape', 'iPhone SE landscape']) {
    const ctx = await b.newContext({ ...devices[dev] }); const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto('http://localhost:8784/'); await pg.waitForTimeout(1200);
    const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
    const VIEW_TXT = await ev(() => ({ r: VIEW.PAUSE_RESUME, m: VIEW.PAUSE_MENU }));
    let bb = await (await pg.$('#c')).boundingBox();
    // tap a canvas point given in game units (960 x 540)
    const tapAt = async (x, y) => { bb = await (await pg.$('#c')).boundingBox(); await pg.touchscreen.tap(bb.x + x / 960 * bb.width, bb.y + y / 540 * bb.height); await wait(350); };
    const mid = async k => { const v = await ev(k => VIEW[k], k); return [v[0] + v[2] / 2, v[1] + v[3] / 2]; };
    const tapHelp = async () => { const r = await ev(() => { const h = CTL.helpBtn.getBoundingClientRect(); return [h.x + h.width / 2, h.y + h.height / 2]; }); await pg.touchscreen.tap(r[0], r[1]); await wait(350); };
    const closeCard = async () => { for (let i = 0; i < 4 && await ev(() => cardOpen); i++) { await wait(300); await pg.tap('#ph .two button'); await wait(200); } };
    const tapPause = async i => tapAt(...await mid(i ? 'PAUSE_MENU_BOX' : 'PAUSE_RESUME_BOX'));
    // every corner of both zones works: no hidden fight button takes the tap
    const corner = async (k, c) => { const v = await ev(k => VIEW[k], k); return [v[0] + (c & 1 ? v[2] - 12 : 12), v[1] + (c & 2 ? v[3] - 12 : 12)]; };
    for (const mode of ['training', 'cpu']) {
      const tag = dev + ' ' + mode;
      // reach the fight by a state jump: this check is about pause; the menu path is covered by flow and lesson checks
      await ev(m => { cardOpen = false; paused = false; ShapeArcade.A.mode = m; scene = 'select'; pick = 0; startMatch(); }, mode);
      await pg.waitForFunction(() => scene === 'fight', null, { timeout: 15000 }).catch(() => {});
      // the fight is live once the sim steps (bannerT can still read 0 from the last fight before the new round sets it)
      await ev(() => { if (!window.__steps) { window.__steps = 0; const o = S.step; S.step = function () { window.__steps++; return o.apply(this, arguments); }; } window.__s0 = window.__steps; });
      await pg.waitForFunction(() => window.__steps > window.__s0 + 10, null, { timeout: 15000 }).catch(() => {});
      chk(await ev(() => scene === 'fight'), tag + ': fight not reached');
      await tapHelp();
      chk(await ev(() => cardOpen && paused), tag + ': ? did not pause and open the card');
      await closeCard();
      chk(await ev(() => !cardOpen && paused), tag + ': card did not close onto the pause screen');
      // GAPS: what the pause screen really draws on touch (one draw, fillText spied), and the zone sizes in css px
      const drawn = await ev(() => { const o = cx.fillText, got = []; cx.fillText = function (t) { got.push(String(t)); return o.apply(this, arguments); }; try { drawPause(); } finally { cx.fillText = o; } return got; });
      chk(drawn.includes(VIEW_TXT.r) && drawn.includes(VIEW_TXT.m), tag + ': pause screen does not draw Resume and Menu: ' + JSON.stringify(drawn));
      chk(!drawn.some(t => /\(P\)|C: controls|Esc/.test(t)), tag + ': pause screen shows keyboard text on touch: ' + JSON.stringify(drawn));
      for (const k of ['PAUSE_RESUME_BOX', 'PAUSE_MENU_BOX']) { const v = await ev(k => VIEW[k], k); const w = v[2] / 960 * bb.width, h = v[3] / 540 * bb.height; chk(w >= 44 && h >= 44, tag + ': ' + k + ' is ' + Math.round(w) + 'x' + Math.round(h) + ' css px (< 44)'); }
      const f0 = await ev(() => window.__steps);
      await tapPause(0); await wait(400);
      chk(await ev(() => !paused && scene === 'fight'), tag + ': Resume did not resume the fight');
      const dbg = await ev(f => ({ d: window.__steps - f, scene, bannerT, banner, round: ShapeArcade.match.round, done: ShapeArcade.match.done, over: g.over, hp: [g.f[0].hp, g.f[1].hp] }), f0);
      chk(dbg.d > 10, tag + ': fight did not step after Resume ' + JSON.stringify(dbg));
      // a tap outside the zones while paused changes nothing
      await tapHelp(); await closeCard(); await tapAt(60, 60);
      chk(await ev(() => paused && scene === 'fight'), tag + ': a stray tap changed the pause');
      for (let c = 0; c < 4; c++) { await ev(() => { paused = true; }); await wait(120); await tapAt(...await corner('PAUSE_RESUME_BOX', c)); chk(await ev(() => !paused && scene === 'fight' && !Object.values(keys).some(Boolean)), tag + ': Resume does not work at corner ' + c); }
      for (let c = 0; c < 4; c++) { await ev(() => { scene = 'fight'; paused = true; }); await wait(120); await tapAt(...await corner('PAUSE_MENU_BOX', c)); chk(await ev(() => scene === 'menu' && !paused), tag + ': Menu does not work at corner ' + c); await ev(m => { ShapeArcade.A.mode = m; scene = 'select'; pick = 0; startMatch(); }, mode); await pg.waitForFunction(() => scene === 'fight', null, { timeout: 15000 }); }
      await ev(() => { paused = true; }); await wait(150);
      await tapPause(1); await wait(400);
      const sc = await ev(() => scene + (paused ? ' paused' : ''));
      chk(sc === 'menu', tag + ': Menu did not reach the menu (now ' + sc + ')');
    }
    // touch end-of-lessons text: says how to leave and fits the 620 px panel
    const t = await ev(() => { cx.font = 'bold 18px system-ui'; return [LES.all, cx.measureText(LES.all).width]; });
    chk(/\?/.test(t[0]) && /Menu/.test(t[0]), dev + ': lessons-done text does not say ? then Menu: ' + t[0]);
    chk(t[1] <= 600, dev + ': lessons-done text overflows its panel (' + Math.round(t[1]) + ' px)');
    chk(errs.length === 0, dev + ': page errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close(); srv.close();
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`TOUCH PAUSE CHECK+GAPS: ${fails.length ? 'FAIL' : 'PASS'} (${checks - fails.length} of ${checks})`);
  process.exit(fails.length ? 1 : 0);
})();
