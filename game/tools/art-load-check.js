// LOAD1 check: painted fighters and cards loaded as files. Every pose shows its own picture of the file, retry and fallback, slow and stopped downloads,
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
        const s = await open(null, w), p = s.p; if (process.env.MUT) await p.evaluate(() => { const t = FR.state[2].at; const x = t[3]; t[3] = t[4]; t[4] = x; });
        const all = await p.evaluate(() => FR.all());
        // the files cut into single pictures a second time, here, apart from the game's own cutter
        const cut = f => {
          const u = fs.readFileSync(path.join(ROOT, f)), out = [];
          for (let i = 12; i + 8 <= u.length;) {
            const n = u.readUInt32LE(i + 4);
            if (u.toString('latin1', i, i + 4) === 'ANMF') { const h = Buffer.alloc(30); h.write('RIFF', 0); h.writeUInt32LE(22 + n - 16, 4); h.write('WEBPVP8X', 8); h.writeUInt32LE(10, 16); h[20] = 16; u.copy(h, 24, i + 14, i + 20); out.push('data:image/webp;base64,' + Buffer.concat([h, u.subarray(i + 24, i + 8 + n)]).toString('base64')); }
            i += 8 + n + (n & 1);
          }
          return out;
        };
        const FILES = (await p.evaluate(() => P.map(q => FRAME_META.f[q.id][MOVE_SMALL ? 120 : 200].src))).map(cut);
        const r = await p.evaluate(async FILES => {
          const px = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const k = c.getContext('2d'); k.drawImage(im, 0, 0); return new Uint32Array(k.getImageData(0, 0, c.width, c.height).data.buffer); };
          const bad = [], z = MOVE_SMALL ? 120 : 200; let n = 0;
          for (let i = 0; i < P.length; i++) {
            const F = FRAME_META.f[P[i].id][z];
            const see = async (j, im, w, h, name) => {
              n++; const v = new Image(); v.src = FILES[i][j]; await v.decode(); const a = px(v), b = im ? px(im) : [];
              if (v.width !== w || v.height !== h || a.length !== b.length || a.some((q, k) => q !== b[k])) bad.push(P[i].id + ' ' + name);
            };
            await see(0, SPR[i].img, F.t[1], F.t[2], 'sprite');
            for (let j = 0; j < F.t.length; j += 5) {
              const pose = FRAME_META.poses[F.t[j]], o = MFR[i][MOVE_POSES.indexOf(pose)]; if (!o) { bad.push(pose + ' not in MOVE_POSES'); continue; }
              if (o.w !== F.t[j + 1] || o.h !== F.t[j + 2] || o.ax !== F.t[j + 3] || o.ay !== F.t[j + 4]) bad.push(P[i].id + ' ' + pose + ' size or anchor'); await see(j / 5 + 1, o.img, o.w, o.h, pose);
            }
          }
          return { n, bad, want: P.reduce((s, q) => s + FRAME_META.f[q.id][z].t.length / 5 + 1, 0) };
        }, FILES);
        say(all && r.n > 400 && r.n === r.want && !r.bad.length, `${w} px page: ${r.n} pictures compared pixel by pixel with the files, ${r.bad.length} differ ${r.bad.slice(0, 4).join(', ')}`); await s.close();
      }
    },
    async gone() {
      let dead = true; const s = await open(u => dead && /frames\/wave/.test(u) ? '404' : ''), p = s.p; await start(p, 0, 4); let ok = await inFight(p), r = await state(p);
      // the stand-in is the 120 px stance, as tall as the table says
      const tall = await p.evaluate(() => { return FRAME_META.f.wave[120].t[2]; });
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
