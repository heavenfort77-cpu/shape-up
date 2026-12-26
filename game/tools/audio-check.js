// Audio check (F2, sampled sounds). Prints PASS/FAIL lines only. Writes WAVs to reports/a1/wav/ for listening.
// Usage: SIM2=<folder with the game's sim.js + bot.js> KITDIR=<folder with audio-kit*.mp3/.json> node tools/audio-check.js
// 1 static: per-event audio functions build no nodes (only createBufferSource), no new/array/object literals, no lookups
// 2 render: UI sounds, the theme and every painter's 26 fight sounds (prepared two painters at a time) are finite, peak <= 0.89
// 3 every move id in the sim (SIM.MV) makes a hit sound, blocked or not
// 4 live: bot fights over every painter, prepared per fight; sources must equal the events counted here independently
//   (hits, accents, tells, dash, crouch, land, grab, break, get-up, KO), and no other node is built
// 5 hooks never throw before unlock, during the bake or before prepare; 6 the theme bake holds while a fight runs
'use strict';
const fs = require('fs'), path = require('path'), G = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(G, 'audio.js'), 'utf8');
let fails = 0; const say = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
// ---- 1 static
const HOT = ['play', 'duck', 'onHit', 'isSpecial', 'step', 'stepMoves', 'stepShouts', 'shout', 'stopShout', 'fightDuck', 'panOf', 'painterIndex', 'pause'];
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
// ---- 2-5 in Chromium, served over http (the kits load with fetch)
const http = require('http'), SIMD = process.env.SIM2, KITDIR = process.env.KITDIR;
if (!SIMD || !KITDIR) { console.log('FAIL usage: SIM2=<sim folder> KITDIR=<kit folder> node tools/audio-check.js'); process.exit(1); }
(async () => {
  const files = { '/sim.js': path.join(SIMD, 'sim.js'), '/bot.js': path.join(SIMD, 'bot.js'), '/audio.js': path.join(G, 'audio.js') };
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<html><body></body></html>'); return; }
    const f = files[u] || (/^\/audio-kit(-[a-z]+)?\.(json|mp3)$/.test(u) ? path.join(KITDIR, u.slice(1)) : null);
    if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200); fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => srv.listen(8776, r));
  const { chromium } = require('playwright');
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const page = async (scripts) => { const pg = await b.newPage(); pg.on('pageerror', e => errs.push(String(e))); await pg.goto('http://localhost:8776/'); for (const f of scripts) await pg.addScriptTag({ url: '/' + f }); return pg; };
  // HITCH2: the sound device is woken at page load by the muted keep-alive; the press turns on that same element (one element, never two)
  { const w = await page(['sim.js', 'bot.js', 'audio.js']);
    const k = await w.evaluate(async () => {
      const seen = [], P = HTMLMediaElement.prototype, pl = P.play; P.play = function () { seen.push([this, this.muted]); return pl.call(this); };
      const AU = ShapeAudio; AU.wakeDevice(); await new Promise(r => setTimeout(r, 300));
      const m = seen[0] && seen[0][0], before = !!m && !m.paused && m.muted && !AU.ctx; AU.unlock(); await new Promise(r => setTimeout(r, 300));
      const after = !!m && !m.paused && !m.muted && m.loop; AU.wakeDevice();
      return { before, after, n: seen.length, one: new Set(seen.map(x => x[0])).size };
    });
    say(k.before && k.after && k.n === 2 && k.one === 1, `sound device woken at load (muted ${k.before}), same element on after the press (${k.after}), ${k.n} plays of ${k.one} element`); await w.close(); }
  const pg = await page(['sim.js', 'bot.js', 'audio.js']);
  const r = await pg.evaluate(async () => {
    const AU = ShapeAudio, S = ShapeSim, B = ShapeBot, ST = S.ST, MV = S.MV, ids = AU.PAINTER_IDS, out = { sfx: {} };
    await AU.unlock();
    const sr = AU.ctx.sampleRate; out.sr = sr; out.kit = !!AU.kit.buf;
    const enc = d => Array.from(d), FE = id => Object.keys(AU.HIT2[id]).map(e => AU.EV[e]);
    for (const e of [AU.EV.UI_MOVE, AU.EV.UI_OK, AU.EV.ROUND]) { const bf = AU.buffers[0][e]; out.sfx['ui_' + AU.EV_NAMES[e]] = bf ? enc(bf.getChannelData(0)) : null; }
    out.missing = [];
    for (let p = 0; p < 7; p += 2) {
      const pair = [ids[p], ids[(p + 1) % 7]]; await AU.preparePainters(pair);
      for (const id of pair) { const q = ids.indexOf(id); for (const e of FE(id)) { const bf = AU.buffers[q][e]; if (!bf) out.missing.push(id + ':' + AU.EV_NAMES[e]); else out.sfx[id + '_' + AU.EV_NAMES[e]] = enc(bf.getChannelData(0)); } }
    }
    // the theme is baked only when a menu asks for it (startTheme), never by unlock alone
    out.themeAtUnlock = !!AU.theme; AU.startTheme(); await AU.themeDone(); AU.stopTheme();
    out.theme = [enc(AU.theme.getChannelData(0)), enc(AU.theme.getChannelData(1))];
    const ctx = AU.ctx; let made = 0, lastSrc = null; const orig = ctx.createBufferSource.bind(ctx); ctx.createBufferSource = () => { made++; lastSrc = orig(); return lastSrc; };
    let other = 0; for (const k of ['createGain', 'createOscillator', 'createBiquadFilter', 'createStereoPanner', 'createDynamicsCompressor', 'createWaveShaper']) { const o = ctx[k].bind(ctx); ctx[k] = (...a) => { other++; return o(...a); }; }
    // 3: every move id sounds on a hit, blocked or not (one source each)
    const g = S.makeGame(); AU.attach(g, S, () => 480); await AU.preparePainters(['swirl', 'dot']); S.resetRound(g, 0, 6);
    out.mvSilent = [];
    for (const k in MV) { if (k === 'NONE') continue; for (const bl of [false, true]) { const m0 = made; g.onHit(g, g.f[0], g.f[1], MV[k], 1, bl, false, 0); if (made === m0) out.mvSilent.push(k + (bl ? ' blocked' : '')); } }
    out.mvN = Object.keys(MV).length - 1;
    // and every move that has a start sound plays it on its first frame (scripted: bots rarely pick some moves, e.g. the rising special)
    out.tellSilent = [];
    for (const k of ['SPECIAL', 'RISE', 'BACK', 'SUPER', 'DEFENCE', 'AIR', 'THROW', 'HEAVY', 'SWEEP']) { if (MV[k] === undefined) continue; S.resetRound(g, 0, 6); const f = g.f[0]; f.st = ST.MOVE; f.mv = MV[k]; f.mf = 1; f.chain = false; const m0 = made; AU.step(g); if (made === m0) out.tellSilent.push(k); }
    // B4 supers: a placed marker plays SUPER_MARK once (from the attacker's kit; Nocturne's too, from her own),
    // a super projectile burst plays SUPER_HIT, a grab super plays no GRAB
    await AU.preparePainters(['grid', 'swirl']);
    { const pg = AU.PAINTER_IDS.indexOf('grid'); S.resetRound(g, pg, 6); AU.step(g); const f = g.f[0]; f.superMark = 5; const m0 = made; AU.step(g); out.markOnce = made - m0; out.markBuf = !!AU.buffers[pg][AU.EV.SUPER_MARK] && lastSrc && lastSrc.buffer === AU.buffers[pg][AU.EV.SUPER_MARK];
      S.resetRound(g, 0, 6); AU.step(g); g.f[0].superMark = 5; const mn = made; AU.step(g); out.markNoc = made - mn; out.markNocBuf = !!AU.buffers[0][AU.EV.SUPER_MARK] && lastSrc && lastSrc.buffer === AU.buffers[0][AU.EV.SUPER_MARK]; S.resetRound(g, pg, 6); AU.step(g); g.f[0].superMark = 5; AU.step(g);
      const m1 = made; AU.step(g); AU.step(g); out.markAgain = made - m1;
      g.onHit(g, g.f[0], g.f[1], MV.SUPER, 1, false, true, 0); out.burst = lastSrc && lastSrc.buffer === AU.buffers[pg][AU.EV.SUPER_HIT];
      S.resetRound(g, 0, 6); AU.step(g); const h = g.f[0]; h.st = ST.MOVE; h.mv = MV.SUPER; h.mf = 9; h.grab = 1; const m2 = made; AU.step(g); out.grabSuper = made - m2;
      S.resetRound(g, 0, 6); AU.step(g); const t = g.f[0]; t.st = ST.MOVE; t.mv = MV.THROW; t.mf = 9; t.grab = 1; const m3 = made; AU.step(g); out.grabThrow = made - m3; }
    // 4: live bot fights, every painter on each side, prepared per fight (the loading card's work), music off (fight-band covers it)
    made = 0; other = 0;
    const c = { mark: 0, hit: 0, acc: 0, tell: 0, dash: 0, crouch: 0, land: 0, grab: 0, brk: 0, getup: 0, ko: 0, toss: 0, air: 0, heavy: 0, low: 0, sweep: 0, rise: 0, back: 0, counter: 0, hv: 0 };
    // MORE1: the second specials and the other two supers sound like the first ones
    const isSp = mv => S.isSpec(mv) && !S.isSuper(mv), isSup = mv => S.isSuper(mv);
    g.onHit = (gg, att, def, mv, d, blocked) => {
      c.hit++; if (mv === MV.THROW) c.toss++; if (mv === MV.AIR) c.air++; if (mv === MV.HEAVY) c.heavy++; if (mv === MV.LOW) c.low++; if (mv === MV.SWEEP) c.sweep++;
      if (!blocked) { if (att.combo) c.acc++; if (att.hv !== undefined ? att.hv && isSp(mv) : att.motion && (isSp(mv) || isSup(mv))) { c.acc++; c.hv++; } }
    };
    AU.attach(g, S, () => 480);
    const i0 = S.makeInput(), i1 = S.makeInput(), pv = [{}, {}];
    let prepMade = 0; const heldMv = [-1, -1];
    for (let round = 0; round < 28 && (round < 7 || !(c.grab && c.toss && c.getup && c.air && c.dash && c.land && c.crouch && c.ko && c.heavy && c.low && c.sweep && c.rise && c.back)); round++) {
      const a = round % 7, bb = (round + 3) % 7; const m0 = made, o0 = other; await AU.preparePainters([ids[a], ids[bb]]); prepMade += made - m0; other = o0; made = m0;
      S.resetRound(g, a, bb);
      for (let k = 0; k < 2; k++) { const f = g.f[k]; pv[k] = { st: f.st, cr: !!f.crouch, ld: !!f.landed, gr: !!f.grab, mk: f.superMark > 0, mv: f.st === ST.MOVE ? f.mv : 0 }; }
      const b0 = B.makeBot(B.PROFILES.expert, B.rng(11 + round)), b1 = B.makeBot(B.PROFILES.average, B.rng(77 + round));
      for (let f = 0; f < 60 * 60 && !g.over; f++) {
        B.botInput(g, g.f[0], g.f[1], b0, i0); B.botInput(g, g.f[1], g.f[0], b1, i1);
        S.step(g, i0, i1);
        for (let k = 0; k < 2; k++) {
          const x = g.f[k], o = g.f[1 - k], q = pv[k];
          // tells: specials (incl. rising and third), super, defence, air and throw starts, heavy and sweep wind-ups unless chained; a counter stance sounds as defence
          // KO1: a super's freeze shows a move's first frame many times; it is one start and must sound once
          const start = x.st === ST.MOVE && x.mf === 1, held = start && heldMv[k] === x.mv; heldMv[k] = start ? x.mv : -1;
          if (start && !held) {
            if (x.mv === MV.RISE) c.rise++; if (x.mv === MV.BACK) { c.back++; if (x.p.back.kind === 'counter') c.counter++; }
            if (isSp(x.mv) || isSup(x.mv) || x.mv === MV.DEFENCE || x.mv === MV.AIR || x.mv === MV.THROW || ((x.mv === MV.HEAVY || x.mv === MV.SWEEP) && !x.chain)) c.tell++;
          }
          if (x.st === ST.DASH && q.st !== ST.DASH) c.dash++;
          if (x.crouch && !q.cr) c.crouch++;
          if (x.landed && !q.ld) c.land++;
          if (x.grab && !q.gr && !isSup(x.mv)) c.grab++;
          if (x.superMark > 0 && !q.mk && AU.buffers[x.p.aud][AU.EV.SUPER_MARK]) c.mark++;
          if (q.st === ST.GRABBED && x.st === ST.HITSTUN) c.brk++;
          else if (k === 0 && x.st === ST.HITSTUN && o.st === ST.HITSTUN && q.st === ST.MOVE && q.mv === MV.THROW && pv[1].st === ST.MOVE && pv[1].mv === MV.THROW) c.brk++;
          if (q.st === ST.DOWN && x.st === ST.IDLE) c.getup++;
          if (x.st === ST.KO && q.st !== ST.KO) c.ko++;
        }
        for (let k = 0; k < 2; k++) { const x = g.f[k]; pv[k] = { st: x.st, cr: !!x.crouch, ld: !!x.landed, gr: !!x.grab, mk: x.superMark > 0, mv: x.st === ST.MOVE ? x.mv : 0 }; }
        AU.step(g);
      }
    }
    out.live = { c, made, other };
    return out;
  });
  say(r.kit, 'core kit loaded');
  say(!r.missing.length, `render: all 7 painters have all their fight sounds (swirl ${Object.keys(r.sfx).filter(k => k.startsWith('swirl_')).length}, dot ${Object.keys(r.sfx).filter(k => k.startsWith('dot_')).length})${r.missing.length ? ' missing ' + r.missing.slice(0, 6).join(',') : ''}`);
  const okRender = Object.entries(r.sfx).every(([k, d]) => d && d.every(Number.isFinite));
  say(okRender, `render: ${Object.keys(r.sfx).length} buffers finite (7 painters + UI)`);
  const peaks = Object.entries(r.sfx).map(([k, d]) => [k, d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)]);
  say(peaks.every(([, p]) => p <= 0.89), `render: peaks <= 0.89 (max ${Math.max(...peaks.map(q => q[1])).toFixed(2)})`);
  let tp = 0; for (const ch of r.theme) for (const v of ch) if (Math.abs(v) > tp) tp = Math.abs(v);
  say(!r.themeAtUnlock, `theme not baked by unlock alone (A18)`);
  say(r.theme[0].every(Number.isFinite) && tp <= 0.89, `render: theme ${(r.theme[0].length / r.sr).toFixed(2)} s stereo, peak ${tp.toFixed(2)}`);
  const dir = path.join(G, 'reports', 'a1', 'wav'); fs.mkdirSync(dir, { recursive: true });
  const wav = (chs, sr) => { const n = chs[0].length, c = chs.length, buf = Buffer.alloc(44 + n * c * 2); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * c * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(c, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * c * 2, 28); buf.writeUInt16LE(c * 2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(chs[k][i] * 32767))), 44 + (i * c + k) * 2); return buf; };
  for (const [k, d] of Object.entries(r.sfx)) fs.writeFileSync(path.join(dir, `${k}.wav`), wav([d], r.sr));
  fs.writeFileSync(path.join(dir, 'menu_theme_loop.wav'), wav(r.theme, r.sr));
  say(r.markOnce === 1 && r.markBuf && r.markNoc === 1 && r.markNocBuf && r.markAgain === 0 && r.burst && r.grabSuper === 0 && r.grabThrow === 1, `B4 supers: marker tell plays once ${r.markOnce}/${r.markAgain} (Quadra's SUPER_MARK ${!!r.markBuf}, Nocturne's ${r.markNoc} ${!!r.markNocBuf}), super burst plays SUPER_HIT ${!!r.burst}, grab super adds no grab sound ${r.grabSuper} (throw grab ${r.grabThrow})`);
  say(!r.tellSilent.length, `every move with a start sound plays it on frame 1${r.tellSilent.length ? ': silent ' + r.tellSilent.join(', ') : ''}`);
  say(!r.mvSilent.length, `every move id (${r.mvN}) makes a hit sound, blocked or not${r.mvSilent.length ? ': silent ' + r.mvSilent.join(', ') : ''}`);
  const L = r.live, c = L.c, want = c.mark + c.hit + c.acc + c.tell + c.dash + c.crouch + c.land + c.grab + c.brk + c.getup + c.ko;
  say(c.dash && c.crouch && c.land && c.grab && c.toss && c.getup && c.air && c.ko && c.heavy && c.low && c.sweep && c.back, `live: every move event the bots make happened (the rising special is checked scripted above) ${JSON.stringify(c)}`);
  say(L.made === want, `live: ${L.made} sources for ${want} events (exact)`);
  say(L.other === 0, `live: ${L.other} other nodes built during the fights`);
  // A14: hooks must never throw before unlock, while the bake is still running or before prepare (A.buf[p] undefined crashed onHit on an air hit)
  {
    const p3 = await page(['sim.js', 'audio.js']);
    const e3 = await p3.evaluate(async () => {
      const AU = ShapeAudio, S = ShapeSim, g = S.makeGame(), errs = []; let calls = 0;
      AU.attach(g, S, () => 480);
      const hitAll = () => { for (let p = 0; p < 7; p++) { S.resetRound(g, p, (p + 1) % 7); for (const k in S.MV) for (const bl of [false, true]) { try { calls++; g.onHit(g, g.f[0], g.f[1], S.MV[k], 1, bl, false, 0); AU.step(g); } catch (e) { errs.push(k + ': ' + e.message); } } } };
      hitAll();
      const bake = AU.unlock(); let ticks = 0;
      while (!AU.ready && ticks < 20000) { hitAll(); ticks++; await new Promise(r => setTimeout(r, 0)); }
      await bake; hitAll(); await AU.preparePainters(['grid', 'wave']); hitAll();
      return { calls, ticks, errs: errs.slice(0, 3), n: errs.length };
    });
    say(e3.n === 0 && e3.ticks > 0, `hooks before unlock and during the bake: ${e3.calls} onHit calls over ${e3.ticks} bake ticks, ${e3.n} errors${e3.n ? ' ' + e3.errs.join(' | ') : ''}`);
  }
  // A18: a fight that starts during the theme bake holds it at the gate (nothing renders or allocates in the fight); the menu resumes it
  for (const at of ['graph', 'render']) {
    const p4 = await page(['audio.js']);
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
  await b.close(); srv.close();
  console.log(fails ? `AUDIO CHECK: FAIL ${fails}` : 'AUDIO CHECK: PASS'); process.exitCode = fails ? 1 : 0;
})();
