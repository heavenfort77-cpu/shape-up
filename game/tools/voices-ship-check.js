const { chromium } = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const u = q.url; if (u === '/') { r.end('<html></html>'); return; }
  if (u === '/audio.js') return fs.createReadStream(process.env.AUDIO).pipe(r);
  const f = path.join(process.env.VOICES, u.slice(1)); if (/^\/audio-voices-[a-z]+(-2)?\.(json|mp3)$/.test(u) && fs.existsSync(f)) return fs.createReadStream(f).pipe(r); r.writeHead(404); r.end(); });
(async () => { await new Promise(r => srv.listen(8777, r)); const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const pg = await br.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('http://localhost:8777/'); await pg.addScriptTag({ url: '/audio.js' });
  const r = await pg.evaluate(async () => { const AU = ShapeAudio, ids = AU.PAINTER_IDS, V = AU.voices; await AU.unlock(); const o = {};
    for (const pair of [['swirl', 'howl'], ['constellation', 'mosaic'], ['grid', 'dot']]) { await AU.preparePainters(pair); o[pair.join('+')] = ids.map((id, i) => V.buf[i] ? id : null).filter(Boolean).join(','); }
    return { sets: AU.CONFIG.VOICE_SETS.join(','), o }; });
  const want = p => p.filter(id => r.sets.split(',').indexOf(id) >= 0).join(','), ALL = 'swirl,grid,constellation,mosaic,wave,howl,dot'.split(',');
  const ok = r.sets.split(',').every(id => ALL.indexOf(id) >= 0) && ['swirl+howl', 'constellation+mosaic', 'grid+dot'].every(k => r.o[k] === want(k.split('+'))) && !errs.length && process.env.EXPECT === r.sets;
  console.log((ok ? 'PASS' : 'FAIL') + ' shipped VOICE_SETS ' + r.sets + ' loaded per fight ' + JSON.stringify(r.o) + ' errors ' + errs.length); await br.close(); srv.close(); process.exit(ok ? 0 : 1); })();
