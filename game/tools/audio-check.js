// Audio check (batch A1). Prints PASS/FAIL lines only. Writes WAVs to reports/a1/wav/ for listening and the band check.
// 1 static: per-event audio functions build no nodes (only createBufferSource), no new/array/object literals, no lookups
// 2 render: every recipe renders in Chromium OfflineAudioContext, finite, peak <= 0.89
// 3 live: unlock + bot-vs-bot fight with the real sim; events fire, nodes do not grow per event
// 4 band + loop seam: python (tools/audio-band.py) on the WAVs
'use strict';
const fs = require('fs'), path = require('path'), G = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(G, 'audio.js'), 'utf8');
let fails = 0; const say = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
// ---- 1 static
const HOT = ['play', 'duck', 'onHit', 'step', 'panOf', 'painterIndex', 'pause'];
const BAD = [[/\bnew\s+\w/, 'new object'], [/=\s*\[\s*\]|\(\s*\[|\[\s*\.\.\./, 'array literal'], [/[=(,]\s*\{\s*[\w'"]+\s*:/, 'object literal'], [/\.(map|filter|reduce|forEach|sort|slice|concat|splice|indexOf|find)\(/, 'array chain/lookup'], [/querySelector|getElementById/, 'name lookup'], [/\.push\(/, 'push'], [/\.create(?!BufferSource)\w+\(/, 'node creation']];
let sbad = 0;
for (const name of HOT) {
  const m = SRC.match(new RegExp('function ' + name + '\\s*\\([^)]*\\)\\s*\\{'));
  if (!m) { say(false, `static ${name}: not found`); continue; }
  let i = m.index + m[0].length, d = 1; const st = i;
  while (d && i < SRC.length) { if (SRC[i] === '{') d++; else if (SRC[i] === '}') d--; i++; }
  for (const line of SRC.slice(st, i - 1).split('\n')) { if (/^\s*\/\//.test(line)) continue; for (const [re, why] of BAD) if (re.test(line)) { say(false, `static ${name}: ${why}: ${line.trim()}`); sbad++; } }
}
if (!sbad) say(true, `static: ${HOT.length} per-event functions clean`);
// ---- 2-3 in Chromium
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.setContent('<html><body></body></html>');
  await pg.addScriptTag({ path: path.join(G, 'sim.js') }); await pg.addScriptTag({ path: path.join(G, 'bot.js') }); await pg.addScriptTag({ path: path.join(G, 'audio.js') });
  const r = await pg.evaluate(async () => {
    const AU = ShapeAudio, out = { sfx: {}, theme: null };
    await AU.unlock();
    const sr = AU.ctx.sampleRate; out.sr = sr;
    const enc = d => Array.from(d);
    for (let e = 0; e < AU.EV_NAMES.length; e++) { const bf = AU.buffers[0][e]; out.sfx['swirl_' + AU.EV_NAMES[e]] = bf ? enc(bf.getChannelData(0)) : null; }
    // A5: every painter's draft set is rendered too (the game plays only CONFIG.LIVE_SETS)
    for (const id of AU.PAINTER_IDS) { if (id === 'swirl') continue; const set = AU.SETS[id]; for (let e = 0; e < 8; e++) out.sfx[id + '_' + AU.EV_NAMES[e]] = enc((await AU.renderSfx(set[e], sr)).getChannelData(0)); }
    out.theme = [enc(AU.theme.getChannelData(0)), enc(AU.theme.getChannelData(1))];
    // live: count sources created during a bot fight; the chain must not grow
    const S = ShapeSim, B = ShapeBot, ctx = AU.ctx; let made = 0; const orig = ctx.createBufferSource.bind(ctx);
    let other = 0; for (const k of ['createGain', 'createOscillator', 'createBiquadFilter', 'createStereoPanner', 'createDynamicsCompressor', 'createWaveShaper']) { const o = ctx[k].bind(ctx); ctx[k] = (...a) => { other++; return o(...a); }; }
    ctx.createBufferSource = () => { made++; return orig(); };
    // two Nocturnes, expert bots, 3 rounds at full sim speed; every hit and tell is one source, no other node is built
    const g = S.makeGame(); let hits = 0, tells = 0;
    g.onHit = () => { hits++; };
    AU.attach(g, S, () => 480);
    const i0 = S.makeInput(), i1 = S.makeInput();
    for (let round = 0; round < 3; round++) {
      S.resetRound(g, 0, 0);
      const b0 = B.makeBot(B.PROFILES.expert, B.rng(11 + round)), b1 = B.makeBot(B.PROFILES.average, B.rng(77 + round));
      for (let f = 0; f < 60 * 60 && !g.over; f++) {
        B.botInput(g, g.f[0], g.f[1], b0, i0); B.botInput(g, g.f[1], g.f[0], b1, i1);
        S.step(g, i0, i1);
        for (let k = 0; k < 2; k++) { const a = g.f[k]; if (a.st === S.ST.MOVE && a.mf === 1 && a.mv !== S.MV.LIGHT) tells++; }
        AU.step(g);
      }
    }
    out.live = { hits, tells, made, other };
    return out;
  });
  const okRender = Object.entries(r.sfx).every(([k, d]) => d && d.every(Number.isFinite));
  say(okRender, `render: ${Object.keys(r.sfx).length} buffers finite (7 painters + UI)`);
  const peaks = Object.entries(r.sfx).map(([k, d]) => [k, d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)]);
  say(peaks.every(([, p]) => p <= 0.89), `render: peaks <= 0.89 (max ${Math.max(...peaks.map(q => q[1])).toFixed(2)})`);
  let tp = 0; for (const ch of r.theme) for (const v of ch) if (Math.abs(v) > tp) tp = Math.abs(v);
  say(r.theme[0].every(Number.isFinite) && tp <= 0.89, `render: theme ${(r.theme[0].length / r.sr).toFixed(2)} s stereo, peak ${tp.toFixed(2)}`);
  // WAVs
  const dir = path.join(G, 'reports', 'a1', 'wav'); fs.mkdirSync(dir, { recursive: true });
  const wav = (chs, sr) => { const n = chs[0].length, c = chs.length, buf = Buffer.alloc(44 + n * c * 2); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * c * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(c, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * c * 2, 28); buf.writeUInt16LE(c * 2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chs[k][i])) * 32767), 44 + (i * c + k) * 2); return buf; };
  for (const [k, d] of Object.entries(r.sfx)) fs.writeFileSync(path.join(dir, `${k.replace(/^swirl_/, 'nocturne_')}.wav`), wav([d], r.sr));
  fs.writeFileSync(path.join(dir, 'menu_theme_loop.wav'), wav(r.theme, r.sr));
  const L = r.live, want = L.hits + L.tells;
  say(L.hits > 10, `live: ${L.hits} hits and ${L.tells} tells in 3 bot rounds`);
  say(L.made >= want && L.made <= want + L.hits, `live: ${L.made} sources for ${want} events (+ KOs)`);
  say(L.other === 0, `live: ${L.other} other nodes built during the fight`);
  say(!errs.length, `page errors: ${errs.length}${errs.length ? ' ' + errs[0] : ''}`);
  await b.close();
  console.log(fails ? `AUDIO CHECK: FAIL ${fails}` : 'AUDIO CHECK: PASS'); process.exitCode = fails ? 1 : 0;
})();
