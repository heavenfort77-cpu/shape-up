// itch.io package checks and store media, run on the UNZIPPED itch zip (the shipped thing), never on game/.
// Modes (argv[2]):
//   test [blockPath]  itch-style serve: game in a cross-origin 960x540 iframe under /html/<id>/, main path with real keys
//                     (opening -> menu -> arcade -> select -> ladder -> VS card -> fight 20 s). blockPath = one asset aborted.
//   shots             store screenshots (exact canvas pixels, 960x540) + candidates for the cover, out/shots/
//   short             real-time capture of canvas + game audio (MediaRecorder in the page), out/short/raw.webm + marks.json
// Env: PKG = unzipped package dir, OUT = output dir. Prints PASS/FAIL lines; exit 1 on any FAIL.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const PKG = path.resolve(process.env.PKG || 'out/pkg'), OUT = path.resolve(process.env.OUT || 'out');
const MODE = process.argv[2] || 'test', BLOCK = process.argv[3] || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.txt': 'text/plain' };
const lines = []; let fails = 0;
const check = (ok, txt) => { if (!ok) fails++; const l = `${ok ? 'PASS' : 'FAIL'} ${txt}`; lines.push(l); console.log(l); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fr, fn, arg, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fr.evaluate(fn, arg).catch(() => false)) return true; await wait(100); } return false; }

// game files under /html/1/ like itch's CDN (html-classic.itch.zone/html/<id>/index.html); parent page on another port = cross-origin
function serveGame() {
  return http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (!u.startsWith('/html/1/')) { r.writeHead(404); return r.end(); }
    const f = path.join(PKG, u.slice(8) || 'index.html');
    if (!f.startsWith(PKG) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0);
}
function serveParent(gamePort) {
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#2b2b2b"><iframe id="game_drop" src="http://localhost:${gamePort}/html/1/index.html" width="960" height="540" frameborder="0" scrolling="no" allow="autoplay; fullscreen *; gamepad; cross-origin-isolated" allowfullscreen></iframe></body></html>`;
  return http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(html); }).listen(0);
}
// errors from every frame (pageerror only covers the top page)
const INIT = () => { window.__errs = []; addEventListener('error', e => window.__errs.push(String(e.message || e))); addEventListener('unhandledrejection', e => window.__errs.push('rejection ' + String(e.reason))); };
// canvas not blank: luminance spread over a coarse grid
const SPREAD = () => { const c = document.getElementById('c'), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, s = 0, s2 = 0; for (let i = 0; i < x.length; i += 4 * 97) { const l = x[i] * .3 + x[i + 1] * .59 + x[i + 2] * .11; s += l; s2 += l * l; n++; } return Math.sqrt(s2 / n - (s / n) ** 2); };

// opening -> (new player) "choose your controls" page -> controls card -> menu. A new player's Enter alone must pick nothing
// (EASY1); then Left = Easy, Enter. Sets CHOICE for the report.
let CHOICE = '';
async function toMenu(fr, pg, mode = 'easy') {
  for (let i = 0; i < 60 && await fr.evaluate(() => scene !== 'menu'); i++) {
    if (await fr.evaluate(() => cardOpen && CTL.page === 4 && !CTLMODE.known)) {
      await wait(400); await pg.keyboard.press('Enter'); await wait(250);
      const none = await fr.evaluate(() => cardOpen && CTL.page === 4 && !CTLMODE.known);
      await pg.keyboard.press(mode === 'easy' ? 'ArrowLeft' : 'ArrowRight'); await wait(150); await pg.keyboard.press('Enter'); await wait(250);
      const got = await fr.evaluate(() => CTLMODE.known ? (CTLMODE.easy ? 'easy' : 'classic') : 'none');
      CHOICE = `controls choice: Enter alone picked nothing ${none}, then Left+Enter -> ${got}`;
      if (!none || got !== mode) return false;
      continue;
    }
    await pg.keyboard.press('Enter'); await wait(200);
  }
  return fr.evaluate(() => scene === 'menu');
}

async function test() {
  const gs = serveGame(), ps = serveParent(gs.address().port);
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await br.newPage({ viewport: { width: 1280, height: 720 } });
  await pg.addInitScript(INIT);
  const bad = [];
  pg.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  pg.on('pageerror', e => bad.push('pageerror ' + e));
  // BLOCK 'first-stage' = abort the first stage layer the game asks for (the player's stage), whatever its name
  let blocked = '';
  if (BLOCK === 'first-stage') await pg.route(/\/stages\/[a-z]+(_c)?_far\.webp$/, rt => { if (!blocked) { blocked = rt.request().url().split('/').pop(); return rt.abort(); } return rt.continue(); });
  else if (BLOCK) await pg.route('**/html/1/' + BLOCK, rt => rt.abort());
  const tag = BLOCK ? `[blocked ${BLOCK}] ` : '';
  await pg.goto(`http://127.0.0.1:${ps.address().port}/`);
  const fr = await (await pg.waitForSelector('#game_drop')).contentFrame();
  check(await until(fr, () => typeof ShapeArcade === 'object' && typeof scene === 'string', null, 20000), tag + 'game boots inside the cross-origin iframe');
  await pg.click('#game_drop', { position: { x: 480, y: 270 } });
  check(await toMenu(fr, pg), tag + 'opening -> controls choice -> card -> menu (' + CHOICE + ')');
  await pg.keyboard.press('Enter');
  check(await until(fr, () => scene === 'select' && ShapeArcade.A.mode === 'arcade', null, 5000), tag + 'menu Enter -> arcade select');
  const pid = await fr.evaluate(() => P[pick].id);
  await pg.keyboard.press('Enter');
  check(await until(fr, () => scene === 'ladder', null, 5000), tag + `pick ${pid} -> ladder`);
  const t0 = Date.now();
  await pg.keyboard.press('Enter');
  check(await until(fr, () => scene === 'fight', null, 30000), tag + `ladder -> VS card -> fight (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  const cap = await fr.evaluate(() => ShapeArcade.LW.capped);
  const hp0 = await fr.evaluate(() => [g.f[0].hp, g.f[1].hp]);
  const ks = ['KeyD', 'KeyA', 'KeyJ', 'KeyK', 'KeyJ', 'KeyL', 'KeyW', 'KeyI', 'KeyS'];
  const tEnd = Date.now() + 20000; let i = 0;
  while (Date.now() < tEnd) { const k = ks[(i++ * 7) % ks.length]; await pg.keyboard.down(k); await wait(90); await pg.keyboard.up(k); await wait(40); }
  const st = await fr.evaluate(() => ({ scene, hp: [g.f[0].hp, g.f[1].hp], round: ShapeArcade.match.round, errs: window.__errs, far: STG.far && STG.far.naturalWidth, near: STG.near && STG.near.naturalWidth }));
  const spread = await fr.evaluate(SPREAD);
  check(st.hp[0] !== hp0[0] || st.hp[1] !== hp0[1] || st.round > 0, tag + `fight runs: hp ${hp0} -> ${st.hp}, round ${st.round}, scene ${st.scene}`);
  check(st.scene !== 'error' && st.errs.length === 0, tag + `no errors (scene ${st.scene}, ${st.errs.length} errors${st.errs.length ? ': ' + st.errs.slice(0, 3).join(' | ') : ''})`);
  check(spread > 12, tag + `canvas not blank (luminance spread ${spread.toFixed(1)})`);
  // arcade fights are on the rival's stage (startFight(pick, o, o)): the blocked file must be the fight's own far layer
  const stg = await fr.evaluate(() => STG.id);
  if (BLOCK === 'first-stage') check(blocked.startsWith(stg.replace(/_c$/, '') + '_') && !st.far, tag + `blocked file ${blocked} is this fight's stage layer (${stg}), drawn without it`);
  const expected = BLOCK ? bad.filter(b => !b.includes(blocked || BLOCK)) : bad;
  check(expected.length === 0, tag + `no failed requests (${expected.length}${expected.length ? ': ' + expected.slice(0, 3).join(' | ') : ''})`);
  console.log(`INFO ${tag}VS card capped ${cap}, stage far px ${st.far}, near px ${st.near}`);
  await br.close(); gs.close(); ps.close();
}

// journey: the itch-style iframe with sound: full opening (cue + narrator), one real arcade fight, the ladder won, the winner's
// ending. Loudness from an analyser tapped on the page's AudioContext (test only; what the player hears is unchanged).
const TAP = () => {
  const AC = window.AudioContext;
  window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__an = this.createAnalyser(); window.__an.fftSize = 2048; window.__anCtx = this; } };
  if (window.webkitAudioContext) window.webkitAudioContext = window.AudioContext;
  const oc = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d, ...r) { const res = oc.call(this, d, ...r); if (d instanceof AudioDestinationNode && d.context === window.__anCtx) oc.call(this, window.__an); return res; };
  window.__rms = () => { const a = window.__an; if (!a) return -120; const b = new Float32Array(a.fftSize); a.getFloatTimeDomainData(b); let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i]; return 10 * Math.log10(s / b.length + 1e-12); };
};
async function loud(fr, ms) { let mx = -120; const t = Date.now() + ms; while (Date.now() < t) { mx = Math.max(mx, await fr.evaluate(() => window.__rms())); await wait(150); } return mx; }
async function journey() {
  const gs = serveGame(), ps = serveParent(gs.address().port);
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await br.newPage({ viewport: { width: 1280, height: 720 } });
  await pg.addInitScript(INIT); await pg.addInitScript(TAP);
  const bad = [], got = new Set();
  pg.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); else got.add(r.url().split('/').pop()); });
  await pg.goto(`http://127.0.0.1:${ps.address().port}/`);
  const fr = await (await pg.waitForSelector('#game_drop')).contentFrame();
  check(await until(fr, () => typeof ShapeArcade === 'object' && typeof ShapeAudio === 'object', null, 20000), 'journey: game boots in the iframe');
  await pg.click('#game_drop', { position: { x: 480, y: 270 } });
  // opening with sound: let it play to the title card (no skip)
  const lvO = await loud(fr, 4000);
  check(await until(fr, () => scene === 'opening' && OPN.t >= ShapeTitle.OP.T_TITLE, null, 40000), 'journey: opening played to the title card');
  const op = await fr.evaluate(() => ({ cue: !!ShapeAudio.opening.buf, voice: !!ShapeAudio.opening.voice }));
  const lvO2 = await loud(fr, 2000);
  check(op.cue && op.voice && Math.max(lvO, lvO2) > -45, `journey: opening cue ${op.cue}, narrator ${op.voice}, loudest ${Math.max(lvO, lvO2).toFixed(1)} dBFS`);
  check(await toMenu(fr, pg), 'journey: new player menu (' + CHOICE + ')');
  // Training: the Easy lesson order, the first lesson (the one button alone, with down, with away) done with real keys
  await pg.keyboard.press('ArrowDown'); await wait(150); await pg.keyboard.press('Enter');
  await until(fr, () => scene === 'select', null, 5000); await pg.keyboard.press('Enter');
  const tr = await until(fr, () => scene === 'fight' && ShapeArcade.A.mode === 'training', null, 30000);
  await until(fr, () => bannerT <= 0, null, 10000); await wait(500);
  const ids = await fr.evaluate(() => LES.ids.join(','));
  for (const d of [null, 'KeyS', 'KeyA']) {
    if (d) { await pg.keyboard.down(d); await wait(80); }
    // held 60 ms like a player (a 0 ms press can fall between two logic steps)
    await pg.keyboard.down('KeyO'); await wait(60); await pg.keyboard.up('KeyO'); await wait(60); if (d) await pg.keyboard.up(d);
    await until(fr, () => g.f[0].cd === 0 && g.f[0].st === S.ST.IDLE, null, 8000); await wait(150);
  }
  const les = await until(fr, () => LES.i >= 1 || LES.tick > 0, null, 6000);
  check(tr && ids.startsWith('easy,') && les, `journey: Training lessons (${ids}); first lesson done with O, S+O, A+O: ${les}`);
  await fr.evaluate(() => ShapeArcade.toMenu()); await until(fr, () => scene === 'menu', null, 5000);
  await pg.keyboard.press('ArrowUp'); await wait(150);
  await pg.keyboard.press('Enter'); await until(fr, () => scene === 'select' && ShapeArcade.A.mode === 'arcade', null, 5000);
  await pg.keyboard.press('Enter'); await until(fr, () => scene === 'ladder', null, 5000);
  await pg.keyboard.press('Enter');
  check(await until(fr, () => scene === 'fight', null, 30000), 'journey: arcade fight 1 starts');
  await fr.evaluate(() => { window.__ez = 0; (function w() { if (g.f[0].ez) window.__ez++; requestAnimationFrame(w); })(); });
  const ks = ['KeyD', 'KeyA', 'KeyJ', 'KeyO', 'KeyK', 'KeyU', 'KeyL', 'KeyW', 'KeyI', 'KeyO', 'KeyS']; let i = 0; let lvF = -120;
  const tEnd = Date.now() + 15000;
  while (Date.now() < tEnd) { const k = ks[(i++ * 7) % ks.length]; await pg.keyboard.down(k); await wait(90); await pg.keyboard.up(k); lvF = Math.max(lvF, await fr.evaluate(() => window.__rms())); }
  const fa = await fr.evaluate(() => ({ ez: window.__ez, on: ShapeAudio.fightOn, prep: ShapeAudio.prepared(), hp: [g.f[0].hp, g.f[1].hp] }));
  check(fa.ez > 0, `journey: Easy specials (O) used in the fight: ${fa.ez} frames`);
  check(fa.on && lvF > -45, `journey: fight music on ${fa.on}, painters prepared ${fa.prep.join(',')}, loudest ${lvF.toFixed(1)} dBFS, hp ${fa.hp}`);
  // ladder won the quick way (flow-check's route): each fight ends as a win after real frames
  let ok = true;
  for (let n = 0; n < 6 && ok; n++) {
    if (n > 0) { ok = await until(fr, () => scene === 'ladder', null, 30000); await pg.keyboard.press('Enter'); ok = ok && await until(fr, () => scene === 'fight', null, 30000); await wait(800); }
    await fr.evaluate(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 0; });
  }
  check(ok && await until(fr, () => scene === 'champion', null, 30000), 'journey: ladder of 6 won -> champion');
  check(await until(fr, () => ShapeArcade.A.ending && ShapeArcade.A.ending.started, null, 30000), 'journey: winner ending starts');
  const lvE = await loud(fr, 12000);
  const en = await fr.evaluate(() => ({ voice: !!ShapeAudio.ending.voice, err: ShapeAudio.kit.err || '', errs: window.__errs, scene }));
  check(en.voice && lvE > -45, `journey: ending narrator ${en.voice}, loudest ${lvE.toFixed(1)} dBFS`);
  check(!en.err && en.errs.length === 0 && en.scene !== 'error', `journey: no errors (kit '${en.err}', page ${en.errs.length}${en.errs.length ? ': ' + en.errs.slice(0, 2).join(' | ') : ''})`);
  check(bad.length === 0, `journey: no failed requests (${bad.length}${bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''})`);
  console.log('INFO files loaded: ' + [...got].filter(n => /^audio-|\.webp$|_lum\.json$/.test(n)).sort().join(' '));
  await br.close(); gs.close(); ps.close();
}

// CPU plays side 0 too (capture harness only, game code untouched): the game's own CPU at level lv drives readPlayer
const CPU_BOTH = lv => {
  const c0 = ShapeCPU.makeCpu(lv, lv, 4242); let seen = -1;
  window.readPlayer = function (i) {
    const m = ShapeArcade.match; if (m.round !== seen) { seen = m.round; ShapeCPU.cpuRound(c0, 777 + m.round); }
    ShapeCPU.cpuInput(g, g.f[0], g.f[1], c0, i, m.wins[0], m.wins[1]);
  };
};
// the rival is the game's own random pick (versus CPU); the stage is the player's painter's
async function startCpuFight(pg, mine) {
  await pg.evaluate(a => { ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = P.findIndex(p => p.id === a); }, mine);
  await pg.keyboard.press('Enter');
  await until(pg, () => scene === 'fight', null, 30000);
}

async function shots() {
  const gs = serveGame(); fs.mkdirSync(OUT + '/shots/cand', { recursive: true });
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await br.newPage({ viewport: { width: 960, height: 540 } });
  await pg.addInitScript(INIT);
  await pg.goto(`http://localhost:${gs.address().port}/html/1/index.html`);
  await until(pg, () => typeof ShapeArcade === 'object', null, 20000);
  const snap = async name => { const d = await pg.evaluate(() => document.getElementById('c').toDataURL('image/png')); fs.writeFileSync(name, Buffer.from(d.split(',')[1], 'base64')); };
  await pg.mouse.click(5, 5);
  check(await until(pg, () => scene === 'opening' && OPN.t >= ShapeTitle.OP.T_TITLE + 1.2, null, 40000), 'opening reached the title card');
  await snap(OUT + '/shots/cand/title.png');
  check(await toMenu(pg, pg), 'menu');
  await snap(OUT + '/shots/cand/menu.png');
  await pg.keyboard.press('Enter'); await until(pg, () => scene === 'select', null, 5000);
  for (let k = 0; k < 3; k++) { await pg.keyboard.press('ArrowRight'); await wait(400); }
  await wait(800); await snap(OUT + '/shots/cand/select.png');
  await pg.evaluate(CPU_BOTH, 2);
  // three matches on three stages; candidates every 200 ms with the fight state, the picker chooses in Node
  const meta = [];
  for (const a of ['swirl', 'mosaic', 'howl', 'wave']) {
    await startCpuFight(pg, a);
    const tEnd = Date.now() + 45000; let n = 0;
    while (Date.now() < tEnd && await pg.evaluate(() => scene === 'fight' || scene === 'end')) {
      const s = await pg.evaluate(() => ({ scene, banner: bannerT > 0, wins: ShapeArcade.match.wins.slice(), stg: STG.id, names: g.f.map(x => x.p.name), f: g.f.map(x => ({ st: x.st, mv: x.mv, mf: x.mf, hp: x.hp, x: x.x })) }));
      const name = `${a}_${String(n++).padStart(3, '0')}.png`; await snap(OUT + '/shots/cand/' + name);
      meta.push({ name, stage: a, ...s }); await wait(200);
      if (s.scene === 'end') break;
    }
    await pg.evaluate(() => ShapeArcade.toMenu()); await wait(300);
  }
  fs.writeFileSync(OUT + '/shots/cand/meta.json', JSON.stringify(meta));
  const errs = await pg.evaluate(() => window.__errs);
  check(errs.length === 0, `shots: no errors (${errs.length})`);
  check(meta.length > 60, `shots: ${meta.length} fight candidates`);
  await br.close(); gs.close();
}

async function short() {
  const gs = serveGame(); fs.mkdirSync(OUT + '/short', { recursive: true });
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await br.newPage({ viewport: { width: 960, height: 540 } });
  await pg.addInitScript(INIT);
  // tap every connection to an AudioContext destination into one MediaStream (recording only; what the player hears is unchanged)
  await pg.addInitScript(() => {
    const AC = window.AudioContext;
    window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__tapCtx = this; this.__tap = this.createMediaStreamDestination(); } };
    if (window.webkitAudioContext) window.webkitAudioContext = window.AudioContext;
    const oc = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...r) {
      const res = oc.call(this, d, ...r);
      if (d instanceof AudioDestinationNode && window.__tapCtx && d.context === window.__tapCtx) oc.call(this, window.__tapCtx.__tap, ...r);
      return res;
    };
  });
  const chunks = [];
  // chunks are numbered in the page: FileReader and the bridge finish out of order, the EBML header must stay first
  await pg.exposeFunction('__chunk', (k, b64) => { chunks[k] = Buffer.from(b64, 'base64'); });
  await pg.goto(`http://localhost:${gs.address().port}/html/1/index.html`);
  await until(pg, () => typeof ShapeArcade === 'object', null, 20000);
  await pg.mouse.click(5, 5);
  await until(pg, () => !!window.__tapCtx, null, 10000);
  const marks = [];
  const mark = async name => { const t = await pg.evaluate(() => (performance.now() - window.__rec0) / 1000); marks.push({ name, t }); console.log('MARK', name, t.toFixed(2)); };
  await pg.evaluate(() => {
    const c = document.getElementById('c'), vs = c.captureStream(60), au = window.__tapCtx.__tap.stream;
    const ms = new MediaStream([...vs.getVideoTracks(), ...au.getAudioTracks()]);
    const rec = window.__rec = new MediaRecorder(ms, { mimeType: 'video/webm;codecs=vp9,opus', videoBitsPerSecond: 16e6, audioBitsPerSecond: 192000 });
    let k = 0; window.__sent = 0; rec.ondataavailable = e => { const n = k++, fr = new FileReader(); fr.onload = () => window.__chunk(n, fr.result.slice(fr.result.indexOf('base64,') + 7)).then(() => window.__sent++); fr.readAsDataURL(e.data); };
    rec.start(1000); window.__rec0 = performance.now();
    // harness: restart the opening so the capture holds it from the V ident on (OPN.t = 0 at the 'opening' mark)
    OPN.begin();
  });
  await mark('opening');
  check(await until(pg, () => scene === 'opening' && OPN.t >= ShapeTitle.OP.T_TITLE + 2.5, null, 90000), 'short: full opening recorded');
  await mark('title');
  await toMenu(pg, pg); await mark('menu');
  await pg.keyboard.press('Enter'); await until(pg, () => scene === 'select', null, 5000); await mark('select');
  for (let k = 0; k < 7; k++) { await wait(650); await pg.keyboard.press('ArrowRight'); }
  await wait(500);
  await pg.evaluate(CPU_BOTH, 2);
  for (const a of ['swirl', 'wave']) {
    await mark('vs_' + a);
    await startCpuFight(pg, a); await mark('fight_' + a);
    await until(pg, () => scene === 'end', null, 100000); await mark('end_' + a);
    await wait(2500); await mark('endhold_' + a);
    await pg.evaluate(() => ShapeArcade.toMenu());
  }
  await pg.evaluate(() => new Promise(r => { window.__rec.onstop = () => setTimeout(r, 1500); window.__rec.stop(); }));
  await wait(1500);
  check(chunks.every(Boolean) && chunks.length === await pg.evaluate(() => window.__sent), `short: all ${chunks.length} chunks in order`);
  fs.writeFileSync(OUT + '/short/raw.webm', Buffer.concat(chunks.filter(Boolean)));
  // the file must start with the EBML magic (1A 45 DF A3), or ffmpeg cannot open it
  check(fs.readFileSync(OUT + '/short/raw.webm').subarray(0, 4).toString('hex') === '1a45dfa3', 'short: raw.webm starts with the WebM header');
  fs.writeFileSync(OUT + '/short/marks.json', JSON.stringify(marks));
  const errs = await pg.evaluate(() => window.__errs);
  check(errs.length === 0, `short: no errors (${errs.length})`);
  check(chunks.length > 30, `short: ${chunks.length} s of capture`);
  await br.close(); gs.close();
}

(async () => {
  try { await ({ test, shots, short, journey })[MODE](); } catch (e) { check(false, 'crash ' + (e && e.stack || e)); }
  fs.mkdirSync(OUT, { recursive: true });
  fs.appendFileSync(OUT + `/itch-${MODE}${BLOCK ? '-blocked' : ''}.txt`, lines.join('\n') + '\n');
  console.log(fails ? `RESULT FAIL ${fails}` : 'RESULT PASS'); process.exit(fails ? 1 : 0);
})();
