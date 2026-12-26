// FIT1: fits the hit area of every attack to its painting and writes the FIT table in sim.js. Usage: node hitfit.js [write]
// One rule for all: the solid paint (alpha over half in at least half of the pictures shown), gaps inside the shape filled; the circle or box that
// overlaps it best (most shared area against the area of both together). A box reaches forward to the tip of the solid paint, so a spear hits with its point. Same art in, same numbers out.
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), SIM = path.join(__dirname, '..', 'sim.js');
(async () => {
  const web = await require('./serve.js')(path.join(__dirname, '..', 'index.html')), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(web.url); await p.waitForFunction(() => typeof FR === 'object' && LOOK.back); const out = {};
  for (let i = 0; i < 7; i++) {
    await p.evaluate(i => { window.requestAnimationFrame = () => 0; FXART.want(P[i].id, P[i].id, null); }, i); await p.waitForFunction(() => FXART.ready(), null, { timeout: 60000 });
    Object.assign(out, await p.evaluate(i => {
      const Z = 3, W = 960, H = 540, MV = S.MV, o = {}, pp = P[i], K = KPS[i]; pick = i; cpu = (i + 1) % 7; S.resetRound(g, i, cpu); scene = 'fight';
      // heat map of the paint round (0, 0), drawn by fn, over the pictures of two seconds
      const solid = fn => { const n = new Uint8Array(W * H); let T = 0; for (let t = 0; t < 112; t += 7) { g.frame = t; T++; cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, H); cx.globalAlpha = 1; cx.setTransform(Z, 0, 0, Z, W / 2, H / 2); fn(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1;
          const d = cx.getImageData(0, 0, W, H).data; for (let k = 0; k < n.length; k++) if (d[k * 4 + 3] > 128) n[k]++; }
        const m = new Uint8Array(W * H), rl = new Int32Array(H).fill(W), rr = new Int32Array(H).fill(-1), ct = new Int32Array(W).fill(H), cb = new Int32Array(W).fill(-1);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (n[y * W + x] * 2 >= T) { rl[y] = Math.min(rl[y], x); rr[y] = x; ct[x] = Math.min(ct[x], y); cb[x] = y; }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x >= rl[y] && x <= rr[y] && y >= ct[x] && y <= cb[x]) m[y * W + x] = 1; return m; };
      const fit = (m, hw, hh, front) => {
        const I = new Float64Array((W + 1) * (H + 1)); let A = 0; for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += m[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + r; } A += r; } if (A < 50) return null;
        const at = (x, y) => I[Math.max(0, Math.min(H, y)) * (W + 1) + Math.max(0, Math.min(W, x))], box = q => { if (q[1] - q[0] < 6 || q[3] - q[2] < 6) return 0; const s = at(q[1], q[3]) - at(q[0], q[3]) - at(q[1], q[2]) + at(q[0], q[2]); return s / (A + (q[1] - q[0]) * (q[3] - q[2]) - s); };
        const circ = q => { const [X, Y, R] = q; if (R < 6) return 0; let s = 0, n = 0; for (let y = Math.floor(Y - R); y < Y + R; y++) { const h = Math.sqrt(Math.max(0, R * R - (y + .5 - Y) ** 2)), l = Math.round(X - h), r = Math.round(X + h); n += r - l; s += at(r, y + 1) - at(l, y + 1) - at(r, y) + at(l, y); } return s / (A + n - s); };
        const climb = (q, f) => { let v = f(q); for (const d of [24, 9, 3, 1]) for (let go = true; go;) { go = false; for (let k = 0; k < q.length; k++) for (const e of [d, -d]) { const u = q.slice(); u[k] += e; const w = f(u); if (w > v + 1e-9) { v = w; q = u; go = true; } } } return [q, v]; };
        const cw = W / 2, ch = H / 2, [B, vb] = climb([cw - Math.round(hw * Z), cw + Math.round(hw * Z), ch - Math.round(hh * Z), ch + Math.round(hh * Z)], box), tip = (() => { for (let x = W - 1; x > 0; x--) { let n = 0; for (let y = 0; y < H; y++) n += m[y * W + x]; if (n >= 3 * Z) return x + 1; } })(), [Q, vc] = climb([cw, ch, Math.round(Math.min(hw, hh) * Z)], circ), rd = v => Math.round(v * 1000) / 1000; if (front && tip > B[1]) B[1] = tip;
        // a pointed shot: the circle grows until at most 8% of the paint reaches more than 6 px out of it
        if (!front) for (let k = 0; k < 40; k++) { let o = 0; const R = Q[2] + 6 * Z; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x] && (x + .5 - Q[0]) ** 2 + (y + .5 - Q[1]) ** 2 > R * R) o++; if (o <= A * 0.08) break; Q[2] += 1; }
        return { px: [hw, hh], box: [(B[0] + B[1]) / 2 - cw, ch - (B[2] + B[3]) / 2, (B[1] - B[0]) / 2, (B[3] - B[2]) / 2].map((v, k) => rd(v / Z / (k % 2 ? hh : hw))), circle: [rd((Q[0] - cw) / Z / hw), rd((ch - Q[1]) / Z / hh), rd(Q[2] / Z / Math.min(hw, hh))], vb: rd(vb), vc: rd(vc) };
      };
      for (let mv = 1; mv < S.MOVE_NAMES.length; mv++) {
        const s = S.isSpec(mv) ? pp[S.SLOT[mv]] : null, nm = S.MOVE_NAMES[mv]; let r = null, was = '';
        if (mv === MV.DEFENCE || mv === MV.THROW || (s && ['grab', 'counter', 'step', 'paint'].includes(s.kind))) continue;
        FXART.mv = mv;
        if (!s || s.kind === 'melee') {
          const a = g.f[0]; a.x = 0; a.y = 0; a.face = 1; a.st = S.ST.MOVE; a.mv = mv; a.hv = 0; a.mf = S.moveData(a)[0] + 1; const b = S.meleeBox(a).slice(), c = b[4], q = Math.min(b[2], b[3]), hw = c ? q : b[2], hh = c ? q : b[3], j = mv === MV.HEAVY ? 2 : 0;
          let dx = 0, dw = 0, dy = 0; if (K.hand && (mv === MV.LIGHT || mv === MV.HEAVY)) { dx = dw = (K.hand[j] - C.BODY_W / 2) / 2; dy = K.hand[j + 1]; if (K.tip && j === 0) { dx += K.tip / 2; dw -= K.tip / 2; } }
          if (mv === MV.LOW && K.low) dy = K.low;
          was = c ? 'circle' : 'box'; r = fit(solid(() => fxBox(K, dx, -dy, hw - dw, hh, c, 1, true)), hw, hh, true);
        } else {
          const bx = s.shape === 'rect' || s.shape === 'field', w = bx ? s.size / 2 : s.size, h = s.shape === 'field' ? 8 : w, still = (s.at || s.onFoe) && !s.fall, y = s.shape === 'field' ? 8 : bx ? w : 0;
          const q = { on: true, owner: 0, x: 0, y: 0, vx: still || s.fall ? 0 : 1, vy: 0, size: s.size, shape: s.shape, hold: 0, fuse: 0, life: still ? s.life || 1 : -1, mv };
          was = bx ? 'box' : 'circle'; r = fit(solid(() => { cx.translate(0, y - VIEW.GROUND_Y); drawShot(q); }), w, h);
        }
        if (!r) { o[nm] = { err: 'no paint' }; continue; }
        // the shape stays what it was unless the other one matches the painting clearly better
        const circle = was === 'circle' ? r.vc >= r.vb - 0.06 : r.vc > r.vb + 0.08; const F = circle ? r.circle : r.box;
        // an area that already ends within 2.5 px of the painting on every side stays as it is
        if (circle === (was === 'circle') && !(s && s.shape === 'tri')) { const u = r.px, e = circle ? [F[0] * u[0], F[1] * u[1], (F[2] - 1) * Math.min(u[0], u[1])] : [(F[0] + F[2] - 1) * u[0], (F[0] - F[2] + 1) * u[0], (F[1] + F[3] - 1) * u[1], (F[1] - F[3] + 1) * u[1]]; if (Math.max(...e.map(Math.abs)) <= 2.5) { o[nm] = { same: true }; continue; } }
        o[nm] = { fit: F, was, vb: r.vb, vc: r.vc };
      }
      return { [pp.id]: o };
    }, i));
  }
  await b.close(); web.close(); const L = []; let miss = 0;
  for (const id in out) { const c = []; for (const n in out[id]) { const v = out[id][n]; if (v.same) continue; if (v.err) { miss++; console.log('NO PAINT', id, n); continue; } c.push(`${n}: [${v.fit.join(', ')}]`); if (process.argv[2] !== 'write') console.log(id, n, v.was, JSON.stringify(v.fit), v.vb, v.vc); } L.push(`  ${id}: { ${c.join(', ')} },`); }
  if (process.argv[2] === 'write') { const s = fs.readFileSync(SIM, 'utf8'), a = s.indexOf('// FIT-START\n'), z = s.indexOf('// FIT-END'); fs.writeFileSync(SIM, s.slice(0, a) + '// FIT-START\nconst FIT = {\n' + L.join('\n') + '\n};\n' + s.slice(z)); console.log('sim.js written'); }
  process.exitCode = miss ? 1 : 0;
})().catch(e => { console.log('FAIL', e.message.slice(0, 500)); process.exit(1); });
