// First-load check: the built page as players get it (build/shape-up.html served as index.html beside its files), under a network profile.
// Prints per profile: seconds to a usable title, bytes before the title, the VS card's length and long tasks (> 50 ms) after the title.
// Path: title -> Enter through opening, controls card, menu (Versus CPU) and select -> VS card -> fight, with ACT ms between presses.
// Usage: node tools/load-check.js [page.html, default build/shape-up.html, or a game folder: built in memory] [profiles, default fast20,phone]
// Env: W=960 (page width; under 900 the game takes its phone art), GZIP=1, ACT=700, CPU=1, MAX_TITLE=<s> (gate), PLAY=<s> of fight to time (default 0), CHANNEL=msedge, HEADED=1, RUNS=1
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const ARG = path.resolve(process.argv[2] || path.join(__dirname, '..', 'build/shape-up.html')), DIR = fs.statSync(ARG).isDirectory(), ROOT = DIR ? ARG : path.join(__dirname, '..');
// a folder is built the way its own tools/build_single.py does it (scripts inlined; whole-line comments dropped if that version drops them)
function build() {
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8'); let s = rd('index.html').replace(/<script src="([\w.]+)"><\/script>/g, (m, f) => '<script>\n' + rd(f) + '\n</script>');
  return Buffer.from(/def code/.test(rd('tools/build_single.py')) ? s.replace(/^[ \t]*\/\/.*\n/gm, '') : s);
}
const PAGE = DIR ? build() : fs.readFileSync(ARG), PLAY = +process.env.PLAY || 0, RUNS = +process.env.RUNS || 1;
// name: [Mbit/s down, latency ms]; phone = the usual "slow 4G" test profile
const NET = { nolimit: null, fast20: [20, 20], '4g': [9, 85], phone: [1.6, 150] };
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
const GZ = process.env.GZIP === '1', ACT = +process.env.ACT || 700, MAXT = +process.env.MAX_TITLE || 0;
let sent = [];
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/' ? 'page.html' : path.join(ROOT, u);
  (u === '/' ? (n, cb) => cb(null, PAGE) : fs.readFile)(f, (e, d) => {
    if (e) { r.writeHead(404); return r.end(); }
    const h = { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' };
    if (GZ && /\.(html|js|json)$/.test(f)) { d = zlib.gzipSync(d); h['content-encoding'] = 'gzip'; }
    sent.push([u, d.length]); r.writeHead(200, h); r.end(d);
  });
});
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch({ channel: process.env.CHANNEL || undefined, headless: process.env.HEADED !== '1', args: ['--autoplay-policy=no-user-gesture-required'] }); let fails = 0;
  const list = (process.argv[3] || 'fast20,phone').split(',').flatMap(n => Array(RUNS).fill(n));
  for (const name of list) {
    const cx = await b.newContext({ viewport: { width: +process.env.W || 960, height: 540 } }), p = await cx.newPage(), c = await cx.newCDPSession(p), errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await c.send('Network.enable'); const got = () => sent.reduce((n, x) => n + x[1], 0);
    if (NET[name]) await c.send('Network.emulateNetworkConditions', { offline: false, latency: NET[name][1], downloadThroughput: NET[name][0] * 125000, uploadThroughput: NET[name][0] * 60000 });
    if (process.env.CPU) await c.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
    await p.addInitScript(() => { window.__L = []; window.__G = []; let pt = 0; const gf = n => { if (pt && n - pt > 30) { let sc = ''; try { sc = cardOpen ? 'card' : scene; } catch (e) { sc = 'page'; } window.__G.push([Math.round(n - pt), sc, Math.round(n)]); } pt = n; window.__N = (window.__N || 0) + 1; requestAnimationFrame(gf); }; requestAnimationFrame(gf); new PerformanceObserver(l => { for (const e of l.getEntries()) window.__L.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] });
      const t = () => { try { if (typeof OPN !== 'undefined' && typeof last === 'number' && window.__F) { window.__T = performance.now(); return; } if (typeof OPN !== 'undefined') window.__F = 1; } catch (e) { /* page still loading */ } requestAnimationFrame(t); }; requestAnimationFrame(t); });
    sent = []; await p.goto(`http://127.0.0.1:${srv.address().port}/`, { waitUntil: 'commit', timeout: 0 });
    await p.waitForFunction(() => window.__T, null, { timeout: 180000 });
    const title = await p.evaluate(() => __T), atTitle = got(), files = sent.length;
    // real keys to the fight
    const tap = async k => { await p.keyboard.press(k, { delay: 70 }); await p.waitForTimeout(ACT); }, sc = () => p.evaluate(() => cardOpen ? 'card' : scene);
    let s, card = 0; const t0 = Date.now(); await p.waitForTimeout(ACT);
    while ((s = await sc()) !== 'fight' && Date.now() - t0 < 25000) {
      if (s === 'load') { if (!card) card = await p.evaluate(() => performance.now() - ShapeArcade.LW.t * 1000); await p.waitForTimeout(50); continue; }
      if (s === 'menu') { await p.evaluate(() => { while (ShapeArcade.A.menuMode() !== 'cpu') ShapeArcade.A.menu++; }); await tap('Enter'); }
      else if (s === 'card') { if (await p.evaluate(() => CTL.page === 4)) await p.keyboard.press('ArrowRight', { delay: 70 }); await tap('Enter'); }
      else await tap('Enter');
    }
    if (s !== 'fight') console.log('stuck at ' + s + ' page ' + await p.evaluate(() => CTL.page));
    const n0 = await p.evaluate(() => [__N, performance.now()]);
    const r = await p.evaluate(() => ({ now: performance.now(), long: __L, err: typeof KIT !== 'undefined' ? KIT.err : '', painted: [pick, cpu].map(i => MFR[i].filter(o => o.img).length + '/' + MFR[i].filter(o => o.w).length) }));
    const after = r.long.filter(x => x[0] > title), worst = after.reduce((m, x) => Math.max(m, x[1]), 0), at = after.find(x => x[1] === worst);
    const slow = MAXT && title / 1000 > MAXT, bad = s !== 'fight' || errs.length || slow; if (bad) fails++;
    console.log(`${bad ? 'FAIL' : 'PASS'} ${name}${GZ ? ' gzip' : ''}: title ${(title / 1000).toFixed(2)} s after ${(atTitle / 1e6).toFixed(2)} MB (${files} files); fight at ${(r.now / 1000).toFixed(1)} s, ${(got() / 1e6).toFixed(2)} MB; VS card ${card ? ((r.now - card) / 1000).toFixed(1) + ' s' : 'not seen'}; frames at fight start ${r.painted}; long tasks after title ${after.length}, worst ${worst} ms${at ? ' at ' + (at[0] / 1000).toFixed(1) + ' s' : ''}; page errors ${errs.length} ${errs[0] || ''}`);
    if (PLAY && s === 'fight') {
      await p.waitForTimeout(PLAY * 1000); const q = await p.evaluate(() => ({ n: __N, t: performance.now(), g: __G }));
      const by = f => { const v = q.g.filter(f); return `${v.length}, worst ${v.reduce((m, x) => Math.max(m, x[0]), 0)} ms`; };
      console.log(`     frames over 30 ms: title to card ${by(x => x[2] > title + 20 && x[1] !== 'load' && x[1] !== 'fight' && x[1] !== 'end')}; VS card ${by(x => x[1] === 'load')}; first ${PLAY} s of the fight ${by(x => x[1] === 'fight')}, ${((q.n - n0[0]) / (q.t - n0[1]) * 1000).toFixed(1)} fps`);
    }
    await cx.close();
  }
  await b.close(); srv.close(); console.log(fails ? `LOAD CHECK: FAIL ${fails}` : 'LOAD CHECK: PASS'); process.exitCode = fails ? 1 : 0;
})();
