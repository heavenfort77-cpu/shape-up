// Winner colour pictures: game/stages/<arena>_c_win_<painter>_<far|near>.webp (7 arenas x 7 painters x 2 layers = 98, lossless).
// Made here, before release, so the game does no pixel work in a fight. Source: tools/win-src/<arena>_c_lum.json (luminance + alpha,
// from make_stages.py) and, from index.html, VIEW.WIN_* and the painters' fx colours. Run again after changing any of them.
// Usage: node tools/make-win.js         writes the pictures (needs python3 with Pillow)
//        node tools/make-win.js check   compares every shipped picture with what the current source gives (needs playwright)
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const G = path.join(__dirname, '..'), OUT = path.join(G, 'stages'), SRC = path.join(__dirname, 'win-src');
// largest allowed difference per channel (0-255, colour times alpha: the browser rounds there)
const TOL = 2;
const html = fs.readFileSync(path.join(G, 'index.html'), 'utf8');
// a top-level const object of index.html, read as data (LOOK only names the menu font there)
function obj(name) { const a = html.indexOf('\nconst ' + name + ' = {'), b = html.indexOf('\n};', a); if (a < 0 || b < 0) throw new Error('no ' + name); return new Function('LOOK', 'return ' + html.slice(html.indexOf('{', a), b + 2))({ FONT: '' }); }
const VIEW = obj('VIEW'), STYLE = obj('STYLE'), IDS = Object.keys(STYLE);
// the winner's ramp as a 256-entry table (ink -> colour 1 -> colour 3 -> colour 2, saturation per painter)
function ramp(pid) {
  const lut = new Uint8Array(768), rgb = [], r0 = VIEW.WIN_RAMP[0], r1 = VIEW.WIN_RAMP[1], sat = VIEW.WIN_SAT[pid] !== undefined ? VIEW.WIN_SAT[pid] : 1;
  for (let c = 0; c < 4; c++) { const h = STYLE[pid].fx[(VIEW.WIN_ORDER_BY[pid] || VIEW.WIN_ORDER)[c]]; for (let o = 0; o < 3; o++) rgb.push(parseInt(h.slice(1 + o * 2, 3 + o * 2), 16)); }
  for (let v = 0; v < 256; v++) {
    const t = Math.min(1, Math.max(0, (v - VIEW.WIN_LUM[0]) / (VIEW.WIN_LUM[1] - VIEW.WIN_LUM[0])));
    const s = t > r1 ? 2 : t > r0 ? 1 : 0, a = s === 0 ? 0 : s === 1 ? r0 : r1, b = s === 0 ? r0 : s === 1 ? r1 : 1, u = (t - a) / (b - a);
    const R = rgb[s * 3] * (1 - u) + rgb[s * 3 + 3] * u, Gr = rgb[s * 3 + 1] * (1 - u) + rgb[s * 3 + 4] * u, B = rgb[s * 3 + 2] * (1 - u) + rgb[s * 3 + 5] * u;
    const grey = 0.3 * R + 0.59 * Gr + 0.11 * B;
    lut[v * 3] = grey + (R - grey) * sat; lut[v * 3 + 1] = grey + (Gr - grey) * sat; lut[v * 3 + 2] = grey + (B - grey) * sat;
  }
  return lut;
}
// every picture as { name, w, h, px (RGBA) }
function pictures() {
  const all = [];
  for (const arena of IDS) {
    const b = Buffer.from(JSON.parse(fs.readFileSync(path.join(SRC, arena + '_c_lum.json'), 'utf8')).b64, 'base64'); let off = 0;
    for (const layer of ['far', 'near']) {
      const w = b.readUInt16LE(off), h = b.readUInt16LE(off + 2); off += 4;
      for (const pid of IDS) { const lut = ramp(pid), px = Buffer.alloc(w * h * 4);
        for (let i = 0; i < w * h; i++) { const l = b[off + i * 2] * 3; px[i * 4] = lut[l]; px[i * 4 + 1] = lut[l + 1]; px[i * 4 + 2] = lut[l + 2]; px[i * 4 + 3] = b[off + i * 2 + 1]; }
        all.push({ name: `${arena}_c_win_${pid}_${layer}.webp`, w, h, px }); }
      off += w * h * 2;
    }
  }
  return all;
}
const ENC = 'import sys\nfrom PIL import Image\nw,h=int(sys.argv[1]),int(sys.argv[2])\nim=Image.frombytes("RGBA",(w,h),sys.stdin.buffer.read())\nim=im if im.getextrema()[3][0]<255 else im.convert("RGB")\nim.save(sys.argv[3],"WEBP",lossless=True,quality=100,method=6)';
function make() {
  let kb = 0; const all = pictures();
  for (const p of all) { const f = path.join(OUT, p.name), r = spawnSync('python3', ['-c', ENC, p.w, p.h, f], { input: p.px }); if (r.status) throw new Error(String(r.stderr)); kb += fs.statSync(f).size / 1024; }
  console.log(`winner pictures: ${all.length} written, ${kb.toFixed(0)} KB`);
}
async function check() {
  const { chromium } = require('playwright'), br = await chromium.launch(), pg = await br.newPage(), all = pictures(); let bad = 0, worst = 0;
  for (const p of all) {
    const f = path.join(OUT, p.name); if (!fs.existsSync(f)) { console.log('FAIL missing ' + p.name); bad++; continue; }
    const d = await pg.evaluate(async ([src, w, h, want]) => {
      const im = new Image(); im.src = src; await im.decode(); if (im.width !== w || im.height !== h) return 999;
      const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d'); k.drawImage(im, 0, 0); const a = k.getImageData(0, 0, w, h).data, b = atob(want); let m = 0;
      for (let i = 0; i < a.length; i += 4) { const A = b.charCodeAt(i + 3); m = Math.max(m, Math.abs(a[i + 3] - A)); for (let o = 0; o < 3; o++) m = Math.max(m, Math.abs(a[i + o] * a[i + 3] - b.charCodeAt(i + o) * A) / 255); } return m;
    }, ['data:image/webp;base64,' + fs.readFileSync(f).toString('base64'), p.w, p.h, p.px.toString('base64')]);
    worst = Math.max(worst, d); if (d > TOL) { console.log(`FAIL ${p.name} differs by ${d.toFixed(1)}: run node tools/make-win.js`); bad++; }
  }
  await br.close(); console.log(`WIN PICTURES: ${bad ? 'FAIL ' + bad : 'PASS'} (${all.length - bad} of ${all.length} match the source, worst difference ${worst.toFixed(2)} of 255)`); process.exitCode = bad ? 1 : 0;
}
if (process.argv[2] === 'check') check(); else make();
