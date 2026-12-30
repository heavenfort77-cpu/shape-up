// Phone screens check (PHONE1, leo 2026-12-30: a build went out with screens too small to read on a phone).
// The game is played sideways (leo 2026-12-30): an upright phone must show the turn card and nothing else, and the game must wait behind it (part "turn").
// Walks every screen a new player meets on a phone, from the opening through the first fight, Training, Settings and the end screens, and measures each one:
// words at least 12 px tall, buttons at least 44 px, nothing cut off, nothing outside the screen, no card or button on top of another.
// Words painted on the picture count too: their size on the glass is measured as they are painted.
// Usage: node tools/phone-check.js [outdir|-] [640x360 740x360w turn ...]     MUT=old (the old small screens) | cut (a card wider than its box) | tall (small text on the choice page) | pads (the arena does not slide away from the buttons) | pull (the camera does not step back) plants a fault: the check must fail
'use strict';
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), serve = require('./serve.js');
const G = path.join(__dirname, '..'), OUT = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : '', MUT = process.env.MUT || '';
const SIZES = process.argv.length > 3 ? process.argv.slice(3) : ['568x320', '640x360', '740x360w', '844x390', '932x430', 'turn'];
// smallest words (px): on the page and in the touch buttons, painted on the picture; smallest button (px)
const MIN = 11.9, MIN_PAD = 11.4, MIN_BTN = 44;
// painted words that may be smaller: the clock and the bar's own marks are read as shapes
// (and the line of all letters that loads the font under the VS picture is no text)
const SHAPES = /^(\d{1,3}|MASTERSTROKE)$|#\$%&/;
// the bars' own words on a phone held sideways stay as leo approved them (HUD1), down to this (px)
const MIN_HUD = 8;
const fails = []; let n = 0; const chk = (c, m) => { n++; if (!c) { fails.push(m); console.log('FAIL ' + m); } };
const HOOK = () => {
  window.INK = null;
  const P = CanvasRenderingContext2D.prototype, f = P.fillText;
  P.fillText = function (t, x, y, m) {
    if (window.INK && this.canvas.id === 'c' && this.globalAlpha > 0.05) {
      const px = +(/(\d+(?:\.\d+)?)px/.exec(this.font) || [0, 0])[1], T = this.getTransform(), w = this.measureText(t).width, sq = m && w > m ? m / w : 1, k = Math.hypot(T.a, T.b) * this.canvas.getBoundingClientRect().width / this.canvas.width;
      INK.set(String(t), [px * k, sq]);
    }
    return f.apply(this, arguments);
  };
};
// measured in the page: everything readable that is on show
const LOOKS = () => {
  const out = [], vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > 0.3 && s.display !== 'none'; }, box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const top = (e, r) => { const x = Math.max(1, Math.min(innerWidth - 1, (r[0] + r[2]) / 2)), y = Math.max(1, Math.min(innerHeight - 1, (r[1] + r[3]) / 2)), h = document.elementFromPoint(x, y); return !h || h === e || e.contains(h) || h.contains(e) || getComputedStyle(e).pointerEvents === 'none'; };
  const cards = [];
  for (const e of document.querySelectorAll('body *')) {
    if (/^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || !vis(e)) continue;
    const r = box(e), own = [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()), btn = e.tagName === 'BUTTON', name = (e.id ? '#' + e.id + ' ' : '') + '"' + e.textContent.trim().slice(0, 24) + '"', pad = !!e.closest('#touch');
    let scroll = null; for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { scroll = p; break; }
    if (!own && !btn && !/^(teach|lesson|phn)$/.test(e.id)) continue;
    if (!top(e, r) && !pad) continue;
    if (own) out.push(['size', name, parseFloat(getComputedStyle(e).fontSize), pad]);
    if (btn && !(pad && e.offsetParent === null)) out.push(['button', name, Math.min(r[2] - r[0], r[3] - r[1])]);
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline') out.push(['cut', name, e.scrollWidth - e.clientWidth]);
    if (e.scrollHeight > e.clientHeight + 3 && btn) out.push(['cut', name, e.scrollHeight - e.clientHeight]);
    if (r[0] < -1 || r[2] > innerWidth + 1 || (!scroll && (r[1] < -1 || r[3] > innerHeight + 1))) out.push(['outside', name, 0]);
    if (own && !btn && !scroll) { const c = e.closest('button,.card,.step,#teach,.box'); if (c && c !== e) { const q = box(c); if (r[0] < q[0] - 2 || r[2] > q[2] + 2 || r[1] < q[1] - 2 || r[3] > q[3] + 2) out.push(['cut', name + ' leaves its box', 0]); } }
    if (/^(teach|lesson|phn)$/.test(e.id) || (btn && !scroll)) cards.push([name, r, e]);
  }
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) { const [a, p, x] = cards[i], [b, q, y] = cards[j]; if (x.contains(y) || y.contains(x)) continue; if (Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 2 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 2) out.push(['over', a + ' and ' + b, 0]); }
  return out;
};
// the upright phone: the card, the game waiting behind it, and the way back; once on its own and once inside a frame like itch's
async function turnCheck(srv, b) {
  const UP = [390, 844], SIDE = [844, 390];
  for (const framed of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: UP[0], height: UP[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), top = await ctx.newPage(), errs = [], tag = framed ? 'turn, in a frame: ' : 'turn: '; top.on('pageerror', e => errs.push(e.message));
    if (MUT === 'old') await ctx.route('**/phone.js*', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(G, 'phone.js'), 'utf8').replace('ON: true,', 'ON: false,') }));
    let pg = top;
    // the frame comes from another address than the page round it, as on itch.io
    if (framed) { const o = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(`<meta name=viewport content="width=device-width"><body style="margin:0"><iframe allow="autoplay; fullscreen *; gamepad; cross-origin-isolated" allowfullscreen style="position:fixed;inset:0;width:100%;height:100%;border:0" src="${srv.url}"></iframe>`); }); await new Promise(r => o.listen(0, r)); await top.goto(`http://localhost:${o.address().port}/`); await top.waitForSelector('iframe'); pg = await (await top.$('iframe')).contentFrame(); } else await top.goto(srv.url);
    const ev = (f, a) => pg.evaluate(f, a), until = f => pg.waitForFunction(f, null, { timeout: 60000 }).then(() => true, () => false), turn = async s => { await top.setViewportSize({ width: s[0], height: s[1] }); await top.waitForTimeout(400); };
    const card = () => ev(() => { const t = document.getElementById('turn'); if (!t || getComputedStyle(t).display === 'none') return null; const r = t.getBoundingClientRect(), pts = []; for (const x of [0.1, 0.5, 0.9]) for (const y of [0.05, 0.5, 0.95]) { const h = document.elementFromPoint(innerWidth * x, innerHeight * y); pts.push(!!h && t.contains(h)); }
      return { full: r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight && pts.every(Boolean), min: Math.min(...[...t.querySelectorAll('h2,p,button')].map(e => parseFloat(getComputedStyle(e).fontSize))), head: t.querySelector('h2').textContent, inside: [...t.children].every(e => { const q = e.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight; }) }; });
    const frames = async () => { const a = await ev(() => [g ? g.frame : 0, OPN.gt || 0, OPN.t || 0]); await top.waitForTimeout(500); const z = await ev(() => [g ? g.frame : 0, OPN.gt || 0, OPN.t || 0]); return a.some((v, i) => v !== z[i]); };
    await until(() => typeof PHONE !== 'undefined' && typeof OPN !== 'undefined');
    for (const s of [[320, 480], [360, 640], [768, 1024], UP]) { await turn(s); const c = await card(); chk(c && c.full && c.min >= 13.9 && c.inside && /sideways/.test(c.head), `${tag}the card at ${s.join('x')}: ${JSON.stringify(c)}`); }
    if (OUT) await top.screenshot({ path: path.join(OUT, `turn${framed ? '-frame' : ''}-card.png`) });
    chk(!await frames(), tag + 'the opening runs on behind the card'); await turn(SIDE); chk(!await card(), tag + 'the card stays after the phone is turned');
    // into a fight, turned upright in the middle with a button held
    await ev(() => { cardOpen = false; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = 0; startMatch(); }); chk(await until(() => scene === 'fight' && bannerT <= 0), tag + 'no fight'); await ev(() => { TEACH.jump(99); keys.right = true; });
    chk(await frames(), tag + 'the fight does not run on a sideways phone'); await turn(UP);
    chk(!!await card() && !await frames(), tag + 'the fight does not wait while the phone is upright'); chk(await ev(() => !Object.values(keys).some(Boolean)), tag + 'a button stays held behind the card');
    // coming back from another app while still upright must not start the sound or the fight
    await ev(() => { window.PAU = null; const o = SA.pause; SA.pause = v => { window.PAU = v; return o(v); }; document.dispatchEvent(new Event('visibilitychange')); }); chk(await ev(() => window.PAU === true) && !await frames(), tag + 'coming back to the game while upright starts it');
    await turn(SIDE); chk(!await card() && await frames(), tag + 'the fight does not carry on after the phone is turned back');
    chk(await ev(() => { const r = cv.getBoundingClientRect(); return r.width > 640 && r.right <= innerWidth && r.bottom <= innerHeight; }), tag + 'the picture does not fit after turning');
    // a fight the player had paused is still paused
    await ev(() => { paused = true; }); await turn(UP); await turn(SIDE); chk(await ev(() => paused) && !await frames(), tag + 'a paused fight runs after turning'); await ev(() => { paused = false; });
    // an online fight cannot wait for one player
    await ev(() => { ShapeArcade.A.mode = 'online'; }); await turn(UP); chk(await ev(() => !PHONE.wait && /online/.test((document.getElementById('turn') || document.body).textContent)), tag + 'an online fight is stopped by one player'); await turn(SIDE); await ev(() => { ShapeArcade.A.mode = 'cpu'; });
    // ten turns: nothing piles up
    const n0 = await ev(() => document.querySelectorAll('*').length); for (let i = 0; i < 10; i++) { await top.setViewportSize({ width: UP[0], height: UP[1] }); await top.setViewportSize({ width: SIDE[0], height: SIDE[1] }); } await top.waitForTimeout(300); chk(await ev(() => document.querySelectorAll('*').length) === n0 && await frames(), tag + 'ten turns leave something behind');
    // the button where a browser can turn the game itself, and its way out where it refuses
    if (!framed) { await turn(UP); const has = await ev(() => { const x = document.querySelector('#turn button'); if (!x) return false; window.LOCK = []; document.documentElement.requestFullscreen = () => { LOCK.push('full'); return Promise.resolve(); }; document.exitFullscreen = () => { LOCK.push('exit'); return Promise.resolve(); }; ScreenOrientation.prototype.lock = o => { LOCK.push(o); return Promise.reject(new Error('no')); }; return true; });
      if (has) { await top.tap('#turn button'); await top.waitForTimeout(200); chk(await ev(() => LOCK.join() === 'full,landscape,exit' && !document.querySelector('#turn button')), tag + 'the turn button: ' + await ev(() => LOCK.join())); } else chk(await ev(() => !(document.fullscreenEnabled && screen.orientation && screen.orientation.lock)), tag + 'no turn button where the browser can turn'); }
    chk(!errs.length, tag + 'page errors: ' + errs.slice(0, 3).join(' | ')); await ctx.close();
  }
  // a mouse and keyboard in a tall window is no phone
  const c = await b.newContext({ viewport: { width: 600, height: 900 } }), p = await c.newPage(); await p.goto(srv.url); await p.waitForFunction(() => typeof PHONE !== 'undefined'); chk(await p.evaluate(() => !document.querySelector('#turn')), 'turn: a tall desktop window gets the card'); await c.close();
}
(async () => {
  const srv = await serve(path.join(G, 'index.html')), b = await chromium.launch(); if (OUT) fs.mkdirSync(OUT, { recursive: true });
  await Promise.all(SIZES.map(async size => {
    if (size === 'turn') return turnCheck(srv, b);
    const [w, h] = size.split('x').map(parseFloat), ctx = await b.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', e => errs.push(e.message)); await pg.addInitScript(HOOK);
    if (MUT === 'old') await pg.route('**/phone.js*', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(G, 'phone.js'), 'utf8').replace('ON: true,', 'ON: false,') }));
    // w = in a wide font (Android phones with a wide system font, Linux test machines)
    if (size.endsWith('w')) await pg.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#ph,#ph kbd,#teach,#tall,#touch button{font-family:"DejaVu Sans"!important}'; document.head.append(s); }));
    if (MUT === 'tall') await pg.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#tall button{font-size:9px!important}'; document.head.append(s); }));
    if (MUT === 'cut') await pg.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#ph .d,#teach .tr{white-space:nowrap;letter-spacing:.6em}'; document.head.append(s); }));
    const ev = (f, a) => pg.evaluate(f, a), until = (f, a) => pg.waitForFunction(f, a, { timeout: 90000 }).then(() => true, () => false), seen = [];
    const look = async name => {
      await ev(() => { window.INK = new Map(); }); await pg.waitForTimeout(350);
      const R = await ev(LOOKS), ink = await ev(() => { const o = [...INK]; window.INK = null; return o; }), at = size + ' ' + name + ': ', bad = [], page = await ev(() => document.body.classList.contains('phpage') || (cardOpen && CTL.page === 4)); seen.push(name);
      for (const [k, what, v, pad] of R) {
        if (k === 'size' && v < (pad ? MIN_PAD : MIN)) bad.push(what + ' is ' + v.toFixed(1) + ' px');
        if (k === 'button' && v < MIN_BTN - 0.5) bad.push('button ' + what + ' is ' + v.toFixed(0) + ' px');
        if (k === 'cut') bad.push(what + ' is cut off'); if (k === 'outside') bad.push(what + ' is outside the screen'); if (k === 'over') bad.push(what + ' overlap');
      }
      if (!page) for (const [t, [px, sq]] of ink) { if (!t.trim() || SHAPES.test(t) || t.length < 2) continue; const min = /^(fight|ready|tag|training|lesson|pause|won|banner)/.test(name) ? MIN_HUD : MIN - 1; if (px * sq < min) bad.push('painted "' + t.slice(0, 24) + '" is ' + (px * sq).toFixed(1) + ' px'); }
      chk(!bad.length, at + bad.join('; ')); if (OUT) await pg.screenshot({ path: path.join(OUT, `phone-${size}-${String(seen.length).padStart(2, '0')}-${name}.png`) });
    };
    const tap = async (sel, i) => { const e = (await pg.$$(sel))[i || 0], ok = !!e && await e.isVisible(); if (!ok && MUT) return false; chk(ok, `${size}: nothing to tap at ${sel}`); if (ok) await e.tap(); await pg.waitForTimeout(150); return ok; };
    const tapPic = async (x, y) => { const r = await ev(() => { const r = cv.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); await pg.touchscreen.tap(r[0] + r[2] * x, r[1] + r[3] * y); await pg.waitForTimeout(150); };
    const next = () => tapPic(0.5, 0.5);
    await pg.goto(srv.url); await until(() => typeof PHONE !== 'undefined' && scene === 'opening');
    await look('begin'); await next();
    for (const s of [3.5, 7.5, 12.5, 16]) { await until(t => OPN.t >= t || OPN.atTitle, s); await look('story-' + s); }
    await next(); await until(() => OPN.atTitle); await pg.waitForTimeout(600); await look('title'); await next(); await until(() => cardOpen); await look('choice');
    if (!await tap('#tall button')) await ev(() => { CTL.key('ArrowLeft'); CTL.key('Enter'); if (cardOpen) cardDone(); });
    chk(await until(() => scene === 'menu' && !cardOpen), size + ': the choice leads to the menu');
    // a click whose finger went down on the screen before must not press the button that took its place
    chk(await ev(() => { const b = document.querySelector('#ph .modes button'); if (!b) return true; document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return scene === 'menu'; }), size + ': a tap that began on the screen before presses the next one'); await look('menu');
    if (!MUT) { await ev(() => chooseControls()); await pg.waitForTimeout(400); chk(await ev(() => { const t = [...document.querySelectorAll('#tall button')]; return t.length === 2 && t[0].className === 'pick' && t[1].className === ''; }), size + ': the choice in use is not marked'); await tap('#tall button'); }
    await ev(() => COMFORT.open()); await look('settings'); await ev(() => COMFORT.close());
    if (await tap('#ph .more button', 2)) { await look('all-moves'); await tap('#ph .two button'); }
    await ev(() => ShapeArcade.chooseMode('online')); await look('online'); await ev(() => ShapeArcade.toMenu()); await pg.waitForTimeout(150);
    if (!await tap('#ph .modes button')) await ev(() => ShapeArcade.chooseMode('arcade'));
    chk(await until(() => scene === 'select'), size + ': Arcade opens the painters'); await look('select');
    if (!await tap('#ph .act button')) await ev(() => startMatch()); chk(await until(() => scene === 'ladder'), size + ': Fight opens the ladder'); await look('ladder');
    if (!await tap('#ph .two button')) await ev(() => ShapeArcade.key({ code: 'Enter' })); await until(() => scene === 'load'); await look('vs');
    chk(await until(() => scene === 'fight'), size + ': the first fight starts'); await look('banner'); await until(() => bannerT <= 0);
    const cards = await ev(() => TEACH.ORDER[CTLMODE.easy ? 'easy' : 'classic'].length);
    for (let i = 0; i < cards; i++) { await ev(i => TEACH.jump(i), i); await until(() => TEACH.shown); await look('fight-card-' + (i + 1)); }
    await ev(() => { TEACH.jump(99); for (let i = 0; i < 16; i++) g.tiles[i] = 0; }); await look('ready');
    await ev(() => { for (let i = 0; i < 32; i++) g.tiles[i] = i < 16 ? 0 : 1; }); await look('ready-both');
    await pg.touchscreen.tap(...await ev(() => { const r = CTL.helpBtn.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })); await until(() => cardOpen); await look('moves');
    if (!await tap('#ph .two button')) await ev(() => cardKey('Escape')); await until(() => !cardOpen); await look('pause');
    await tapPic(0.37, 0.64); chk(await until(() => !paused), size + ': Resume goes on with the fight');
    await ev(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 1; }); await until(() => scene === 'end'); await pg.waitForTimeout(1200); await look('lost');
    await tapPic(0.63, 0.89); chk(await until(() => scene === 'menu'), size + ': Menu on the lost screen goes to the menu');
    await ev(() => { ShapeArcade.chooseMode('training'); startMatch(); }); await until(() => scene === 'fight' && bannerT <= 0); const L = await ev(() => LES.ids.length);
    for (let i = 0; i <= L; i++) { await ev(i => { LES.i = i; LES.tick = 0; }, i); await look('lesson-' + (i + 1)); }
    await ev(() => { ShapeArcade.toMenu(); ShapeArcade.chooseMode('cpu'); startMatch(); }); await until(() => scene === 'fight' && bannerT <= 0); await ev(() => { TEACH.jump(99); const m = ShapeArcade.A.m; m.done = true; m.winner = 0; }); await until(() => scene === 'end'); await look('won');
    await tapPic(0.5, 0.5); chk(await until(() => scene === 'select'), size + ': the end screen goes on');
    // both fighters stand clear of the thumb pads (leo's laptop test 2026-12-30: the buttons covered them near the walls): bodies at the start of a round, at each wall and at the widest distance, on every size
    // MUT=pads: the arena stands still; MUT=pull: the camera does not step back
    await ev(m => { if (m === 'pads') { window.padRoom = () => {}; PAD_L = PAD_R = 0; } if (m === 'pull') VIEW.PULL_MIN = 1; startMatch(); }, MUT); await until(() => scene === 'fight');
    await ev(() => { TEACH.jump(99); window.STEPS = ShapeArcade.steps; ShapeArcade.steps = () => {}; });
    for (const [at, a, c] of [['round start'], ['left wall', 40, 120], ['right wall', 850, 920], ['widest distance', 270, 690], ['widest at the left wall', 30, 450], ['widest at the right wall', 510, 930]]) {
      if (a) await ev(([a, c]) => { for (const [f, x] of [[g.f[0], a], [g.f[1], c]]) { f.x = x; f.y = 0; f.st = S.ST.IDLE; } }, [a, c]);
      // the camera has come to rest: the same place over 20 drawn camera steps
      await ev(() => { if (!window.CAMN) { const c = camUpdate; window.CAMN = 1; camUpdate = d => { c(d); const p = camX * 9 + padX + PULL * 999; if (Math.abs(p - window.WASP) > 0.02) window.CAMN = 1; else window.CAMN++; window.WASP = p; }; } window.CAMN = 1; }); await until(() => window.CAMN > 20);
      const R = await ev(() => { const r = cv.getBoundingClientRect(), k = r.width / 960, x = g.f.map(f => r.left + k * (480 + VIEW.ZOOM * PULL * FEEL.F.zoom * (f.x - camX) + padX)); return [x[0], x[1], document.querySelector('#touch .tp-pad').getBoundingClientRect().right, document.querySelector('#touch .tp-act').getBoundingClientRect().left, 25 * VIEW.ZOOM * PULL * k]; });
      chk(R[0] - R[4] >= R[2] && R[1] + R[4] <= R[3], `${size}: a button covers a fighter at the ${at}: bodies ${R.slice(0, 2).map(Math.round)}, pads end ${Math.round(R[2])} and ${Math.round(R[3])}`);
      if (OUT) await pg.screenshot({ path: path.join(OUT, `phone-${size}-pads-${at.replace(/[ ,]+/g, '-')}.png`) });
    }
    // a super's freeze with the camera leaning in, near each wall: nobody under a button
    for (const [at, w, a, c] of [['left wall', 0, 40, 130], ['left wall, by the rival', 1, 40, 130], ['right wall', 0, 830, 920], ['right wall, by the rival', 1, 830, 920]]) {
      await ev(([w, a, c]) => { for (const [f, x] of [[g.f[0], a], [g.f[1], c]]) { f.x = x; f.y = 0; f.st = S.ST.IDLE; f.hs = 0; } const f = g.f[w]; f.st = S.ST.MOVE; f.mv = S.MV.SUPER3; f.mf = 1; f.hs = 20; window.CAMN = 1; }, [w, a, c]); await until(() => window.CAMN > 20);
      const R = await ev(() => { const r = cv.getBoundingClientRect(), k = r.width / 960, x = g.f.map(f => r.left + k * (480 + VIEW.ZOOM * PULL * FEEL.F.zoom * (f.x - camX) + padX)); return [x[0], x[1], document.querySelector('#touch .tp-pad').getBoundingClientRect().right, document.querySelector('#touch .tp-act').getBoundingClientRect().left, 25 * VIEW.ZOOM * PULL * k, FEEL.F.zoom]; });
      chk(R[0] - R[4] >= R[2] && R[1] + R[4] <= R[3], `${size}: a button covers a fighter in a super's freeze at the ${at}: bodies ${R.slice(0, 2).map(Math.round)}, pads end ${Math.round(R[2])} and ${Math.round(R[3])}, zoom ${R[5].toFixed(2)}`);
      if (OUT) await pg.screenshot({ path: path.join(OUT, `phone-${size}-pads-super-${at.replace(/[ ,]+/g, '-')}.png`) });
    }
    // a knockout at each wall (laptop retest of 184b9db: the fallen rival lay under the buttons): the thumb pads are gone until the next round, and a finger held down all the while still counts
    for (const [at, w, a, c] of [['left wall', 1, 40, 130], ['right wall', 0, 830, 920]]) {
      await ev(() => { ShapeArcade.steps = window.STEPS; ShapeArcade.toMenu(); ShapeArcade.chooseMode('cpu'); startMatch(); }); await until(() => scene === 'fight' && bannerT <= 0); await pg.waitForTimeout(400);
      const tp = await ctx.newCDPSession(pg), q = await ev(() => { const r = document.querySelector('#touch button[data-k="df"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      const pads = () => ev(() => +getComputedStyle(document.querySelector('#touch')).opacity); chk(await pads() === 1, `${size}: the buttons are not there in a fight`);
      await tp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] });
      await ev(([w, a, c]) => { g.f[0].x = a; g.f[1].x = c; g.over = true; g.winner = w; g.f[1 - w].hp = 0; g.f[1 - w].st = S.ST.KO; }, [w, a, c]);
      const gone = await until(() => FEEL.F.koSeen && FEEL.F.koT > 0.35); chk(gone && await pads() < 0.05, `${size}: the buttons lie over the fallen fighter at the ${at} as the fall begins`);
      if (OUT) await pg.screenshot({ path: path.join(OUT, `phone-${size}-pads-ko-${at.replace(/ /g, '-')}-1.png`) });
      await until(() => FEEL.F.koT > 1.5 || !FEEL.F.koSeen); chk(await ev(() => FEEL.F.koSeen) && await pads() < 0.05, `${size}: the buttons lie over the fallen fighter at the ${at}`);
      if (OUT) await pg.screenshot({ path: path.join(OUT, `phone-${size}-pads-ko-${at.replace(/ /g, '-')}-2.png`) });
      chk(await until(() => scene === 'fight' && !g.over), `${size}: no next round after the knockout`); await pg.waitForTimeout(400); chk(await pads() === 1, `${size}: the buttons do not come back for the next round`);
      chk(await ev(() => keys.df === true), `${size}: a finger held through the knockout is lost`); await tp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); chk(await ev(() => !keys.df), `${size}: a finger lifted after the knockout still counts`);
    }
    chk(seen.length >= 42, `${size}: only ${seen.length} screens seen`); chk(!errs.length, size + ': page errors: ' + errs.slice(0, 3).join(' | ')); await ctx.close();
  }));
  await b.close(); srv.close && srv.close();
  console.log(fails.length ? `PHONE CHECK: FAIL ${fails.length} of ${n}` : `PHONE CHECK: PASS ${n} of ${n}, ${SIZES.length} screen sizes`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('PHONE CHECK: FAIL ' + (e.stack || e)); process.exit(1); });
