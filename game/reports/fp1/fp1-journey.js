// FP1 fresh-player journey (game-instruction-audit): plays the EXACT shipped build (reports/fp1/build/index.html,
// sha256 = artifact index.html) with real keys or real touches, doing only what the screen says.
// Usage: node reports/fp1/fp1-journey.js <profile> <out dir>
// profiles: key-literal, key-misread, touch-literal, touch-portrait
// Output: <out>/<profile>.json (steps with expect/actual/ok) and <out>/<profile>-NN-name.png (screenshots at the moment in question)
'use strict';
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, 'build');
const PROFILE = process.argv[2] || 'key-literal', OUT = process.argv[3] || 'out-fp1';
fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.js': 'text/javascript', '.txt': 'text/plain' };
const PORT = (process.env.MUT ? 8800 : 8790) + ['key-literal', 'key-misread', 'touch-literal', 'touch-portrait'].indexOf(PROFILE);
// MUT=all: one patch per finding (pause on touch, dash window, training P, portrait buttons); each must flip its step to OK
const MUTS = [
  ['cardOpen = false; if (!cardFromPause) scene = \'menu\';', 'cardOpen = false; if (cardFromPause) paused = false; if (!cardFromPause) scene = \'menu\';'],
  ['DASH_TAP: 10,', 'DASH_TAP: 16,'],
  ["if (A.mode === 'training' && (c === 'Escape' || c === 'KeyP')) { back(); return true; }", "if (A.mode === 'training' && c === 'Escape') { back(); return true; }"],
  ['</head>', '<style>#touch{flex-wrap:wrap!important}#touch>div{flex-wrap:wrap}</style></head>'],
];
const MUT = process.env.MUT === 'all';
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  if (MUT && p === '/index.html') { let h = fs.readFileSync(f, 'utf8'); for (const [a, b] of MUTS) { const n = h.split(a).length - 1; console.log('MUT ' + (n ? 'applied' : 'NOT FOUND') + ': ' + a.slice(0, 50)); h = h.split(a).join(b); } r.writeHead(200, { 'content-type': 'text/html' }); return r.end(h); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const log = { profile: PROFILE, mut: process.env.MUT || '', steps: [], errors: [] };
let shotN = 0;
(async () => {
  const b = await chromium.launch();
  const touch = PROFILE.startsWith('touch');
  const ctxOpt = touch ? (PROFILE === 'touch-portrait' ? { ...devices['Pixel 7'] } : { ...devices['Pixel 7 landscape'] }) : { viewport: { width: 1280, height: 720 } };
  const ctx = await b.newContext(ctxOpt); const pg = await ctx.newPage();
  pg.on('pageerror', e => log.errors.push(e.message));
  await pg.goto(`http://localhost:${PORT}/`);
  const K = pg.keyboard, wait = ms => pg.waitForTimeout(ms), ev = (f, a) => pg.evaluate(f, a);
  const state = () => ev(() => ({ scene, paused, cardOpen, mode: ShapeArcade.A.mode, endState: ShapeArcade.A.endState, les: typeof LES !== 'undefined' ? LES.i : -1, lesText: LES.text[LES.i] || LES.all, page: CTL && CTL.page, dx: g && g.f ? Math.round(g.f[1].x - g.f[0].x) : 0, face: g && g.f ? g.f[0].face : 0, hp: g && g.f ? [g.f[0].hp, g.f[1].hp] : [], wins: wins.slice(), diff: ShapeArcade.MO ? '' : '' }));
  const shot = async (name) => { const f = `${PROFILE}${MUT ? '-mut' : ''}-${String(++shotN).padStart(2, '0')}-${name}.png`; await pg.screenshot({ path: path.join(OUT, f) }); return f; };
  const step = async (id, expect, ok, extra = {}) => { const s = await state(); const e = { id, expect, ok: !!ok, state: s, ...extra }; log.steps.push(e); console.log(`${ok ? 'OK  ' : 'MISS'} ${id}: ${expect}  [scene ${s.scene}${s.mode ? ' mode ' + s.mode : ''}]`); return ok; };
  const read = async (text) => wait(Math.round((String(text).split(/\s+/).length / 3 + 0.4) * 1000));
  const tap = async (k, ms = 70) => { await K.down(k); await wait(ms); await K.up(k); };
  // touch: tap the canvas at game coords (960 x 540), and press/hold the on-screen buttons with real touch points (CDP)
  const cdp = touch ? await ctx.newCDPSession(pg) : null;
  const toPage = (x, y) => ev(([x, y]) => { const r = cv.getBoundingClientRect(); return [r.left + x / 960 * r.width, r.top + y / 540 * r.height]; }, [x, y]);
  const btnXY = (k) => ev(k => { const e = k === '?' ? [...document.querySelectorAll('button')].find(b => b.textContent === '?') : document.querySelector('#touch button[data-k="' + k + '"]'); if (!e) return null; const r = e.getBoundingClientRect(); if (!r.width) return null; return [r.left + r.width / 2, r.top + r.height / 2]; }, k);
  const touches = {};
  const tsend = async (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: Object.values(touches) });
  const tdown = async (id, xy) => { touches[id] = { x: xy[0], y: xy[1], id: Object.keys(touches).length + 1 }; await tsend('touchStart'); };
  const tmove = async (id, xy) => { touches[id].x = xy[0]; touches[id].y = xy[1]; await tsend('touchMove'); };
  const tup = async (id) => { const t = touches[id]; delete touches[id]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: Object.values(touches) }); return t; };
  const ttap = async (xy, ms = 60) => { await tdown('t', xy); await wait(ms); await tup('t'); };
  const tapGame = async (x, y) => ttap(await toPage(x, y));
  const press = async (k, ms = 70) => { if (!touch) return tap(KEY[k], ms); const xy = await btnXY(k); if (!xy) return false; await ttap(xy, ms); return true; };
  const hold = async (k) => { if (!touch) return K.down(KEY[k]); await tdown(k, await btnXY(k)); };
  const release = async (k) => { if (!touch) return K.up(KEY[k]); if (touches[k]) await tup(k); };
  const KEY = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyJ', special: 'KeyK', defence: 'KeyL', sup: 'KeyI', throw: 'KeyU' };
  const confirm = async () => touch ? tapGame(480, 270) : tap('Enter');
  const until = async (f, a, ms) => pg.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);

  // ---------- 1. opening: literal reader watches it all, then does what the prompt says ----------
  await wait(1500);
  await shot('opening-line1');
  const sawPrompt = await until(() => scene === 'opening' && OPN && OPN.st ? OPN.st.atTitle : true, null, 25000);
  await wait(19000 - 1500);
  await shot('opening-title');
  await confirm();
  await step('opening', 'prompt "Press Enter or tap" opens the controls card', await until(() => scene === 'controls' || cardOpen, null, 3000));
  // ---------- 2. controls card, page 1 then MORE MOVES ----------
  await wait(800); await shot('card-page1');
  await read('HOW TO FIGHT Walk Jump add a direction to leap Block hold AWAY from your rival Light attack fast poke Special signature attack Defence reflect wall or armour Super when your Shape bar is white The Shape bar Land hits to repaint the stage in your style');
  await confirm(); await wait(500); await shot('card-page2');
  await step('card-page', 'Enter/tap turns to MORE MOVES (card still open)', await ev(() => cardOpen));
  await read('Crouch hold Add AWAY for a low guard block jump attacks standing Dash tap toward twice Air attack light while in the air Throw up close beats any guard Break a throw defence when grabbed Combo light then special as the poke hits Motion down down-forward forward special');
  await confirm();
  await step('card-close', 'second Enter/tap closes the card and shows the menu', await until(() => scene === 'menu' && !cardOpen, null, 3000));
  await wait(1500); await shot('menu');

  // menu helpers: keyboard = arrows + Enter (as MENU_KEYS says); touch = tap the row (first tap selects, second starts)
  const MENU = await ev(() => ShapeArcade.AR_CONFIG.MODES.filter(m => m !== 'local' || ShapeArcade.AR_CONFIG.LOCAL_2P));
  const menuGo = async (mode) => {
    const i = MENU.indexOf(mode);
    if (touch) { await tapGame(480, 196 + i * 62 + 25); await wait(300); const started = await ev(() => scene !== 'menu'); await step('menu-tap-once-' + mode, 'one tap on a menu row starts it (no text says tap twice)', started); if (!started) { await tapGame(480, 196 + i * 62 + 25); } return; }
    for (let n = 0; n < 8 && await ev(() => ShapeArcade.A.menu) !== i; n++) { await tap('ArrowDown'); await wait(150); }
    await tap('Enter');
  };
  // touch: the menu says "(left/right to change)" for CPU difficulty: a touch player has no left/right here
  if (touch) {
    const d0 = await ev(() => localStorage.getItem('shapeup.difficulty'));
    await tapGame(380, 462); await wait(200); await tapGame(580, 462); await wait(200);
    const btn = await btnXY('left');
    if (btn) await ttap(btn); await wait(200);
    await step('touch-difficulty', 'a touch player can change CPU difficulty ("left/right to change")', await ev(() => localStorage.getItem('shapeup.difficulty')) !== d0, { note: 'tapped the difficulty line both sides and the on-screen arrow' });
  }

  // ---------- 3. Training: 6 lessons, each done the way the panel text says ----------
  await menuGo('training');
  await until(() => scene === 'select', null, 3000); await wait(1500); await shot('select-training');
  // the select screen says only "choose your painter": literal = Enter on keyboard, ONE tap on a card on touch
  if (touch) { await tapGame(60 + 97, 120 + 85); await wait(1200); const started = await ev(() => scene !== 'select'); await step('select-tap-once', 'one tap on the highlighted painter card starts the fight', started); if (!started) { await shot('select-after-one-tap'); await tapGame(60 + 97, 120 + 85); } }
  else { await tap('Enter'); }
  await step('training-start', 'training fight starts', await until(() => scene === 'fight' && ShapeArcade.A.mode === 'training', null, 15000));
  await until(() => bannerT <= 0, null, 15000); await wait(1500); await shot('lesson1');
  const doLit = {
    // "Combo: press J, then K as the poke hits": literal does it where it stands (the text does not say walk up)
    combo: async () => { await press('light', 60); await wait(90); await press('special', 80); },
    crouch: async () => { await hold('down'); await wait(600); await release('down'); },
    // "Dash: tap D twice quickly": a new player's quick double tap ~200 ms apart
    dash: async () => { await press('right', 70); await wait(130); await press('right', 70); },
    air: async () => { await press('up', 80); await wait(180); await press('light', 70); },
    throw: async () => { for (let i = 0; i < 60 && await ev(() => Math.abs(g.f[1].x - g.f[0].x)) > 75; i++) { await hold('right'); await wait(60); } await release('right'); await wait(100); await press('throw', 80); },
    // "Strong special: S, then S + D, then D + K", one step every ~150 ms
    motion: async () => { log.motionKeys = log.motionKeys || []; await hold('down'); await wait(150); log.motionKeys.push(await keysNow()); await hold('right'); await wait(150); log.motionKeys.push(await keysNow()); await release('down'); await wait(150); log.motionKeys.push(await keysNow()); await press('special', 80); await release('right'); log.motionKeys.push(await keysNow() + ' mq=' + await ev(() => g.f[0].mq)); },
  };
  // touch motion as a thumb does it: one finger slides from the down button to the right button (no lift), then K
  const keysNow0 = 0;
  const keysNow = () => ev(() => Object.keys(keys).filter(k => keys[k]).join('+') || '-');
  const touchMotionSlide = async () => { const a = await btnXY('down'), c = await btnXY('right'); await tdown('m', a); await wait(150); log.slide = [await keysNow()]; for (let i = 1; i <= 4; i++) { await tmove('m', [a[0] + (c[0] - a[0]) * i / 4, a[1] + (c[1] - a[1]) * i / 4]); await wait(30); log.slide.push(await keysNow()); } await wait(150); await press('special', 80); await tup('m'); };
  const closeIn = async (d) => { for (let i = 0; i < 80 && await ev(() => Math.abs(g.f[1].x - g.f[0].x)) > d; i++) { await hold('right'); await wait(60); } await release('right'); await wait(150); };
  const ids = await ev(() => VIEW.LESSON_LIST.map(l => l[0]));
  const ticked = async (i) => { for (let w = 0; w < 25; w++) { await wait(60); if (await ev(n => LES.tick > 0 || LES.i > n, i)) return true; } return false; };
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i], text = await ev(() => LES.text[LES.i]);
    await read(text);
    // misreading player: crosses over the dummy before the dash and motion lessons (a new player jumps a lot)
    if (PROFILE === 'key-misread' && (id === 'motion')) { for (let c = 0; c < 5 && await ev(() => g.f[0].x < g.f[1].x); c++) { await closeIn(60); await K.down('KeyD'); await K.down('KeyW'); await wait(80); await K.up('KeyW'); await wait(1000); await K.up('KeyD'); await wait(400); } await step('misread-crossed', 'player is now on the right of the dummy', await ev(() => g.f[0].x > g.f[1].x)); }
    let ok = false, tries = 0;
    for (; tries < 3 && !ok; tries++) {
      if (touch && id === 'motion' && tries === 0) await touchMotionSlide(); else await doLit[id]();
      ok = await ticked(i); if (!ok) await wait(600);
    }
    const s = await state();
    await step('lesson-' + id, `literal: "${text}" ticks within 3 tries`, ok, { tries, dx: s.dx, face: s.face });
    if (!ok) {
      await shot('lesson-stuck-' + id);
      // fall back to the way that works so the journey goes on (and record what it took)
      if (id === 'combo') { await closeIn(100); for (let t = 0; t < 4 && !ok; t++) { await press('light', 40); await wait(70); await press('special', 100); ok = await ticked(i); } }
      if (id === 'dash') { for (let t = 0; t < 4 && !ok; t++) { await press('right', 40); await wait(50); await press('right', 40); ok = await ticked(i); } }
      if (id === 'motion') { if (await ev(() => g.f[0].x > g.f[1].x)) { await hold('left'); await wait(900); await release('left'); } for (let t = 0; t < 3 && !ok; t++) { await doLit.motion(); ok = await ticked(i); } if (!ok) { await ev(() => { LES.i++; }); } }
      if (id === 'air' || id === 'throw' || id === 'crouch') { for (let t = 0; t < 3 && !ok; t++) { await doLit[id](); ok = await ticked(i); } }
      await step('lesson-' + id + '-fallback', 'lesson ticks when done the expert way (walk close, faster taps, face right)', ok);
    }
    await until(n => LES.i === n, i + 1, 5000); await wait(400);
    if (i === 0) await shot('lesson2');
  }
  await wait(800); await shot('lessons-all-done');
  const allText = await ev(() => LES.all);
  await read(allText);
  // misreading player: the card said "Pause: P or Esc": presses P to pause in Training
  if (PROFILE === 'key-misread') {
    await tap('KeyP'); await wait(500);
    await step('training-pause-P', 'P pauses Training (card: "Pause: P or Esc. See this card again: pause, then C")', await ev(() => scene === 'fight' && paused));
    await shot('training-after-P');
  } else if (touch) {
    // "All moves learned! Keep practising, or press ? for the menu"
    const q = await btnXY('?');
    if (q) await ttap(q); await wait(800); await shot('training-after-help');
    // P1 text: "All moves learned! To leave: ?, then Menu". Card says "Tap: continue"; then the pause screen shows Resume / Menu buttons
    await step('training-exit-help-card', 'pressing ? opens the card (the panel says ?, then Menu)', await ev(() => cardOpen));
    // the card has two pages: 'Tap: more moves', then 'Tap: continue'
    for (let i = 0; i < 3 && await ev(() => cardOpen); i++) { await read(await ev(() => CTL.page ? 'Tap: continue' : 'Tap: more moves')); await tapGame(480, 270); await wait(400); }
    await shot('training-pause-screen');
    const mz = await ev(() => { const b = VIEW.PAUSE_MENU_BOX; return [b[0] + b[2] / 2, b[1] + b[3] / 2, VIEW.PAUSE_MENU]; });
    await read(mz[2]); await tapGame(mz[0], mz[1]); await wait(500);
    await step('training-exit-touch-any', 'tapping the button labelled Menu leaves Training', await ev(() => scene === 'menu' && !paused));
    if (await ev(() => scene !== 'menu')) { await ev(() => ShapeArcade.key({ code: 'Escape' })); await wait(300); }
  } else {
    await tap('Escape');
    await step('training-exit', 'Esc (as the panel says) goes to the menu', await until(() => scene === 'menu', null, 3000));
  }
  if (await ev(() => scene !== 'menu')) { await ev(() => { ShapeArcade.key({ code: 'Escape' }); }); await wait(300); }
  log.forcedUnpause = await ev(() => paused); await ev(() => { paused = false; });

  // ---------- 4. Arcade ladder: fight 1 played by a new player who mashes the light key and walks in ----------
  const mash = async (secs, aggressive = true) => {
    const t0 = Date.now();
    while (Date.now() - t0 < secs * 1000 && await ev(() => scene === 'fight')) {
      const d = await ev(() => Math.abs(g.f[1].x - g.f[0].x));
      if (aggressive && d > 110) { await hold('right'); await wait(120); await release('right'); }
      else await press('light', 50);
      await wait(90);
    }
  };
  await menuGo('arcade');
  await until(() => scene === 'select', null, 3000); await wait(800);
  if (touch) { await tapGame(60 + 97, 120 + 85); await wait(600); if (await ev(() => scene === 'select')) await tapGame(60 + 97, 120 + 85); } else await tap('Enter');
  await step('ladder-screen', 'picking a painter in Arcade shows the ladder card', await until(() => scene === 'ladder', null, 5000));
  await wait(1000); await shot('ladder');
  await read('Arcade fight 1 of 6 Seven styles. One canvas. Each painter swears their way of seeing is the best. There cannot be two bests. Next rival Enter fight Esc menu');
  await confirm();
  await step('ladder-fight', 'Enter/tap on the ladder starts fight 1', await until(() => scene === 'fight', null, 10000));
  await until(() => bannerT <= 0, null, 15000); await wait(300); await shot('arcade-fight');
  // a fresh player who only stands still (touch-portrait) or mashes (others); cap 200 s of real time
  await mash(280, PROFILE !== 'touch-portrait');
  const arcEnd = await ev(() => ({ scene, endState: ShapeArcade.A.endState, wins: wins.slice() }));
  await step('arcade-result', 'arcade fight 1 ends (win -> ladder card 2, loss -> retry screen)', arcEnd.scene !== 'fight', { result: arcEnd });
  await wait(800); await shot('arcade-end');
  if (arcEnd.scene === 'end') {
    if (touch) {
      // "Enter: continue (retry this fight)    Esc: menu": a touch player taps: retry. Can they ever reach the menu?
      await tapGame(480, 270); await wait(1500);
      const s1 = await ev(() => scene);
      await step('arcade-touch-retry', 'tap on the loss screen retries (the only option a touch player has)', s1 === 'fight');
      await step('arcade-touch-menu', 'a touch player can reach the menu from the arcade loss screen ("Esc: menu")', false, { note: 'no Esc, no on-screen back: taps only retry; checked: tap(x,y) on scene end = key Enter' });
      await ev(() => { scene = 'menu'; ShapeArcade.A.mode = ''; });
    } else {
      await tap('Escape');
      await step('arcade-esc-menu', 'Esc on the loss screen goes to the menu', await until(() => scene === 'menu', null, 3000));
    }
  } else if (arcEnd.scene === 'ladder') {
    if (!touch) { await tap('Escape'); } else { await ev(() => { ShapeArcade.key({ code: 'Escape' }); }); }
    await until(() => scene === 'menu', null, 3000);
  }

  // ---------- 5. Versus CPU, pause, controls card from pause, end screen and rematch ----------
  if (await ev(() => scene !== 'menu')) await ev(() => { scene = 'menu'; });
  await wait(500);
  await menuGo('cpu');
  await until(() => scene === 'select', null, 3000); await wait(800);
  if (touch) { await tapGame(60 + 215 + 97, 120 + 85); await wait(400); await tapGame(60 + 215 + 97, 120 + 85); }
  else { await tap('ArrowRight'); await wait(200); await tap('Enter'); }
  await step('cpu-start', 'versus CPU fight starts with the second painter', await until(() => scene === 'fight' && ShapeArcade.A.mode === 'cpu', null, 15000));
  await until(() => bannerT <= 0, null, 15000); await wait(400);
  await shot('cpu-fight-strip');
  await mash(6);
  if (touch) {
    const q = await btnXY('?'); if (q) await ttap(q); await wait(600); await shot('cpu-help-card');
    await step('cpu-touch-help', '? pauses and shows the card', await ev(() => paused && cardOpen));
    // card: "Tap: continue" -> pause screen with Resume / Menu buttons; a literal player taps the one labelled Resume
    for (let i = 0; i < 3 && await ev(() => cardOpen); i++) { await read(await ev(() => CTL.page ? 'Tap: continue' : 'Tap: more moves')); await tapGame(480, 270); await wait(400); }
    await shot('cpu-pause-screen');
    await step('cpu-touch-card-closed', 'Tap: more moves, then Tap: continue closes the card onto a pause screen', await ev(() => !cardOpen && paused));
    await tapGame(480, 240); await wait(300);
    await step('cpu-touch-stray', 'a tap on the Paused title does not drop the match', await ev(() => scene === 'fight' && paused));
    const rz = await ev(() => { const b = VIEW.PAUSE_RESUME_BOX; return [b[0] + b[2] / 2, b[1] + b[3] / 2, VIEW.PAUSE_RESUME]; });
    await read(rz[2]); await tapGame(rz[0], rz[1]); await wait(600);
    await step('cpu-touch-unpause', 'tapping the button labelled Resume resumes the fight', await ev(() => scene === 'fight' && !paused), { state: await state() });
    if (await ev(() => paused)) await ev(() => { paused = false; });
  } else {
    await tap('KeyP'); await wait(500); await shot('cpu-paused');
    await step('cpu-pause', 'P pauses', await ev(() => paused));
    await tap('KeyC'); await wait(500);
    await step('cpu-card', 'C on pause shows the controls card', await ev(() => cardOpen)); await shot('cpu-card-from-pause');
    await tap('Enter'); await wait(300); await tap('Enter'); await wait(400);
    await step('cpu-card-close', 'Enter, Enter closes the card back to the paused fight', await ev(() => !cardOpen && paused));
    await tap('KeyP'); await wait(300);
    await step('cpu-resume', 'P resumes', await ev(() => !paused));
  }
  await mash(200);
  await step('cpu-end', 'versus CPU match ends', await ev(() => scene === 'end'), { wins: await ev(() => wins.slice()) });
  await wait(800); await shot('cpu-end');
  await read('shapes up Enter or tap choose again');
  await confirm();
  await step('cpu-again', '"Enter or tap: choose again" goes to the painter select (rematch path)', await until(() => scene === 'select', null, 3000));
  await wait(600); await shot('cpu-again-select');
  if (touch) { await tapGame(60 + 215 + 97, 120 + 85); } else await tap('Enter');
  await step('cpu-rematch', 'picking the same painter again starts a rematch with the same mode', await until(() => scene === 'fight' && ShapeArcade.A.mode === 'cpu', null, 15000));
  if (!touch) { await until(() => bannerT <= 0, null, 15000); await tap('Escape'); await wait(300); await step('cpu-esc', 'Esc in a CPU fight pauses (no menu exit is offered on the pause screen)', await ev(() => paused)); }
  log.errors.length || console.log('page errors: 0');
  fs.writeFileSync(path.join(OUT, PROFILE + (MUT ? '-mut' : '') + '.json'), JSON.stringify(log, null, 1));
  const miss = log.steps.filter(s => !s.ok).length;
  console.log(`${PROFILE}: ${log.steps.length - miss} of ${log.steps.length} steps as the screen says; page errors ${log.errors.length}`);
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL crash ' + (e && e.stack || e)); try { fs.writeFileSync(path.join(OUT, PROFILE + (MUT ? '-mut' : '') + '.json'), JSON.stringify(log, null, 1)); } catch (x) {} process.exit(1); });
