// itch.io package checks and store media, run on the UNZIPPED itch zip (the shipped thing), never on game/.
// Modes (argv[2]):
//   test [blockPath]  itch-style serve: game in a cross-origin 960x540 iframe under /html/<id>/, main path with real keys
//                     (opening -> menu -> arcade -> select -> ladder -> VS card -> fight 20 s). blockPath = one asset aborted.
//                     blockPath 'first:<regex>' = the first file asked for whose path matches (file names carry hashes that change per build).
//   journey           sound, Training lesson, an arcade fight, ladder won, ending
//   shots <ids>       store picture candidates (exact canvas pixels) from CPU against CPU fights, out/cand/ ; MENUS=1 adds title, menu, select
// Env: PKG = unzipped package dir, OUT = output dir. Prints PASS/FAIL lines; exit 1 on any FAIL.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const PKG = path.resolve(process.env.PKG || 'out/pkg'), OUT = path.resolve(process.env.OUT || 'out');
const MODE = process.argv[2] || 'test', BLOCK = process.argv[3] || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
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
// VIEW: 'page' = the 960 x 540 frame of the itch page, 'sharp' = the same on a screen with 1.25 pixels per point (the game then loads its double-size
// pictures, as for most laptops), 'phone' = a frame under 700 wide (the game loads its small pictures)
const VIEW = process.env.VIEW || 'page', [FW, FH] = VIEW === 'phone' ? [640, 360] : [960, 540];
function serveParent(gamePort) {
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#2b2b2b"><iframe id="game_drop" src="http://localhost:${gamePort}/html/1/index.html" width="${FW}" height="${FH}" frameborder="0" scrolling="no" allow="autoplay; fullscreen *; gamepad; cross-origin-isolated" allowfullscreen></iframe></body></html>`;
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
  const pg = await br.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: VIEW === 'sharp' ? 1.25 : 1 });
  await pg.addInitScript(INIT); if (VIEW === 'sharp') await pg.addInitScript(() => { window.SHARP_TEST = true; });
  const bad = [];
  pg.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  pg.on('pageerror', e => bad.push('pageerror ' + e));
  // BLOCK 'first:<regex>' = abort the first file the game asks for that matches, every time it asks
  let blocked = '';
  const RX = BLOCK.startsWith('first:') ? new RegExp(BLOCK.slice(6)) : null, STAGE = RX && BLOCK.includes('stages/');
  if (RX) await pg.route(u => RX.test(u.pathname), rt => { const f = rt.request().url().split('/').pop(); if (!blocked) blocked = f; return f === blocked ? rt.abort() : rt.continue(); });
  else if (BLOCK) await pg.route('**/html/1/' + BLOCK, rt => rt.abort());
  const tag = `[${VIEW}${BLOCK ? ', blocked ' + BLOCK : ''}] `, asked = new Set();
  pg.on('request', r => { const m = /\/(frames|stages|fx|cards|vs)\/(.+)$/.exec(r.url()); if (m) asked.add(m[2]); });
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
  // TEACH2 (leo 2026-12-30): a first-time player meets one move at a time, by its plain name, not a page of keys
  check(await until(fr, () => { const t = document.getElementById('teach'); return bannerT <= 0 && t && t.classList.contains('on') && /Light Punch/.test(t.textContent); }, null, 20000), tag + 'first fight opens with the Light Punch card');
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
  const n = rx => [...asked].filter(f => rx.test(f)).length;
  // the pictures this screen should get were asked for, and only those sizes
  const big = [n(/_n?400_/), n(/_far_2x/)], small = [n(/_n?120_/), n(/_far_p/)];
  if (!BLOCK) check(VIEW === 'sharp' ? big[0] > 0 && big[1] > 0 : VIEW === 'phone' ? small[0] > 0 && small[1] > 0 && !big[0] : n(/_n?200_/) > 0 && !big[0], tag + `right picture sizes loaded (double ${big}, normal ${n(/_n?200_/)}, small ${small}, attack sheets ${n(/_sheet|_super/)})`);
  // arcade fights are on the rival's stage (startFight(pick, o, o)): the blocked file must be the fight's own far layer
  const stg = await fr.evaluate(() => STG.id);
  if (STAGE) check(blocked.startsWith(stg.replace(/_c$/, '') + '_') && !st.far, tag + `blocked file ${blocked} is this fight's stage layer (${stg}), drawn without it`);
  if (RX && !STAGE) check(!!blocked, tag + `a file was blocked: ${blocked}`);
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
  // TEACH2: Training opens with the two punches, up close
  for (let i = 0; i < 80 && await fr.evaluate(() => g.f[1].x - g.f[0].x) > 90; i++) { await pg.keyboard.down('KeyD'); await wait(60); } await pg.keyboard.up('KeyD'); await wait(200);
  for (const k of ['KeyU', 'KeyI']) { await pg.keyboard.down(k); await wait(60); await pg.keyboard.up(k); await wait(700); }
  const pun = await until(fr, () => LES.i === 1 && LES.tick <= 0, null, 8000);
  for (const d of [null, 'KeyS', 'KeyA']) {
    if (d) { await pg.keyboard.down(d); await wait(80); }
    // held 60 ms like a player (a 0 ms press can fall between two logic steps)
    await pg.keyboard.down('KeyO'); await wait(60); await pg.keyboard.up('KeyO'); await wait(60); if (d) await pg.keyboard.up(d);
    await until(fr, () => g.f[0].cd === 0 && g.f[0].st === S.ST.IDLE, null, 8000); await wait(150);
  }
  const les = await until(fr, () => LES.i >= 2 || LES.tick > 0, null, 6000);
  check(tr && ids.startsWith('punch,easy,') && pun && les, `journey: Training lessons (${ids}); punches done: ${pun}, one-button lesson done with O, S+O, A+O: ${les}`);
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

// CPU plays side 0 too (capture harness only, game code untouched): the game's own CPU at level lv drives readPlayer. It saves its bar for the
// level 3 super, as a player may: until the bar pays for it the CPU is told it is empty; then the one Easy button is pressed when the rival is near
const CPU_BOTH = lv => {
  const c0 = ShapeCPU.makeCpu(lv, lv, 4242), real = S.shareOf; let seen = -1, down = false;
  window.readPlayer = function (i) {
    const m = ShapeArcade.match; if (m.round !== seen) { seen = m.round; ShapeCPU.cpuRound(c0, 777 + m.round); }
    const me = g.f[0], sh = real(g, 0); i.ez = false;
    S.shareOf = (gg, side) => side === 0 ? Math.min(real(gg, 0), 0.2) : real(gg, side);
    try { ShapeCPU.cpuInput(g, me, g.f[1], c0, i, m.wins[0], m.wins[1]); } finally { S.shareOf = real; }
    if (sh >= S.CONFIG.SUPER3_SHARE && me.st === S.ST.IDLE && me.y === 0 && g.f[1].y === 0 && Math.abs(me.x - g.f[1].x) < 200) { for (const k of ['left', 'right', 'up', 'down', 'lp', 'lk', 'hp', 'hk', 'df', 'light', 'heavy', 'special', 'rise', 'back', 'sup', 'defence']) i[k] = false; i.x = ''; i.ez = down = !down; } else down = false;
  };
};
// the rival is the game's own random pick (versus CPU); the stage is the player's painter's
async function startCpuFight(pg, mine) {
  await pg.evaluate(a => { ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = P.findIndex(p => p.id === a); }, mine);
  await pg.keyboard.press('Enter');
  return until(pg, () => scene === 'fight', null, 60000);
}

// Runs in the page after every drawn frame: keeps the canvas picture when something worth a store picture is on it.
// Kinds: vs (the VS card), plate1-3 (a super's freeze with its name plate), super1-3 and special (the attack itself), ko (winner's pose over the loser).
const WATCH = quota => {
  const cv = document.getElementById('c'), got = window.__got = [], last = {}, n = {}; let f = 0;
  const lv = mv => mv === S.MV.SUPER1 ? 1 : mv === S.MV.SUPER3 ? 3 : 2;
  const keep = (kind, key, gap, a) => {
    if ((n[kind] || 0) >= (quota[kind] || 0) || f - (last[key] ?? -999) < gap) return;
    last[key] = f; n[kind] = (n[kind] || 0) + 1;
    got.push({ kind, png: cv.toDataURL('image/png'), w: cv.width, h: cv.height, stage: STG.id, names: g.f.map(x => x.p.name), ids: g.f.map(x => x.p.id), who: a ? a.side : -1, move: a ? (S.isSpec(a.mv) ? S.specOf(a, a.mv).name : '') : '', mf: a ? a.mf : 0, hp: g.f.map(x => Math.round(x.hp)), gap: Math.round(Math.abs(g.f[0].x - g.f[1].x)), wins: ShapeArcade.match ? ShapeArcade.match.wins.slice() : [] });
  };
  window.__after = () => {
    f++;
    if (scene === 'load') { if (ShapeArcade.LW.t > 0.45) keep('vs', 'vs', 30, null); return; }
    if (scene !== 'fight' || bannerT > 0) return;
    if (FEEL.F.koSeen) { if (g.winner >= 0 && FEEL.F.koT > 1.55 && FEEL.F.koT < 1.95) keep('ko', 'ko', 40, g.f[g.winner]); return; }
    // nobody drawn white by a hit
    if (FEEL.F.fl[0] > 0 || FEEL.F.fl[1] > 0) return;
    for (const a of g.f) {
      if (a.st !== S.ST.MOVE || !S.isSpec(a.mv)) continue;
      const sup = S.isSuper(a.mv), stop = S.superStop(a), su = S.moveData(a)[0];
      if (sup && stop > 0) { const u = 1 - stop / S.superFreeze(a.mv); if (u > 0.45 && u < 0.75) keep('plate' + lv(a.mv), 'plate' + a.side, 30, a); continue; }
      const on = a.mf - su; if (on < 2 || on > 14) continue;
      // the attacker stands whole in the picture: the camera is down on the ground, and there is room for the attack before the wall
      if (camY > 30 || a.x < 130 || a.x > C.ARENA_W - 130) continue;
      if (sup) keep('super' + lv(a.mv), 'sup' + a.side, 2, a); else keep('special', 'sp' + a.side, 6, a);
    }
  };
};
// SIZE: 1920x1080 = what a full-screen desktop player sees (the game's own sharp canvas), 960x540 = the size inside the itch page
async function shots() {
  const ids = (process.argv[3] || 'swirl').split(','), [VW, VH] = (process.env.SIZE || '1920x1080').split('x').map(Number), secs = +(process.env.SECS || 60);
  const gs = serveGame(), dir = OUT + '/cand'; fs.mkdirSync(dir, { recursive: true });
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await br.newPage({ viewport: { width: VW, height: VH } });
  await pg.addInitScript(INIT);
  // SHARP_TEST: the game's own switch, without it an automated browser gets the small canvas
  await pg.addInitScript(() => { window.SHARP_TEST = true; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(t => { cb(t); if (window.__after) window.__after(); }); });
  await pg.goto(`http://localhost:${gs.address().port}/html/1/index.html`);
  check(await until(pg, () => typeof ShapeArcade === 'object', null, 30000), 'shots: game boots');
  // a runner has no graphics chip: without this the game would step down to the small canvas for good
  await pg.evaluate(() => { LOOK.tooSlow = () => false; });
  const snap = async name => { const d = await pg.evaluate(() => document.getElementById('c').toDataURL('image/png')); fs.writeFileSync(`${dir}/${name}.png`, Buffer.from(d.split(',')[1], 'base64')); };
  await pg.mouse.click(5, 5);
  const meta = [];
  if (process.env.MENUS) {
    check(await until(pg, () => scene === 'opening' && OPN.t >= ShapeTitle.OP.T_TITLE + 1.2, null, 90000), 'shots: title card reached');
    await snap('title'); meta.push({ kind: 'title', name: 'title.png' });
  }
  check(await toMenu(pg, pg), 'shots: menu (' + CHOICE + ')');
  if (process.env.MENUS) {
    await snap('menu'); meta.push({ kind: 'menu', name: 'menu.png' });
    await pg.keyboard.press('Enter'); await until(pg, () => scene === 'select', null, 5000); await wait(3000);
    for (let k = 0; k < 7; k++) { const id = await pg.evaluate(() => P[pick].id); await wait(500); await snap('select_' + id); meta.push({ kind: 'select', name: `select_${id}.png`, ids: [id] }); await pg.keyboard.press('ArrowRight'); await wait(900); }
  }
  await pg.evaluate(CPU_BOTH, 2);
  // the one-at-a-time cards and the coach's tags teach a new player: a store picture shows the game without them, and with a rival that moves
  await pg.evaluate(() => { COACH.drawTags = () => {}; TEACH.jump(99); });
  await pg.evaluate(WATCH, { vs: 3 * ids.length, plate1: 3, plate2: 3, plate3: 4, super1: 6, super2: 10, super3: 16, special: 24, ko: 4 });
  const take = async a => { for (const m of await pg.evaluate(() => window.__got.splice(0))) { const name = `${a}_${m.kind}_${String(meta.length).padStart(3, '0')}.png`; fs.writeFileSync(`${dir}/${name}`, Buffer.from(m.png.split(',')[1], 'base64')); delete m.png; meta.push({ name, from: a, ...m }); } };
  for (const a of ids) {
    if (!await startCpuFight(pg, a)) { check(false, `shots: ${a} fight did not start`); continue; }
    const tEnd = Date.now() + secs * 1000;
    while (Date.now() < tEnd && await pg.evaluate(() => scene === 'fight')) { await wait(400); await take(a); }
    await take(a); await pg.evaluate(() => ShapeArcade.toMenu()); await wait(300);
  }
  fs.writeFileSync(`${dir}/meta-${ids.join('-')}.json`, JSON.stringify(meta));
  const e = await pg.evaluate(() => window.__errs), by = {}; for (const m of meta) by[m.kind] = (by[m.kind] || 0) + 1;
  check(e.length === 0, `shots: no page errors (${e.length}${e.length ? ': ' + e.slice(0, 2).join(' | ') : ''})`);
  check(meta.filter(m => m.w).every(m => m.w === VW && m.h === VH), `shots: every fight picture is ${VW}x${VH}`);
  console.log('INFO kept ' + JSON.stringify(by));
  await br.close(); gs.close();
}

// One staged store picture per "painter:rival:move" (move: ez keys as in the store text, e.g. ez+left+hp): the real game, both fighters put near the
// middle, the rival standing still, the player's own keys doing the move. Every picture from its first to its last active frame lands in out/cand/pose_*.png
async function pose() {
  const gs = serveGame(), dir = OUT + '/cand'; fs.mkdirSync(dir, { recursive: true });
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  await pg.addInitScript(INIT);
  await pg.addInitScript(() => { window.SHARP_TEST = true; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(t => { cb(t); if (window.__after) window.__after(); }); });
  await pg.goto(`http://localhost:${gs.address().port}/html/1/index.html`); await until(pg, () => typeof ShapeArcade === 'object', null, 30000);
  await pg.evaluate(() => { LOOK.tooSlow = () => false; }); await pg.mouse.click(5, 5); check(await toMenu(pg, pg), 'pose: menu');
  await pg.evaluate(() => { COACH.drawTags = () => {}; TEACH.jump(99); CTLMODE.easy = true; ShapeCPU.cpuInput = (gg, me, foe, c, i) => { for (const k in i) i[k] = typeof i[k] === 'boolean' ? false : i[k]; }; });
  for (const job of process.argv[3].split(',')) {
    const [a, b, keys, gap = '120'] = job.split(':');
    await pg.evaluate(b => { const n = P.findIndex(p => p.id === b), r = Math.random; window.__rnd = r; Math.random = () => { const m = P.length - 1, i = n > pick ? n - 1 : n; return (i + 0.5) / m; }; }, b);
    const ok = await startCpuFight(pg, a); await pg.evaluate(() => { Math.random = window.__rnd; });
    if (!ok) { check(false, `pose: ${job} did not start`); continue; }
    await until(pg, () => bannerT <= 0, null, 20000);
    await pg.evaluate(([keys, gap]) => {
      const A = g.f[0], B = g.f[1], ks = keys.split('+'); A.x = 480 - gap / 2; B.x = 480 + gap / 2; A.face = 1; B.face = -1; for (let i = 0; i < g.tiles.length; i++) g.tiles[i] = i < 26 ? 0 : 1;
      let f = 0, n = 0; window.__got = []; const c = document.getElementById('c');
      window.readPlayer = i => { f++; for (const k in i) if (typeof i[k] === 'boolean') i[k] = false; if (f > 40 && f < 48) for (const k of ks) i[k] = true; };
      window.__after = () => { if (scene !== 'fight' || FEEL.F.fl[0] > 0 || FEEL.F.fl[1] > 0 || A.st !== S.ST.MOVE || !S.isSpec(A.mv) || S.superStop(A) > 0) return; const on = A.mf - S.moveData(A)[0]; if (on < 0 || on > 44 || n > 14) return; n++; window.__got.push([S.specOf(A, A.mv).name, on, c.toDataURL('image/png')]); };
    }, [keys, +gap]);
    await wait(12000);
    const got = await pg.evaluate(() => { window.__after = null; return window.__got; });
    const who = await pg.evaluate(() => g.f.map(f => f.p.name).join(' vs ')); console.log(`INFO ${job}: ${who}, ${got.length} pictures, ${got[0] && got[0][0]}`);
    got.forEach(([m, on, d], i) => fs.writeFileSync(`${dir}/pose_${a}_${b}_${keys.replace(/\+/g, '')}_${String(i).padStart(2, '0')}_f${on}.png`, Buffer.from(d.split(',')[1], 'base64')));
    await pg.evaluate(() => ShapeArcade.toMenu()); await wait(300);
  }
  const e = await pg.evaluate(() => window.__errs); check(e.length === 0, `pose: no page errors (${e.length} ${e[0] || ''})`);
  await br.close(); gs.close();
}

(async () => {
  try { await ({ test, shots, journey, pose })[MODE](); } catch (e) { check(false, 'crash ' + (e && e.stack || e)); }
  fs.mkdirSync(OUT, { recursive: true });
    console.log(fails ? `RESULT FAIL ${fails}` : 'RESULT PASS'); process.exit(fails ? 1 : 0);
})();
