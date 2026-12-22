// Opening audio check. PASS/FAIL lines only. Usage: AUDIO=<audio.js> OPDIR=<dir with audio-opening.mp3> NARDIR=<dir with audio-narrator.*> node opening-check.js
// 1 preload: the cue and all four narrator lines decode; each line's word end is found (OP.words) inside the clip
// 2 start: the cue starts at offset 0 on the music bus; the narrator goes to the effects bus
// 3 a line dips the music to LEVEL x DIP while the words play, and the music comes back after the words (not after the clip's tail)
// 4 CUT brings the music back to full at once, even during a line; unknown cue names do nothing
// 5 skip: cue and narrator reach silence within OPENING_STOP + 20 ms and every started source is stopped
// 6 mute modes: MUSIC mode silences the narrator bus, FX mode silences the cue bus, OFF both
// 7 a new start in the same page plays from 0 with one live cue source
// 8 late arrival: a cue that arrives 1.5 s after startOpening starts at the elapsed offset
// 9 a cue that fails to load: no throw, startOpening still answers, cues and skip do nothing harmful
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
let fails = 0; const say = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
(async () => {
  let mode = 'main';
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<html></html>'); return; }
    if (u === '/audio.js') { r.writeHead(200); fs.createReadStream(process.env.AUDIO).pipe(r); return; }
    if (u === '/audio-opening.mp3') {
      if (mode === 'fail') { r.writeHead(404); r.end(); return; }
      const send = () => { r.writeHead(200); fs.createReadStream(path.join(process.env.OPDIR, 'audio-opening.mp3')).pipe(r); };
      if (mode === 'late') setTimeout(send, 1500); else send(); return;
    }
    if (u === '/audio-narrator.mp3' || u === '/audio-narrator.json') { r.writeHead(200); fs.createReadStream(path.join(process.env.NARDIR, u.slice(1))).pipe(r); return; }
    r.writeHead(404); r.end();
  });
  await new Promise(r => srv.listen(8776, r));
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async () => {
    const pg = await br.newPage(); await pg.goto('http://localhost:8776/');
    // record connections, starts and stops (test-only wrappers, installed before audio.js loads)
    await pg.evaluate(() => {
      const L = window.__op = { con: [], st: [], sp: [] }, c0 = AudioNode.prototype.connect, s0 = AudioBufferSourceNode.prototype.start, p0 = AudioBufferSourceNode.prototype.stop;
      AudioNode.prototype.connect = function (d, ...a) { L.con.push([this, d]); return c0.call(this, d, ...a); };
      AudioBufferSourceNode.prototype.start = function (w, off, ...a) { L.st.push({ n: this, w, off: off || 0, t: this.context.currentTime }); return s0.call(this, w, off, ...a); };
      AudioBufferSourceNode.prototype.stop = function (w) { L.sp.push({ n: this, w, t: this.context.currentTime }); return p0.call(this, w); };
    });
    await pg.addScriptTag({ url: '/audio.js' });
    return pg;
  };
  // ---- main page
  let pg = await open();
  const r = await pg.evaluate(async () => {
    const AU = ShapeAudio, C = AU.CONFIG, OP = AU.opening, L = window.__op, out = {}, wait = ms => new Promise(f => setTimeout(f, ms));
    AU.unlock(); await AU.ctx.resume(); await AU.preloadOpening();
    out.buf = OP.buf ? OP.buf.duration : 0; out.lines = OP.voice ? Object.keys(OP.voice).sort().join(',') : '';
    out.words = OP.voice ? Object.keys(OP.voice).map(k => [k, OP.words[k], OP.voice[k].duration]) : [];
    const dest = n => L.con.filter(x => x[0] === n).map(x => x[1]);
    out.ok = AU.startOpening(); const cueSrc = OP.src, st0 = L.st.find(s => s.n === cueSrc);
    out.off0 = st0 ? st0.off : -1;
    const music = dest(OP.gain)[0], sfx = dest(OP.vgain)[0];
    out.musicBus = !!music && music !== sfx; out.vsrcTo = null;
    // 3: a line dips the music; it comes back after the words
    AU.openingCue('OP_FRAME'); out.vTo = dest(OP.vsrc)[0] === OP.vgain;
    await wait(400); out.dip = OP.gain.gain.value;
    const wEnd = OP.words.op_frame; await wait((wEnd - 0.4) * 1000 + 700); out.back = OP.gain.gain.value;
    // 4: CUT during a line; unknown names ignored
    const nSt = L.st.length; AU.openingCue('MUSIC'); AU.openingCue('TITLE'); AU.openingCue('NOPE'); out.unknownStarts = L.st.length - nSt;
    AU.openingCue('OP_LAST'); await wait(400); out.dip2 = OP.gain.gain.value; AU.openingCue('CUT'); await wait(120); out.cut = OP.gain.gain.value;
    // 6: mute modes (the bus gains follow setMode with a 20 ms time constant)
    const modes = {}; for (let k = 0; k < 4; k++) { const m = AU.cycleMode(); await wait(150); modes[m] = [music.gain.value, sfx.gain.value]; }
    out.modes = modes;
    // 5: skip
    const live = L.st.filter(s => s.n === OP.src || s.n === OP.vsrc).map(s => s.n);
    const tSkip = AU.ctx.currentTime; AU.skipOpening(); await wait((C.OPENING_STOP + 0.02) * 1000 + 30);
    out.skipG = [OP.gain.gain.value, OP.vgain.gain.value]; out.skipNull = OP.src === null && OP.vsrc === null && OP.t0 === -1;
    out.stopped = live.every(n => L.sp.some(s => s.n === n && s.w <= tSkip + C.OPENING_STOP + 0.02));
    // 7: new start in the same page
    AU.startOpening(); const s2 = L.st.find(s => s.n === OP.src); out.off2 = s2 ? s2.off : -1;
    const cues = L.st.filter(s => s.n.buffer === OP.buf).map(s => s.n), stoppedN = cues.filter(n => L.sp.some(s => s.n === n)).length;
    out.liveCues = cues.length - stoppedN; out.gainAfter = (await wait(100), OP.gain.gain.value);
    AU.skipOpening();
    return out;
  });
  const C = await pg.evaluate(() => ({ LEVEL: ShapeAudio.CONFIG.OPENING_LEVEL, DIP: ShapeAudio.CONFIG.OPENING_DIP, MUSIC: ShapeAudio.CONFIG.MUSIC, SFX: ShapeAudio.CONFIG.SFX }));
  say(r.buf > 20 && r.lines === 'op_frame,op_last,op_seven,op_take', `1 preload: cue ${r.buf.toFixed(2)} s, lines ${r.lines}`);
  say(r.words.length === 4 && r.words.every(([, w, d]) => w > 2 && w < d), '1 word ends inside clips: ' + r.words.map(([k, w, d]) => `${k} ${w.toFixed(2)}/${d.toFixed(2)}`).join(' '));
  say(r.ok && r.off0 === 0 && r.musicBus && r.vTo, `2 start offset ${r.off0}, cue on music bus ${r.musicBus}, line to narrator gain ${r.vTo}`);
  say(Math.abs(r.dip - C.LEVEL * C.DIP) < 0.03 && Math.abs(r.back - C.LEVEL) < 0.05, `3 dip ${r.dip.toFixed(3)} (want ${(C.LEVEL * C.DIP).toFixed(3)}), back after words ${r.back.toFixed(3)}`);
  say(r.unknownStarts === 0 && r.dip2 < C.LEVEL * C.DIP + 0.03 && r.cut > C.LEVEL - 0.03, `4 unknown cues start ${r.unknownStarts}; OP_LAST dip ${r.dip2.toFixed(3)} then CUT ${r.cut.toFixed(3)}`);
  const m = r.modes, z = v => v < 0.01;
  say(Math.abs(m.ON[0] - C.MUSIC) < 0.02 && Math.abs(m.ON[1] - C.SFX) < 0.02 && !z(m.MUSIC[0]) && z(m.MUSIC[1]) && z(m.FX[0]) && !z(m.FX[1]) && z(m.OFF[0]) && z(m.OFF[1]), '6 modes [music, narrator bus]: ' + JSON.stringify(m));
  say(r.skipG.every(z) && r.skipNull && r.stopped, `5 skip: gains ${r.skipG.map(v => v.toFixed(3))}, cleared ${r.skipNull}, sources stopped ${r.stopped}`);
  say(r.off2 === 0 && r.liveCues === 1 && r.gainAfter > C.LEVEL - 0.05, `7 restart offset ${r.off2}, live cue sources ${r.liveCues}, level ${r.gainAfter.toFixed(3)}`);
  await pg.close();
  // ---- late arrival
  mode = 'late'; pg = await open();
  const late = await pg.evaluate(async () => {
    const AU = ShapeAudio, OP = AU.opening, L = window.__op; AU.unlock(); await AU.ctx.resume();
    const p = AU.preloadOpening(); await new Promise(f => setTimeout(f, 50)); const t0 = AU.ctx.currentTime; AU.startOpening(); const early = !!OP.src;
    await p; const s = L.st.find(x => x.n === OP.src); const el = s ? s.t - t0 : -1; AU.skipOpening();
    return { early, off: s ? s.off : -1, el };
  });
  say(!late.early && late.off > 1.2 && Math.abs(late.off - late.el) < 0.1, `8 late cue: not started early ${!late.early}, offset ${late.off.toFixed(2)} s vs elapsed ${late.el.toFixed(2)} s`);
  await pg.close();
  // ---- failed cue
  mode = 'fail'; pg = await open();
  const bad = await pg.evaluate(async () => {
    const AU = ShapeAudio, OP = AU.opening; AU.unlock(); await AU.ctx.resume();
    try { const loaded = await AU.preloadOpening(); const ok = AU.startOpening(); AU.openingCue('OP_FRAME'); AU.openingCue('CUT'); AU.skipOpening(); return { loaded, ok, src: OP.src, err: '' }; }
    catch (e) { return { err: String(e) }; }
  });
  say(!bad.err && bad.loaded === false && bad.ok === true && bad.src === null, `9 failed cue: loaded ${bad.loaded}, start ${bad.ok}, no source, error '${bad.err}'`);
  await br.close(); srv.close();
  console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
