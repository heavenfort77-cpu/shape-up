// F2: render a painter's sampled v2 hits (as baked in the game) to WAV for listening and Gemini. Usage: AUDIO=... KITDIR=... node hits-render.js <outdir> [painter]
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const OUT = process.argv[2], PID = process.argv[3] || 'swirl', KITDIR = process.env.KITDIR;
const wav = (d, sr) => { const n = d.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, d[i])) * 32767), 44 + i * 2); return b; };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const files = { '/audio.js': process.env.AUDIO, '/audio-kit.json': path.join(KITDIR, 'audio-kit.json'), '/audio-kit.mp3': path.join(KITDIR, 'audio-kit.mp3') };
  const srv = http.createServer((q, r) => { if (q.url === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<html></html>'); return; } const f = files[q.url] || (/^\/audio-kit-[a-z]+\.(json|mp3)$/.test(q.url) ? path.join(KITDIR, q.url.slice(1)) : null); if (!f) { r.writeHead(404); r.end(); return; } r.writeHead(200); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(8772, r));
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const pg = await br.newPage();
  await pg.goto('http://localhost:8772/'); await pg.addScriptTag({ url: '/audio.js' });
  const r = await pg.evaluate(async (PID) => {
    const AU = ShapeAudio; await AU.unlock(); await AU.preparePainters([PID]);
    const p = AU.PAINTER_IDS.indexOf(PID), o = { sr: AU.ctx.sampleRate, s: {} };
    for (const e in AU.HIT2[PID]) { const b = AU.buffers[p][AU.EV[e]]; o.s[e] = Array.from(b.getChannelData(0)); }
    return o;
  }, PID);
  for (const e in r.s) fs.writeFileSync(path.join(OUT, `${PID}_v2_${e}.wav`), wav(r.s[e], r.sr));
  console.log(Object.keys(r.s).join(' ')); await br.close(); srv.close();
})();
