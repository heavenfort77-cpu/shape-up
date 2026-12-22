// End-scene audio check. PASS/FAIL lines only. Usage: AUDIO=<audio.js> KITDIR=<kits> NARDIR=<dir with audio-narrator-ending.*> node ending-audio-check.js
// 1 prepareEnding renders the winner's arrangement with NAME on beat 36 of its own track, with no long tasks (>= 50 ms) on the page
// 2 startEnding plays it from 0 on the music bus; narrator lines go to the effects bus
// 3 a line (E1) dips the music to LEVEL x ENDING_DIP and it comes back after the words
// 4 NAME plays the winner's name (n_<id>) with the name dip; ENDING and HOLD start nothing
// 5 skipEnding: music and voice silent within OPENING_STOP + 20 ms, every source stopped
// 6 stopEnding lets the arranged buffer go (memory); a second ending in the same page works
// 7 late render: startEnding before prepareEnding finishes joins at the elapsed offset
// 8 defeat: renderDefeat makes a 2.4 s and a 3.8 s sting; startDefeat(true) + D1 dips under d_lose; skipDefeat stops music and voice
// 9 a narrator file that fails to load: no throw, music still plays, cues do nothing
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
let fails = 0, narFail = false; const say = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
(async () => {
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<html></html>'); return; }
    if (u === '/audio.js') { r.writeHead(200); fs.createReadStream(process.env.AUDIO).pipe(r); return; }
    let f = null;
    if (/^\/audio-kit(-[a-z]+)?\.(json|mp3)$/.test(u)) f = path.join(process.env.KITDIR, u.slice(1));
    if (/^\/audio-narrator-ending\.(json|mp3)$/.test(u) && !narFail) f = path.join(process.env.NARDIR, u.slice(1));
    if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200); fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => srv.listen(8780, r));
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async () => {
    const pg = await br.newPage(); await pg.goto('http://localhost:8780/');
    await pg.evaluate(() => {
      const L = window.__op = { con: [], st: [], sp: [] }, c0 = AudioNode.prototype.connect, s0 = AudioBufferSourceNode.prototype.start, p0 = AudioBufferSourceNode.prototype.stop;
      AudioNode.prototype.connect = function (d, ...a) { if (!(this.context instanceof OfflineAudioContext)) L.con.push([this, d]); return c0.call(this, d, ...a); };
      AudioBufferSourceNode.prototype.start = function (w, off, ...a) { if (!(this.context instanceof OfflineAudioContext)) L.st.push({ n: this, w, off: off || 0, t: this.context.currentTime }); return s0.call(this, w, off, ...a); };
      AudioBufferSourceNode.prototype.stop = function (w) { if (!(this.context instanceof OfflineAudioContext)) L.sp.push({ n: this, w, t: this.context.currentTime }); return p0.call(this, w); };
    });
    await pg.addScriptTag({ url: '/audio.js' });
    await pg.evaluate(async () => { ShapeAudio.CONFIG.END_SCENES = true; ShapeAudio.unlock(); await ShapeAudio.ctx.resume(); await ShapeAudio.themeDone && 0; await ShapeAudio.preloadKit(); });
    return pg;
  };
  let pg = await open();
  const r = await pg.evaluate(async () => {
    const AU = ShapeAudio, C = AU.CONFIG, EN = AU.ending, L = window.__op, out = {}, wait = ms => new Promise(f => setTimeout(f, ms)), dest = n => L.con.filter(x => x[0] === n).map(x => x[1]);
    while (!AU.ready) await wait(100);
    const lt = []; const ob = new PerformanceObserver(l => l.getEntries().forEach(e => lt.push(e.duration))); ob.observe({ entryTypes: ['longtask'] });
    await AU.preparePainters(['grid']); const t0 = performance.now(); out.ok = await AU.prepareEnding('grid', 36); out.ms = performance.now() - t0; await AU.preloadNarrator2(); await wait(60); ob.disconnect();
    out.long = lt.length ? Math.max(...lt) : 0; out.len = EN.buf ? EN.buf.duration : 0; out.name = EN.name; out.lines = EN.voice ? Object.keys(EN.voice).length : 0;
    out.start = AU.startEnding(); const s0 = L.st.find(s => s.n === EN.src); out.off0 = s0 ? s0.off : -1;
    const music = dest(EN.gain)[0], sfx = dest(EN.vgain)[0]; out.bus = !!music && music !== sfx;
    AU.endingCue('E1'); out.vTo = dest(EN.vsrc)[0] === EN.vgain; await wait(400); out.dip = EN.gain.gain.value;
    await wait((EN.words.e_over - 0.4) * 1000 + 700); out.back = EN.gain.gain.value;
    const n0 = L.st.length; AU.endingCue('ENDING'); AU.endingCue('HOLD'); out.unknown = L.st.length - n0;
    AU.endingCue('NAME'); out.nameBuf = EN.vsrc && EN.vsrc.buffer === EN.voice.n_grid; await wait(300); out.ndip = EN.gain.gain.value;
    const live = [EN.src, EN.vsrc]; const ts = AU.ctx.currentTime; AU.skipEnding(); await wait((C.OPENING_STOP + 0.02) * 1000 + 30);
    out.skipG = [EN.gain.gain.value, EN.vgain.gain.value]; out.stopped = live.every(n => L.sp.some(s => s.n === n && s.w <= ts + C.OPENING_STOP + 0.02)) && !EN.src && !EN.vsrc;
    AU.stopEnding(); out.freed = EN.buf === null;
    // 7: late render (a second ending in the same page)
    const p = AU.prepareEnding('grid', 36); const tl = AU.ctx.currentTime; AU.startEnding(); out.early = !!EN.src; await p;
    const s2 = L.st.find(s => s.n === EN.src); out.lateOff = s2 ? s2.off : -1; out.lateEl = s2 ? s2.t - tl : -1; AU.stopEnding();
    // 8: defeat
    await AU.renderDefeat(); out.dlen = [EN.lose.duration, EN.over.duration];
    out.dstart = AU.startDefeat(true); AU.endingCue('D1'); out.dvoice = EN.vsrc && EN.vsrc.buffer === EN.voice.d_lose; await wait(400); out.ddip = EN.gain.gain.value;
    const dl = [EN.dsrc, EN.vsrc]; const td = AU.ctx.currentTime; AU.skipDefeat(); await wait((C.OPENING_STOP + 0.02) * 1000 + 30);
    out.dskip = [EN.gain.gain.value, EN.vgain.gain.value]; out.dstopped = dl.every(n => L.sp.some(s => s.n === n && s.w <= td + C.OPENING_STOP + 0.02));
    out.cfg = { LEVEL: C.ENDING_LEVEL, DIP: C.ENDING_DIP, NDIP: C.ENDING_NAME_DIP, DLV: C.DEFEAT_LEVEL };
    return out;
  });
  const c = r.cfg, z = v => v < 0.01;
  say(r.ok && Math.abs(r.name - 36 * 60 / 152) < 0.01 && r.len > r.name + 5 && r.long < 50, `1 prepare grid: ${r.ms.toFixed(0)} ms, NAME at ${r.name.toFixed(2)} s, length ${r.len.toFixed(2)} s, longest task ${r.long.toFixed(0)} ms, narrator lines ${r.lines}`);
  say(r.start && r.off0 === 0 && r.bus && r.vTo, `2 start offset ${r.off0}, music bus ${r.bus}, line to narrator gain ${r.vTo}`);
  say(Math.abs(r.dip - c.LEVEL * c.DIP) < 0.03 && Math.abs(r.back - c.LEVEL) < 0.05, `3 E1 dip ${r.dip.toFixed(3)} (want ${(c.LEVEL * c.DIP).toFixed(3)}), back ${r.back.toFixed(3)}`);
  say(r.unknown === 0 && r.nameBuf && Math.abs(r.ndip - c.LEVEL * c.NDIP) < 0.03, `4 ENDING/HOLD start ${r.unknown}; NAME plays n_grid ${r.nameBuf}, dip ${r.ndip.toFixed(3)}`);
  say(r.skipG.every(z) && r.stopped, `5 skip: gains ${r.skipG.map(v => v.toFixed(3))}, sources stopped ${r.stopped}`);
  say(r.freed, `6 stopEnding frees the buffer ${r.freed}`);
  say(!r.early && r.lateOff > 0.5 && Math.abs(r.lateOff - r.lateEl) < 0.1, `7 late render: not early ${!r.early}, offset ${r.lateOff.toFixed(2)} vs elapsed ${r.lateEl.toFixed(2)}`);
  say(Math.abs(r.dlen[0] - 2.4) < 0.01 && Math.abs(r.dlen[1] - 3.8) < 0.01 && r.dstart && r.dvoice && Math.abs(r.ddip - c.DLV * c.DIP) < 0.03 && r.dskip.every(z) && r.dstopped,
    `8 defeat ${r.dlen.map(v => v.toFixed(2))} s; game over + D1 voice ${r.dvoice}, dip ${r.ddip.toFixed(3)} (want ${(c.DLV * c.DIP).toFixed(3)}); skip gains ${r.dskip.map(v => v.toFixed(3))}, stopped ${r.dstopped}`);
  await pg.close();
  narFail = true; pg = await open();
  const b = await pg.evaluate(async () => {
    const AU = ShapeAudio, EN = AU.ending; while (!AU.ready) await new Promise(f => setTimeout(f, 100));
    try { await AU.preparePainters(['dot']); await AU.prepareEnding('dot', 36); const v = await AU.preloadNarrator2(); const s = AU.startEnding(); AU.endingCue('E1'); AU.endingCue('NAME'); const vs = !!EN.vsrc; AU.stopEnding(); return { v, s, vs, err: '' }; }
    catch (e) { return { err: String(e) }; }
  });
  say(!b.err && b.v === false && b.s === true && !b.vs, `9 narrator missing: loaded ${b.v}, music starts ${b.s}, no voice ${!b.vs}, error '${b.err}'`);
  await br.close(); srv.close(); console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
