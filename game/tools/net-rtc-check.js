// Two real Chromium pages connect over WebRTC with the copy-paste codes, each runs one side with a bot for 20 s of game time.
// PASS: both reach 1200 frames, 0 desyncs, every common checksum equal, codes under 2000 characters. Prints PASS/FAIL lines only. MUT=1: one side goes wrong on purpose, must FAIL.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const url = `http://127.0.0.1:${srv.address().port}/tools/net-harness.html`;
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const lines = []; let fails = 0;
  try {
    const [a, b] = [await browser.newPage(), await browser.newPage()];
    const errs = []; for (const p of [a, b]) p.on('pageerror', e => errs.push(String(e)));
    await a.goto(url); await b.goto(url + (process.env.MUT ? '?mut=1' : ''));
    const offer = await a.evaluate(() => T.host());
    const answer = await b.evaluate(c => T.guest(c), offer);
    await a.evaluate(c => T.accept(c), answer);
    const t0 = Date.now();
    while (Date.now() - t0 < 60000) { const d = await Promise.all([a.evaluate(() => T.done), b.evaluate(() => T.done)]); if (d[0] && d[1]) break; await new Promise(r => setTimeout(r, 500)); }
    const [ra, rb] = await Promise.all([a.evaluate(() => T.report()), b.evaluate(() => T.report())]);
    let compared = 0, bad = 0; for (const f in ra.chk) if (f in rb.chk) { compared++; if (ra.chk[f] !== rb.chk[f]) bad++; }
    const ok = ra.cur >= 1200 && rb.cur >= 1200 && ra.stats.desyncs + rb.stats.desyncs === 0 && bad === 0 && compared > 0 && errs.length === 0;
    lines.push(`${ok ? 'PASS' : 'FAIL'} webrtc 2 pages: frames ${ra.cur}/${rb.cur} desyncs ${ra.stats.desyncs + rb.stats.desyncs} checksums ${compared} compared ${bad} bad rollbacks ${ra.stats.rollbacks}/${rb.stats.rollbacks} stalls ${ra.stats.stalls}/${rb.stats.stalls} rtt ${ra.rtt.toFixed(1)} ms errors ${errs.length}`);
    if (!ok) { fails++; for (const e of errs.slice(0, 3)) lines.push('  ' + e); }
    const okc = offer.length < 2000 && answer.length < 2000;
    if (!okc) fails++;
    lines.push(`${okc ? 'PASS' : 'FAIL'} code length offer ${offer.length} answer ${answer.length} chars (max 2000)`);
  } finally { await browser.close(); srv.close(); }
  for (const l of lines) console.log(l);
  console.log(fails ? `NET RTC CHECK: FAIL ${fails}` : `NET RTC CHECK: PASS (${lines.length} of ${lines.length})`);
  process.exitCode = fails ? 1 : 0;
})();
