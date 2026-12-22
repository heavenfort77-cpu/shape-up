// Render the 7 winner endings and the 2 defeat stings to WAV for checks and review. Usage: AUDIO=<audio.js> KITDIR=<kits> OUT=<dir> [NAMEBEAT=24] node ending-render.js
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const wav = (f, chans, sr) => { const n = chans[0].length, c = chans.length, b = Buffer.alloc(44 + n * c * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(chans[k][i] * 32767))), 44 + (i * c + k) * 2);
  fs.writeFileSync(f, b); };
(async () => {
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0];
    if (u === '/') { r.end('<html></html>'); return; } if (u === '/audio.js') return fs.createReadStream(process.env.AUDIO).pipe(r);
    const f = path.join(process.env.KITDIR, u.slice(1)); if (/^\/audio-kit(-[a-z]+)?\.(json|mp3)$/.test(u) && fs.existsSync(f)) return fs.createReadStream(f).pipe(r); r.writeHead(404); r.end(); });
  await new Promise(r => srv.listen(8778, r)); const br = await chromium.launch(); const pg = await br.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('http://localhost:8778/'); await pg.addScriptTag({ url: '/audio.js' });
  await pg.evaluate(async () => { await ShapeAudio.unlock(new OfflineAudioContext(2, 48000 * 600, 48000)); });
  const ids = await pg.evaluate(() => ShapeAudio.PAINTER_IDS);
  for (const id of ids) {
    const r = await pg.evaluate(async ([id, nb]) => { const t = performance.now(); const ok = await ShapeAudio.prepareEnding(id, nb); const b = ShapeAudio.ending.buf;
      return { ok, ms: performance.now() - t, sr: b.sampleRate, L: Array.from(b.getChannelData(0)), R: Array.from(b.getChannelData(1)), name: ShapeAudio.ending.name }; }, [id, +(process.env.NAMEBEAT || 24)]);
    wav(path.join(process.env.OUT, `ending-${id}.wav`), [r.L, r.R], r.sr); console.log(id, 'ok', r.ok, 'render ms', Math.round(r.ms), 'len', (r.L.length / r.sr).toFixed(2), 'name at', r.name.toFixed(2));
  }
  const d = await pg.evaluate(async () => { const E = ShapeAudio.ending; await ShapeAudio.renderDefeat(); return { sr: E.lose.sampleRate, lose: Array.from(E.lose.getChannelData(0)), over: Array.from(E.over.getChannelData(0)) }; });
  wav(path.join(process.env.OUT, 'defeat.wav'), [d.lose], d.sr); wav(path.join(process.env.OUT, 'gameover.wav'), [d.over], d.sr);
  console.log('defeat', (d.lose.length / d.sr).toFixed(2), 'gameover', (d.over.length / d.sr).toFixed(2), 'page errors', errs.length, errs.join(' | '));
  await br.close(); srv.close();
})();
