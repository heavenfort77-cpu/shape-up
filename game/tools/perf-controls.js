// Control ladder for frame times on the same runner and launch as stage-perf.js: is a slow frame the machine or the game?
// 1 blank page (rAF only), 2 canvas 960x540 clear + 200 rects per frame, 3 game menu, 4 game versus-CPU fight (art off), 5 the same fight (art on).
// Prints one line per rung (fps, p50, p95, worst ms over the timed window after the settle). Also prints the GPU renderer.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
const BLANK = '<!DOCTYPE html><html><body></body></html>';
const CANVAS = '<!DOCTYPE html><html><body style="margin:0"><canvas id=c width=960 height=540></canvas><script>const x=document.getElementById("c").getContext("2d");(function f(){requestAnimationFrame(f);x.fillStyle="#123";x.fillRect(0,0,960,540);x.fillStyle="#f80";for(let i=0;i<200;i++)x.fillRect((i*37)%900,(i*53)%500,30,30);})();</script></body></html>';
// REAL_GPU=1: macOS runner (Metal). On a Windows laptop: CHANNEL=msedge (or chrome) HEADED=1 uses the installed browser on the real GPU.
const LAUNCH = process.env.CHANNEL ? { channel: process.env.CHANNEL, headless: !process.env.HEADED, args: ['--ignore-gpu-blocklist'] }
  : process.env.REAL_GPU ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] } : {};
// settle and timed window (perf rule: 6 s settle, 20 s timed); env SETTLE_MS / TIME_MS
const SETTLE = +process.env.SETTLE_MS || 3000, TIMED = +process.env.TIME_MS || 10000;
(async () => {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/blank.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(BLANK); }
    if (u === '/canvas.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(CANVAS); }
    const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const br = await chromium.launch(LAUNCH);
  const pg = await br.newPage({ viewport: { width: 960, height: 540 } });
  const measure = async () => {
    await pg.evaluate(() => { if (window.__ftOn) return; window.__ftOn = true; window.__ft = []; let l = performance.now(); (function f(t) { window.__ft.push(t - l); l = t; requestAnimationFrame(f); })(l); });
    await pg.waitForTimeout(SETTLE); await pg.evaluate(() => { window.__ft.length = 0; }); await pg.waitForTimeout(TIMED);
    const ft = (await pg.evaluate(() => window.__ft.slice())).sort((a, b) => a - b);
    const q = p => ft[Math.min(ft.length - 1, Math.floor(ft.length * p))];
    const fps = ft.length / (ft.reduce((a, b) => a + b, 0) / 1000);
    return `fps ${fps.toFixed(1)} p50 ${q(0.5).toFixed(1)} p95 ${q(0.95).toFixed(1)} worst ${ft[ft.length - 1].toFixed(0)} ms (${ft.length} frames)`;
  };
  const rungs = [
    ['1 blank page', async () => { await pg.goto(base + '/blank.html'); }],
    ['2 canvas 200 rects', async () => { await pg.goto(base + '/canvas.html'); }],
    ['3 game menu', async () => { await pg.goto(base + '/index.html'); await pg.waitForFunction(() => typeof ShapeArcade === 'object'); for (let i = 0; i < 20 && await pg.evaluate(() => scene !== 'menu'); i++) { await pg.keyboard.press('Enter'); await pg.waitForTimeout(150); } }],
    ['4 fight, art off', async () => { await pg.evaluate(() => { VIEW.STAGE_ART = false; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = 0; }); await pg.keyboard.press('Enter'); }],
    // heaviest scene: art on, both fighters played by bots (P1 = expert bot through readPlayer), rounds never end the match
    ['5 fight, art on, bots', async () => { await pg.goto(base + '/index.html'); await pg.waitForFunction(() => typeof ShapeArcade === 'object'); await pg.evaluate(() => { ShapeModes.MODES_CONFIG.ROUNDS_TO_WIN = 99; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = 4; let pb = null, rd = -1; readPlayer = function (i) { const m = ShapeArcade.A.m; if (m.round !== rd) { rd = m.round; pb = B.makeBot(B.PROFILES.expert, B.rng(rd + 7)); } B.botInput(g, g.f[0], g.f[1], pb, i); }; }); await pg.keyboard.press('Enter'); }],
  ];
  await pg.goto(base + '/blank.html');
  console.log('GPU renderer: ' + await pg.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'); if (!c) return 'no webgl'; const e = c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER); }));
  for (const [name, go] of rungs) { try { await go(); const r = await measure(); const st = await pg.evaluate(() => typeof g === 'object' && scene === 'fight' ? ` | fight: round ${ShapeArcade.A.m.round}, hp ${g.f[0].hp}/${g.f[1].hp}` : ''); console.log(`${name.padEnd(22)} ${r}${st}`); } catch (e) { console.log(`${name.padEnd(20)} ERROR ${e.message.split('\n')[0]}`); } }
  await br.close(); srv.close();
})();
