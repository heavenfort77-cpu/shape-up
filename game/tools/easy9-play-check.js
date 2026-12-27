// EASY3 check, real page (leo 2026-12-27: all 9 moves on Easy without rolling): 7 painters x 9 moves x both facings, done in Training with real key
// presses, real touches on a 360 px phone, or a gamepad (its state is simulated: no pad on a runner). Also: too few tiles says why, the light kick held
// alone is one kick, and Classic does not know the Easy button. The rules themselves, every timing: tools/easy9-check.js.
// Usage: node tools/easy9-play-check.js <keys|touch|pad> [first painter] [last painter]     CHANNEL=msedge: that browser; HEADED=1: a window
'use strict';
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DEV = process.argv[2] || 'keys', P0 = +(process.argv[3] || 0), P1 = +(process.argv[4] || 6);
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) { fails.push(m); console.log('FAIL ' + m); } };
const NINE = [['SPECIAL', '', ''], ['RISE', 'down', ''], ['BACK', 'away', ''], ['SPECIAL2', '', 'lk'], ['RISE2', 'down', 'lk'], ['BACK2', 'away', 'lk'], ['SUPER1', '', 'hp'], ['SUPER', 'away', 'hp'], ['SUPER3', 'down', 'hp']];
const KEY = { left: 'KeyA', right: 'KeyD', down: 'KeyS', ez: 'KeyO', lk: 'KeyJ', hp: 'KeyI' }, PAD = { left: 14, right: 15, down: 13, ez: 5, lk: 0, hp: 3 };
(async () => {
  const b = await chromium.launch({ channel: process.env.CHANNEL || undefined, headless: !process.env.HEADED });
  const ctx = await b.newContext(DEV === 'touch' ? { ...devices['Galaxy S8 landscape'] } : { viewport: { width: 960, height: 540 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(pad => { localStorage.setItem('shapeup.controls.v1', 'easy'); if (pad) { const bt = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); window.__pad = bt; const o = { connected: true, buttons: bt, axes: [0, 0, 0, 0], index: 0, mapping: 'standard', id: 'test' }; navigator.getGamepads = () => [o, null, null, null]; } }, DEV === 'pad');
  await pg.goto('http://localhost:' + srv.address().port + '/'); await pg.waitForFunction(() => typeof CTLMODE !== 'undefined' && scene === 'opening'); await pg.waitForTimeout(600);
  const ev = (f, a) => pg.evaluate(f, a), until = (f, a, t = 5000) => pg.waitForFunction(f, a, { timeout: t }).then(() => true, () => false), fr = async k => { const t = await ev(() => window.__n); await until(x => window.__n >= x, t + k, 20000); };
  chk(await ev(() => CTLMODE.easy), 'the page is not on Easy');
  if (DEV === 'pad') await ev(() => dispatchEvent(new Event('gamepadconnected')));
  // every move player 1 starts, with a step counter
  await ev(() => { window.__n = 0; window.__mv = []; let last = -1; const o = S.step; S.step = function (g0) { const r = o.apply(this, arguments), a = g0.f[0]; if (g0 === g) { window.__n++; if (a.st === S.ST.MOVE && a.moveStart !== last) { last = a.moveStart; window.__mv.push([S.MOVE_NAMES[a.mv], a.ez]); } } return r; }; });
  const cdp = DEV === 'touch' ? await ctx.newCDPSession(pg) : null, pts = {}; let tid = 0;
  const spot = k => ev(q => { const r = document.querySelector('#touch button[data-k="' + q + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, k);
  const down = async k => { if (DEV === 'keys') return pg.keyboard.down(KEY[k]); if (DEV === 'pad') return ev(i => { __pad[i].pressed = true; }, PAD[k]); const [x, y] = await spot(k); pts[k] = { x, y, id: ++tid % 9 }; return cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: Object.values(pts) }); };
  const up = async k => { if (DEV === 'keys') return pg.keyboard.up(KEY[k]); if (DEV === 'pad') return ev(i => { __pad[i].pressed = false; }, PAD[k]); const t = pts[k]; delete pts[k]; return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [t] }); };
  // everything back to standing, the rival far off, so each move starts from nothing
  const clean = (face, tiles) => ev(([fc, t]) => { const a = g.f[0], c = g.f[1]; for (const f of [a, c]) { f.st = S.ST.IDLE; f.mv = 0; f.cd = 0; f.y = 0; f.vx = f.vy = 0; f.hs = f.hsBuf = f.stun = 0; f.eQ = 0; f.hp = C.HP; f.mq = f.m6 = f.m4 = f.m8 = 0; } for (const p of g.proj) p.on = false; g.frame = Math.min(g.frame, 1200); a.x = fc > 0 ? 300 : 660; c.x = fc > 0 ? 640 : 320; a.face = fc; c.face = -fc; g.tiles.fill(-1); for (let i = 0; i < t; i++) g.tiles[i] = 0; window.__mv.length = 0; }, [face, tiles]);
  for (let p = P0; p <= P1; p++) {
    await ev(i => { cardOpen = false; paused = false; ShapeArcade.A.mode = 'training'; scene = 'select'; pick = i; startMatch(); }, p);
    const name = await ev(() => P[pick].name); chk(await until(() => scene === 'fight' && bannerT <= 0, null, 40000), name + ': no training fight'); await ev(() => { LES.i = 99; });
    let k = 0;
    for (const face of [1, -1]) for (const [mv, dir, key] of NINE) {
      const who = `${DEV} ${name} ${face > 0 ? 'right' : 'left'} ${mv}`, d = dir === 'away' ? (face > 0 ? 'left' : 'right') : dir, want = mv.toLowerCase();
      // a phone has its own button for each pair; every third time (and always on keys and pad) the two buttons themselves are used
      const own = DEV === 'touch' && key && k % 3 ? [key === 'lk' ? 'ez2' : 'ezs'] : key ? (k % 2 ? [key, 'ez'] : ['ez', key]) : ['ez']; k++;
      await clean(face, key === 'hp' ? 24 : 0); await fr(2); if (d) { await down(d); await fr(2); }
      for (const q of own) await down(q); const ok = await until(w => window.__mv.some(m => m[0] === w && m[1] === 1), want); await fr(6); for (const q of own) await up(q); if (d) await up(d); await fr(3);
      const got = await ev(() => window.__mv.map(m => m[0] + (m[1] ? '' : '*'))), at = got.indexOf(want);
      // * = not an Easy move: only the partner's own kick or punch may come out, and only before it
      chk(ok && at === got.length - 1 && (own[0] === key ? at <= 1 : at === 0), `${who} with ${own.join(' then ')}: ${got.join(', ') || 'nothing'}`);
    }
  }
  // too few tiles: nothing comes out and the line says how many
  await clean(1, 15); await fr(2); await down('left'); await fr(2); await down('ez'); await down('hp'); await fr(12); await up('hp'); await up('ez'); await up('left'); await fr(3);
  const r = await ev(() => ({ mv: window.__mv.map(m => m[0]), t: NEED.t, own: g.tiles.filter(t => t === 0).length })); chk(!r.mv.length && r.own === 15 && r.t === 'Needs 16 tiles, you have 15', `${DEV}: 15 tiles, middle super: ${JSON.stringify(r)}`);
  // the light kick held alone: one kick, then O while it is still down: the other special
  await clean(1, 0); await fr(2); await down('lk'); await fr(70); const kicks = await ev(() => window.__mv.length); await down('ez'); const oh = await until(() => window.__mv.some(m => m[0] === 'special2')); await fr(4); await up('ez'); await fr(30); await up('lk'); await fr(3);
  chk(kicks === 1 && oh && await ev(() => window.__mv.length) === 2, `${DEV}: light kick held 70 steps: ${kicks} kicks, then ${JSON.stringify(await ev(() => window.__mv))}`);
  if (DEV !== 'touch') { await ev(() => { CTLMODE.easy = false; keysChanged(); }); await clean(1, 24); await fr(2); await down('ez'); await fr(12); await up('ez'); chk(await ev(() => !window.__mv.length), `${DEV}: the Easy button does something on Classic`); }
  chk(!errs.length, 'page errors ' + errs.slice(0, 3).join(' | '));
  await b.close(); srv.close(); console.log(`EASY9 PLAY CHECK (${DEV}, painters ${P0} to ${P1}): ${fails.length ? 'FAIL ' + fails.length : 'PASS'} (${n - fails.length} of ${n})`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL crash ' + (e && e.message)); process.exit(1); });
