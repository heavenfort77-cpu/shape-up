// Final-round check of the double-size build as a desktop player gets it: the other checks run on the locked 960 x 540 canvas.
// 1 moves: every skill and super of every painter, frame by frame, on the sharp canvas: its warning picture comes first, the strike picture on the first active
//   frame, back to rest at the end, a picture in every frame, a repainted fighter shows its own pictures.
// 2 fights: real fights through the VS card, both sides played by bots, with double-size fighters and arena: every painter once, the heaviest pair first and last.
//   Every fight starts clean (no round won, full health, bare floor, hit effects on), also when the card runs out of time in the middle of its rehearsal.
//   Two fighters in memory at most, the same pair costs the same again, picture draws per frame, script memory flat.
// Speed is not judged here (no graphics chip): the laptop run does that. The slow-machine step-down is held off so the sharp canvas stays.
// Usage: node tools/sharp-check.js [moves|fights, default both]     MUT=1 (moves): a strike shown one frame late, must fail
'use strict';
const { chromium } = require('playwright'), path = require('path'), { execFileSync } = require('child_process');
// most picture draws in one frame of a fight (project rule: under 500), script memory growth from the first to the last fight in MB, play per fight in s
const DRAWS_MAX = 500, HEAP_MB = 8, PLAY_S = 5;
(async () => {
  const web = await require('./serve.js')(path.join(__dirname, '..', 'index.html')), b = await chromium.launch({ args: ['--enable-precise-memory-info'] }), part = process.argv[2] || 'both'; let fails = 0;
  const say = (ok, m) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
  const open = async () => {
    const c = await b.newContext({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e).slice(0, 200)));
    await p.addInitScript(() => { window.SHARP_TEST = true; }); await p.goto(web.url); await p.waitForFunction(() => typeof FR === 'object' && LOOK.back); await p.evaluate(() => { LOOK.LOOK_CONFIG.SLOW_MS = 1e9; scene = 'menu'; });
    await p.waitForFunction(() => FR.state.every(s => s.hd && s.hd.buf), null, { timeout: 90000 }); return p;
  };
  if (part !== 'fights') {
    const p = await open(); await p.evaluate(() => FR.all());
    const r = await p.evaluate(MUT => {
      window.requestAnimationFrame = () => 0; const MV = S.MV, out = []; let n = 0; const ok = (v, m) => { n++; if (!v) out.push(m); };
      const ALL = [MV.SPECIAL, MV.RISE, MV.BACK, MV.SPECIAL2, MV.RISE2, MV.BACK2, MV.SUPER1, MV.SUPER, MV.SUPER3]; ShapeArcade.A.mode = 'cpu'; let own = 0;
      ok(LOOK.k === 2 && cv.width === 1920, `canvas ${cv.width} wide, scale ${LOOK.k}`);
      for (let i = 0; i < P.length; i++) {
        const j = (i + 1) % P.length; pick = i; cpu = j; S.resetRound(g, i, j); newRound(); scene = 'fight'; bannerT = 0; const a = g.f[0], F = MFR[i];
        ok(FR.state[i].sharp, P[i].id + ': not painted from the double-size file');
        for (const mv of ALL) {
          const at = OWN_POSE[mv], mine = at && F[at + 2].w > 0, d = S.specOf(a, mv), nm = `${P[i].id} ${d.name}`; if (mine) own++;
          a.st = S.ST.MOVE; a.mv = mv; a.mf = 0; a.hs = 0; a.y = 0; a.hitDone = 0; a.crouch = false; a.chain = 0;
          const m = S.moveData(a), su = m[0], ac = m[1], re = m[2], seq = []; let hit = -1, wind = -1, blank = 0;
          for (let f = 1; f <= su + ac + re; f++) {
            // a counter answers on its catch, half way through its stance
            if (d.kind === 'counter' && f === su + (ac >> 1)) a.hitDone = 1;
            a.mf = f; a.hs = 0; const q = moveFrame(a); if (seq[seq.length - 1] !== q) seq.push(q); draw(); if (!F[LASTFI[0]].img || LASTFI[0] !== q) blank++;
            if (mine && q === at && wind < 0) wind = f; if (mine && q === at + 2 && hit < 0) hit = f;
          }
          const names = seq.map(q => MOVE_POSES[q]).join(' > '); ok(!blank, `${nm}: ${blank} frames without their own picture (${names})`); ok(seq.length > 1, `${nm}: one picture for the whole move (${names})`);
          if (mine) { const want = d.kind === 'counter' ? su + (ac >> 1) : su + 1 - (MUT ? 1 : 0); ok(hit === want, `${nm}: strike picture on frame ${hit}, the attack starts on ${want}`); ok(wind > 0 && wind <= su / 2, `${nm}: its warning picture starts on frame ${wind} of ${su}`); }
          a.st = S.ST.IDLE; a.mv = MV.NONE; a.mf = 0; ok(moveFrame(a) === 0, nm + ': does not end on the stance');
        }
      }
      return { out, n, own };
    }, process.env.MUT === '1');
    for (const f of r.out.slice(0, 25)) console.log('FAIL ' + f); fails += r.out.length;
    say(!r.out.length, `${r.n - r.out.length} of ${r.n} picture tests over 63 skills and supers (${r.own} with their own pictures)`); say(!p.errs.length, 'moves: page errors ' + p.errs.length + ' ' + (p.errs[0] || '')); await p.context().close();
  }
  if (part !== 'moves') {
    const p = await open(), top = /HEAVIEST (\w+),(\w+)/.exec(execFileSync(process.execPath, [path.join(__dirname, 'files-check.js')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: Object.assign({}, process.env, { MUT: '', ALLNEW: '' }) }).toString());
    const ids = await p.evaluate(() => P.map(q => q.id)), rest = ids.filter(i => i !== top[1] && i !== top[2]), PAIRS = [[top[1], top[2]], [rest[0], rest[1]], [rest[2], rest[3]], [rest[4], rest[0]], [top[1], top[2]]].map(q => q.map(i => ids.indexOf(i)));
    await p.evaluate(() => {
      const X = window.__x = { d: 0, max: 0, sup: 0, frames: 0 }, o = cx.drawImage; cx.drawImage = function () { X.d++; return o.apply(cx, arguments); }; const dr = window.draw; window.draw = function () { X.d = 0; dr(); if (scene === 'fight') { X.frames++; if (X.d > X.max) X.max = X.d; } };
      ShapeModes.MODES_CONFIG.ROUNDS_TO_WIN = 99; VIEW.ROUNDS_TO_WIN = 99; let pb = null, rd = -1, was = 0;
      // the bot gets one more floor tile every 12 steps, so supers come often
      readPlayer = function (i) { const m = ShapeArcade.A.m, a = g.f[0]; if (m.round !== rd) { rd = m.round; pb = B.makeBot(B.PROFILES.expert, B.rng(rd + 7)); } B.botInput(g, a, g.f[1], pb, i); if (g.frame % 12 === 0) for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== 0) { g.tiles[k] = 0; break; } const s = a.st === S.ST.MOVE && S.isSuper(a.mv) ? 1 : 0; if (s && !was) X.sup++; was = s; };
    });
    // what the fight starts from, read in the very frame the card opens; cut = 1: the card's time runs out while the rehearsal is on
    const begin = (a, c, cut) => p.evaluate(([a, c, cut]) => new Promise(done => {
      scene = 'menu'; ShapeArcade.A.mode = 'cpu'; pick = a; window.__hit = window.__hit || g.onHit; g.onHit = window.__hit; const n = P.length, R = Math.random, W = ShapeArcade.LW, H = ShapeArcade.RH, c0 = W.capped; Math.random = () => (((c - a - 1 + n) % n) + 0.5) / (n - 1); ShapeArcade.startMatch(); Math.random = R; let f = 0, art = 0;
      const look = () => { if (scene === 'load') { f++; if (FR.busy()) art = f; if (cut && H.r > 318 && !H.done) W.artT = W.t - 99; return requestAnimationFrame(look); } const m = ShapeArcade.A.m;
        done({ start: [m.round, m.wins.join('-'), g.f.map(x => Math.round(x.hp)).join('-'), g.tiles.filter(t => t >= 0).length < 3 ? 'bare' : 'painted', g.frame < 30 ? 'new' : g.frame, typeof g.onHit].join(' '), capped: W.capped - c0, frames: f - art, reh: H.r }); }; requestAnimationFrame(look); }), [a, c, cut || 0]);
    const CLEAN = '1 0-0 100-100 bare new function', px = [], heap = [];
    for (const [a, c] of PAIRS) {
      const v = await begin(a, c);
      const s = await p.evaluate(() => ({ t: ShapeArcade.LW.t, bad: ShapeArcade.RH.bad, sharp: [pick, cpu].every(i => FR.state[i].sharp), who: [pick, cpu].map(i => P[i].id).join(' against '), none: [pick, cpu].reduce((n, i) => n + MFR[i].filter(e => e.w && !e.img).length, 0), kept: FR.state.filter(x => x.painted).length, sc: STG.sc, px: MFR.flat().concat(SPR).reduce((n, e) => n + (e.img ? e.img.width * e.img.height : 0) + (e.flash ? e.flash.width * e.flash.height : 0), 0) }));
      await p.waitForTimeout(PLAY_S * 1000); px.push(s.px);
      const c0 = await p.context().newCDPSession(p); await c0.send('HeapProfiler.collectGarbage'); heap.push((await c0.send('Runtime.getHeapUsage')).usedSize / 1e6); await c0.detach();
      const e = await p.evaluate(() => [scene, LOOK.k]); say(v.start === CLEAN && s.sharp && !s.none && s.kept === 2 && s.sc === 2 && !s.bad && e[0] === 'fight' && e[1] === 2, `${s.who}: ${(s.px * 4 / 1048576).toFixed(0)} MB of fighter pictures; starts with ${v.start}; missing ${s.none}, fighters kept ${s.kept}, arena x${s.sc}, after ${PLAY_S} s: ${e.join(' x')}`);
      console.log(`INFO ${s.who}: card ${s.t.toFixed(1)} s here, ${v.frames} card frames after the art was in${v.capped ? ', cut off by its time limit' : ''} (at 60 Hz ${(v.frames / 60).toFixed(1)} s of the 4 s limit)`);
    }
    { const s = await begin(PAIRS[1][0], PAIRS[1][1], 1); say(s.start === CLEAN && s.capped === 1, `the card runs out of time in its rehearsal (step ${s.reh}): the fight starts with ${s.start}, not ${CLEAN}`); }
    const x = await p.evaluate(() => __x), last = px.length - 1; say(px[last] === px[0], `the heaviest pair costs the same on its last visit (${(px[last] * 4 / 1048576).toFixed(0)} MB)`);
    say(heap[last] - heap[0] < HEAP_MB, 'script memory after each fight, MB: ' + heap.map(v => v.toFixed(1)).join(' ')); say(x.max > 0 && x.max < DRAWS_MAX, `most picture draws in a frame: ${x.max} (under ${DRAWS_MAX}), ${x.frames} frames, ${x.sup} supers`); say(x.sup > 0, 'at least one super was played');
    say(!p.errs.length, 'fights: page errors ' + p.errs.length + ' ' + (p.errs[0] || ''));
  }
  await b.close(); web.close(); console.log(fails ? `SHARP CHECK: FAIL ${fails}` : 'SHARP CHECK: PASS'); process.exitCode = fails ? 1 : 0;
})().catch(e => { console.log('SHARP CHECK: FAIL', String(e).slice(0, 400)); process.exit(1); });
