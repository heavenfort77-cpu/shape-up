// Phone screens check (PHONE1, leo 2026-12-30: a build went out with a tiny "Choose your controls" screen on an upright phone).
// Walks every screen a new player meets on a phone, from the opening through the first fight, Training, Settings and the end screens, and measures each one:
// words at least 12 px tall, buttons at least 44 px, nothing cut off, nothing outside the screen, no card or button on top of another.
// Words painted on the picture count too: their size on the glass is measured as they are painted.
// Usage: node tools/phone-check.js [outdir|-] [320x480 360x740w ...]     MUT=old (the old small screens) | cut (a card wider than its box) plants a fault: the check must fail
'use strict';
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), serve = require('./serve.js');
const G = path.join(__dirname, '..'), OUT = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : '', MUT = process.env.MUT || '';
const SIZES = process.argv.length > 3 ? process.argv.slice(3) : ['320x480', '360x560', '390x844', '360x740w', '640x360', '740x360', '844x390'];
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
    if (window.INK && (this.canvas.id === 'c' || this.canvas.id === 'lesson') && this.globalAlpha > 0.05) {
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
(async () => {
  const srv = await serve(path.join(G, 'index.html')), b = await chromium.launch(); if (OUT) fs.mkdirSync(OUT, { recursive: true });
  await Promise.all(SIZES.map(async size => {
    const [w, h] = size.split('x').map(parseFloat), up = h > w, ctx = await b.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', e => errs.push(e.message)); await pg.addInitScript(HOOK);
    if (MUT === 'old') await pg.route('**/phone.js*', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(G, 'phone.js'), 'utf8').replace('ON: true,', 'ON: false,') }));
    // w = in a wide font (Android phones with a wide system font, Linux test machines)
    if (size.endsWith('w')) await pg.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#ph,#ph kbd,#phb,#phn,#teach,#tall,#touch button{font-family:"DejaVu Sans"!important}'; document.head.append(s); }));
    if (MUT === 'cut') await pg.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#ph .d,#phb .d,#teach .tr{white-space:nowrap;letter-spacing:.6em}'; document.head.append(s); }));
    const ev = (f, a) => pg.evaluate(f, a), until = (f, a) => pg.waitForFunction(f, a, { timeout: 90000 }).then(() => true, () => false), seen = [];
    const look = async name => {
      await ev(() => { window.INK = new Map(); }); await pg.waitForTimeout(350);
      const R = await ev(LOOKS), ink = await ev(() => { const o = [...INK]; window.INK = null; return o; }), at = size + ' ' + name + ': ', bad = [], page = await ev(() => document.body.classList.contains('phpage') || (cardOpen && CTL.page === 4)); seen.push(name);
      for (const [k, what, v, pad] of R) {
        if (k === 'size' && v < (pad ? MIN_PAD : MIN)) bad.push(what + ' is ' + v.toFixed(1) + ' px');
        if (k === 'button' && v < MIN_BTN - 0.5) bad.push('button ' + what + ' is ' + v.toFixed(0) + ' px');
        if (k === 'cut') bad.push(what + ' is cut off'); if (k === 'outside') bad.push(what + ' is outside the screen'); if (k === 'over') bad.push(what + ' overlap');
      }
      if (!page) for (const [t, [px, sq]] of ink) { if (!t.trim() || SHAPES.test(t) || t.length < 2) continue; const min = !up && /^(fight|ready|tag|training|lesson|pause|won|banner)/.test(name) ? MIN_HUD : MIN - 1; if (px * sq < min) bad.push('painted "' + t.slice(0, 24) + '" is ' + (px * sq).toFixed(1) + ' px'); }
      chk(!bad.length, at + bad.join('; ')); if (OUT) await pg.screenshot({ path: path.join(OUT, `phone-${size}-${String(seen.length).padStart(2, '0')}-${name}.png`) });
    };
    const tap = async (sel, i) => { const e = (await pg.$$(sel))[i || 0], ok = !!e && await e.isVisible(); if (!ok && MUT) return false; chk(ok, `${size}: nothing to tap at ${sel}`); if (ok) await e.tap(); await pg.waitForTimeout(150); return ok; };
    const tapPic = async (x, y) => { const r = await ev(() => { const r = cv.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); await pg.touchscreen.tap(r[0] + r[2] * x, r[1] + r[3] * y); await pg.waitForTimeout(150); };
    const next = () => up && !MUT ? tap('#phb button') : tapPic(0.5, 0.5);
    await pg.goto(srv.url); await until(() => typeof PHONE !== 'undefined' && scene === 'opening');
    await look('begin'); await next();
    for (const s of [3.5, 7.5, 12.5, 16]) { await until(t => OPN.t >= t || OPN.atTitle, s); await look('story-' + s); }
    await next(); await until(() => OPN.atTitle); await pg.waitForTimeout(600); await look('title'); await next(); await until(() => cardOpen); await look('choice');
    if (!await tap('#tall button')) await ev(() => { CTL.key('ArrowLeft'); CTL.key('Enter'); if (cardOpen) cardDone(); });
    chk(await until(() => scene === 'menu' && !cardOpen), size + ': the choice leads to the menu');
    // a click whose finger went down on the screen before must not press the button that took its place
    chk(await ev(() => { const b = document.querySelector('#ph .modes button'); if (!b) return true; document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return scene === 'menu'; }), size + ': a tap that began on the screen before presses the next one'); await look('menu');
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
    if (up && !MUT) await tap('#phb button'); else await tapPic(0.37, 0.64); chk(await until(() => !paused), size + ': Resume goes on with the fight');
    await ev(() => { const m = ShapeArcade.A.m; m.done = true; m.winner = 1; }); await until(() => scene === 'end'); await pg.waitForTimeout(1200); await look('lost');
    if (up && !MUT) await tap('#phb button', 1); else await tapPic(0.63, 0.89); chk(await until(() => scene === 'menu'), size + ': Menu on the lost screen goes to the menu');
    await ev(() => { ShapeArcade.chooseMode('training'); startMatch(); }); await until(() => scene === 'fight' && bannerT <= 0); const L = await ev(() => LES.ids.length);
    for (let i = 0; i <= L; i++) { await ev(i => { LES.i = i; LES.tick = 0; }, i); await look('lesson-' + (i + 1)); }
    await ev(() => { ShapeArcade.toMenu(); ShapeArcade.chooseMode('cpu'); startMatch(); }); await until(() => scene === 'fight' && bannerT <= 0); await ev(() => { TEACH.jump(99); const m = ShapeArcade.A.m; m.done = true; m.winner = 0; }); await until(() => scene === 'end'); await look('won');
    if (up && !MUT) await tap('#phb button'); else await tapPic(0.5, 0.5); chk(await until(() => scene === 'select'), size + ': the end screen goes on');
    // turning the phone: the page screens and the bar follow, nothing of the other way round stays behind
    await pg.setViewportSize({ width: h, height: w }); await pg.waitForTimeout(400); await look('turned'); await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(400); await look('turned-back');
    chk(seen.length >= 44, `${size}: only ${seen.length} screens seen`); chk(!errs.length, size + ': page errors: ' + errs.slice(0, 3).join(' | ')); await ctx.close();
  }));
  await b.close(); srv.close && srv.close();
  console.log(fails.length ? `PHONE CHECK: FAIL ${fails.length} of ${n}` : `PHONE CHECK: PASS ${n} of ${n}, ${SIZES.length} screen sizes`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('PHONE CHECK: FAIL ' + (e.stack || e)); process.exit(1); });
