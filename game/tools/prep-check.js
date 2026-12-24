// F2 per-fight loading check. PASS/FAIL lines only. Usage: AUDIO=<audio.js> KITDIR=<kit dir> node prep-check.js
// 1 prepare([a, b]) leaves only a and b prepared, their painter kits only, their sampled sounds in place, startFight(a) works
// 2 a painter has fight sounds only while prepared: none before any prepare, none again after release (memory)
// 3 memory flat: decoded kit frames after 7 and after 14 fights in the same page are equal
// 4 a painter kit that fails to load: no throw, its sounds render from the core kit's layers (all 26 events present), its music does not start
// 5 startFight before prepare: the music starts when prepare finishes
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const KITDIR = process.env.KITDIR; let fails = 0; const say = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
(async () => {
  const BLOCK = 'audio-kit-howl.mp3';
  const srv = http.createServer((q, r) => {
    if (q.url === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<html></html>'); return; }
    if (q.url === '/audio.js') { r.writeHead(200); fs.createReadStream(process.env.AUDIO).pipe(r); return; }
    const m = /^\/(audio-kit(-[a-z]+)?\.(json|mp3))(\?.*)?$/.exec(q.url);
    if (!m || (q.url.indexOf('blockhowl') < 0 && false)) { r.writeHead(404); r.end(); return; }
    if (m[1] === BLOCK && global.blockHowl) { r.writeHead(404); r.end(); return; }
    r.writeHead(200); fs.createReadStream(path.join(KITDIR, m[1])).pipe(r);
  });
  await new Promise(r => srv.listen(8774, r));
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const phase of ['main', 'blocked']) {
    global.blockHowl = phase === 'blocked';
    const pg = await br.newPage(); await pg.goto('http://localhost:8774/'); await pg.addScriptTag({ url: '/audio.js' });
    const r = await pg.evaluate(async (phase) => {
      const AU = ShapeAudio, C = AU.CONFIG, ids = AU.PAINTER_IDS, out = { log: [] };
      await AU.unlock(new OfflineAudioContext(2, 48000 * 600, 48000));
      // each painter owns its own fight-sound set (the B4 placement tell SUPER_MARK only for the set-down supers); released painters must hold none of any set
      const own = p => Object.keys(AU.HIT2[ids[p]]).map(e => AU.EV[e]), all = [...new Set(ids.flatMap((_, p) => own(p)))];
      const NEp = p => own(p).length, NE = NEp(0);
      const has = (p, list) => (list || own(p)).filter(e => AU.buffers[p][e]).length;
      out.before = ids.map((_, p) => has(p, all));
      const frames = () => { let n = 0; for (const id in AU.kit.pk) for (const k in AU.kit.pk[id]) n += AU.kit.pk[id][k].length; return n; };
      if (phase === 'blocked') {
        await AU.preparePainters(['howl', 'swirl']); const p = ids.indexOf('howl');
        let loud = 0; for (const e of own(p)) { const d = AU.buffers[p][e] && AU.buffers[p][e].getChannelData(0); let m = 0; if (d) for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > m) m = Math.abs(d[i]); if (m > 0.01) loud++; }
        out.blockedHas = has(p); out.blockedLoud = loud; out.ne = NEp(p); out.blockedStart = AU.startFight('howl'); AU.stopFight();
        out.swirlOk = has(0) === NE;
        return out;
      }
      // 5: start before prepare
      out.earlyStart = AU.startFight('grid'); await AU.preparePainters(['grid', 'dot']); out.lateOn = AU.fightOn; AU.stopFight();
      const pairs = [], mem = [];
      for (let i = 0; i < 14; i++) pairs.push([ids[i % 7], ids[(i * 3 + 1) % 7]]);
      out.bad = [];
      for (let i = 0; i < 14; i++) {
        const [a, b] = pairs[i]; await AU.preparePainters([a, b]);
        const prep = AU.prepared().sort().join(','), want = [...new Set([a, b])].sort().join(',');
        if (prep !== want) out.bad.push(`fight ${i}: prepared ${prep}, want ${want}`);
        const pk = Object.keys(AU.kit.pk).sort().join(','), wpk = [...new Set([a, b])].filter(x => x !== 'swirl').sort().join(',');
        if (pk !== wpk) out.bad.push(`fight ${i}: kits ${pk}, want ${wpk}`);
        for (let p = 0; p < 7; p++) {
          const on = ids[p] === a || ids[p] === b, n = on ? has(p) : has(p, all);
          if (on ? n !== NEp(p) : n !== 0) out.bad.push(`fight ${i}: ${ids[p]} has ${n} of ${NEp(p)} fight sounds while ${on ? 'prepared' : 'released'}`);
        }
        if (!AU.startFight(a)) out.bad.push(`fight ${i}: startFight(${a}) false`); AU.stopFight();
        mem.push(frames());
      }
      out.mem = mem; out.ne = ids.map((_, p) => NEp(p)).join('/'); return out;
    }, phase);
    if (phase === 'main') {
      say(r.earlyStart === false && r.lateOn === true, `startFight before prepare starts the music when prepare finishes (early ${r.earlyStart}, then on ${r.lateOn})`);
      say(r.before.every(n => n === 0), `before any prepare: no painter holds fight sounds (${r.before.join(',')})`);
      say(r.bad.length === 0, `14 fights: only the two fighters prepared, their kits only, all ${r.ne} fight sounds while prepared and none after release${r.bad.length ? ': ' + r.bad.slice(0, 4).join('; ') : ''}`);
      say(r.mem[6] === r.mem[13], `memory flat: painter-kit frames after fight 7 = ${r.mem[6]}, after fight 14 = ${r.mem[13]} (same pair)`);
    } else {
      say(r.blockedHas === r.ne && r.blockedLoud === r.ne && r.blockedStart === false && r.swirlOk, `failed painter kit: ${r.blockedHas} of ${r.ne} sounds from the core kit (${r.blockedLoud} audible), music not started ${r.blockedStart === false}, the other fighter still prepared ${r.swirlOk}`);
    }
    await pg.close();
  }
  await br.close(); srv.close();
  console.log('PREP CHECK: ' + (fails ? 'FAIL ' + fails : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
