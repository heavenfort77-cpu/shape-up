// The game's own reader (game/frames.js) opens every double-size file: right count, exactly 2x frames and anchors, and the picture reduced to 200 px beside the shipped one.
// Usage: node check2x.js <folder with frames/ and frames-400.json> <game dir>. Use the unzipped files: the shared folder adds a signature block to loose .webp files and the reader checks exact sizes.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [O, G, sheet] = process.argv.slice(2), F4 = JSON.parse(fs.readFileSync(O + '/frames-400.json'));
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = [O, G].map(d => path.join(d, u)).find(f => fs.existsSync(f) && fs.statSync(f).isFile()); if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<script src=frames-meta.js></script><script src=frames.js></script>'); } if (!f) { r.statusCode = 404; return r.end(); } r.end(fs.readFileSync(f)); });
srv.listen(0, async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1900, height: 1000 } }); await pg.goto('http://localhost:' + srv.address().port); let bad = 0;
  for (const id of Object.keys(F4)) {
    const res = await pg.evaluate(async ([id, F]) => {
      const M = typeof FRAME_META !== 'undefined' ? FRAME_META : window.FRAME_META, mk = m => ShapeFrames.create({ meta: m, painters: [{ id }], poses: M.poses, flash: [], bodyH: 100, small: false, warm() {}, next: () => 0 });
      const A = mk(M), f = Object.assign({}, M.f[id], { 200: F }), B = mk(Object.assign({}, M, { f: { [id]: f } })), ok = [await A.all(), await B.all()], out = [];
      M.poses.forEach((p, i) => { const a = A.MFR[0][i], c = B.MFR[0][i]; if (!a.img && !c.img) return; if (!a.img || !c.img) return out.push(p + ' missing');
        if (c.img.width !== 2 * a.w || c.img.height !== 2 * a.h || c.ax !== 2 * a.ax || c.ay !== 2 * a.ay) return out.push(p + ' size');
        const d = im => { const k = document.createElement('canvas'); k.width = a.w; k.height = a.h; const x = k.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.fillStyle = '#556'; x.fillRect(0, 0, a.w, a.h); x.drawImage(im, 0, 0, a.w, a.h); return x.getImageData(0, 0, a.w, a.h).data; }, x = d(a.img), y = d(c.img); let s = [0, 0, 0], e = 0, n = a.w * a.h; for (let j = 0; j < x.length; j++) if (j % 4 < 3) { e += Math.abs(x[j] - y[j]); s[j % 4] += y[j] - x[j]; }
        n = Math.max(...s.map(v => Math.abs(v / n))); window.DE = Math.max(window.DE || 0, e / a.w / a.h / 3); window.DM = Math.max(window.DM || 0, n); if (e / a.w / a.h / 3 > 9 || n > 2) out.push(p + ' differs ' + (e / a.w / a.h / 3).toFixed(1) + ' tone ' + n.toFixed(1)); });
      const r = { ok, n: A.MFR[0].filter(e => e.img).length, out, err: A.err + B.err, de: (window.DE || 0).toFixed(1), dm: (window.DM || 0).toFixed(1) }; window.DE = window.DM = 0; return r;
    }, [id, F4[id]]); const pass = res.ok[0] && res.ok[1] && !res.out.length; bad += !pass; console.log(pass ? 'PASS' : 'FAIL', id, res.n + ' poses', 'largest mean difference ' + res.de, 'tone ' + res.dm, res.out.join('; '), res.err);
  }
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
