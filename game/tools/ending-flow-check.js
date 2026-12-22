// ENDING FLOW (L3, 2026-12-22): for each of the 7 painters, win the Arcade ladder in the real page; the winner ending (that painter's) runs, Enter skips, Enter returns to the menu.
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
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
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
    for (let w = 0; w < 7; w++) {
      // menu -> arcade select, walk to painter w with real keys, Enter -> ladder
      await a.keyboard.press('Enter');
      let ok = await until(a, () => scene === 'select');
      for (let k = 0; k < 8 && await a.evaluate(t => pick !== t, w); k++) { await a.keyboard.press('ArrowRight'); await wait(60); }
      await a.keyboard.press('Enter');
      ok = ok && await until(a, () => scene === 'ladder');
      const id = await a.evaluate(() => P[pick].id);
      for (let i = 0; i < 6 && ok; i++) {
        await a.keyboard.press('Enter');
        ok = ok && await until(a, () => scene === 'fight' && ShapeArcade.A.m.round === 1);
        await wait(200);
        await a.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 0; });
        ok = ok && await until(a, (last) => last ? scene === 'champion' : scene === 'ladder', i === 5);
      }
      const runs = ok && await until(a, () => ShapeArcade.A.ending && ShapeArcade.A.ending.started && ShapeArcade.A.ending.t > ShapeEnding.EN.INPUT_GRACE);
      const mine = runs && await a.evaluate(t => ShapeArcade.A.ending.winner === t, id);
      await a.keyboard.press('Enter');
      const held = await a.evaluate(() => scene === 'champion' && !!ShapeArcade.A.ending && ShapeArcade.A.ending.held);
      await a.keyboard.press('Enter');
      const back = await until(a, () => scene === 'menu' && !ShapeArcade.A.ending, 5000);
      check(ok && runs && mine && held && back, `${id}: ladder won -> ${id}'s ending runs ${runs && mine}, Enter skips ${held}, Enter -> menu ${back}`);
    }
    await a.close();
  } catch (e) { check(false, 'exception: ' + String(e.message).split('\n')[0]); }
  check(errs.length === 0, `page errors ${errs.length}${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''}`);
  await browser.close(); srv.close();
  for (const l of lines) console.log(l);
  console.log(`ENDING FLOW: ${fails ? 'FAIL ' + fails : 'PASS'} (${lines.length - fails} of ${lines.length})`);
  process.exitCode = fails ? 1 : 0;
})();
