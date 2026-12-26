// LOAD1 (2026-12-23): painted fighter art, loaded per fighter just before it is needed (files and sizes: frames-meta.js, made by
// tools/split_moves.py). The title no longer waits for any of it. want([a, b]) on the VS card (or the ladder screen) downloads and
// decodes two fighters and lets the others go, so memory holds two painted fighters at most; the downloaded bytes are kept (about
// 4 MB for all seven), so a rematch never downloads again. background() fetches the rest quietly while the player is in the menus.
// A file that fails is tried again; after the last try the fight starts with the small standing sprites, and the next fight tries again.
(function (root) {
'use strict';
// ===================== FRAMES CONFIG =====================
const FR_CONFIG = {
  // tries per file, and the wait before each new try (ms)
  TRIES: 3, RETRY_MS: [400, 1200],
  // a download that brings no byte for this long is dropped and tried again (ms); a slow one that still moves is never dropped
  STALL_MS: 6000,
  // pictures decoded at the same time (4 slowed the arena's own decode on the same card: 50 ms frames, trace 2026-12-23)
  DECODE_AT_ONCE: 2,
  // main-thread time per screen frame for turning decoded pictures into canvases (ms), so the card never stutters
  PAINT_MS: 4,
};
// ===================== end FRAMES CONFIG =====================
// canvas work done in this screen frame; the next frame starts a new budget
const SLOT = { ms: 0, next: null, n: 0, worst: 0 };
async function slot() { while (SLOT.ms >= FR_CONFIG.PAINT_MS) { if (!SLOT.next) SLOT.next = new Promise(r => requestAnimationFrame(() => { SLOT.ms = 0; SLOT.next = null; r(); })); await SLOT.next; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
// animated WebP bytes -> [first byte of the picture's chunks, end, w, h] per picture; throws on a cut-off file
function pictures(u) {
  const out = [], u24 = i => u[i] | (u[i + 1] << 8) | (u[i + 2] << 16), u32 = i => (u24(i) | (u[i + 3] << 24)) >>> 0;
  if (u.length < 12 || u32(8) !== 0x50424557) throw new Error('not a WebP file');
  for (let i = 12; i + 8 <= u.length;) {
    const n = u32(i + 4); if (i + 8 + n > u.length) throw new Error('file cut off');
    if (u32(i) === 0x464d4e41) out.push([i + 24, i + 8 + n, u24(i + 14) + 1, u24(i + 17) + 1]);
    i += 8 + n + (n & 1);
  }
  return out;
}
// one picture as a still WebP file: a new header in front of the untouched picture chunks
function still(u, p) {
  const n = p[1] - p[0], b = new Uint8Array(30 + n), w = p[2] - 1, h = p[3] - 1, size = 22 + n;
  b.set([82, 73, 70, 70, size & 255, size >> 8 & 255, size >> 16 & 255, size >>> 24, 87, 69, 66, 80, 86, 80, 56, 88, 10, 0, 0, 0, 16, 0, 0, 0, w & 255, w >> 8, 0, h & 255, h >> 8, 0]);
  b.set(u.subarray(p[0], p[1]), 30); return new Blob([b], { type: 'image/webp' });
}
// the white silhouette of a picture. The picture itself is drawn as it was decoded (CARD2: a canvas copy of each of the 80 to 90 pictures was a second drawing job for the VS card and a
// texture of its own for the whole fight)
// painted by the processor: on the graphics chip these two draws had a program of their own to build, a 45 to 55 ms frame under the VS card (laptop trace 2026-12-26)
const CPU_2D = { willReadFrequently: true };
function flashOf(im) {
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const k = c.getContext('2d', CPU_2D); k.drawImage(im, 0, 0);
  k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height); return c;
}
// decoded off the main thread (an Image may decode again when first drawn); old browsers take the Image way
async function decoded(u, p) {
  const f = still(u, p); if (typeof createImageBitmap === 'function') { try { return await createImageBitmap(f); } catch (e) { /* the Image below decides */ } }
  const im = new Image(), url = URL.createObjectURL(f); im.src = url;
  try { await im.decode(); } finally { URL.revokeObjectURL(url); }
  return im;
}
// one picture file, decoded off the main thread: ok(picture) or fail(). An Image drawn for the first time decodes on the main thread, even after decode()
// (up to 45 ms for a double-size arena). A page without fetch or createImageBitmap takes the Image way. complete and naturalWidth as on an Image
function picture(src, ok, fail) {
  const plain = () => { const im = new Image(); im.onload = () => { const go = () => ok(im); im.decode().then(go, go); }; im.onerror = fail; im.src = src; };
  if (typeof createImageBitmap !== 'function' || typeof fetch !== 'function') { plain(); return; }
  fetch(src).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then(inTurn).then(im => { im.complete = true; im.naturalWidth = im.width; return im; }).then(ok, plain);
}
// one arena or attack picture is decoded at a time: ten at once kept every core busy, and the VS card's own frames waited for them
let turn = Promise.resolve();
function inTurn(blob) { const p = turn.then(() => createImageBitmap(blob)); turn = p.catch(() => 0); return p; }
// opts: { meta, painters, poses (index order), flash (poses that get a white hit silhouette), bodyH, small (120 px art), hd (LOOK1: double-size art where the table has it), warm(canvas), next() (painter index to fetch first) }
function create(o) {
  const M = o.meta, ids = o.painters.map(p => p.id), size = o.small ? 120 : 200, st = [];
  // SPR: standing sprite per painter (KO pose, and the stand-in); MFR: one entry per pose, img null until painted
  const SPR = ids.map(id => ({ ax: M.f[id].ax, img: null, flash: null }));
  const MFR = ids.map((id, i) => {
    const f = M.f[id][size], row = o.poses.map(() => ({ img: null, flash: null, w: 0, h: 0, ax: 0, ay: 0, k: 0 }));
    const file = f => { const at = []; for (let j = 0; j < f.t.length; j += 5) at.push(row[o.poses.indexOf(M.poses[f.t[j]])] || null); return { id, file: f.src, bytes: f.bytes, u: f.u || 0, z: f.u ? size / f.u : 1, t: f.t, at, buf: null, got: 0, load: null, ctl: null, halted: false }; };
    // hd = the same pictures at double size: fetched only after every fighter's normal file, and used from the next fight on once it is here, so nobody waits for it
    const big = o.hd && !o.small && M.f[id][400];
    st.push(Object.assign(file(f), { hd: big ? file(big) : null, sharp: false, want: false, painted: false, failed: false, tried: false, gen: 0, job: null }));
    measure(row, st[i]);
    return row;
  });
  // sizes and anchors of the file that is about to be painted, and world units per picture px: the stance picture's height maps to the body height (one scale per file)
  function measure(row, x) {
    for (let j = 0; j < x.at.length; j++) { const e = x.at[j], q = j * 5; if (e) { e.w = x.t[q + 1]; e.h = x.t[q + 2]; e.ax = x.t[q + 3]; e.ay = x.t[q + 4]; } }
    // NEW1: the repainted fighters have a fixed scale (u = picture px per body height), so a low stance does not change their size
    const k = x.u ? o.bodyH / x.u : row[0].h ? o.bodyH / row[0].h : 0; for (const e of row) e.k = k;
  }
  const FLASH = o.poses.map(n => o.flash.indexOf(n) >= 0), spare = ids.map(() => null), WANT = [];
  const R = { SPR, MFR, state: st, err: '', spare: false };
  // bytes of one file, or null after the last try (or when s was let go)
  async function fetchFile(src, bytes, count, s) {
    for (let k = 0; k < FR_CONFIG.TRIES; k++) {
      if (k) await sleep(FR_CONFIG.RETRY_MS[k - 1]);
      const ctl = new AbortController(); let timer = 0, stopped = false;
      const alive = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), FR_CONFIG.STALL_MS); };
      if (s) { s.got = 0; s.ctl = { stop: () => { stopped = true; ctl.abort(); } }; }
      try {
        alive();
        const r = await fetch(src, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status);
        let u;
        if (r.body && r.body.getReader) {
          u = new Uint8Array(bytes); let n = 0; const rd = r.body.getReader();
          for (;;) { const c = await rd.read(); if (c.done) break; alive(); if (n + c.value.length > bytes) throw new Error('wrong size'); u.set(c.value, n); n += c.value.length; if (s) s.got = n; }
          if (n !== bytes) throw new Error('file cut off');
        } else u = new Uint8Array(await r.arrayBuffer());
        if (pictures(u).length !== count) throw new Error('wrong picture count');
        clearTimeout(timer); if (s) { s.got = bytes; s.ctl = null; } return u;
      } catch (e) { clearTimeout(timer); if (s) s.ctl = null; if (stopped) { s.halted = true; return null; } R.err = src + ': ' + e; }
    }
    return null;
  }
  function download(s) {
    if (s.buf) return Promise.resolve(s.buf);
    if (!s.load) s.load = fetchFile(s.file, s.bytes, s.at.length + 1, s).then(u => { s.load = null; s.buf = u; return u; });
    return s.load;
  }
  async function paint(s) {
    if (s.painted || !s.want) return;
    const i = st.indexOf(s), gen = s.gen, big = !!(s.hd && s.hd.buf), x = big ? s.hd : s;
    let u = await download(x);
    // a background download stopped just before it was wanted starts again
    if (!u && s.want && s.gen === gen && !s.tried && s.halted) { s.tried = true; u = await download(s); }
    if (s.gen !== gen) return;
    if (!u) { s.failed = true; return; }
    const P = pictures(u); let n = 0; s.sharp = big; measure(MFR[i], x);
    const lane = async () => {
      while (n < P.length && s.gen === gen) {
        const j = n++, im = await decoded(u, P[j]); if (s.gen !== gen) return;
        await slot(); if (s.gen !== gen) return;
        const t0 = performance.now(), e = j ? x.at[j - 1] : SPR[i]; if (!e) continue;
        const f = !j || FLASH[MFR[i].indexOf(e)] ? flashOf(im) : null;
        e.flash = f; e.img = im; o.warm(im); if (f) o.warm(f);
        const ms = performance.now() - t0; SLOT.ms += ms; SLOT.n++; if (ms > SLOT.worst) SLOT.worst = ms;
      }
    };
    try { await Promise.all(Array.from({ length: FR_CONFIG.DECODE_AT_ONCE }, lane)); if (s.gen === gen) s.painted = true; }
    catch (e) { if (s.gen !== gen) return; R.err = x.file + ': ' + e; x.buf = null; s.failed = true; if (big) s.hd = null; }
  }
  // a picture let go gives its memory back at once
  function drop(e) { if (e.img && e.img.close) e.img.close(); if (e.flash) e.flash.width = 0; e.img = null; e.flash = null; }
  function release(s) {
    const i = st.indexOf(s); s.gen++; s.want = false; s.painted = false; s.failed = false;
    for (const e of MFR[i]) drop(e);
    if (!spare[i] || SPR[i].img !== spare[i].img) drop(SPR[i]);
    if (spare[i]) { SPR[i].img = spare[i].img; SPR[i].flash = spare[i].flash; }
  }
  // the fighters (painter indices) the next fight draws; the others are let go. Resolves when both are painted or have failed
  R.want = function (a, b) {
    WANT.length = 0; WANT.push(st[a]); if (b !== a) WANT.push(st[b]);
    for (const s of st) if (WANT.indexOf(s) < 0 && (s.want || s.painted)) release(s);
    for (const s of st) { if (WANT.indexOf(s) < 0 && s.ctl) s.ctl.stop(); if (s.hd && s.hd.ctl) s.hd.ctl.stop(); }
    // the double-size file came in after this fighter was painted: paint again from it
    for (const s of WANT) if (s.painted && !s.sharp && s.hd && s.hd.buf) release(s);
    for (const s of WANT) if (!s.painted && !(s.job && s.want && !s.failed)) {
      // an older job of this fighter (let go, then wanted again) ends first, so two never paint at once
      const old = s.job; s.want = true; s.failed = false; s.tried = false; s.halted = false;
      const job = s.job = (old || Promise.resolve()).then(() => paint(s)).then(() => { if (s.job === job) s.job = null; });
    }
    return Promise.all(WANT.map(s => s.job));
  };
  // per frame: still downloading or decoding a wanted fighter (no allocation)
  function busy() { for (let i = 0; i < WANT.length; i++) if (!WANT[i].painted && !WANT[i].failed) return true; return false; }
  // share of the wanted bytes that has arrived, 0 to 1
  function progress() { let g = 0, n = 0; for (let i = 0; i < WANT.length; i++) { g += WANT[i].buf ? WANT[i].bytes : WANT[i].got; n += WANT[i].bytes; } return n ? g / n : 1; }
  R.busy = busy; R.progress = progress;
  async function loadSpare() {
    const u = await fetchFile(M.spare, M.spareBytes, M.ids.length, null); if (!u) return;
    const P = pictures(u);
    for (let j = 0; j < P.length; j++) {
      const i = ids.indexOf(M.ids[j]), im = await decoded(u, P[j]), c = spare[i] = { img: im, flash: flashOf(im) };
      if (!SPR[i].img) { SPR[i].img = c.img; SPR[i].flash = c.flash; }
    }
    R.spare = true;
  }
  // quiet downloads for the rest of the visit, one at a time: stand-ins, the highlighted fighter, then everyone else.
  // A wanted fighter always goes first; one failed round here is no harm, the fight asks again
  R.background = async function () {
    try { await loadSpare(); } catch (e) { R.err = 'spare: ' + e; }
    const tries = st.map(() => 0);
    for (;;) {
      while (R.busy()) await Promise.all(WANT.map(s => s.load || s.job));
      let s = st[o.next()]; if (s.buf || tries[st.indexOf(s)] > 1) s = st.find((x, i) => !x.buf && tries[i] < 2);
      if (s) { s.halted = false; if (!await download(s) && !s.halted) tries[st.indexOf(s)]++; }
      if (!s) break;
    }
    // LOOK1: then the double-size files, the highlighted fighter first; menus only, so a fight never shares its connection or its frame with them
    const more = st.filter(s => s.hd), fails = new Map();
    for (;;) {
      while (R.busy() || o.playing()) await sleep(500);
      const left = more.filter(s => s.hd && !s.hd.buf && (fails.get(s) || 0) < 2), s = left.indexOf(st[o.next()]) >= 0 ? st[o.next()] : left[0];
      if (!s) return;
      s.hd.halted = false; if (!await download(s.hd) && !s.hd.halted) fails.set(s, (fails.get(s) || 0) + 1);
    }
  };
  // checks only: every fighter painted at once
  R.all = async function () { WANT.length = 0; for (const s of st) { s.want = true; WANT.push(s); if (!s.painted) await (s.job = paint(s)); s.job = null; } return st.every(s => s.painted); };
  return R;
}
root.ShapeFrames = { FR_CONFIG, SLOT, create, picture, pictures, still };
})(typeof globalThis !== 'undefined' ? globalThis : this);
