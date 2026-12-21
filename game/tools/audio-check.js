// Audio check (batch A1). Prints PASS/FAIL lines only. Writes WAVs to reports/a1/wav/ for listening and the band check.
// 1 static: per-event audio functions build no nodes (only createBufferSource), no new/array/object literals, no lookups
// 2 render: every recipe renders in Chromium OfflineAudioContext, finite, peak <= 0.89
// 3 live (move sounds off, as shipped; A9: only special/super/defence tells sound, air and throw starts are move sounds): unlock + bot-vs-bot fight with the real sim; events fire, nodes do not grow per event
// 3b A9 live: the same fight on the new-moves sim (SIM2 env = folder with that sim.js + bot.js), every painter, move sounds on;
//    sources must equal the events counted here independently (hits, accents, tells, dash, crouch, land, grab, break, get-up, KO)
// 4 band + loop seam: python (tools/audio-band.py) on the WAVs
'use strict';
const fs = require('fs'), path = require('path'), G = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(G, 'audio.js'), 'utf8');
let fails = 0; const say = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
// ---- 1 static
const HOT = ['play', 'duck', 'onHit', 'step', 'stepMoves', 'panOf', 'painterIndex', 'pause'];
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
// A12: every inline WAV the module loops must hold at least 50 ms of samples (a 0-sample looped WAV spins the media thread forever)
{ const re = /new Audio\('data:audio\/wav;base64,([A-Za-z0-9+/=]+)'\)([^\n]*)/g; let m, n = 0;
  while ((m = re.exec(SRC))) { n++; const b = Buffer.from(m[1], 'base64'); let i = 12, dur = 0, rate = 0;
    while (i + 8 <= b.length) { const id = b.toString('ascii', i, i + 4), sz = b.readUInt32LE(i + 4); if (id === 'fmt ') rate = b.readUInt32LE(i + 16); if (id === 'data') dur = rate ? Math.min(sz, b.length - i - 8) / rate : 0; i += 8 + sz + (sz & 1); }
    const loops = /\.loop\s*=\s*true/.test(m[2]); say(!loops || dur >= 0.05, `static: inline WAV #${n} ${(dur * 1000).toFixed(0)} ms of samples${loops ? ', looped' : ''}`); }
  say(n > 0, `static: ${n} inline WAV(s) checked`); }
// ---- 2-3 in Chromium
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.setContent('<html><body></body></html>');
  await pg.addScriptTag({ path: path.join(G, 'sim.js') }); await pg.addScriptTag({ path: path.join(G, 'bot.js') }); await pg.addScriptTag({ path: path.join(G, 'audio.js') });
  const r = await pg.evaluate(async () => {
    const AU = ShapeAudio, out = { sfx: {}, theme: null };
    // A11: this fight checks the core sounds with the move sounds off; the SIM2 fights check move sounds on (as shipped since A11) and off
    AU.CONFIG.MOVE_SETS = [];
    await AU.unlock();
    const sr = AU.ctx.sampleRate; out.sr = sr;
    const enc = d => Array.from(d);
    for (let e = 0; e < AU.EV_NAMES.length; e++) { const bf = AU.buffers[0][e]; out.sfx['swirl_' + AU.EV_NAMES[e]] = bf ? enc(bf.getChannelData(0)) : null; }
    // A5: every painter's draft set is rendered too (the game plays only CONFIG.LIVE_SETS)
    for (const id of AU.PAINTER_IDS) { if (id === 'swirl') continue; const set = AU.SETS[id]; for (let e = 0; e < 8; e++) out.sfx[id + '_' + AU.EV_NAMES[e]] = enc((await AU.renderSfx(set[e], sr)).getChannelData(0)); }
    // A9: every painter's new-move drafts (ids 11-23)
    for (const id of AU.PAINTER_IDS) { const set = AU.SETS[id]; for (let e = 11; e < AU.EV_NAMES.length; e++) out.sfx[id + '_' + AU.EV_NAMES[e]] = enc((await AU.renderSfx(set[e], sr)).getChannelData(0)); }
    // A18: the theme is baked only when a menu asks for it (startTheme), never by unlock alone
    out.themeAtUnlock = !!AU.theme; AU.startTheme(); await AU.themeDone(); AU.stopTheme();
    out.theme = [enc(AU.theme.getChannelData(0)), enc(AU.theme.getChannelData(1))];
    // live: count sources created during a bot fight; the chain must not grow
    const S = ShapeSim, B = ShapeBot, ctx = AU.ctx; let made = 0; const orig = ctx.createBufferSource.bind(ctx);
    let other = 0; for (const k of ['createGain', 'createOscillator', 'createBiquadFilter', 'createStereoPanner', 'createDynamicsCompressor', 'createWaveShaper']) { const o = ctx[k].bind(ctx); ctx[k] = (...a) => { other++; return o(...a); }; }
    ctx.createBufferSource = () => { made++; return orig(); };
    // two Nocturnes, expert bots, 3 rounds at full sim speed; every hit and tell is one source, no other node is built
    const g = S.makeGame(); let hits = 0, tells = 0, kos = 0; const wasKO = [false, false];
    g.onHit = () => { hits++; };
    AU.attach(g, S, () => 480);
    const i0 = S.makeInput(), i1 = S.makeInput();
    for (let round = 0; round < 3; round++) {
      S.resetRound(g, 0, 0); wasKO[0] = wasKO[1] = false;
      const b0 = B.makeBot(B.PROFILES.expert, B.rng(11 + round)), b1 = B.makeBot(B.PROFILES.average, B.rng(77 + round));
      for (let f = 0; f < 60 * 60 && !g.over; f++) {
        B.botInput(g, g.f[0], g.f[1], b0, i0); B.botInput(g, g.f[1], g.f[0], b1, i1);
        S.step(g, i0, i1);
        for (let k = 0; k < 2; k++) { const a = g.f[k]; if (a.st === S.ST.MOVE && a.mf === 1 && (a.mv === S.MV.SPECIAL || a.mv === S.MV.SUPER || a.mv === S.MV.DEFENCE)) tells++; if (a.st === S.ST.KO && !wasKO[k]) kos++; wasKO[k] = a.st === S.ST.KO; }
        AU.step(g);
      }
    }
    out.live = { hits, tells, kos, made, other };
    return out;
  });
  const okRender = Object.entries(r.sfx).every(([k, d]) => d && d.every(Number.isFinite));
  say(okRender, `render: ${Object.keys(r.sfx).length} buffers finite (7 painters + UI)`);
  const peaks = Object.entries(r.sfx).map(([k, d]) => [k, d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)]);
  say(peaks.every(([, p]) => p <= 0.89), `render: peaks <= 0.89 (max ${Math.max(...peaks.map(q => q[1])).toFixed(2)})`);
  let tp = 0; for (const ch of r.theme) for (const v of ch) if (Math.abs(v) > tp) tp = Math.abs(v);
  say(!r.themeAtUnlock, `theme not baked by unlock alone (A18)`);
  say(r.theme[0].every(Number.isFinite) && tp <= 0.89, `render: theme ${(r.theme[0].length / r.sr).toFixed(2)} s stereo, peak ${tp.toFixed(2)}`);
  // WAVs
  const dir = path.join(G, 'reports', 'a1', 'wav'); fs.mkdirSync(dir, { recursive: true });
  const wav = (chs, sr) => { const n = chs[0].length, c = chs.length, buf = Buffer.alloc(44 + n * c * 2); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * c * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(c, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * c * 2, 28); buf.writeUInt16LE(c * 2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chs[k][i])) * 32767), 44 + (i * c + k) * 2); return buf; };
  for (const [k, d] of Object.entries(r.sfx)) fs.writeFileSync(path.join(dir, `${k.replace(/^swirl_/, 'nocturne_')}.wav`), wav([d], r.sr));
  fs.writeFileSync(path.join(dir, 'menu_theme_loop.wav'), wav(r.theme, r.sr));
  const L = r.live, want = L.hits + L.tells + L.kos;
  say(L.hits > 10, `live: ${L.hits} hits and ${L.tells} tells in 3 bot rounds`);
  say(L.made === want, `live: ${L.made} sources for ${want} events (hits + tells + ${L.kos} KOs, exact)`);
  say(L.other === 0, `live: ${L.other} other nodes built during the fight`);
  for (const on of process.env.SIM2 ? [true, false] : []) {
    const p2 = await b.newPage(); p2.on('pageerror', e => errs.push(String(e)));
    await p2.setContent('<html><body></body></html>');
    await p2.addScriptTag({ path: path.join(process.env.SIM2, 'sim.js') }); await p2.addScriptTag({ path: path.join(process.env.SIM2, 'bot.js') }); await p2.addScriptTag({ path: path.join(G, 'audio.js') });
    const m = await p2.evaluate(async (on) => {
      const AU = ShapeAudio, S = ShapeSim, B = ShapeBot, ST = S.ST, MV = S.MV;
      AU.CONFIG.MOVE_SETS = on ? AU.PAINTER_IDS.slice() : [];
      await AU.unlock(); const ctx = AU.ctx; let made = 0; const orig = ctx.createBufferSource.bind(ctx); ctx.createBufferSource = () => { made++; return orig(); };
      let other = 0; for (const k of ['createGain', 'createOscillator', 'createBiquadFilter', 'createStereoPanner', 'createDynamicsCompressor', 'createWaveShaper']) { const o = ctx[k].bind(ctx); ctx[k] = (...a) => { other++; return o(...a); }; }
      const nul = []; if (on) for (let p = 0; p < 7; p++) for (let e = 0; e < AU.EV_NAMES.length; e++) if (e < 8 || e > 10) { if (!AU.buffers[p][e]) nul.push(p + ':' + e); }
      const c = { hit: 0, acc: 0, tell: 0, dash: 0, crouch: 0, land: 0, grab: 0, brk: 0, getup: 0, ko: 0, toss: 0, air: 0, tell3: 0 };
      const g = S.makeGame(); g.onHit = (gg, att, def, mv, d, blocked) => { c.hit++; if (mv === MV.THROW) c.toss++; if (mv === MV.AIR) c.air++; if (!blocked) { if (att.combo) c.acc++; if (att.motion && (mv === MV.SPECIAL || mv === MV.SUPER)) c.acc++; } };
      AU.attach(g, S, () => 480);
      const i0 = S.makeInput(), i1 = S.makeInput(), pv = [{}, {}];
      // A17: at least 7 rounds (every painter), and more (up to 28) until every move event has happened: bot changes made grabs rarer
      for (let round = 0; round < 28 && (round < 7 || !(c.grab && c.toss && c.getup && c.air && c.dash && c.land && c.crouch && c.ko)); round++) {
        S.resetRound(g, round % 7, (round + 3) % 7);
        for (let k = 0; k < 2; k++) { const a = g.f[k]; pv[k] = { st: a.st, cr: !!a.crouch, ld: !!a.landed, gr: !!a.grab, mv: a.st === ST.MOVE ? a.mv : 0 }; }
        const b0 = B.makeBot(B.PROFILES.expert, B.rng(11 + round)), b1 = B.makeBot(B.PROFILES.average, B.rng(77 + round));
        for (let f = 0; f < 60 * 60 && !g.over; f++) {
          B.botInput(g, g.f[0], g.f[1], b0, i0); B.botInput(g, g.f[1], g.f[0], b1, i1);
          S.step(g, i0, i1);
          for (let k = 0; k < 2; k++) {
            const a = g.f[k], o = g.f[1 - k], q = pv[k];
            if (a.st === ST.MOVE && a.mf === 1 && a.mv !== MV.LIGHT) { c.tell++; if (a.mv === MV.SPECIAL || a.mv === MV.SUPER || a.mv === MV.DEFENCE) c.tell3++; }
            if (a.st === ST.DASH && q.st !== ST.DASH) c.dash++;
            if (a.crouch && !q.cr) c.crouch++;
            if (a.landed && !q.ld) c.land++;
            if (a.grab && !q.gr) c.grab++;
            if (q.st === ST.GRABBED && a.st === ST.HITSTUN) c.brk++;
            else if (k === 0 && a.st === ST.HITSTUN && o.st === ST.HITSTUN && q.st === ST.MOVE && q.mv === MV.THROW && pv[1].st === ST.MOVE && pv[1].mv === MV.THROW) c.brk++;
            if (q.st === ST.DOWN && a.st === ST.IDLE) c.getup++;
            if (a.st === ST.KO && q.st !== ST.KO) c.ko++;
          }
          for (let k = 0; k < 2; k++) { const a = g.f[k]; pv[k] = { st: a.st, cr: !!a.crouch, ld: !!a.landed, gr: !!a.grab, mv: a.st === ST.MOVE ? a.mv : 0 }; }
          AU.step(g);
        }
      }
      return { c, made, other, nul };
    }, on);
    const c = m.c, want = on ? c.hit + c.acc + c.tell + c.dash + c.crouch + c.land + c.grab + c.brk + c.getup + c.ko : c.hit + c.tell3 + c.ko;
    if (!on) { say(c.air > 0 && c.toss > 0, `moves off: ${c.air} air hits and ${c.toss} tosses happened`); say(m.made === want, `moves off (fallback): ${m.made} sources for ${want} events, every hit sounds (air/toss fall back to the light hit)`); say(m.other === 0, `moves off: ${m.other} other nodes`); continue; }
    say(!m.nul.length, `moves: all 7 painters baked the 13 move sounds with MOVE_SETS on${m.nul.length ? ' missing ' + m.nul.join(',') : ''}`);
    say(c.dash > 0 && c.crouch > 0 && c.land > 0 && c.grab > 0 && c.toss > 0 && c.getup > 0 && c.air > 0 && c.ko > 0, `moves live: ${JSON.stringify(c)}`);
    say(m.made === want, `moves on (as shipped since A11): ${m.made} sources for ${want} events`);
    say(m.other === 0, `moves live: ${m.other} other nodes built during the fight`);
  }
  // A14: hooks must never throw before unlock or while the bake is still running (A.buf[p] undefined crashed onHit on an air hit)
  if (process.env.SIM2) {
    const p3 = await b.newPage(); await p3.setContent('<html><body></body></html>');
    await p3.addScriptTag({ path: path.join(process.env.SIM2, 'sim.js') }); await p3.addScriptTag({ path: path.join(G, 'audio.js') });
    const e3 = await p3.evaluate(async () => {
      const AU = ShapeAudio, S = ShapeSim, g = S.makeGame(), errs = []; let calls = 0;
      AU.attach(g, S, () => 480);
      const hitAll = () => { for (let p = 0; p < 7; p++) { S.resetRound(g, p, (p + 1) % 7); for (const k in S.MV) for (const bl of [false, true]) { try { calls++; g.onHit(g, g.f[0], g.f[1], S.MV[k], 1, bl, false, 0); AU.step(g); } catch (e) { errs.push(k + ': ' + e.message); } } } };
      hitAll();
      const bake = AU.unlock(); let ticks = 0;
      while (!AU.ready && ticks < 20000) { hitAll(); ticks++; await new Promise(r => setTimeout(r, 0)); }
      await bake; hitAll();
      return { calls, ticks, errs: errs.slice(0, 3), n: errs.length };
    });
    say(e3.n === 0 && e3.ticks > 0, `hooks before unlock and during the bake: ${e3.calls} onHit calls over ${e3.ticks} bake ticks, ${e3.n} errors${e3.n ? ' ' + e3.errs.join(' | ') : ''}`);
  }
  // A18: a fight that starts during the theme bake holds it at the gate (nothing renders or allocates in the fight); the menu resumes it
  for (const at of ['graph', 'render']) {
    const p4 = await b.newPage(); p4.on('pageerror', e => errs.push(String(e)));
    await p4.setContent('<html><body></body></html>'); await p4.addScriptTag({ path: path.join(G, 'audio.js') });
    const h = await p4.evaluate(async (at) => {
      const AU = ShapeAudio, ctx = () => AU.ctx; let renders = 0;
      const OAC = window.OfflineAudioContext, sr0 = OAC.prototype.startRendering;
      OAC.prototype.startRendering = function () { renders++; return sr0.call(this); };
      await AU.unlock(); const before = renders; AU.startTheme();
      // fight starts while the graph is built (next task) or once the offline render has begun (condition, not the clock)
      if (at === 'render') while (renders === before) await new Promise(r => setTimeout(r, 0));
      AU.stopTheme();
      let steps = 0; while (!AU.themeHeld() && !AU.theme && steps < 100000) { steps++; await new Promise(r => setTimeout(r, 0)); }
      const held = AU.themeHeld() && !AU.theme;
      // still held after the audio clock moves on by a full theme length of render work being possible
      const c0 = ctx().currentTime; while (ctx().currentTime - c0 < 0.5) await new Promise(r => setTimeout(r, 20));
      const stillHeld = AU.themeHeld() && !AU.theme;
      AU.startTheme(); await AU.themeDone();
      return { held, stillHeld, done: !!AU.theme, len: AU.theme && AU.theme.length, renders: renders - before };
    }, at);
    say(h.held && h.stillHeld && h.done && h.renders === 1, `theme gate (fight starts during ${at}): held ${h.held}, still held ${h.stillHeld}, resumed and done ${h.done}, ${h.renders} theme render`);
  }
  say(!errs.length, `page errors: ${errs.length}${errs.length ? ' ' + errs[0] : ''}`);
  await b.close();
  console.log(fails ? `AUDIO CHECK: FAIL ${fails}` : 'AUDIO CHECK: PASS'); process.exitCode = fails ? 1 : 0;
})();
