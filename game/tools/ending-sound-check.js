// ENDING SOUND (2026-12-22): end-scene sounds inside the real build: defeat sting, game over sting + D1 line,\n// and for each of the 7 winners its own ending music, spoken line, skip silence and freed buffer on the way to the menu.
// (was: Flow check (V1): the whole player journey through the new modes in real Chromium pages. Prints PASS/FAIL lines only.
// 1 menu -> arcade -> select -> ladder -> 6 wins -> champion; a loss gives retry of the same rival
// 2 versus CPU and training start fights
// 3 online: two pages connect with the lobby's copy-paste codes, pick, fight 10 s with keys held, same state on both, no desync,
//   then one page closes and the other shows "connection lost"
// 4 no page errors; frame times logged (software GPU: correctness and counts only, not real fps)
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// PEER_TEST=1: online through the PeerJS room-code broker (needs internet, run on CI); default: copy-paste codes, no server
const PEER = !!process.env.PEER_TEST;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.txt': 'text/plain', '.webp': 'image/webp', '.png': 'image/png' };
const lines = []; let fails = 0;
const check = (ok, txt) => { if (!ok) fails++; lines.push(`${ok ? 'PASS' : 'FAIL'} ${txt}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(pg, fn, arg, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await pg.evaluate(fn, arg)) return true; await wait(100); } return false; }
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const errs = [];
  const page = async () => {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(url);
    await until(p, () => typeof ShapeArcade === 'object');
    // skip the opening with Enter, as a returning player would
    for (let i = 0; i < 20 && await p.evaluate(() => scene !== 'menu'); i++) { if (await p.evaluate(() => cardOpen && CTL.page === 4)) await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await wait(150); }
    return p;
  };
  try {
    const a = await page();
    const ladder = async (w) => {
      await a.keyboard.press('Enter'); await until(a, () => scene === 'select');
      for (let k = 0; k < 8 && await a.evaluate(t => pick !== t, w); k++) { await a.keyboard.press('ArrowRight'); await wait(60); }
      await a.keyboard.press('Enter'); return until(a, () => scene === 'ladder');
    };
    const fight = async () => { await a.keyboard.press('Enter'); return until(a, () => scene === 'fight' && ShapeArcade.A.m.round === 1); };
    // 1 a lost arcade fight: the defeat sting plays under the defeat scene; Retry stops it
    await ladder(0); await fight(); await wait(300);
    await a.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 1; });
    const sting = await until(a, () => scene === 'end' && !!ShapeArcade.A.defeat && !!ShapeAudio.ending.dsrc, undefined, 8000);
    check(sting, 'lost arcade fight: defeat sting plays');
    // 2 game over (continues set to 0 for this run): the longer sting and the D1 narrator line
    await until(a, () => ShapeArcade.A.defeat.t > ShapeEnding.DF.INPUT_GRACE); await a.keyboard.press('Enter');
    await until(a, () => scene === 'fight'); await wait(300);
    await a.evaluate(() => { ShapeArcade.A.L.continuesLeft = 0; const m = ShapeArcade.A.m; m.done = true; m.winner = 1; });
    const over = await until(a, () => scene === 'end' && ShapeArcade.A.endState === 'over' && !!ShapeAudio.ending.dsrc, undefined, 8000);
    const d1 = over && await until(a, () => !!ShapeAudio.ending.vsrc, undefined, 8000);
    check(over && d1, `game over: sting ${over}, narrator line D1 ${d1}`);
    await until(a, () => ShapeArcade.A.defeat.t > ShapeEnding.DF.INPUT_GRACE); await a.keyboard.press('Enter');
    check(await until(a, () => scene === 'menu', undefined, 5000), 'game over Enter -> menu');
    // 3 every winner: the ending plays that painter's own arranged music and speaks its name; skip stops both; menu frees it
    for (let w = 0; w < 7; w++) {
      let ok = await ladder(w);
      const id = await a.evaluate(() => P[pick].id);
      for (let i = 0; i < 6 && ok; i++) {
        ok = ok && await fight(); await wait(200);
        await a.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 0; });
        ok = ok && await until(a, (last) => last ? scene === 'champion' : scene === 'ladder', i === 5);
      }
      const music = ok && await until(a, t => scene === 'champion' && !!ShapeAudio.ending.src && ShapeAudio.ending.id === t, id, 15000);
      const name = music && await until(a, () => !!ShapeAudio.ending.vsrc, undefined, 25000);
      await until(a, () => !!ShapeArcade.A.ending && ShapeArcade.A.ending.t > ShapeEnding.EN.INPUT_GRACE); await a.keyboard.press('Enter'); await wait(300);
      const quiet = await a.evaluate(() => !ShapeAudio.ending.src && !ShapeAudio.ending.vsrc);
      await a.keyboard.press('Enter'); const back = await until(a, () => scene === 'menu', undefined, 5000);
      const freed = back && await until(a, () => !ShapeAudio.ending.buf, undefined, 3000);
      check(ok && music && name && quiet && back && freed, `${id}: own ending music ${music}, spoken line ${name}, skip silences ${quiet}, menu ${back}, buffer freed ${freed}`);
    }
    await a.close();
  } catch (e) { check(false, 'exception: ' + String(e.message).split('\n')[0]); }
  check(errs.length === 0, `page errors ${errs.length}${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''}`);
  await browser.close(); srv.close();
  for (const l of lines) console.log(l);
  console.log(`ENDING SOUND: ${fails ? 'FAIL ' + fails : 'PASS'} (${lines.length - fails} of ${lines.length})`);
  process.exitCode = fails ? 1 : 0;
})();
