// F1 fight-music capture: a real bot fight (sim.js + bot.js) with the live audio module rendered through an OfflineAudioContext,
// one sim step per 1/60 s of audio clock. Writes the full mix and the music-only / effects-only stems (same fight, same seeds)
// plus the hit times, for listening, Gemini and tools/fight-band.py. Usage: GAME=<dir with sim.js bot.js> AUDIO=<audio.js> node fight-capture.js <outdir> [seconds] [painter]
// SEED=<n> shifts both bots' seeds (default 0): fight-band then covers more than one fixed fight per painter
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const KITDIR = process.env.KITDIR;
const OUT = process.argv[2], SECS = +(process.argv[3] || 60), PID = process.argv[4] || 'swirl';
const wav = (chs, sr) => { const n = chs[0].length, c = chs.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40); let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { const v = Math.max(-1, Math.min(1, chs[k][i])); b.writeInt16LE(Math.round(v * 32767), o); o += 2; } return b; };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // F2: the page fetches the sample kit over http like the game does
  const files = { '/sim.js': path.join(process.env.GAME, 'sim.js'), '/bot.js': path.join(process.env.GAME, 'bot.js'), '/audio.js': process.env.AUDIO, '/audio-kit.json': path.join(KITDIR, 'audio-kit.json'), '/audio-kit.mp3': path.join(KITDIR, 'audio-kit.mp3') };
  const srv = http.createServer((q, r) => { const f = files[q.url] || (/^\/audio-kit-[a-z]+\.(json|mp3)$/.test(q.url) ? path.join(KITDIR, q.url.slice(1)) : null); if (q.url === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<html></html>'); return; } if (!f) { r.writeHead(404); r.end(); return; } r.writeHead(200); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(8771, r));
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const meta = {};
  for (const mode of ['mix', 'music', 'fx']) {
    const pg = await br.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto('http://localhost:8771/');
    if (process.env.CLIMAX === '1') await pg.evaluate(() => { window.__climax = true; });
    for (const f of ['sim.js', 'bot.js', 'audio.js']) await pg.addScriptTag({ url: '/' + f });
    const r = await pg.evaluate(async ([SECS, PID, mode, process_mirror, SEED]) => {
      const AU = ShapeAudio, S = ShapeSim, B = ShapeBot, sr = 48000;

      // CLIMAX demo: the fight starts at full intensity (every layer), as in a final round at low health
      if (window.__climax) AU.CONFIG.FIGHT_I0 = 0.95;
      const oc = new OfflineAudioContext(2, Math.ceil(SECS * sr), sr);
      await AU.unlock(oc);
      const P0 = AU.PAINTER_IDS.indexOf(PID), OPP = process_mirror ? PID : AU.PAINTER_IDS[(P0 + 1) % 7];
      await AU.preparePainters([PID, OPP]);
      if (mode !== 'mix') { AU.cycleMode(); if (mode === 'fx') AU.cycleMode(); }
      const g = S.makeGame(), hits = [], lv = [], i0 = S.makeInput(), i1 = S.makeInput(); let round = 0, wait = 0, b0, b1;
      g.onHit = (gg, att, def, mv, d, blocked) => { hits.push([+(oc.currentTime).toFixed(4), mv, blocked ? 1 : 0]); };
      AU.attach(g, S, () => 480);
      const P = AU.PAINTER_IDS.indexOf(PID), newRound = () => { S.resetRound(g, P, AU.PAINTER_IDS.indexOf(OPP)); b0 = B.makeBot(B.PROFILES.expert, B.rng(5 + round + SEED)); b1 = B.makeBot(B.PROFILES.expert, B.rng(9 + round + SEED)); round++; };
      newRound(); let started = false, frame = 0;
      let terr = null;
      const tick = () => { try { tick0(); } catch (e) { terr = terr || String(e.stack || e); const nt = (frame + 1) / 60; frame++; if (nt < SECS - 0.05) oc.suspend(nt).then(tick).then(() => oc.resume()); } };
      const tick0 = () => {
        if (!started) { AU.startFight(PID); started = true; }
        if (g.over) { if (++wait >= 120) { wait = 0; newRound(); } }
        else { B.botInput(g, g.f[0], g.f[1], b0, i0); B.botInput(g, g.f[1], g.f[0], b1, i1); S.step(g, i0, i1); }
        AU.step(g);
        if (frame % 60 === 0) lv.push(Array.from(AU.fightLayers, x => +x.toFixed(2)).join('/'));
        frame++;
        const nt = (frame + 1) / 60; if (nt < SECS - 0.05) oc.suspend(nt).then(tick).then(() => oc.resume());
      };
      oc.suspend(1 / 60).then(tick).then(() => oc.resume());
      const buf = await oc.startRendering();
      if (!AU.kit.buf) throw new Error('kit not loaded: ' + AU.kit.err);
      if (terr) throw new Error('tick: ' + terr);
      return { kitShift: AU.kit.shift, sr, ch: [Array.from(buf.getChannelData(0)), Array.from(buf.getChannelData(1))], hits, lv, rounds: round };
    }, [SECS, PID, mode, process.env.MIRROR === '1', +(process.env.SEED || 0)]);
    fs.writeFileSync(path.join(OUT, `fight_${PID}_${mode}.wav`), wav(r.ch, r.sr));
    meta[mode] = { hits: r.hits.length, rounds: r.rounds, errs, kitShift: r.kitShift };
    if (mode === 'mix') { fs.writeFileSync(path.join(OUT, `fight_${PID}_hits.json`), JSON.stringify(r.hits)); meta.layers = r.lv; }
    await pg.close();
  }
  console.log(JSON.stringify(meta));
  await br.close(); srv.close();
})();
