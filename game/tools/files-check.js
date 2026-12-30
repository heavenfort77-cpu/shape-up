// Final-round check: every picture and sound file the game can ask for is there and whole, before anything is published or zipped.
// Named files (frames, cards, vs, fx): on disk, the hash in the name is the file's own, no tag chunk from the project share, no file left over.
// Fighters: each one is complete (28 own poses, three sizes with the same poses, double size = twice the normal one, own select and VS picture).
// Arenas: normal, phone, double size (exactly twice), 98 winner pictures. Sounds: both shout files of all 7, 9 different clips each.
// Prints the publish list's size and the decoded size of every fighter and the heaviest pairing.
// Usage: node tools/files-check.js     MUT=1: a planted wrong size, must fail
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), G = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(G, f), 'utf8'), has = f => fs.existsSync(path.join(G, f)), fails = []; let n = 0;
const ok = (v, m) => { n++; if (!v) fails.push(m); };
// WebP: [w, h, tag chunk found, pictures]
function webp(f) {
  const u = fs.readFileSync(path.join(G, f)); let w = 0, h = 0, tag = '', k = 0;
  if (u.toString('latin1', 8, 12) !== 'WEBP' || u.readUInt32LE(4) + 8 !== u.length) return [0, 0, 'cut off or not WebP', 0];
  for (let i = 12; i + 8 <= u.length;) {
    const id = u.toString('latin1', i, i + 4), l = u.readUInt32LE(i + 4), p = i + 8;
    if (id === 'VP8X') { w = u.readUIntLE(p + 4, 3) + 1; h = u.readUIntLE(p + 7, 3) + 1; }
    if (id === 'VP8L' && !w) { const b = u.readUInt32LE(p + 1); w = (b & 0x3fff) + 1; h = (b >> 14 & 0x3fff) + 1; }
    if (id === 'VP8 ' && !w) { w = u.readUInt16LE(p + 6) & 0x3fff; h = u.readUInt16LE(p + 8) & 0x3fff; }
    if (id === 'ANMF') k++;
    if (id === 'C2PA') tag = 'tag chunk';
    i = p + l + (l & 1);
  }
  return [w, h, tag, k];
}
const src = rd('frames-meta.js'), M = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1)), IDS = M.ids, FLASH = ['stance', 'jumpUp', 'jumpTop', 'jumpDown', 'hit'];
if (process.env.MUT) { const t = Object.values(M.f)[0][400].t; t[1] += 40; }
// 1. named files
const text = fs.readdirSync(G).filter(f => /\.(js|html)$/.test(f) ).map(rd).join('\n');
const named = new Set((text.match(/\b[a-z]+_[\w]*?[0-9a-f]{8}\.(?:webp|jpg)\b/g) || [])), disk = new Map();
for (const d of ['frames', 'cards', 'vs', 'fx']) for (const f of fs.readdirSync(path.join(G, d))) disk.set(d + '/' + f, f);
const names = new Set(disk.values());
for (const f of named) ok(names.has(f), f + ': named in the game, not on disk');
let bytes = 0;
for (const [p, f] of disk) {
  const b = fs.readFileSync(path.join(G, p)); bytes += b.length; ok(named.has(f), p + ': on disk, no part of the game names it');
  ok(crypto.createHash('sha256').update(b).digest('hex').slice(0, 8) === /([0-9a-f]{8})\.\w+$/.exec(f)[1], p + ': the content is not the one its name was made from');
  if (/webp$/.test(f)) { const q = webp(p); ok(!q[2] && q[0] > 0, p + ': ' + (q[2] || 'no size')); }
}
// 2. fighters
const mb = {}, poses = f => f.t.filter((v, i) => i % 5 === 0), fxText = rd('fxart.js');
const OWN = ['idle2', 'idle3', 'idle4', 'idle5', 'lightSwing', 'lightEnd', 'koFloor', 'win'].concat(...['sp2', 'rise2', 'sup1', 'sup3'].map(k => ['Wind', 'Swing', 'Hit', 'Rec'].map(e => k + e)), 'back2Wind', 'back2Hit', 'back2Rec');
for (const id of IDS) {
  const F = M.f[id]; {
    const what = id;
    for (const z of ['120', '200', '400']) {
      const f = F[z]; ok(f && has(f.src), `${what} ${z}: no file`); if (!f || !has(f.src)) continue;
      ok(fs.statSync(path.join(G, f.src)).size === f.bytes, `${what} ${z}: ${fs.statSync(path.join(G, f.src)).size} bytes, the table says ${f.bytes}`);
      ok(webp(f.src)[3] === f.t.length / 5 + 1, `${what} ${z}: ${webp(f.src)[3]} pictures, the table has ${f.t.length / 5} + the standing one`); ok(poses(f).join() === poses(F[200]).join(), `${what} ${z}: other poses than the normal size`);
    }
    const a = F[200].t, b = F[400].t; for (let i = 0; i < a.length; i += 5) for (let k = 1; k < 5; k++) if (Math.abs(b[i + k] - 2 * a[i + k]) > 2.01) { ok(false, `${what} ${M.poses[a[i]]}: ${['', 'width', 'height', 'anchor x', 'anchor y'][k]} ${b[i + k]} at double size, ${a[i + k]} normal`); }
    n += a.length / 5;
    { const got = poses(F[200]).map(i => M.poses[i]); for (const p of OWN) ok(got.includes(p), `${what}: no picture ${p}`); ok(F.card && has(F.card), what + ': no select card painting'); ok(F.vs && has(F.vs), what + ': no VS painting'); }
  }
  // what a fight keeps decoded on a desktop: every picture at double size, the white hit silhouettes (the standing picture twice), the attack sheets
  const t = F[400].t; let px = 0; for (let i = 0; i < t.length; i += 5) px += t[i + 1] * t[i + 2] * (FLASH.includes(M.poses[t[i]]) ? 2 : 1); px += t[1] * t[2] * 2;
  let fx = 0; for (const [p, f] of disk) if (p.startsWith('fx/' + id + '_') && !/\ds_[0-9a-f]{8}\.|foots_/.test(f) && fxText.includes(f)) { const q = webp(p); fx += q[0] * q[1]; }
  mb[id] = [px * 4 / 1048576, fx * 4 / 1048576, F[400].bytes / 1e6];
}
// 3. arenas
for (const id of IDS) for (const l of ['far', 'near']) {
  const f = `stages/${id}_c_${l}`; for (const s of ['', '_p', '_2x']) ok(has(f + s + '.webp'), f + s + '.webp: missing'); if (!has(f + '.webp') || !has(f + '_2x.webp')) continue;
  const a = webp(f + '.webp'), b = webp(f + '_2x.webp'); ok(b[0] === 2 * a[0] && b[1] === 2 * a[1], `${f}: double size is ${b[0]}x${b[1]}, normal ${a[0]}x${a[1]}`); for (const w of IDS) ok(has(`stages/${id}_c_win_${w}_${l}.webp`), `stages/${id}_c_win_${w}_${l}.webp: missing`);
}
for (const id of IDS.concat('wave_paper')) ok(has(`stages/tiles_${id}.webp`), `stages/tiles_${id}.webp: missing`);
// 4. shouts: 9 clips each, none empty, none twice
for (const id of IDS) {
  const got = []; for (const s of ['', '-2']) { const f = `audio-voices-${id}${s}`; ok(has(f + '.json') && has(f + '.mp3'), f + ': missing'); if (!has(f + '.json') || !has(f + '.mp3')) continue; let end = 0; for (const c of JSON.parse(rd(f + '.json')).s) { got.push(c[0].slice(id.length + 1)); ok(c[2] >= end && c[3] > 9600, `${f} ${c[0]}: overlaps the clip before it or is under 0.2 s`); end = c[2] + c[3]; } }
  ok(got.sort().join() === 'sp1,sp2,sp3,sp4,sp5,sp6,su1,su3,sup', id + ': shouts are ' + got.join());
}
for (const f of ['audio-kit', 'audio-narrator', 'audio-narrator-ending'].concat(IDS.map(i => 'audio-kit-' + i))) ok(has(f + '.json') && has(f + '.mp3'), f + ': missing'); ok(has('audio-opening.mp3'), 'audio-opening.mp3: missing');
// 5. nothing left over (leo 2026-12-30: "having dead and unused cause more problems long run"): when something is replaced, its old files go in the same change
const need = new Set(IDS.concat('wave_paper').map(i => `tiles_${i}.webp`)); for (const id of IDS) for (const l of ['far', 'near']) for (const s of ['', '_p', '_2x'].concat(IDS)) need.add(IDS.includes(s) ? `${id}_c_win_${s}_${l}.webp` : `${id}_c_${l}${s}.webp`);
for (const f of fs.readdirSync(path.join(G, 'stages'))) ok(need.has(f), 'stages/' + f + ': on disk, the game never asks for it');
const page = rd('index.html'); for (const f of fs.readdirSync(G).filter(f => /\.js$/.test(f))) ok(page.includes(`<script src="${f}"></script>`), f + ': the page does not load it');
const snd = new Set(['audio-kit', 'audio-narrator', 'audio-narrator-ending', 'audio-opening'].concat(...IDS.map(i => ['audio-kit-' + i, 'audio-voices-' + i, 'audio-voices-' + i + '-2'])));
for (const f of fs.readdirSync(G).filter(f => /\.(mp3|json|wav|ogg)$/.test(f))) ok(snd.has(f.replace(/\.\w+$/, '')), f + ': on disk, the game never plays it');
for (const f of fails.slice(0, 30)) console.log('FAIL ' + f);
console.log(`INFO frames, cards, vs, fx: ${disk.size} files, ${(bytes / 1e6).toFixed(1)} MB`);
for (const id of IDS) console.log(`INFO ${id}: decoded at double size ${mb[id][0].toFixed(1)} MB of pictures + ${mb[id][1].toFixed(1)} MB of attack sheets, download ${mb[id][2].toFixed(1)} MB`);
let top = ['', '', 0]; for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) { const v = mb[IDS[i]][0] + mb[IDS[i]][1] + mb[IDS[j]][0] + mb[IDS[j]][1]; if (v > top[2]) top = [IDS[i], IDS[j], v]; }
console.log(`HEAVIEST ${top[0]},${top[1]} ${top[2].toFixed(0)} MB decoded, plus the arena`);
console.log(`FILES CHECK: ${fails.length ? 'FAIL ' + fails.length : 'PASS'} (${n} checks)`); process.exitCode = fails.length ? 1 : 0;
