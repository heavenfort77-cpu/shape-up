// Shout wiring check. PASS/FAIL lines only. Usage: AUDIO=<patched audio.js> VOICES=<pack dir> node voices-check.js
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
let fails = 0, block = false, block2 = false; const say = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
(async () => {
  const srv = http.createServer((q, r) => {
    if (q.url === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<html></html>'); }
    if (q.url === '/audio.js') { r.writeHead(200); return fs.createReadStream(process.env.AUDIO).pipe(r); }
    const m = /^\/(audio-voices-[a-z]+(-2)?\.(json|mp3))$/.exec(q.url); if (!m || block || (block2 && m[2])) { r.writeHead(404); return r.end(); }
    r.writeHead(200); fs.createReadStream(path.join(process.env.VOICES, m[1])).pipe(r);
  });
  await new Promise(r => srv.listen(8775, r));
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const phase of ['main', 'off', 'blocked', 'no2']) {
    block = phase === 'blocked'; block2 = phase === 'no2'; const pg = await br.newPage(), errs = []; pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto('http://localhost:8775/'); await pg.addScriptTag({ url: '/audio.js' });
    const r = await pg.evaluate(async (phase) => {
      const AU = ShapeAudio, C = AU.CONFIG, ids = AU.PAINTER_IDS, V = AU.voices, out = {};
      C.VOICE_SETS = phase === 'off' ? [] : ids.slice();
      // fast bake: this check needs only the shouts
      C.LIVE_SETS = []; C.MOVE_SETS = []; await AU.unlock(); await AU.preparePainters(['swirl', 'howl']);
      const n = () => V.buf.filter(Boolean).length, wait = s => new Promise(r => setTimeout(r, s * 1000));
      const SIM = { isSpec: m => m === 2 || m === 4 || m >= 10, isSuper: m => m === 4 || m > 14, specOf: (a, m) => (m === 11 ? a.p.back : m === 14 ? a.p.back2 : m === 15 ? a.p.sup1 : null) || { kind: 'proj' }, ST: { IDLE: 0, MOVE: 1, HITSTUN: 2, KO: 3, DASH: 4, GRABBED: 5, DOWN: 6 }, MV: { NONE: 0, LIGHT: 1, SPECIAL: 2, DEFENCE: 3, SUPER: 4, AIR: 5, THROW: 6, HEAVY: 7, LOW: 8, SWEEP: 9, RISE: 10, BACK: 11, SPECIAL2: 12, RISE2: 13, BACK2: 14, SUPER1: 15, SUPER3: 16 }, CONFIG: { HP: 100 }, PAINTERS: ids.map(id => ({ id, back: { kind: id === 'howl' ? 'counter' : 'melee' }, back2: { kind: id === 'howl' ? 'counter' : 'melee' }, sup1: { kind: id === 'howl' ? 'counter' : 'melee' } })) };
      const F = id => ({ st: 0, mv: 0, mf: 0, x: 0, hp: 100, hitDone: 0, p: SIM.PAINTERS[ids.indexOf(id)] });
      const G = (a, b) => { const g = { f: [F(a), F(b)], over: false }; AU.attach(g, SIM); return g; };
      const cur = i => { const s = V.src[i * 2 + V.cur[i]]; return s ? V.buf.flat().indexOf(s.buffer) >= 0 ? V.buf.filter(Boolean).map(b => b.indexOf(s.buffer)).filter(x => x >= 0)[0] : -2 : -1; };
      const idle = (g, i) => { g.f[i].st = 0; g.f[i].mf = 0; g.f[i].hitDone = 0; AU.step(g); };
      const move = (g, i, mv) => { idle(g, i); g.f[i].st = 1; g.f[i].mv = mv; g.f[i].mf = 1; AU.step(g); };
      out.loaded = n(); let g = G('swirl', 'howl');
      move(g, 0, 2); out.sp1 = cur(0); if (phase === 'no2') { move(g, 0, 16); out.su3 = cur(0); } if (phase !== 'main') return out;
      out.more = [12, 13, 14, 15, 16].map(m => { g = G('swirl', 'howl'); move(g, 0, m); return cur(0); }).join();
      out.catch2 = [14, 15].map(m => { g = G('swirl', 'howl'); move(g, 1, m); const q = cur(1); g.f[1].mf = 20; g.f[1].hitDone = 1; AU.step(g); return q + '>' + cur(1); }).join();
      g = G('swirl', 'howl'); move(g, 0, 2);
      const s0 = V.src[V.cur[0]]; AU.step(g); AU.step(g); out.heldOnce = V.src[V.cur[0]] === s0;
      move(g, 0, 10); out.cooldown = V.src[V.cur[0]] === s0; move(g, 0, 4); out.sup = cur(0);
      g = G('swirl', 'howl'); out.attachStops = cur(0); move(g, 0, 10); out.sp2 = cur(0); g = G('swirl', 'howl'); move(g, 0, 11); out.sp3 = cur(0);
      move(g, 0, 1); g = G('swirl', 'howl'); move(g, 0, 1); out.light = cur(0);
      move(g, 1, 11); out.counterStance = cur(1); g.f[1].mf = 20; AU.step(g); g.f[1].hitDone = 1; AU.step(g); out.counterCatch = cur(1);
      move(g, 0, 2); g.f[0].st = 2; g.f[0].mf = 9; AU.step(g); out.hitCuts = cur(0); out.otherKeeps = cur(1);
      g.f[0].st = 3; AU.step(g); out.koCuts = cur(1);
      g = G('swirl', 'howl'); move(g, 0, 4); g.over = true; AU.step(g); out.overCuts = cur(0);
      await AU.preparePainters(['howl', 'howl']); out.released = n(); g = G('howl', 'howl'); move(g, 1, 2); out.mirror = V.src[2 + V.cur[1]].playbackRate.value;
      const c0 = performance.now(); g = G('howl', 'howl'); for (let k = 0; k < 400; k++) { move(g, k % 2, 4); } out.spam = V.src.filter(Boolean).length; out.ms = (performance.now() - c0) / 800;
      out.dull = []; for (let k = 0; k < 14; k++) { const two = [k % 7, (k + 3) % 7]; await AU.preparePainters(two.map(i => ids[i])); if (k < 7) for (const i of two) for (let c = 0; c < 9; c++) { const b = V.buf[i] && V.buf[i][c]; let m = 0; if (b) for (const x of b.getChannelData(0)) if (Math.abs(x) > m) m = Math.abs(x); if (m < 0.2 || m > 0.95) out.dull.push(ids[i] + ' clip ' + c + (b ? ' peak ' + m.toFixed(2) : ' missing')); } } out.flat = n();
      let fr = 0, pk = 0; for (const p of V.buf) if (p) for (const b of p) { fr++; const d = b.getChannelData(0); let m = 0; for (const x of d) if (Math.abs(x) > m) m = Math.abs(x); if (m > pk) pk = m; } out.clips = fr; out.peak = pk;
      return out;
    }, phase);
    if (phase === 'main') {
      say(r.loaded === 2, 'only the two fighters are loaded: ' + r.loaded);
      say(r.sp1 === 0 && r.sp2 === 1 && r.sp3 === 2 && r.sup === 3, 'special, rising, third, super play clips 0 1 2 3: ' + [r.sp1, r.sp2, r.sp3, r.sup]);
      say(r.more === '4,5,6,7,8', 'the second specials and the level 1 and 3 supers play clips 4 to 8: ' + r.more); say(r.catch2 === '-1>6,-1>7', 'Swallowed Echo and Silent Scream are silent in their stance and shout on the catch: ' + r.catch2);
      say(r.heldOnce, 'a frozen first frame (hitstop) shouts once'); say(r.cooldown, 'a second special inside the cooldown is silent'); say(r.light === -1, 'light attack is silent');
      say(r.counterStance === -1 && r.counterCatch === 2, 'Scream Counter is silent in its stance and shouts on the catch'); say(r.hitCuts === -1 && r.otherKeeps === 2, 'being hit cuts only that fighter');
      say(r.koCuts === -1, 'KO cuts both'); say(r.overCuts === -1, 'round end cuts'); say(r.attachStops === -1, 'a new match cuts');
      say(r.released === 1 && r.flat === 2, 'other painters are released: ' + [r.released, r.flat]); say(Math.abs(r.mirror - 0.96) < 1e-3, 'mirror match side 2 rate ' + r.mirror.toFixed(2));
      say(r.spam <= 2, '400 supers in a row leave at most one shout per fighter: ' + r.spam); say(r.ms < 0.5, 'step cost ms ' + r.ms.toFixed(3)); say(r.clips === 18 && r.peak > 0.2 && r.peak < 0.8, 'decoded clips ' + r.clips + ' peak ' + r.peak.toFixed(2));
      say(!r.dull.length, 'all 7 painters: 9 shouts each, none missing or silent ' + [...new Set(r.dull)].join(', '));
    } else if (phase === 'no2') say(r.loaded === 2 && r.sp1 === 0 && r.su3 === 0, 'without the second file the first four still shout: ' + [r.loaded, r.sp1, r.su3]);
    else say(r.loaded === 0 && r.sp1 === -1, phase + ': no shouts, no error');
    say(errs.length === 0, phase + ' page errors ' + errs.join(' | ')); await pg.close();
  }
  await br.close(); srv.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
