// First-visit controls choice: can a new player get stuck on it? (coordinator 2026-12-23: one probe load sat on the card after "Classic")
// Each load is a fresh player. After the card appears, it waits a random 0-700 ms, picks Easy or Classic by keyboard or mouse, then closes
// the two cards the same way. Like a person, it presses again when a press shows no effect (a press in the card's first INPUT_GRACE s is
// ignored on purpose). Stuck = no menu within 15 s of trying. Every stuck load prints the card state and the last inputs.
// Usage: node tools/choice-stuck-check.js <loads> [throttle: CPU slow-down factor, e.g. 4] [root folder, default the game folder]
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const N = +process.argv[2] || 20, SLOW = +process.argv[3] || 1, ROOT = process.argv[4] || path.join(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(), url = 'http://127.0.0.1:' + srv.address().port + '/';
  let stuck = 0, dropped = 0, errs = 0; const kinds = {};
  for (let i = 0; i < N; i++) {
    const mouse = i % 2 === 1, pick = (i >> 1) % 2 ? 'classic' : 'easy', kind = (mouse ? 'mouse' : 'keys') + ' ' + pick;
    const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }), pg = await ctx.newPage(), log = [];
    pg.on('pageerror', e => { errs++; log.push('PAGE ERROR ' + e.message); });
    if (SLOW > 1) { const cdp = await ctx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW }); }
    const ev = f => pg.evaluate(f), st = () => ev(() => ({ scene, card: cardOpen, page: CTL.page, pick: CTL.pick, t: +CTL.t.toFixed(3), known: CTLMODE.known }));
    const box = async () => (await pg.locator('canvas').first().boundingBox());
    const click = async (x, y) => { const bb = await box(); await pg.mouse.click(bb.x + x * bb.width / 960, bb.y + y * bb.height / 540); };
    const press = async k => { log.push(k + ' at ' + JSON.stringify(await st())); if (k.startsWith('click')) { const [, x, y] = k.split(' '); await click(+x, +y); } else await pg.keyboard.press(k); };
    await pg.goto(url);
    await pg.waitForFunction(() => typeof scene === 'string', null, { timeout: 30000 });
    for (let k = 0; k < 60 && await ev(() => scene === 'opening'); k++) { await pg.keyboard.press('Space'); await wait(250); }
    await pg.waitForFunction(() => cardOpen && CTL.page === 4, null, { timeout: 15000 }).catch(() => {});
    await wait(Math.floor(Math.random() * 700));
    const t0 = Date.now(); let lost = 0, ok = false;
    const B = pick === 'easy' ? [255, 274] : [705, 274];
    while (Date.now() - t0 < 15000) {
      const s = await st();
      if (s.scene === 'menu' && !s.card) { ok = true; break; }
      const before = JSON.stringify(s);
      if (s.page === 4) {
        if (mouse) await press('click ' + B[0] + ' ' + B[1]);
        else if (s.pick !== (pick === 'easy' ? 1 : 2)) await press(pick === 'easy' ? 'ArrowLeft' : 'ArrowRight');
        else await press('Enter');
      } else await press(mouse ? 'click 480 300' : 'Enter');
      await wait(400);
      const a = await st(); if (JSON.stringify({ ...a, t: 0 }) === JSON.stringify({ ...JSON.parse(before), t: 0 })) lost++;
    }
    const s = await st();
    const right = s.known && (await ev(() => CTLMODE.easy)) === (pick === 'easy');
    kinds[kind] = (kinds[kind] || 0) + 1; dropped += lost;
    if (!ok || !right) { stuck++; console.log(`FAIL load ${i + 1} (${kind}, cpu x${SLOW}): ${ok ? 'wrong choice saved' : 'stuck'} ${JSON.stringify(s)}; last inputs: ${log.slice(-6).join(' | ')}`); }
    else if (lost) console.log(`info load ${i + 1} (${kind}): ${lost} press(es) showed no effect and were repeated (first at card t ${log[0] && log[0].match(/"t":([\d.]+)/) ? log[0].match(/"t":([\d.]+)/)[1] : '?'} s)`);
    await ctx.close();
  }
  console.log(`CHOICE STUCK CHECK (cpu x${SLOW}): ${stuck || errs ? 'FAIL' : 'PASS'} ${N - stuck} of ${N} loads reached the menu with the choice saved; presses repeated ${dropped}; page errors ${errs}; ${JSON.stringify(kinds)}`);
  await b.close(); srv.close(); process.exitCode = stuck || errs ? 1 : 0;
})();
