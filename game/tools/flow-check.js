// Flow check (V1): the whole player journey through the new modes in real Chromium pages. Prints PASS/FAIL lines only.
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
    // ---- 1 arcade ladder ----
    const a = await page();
    await a.keyboard.press('Enter');
    check(await a.evaluate(() => scene === 'select' && ShapeArcade.A.mode === 'arcade'), 'menu Enter -> arcade select');
    await a.keyboard.press('ArrowRight'); await a.keyboard.press('Enter');
    check(await a.evaluate(() => scene === 'ladder' && ShapeArcade.A.L.order.length === 6 && !ShapeArcade.A.L.order.includes(pick)), 'arcade -> ladder of the other 6');
    let ok = true; const seen = [];
    for (let i = 0; i < 6; i++) {
      await a.keyboard.press('Enter');
      ok = ok && await until(a, () => scene === 'fight' && ShapeArcade.A.m.round === 1);
      seen.push(await a.evaluate(() => cpu));
      if (i === 2) {
        // lose once: same rival again after continue
        await a.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 1; });
        ok = ok && await until(a, () => scene === 'end' && ShapeArcade.A.endState === 'retry');
        // the defeat scene ignores keys for its input grace (the key that lost the fight must not retry)
        ok = ok && await until(a, () => ShapeArcade.A.defeat && ShapeArcade.A.defeat.t > ShapeEnding.DF.INPUT_GRACE);
        await a.keyboard.press('Enter');
        ok = ok && await until(a, () => scene === 'fight');
        ok = ok && await a.evaluate(c => cpu === c, seen[i]);
      }
      // let real fight frames run, then end the match as a win
      await wait(400);
      await a.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 0; });
      ok = ok && await until(a, (last) => last ? scene === 'champion' : scene === 'ladder', i === 5);
    }
    check(ok && new Set(seen).size === 6, `ladder: 6 different rivals, retry keeps the rival, champion screen (rivals ${seen.join(',')})`);
    // the winner ending: the first key skips to the finished painting (after its input grace), Enter then goes to the menu
    ok = await until(a, () => ShapeArcade.A.ending && ShapeArcade.A.ending.started && ShapeArcade.A.ending.t > ShapeEnding.EN.INPUT_GRACE);
    check(ok, 'champion: the winner ending runs');
    await a.keyboard.press('Enter');
    check(await a.evaluate(() => scene === 'champion' && ShapeArcade.A.ending.held), 'ending: Enter skips to the finished painting');
    await a.keyboard.press('Enter');
    check(await a.evaluate(() => scene === 'menu' && !ShapeArcade.A.ending), 'ending Enter -> menu');
    // ---- 2 versus CPU and training ----
    // rows come from the menu itself: walk to "Versus CPU" with keys
    const row = async (p, mode) => { for (let i = 0; i < 8 && await p.evaluate(md => ShapeArcade.A.menuMode() !== md, mode); i++) await p.keyboard.press('ArrowDown'); };
    await row(a, 'cpu'); await a.keyboard.press('Enter'); await a.keyboard.press('Enter');
    check(await until(a, () => scene === 'fight' && ShapeArcade.A.mode === 'cpu'), 'versus CPU starts a fight');
    await a.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 0; });
    await until(a, () => scene === 'end'); await a.keyboard.press('Escape');
    // training: a dummy that stands still, never KOs, never times out; Esc back to the menu; other modes get the normal round length back
    await row(a, 'training'); await a.keyboard.press('Enter'); await a.keyboard.press('Enter');
    check(await until(a, () => scene === 'fight' && ShapeArcade.A.mode === 'training' && ShapeArcade.A.cpu === null), 'training starts a fight with no CPU');
    await a.evaluate(() => { g.f[1].hp = 10; g.frame = 3700; });
    await a.waitForTimeout(500);
    const tr = await a.evaluate(() => ({ sc: scene, hp: g.f[1].hp, full: S.CONFIG.HP, over: g.over, idle: !(inp[1].left || inp[1].right || inp[1].up || inp[1].down || inp[1].lp || inp[1].lk || inp[1].hp || inp[1].hk || inp[1].df) }));
    check(tr.sc === 'fight' && tr.hp === tr.full && !tr.over && tr.idle, `training: dummy refilled (hp ${tr.hp}), past the normal clock with no time-out (over ${tr.over}), dummy idle ${tr.idle}`);
    check(await a.evaluate(() => ShapeArcade.tag(1) === ShapeArcade.TEXT.TAG_DUMMY && ShapeArcade.tag(0) === ''), 'training: dummy tagged (dummy), not (CPU)');
    await a.keyboard.press('KeyP'); await a.waitForTimeout(200);
    const pz = await a.evaluate(() => scene === 'fight' && paused === true);
    await a.keyboard.press('KeyP'); await a.waitForTimeout(200);
    check(pz && await a.evaluate(() => scene === 'fight' && paused === false), 'training: P pauses and P resumes (stays in the fight)');
    await a.keyboard.press('Escape'); await a.waitForTimeout(200);
    check(await a.evaluate(() => scene === 'fight' && paused === true), 'training: Esc pauses like every fight (stays in the fight)');
    await a.keyboard.press('Escape'); await a.waitForTimeout(200);
    await a.evaluate(() => { paused = false; ShapeArcade.toMenu(); });
    check(await until(a, () => scene === 'menu'), 'training: menu through toMenu (pause panel Q)');
    await row(a, 'cpu'); await a.keyboard.press('Enter'); await a.keyboard.press('Enter');
    check(await until(a, () => scene === 'fight') && await a.evaluate(() => S.CONFIG.ROUND_FRAMES === 3600), 'after training, versus CPU has the normal round length (3600)');
    await a.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 0; });
    await until(a, () => scene === 'end'); await a.keyboard.press('Escape');
    // toMenu() (touch pause overlay Menu): from a training, versus CPU and arcade fight -> menu, match dropped, round length normal, a new fight starts fresh
    const viaToMenu = async (mode) => {
      await row(a, mode); await a.keyboard.press('Enter'); await a.keyboard.press('Enter');
      if (mode === 'arcade') { await until(a, () => scene === 'ladder'); await a.keyboard.press('Enter'); }
      const inFight = await until(a, md => scene === 'fight' && ShapeArcade.A.mode === md, mode);
      await a.waitForTimeout(300);
      await a.evaluate(() => ShapeArcade.toMenu());
      await a.waitForTimeout(300);
      const r = await a.evaluate(() => ({ sc: scene, done: ShapeArcade.A.m.done, rf: S.CONFIG.ROUND_FRAMES, cpu: ShapeArcade.A.cpu }));
      return inFight && r.sc === 'menu' && r.done === true && r.rf === 3600 && r.cpu === null ? '' : JSON.stringify({ inFight, ...r });
    };
    const tm = [];
    for (const md of ['training', 'cpu', 'arcade']) { const e = await viaToMenu(md); if (e) tm.push(md + ' ' + e); }
    await row(a, 'cpu'); await a.keyboard.press('Enter'); await a.keyboard.press('Enter');
    const fresh = await until(a, () => scene === 'fight') && await a.evaluate(() => { const m = ShapeArcade.A.m; return !m.done && m.round === 1 && m.wins[0] === 0 && m.wins[1] === 0; });
    check(tm.length === 0 && fresh, `toMenu() from training, cpu and arcade fights -> menu, round length 3600; next fight starts fresh (${fresh})${tm.length ? ': ' + tm.join('; ') : ''}`);
    await a.evaluate(() => ShapeArcade.toMenu());
    // phone: arcade ladder card and loss screen have Retry / Menu buttons (fp1 M1: a tap could only retry)
    {
      const T = (r) => a.evaluate(rr => { const R = ShapeArcade.AR_CONFIG[rr]; ShapeArcade.tap(R[0] + R[2] / 2, R[1] + R[3] / 2); }, r);
      const lose = () => a.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 1; });
      await row(a, 'arcade'); await a.keyboard.press('Enter'); await a.keyboard.press('Enter');
      const r1 = await until(a, () => scene === 'ladder'); await T('BTN_LADDER_MENU'); const r2 = await until(a, () => scene === 'menu');
      await row(a, 'arcade'); await a.keyboard.press('Enter'); await a.keyboard.press('Enter'); await until(a, () => scene === 'ladder');
      await T('BTN_LADDER_FIGHT'); const r3 = await until(a, () => scene === 'fight');
      await lose(); const r4 = await until(a, () => scene === 'end' && ShapeArcade.A.endState === 'retry' && ShapeArcade.A.defeat && ShapeArcade.A.defeat.t > ShapeEnding.DF.INPUT_GRACE);
      await a.evaluate(() => ShapeArcade.tap(30, 30)); await a.waitForTimeout(200); const r5 = await a.evaluate(() => scene === 'end');
      await T('BTN_DEF_RETRY'); const r6 = await until(a, () => scene === 'fight');
      await lose(); await until(a, () => scene === 'end' && ShapeArcade.A.defeat && ShapeArcade.A.defeat.t > ShapeEnding.DF.INPUT_GRACE); await T('BTN_DEF_MENU'); const r7 = await until(a, () => scene === 'menu');
      check(r1 && r2 && r3 && r4 && r5 && r6 && r7, `phone arcade: ladder Menu ${r2}, ladder Fight ${r3}, loss screen stray tap stays ${r5}, Retry ${r6}, Menu ${r7}`);
    }
    // leo 2026-12-21: 2P is online only; shared-keyboard 2P is removed (2026-12-22 cleanup)
    check(await a.evaluate(() => !ShapeArcade.A.menuRows().includes('local') && !('LOCAL_2P' in ShapeArcade.AR_CONFIG)), 'menu: no shared-keyboard 2P (local mode removed)');
    await a.close();
    // ---- 3 online over WebRTC with the lobby ----
    const h = await page(), j = await page();
    for (const p of [h, j]) { for (let i = 0; i < 8 && await p.evaluate(() => ShapeArcade.A.menuMode() !== 'online'); i++) await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); }
    check(await h.evaluate(() => scene === 'lobby' && document.getElementById('lobby').style.display === 'flex'), 'online -> lobby panel');
    // DOM clicks on lobby buttons: on GitHub runners a Playwright pointer click on them hangs at random in its scroll step
    // (runs 50744196562, 50750569099); the buttons' handlers are what this check proves
    const press = (p, label) => p.evaluate(t => { for (const b of document.querySelectorAll('#lobby button')) if (b.textContent === t) { b.click(); return true; } return false; }, label);
    if (PEER) {
      // short room code through the PeerJS broker (needs internet: CI runners)
      await press(h, 'Host a game');
      const okc = await until(h, () => /^[A-Z2-9]{5}$/.test(document.getElementById('roomcode').textContent), null, 20000);
      const code = await h.evaluate(() => document.getElementById('roomcode').textContent);
      check(okc, `room code shown: ${code}`);
      await press(j, 'Join a game'); await j.fill('#joincode', code.toLowerCase()); await press(j, 'Join');
    } else {
    // copy-paste codes (no server)
    // DOM clicks here: on GitHub runners a pointer click on these buttons hangs in Playwright's scroll step (run 50744196562);
    // the pointer route is covered by the room-code run (flow-roomcode job)
    for (const p of [h, j]) await press(p, 'No code server? Use copy-paste codes');
    await press(h, 'Make the first code'); await press(j, 'I got a code from my friend');
    await until(h, () => { const t = document.querySelector('#lobby textarea'); return t && t.value.length > 100 && t.value[0] === 'Z'; });
    const offer = await h.evaluate(() => document.querySelector('#lobby textarea').value);
    await j.fill('#lobby textarea >> nth=0', offer); await press(j, 'Make my code');
    await until(j, () => { const t = document.querySelectorAll('#lobby textarea')[1]; return t && t.value[0] === 'Z'; });
    const answer = await j.evaluate(() => document.querySelectorAll('#lobby textarea')[1].value);
    await h.fill('#lobby textarea >> nth=1', answer); await press(h, 'Connect');
    lines.push(`INFO copy-paste codes ${offer.length}/${answer.length} chars`);
    }
    const linked = await until(h, () => scene === 'select', null, 20000) && await until(j, () => scene === 'select', null, 20000);
    check(linked, `online (${PEER ? 'room code' : 'copy-paste codes'}): both pages linked to the select screen`);
    await h.keyboard.press('Enter'); await j.keyboard.press('ArrowRight'); await j.keyboard.press('ArrowRight'); await j.keyboard.press('Enter');
    const fighting = await until(h, () => scene === 'fight') && await until(j, () => scene === 'fight');
    const picks = await j.evaluate(() => [ShapeArcade.A.m.p0, ShapeArcade.A.m.p1]);
    // each device plays its own player's music (leo 2026-12-30)
    const mus = await Promise.all([h, j].map(p => p.evaluate(() => ShapeArcade.A.musicId === P[ShapeArcade.A.m[ShapeArcade.A.net.side ? 'p1' : 'p0']].id)));
    check(mus[0] && mus[1], 'online: each side has its own fighter\'s music');
    check(fighting && picks[0] === 0 && picks[1] === 3, `online: both picked, fight on both pages (p0 ${picks[0]}, p1 ${picks[1]})`);
    for (const p of [h, j]) await p.evaluate(() => { window.__ft = []; let l = performance.now(); (function f(t) { window.__ft.push(t - l); l = t; requestAnimationFrame(f); })(l); });
    // both players press keys for 10 s
    const ks = ['KeyD', 'KeyA', 'KeyJ', 'KeyK', 'KeyL', 'KeyW'];
    const t0 = Date.now(); let n = 0;
    while (Date.now() - t0 < 10000) { const k = ks[n++ % ks.length]; await Promise.all([h.keyboard.down(k), j.keyboard.down(ks[(n * 5) % ks.length])]); await wait(60); await Promise.all([h.keyboard.up(k), j.keyboard.up(ks[(n * 5) % ks.length])]); }
    const rep = p => p.evaluate(() => { const s = ShapeArcade.A.net.sess, M = ShapeNet.NET_CONFIG.RING - 1, c = {}; for (let i = 0; i <= M; i++) if (s.chkTag[i] >= 0) c[s.chkTag[i]] = s.chk[i]; const ft = window.__ft.slice(5).sort((x, y) => x - y); return { cur: s.cur, st: s.stats, c, p95: ft[Math.floor(ft.length * 0.95)], worst: ft[ft.length - 1], hp: [g.f[0].hp, g.f[1].hp] }; });
    const [rh, rj] = [await rep(h), await rep(j)];
    let cmp = 0, bad = 0; for (const f in rh.c) if (f in rj.c) { cmp++; if (rh.c[f] !== rj.c[f]) bad++; }
    check(rh.cur > 300 && rj.cur > 300 && cmp > 0 && bad === 0 && rh.st.desyncs + rj.st.desyncs === 0, `online 10 s of keys: frames ${rh.cur}/${rj.cur}, ${cmp} checksums compared, ${bad} differ, desyncs ${rh.st.desyncs + rj.st.desyncs}, rollbacks ${rh.st.rollbacks}/${rj.st.rollbacks}, hp ${rh.hp} / ${rj.hp}`);
    lines.push(`INFO frame time p95 ${rh.p95.toFixed(1)}/${rj.p95.toFixed(1)} ms, worst ${rh.worst.toFixed(0)}/${rj.worst.toFixed(0)} ms (headless software GPU, two pages on one machine: not a real-GPU number)`);
    await j.close();
    check(await until(h, () => scene === 'end' && ShapeArcade.A.endState === 'netlost', null, 12000), 'online: other page closed -> "connection lost" on the host');
    await h.keyboard.press('Enter');
    check(await h.evaluate(() => scene === 'menu'), 'connection lost Enter -> menu');
    await h.close();
  } catch (e) { check(false, 'exception: ' + e.message.split('\n').slice(0, 8).join(' | ')); }
  check(errs.length === 0, `page errors ${errs.length}${errs.length ? ': ' + errs[0] : ''}`);
  await browser.close(); srv.close();
  for (const l of lines) console.log(l);
  const n = lines.filter(l => !l.startsWith('INFO')).length;
  console.log(fails ? `FLOW CHECK: FAIL ${fails}` : `FLOW CHECK: PASS (${n} of ${n})`);
  process.exitCode = fails ? 1 : 0;
})();
