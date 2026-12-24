// Names what the browser did in each long frame from the title to the first seconds of a fight, on the real key path.
// A Chrome trace runs over the whole path. For every frame gap over LIMIT ms: the scene, the time since the last scene change, and per thread
// the tasks with the most own time inside the gap (the GPU process's threads too, where shader and pipeline builds happen).
// Usage: node trace.js <game folder> [profile nolimit|fast20] ; env CHANNEL, HEADED=1, LIMIT=30, ACT=700 (ms between keys), FIGHTS=1, TRACE=0 (frames only, the control), TITLE_WAIT=0
// FIRST=1: only the first Enter after a load in a fresh browser (WAIT ms after the title). VARIANT takes one thing away:
//   full | noctx (no AudioContext) | noelem (no keep-alive <audio>) | noaudio (neither) | blank-ctx, blank-elem, blank-none (an empty page that does only that on the key)
// ROUNDS=60: after the VS card two bots fight that many seconds and rounds end on a short clock (RF sim frames); prints the worst frame after every round start. VARIANT takes one thing away:
//   full | nopaint (the arena's combined pictures are not rebuilt) | nobanner | nosound | notiles (the floor cache is not cleared) | plain (no arena paint at all)
'use strict';
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), PROFILE = process.argv[3] || 'nolimit', LIMIT = +process.env.LIMIT || 30, ACT = +process.env.ACT || 700, FIGHTS = +process.env.FIGHTS || 1, TRACE = process.env.TRACE !== '0', FIRST = process.env.FIRST === '1', VARIANT = process.env.VARIANT || 'full';
// blank page: what the page does at load (PRE) and on the key (KEY), by VARIANT
const NEWC = "const a=window.__a=new AudioContext();a.resume();const g=a.createGain();g.connect(a.destination);";
const BL = { 'blank-ctx': ['', NEWC], 'blank-elem': ['', "new Audio(W).play().catch(()=>{})"], 'blank-none': ['', ''],
  // the browser lists the sound devices in the background at load
  'blank-enum': ["navigator.mediaDevices.enumerateDevices().then(d=>window.__M.push([performance.now(),'enumerateDevices '+d.length+' after '+Math.round(performance.now()-T)+' ms']))", NEWC],
  // a muted sound plays at load
  'blank-muted': ["const m=new Audio(W);m.muted=true;m.loop=true;m.play().then(()=>window.__M.push([performance.now(),'muted audio plays after '+Math.round(performance.now()-T)+' ms']),e=>window.__M.push([performance.now(),'muted refused']))", NEWC],
  // the sound graph starts without a device, which is attached in the background
  'blank-sink': ['', "const a=window.__a=new AudioContext({sinkId:{type:'none'}});a.resume();const g=a.createGain();g.connect(a.destination);const t=performance.now();const q=a.setSinkId('');window.__M.push([t,'setSinkId call '+(performance.now()-t).toFixed(1)+' ms, rate '+a.sampleRate]);q.then(()=>window.__M.push([performance.now(),'device attached after '+Math.round(performance.now()-t)+' ms']),e=>window.__M.push([performance.now(),'setSinkId refused '+e]))"],
  // the same without a device ever: the control for the constructor alone
  'blank-nosink': ['', "const a=window.__a=new AudioContext({sinkId:{type:'none'}});a.resume()"],
  // the sound graph is made at load, before any key (moves the wait to the load: the control)
  'blank-early': [NEWC, 'window.__a.resume()'] }[VARIANT] || ['', ''];
const BLANK = `<!DOCTYPE html><canvas id=c width=960 height=540></canvas><script>var scene='opening',cardOpen=false,ShapeArcade={},ShapeAudio={},n=0;const T=performance.now(),W='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';const x=c.getContext('2d');(function f(){requestAnimationFrame(f);x.fillStyle='#123';x.fillRect(0,0,960,540);x.fillStyle='#fff';x.fillRect(n++%900,200,40,40)})();setTimeout(()=>{${BL[0]}},500);addEventListener('keydown',()=>{${BL[1]}},{once:true})</script>`;
const NET = { nolimit: null, fast20: [20, 20] };
const ROUNDS = +process.env.ROUNDS || 0;
// one change to one file per variant; a pattern that is not there stops the run
const CUT = { nopaint: ['paint.js', 'half.fill(0); built = 0;', 'half.fill(0);'], nobanner: ['index.html', 'if (bannerT > 0) { cx.fillStyle', 'if (false) { cx.fillStyle'], nosound: ['index.html', 'SA.play(0, SA.EV.ROUND, 0);', ''],
  notiles: ['index.html', 'STG.cctx.clearRect(0, 0, STG.cache.width, STG.cache.height);', ''], plain: ['paint.js', '  ON: true,', '  ON: false,'] }[VARIANT];
const rd = f => { let t = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (ROUNDS && CUT && CUT[0] === f) { if (!t.includes(CUT[1])) { console.log('FAIL variant pattern missing: ' + VARIANT); process.exit(1); } t = t.replace(CUT[1], CUT[2]); } return t; };
const PAGE = Buffer.from(rd('index.html').replace(/<script src="([\w.]+)"><\/script>/g, (m, f) => '<script>\n' + rd(f) + '\n</script>').replace(/^[ \t]*\/\/.*\n/gm, ''));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u);
  if (u === '/host') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(`<!DOCTYPE html><iframe id=f src="http://localhost:${srv.address().port}/" width=960 height=540 style="border:0" allow="autoplay; fullscreen; gamepad"></iframe>`); }
  if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(VARIANT.startsWith('blank') ? BLANK : PAGE); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch({ channel: process.env.CHANNEL || undefined, headless: process.env.HEADED !== '1', args: ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(), c = await p.context().newCDPSession(p), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  if (NET[PROFILE]) { await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: NET[PROFILE][1], downloadThroughput: NET[PROFILE][0] * 125000, uploadThroughput: NET[PROFILE][0] * 60000 }); }
  await p.addInitScript(([lim, on]) => {
    const G = window.__G = [], S = window.__S = [], M = window.__M = []; let pt = 0, sc0 = '', bn = 0;
    const f = n => { let sc = 'page'; try { sc = cardOpen ? 'card' : scene; if (sc === 'intro' || sc === 'opening' || sc === 'title') sc = 'title'; } catch (e) { /* loading */ }
      if (pt && n - pt > lim) { G.push([Math.round((n - pt) * 10) / 10, sc0 === sc ? sc : sc0 + '>' + sc, pt]); performance.measure('GAP', { start: pt, end: n }); }
      if (window.__R) { if (bannerT > 0) bn = 1; else if (bn) { bn = 0; __R.open = __R.open || []; __R.open.push(n); } }
      if (sc !== sc0) S.push([n, sc]); sc0 = sc; pt = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
    const ST = window.__ST = [], SEEN = new Set(), GK = new WeakMap(), P2 = CanvasRenderingContext2D.prototype;
    for (const k of ['createLinearGradient', 'createRadialGradient', 'createPattern']) { const f0 = P2[k]; P2[k] = function (...a) { const q = f0.apply(this, a); if (q) GK.set(q, k.slice(6)); return q; }; }
    const sk = v => typeof v === 'string' ? 'col' : GK.get(v) || 'obj';
    if (on) for (const k of ['fillRect', 'strokeRect', 'fill', 'stroke', 'fillText', 'strokeText', 'clip', 'putImageData', 'drawImage']) { const f0 = P2[k]; P2[k] = function (...a) { const m = this.getTransform();
      const q = k + (k === 'drawImage' ? (a[0] instanceof HTMLCanvasElement ? '(canvas)' : '(img)') : '') + (k.endsWith('Text') ? ' ' + this.font : '') + ' ' + this.globalCompositeOperation + (this.globalAlpha < 1 ? ' a<1' : '') + ' ' + sk(k.startsWith('stroke') ? this.strokeStyle : this.fillStyle) + (Math.abs(m.b) + Math.abs(m.c) > 1e-6 ? ' rot' : '') + (this.shadowBlur ? ' shadow' : '') + (this.filter !== 'none' ? ' filter' : '') + (this.canvas && this.canvas.id ? '' : ' offscreen');
      if (!SEEN.has(q)) { SEEN.add(q); ST.push([performance.now(), q]); } return f0.apply(this, a); }; }
    window.__own = (o, k, name) => { const g0 = o[k]; o[k] = function () { const a = performance.now(); const r = g0.apply(this, arguments), d = performance.now() - a; if (d > 2) { M.push([a, name + ' ' + d.toFixed(1) + ' ms']); performance.measure('OWN ' + name, { start: a, end: a + d }); } return r; }; };
  }, [LIMIT, TRACE]);
  if (FIRST) await p.addInitScript(v => {
    if (v === 'noctx' || v === 'noaudio') { window.AudioContext = undefined; window.webkitAudioContext = undefined; }
    if (v === 'noelem' || v === 'noaudio') window.Audio = function () { return { play: () => Promise.resolve(), pause() {}, setAttribute() {}, style: {} }; };
    const M = window.__M, tm = (n, f) => { const a = performance.now(), r = f(), d = performance.now() - a; M.push([a, n + ' ' + d.toFixed(1) + ' ms']); performance.measure('OWN ' + n, { start: a, end: a + d }); return r; };
    const AC = window.AudioContext; if (AC) window.AudioContext = class extends AC { constructor(o) { const a = performance.now(); if (o) super(o); else super(); M.push([a, 'new AudioContext ' + (performance.now() - a).toFixed(1) + ' ms']); } };
    if (AC) { const rs = AC.prototype.resume; AC.prototype.resume = function () { const a = performance.now(); return tm('resume', () => rs.call(this)).then(x => { M.push([performance.now(), 'context running after ' + (performance.now() - a).toFixed(0) + ' ms']); return x; }); }; }
    const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { const a = performance.now(), mu = this.muted, q = tm('audio.play', () => pl.call(this)); q.then(() => M.push([performance.now(), (mu ? 'muted' : 'open') + ' sound plays after ' + Math.round(performance.now() - a) + ' ms']), e => M.push([performance.now(), (mu ? 'muted' : 'open') + ' sound refused ' + e.name])); return q; };
    addEventListener('keydown', () => { M.push([performance.now(), 'KEY']); window.__KEY = window.__KEY || performance.now(); }, true);
  }, VARIANT);
  let tr = null; const ev = [];
  if (TRACE) { tr = await b.newBrowserCDPSession(); tr.on('Tracing.dataCollected', e => { for (const x of e.value) ev.push(x); });
    await tr.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: (process.env.LEAN ? ['blink.user_timing', 'disabled-by-default-skia.shaders', 'gpu.dawn'] : ['toplevel', 'gpu', 'cc', 'viz', 'blink', 'v8', 'devtools.timeline', 'blink.user_timing', 'gpu.angle', 'disabled-by-default-gpu.service', 'disabled-by-default-skia.gpu', 'disabled-by-default-skia.shaders', 'skia', 'gpu.dawn', 'webaudio', 'media', 'ipc,toplevel.flow']).join(',').split(',') } }); }
  const IFR = process.env.IFRAME === '1'; await p.goto(`http://127.0.0.1:${srv.address().port}/${IFR ? 'host' : ''}`); const F = IFR ? p.frames().find(f => f !== p.mainFrame()) : p; await F.waitForFunction(() => typeof ShapeArcade === 'object' && typeof ShapeAudio === 'object', null, { timeout: 60000 });
  if (!FIRST) await p.evaluate(() => { if (window.ShapeVs) { __own(ShapeVs, 'begin', 'vs.begin'); __own(ShapeVs, 'draw', 'vs.draw'); __own(ShapeVs, 'warm', 'vs.warm'); } if (typeof FR === 'object') __own(FR, 'want', 'FR.want'); if (ShapeAudio.preparePainters) __own(ShapeAudio, 'preparePainters', 'preparePainters'); for (const k of ['loadStage', 'warmStep', 'drawSelect', 'drawMenu']) if (typeof window[k] === 'function') __own(window, k, k); });
  if (ROUNDS) await p.evaluate(([ko, sd]) => { let s = 12345 + sd; Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); ShapeModes.MODES_CONFIG.ROUNDS_TO_WIN = 99; VIEW.ROUNDS_TO_WIN = 99; let pb = null, rn = -1;
    readPlayer = function (i) { const m = ShapeArcade.A.m; if (m.round !== rn) { rn = m.round; pb = B.makeBot(B.PROFILES.expert, B.rng(rn + 7)); } B.botInput(g, g.f[0], g.f[1], pb, i); };
    if (ko) setInterval(() => { if (scene === 'fight' && g.frame > ko && g.frame < ko + 400) g.f[(ShapeArcade.A.m.round & 1)].hp = Math.min(g.f[(ShapeArcade.A.m.round & 1)].hp, 1); }, 100);
    window.__R = []; const n0 = newRound; newRound = function () { const a = performance.now(); n0(); const d = performance.now() - a; performance.measure('RSTART', { start: a, end: a + 1 }); __R.push(a); __M.push([a, 'ROUND ' + ShapeArcade.match.round + ' starts, newRound ' + d.toFixed(1) + ' ms']); }; }, [+process.env.KO || 0, +process.env.SEED || 0]);
  await p.waitForTimeout(+process.env.TITLE_WAIT || ACT);
  const tap = async k => { await p.keyboard.press(k, { delay: 70 }); await p.waitForTimeout(ACT); }, sc = () => p.evaluate(() => cardOpen ? 'card' : scene);
  if (FIRST) { if (IFR) await p.locator('#f').focus(); await p.waitForTimeout(+process.env.WAIT || 2500); await p.keyboard.press('Enter', { delay: 70 }); await p.waitForTimeout(2500); }
  for (let n = 0; n < (FIRST ? 0 : FIGHTS); n++) { let s; const t0 = Date.now();
    while ((s = await sc()) !== 'fight' && Date.now() - t0 < 60000) {
      if (s === 'load') { await p.waitForTimeout(50); continue; }
      if (s === 'menu') { await p.evaluate(() => { while (ShapeArcade.A.menuMode() !== 'cpu') ShapeArcade.A.menu++; }); await tap('Enter'); }
      else if (s === 'card') { if (await p.evaluate(() => CTL.page === 4)) await p.keyboard.press('ArrowRight', { delay: 70 }); await tap('Enter'); }
      else await tap('Enter'); }
    if (s !== 'fight') { console.log('FAIL stuck at ' + s); break; }
    if (ROUNDS) await p.evaluate(rf => { S.CONFIG.ROUND_FRAMES = rf; }, +process.env.RF || 600);
    await p.waitForTimeout(ROUNDS ? ROUNDS * 1000 : 3000);
    // then the match ends for real: the end screen fades to the winner's colour too
    if (ROUNDS) { await p.evaluate(() => { VIEW.ROUNDS_TO_WIN = ShapeModes.MODES_CONFIG.ROUNDS_TO_WIN = 1; ShapeArcade.A.m.wins[0] = ShapeArcade.A.m.wins[1] = 0; g.f[1].hp = 1; }); await p.waitForFunction(() => scene === 'end' && (window.__END = window.__END || performance.now()) < performance.now() - 2500, null, { timeout: 40000 }).catch(() => console.log('FAIL no end screen')); } if (n + 1 < FIGHTS) await p.evaluate(() => { scene = 'select'; pick = (pick + 1) % P.length; }); }
  const r = await F.evaluate(() => ({ g: __G, s: __S, m: __M, st: __ST, r: window.__R || [], o: (window.__R || {}).open || [] }));
  if (tr) { const done = new Promise(k => tr.once('Tracing.tracingComplete', k)); await tr.send('Tracing.end'); await done; }
  if (FIRST) { const key = await F.evaluate(() => window.__KEY || 0), a = r.g.filter(x => x[2] + x[0] > key), w = a.reduce((m, x) => x[0] > m[0] ? x : m, [0, '', key]);
    console.log(`FIRSTKEY ${VARIANT}: worst frame after the key ${w[0]} ms, ${Math.round(w[2] + w[0] - key)} ms after it; ${r.m.filter(x => x[0] >= key - 1).slice(0, 14).map(x => x[1]).join(', ')} || before the key, from 0.4 s: worst frame ${r.g.filter(x => x[2] > 400 && x[2] + x[0] <= key).reduce((m, x) => Math.max(m, x[0]), 0)} ms; ${r.m.filter(x => x[0] < key - 1).map(x => x[1]).join(', ')}`); r.g = a; }
  if (ROUNDS) { const f0 = (r.s.find(x => x[1] === 'fight') || [0])[0]; r.g = r.g.filter(x => x[2] >= f0);
    const near = r.r.map(t => r.g.filter(x => x[2] + x[0] > t && x[2] < t + 400).reduce((m, x) => Math.max(m, x[0]), 0)), far = r.g.filter(x => !r.r.some(t => x[2] + x[0] > t && x[2] < t + 400)).map(x => x[0]);
    console.log(`ROUNDS ${VARIANT}: ${await p.evaluate(() => P[pick].id + ' vs ' + P[cpu].id)}; ${near.length} round starts, worst frame within 0.4 s of each: ${near.join(' ')} ms; other frames over ${LIMIT} ms: ${far.length}, over 30 ms: ${far.filter(x => x > 30).length}${far.length ? ' (' + far.sort((a, z) => z - a).slice(0, 8).join(' ') + ')' : ''}`);
    for (const t of r.r) console.log(`   round start at ${(t / 1000).toFixed(2)} s: ${r.g.filter(x => x[2] + x[0] > t && x[2] < t + 400).map(x => x[0] + ' ms at +' + Math.round(x[2] - t)).join(', ') || 'no long frame'}`);
    r.keep = new Set(r.g.filter(x => x[0] > 28 || r.r.some(t => x[2] + x[0] > t && x[2] < t + 400))); }
  const at = t => { let a = r.s[0]; for (const x of r.s) if (x[0] <= t + 1) a = x; return a ? `${a[1]} +${Math.round(t - a[0])} ms` : ''; };
  console.log(`${path.basename(ROOT)} ${PROFILE} trace ${TRACE ? 'on' : 'off'}: page errors ${errs.length}${errs[0] ? ' ' + errs[0] : ''}; scenes ${r.s.map(x => x[1] + ' ' + (x[0] / 1000).toFixed(2)).join(', ')}`);
  const name = {}, pn = {}; for (const e of ev) if (e.ph === 'M') { if (e.name === 'thread_name') name[e.pid + ':' + e.tid] = e.args.name; if (e.name === 'process_name') pn[e.pid] = e.args.name; }
  // user timing marks in page order give the trace's clock
  const gapAll = ev.filter(e => e.name === 'GAP' && e.ph === 'b').sort((a, b2) => a.ts - b2.ts), gaps = gapAll.slice(Math.max(0, gapAll.length - r.g.length)), X = ev.filter(e => e.ph === 'X' && e.dur > 300), by = {};
  for (const e of X) (by[e.pid + ':' + e.tid] = by[e.pid + ':' + e.tid] || []).push(e);
  for (const k in by) by[k].sort((a, b2) => a.ts - b2.ts || b2.dur - a.dur);
  // picture decodes and uploads in the 0.4 s after each round start, against the 0.4 s just before it
  if (ROUNDS && TRACE && gaps.length && r.g.length) { const off = gaps[0].ts - r.g[0][2] * 1000;
    for (const t of r.r) for (const [nm, a, z] of [['before', t - 400, t], ['after', t, t + 400]]) { const c = {};
      for (const e of ev) { if (e.ph !== 'X' || !/decode|upload|mipmap|CreateTexture|WritePixels|TransferCache|createImage|ImageProvider/i.test(e.name)) continue; const m = (e.ts - off) / 1000; if (m < a || m >= z) continue; const k = (pn[e.pid] || '?') + ' ' + e.name; const q = c[k] = c[k] || [0, 0]; q[0]++; q[1] += (e.dur || 0) / 1000; }
      console.log(`   PIC ${nm} round start ${(t / 1000).toFixed(1)}: ` + (Object.entries(c).sort((x, y) => y[1][1] - x[1][1]).slice(0, 9).map(x => `${x[0]} x${x[1][0]} ${x[1][1].toFixed(1)} ms`).join('; ') || '-')); } }
  // every drawing program the browser builds once the fight is on, and when: none should be built in open play (a real graphics chip waits for each)
  const rs = ev.filter(e => e.name === 'RSTART' && e.ph === 'b').sort((a, z) => a.ts - z.ts);
  if (ROUNDS && TRACE && rs.length) { const off = rs[0].ts - r.r[0] * 1000, f0 = r.s.find(x => x[1] === 'fight')[0], B = {};
    // program builds: Skia's own event, or Dawn's where a browser logs only that one (Edge on the laptop); never both, so nothing counts twice
    const skia = ev.filter(e => e.name === 'createGraphicsPipeline'), made = skia.length ? skia : ev.filter(e => e.name === 'CreatePipelineAsyncEvent::InitializeImpl'), descOf = e => e.args && (e.args.desc || e.args.label) || '';
    for (const e of made) { const m = (e.ts - off) / 1000; if (m < f0) continue; let k = 0; while (k < r.r.length && r.r[k] <= m) k++; const op = r.o.filter(x => x > (r.r[k - 1] || 0))[0]; const key = `${m >= (r.s.find(x => x[1] === 'end') || [1e12])[0] - 20 ? 'END SCREEN' : op && m > op - 20 ? 'IN PLAY' : 'banner'} round ${k} +${Math.round((m - (r.r[k - 1] || f0)) / 20) * 20}`; (B[key] = B[key] || []).push([(e.dur || 0) / 1000, descOf(e) || '']); }
    for (const k in B) { console.log(`   BUILD ${k} ms: ${B[k].length} programs, ${B[k].reduce((a, x) => a + x[0], 0).toFixed(1)} ms: ${B[k].map(x => x[1].slice(0, 170)).join(' || ')}`); }
    const all = made.length; if (!all) console.log('FAIL the trace holds no program builds at all: this count proves nothing');
    { const c0 = (r.s.find(x => x[1] === 'load') || [0])[0], cd = made.filter(e => (e.ts - off) / 1000 >= c0 && (e.ts - off) / 1000 < f0); console.log(`   CARD ${cd.length} programs built under the VS card: ` + cd.map(e => (descOf(e) || '').replace('RP((RGBA8+', '(')).filter(d => /HSLC|x4/.test(d)).map(d => d.slice(0, 190)).join(' || ')); }
    console.log(`BUILDS ${VARIANT} (${all} in the whole page): ${Object.entries(B).filter(([k]) => k.startsWith('IN PLAY')).reduce((a, x) => a + x[1].length, 0)} programs built in open play, ${Object.entries(B).filter(([k]) => k.startsWith('END')).reduce((a, x) => a + x[1].length, 0)} on the end screen`); }
  r.g.forEach((g, i) => {
    if (r.keep && !r.keep.has(g)) return;
    console.log(`GAP ${g[0]} ms in ${g[1]}, from ${at(g[2])} (page ${(g[2] / 1000).toFixed(2)} s); own calls: ${r.m.filter(m => m[0] > g[2] - 40 && m[0] < g[2] + g[0]).map(m => m[1]).join(', ') || '-'}`);
    const q = gaps[i]; if (!q) return; const a = q.ts, z = a + g[0] * 1000;
    const pl = ev.filter(e => /pipeline|CompileShader|ShaderModule|skgpu|Graphite/i.test(e.name) && !/^Graphics.Pipeline|PipelineReporter/.test(e.name) && e.ts + (e.dur || 0) > a && e.ts < z && e.args && Object.keys(e.args).length).map(e => `${e.name} ${((e.dur || 0) / 1000).toFixed(0)} ms ${JSON.stringify(e.args).slice(0, 260)}`);
    for (const l of [...new Set(pl)].slice(0, 24)) console.log('      P ' + l);
    const fx = ev.filter(e => e.name === 'CompileShaderFXC' && e.ts + e.dur > a && e.ts < z).map(e => Math.round(e.dur / 1000)); if (fx.length) console.log(`      FXC compiles ${fx.length}: ${fx.join(' ')} ms`);
    const st0 = r.st.filter(x => x[0] >= g[2] - 60 && x[0] <= g[2] + g[0]); for (const x of st0.slice(0, 40)) console.log('      S ' + (x[0] - g[2]).toFixed(0) + ' ' + x[1]);
    for (const k in by) { if (!/GPU|Renderer/.test(pn[k.split(':')[0]] || '') || /VSync|OfflineAudio/.test(name[k] || '')) continue; const own = {}, st = []; let sum = 0;
      for (const e of by[k]) { const s = Math.max(a, e.ts), d = Math.min(z, e.ts + e.dur) - s; if (d <= 0) continue;
        while (st.length && st[st.length - 1].z <= e.ts) st.pop();
        const nm = e.name + (e.args && e.args.data && (e.args.data.functionName || e.args.data.url) ? ':' + String(e.args.data.functionName || e.args.data.url).slice(-30) : e.args && e.args.src_func ? ':' + e.args.src_func : '');
        own[nm] = (own[nm] || 0) + d; if (st.length) own[st[st.length - 1].nm] -= d; else sum += d; st.push({ z: e.ts + e.dur, nm }); }
      if (sum / 1000 < Math.max(ROUNDS ? 2 : 6, g[0] * 0.15)) continue;
      console.log(`    ${pn[k.split(':')[0]] || '?'} / ${name[k] || k}: busy ${(sum / 1000).toFixed(0)} ms: ` + Object.entries(own).sort((x, y) => y[1] - x[1]).slice(0, 7).filter(x => x[1] > 800).map(x => `${x[0]} ${(x[1] / 1000).toFixed(1)}`).join(', ')); }
  });
  await b.close(); srv.close(); process.exit(0);
})();
