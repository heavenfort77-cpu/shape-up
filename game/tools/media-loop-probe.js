// Browser CPU of a looping silent <audio>: EMPTY=1 uses the old 0-sample WAV (2.8 cores, 35k media events/s here), default the 100 ms silent WAV.
const { chromium } = require('playwright'); const { execSync } = require('child_process');
const WAV = process.env.EMPTY ? 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=' : require('fs').readFileSync(require('path').join(__dirname, '../reports/silent-100ms-wav.txt'), 'utf8').trim();
const cpu = () => { const out = execSync("ps -eo pid,cputimes,rss,args | grep -i chrom | grep -v grep || true").toString().trim().split('\n'); let t = 0, rss = 0; for (const l of out) { const f = l.trim().split(/\s+/); t += +f[1] || 0; rss += +f[2] || 0; } return { t, rss: Math.round(rss / 1024) }; };
(async () => { for (const mode of ['none', 'loop-100ms-silence']) {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage();
  await p.setContent('<html><body>x</body></html>');
  if (mode !== 'none') await p.evaluate(w => { const s = new Audio(w); s.loop = true; s.volume = 0.01; window.__ev = 0; for (const e of ['seeked','ended','play','playing','timeupdate','loadeddata','error','waiting']) s.addEventListener(e, () => window.__ev++); return s.play().then(() => 'ok', e => 'err ' + e.message); }, WAV).then(r => console.log('play:', r));
  const c0 = cpu(); const t0 = Date.now(); await p.waitForTimeout(10000); const c1 = cpu();
  const ev = await p.evaluate(() => window.__ev || 0); const r0 = Date.now(); await p.evaluate(() => 1);
  console.log(mode, 'chrome cpu s in 10 s:', c1.t - c0.t, 'rss MB', c0.rss, '->', c1.rss, 'media events', ev, 'evaluate rtt ms', Date.now() - r0);
  await b.close(); } })();
