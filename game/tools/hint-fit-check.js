// Hint fit check: in a first fight, no text of the key strip, the hint chip or the floor tags is cut off, off screen, overlapping or under the ? button.
// 360 px portrait and landscape phone plus desktop, Easy and Classic, the page's own font and a wider fallback, both sides of the rival.
// It reads what is really drawn: every fillText on an offscreen canvas is recorded, then placed where that canvas lands on the screen.
// Usage: node tools/hint-fit-check.js [outdir]
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const G = path.join(__dirname, '..'), OUT = process.argv[2] || '', T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const fails = []; let n = 0, screens = 0, pieces = 0; const chk = (c, m) => { n++; if (!c) fails.push(m); };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = G + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const DEVS = [['portrait 360', { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['landscape 740x360', { viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
  ['landscape 640x360', { viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['desktop', { viewport: { width: 960, height: 540 } }]];
// runs in the page before the game: records texts per canvas since its last clear, and where each canvas is drawn on the game canvas
const HOOK = wide => {
  window.HF = { on: false, dest: [], main: [] }; const rec = new WeakMap();
  for (const P of [CanvasRenderingContext2D.prototype, OffscreenCanvasRenderingContext2D.prototype]) {
    if (wide) { const d = Object.getOwnPropertyDescriptor(P, 'font'); Object.defineProperty(P, 'font', { get: d.get, set(v) { d.set.call(this, v.replace(/system-ui(, sans-serif)?/, '"DejaVu Sans"')); } }); }
    const ft = P.fillText, cr = P.clearRect, di = P.drawImage;
    P.clearRect = function (x, y, w, h) { if (this.canvas.id !== 'c') rec.set(this.canvas, []); return cr.apply(this, arguments); };
    P.fillText = function (t, x, y, max) {
      const main = this.canvas.id === 'c';
      if (!main || HF.on) {
        const m = this.measureText(t), k = max && m.width > max ? max / m.width : 1, M = this.getTransform(), w = m.width * k, l = x - (this.textAlign === 'center' ? w / 2 : this.textAlign === 'right' ? w : 0), h = parseFloat(/([\d.]+)px/.exec(this.font)[1]);
        const o = { t: String(t), l: M.a * l + M.e, r: M.a * (l + w) + M.e, y0: M.d * (y - h / 2) + M.f, y1: M.d * (y + h / 2) + M.f };
        if (main) HF.main.push(o); else { let L = rec.get(this.canvas); if (!L) rec.set(this.canvas, L = []); L.push(o); }
      }
      return ft.apply(this, arguments);
    };
    P.drawImage = function (im) {
      if (HF.on && this.canvas.id === 'c' && rec.has(im)) { const a = arguments, s = a.length === 9 ? [a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]] : [0, 0, im.width, im.height, a[1], a[2], a[3] === undefined ? im.width : a[3], a[4] === undefined ? im.height : a[4]]; HF.dest.push({ s, texts: rec.get(im), cw: im.width, ch: im.height }); }
      return di.apply(this, arguments);
    };
  }
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  await Promise.all(DEVS.map(async ([dev, opt]) => { for (const wide of [false, true]) {
    const ctx = await b.newContext(opt), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.addInitScript(HOOK, wide);
    await pg.goto('http://localhost:' + srv.address().port + '/'); const ev = (f, a) => pg.evaluate(f, a); await pg.waitForFunction(() => typeof COACH !== 'undefined' && typeof CTL !== 'undefined' && scene === 'opening', null, { timeout: 60000 });
    if (wide) chk(await ev(() => document.fonts.check('16px "DejaVu Sans"')), 'the wide fallback font is not installed: this check proves nothing');
    // a painter whose special is a punch and one whose special is a kick
    for (const easy of [true, false]) for (const who of await ev(() => [0, P.findIndex(p => p.special.btn === 'k')])) {
      const tag = `${dev}, ${easy ? 'Easy' : 'Classic'}, ${wide ? 'wide font' : 'own font'}, painter ${who}`;
      await ev(([e, w]) => { CTLMODE.easy = e; cardOpen = false; paused = false; const T = COACH.TAUGHT; T.tags.fill(0); T.special = T.guard = T.sup = 0; T.warn = 0; ShapeCPU.cpuInput = function () {}; LES.lp = null; ShapeArcade.A.mode = 'cpu'; scene = 'select'; pick = w; startMatch(); }, [easy, who]);
      await pg.waitForFunction(() => scene === 'fight' && bannerT <= 0 && !cardOpen && CTL.hintA >= 1, null, { timeout: 60000 });
      // what: 0 special hint, rival right; 1 same, rival left; 2 guard hint; 3 own bar full; 4 rival's bar full; 5 tags at the left edge, 6 at the right edge
      for (let what = 0; what < 7; what++) {
        const R = await ev(async what => {
          const a = g.f[0], b = g.f[1], fr = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          g.tiles.fill(-1); a.hp = b.hp = C.HP; a.x = what === 1 ? 560 : what === 5 ? 30 : what === 6 ? 880 : 400; b.x = what === 1 ? 420 : what === 5 ? 120 : what === 6 ? 930 : 560; await fr(); await fr();
          COACH.TAUGHT.special = what === 2 ? 1 : 0; if (what === 3) for (let i = 0; i < 16; i++) g.tiles[i] = 0; if (what === 4) for (let i = 0; i < 16; i++) g.tiles[i] = 1;
          if (what > 4) { const e = what === 5 ? 0 : 29; COACH.TAUGHT.tags.fill(0); for (let i = 0; i < 3; i++) g.tiles[e + i] = 1; await fr(); a.st = S.ST.HITSTUN; a.stun = 60; keys.df = false; await fr(); keys.df = true; await fr(); keys.df = false; g.tiles[e] = 0; }
          await fr(); HF.dest.length = HF.main.length = 0; HF.on = true; draw(); HF.on = false;
          const box = document.getElementById('c').getBoundingClientRect(), hb = CTL.helpBtn && CTL.helpBtn.getBoundingClientRect(), kx = 960 / box.width, ky = 540 / box.height;
          return { dest: HF.dest.slice(), main: HF.main.slice(), help: hb ? [(hb.left - box.left) * kx, (hb.top - box.top) * ky, (hb.right - box.left) * kx, (hb.bottom - box.top) * ky] : null, face: a.face, at: [keyLabel('lp'), keyLabel('hp'), keyLabel('lk'), keyLabel('hk')], kick: P[pick].special.btn === 'k', lines: COACH.lines(), up: keyLabel('up'), df: keyLabel('df'), ez: CTLMODE.easy ? (TOUCH ? 'SP' : keyLabel('ez')) : '' };
        }, what);
        // every recorded text of the strip and the chip, in game-canvas px
        screens++; const seen = []; let strip = null, chip = null;
        for (const d of R.dest) {
          const [sx, sy, sw, sh, dx, dy, dw, dh] = d.s, isStrip = d.cw === 960 && d.ch <= 60, isChip = d.ch === 80 && d.cw >= 900; if (!isStrip && !isChip) continue;
          const L = []; for (const t of d.texts) { const m = (t.y0 + t.y1) / 2; if (m < sy || m > sy + sh) continue; L.push(t.t); pieces++;
            chk(t.l >= sx - 0.5 && t.r <= sx + sw + 0.5, `${tag}, state ${what}: "${t.t}" is cut off (${Math.round(t.l)} to ${Math.round(t.r)} of ${sw})`);
            seen.push({ t: t.t, l: dx + (t.l - sx) * dw / sw, r: dx + (t.r - sx) * dw / sw, y0: dy + (t.y0 - sy) * dh / sh, y1: dy + (t.y1 - sy) * dh / sh }); }
          if (isStrip) strip = L; else chip = L;
        }
        // everything expected must really be drawn, so nothing passes by being absent: each strip entry with its keys, and this state's own hint
        const has = (L, t) => !!L && L.some(x => x === t || x.split('/').includes(t));
        for (const t of ['move', 'jump', 'hold back: block', 'Wash Guard', 'special', R.up, R.df, ...R.at, ...(easy ? [R.ez] : [])]) chk(has(strip, t), `${tag}, state ${what}: the strip does not draw "${t}"`);
        const want = what === 3 ? [R.lines.chipS] : what === 4 ? [R.lines.chipW] : what === 2 ? [R.df, R.lines.chipG] : what > 4 ? [] : easy ? [R.ez, 'special', 'rising', 'third', 'the other of each'] : ['Special:'];
        chk(chip && chip.length > 0, `${tag}, state ${what}: no hint chip`); for (const t of want) chk(has(chip, t), `${tag}, state ${what}: the hint does not draw "${t}"`);
        if (what < 2 && !easy) chk(chip && chip.length === 5, `${tag}, state ${what}: the roll hint draws ${chip && chip.length} of 5 pieces`);
        if (what < 2 && chip) { const last = chip[chip.length - 1], bt = R.kick ? R.at.slice(2) : R.at.slice(0, 2); chk(easy ? last === 'the other of each' : last.includes(bt[0]) && last.includes(bt[1]), `${tag}: the last step of the special hint is missing: "${last}"`); }
        if (what < 2 && !easy && strip) chk(strip.some(t => t === (R.face > 0 ? '\u2193\u2198\u2192' : '\u2193\u2199\u2190')), `${tag}, state ${what}: the strip's arrows do not follow the side`);
        const tags = R.main.filter(t => /tile|guard|ran out/i.test(t.t)); if (what > 4) chk(tags.length >= 2, `${tag}, state ${what}: only ${tags.length} tags drawn`);
        for (const t of tags) { chk(t.l >= 0 && t.r <= 960, `${tag}, state ${what}: tag "${t.t}" is cut at the screen edge`); seen.push(t); }
        for (let i = 0; i < tags.length; i++) for (let j = 0; j < i; j++) chk(tags[i].r < tags[j].l || tags[j].r < tags[i].l || tags[i].y1 <= tags[j].y0 + 1 || tags[j].y1 <= tags[i].y0 + 1, `${tag}, state ${what}: tags "${tags[i].t}" and "${tags[j].t}" overlap`);
        if (R.help) for (const t of seen) chk(t.r < R.help[0] || t.l > R.help[2] || t.y1 < R.help[1] || t.y0 > R.help[3], `${tag}, state ${what}: "${t.t}" is under the ? button`);
        if (OUT && (what === 0 || what === 5)) await pg.screenshot({ path: path.join(OUT, `fit-${dev.replace(/ /g, '-')}-${easy ? 'easy' : 'classic'}-${wide ? 'wide' : 'own'}-${who}-${what}.png`) });
      }
    }
    chk(!errs.length, dev + ': page errors ' + errs.join('|')); await ctx.close();
  } }));
  // 4 screen sizes x 2 fonts x 2 control modes x 2 painters x 7 states
  chk(screens === 224, `only ${screens} of 224 screens looked at`);
  await b.close(); srv.close(); for (const f of fails.slice(0, 40)) console.log('FAIL ' + f);
  console.log(`HINT FIT CHECK: ${fails.length ? 'FAIL' : 'PASS'} (${n - fails.length} of ${n}; ${screens} of 224 screens, ${pieces} text pieces)`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
