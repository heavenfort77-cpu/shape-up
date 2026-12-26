// LOAD1 check: painted fighters and cards loaded as files. Same pictures as the source art, retry and fallback, slow and stopped downloads,
// quick changes of mind, rematches, memory. Usage: node tools/art-load-check.js [page, default index.html]   MUT=1: planted fault, must fail
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PAGE = path.resolve(process.argv[2] || path.join(ROOT, 'index.html'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
// rule(url, nth request of that url) -> '' serve, '404', 'cut' (half the file, then closed), 'hang' (no byte, ever), 'drip' (slow but moving)
function serve() {
  const S = { rule: () => '', hits: {} };
  S.srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/' ? PAGE : path.join(ROOT, u); S.hits[u] = (S.hits[u] || 0) + 1;
    fs.readFile(f, (e, d) => {
      const m = S.rule(u, S.hits[u]);
      // NEW1: the page with the art before the repaint, whose sources are kept
      if (m === 'old') d = Buffer.from(String(d).replace(/FIGHTER_ART: 'new'/, "FIGHTER_ART: 'old'"));
      if (e || m === '404') { r.writeHead(404); return r.end(); }
      const h = { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' };
      if (m === 'hang') return;
      if (m === 'cut') { r.writeHead(200, h); return r.end(d.subarray(0, d.length >> 1)); }
      r.writeHead(200, h); if (m !== 'drip') return r.end(d);
      let i = 0; const t = setInterval(() => { r.write(d.subarray(i, i += Math.ceil(d.length / 60))); if (i >= d.length) { clearInterval(t); r.end(); } }, 100);
    });
  });
  return S;
}
(async () => {
  const b = await chromium.launch(); let fails = 0; const say = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
  async function open(rule, w) {
    const s = serve(); s.rule = rule || (() => ''); await new Promise(r => s.srv.listen(0, r)); const p = await b.newPage({ viewport: { width: w || 960, height: 540 } }); s.errs = []; p.on('pageerror', e => s.errs.push(String(e).slice(0, 160)));
    await p.goto(`http://127.0.0.1:${s.srv.address().port}/`); await p.waitForFunction(() => typeof FR === 'object'); s.p = p; s.close = async () => { await p.close(); s.srv.closeAllConnections(); s.srv.close(); }; return s;
  }
  // a versus fight of painters a and c through the real VS card; resolves in the fight
  const start = (p, a, c) => p.evaluate(([a, c]) => { ShapeArcade.A.mode = 'cpu'; pick = a; const n = P.length; Math.random = () => (((c - a - 1 + n) % n) + 0.5) / (n - 1); ShapeArcade.startMatch(); }, [a, c]);
  const inFight = p => p.waitForFunction(() => scene === 'fight', null, { timeout: 45000 }).then(() => true, () => false);
  const state = p => p.evaluate(() => ({ painted: P.map((x, i) => MFR[i].filter(o => o.img && o.img.width).length), need: P.map((x, i) => MFR[i].filter(o => o.w).length), spr: P.map((x, i) => SPR[i].img ? SPR[i].img.height : 0), t: ShapeArcade.LW.t, err: FR.err, px: P.reduce((n, x, i) => n + MFR[i].reduce((m, o) => m + (o.img ? o.img.width * o.img.height : 0) + (o.flash ? o.flash.width * o.flash.height : 0), 0), 0) }));
  const files = s => Object.entries(s.hits).filter(([u]) => /^\/frames\/(?!spare)/.test(u)).reduce((n, [, k]) => n + k, 0);
  const tests = {
    async same() {
      for (const w of [960, 600]) {
        const s = await open(u => u === '/' ? 'old' : '', w), p = s.p; if (process.env.MUT) await p.evaluate(() => { const t = FR.state[2].at; const x = t[3]; t[3] = t[4]; t[4] = x; });
        const all = await p.evaluate(() => FR.all()); await p.addScriptTag({ url: '/moves7.js' }); await p.addScriptTag({ url: '/sprites.js' }); await p.addScriptTag({ url: '/cards.js' });
        const r = await p.evaluate(async () => {
          const px = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const k = c.getContext('2d'); k.drawImage(im, 0, 0); return new Uint32Array(k.getImageData(0, 0, c.width, c.height).data.buffer); };
          const img = async src => { const im = new Image(); im.src = src; await im.decode(); return im; }, bad = [], h = MOVE_SMALL ? 'h120' : 'h200'; let n = 0;
          const cmp = async (src, c, name) => { n++; const a = px(await img(src)), d = c ? px(c) : []; if (a.length !== d.length || a.some((v, i) => v !== d[i])) bad.push(name); };
          for (let i = 0; i < P.length; i++) {
            const M = MOVE_SRC7[P[i].id]; await cmp(SPRITE_SRC[P[i].id][h], SPR[i].img, P[i].id + ' sprite'); await cmp(CARD_SRC[P[i].id], await img(FRAME_META.cards[P[i].id]), P[i].id + ' card'); if (SPR[i].ax !== SPRITE_SRC[P[i].id].ax) bad.push(P[i].id + ' sprite anchor');
            for (const pose in M) { const o = MFR[i][MOVE_POSES.indexOf(pose)], q = M[pose][h]; if (!o) { bad.push(pose + ' not in MOVE_POSES'); continue; } await cmp(q.src, o.img, P[i].id + ' ' + pose); if (o.ax !== q.ax || o.ay !== q.ay || o.w !== q.w || o.h !== q.h) bad.push(P[i].id + ' ' + pose + ' anchor'); }
          }
          return { n, bad };
        });
        say(all && r.n === 421 && !r.bad.length, `${w} px page: ${r.n} pictures compared pixel by pixel with the source art, ${r.bad.length} differ ${r.bad.slice(0, 4).join(', ')}`); await s.close();
      }
    },
    async gone() {
      let dead = true; const s = await open(u => dead && /frames\/wave/.test(u) ? '404' : ''), p = s.p; await start(p, 0, 4); let ok = await inFight(p), r = await state(p);
      // the stand-in is the 120 px stance, as tall as the table says
      const tall = await p.evaluate(() => { const m = (FRAME_META.n && FRAME_META.n.wave) || FRAME_META.f.wave; return m[120].t[2]; });
      say(ok && r.painted[0] === r.need[0] && r.painted[4] === 0 && r.spr[4] === tall && !s.errs.length, `Namiko's file missing: the fight starts after ${r.t.toFixed(1)} s with her small standing sprite (${r.spr[4]} px), the other fighter painted ${r.painted[0]}/${r.need[0]}, page errors ${s.errs.length}`);
      await p.waitForTimeout(1500); say(await p.evaluate(() => scene) === 'fight', 'that fight keeps running');
      dead = false; await start(p, 0, 4); ok = await inFight(p); r = await state(p); say(ok && r.painted[4] === r.need[4], `file back: the next fight paints her (${r.painted[4]}/${r.need[4]})`); await s.close();
    },
    async retry() {
      const s = await open((u, k) => /frames\/grid/.test(u) && k === 1 ? 'cut' : /frames\/dot/.test(u) && k < 3 ? '404' : ''), p = s.p; await start(p, 1, 6); const ok = await inFight(p), r = await state(p);
      say(ok && r.painted[1] === r.need[1] && r.painted[6] === r.need[6], `one file cut off once, one missing twice: tried again, both painted (${r.painted[1]}/${r.need[1]}, ${r.painted[6]}/${r.need[6]})`); await s.close();
    },
    async hang() {
      const s = await open((u, k) => /frames\/howl/.test(u) && k === 1 ? 'hang' : ''), p = s.p; await start(p, 5, 3); const ok = await inFight(p), r = await state(p);
      say(ok && r.painted[5] === r.need[5] && r.t < 12, `a download that never answers is dropped and tried again: painted ${r.painted[5]}/${r.need[5]} after ${r.t.toFixed(1)} s`); await s.close();
    },
    async dead() {
      const s = await open(u => /^\/(frames|cards)\//.test(u) ? '404' : ''), p = s.p; await start(p, 2, 5); const ok = await inFight(p); await p.waitForTimeout(500);
      const lit = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 96; c.height = 54; const k = c.getContext('2d'); k.drawImage(cv, 0, 0, 96, 54); return new Set(new Uint32Array(k.getImageData(0, 0, 96, 54).data.buffer)).size; });
      say(ok && !s.errs.length && lit > 50 && await p.evaluate(() => scene) === 'fight', `no art file loads at all: the fight still starts with plain shapes (${lit} colours on screen), page errors ${s.errs.length}`);
      await p.evaluate(() => { scene = 'select'; }); await p.waitForTimeout(300); say(await p.evaluate(() => scene) === 'select' && !s.errs.length, 'select screen without card pictures: runs'); await s.close();
    },
    async slow() {
      const s = await open(u => /frames\/(constellation|mosaic)/.test(u) ? 'drip' : ''), p = s.p; await start(p, 2, 3); await p.waitForTimeout(3000);
      const m = await p.evaluate(() => [scene, FR.progress()]); const ok = await inFight(p), r = await state(p);
      say(m[0] === 'load' && m[1] > 0.1 && m[1] < 1, `slow download: the card shows ${(m[1] * 100).toFixed(0)}% at 3 s`); say(ok && r.t > 5 && r.painted[2] === r.need[2] && r.painted[3] === r.need[3], `slow download (6 s): the card waits past its 4 s cap, both painted at ${r.t.toFixed(1)} s`); await s.close();
    },
    async minds() {
      const s = await open(), p = s.p;
      await p.evaluate(async () => { const z = ms => new Promise(r => setTimeout(r, ms)); for (let k = 0; k < 12; k++) { FR.want(k % 7, (k * 3 + 1) % 7); await z(k * 7); } FR.want(0, 1); FR.want(2, 3); await FR.want(0, 1); });
      const r = await state(p), odd = r.painted.filter((n, i) => i > 1 && n); say(r.painted[0] === r.need[0] && r.painted[1] === r.need[1] && !odd.length && !s.errs.length, `14 quick changes of fighters: the last two are complete (${r.painted[0]}/${r.need[0]}, ${r.painted[1]}/${r.need[1]}), the others let go (${odd.length} left over), page errors ${s.errs.length} ${s.errs[0] || ""}`);
      await p.evaluate(() => FR.want(4, 4)); const q = await state(p); say(q.painted[4] === q.need[4] && q.painted.filter(n => n).length === 1, 'both players on the same fighter: loaded once'); await s.close();
    },
    async again() {
      const s = await open(), p = s.p; await p.waitForFunction(() => FR.state.every(x => x.buf), null, { timeout: 40000 }); const n0 = files(s); let max = 0, pairs = 0; const px = [];
      for (const [a, c] of [[0, 1], [0, 1], [2, 6], [4, 5], [6, 3], [0, 1]]) { await start(p, a, c); if (!await inFight(p)) break; pairs++; const r = await state(p); max = Math.max(max, r.painted.filter(n => n).length); px.push(r.px); }
      say(pairs === 6 && n0 === 7 && files(s) === n0, `7 fighter files came in the background; 6 fights and rematches asked for ${files(s) - n0} more`);
      say(max === 2 && px[5] === px[0], `never more than ${max} painted fighters in memory; the same pair costs the same ${(px[0] * 4 / 1048576).toFixed(0)} MB on its first and last fight`);
      say(await p.evaluate(() => ShapeArcade.RH.bad) === 0 && !s.errs.length, `rehearsal restored every match, page errors ${s.errs.length}`); await s.close();
    },
  };
  const only = process.env.ONLY ? process.env.ONLY.split(',') : process.env.MUT ? ['same'] : Object.keys(tests);
  for (let i = 0; i < only.length; i += 2) await Promise.all(only.slice(i, i + 2).map(k => tests[k]().catch(e => say(false, k + ': ' + e))));
  await b.close(); console.log(fails ? `ART LOAD CHECK: FAIL ${fails}` : 'ART LOAD CHECK: PASS'); process.exit(fails ? 1 : 0);
})();
