// COMFORT check: volume sliders, screen shake switch, colour-blind help, their saving, keyboard / gamepad / touch reach, the command list
// arrows after a side swap, the clock after a bar redraw, and that none of it reaches the sim. Usage: node tools/comfort-check.js [outDir or -] [part]
// part = desk, pad, phone or all (default): the parts share nothing and can run side by side
'use strict';
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] === '-' ? '' : process.argv[2], PART = process.argv[3] || 'all', on = n => PART === 'all' || PART === n; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); });
let bad = 0, n = 0;
const chk = (ok, m, more) => { n++; if (!ok) { bad++; console.log('FAIL ' + m + (more === undefined ? '' : ': ' + JSON.stringify(more))); } };
// a standard gamepad the test can press
const PAD = () => { const b = Array.from({ length: 16 }, () => ({ pressed: false })); window.__pad = { connected: true, buttons: b, axes: [0, 0, 0, 0] }; navigator.getGamepads = () => [window.__pad]; };
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/index.html`, b = await chromium.launch(), errs = [];
  const start = async (o, pad) => {
    const c = await b.newContext(o); if (pad) await c.addInitScript(PAD);
    await c.addInitScript(() => { try { localStorage.setItem('shapeup.controls.v1', 'classic'); } catch (e) { /* off */ } });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForFunction(() => typeof COMFORT !== 'undefined' && STG);
    return p;
  };
  const menu = p => p.evaluate(() => { cardOpen = false; scene = 'menu'; }).then(() => p.waitForFunction(() => document.getElementById('cfOpen').style.display === 'block' || (PHONE.small && !!document.querySelector('#ph .more'))));
  // a fight with the VS card behind it and the real stage in place
  const fight = async (p, a, z) => {
    await p.evaluate(([a, z]) => { cardOpen = false; paused = false; ShapeArcade.A.mode = 'cpu'; pick = a; const r = Math.random; Math.random = () => ((z - a - 1 + 7) % 7 + 0.5) / 6; ShapeArcade.startMatch(); Math.random = r; }, [a, z]);
    await p.waitForFunction(() => scene === 'fight' && bannerT <= 0 && STG.ready >= 4, null, { timeout: 60000 });
  };
  const open = p => p.evaluate(() => COMFORT.isOpen), V = p => p.evaluate(() => Object.assign({}, COMFORT.V));

  let p;
  // ---- keyboard, desktop
  if (on('desk')) {
  p = await start({ viewport: { width: 1280, height: 720 } });
  await menu(p);
  chk(JSON.stringify(await V(p)) === '{"mus":100,"fx":100,"shake":true,"cb":false}', 'first visit is not the old look and sound', await V(p));
  if (OUT) await p.screenshot({ path: OUT + '/menu.png' });
  await p.keyboard.press('KeyO'); chk(await open(p), 'O on the menu did not open the settings');
  const at0 = await p.evaluate(() => ShapeArcade.A.menu);
  for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowRight']) await p.keyboard.press(k);
  chk(JSON.stringify(await V(p)) === '{"mus":70,"fx":90,"shake":false,"cb":true}', 'keys on the panel', await V(p));
  chk(await p.evaluate(() => ShapeArcade.A.menu) === at0 && await p.evaluate(() => scene) === 'menu', 'keys on the panel moved the menu behind it');
  if (OUT) await p.screenshot({ path: OUT + '/panel.png' });
  await p.keyboard.press('Escape'); chk(!await open(p) && await p.evaluate(() => scene) === 'menu', 'Esc did not close back to the menu');
  // sound: gains follow the sliders; a moved slider brings back a channel the M key muted
  await p.waitForFunction(() => ShapeAudio.ctx || ShapeAudio.voices.bus, null, { timeout: 20000 });
  const gains = () => p.evaluate(async () => { const G = AudioParam.prototype, o = G.setTargetAtTime, s = []; G.setTargetAtTime = function (v) { s.push(v); return o.apply(this, arguments); }; COMFORT.setTo('mus', COMFORT.V.mus); G.setTargetAtTime = o; return s.slice(-3); });
  const near = (a, w) => a.length === 3 && a.every((v, i) => Math.abs(v - w[i]) < 1e-6), C = await p.evaluate(() => [ShapeAudio.CONFIG.SFX, ShapeAudio.CONFIG.MUSIC, ShapeAudio.CONFIG.VOICE_GAIN]);
  chk(near(await gains(), [C[0] * 0.81, C[1] * 0.49, C[2] * 0.81]), 'gains at music 70, effects 90', await gains());
  await p.evaluate(() => { ShapeAudio.cycleMode(); ShapeAudio.cycleMode(); });
  chk((await p.evaluate(() => ShapeAudio.muted())).mus, 'M twice should mute the music');
  await p.evaluate(() => COMFORT.setTo('mus', 50)); const mu = await p.evaluate(() => ShapeAudio.muted()); chk(!mu.mus && !mu.fx, 'moving the music slider did not unmute it', mu);
  await p.evaluate(() => COMFORT.setTo('mus', 0)); chk(near(await gains(), [C[0] * 0.81, 0, C[2] * 0.81]), 'music at 0 is not silent', await gains());
  // saved on the device
  await p.reload(); await p.waitForFunction(() => typeof COMFORT !== 'undefined' && STG);
  chk(JSON.stringify(await V(p)) === '{"mus":0,"fx":90,"shake":false,"cb":true}', 'settings lost after a reload', await V(p));
  // a broken save falls back, never an error
  await p.evaluate(() => localStorage.setItem('shapeup.comfort.v1', '{"mus":"x","fx":900,"shake":3')); await p.reload(); await p.waitForFunction(() => typeof COMFORT !== 'undefined' && STG);
  chk(JSON.stringify(await V(p)) === '{"mus":100,"fx":100,"shake":true,"cb":false}', 'broken save', await V(p));

  // ---- shake: a real super hit and a KO, on and off
  await fight(p, 0, 4);
  const shake = on => p.evaluate(on => { COMFORT.setTo('shake', on); let mx = 0, z = 1, fl = 0; FEEL.reset(); const a = g.f[0], d = g.f[1]; g.onHit(g, a, d, S.MV.SUPER, 10, false, false, 0);
    for (let i = 0; i < 6; i++) { FEEL.step(1 / 60); mx = Math.max(mx, Math.abs(FEEL.F.sx), Math.abs(FEEL.F.sy)); }
    g.over = true; g.winner = 0; for (let i = 0; i < 30; i++) { FEEL.step(1 / 60); z = Math.max(z, FEEL.F.zoom); fl = Math.max(fl, FEEL.F.flash > 0 ? FEEL.FEEL_CONFIG.KO_FLASH : 0); mx = Math.max(mx, Math.abs(FEEL.F.sx)); } g.over = false; g.winner = -1; FEEL.reset(); return { mx, z, fl }; }, on);
  const s1 = await shake(true), s0 = await shake(false);
  chk(s1.mx > 2 && s1.z > 1.05 && s1.fl > 0, 'shake on: no shake, zoom or flash', s1); chk(s0.mx === 0 && s0.z === 1 && s0.fl <= 0, 'shake off still moves the picture', s0);
  await p.evaluate(() => COMFORT.setTo('shake', true));

  // ---- pause screen: O opens over the paused fight, the fight stays paused, Esc goes back to the pause screen
  await p.keyboard.press('KeyP'); await p.waitForFunction(() => document.getElementById('cfOpen').style.display === 'block');
  if (OUT) await p.screenshot({ path: OUT + '/pause.png' });
  await p.click('#cfOpen'); chk(await open(p), 'click on Settings (pause)');
  const f0 = await p.evaluate(() => g.frame);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(400); chk(await p.evaluate(f => paused && g.frame === f, f0), 'the fight ran behind the panel after the tab came back');
  await p.keyboard.press('Escape'); chk(await p.evaluate(() => paused && scene === 'fight' && !COMFORT.isOpen), 'Esc on the panel should return to the pause screen');
  await p.keyboard.press('KeyP'); await p.waitForFunction(() => !paused && document.getElementById('cfOpen').style.display === 'none');
  await p.keyboard.press('KeyO'); chk(!await open(p), 'O in a running fight must stay a fight key');

  // ---- Space jumps like W (leo 2026-12-23) and does one thing at a time
  const jumped = async k => { await p.waitForFunction(() => g.f[0].y === 0 && g.f[0].st === S.ST.IDLE, null, { timeout: 20000 }); await p.evaluate(() => { ShapeArcade.A.cpu = null; ShapeCPU.cpuInput = (g0, a, o, c, i) => { for (const q in i) i[q] = false; }; }); await p.keyboard.down(k); const ok = await p.waitForFunction(() => g.f[0].y > 5, null, { timeout: 3000 }).then(() => 1, () => 0); await p.keyboard.up(k); return ok; };
  await p.evaluate(() => { window.__c0 = ShapeCPU.cpuInput; window.__cpu = ShapeArcade.A.cpu; });
  chk(await jumped('Space'), 'Space does not jump'); chk(await jumped('KeyW'), 'W does not jump');
  await p.evaluate(() => { ShapeCPU.cpuInput = window.__c0; ShapeArcade.A.cpu = window.__cpu; });
  chk(await p.evaluate(() => { const e = new KeyboardEvent('keydown', { code: 'Space', cancelable: true, repeat: true }); dispatchEvent(e); return e.defaultPrevented; }), 'Space can scroll the page around the game');
  const late = await p.evaluate(async () => { const nx = () => new Promise(r => requestAnimationFrame(r)), hit = c => { dispatchEvent(new KeyboardEvent('keydown', { code: c })); dispatchEvent(new KeyboardEvent('keyup', { code: c })); }, out = []; await nx(); await nx();
    ShapeArcade.A.endState = 'done'; scene = 'end'; hit('Space'); out.push(scene); await new Promise(r => setTimeout(r, 900)); hit('Space'); out.push(scene); scene = 'fight'; await nx(); await nx(); scene = 'end'; hit('Enter'); out.push(scene); scene = 'fight'; await nx(); await nx(); scene = 'menu'; const m0 = ShapeArcade.A.menu; hit('ArrowDown'); out.push(ShapeArcade.A.menu !== m0); scene = 'fight'; await nx(); return out; });
  chk(late.join() === 'end,select,select,true', 'a jump tapped as the fight ends must not skip the end screen; later Space, any Enter and the arrows work', late);
  const maps = await p.evaluate(() => { const SC = ShapeControls, first = c => SC.codesFor(c, 'up').join(), D = SC.DEFAULT_KEYS, make = f => { const m = Object.assign({}, D); f(m); return m; }, r = { def: first(D), label: keyLabel('jump'), les: LES.text.find(t => /^Air/.test(t)) };
    const kc = m => { const c = SC.createControls({ keymap: m }); c.show(); c.t = 1; c.key('Enter'); c.t = 1; c.key('KeyR'); c.sel = 4; c.key('Enter'); c.key('Space'); return m; }; const k = kc(make(() => {})); r.taken = [k.Space, k.KeyW, k.KeyU || '-']; return r; });
  chk(maps.def === 'KeyW,Space,ArrowUp' && maps.label === 'W or Space' && /W or Space/.test(maps.les || ''), 'jump keys shown', maps); chk(maps.taken.join() === 'lp,up,-', 'Space rebound to LP: W must still jump and U must not', maps.taken);
  // ---- clock: whole after every bar redraw, both sides
  const clockCut = () => p.evaluate(() => { paused = true; const cut = []; g.f[0].hp = g.f[1].hp = 100; drawHud(); const px = () => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#808080'; cx.fillRect(0, 0, 960, 90); drawHud(); return cx.getImageData(456, 0, 48, 90).data; };
    const a = px(); for (const i of [0, 1]) { g.f[i].hp -= 7; const z = px(); let d = 0; for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] - z[k]) > 8) d++; cut.push(d); } return cut; });
  const clock = await clockCut();
  // the same with the wide font of a Linux machine
  await p.evaluate(() => { const H = HUD.HUD_CFG; for (const k of ['F_NAME', 'F_GAUGE', 'F_READY', 'F_CLOCK']) H[k] = H[k].replace('system-ui', '"DejaVu Sans"'); HUD.refresh(); });
  clock.push(...await clockCut());
  chk(clock.every(d => d === 0), 'a bar redraw changed the clock (pixels, left and right side)', clock);

  // ---- command list and super prompt: arrows follow the side
  const cmd = await p.evaluate(() => { const r = [], P2 = CanvasRenderingContext2D.prototype, f = P2.fillText, seen = []; for (const s of [1, -1]) { g.f[0].face = s; g.tiles.fill(-1); g.tiles.fill(0, 0, ShapeSim.CONFIG.TILES * ShapeSim.CONFIG.SUPER_SHARE); seen.length = 0; P2.fillText = function (t) { if (/^READY:/.test(t)) seen.push(t); return f.apply(this, arguments); }; draw(); P2.fillText = f;
    CTL.show(myPainter()); const k = CTL.shownCmd; r.push({ sp: k.find(t => /^special:/.test(t)), bk: k.find(t => /^back:/.test(t)), foot: k.find(t => /^Arrows/.test(t)), hud: seen[0] || '' }); CTL.open = false; } g.tiles.fill(-1); return r; });
  chk(/\u2193\|\u2198\|\u2192/.test(cmd[0].sp) && /\u2193\|\u2199\|\u2190/.test(cmd[0].bk) && /on the right/.test(cmd[0].foot) && /\u2192/.test(cmd[0].hud) && !/\u2190/.test(cmd[0].hud), 'command list, rival on the right', cmd[0]);
  chk(/\u2193\|\u2199\|\u2190/.test(cmd[1].sp) && /\u2193\|\u2198\|\u2192/.test(cmd[1].bk) && /on the left/.test(cmd[1].foot) && /\u2190/.test(cmd[1].hud) && !/\u2192/.test(cmd[1].hud), 'command list, rival on the left', cmd[1]);

  // ---- floor marks: greyscale only (no colour at all), your tile and the rival's tell apart in every match-up with colour-blind help on
  await p.evaluate(() => { g.f[0].face = 1; COMFORT.setTo('cb', true); });
  const gap = await p.evaluate(async () => { const out = [], load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = VIEW.STAGE_DIR + s + '.webp'; }), art = {}; for (const q of P) art[q.id] = await load('tiles_' + q.id);
    const row = (id, o) => { const c = document.createElement('canvas'); c.width = 56; c.height = 47; const k = c.getContext('2d'); k.drawImage(art[id], 0, 0, 56, 47, 0, 0, 56, 47); k.drawImage(COMFORT.mark(o), 0, 0); const d = k.getImageData(0, 3, 56, 1).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; lo = Math.min(lo, l); hi = Math.max(hi, l); } return hi - lo; };
    for (const a of P) out.push([a.id, Math.round(row(a.id, 0)), Math.round(row(a.id, 1))]); return out; });
  chk(gap.every(x => x[1] < 5 && x[2] > 200), 'edge row light range: yours must be even, the rival\'s striped', gap);
  const baked = () => p.evaluate(() => { for (let i = 0; i < 32; i++) g.tiles[i] = i < 16 ? 0 : 1; for (let i = 0; i < 40; i++) stageTiles(0.05); const d = STG.cctx.getImageData(0, 3, STG.cache.width, 1).data, w = STG.cache.width; const u = (a, b) => { let lo = 255, hi = 0; for (let x = a; x < b; x++) { const l = d[x * 4]; lo = Math.min(lo, l); hi = Math.max(hi, l); } return hi - lo; }; return [u(4, w / 2 - 60), u(w / 2 + 60, w - 4)]; });
  const bk = await baked(); chk(bk[0] < 5 && bk[1] > 200, 'marks are not on the real floor', bk);
  const h1 = await p.evaluate(() => STG.cache.toDataURL()); await p.evaluate(() => COMFORT.setTo('cb', false)); const h0 = await p.evaluate(() => STG.cache.toDataURL());
  // ---- leo 2026-12-23: Nocturne against Namiko is told apart in the normal look too, by light and dark, and no other pair changes
  const pair = await p.evaluate(() => { const d = STG.cctx.getImageData(0, 0, STG.cache.width, STG.cache.height).data, w = STG.cache.width, h = STG.cache.height, m = (a, b) => { let s = 0, n = 0; for (let y = 5; y < h - 5; y++) for (let x = a; x < b; x++) { const i = (y * w + x) * 4; s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n++; } return Math.round(s / n); };
    const other = []; for (const a of P) for (const z of P) if (COMFORT.tileArt(a.id, z.id) !== 'tiles_' + a.id) other.push(a.id + '>' + z.id); return { mine: m(4, w / 2 - 60), rival: m(w / 2 + 60, w - 4), other }; });
  chk(pair.rival - pair.mine > 80 && pair.other.join() === 'wave>swirl', 'normal look, Nocturne against Namiko', pair);
  chk(h0 !== h1, 'switching the help off left the marks on the floor');
  if (OUT) for (const [name, cb, cl, a, z] of [['before', 0, 0, 0, 4], ['after', 0, 1, 0, 4], ['cb', 1, 0, 0, 4], ['cb-dot', 1, 0, 6, 1], ['same-before', 0, 0, 4, 4], ['same-after', 0, 1, 4, 4]]) {
    await p.evaluate(([cb, cl]) => { COMFORT.setTo('cb', !!cb); COMFORT.CFG.CLASH_ON = !!cl; }, [cb, cl]);
    if (a === z) await p.evaluate(a => { cardOpen = false; paused = false; ShapeArcade.A.mode = 'cpu'; const o = P[a].id; pick = cpu = a; STG.id = ''; STG.ready = 0; S.resetRound(g, a, a); loadStage(o, o, o); newRound(); bannerT = 0; scene = 'fight'; }, a); else await fight(p, a, z);
    await p.waitForFunction(() => STG.ready >= 4);
    const url2 = await p.evaluate(() => { paused = true; g.f[0].hp = 62; g.f[1].hp = 24; g.f[0].x = g.f[1].x - 190; g.f[0].st = g.f[1].st = 0; g.f[0].face = 1; g.f[1].face = -1; for (let i = 0; i < 32; i++) g.tiles[i] = [0, 0, 1, 1, 0, 0, 0, 1][i & 7]; camUpdate(1); for (let i = 0; i < 40; i++) stageTiles(0.05); for (let i = 0; i < 200; i++) { g.frame++; drawHud(); } const pz = paused; paused = false; draw(); paused = pz; return cv.toDataURL(); });
    fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(url2.split(',')[1], 'base64'));
  }
  // ---- the fight itself: same seed, same inputs, same result with every setting changed
  const hash = await p.evaluate(() => { paused = true; const run = () => { const m = ShapeModes.makeMatch(ShapeSim, ShapeSim.makeGame ? ShapeSim.makeGame() : g); ShapeModes.matchStart(m, 0, 4); const r = ShapeBot.rng(7), x = ShapeBot.makeBot(ShapeBot.PROFILES.average, r), y = ShapeBot.makeBot(ShapeBot.PROFILES.average, r), G = m.g || g, i0 = Object.assign({}, inp[0]), i1 = Object.assign({}, inp[1]); let h = 7;
      for (let i = 0; i < 1500; i++) { ShapeBot.botInput(G, G.f[0], G.f[1], x, i0); ShapeBot.botInput(G, G.f[1], G.f[0], y, i1); ShapeModes.matchStep(m, i0, i1); h = (h * 31 + Math.round(G.f[0].x * 8 + G.f[1].x * 3 + G.f[0].hp * 5 + G.f[1].hp)) | 0; } return h; };
    COMFORT.setTo('cb', false); COMFORT.setTo('shake', true); const a = run(); COMFORT.setTo('cb', true); COMFORT.setTo('shake', false); COMFORT.setTo('mus', 0); COMFORT.setTo('fx', 0); return [a, run()]; });
  chk(hash[0] === hash[1], 'the settings changed the fight', hash);
  // a key map saved by an earlier version: Space is added only where the player left it free
  for (const [own, want] of [[null, 'up'], ['hk', 'hk']]) {
    await p.evaluate(own => { const m = Object.assign({}, ShapeControls.DEFAULT_KEYS); delete m.Space; delete m.KeyW; m.KeyT = 'up'; if (own) { m.Space = own; } localStorage.setItem('shapeup.keys.v1', JSON.stringify(m)); }, own);
    await p.reload(); await p.waitForFunction(() => typeof COMFORT !== 'undefined' && STG); const k = await p.evaluate(() => [KEYMAP.Space, KEYMAP.KeyT, KEYMAP.KeyW || '-', keyLabel('jump')]);
    chk(k.join() === [want, 'up', '-', own ? 'T' : 'T or Space'].join(), 'saved key map, Space ' + (own || 'free'), k);
  }
  await p.context().close();
  }

  // ---- gamepad alone: settings from the menu and from the pause screen
  if (on('pad')) {
  p = await start({ viewport: { width: 1280, height: 720 } }, true); await menu(p); await p.evaluate(() => dispatchEvent(new Event('gamepadconnected')));
  const pad = async i => { for (const d of [true, false]) { await p.evaluate(([i, d]) => { __pad.buttons[i].pressed = d; }, [i, d]); await p.waitForTimeout(90); } };
  await pad(3); chk(await open(p), 'gamepad Y on the menu'); await pad(14); await pad(13); await pad(13); await pad(0);
  let v = await V(p); chk(v.mus === 90 && v.shake === false, 'gamepad on the panel', v);
  await pad(1); chk(!await open(p) && await p.evaluate(() => scene) === 'menu', 'gamepad B should close to the menu');
  await fight(p, 0, 4); await pad(3); chk(!await open(p) && !await p.evaluate(() => paused), 'gamepad Y in a fight must stay an attack');
  await pad(9); chk(await p.evaluate(() => paused), 'gamepad Start did not pause'); if (OUT) await p.screenshot({ path: OUT + '/pause-pad.png' });
  await pad(3); chk(await open(p), 'gamepad Y on the pause screen'); await pad(1); await pad(9); chk(await p.evaluate(() => !paused && scene === 'fight' && !keys.left && !keys.up), 'gamepad Start did not resume');
  await p.context().close();
  }

  // ---- phones: real taps, every target 44 px or more, all on screen
  if (on('phone')) for (const [w, h] of [[390, 844], [844, 390], [360, 640]]) {
    p = await start(Object.assign({}, devices['Pixel 7'], { viewport: { width: w, height: h } })); await menu(p); const tag = `phone ${w}x${h}`;
    for (const where of ['menu', 'pause']) {
      if (where === 'pause') { await fight(p, 0, 4); await p.evaluate(() => { paused = true; }); await p.waitForTimeout(200); }
      // PHONE1: Settings stands on the phone's own menu page and, upright, in the bar under the paused picture
      const SET = await p.evaluate(w => { const e = w === 'menu' ? document.querySelectorAll('#ph .more button')[3] : PHONE.up ? document.querySelectorAll('#phb button')[2] : document.getElementById('cfOpen'); if (e && !e.id) e.id = 'cfPhone'; return e ? '#' + e.id : '#none'; }, where);
      const r = await p.evaluate(s => { const q = document.querySelector(s).getBoundingClientRect(), hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { w: q.width, h: q.height, in: q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, top: hit && '#' + hit.id }; }, SET);
      chk(r.w >= 44 && r.h >= 44 && r.in && r.top === SET, `${tag} ${where}: Settings button`, r);
      if (OUT) await p.screenshot({ path: `${OUT}/phone-${w}-${where}.png` });
      await p.tap(SET); chk(await open(p), `${tag} ${where}: tap did not open`);
      const small = await p.evaluate(() => [...document.querySelectorAll('#cfBox input,#cfBox button')].map(e => { const q = e.getBoundingClientRect(); return [e.id || e.className, q.width, q.height]; }).filter(x => x[1] < 44 || x[2] < 44)); chk(!small.length, `${tag}: targets under 44 px`, small);
      const dn = await p.evaluate(() => { const q = document.querySelector('#cfBox .done').getBoundingClientRect(); return q.bottom <= innerHeight && q.top >= 0; }); chk(dn, `${tag}: Done is off the screen when the panel opens`);
      const wide = await p.evaluate(() => { const x = document.getElementById('cfBox'); return x.scrollWidth - x.clientWidth; }); chk(wide <= 0, `${tag}: panel wider than the screen`, wide);
      const was = (await V(p)).cb; await p.locator('#cfCb').tap(); chk((await V(p)).cb === !was, `${tag}: colour-blind switch by tap`);
      if (OUT) await p.screenshot({ path: `${OUT}/phone-${w}-panel.png` });
      await p.locator('#cfBox .done').tap(); chk(!await open(p), `${tag}: Done by tap`);
    }
    await p.context().close();
  }
  chk(!errs.length, 'page errors', errs.slice(0, 3));
  await b.close(); srv.close(); console.log(`COMFORT CHECK ${PART}: ${bad ? 'FAIL ' + bad : 'PASS'} (${n - bad} of ${n})`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('COMFORT CHECK: FAIL', e.message); process.exit(1); });
