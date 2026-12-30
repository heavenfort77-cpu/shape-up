// FXART check: node fxart-check.js <gameDir with fxart.js wired>. Fallback before load, cover of the hit circle both ways, tell differs from the active look,
// one picture draw per frame in flight, draw time against the flat circle, one missing picture = flat shape and no error.
'use strict';
const { chromium } = require('playwright'), path = require('path'); const dir = path.resolve(process.argv[2]);
const MIN_COVER = 0.9;
// other shapes: least share of the hit shape that is painted (pointed and ribbon shapes leave corners free), most paint in a warning against the attack
// canvas left as found: within 0.001 px (the browser keeps the matrix in 32-bit numbers)
const MIN_SHAPE = 0.5, MAX_TELL = 0.45;
(async () => {
  const web = await require(path.join(dir, 'tools/serve.js'))(path.join(dir, 'index.html'), dir), b = await chromium.launch(); let bad = 0;
  const say = (ok, t) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + t); };
  const open = async block => { const pg = await b.newPage({ viewport: { width: 960, height: 540 } }); pg.er = []; pg.on('pageerror', e => pg.er.push(e.message)); if (block) await pg.route('**/fx/wave_super2*', r => r.abort()); await pg.goto(web.url); await pg.waitForFunction(() => typeof FR === 'object'); return pg; };
  const pg = await open(false);
  say(await pg.evaluate(() => !FXART.proj(cx, 'wave', 'circle', 400, 300, 140, 1, true, 0)), 'before the pictures load the flat shape draws');
  await pg.evaluate(() => { let n = 0; FXART.want('wave', 'dot', () => { window.__w = ++n; }); }); await pg.waitForFunction(() => FXART.ready(), null, { timeout: 20000 });
  const N = await pg.evaluate(() => { const C = FXART.FXART_CONFIG; return C.SHEETS.wave[0].length + C.WAVE.FILES.length + C.SHEETS.dot[0].length; });
  say(await pg.evaluate(() => window.__w) === N, `all ${N} pictures of the two painters went to the warm-up`);
  const r = await pg.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 540; const q = c.getContext('2d', { willReadFrequently: true }), out = {}, SZ = FXART.FXART_CONFIG.WAVE.SIZE, FL = FXART.FXART_CONFIG.WAVE.Y, sup = P.find(p => p.id === 'wave').sup; out.sim = sup.size === SZ && sup.y === FL;
    const pix = (s, f, on, t) => { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 960, 540); FXART.proj(q, 'wave', 'circle', 480, 330, s, f, on, t); const m = q.getTransform(); return [q.getImageData(0, 0, 960, 540).data, m.a]; };
    out.cover = []; for (const f of [1, -1]) for (let k = 0; k < 4; k++) { const [d, a] = pix(SZ, f, true, k * 7); let n = 0, h = 0; for (let y = 180; y < 330 + FL; y++) for (let x = 330; x < 630; x++) if ((x - 480) ** 2 + (y - 330) ** 2 < SZ * SZ) { n++; if (d[(y * 960 + x) * 4 + 3] > 40) h++; } out.cover.push(h / n); if (a !== 1) out.cover.push(0); }
    const area = d => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; }; out.half = area(pix(SZ / 2, 1, false, 0)[0]) / area(pix(SZ, 1, true, 0)[0]);
    const di = cx.drawImage; let n = 0; cx.drawImage = function () { n++; return di.apply(cx, arguments); }; FXART.proj(cx, 'wave', 'circle', 480, 330, 140, 1, true, 0); out.n = n; delete cx.drawImage;
    const time = fn => { const v = []; for (let j = 0; j < 9; j++) { const t0 = performance.now(); for (let i = 0; i < 200; i++) fn(i); q.getImageData(0, 0, 1, 1); v.push((performance.now() - t0) / 200); } return v.sort((x, y) => x - y)[4]; };
    out.img = time(i => FXART.proj(q, 'wave', 'circle', 480, 330, SZ, 1, true, i)); out.flat = time(() => { q.beginPath(); q.arc(480, 330, 140, 0, 6.2832); q.fillStyle = '#2f6fd6'; q.fill(); q.strokeStyle = '#fff'; q.lineWidth = 3; q.stroke(); });
    FXART.want('swirl', 'dot', null); out.gone = !FXART.proj(cx, 'wave', 'circle', 400, 300, 140, 1, true, 0); return out; });
  say(Math.min(...r.cover) >= MIN_COVER, `the wave covers ${(100 * Math.min(...r.cover)).toFixed(0)}% of the hit circle above the floor, both ways (min ${100 * MIN_COVER}%)`);
  say(r.sim, 'the wave is drawn at the size and height the sim uses');
  say(r.half > 0.1 && r.half < 0.8, `half way through the wind-up it covers ${(100 * r.half).toFixed(0)}% of its flying size`);
  say(r.n === 1, `${r.n} picture draw a frame in flight`); say(r.gone, 'pictures are let go when no Namiko fights');
  console.log(`INFO software canvas: picture ${r.img.toFixed(3)} ms, flat circle ${r.flat.toFixed(3)} ms a draw (real speed: laptop run by the integrator)`);
  say(!pg.er.length, 'no page error ' + (pg.er[0] || ''));
  // every other shape of all 7 painters: painted cover of the hit shape both ways, warning lighter than the painted one but reaching the same size, one draw, canvas state left as found
  const bad2 = [], low = []; let shapes = 0;
  for (const [a, c] of [['swirl', 'grid'], ['constellation', 'mosaic'], ['wave', 'howl'], ['dot', 'swirl']]) {
    await pg.evaluate(([a, c]) => FXART.want(a, c, null), [a, c]); await pg.waitForFunction(() => FXART.ready(), null, { timeout: 20000 });
    const res = await pg.evaluate(ids => {
      // at the size the game draws them (VIEW.ZOOM canvas px per game unit): a smaller drawing shrinks the thin warning lines in a way no player sees
      const Z = VIEW.ZOOM, CW = Math.round(960 * Z), CH = Math.round(540 * Z), c = document.createElement('canvas'); c.width = CW; c.height = CH; const q = c.getContext('2d', { willReadFrequently: true }), R = [], X = 480, Y = 270;
      const B = { swirl: [[62, 28], [80, 36], [84, 24], [90, 30], [60, 60, 1], [60, 150, 1]], grid: [[62, 28], [80, 36], [84, 24], [320, 18], [28, 100], [60, 220], [70, 80]], constellation: [[62, 28], [80, 36], [84, 24], [60, 60, 1]], mosaic: [[62, 28], [80, 36], [84, 24], [54, 54], [90, 160]], wave: [[62, 28], [80, 36], [84, 24], [80, 26], [60, 60, 1], [140, 120, 1], [80, 170, 1]], howl: [[62, 28], [80, 36], [84, 24], [80, 35], [110, 120], [170, 140]], dot: [[62, 28], [80, 36], [84, 24], [150, 90], [140, 150], [54, 54], [70, 140, 1], [120, 16]] };
      const J = { swirl: [['circle', 22], ['circle', 24]], grid: [['rect', 100]], constellation: [['tri', 14], ['tri', 18], ['circle', 50], ['circle', 40]], mosaic: [['circle', 30]], howl: [['rect', 34]], dot: [['field', 60]] };
      const inBox = (hw, hh, circ) => (x, y) => circ ? x * x + y * y < Math.min(hw, hh) ** 2 : Math.abs(x) < hw && Math.abs(y) < hh, tri = s => (x, y) => x > -s / 2 && Math.abs(y) < (s - x) * 0.577;
      const run = (name, hit, fn) => { const o = { name, cover: 1 }; const di = q.drawImage; let n = 0; q.drawImage = function () { n++; return di.apply(q, arguments); };
        for (const on of [true, false]) for (const f of [1, -1]) for (const t of [0, 7]) { q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 0.6; q.clearRect(0, 0, CW, CH); q.setTransform(Z, 0, 0, Z, 0, 0); n = 0; const ok = fn(f, on, t), m = q.getTransform(); if (!ok || n !== 1 || Math.abs(m.a - Z) + Math.abs(m.d - Z) + Math.abs(m.b) + Math.abs(m.e) + Math.abs(m.f) > 1e-3 || q.globalAlpha.toFixed(2) !== '0.60') o.err = `drew ${ok} ${n} draws, state ${m.a} ${m.e} ${q.globalAlpha}`;
          const d = q.getImageData(0, 0, CW, CH).data; let H = 0, h = 0, px = 0, x0 = CW, x1 = 0; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const v = d[(y * CW + x) * 4 + 3] > 40; if (hit(f * (x / Z - X), y / Z - Y)) { H++; if (v) { h++; if (x < x0) x0 = x; if (x > x1) x1 = x; } } if (v) px++; }
          if (on) { o.cover = Math.min(o.cover, h / H); o.px = px; o.w = x1 - x0; } else { o.tell = Math.max(o.tell || 0, px / o.px); o.tw = Math.min(o.tw || 9, (x1 - x0) / o.w); } }
        delete q.drawImage; R.push(o); };
      for (const id of ids) {
        for (const b of B[id]) run(id + ' melee ' + b.join('x'), inBox(b[0] / 2, b[1] / 2, b[2]), (f, on, t) => FXART.box(q, id, X, Y, b[0] / 2, b[1] / 2, b[2] || 0, f, on, t));
        for (const [sh, s] of J[id] || []) run(`${id} shot ${sh} ${s}`, sh === 'tri' ? tri(s) : sh === 'field' ? (x, y) => Math.abs(x) < s && Math.abs(y + 8) < 8 : sh === 'rect' ? (x, y) => Math.abs(x) < s / 2 && y < 0 && y > -s : inBox(s, s, 1), (f, on, t) => FXART.proj(q, id, sh, X, Y, s, f, on, t));
        // new moves: the picture named in MOVES, at the size sim.js gives the move
        const pd = P.find(p => p.id === id), MV = FXART.FXART_CONFIG.MOVES[id];
        for (const [n, key] of [[12, 'special2'], [13, 'rise2'], [14, 'back2'], [15, 'sup1'], [16, 'sup3']]) {
          const m = pd[key]; if (!MV[n] || !m) continue; FXART.mv = n; const nm = `${id} new ${m.name}`, still = ['step', 'paint', 'counter', 'grab'].includes(m.kind), all = () => true;
          if (!FXART.FXART_CONFIG.PIC[MV[n]]) { R.push({ name: nm, cover: 1, px: 1, tw: 1, tell: 0, err: 'no picture ' + MV[n] }); continue; }
          if (still && m.kind !== 'counter' && m.kind !== 'grab') run(nm + ' (no hit)', all, (f, on, t) => FXART.box(q, id, X, Y, 60, 14, 0, f, on, t));
          else if (still) run(nm + ' (no hit)', all, (f, on, t) => FXART.defence(q, id, 'reflect', X, Y, 60, f, on, t));
          else if (m.kind === 'melee') { const w = Math.min(m.reach, m.cap || 132) / 2, h = m.h / 2, k = m.shape === 'circle' ? 1 : 0; run(nm, inBox(w, h, k), (f, on, t) => FXART.box(q, id, X, Y, w, h, k, f, on, t)); }
          else if (m.kind === 'proj') run(nm, inBox(m.size, m.size, 1), (f, on, t) => FXART.proj(q, id, m.shape, X, Y, m.size, f, on, t));
          else run(nm, m.shape === 'rect' ? (x, y) => Math.abs(x) < m.size / 2 && y < 0 && y > -m.size : inBox(m.size, m.size, 1), (f, on, t) => FXART.defence(q, id, 'x', X, Y, m.size, f, on, t));
        }
        FXART.mv = 0;
        run(id + ' defence', () => true, (f, on, t) => FXART.defence(q, id, 'reflect', X, Y, 80, f, on, t));
      }
      return R; }, a === 'dot' ? ['dot'] : [a, c]);
    for (const o of res) { shapes++; if (o.err) bad2.push(o.name + ': ' + o.err); if (!/defence|no hit/.test(o.name) && o.cover < MIN_SHAPE) low.push(`${o.name} ${(100 * o.cover).toFixed(0)}%`); if (o.tell > MAX_TELL) bad2.push(`${o.name}: warning paints ${(100 * o.tell).toFixed(0)}% of the attack`); if (!/defence|no hit/.test(o.name) && o.tw < 0.7) bad2.push(`${o.name}: warning only ${(100 * o.tw).toFixed(0)}% as wide`); }
  }
  say(!bad2.length, `${shapes} attack shapes of 7 painters: one draw each, canvas left as found, warnings are light sketches of the full width ${bad2.slice(0, 6).join(' | ')}`);
  say(!low.length, `every painted attack fills at least ${100 * MIN_SHAPE}% of its hit shape ${low.join(' | ')}`);
  const sh = await pg.evaluate(() => { const v = [], T = S.ST; let f = 1000; const one = (seen, fuse, life, st, n) => { f += 50; const p = { on: true, fuse: 1, life: 10, born: f - 1 }; if (seen) FXART.shown(p, 3, f, 0); p.fuse = fuse; p.life = life; p.on = false; FXART.shown(p, 3, f + 1, st); return FXART.shown(p, 3, f + 1 + n, T.IDLE); };
    for (const st of [T.HITSTUN, T.BLOCKSTUN, T.DOWN, T.KO]) for (const seen of [1, 0]) v.push(one(seen, 0, 9, st, 5), !one(seen, 0, 9, st, 10), !one(seen, 0, 80, st, 13), !one(seen, 0, 9, st, -1000)); v.push(!one(1, 0, 9, T.MOVE, 2), !one(1, 0, 9, T.IDLE, 2), !one(1, 5, 10, T.HITSTUN, 1), !one(1, 0, -1, T.HITSTUN, 1)); return v; });
  say(sh.every(Boolean), 'a landed set-down attack stays on screen for its live frames, cut, washed, waiting and flying ones vanish at once ' + (sh.every(Boolean) ? '' : sh.join()));
  const p2 = await open(true); await p2.evaluate(() => FXART.want('wave', 'dot', null)); await p2.waitForTimeout(1500);
  say(await p2.evaluate(() => !FXART.proj(cx, 'wave', 'circle', 400, 300, 140, 1, true, 0) && FXART.ready()) && !p2.er.length, 'one missing picture: flat shape, nothing waits, no error');
  console.log('FXART CHECK:', bad ? 'FAIL ' + bad : 'PASS'); await b.close(); web.close(); process.exitCode = bad ? 1 : 0;
})().catch(e => { console.log('FXART CHECK: FAIL', e.message.slice(0, 400)); process.exit(1); });
