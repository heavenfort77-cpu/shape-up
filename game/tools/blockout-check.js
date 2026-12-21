// Blockout check (batch 2): renders every action for every painter headless, checks for errors,
// measures planted-foot slip while walking, and writes a pose sheet. Prints PASS/FAIL lines only.
'use strict';
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 1200 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
  const res = await page.evaluate(() => {
    const out = { fails: [], slip: 0, walkFrames: 0, poses: 0 };
    const ST = S.ST, MV = S.MV;
    // 1) every painter, every action, every frame of each move: pose must be finite and change across the move
    for (let p = 0; p < P.length; p++) {
      pick = p; cpu = (p + 1) % P.length; S.resetRound(g, pick, cpu); newRound(); scene = 'fight'; bannerT = 0;
      const a = g.f[0];
      for (const mv of [MV.LIGHT, MV.SPECIAL, MV.DEFENCE, MV.SUPER]) {
        a.st = ST.MOVE; a.mv = mv; a.mf = 0;
        const md = S.moveData(a), total = md[0] + md[1] + md[2];
        let minL = 1e9, maxL = -1e9;
        for (let f = 0; f <= total; f++) {
          a.mf = f; draw(); out.poses++;
          const o = POSE[0];
          for (let i = 0; i < o.length; i++) if (!isFinite(o[i])) out.fails.push(P[p].id + ' mv' + mv + ' f' + f + ' slot' + i + ' not finite');
          minL = Math.min(minL, o[PZ_NU]); maxL = Math.max(maxL, o[PZ_NU]);
        }
        if (maxL - minL < 20) out.fails.push(P[p].id + ' mv' + mv + ': near arm moves only ' + (maxL - minL).toFixed(0) + ' deg');
        a.mf = total; draw();
        for (let i = 0; i < PZ_N; i++) if (Math.abs(POSE[0][i] - KPS[p].stance[i]) > 0.5) { out.fails.push(P[p].id + ' mv' + mv + ': does not return to stance, slot ' + i); break; }
      }
      a.st = ST.IDLE; a.mv = MV.NONE;
    }
    // 1b) M1 joint limits on every style key pose (human range, degrees) + a mutation self-test
    const LIM = [[0, -35, 35, 'lean'], [2, -50, 120, 'near hip'], [3, -5, 150, 'near knee'], [4, -50, 120, 'far hip'], [5, -5, 150, 'far knee'],
      [6, -70, 190, 'near shoulder'], [7, -5, 160, 'near elbow'], [8, -70, 190, 'far shoulder'], [9, -5, 160, 'far elbow'], [10, -30, 30, 'head']];
    const badJoint = o => { for (const l of LIM) if (o[l[0]] < l[1] || o[l[0]] > l[2]) return l[3] + ' ' + o[l[0]]; return ''; };
    const KEYS = ['stance', 'lightWind', 'lightHit', 'specWind', 'specHit', 'def', 'superWind', 'superHit'];
    out.keyPoses = 0;
    for (let p = 0; p < P.length; p++) for (const k of KEYS) { out.keyPoses++; const b = badJoint(KPS[p][k]); if (b) out.fails.push(P[p].id + ' ' + k + ': joint out of range: ' + b); }
    const mut = Float32Array.from(KPS[0].stance); mut[3] = -40;
    if (!badJoint(mut)) out.fails.push('joint-limit self-test: a backward knee was not caught');
    // 1c) M1 style shapes cover their hitbox: draw each painter's light and special at full size on a blank canvas, measure covered share
    out.cover = [];
    function cov(drawFn, x0, y0, w, h, circ) {
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, 960, 540); cx.globalAlpha = 1; drawFn();
      const d = cx.getImageData(Math.floor(x0), Math.floor(y0), Math.ceil(w), Math.ceil(h)).data; let n = 0, hit = 0;
      for (let j = 0; j < Math.ceil(h); j++) for (let i = 0; i < Math.ceil(w); i++) {
        if (circ) { const u = (i + 0.5 - w / 2) / (w / 2), v = (j + 0.5 - h / 2) / (h / 2); if (u * u + v * v > 1) continue; }
        n++; if (d[(j * Math.ceil(w) + i) * 4 + 3] > 40) hit++;
      }
      return n ? hit / n : 0;
    }
    for (let p = 0; p < P.length; p++) {
      const K = KPS[p], s = P[p].special, L = C.LIGHT;
      const lc = cov(() => fxBox(K, 450, 150, L.reach / 2, 14, 0, 1, true), 450 - L.reach / 2, 136, L.reach, 28, false);
      out.cover.push(P[p].id + ' light ' + lc.toFixed(2)); if (lc < 0.3) out.fails.push(P[p].id + ' light shape covers only ' + (lc * 100).toFixed(0) + '% of its hitbox');
      let sc;
      if (s.kind === 'melee') { const hw = s.reach / 2, hh = s.h / 2, c = s.shape === 'circle'; const r = c ? Math.min(hw, hh) : 0;
        sc = c ? cov(() => fxBox(K, 450, 150, hw, hh, 1, 1, true), 450 - r, 150 - r, 2 * r, 2 * r, true) : cov(() => fxBox(K, 450, 150, hw, hh, 0, 1, true), 450 - hw, 150 - hh, 2 * hw, 2 * hh, false); }
      else if (s.shape === 'rect') sc = cov(() => fxProj(K, 'rect', 450, 200, s.size, 1, true), 450 - s.size / 2, 200 - s.size, s.size, s.size, false);
      else { const r = s.shape === 'tri' ? s.size * 0.5 : s.size; sc = cov(() => fxProj(K, s.shape, 450, 150, s.size, 1, true), 450 - r, 150 - r, 2 * r, 2 * r, true); }
      out.cover.push(P[p].id + ' special ' + sc.toFixed(2)); if (sc < 0.3) out.fails.push(P[p].id + ' special shape covers only ' + (sc * 100).toFixed(0) + '% of its hitbox');
    }
    // 2) walk both ways: the foot on the ground must not slide
    pick = 0; cpu = 1; S.resetRound(g, pick, cpu); newRound(); scene = 'fight'; bannerT = 0;
    const a = g.f[0], b = g.f[1], B = VIEW.BONE, idle = S.makeInput();
    b.x = 900;
    function feet() {
      const o = POSE[0], f = a.face, d = Math.PI / 180;
      const fx = (t, k) => a.x + f * (Math.sin(t * d) * B.thigh + Math.sin((t - k) * d) * B.shin);
      const fy = (t, k) => Math.cos(t * d) * B.thigh + Math.cos((t - k) * d) * B.shin - o[PZ_DROP];
      return [fx(o[PZ_NT], o[PZ_NK]), fy(o[PZ_NT], o[PZ_NK]), fx(o[PZ_FT], o[PZ_FK]), fy(o[PZ_FT], o[PZ_FK])];
    }
    for (const dir of ['right', 'left']) {
      const inp = S.makeInput(); inp[dir] = true;
      let prev = null;
      for (let s = 0; s < 90; s++) {
        S.step(g, inp, idle); draw();
        const ft = feet();
        if (a.vx !== 0 && prev) {
          // planted foot = the lower one (larger y below hip)
          // feet level within 0.5 px (step hand-over) are skipped: no single planted foot then
          const k = ft[1] >= ft[3] ? 0 : 2, pk = prev[1] >= prev[3] ? 0 : 2;
          if (k === pk && Math.abs(ft[1] - ft[3]) > 0.5 && Math.abs(prev[1] - prev[3]) > 0.5) { out.slip = Math.max(out.slip, Math.abs(ft[k] - prev[k])); out.walkFrames++; }
        }
        prev = ft;
      }
    }
    return out;
  });
  // 3) pose sheet at play size: Van Gogh (projectile, reflect), Mondrian (melee, wall), Klimt (armour)
  await page.evaluate(() => {
    VIEW.SPRITES = false;
    const sheet = document.createElement('canvas'); sheet.width = 1500; sheet.height = P.length * 170 + 30; sheet.id = 'sheet';
    const sc = sheet.getContext('2d'); sc.fillStyle = '#1b1d2e'; sc.fillRect(0, 0, sheet.width, sheet.height);
    const ST = S.ST, MV = S.MV, rows = P.map((_, i) => i);
    const cols = [['stance'], ['walk', 0.0], ['walk', 0.25], ['walk', 0.75], ['jump'], ['block'], ['light', 'w'], ['light', 'h'], ['special', 'w'], ['special', 'h'], ['defence', 'h'], ['super', 'w'], ['super', 'h'], ['hit']];
    sc.font = '11px system-ui'; sc.fillStyle = '#ccc';
    cols.forEach((c, i) => sc.fillText(c[0] + (c[1] === 'w' ? ' wind-up' : c[1] === 'h' ? ' strike' : ''), 8 + i * 100, 16));
    rows.forEach((p, r) => {
      pick = p; cpu = (p + 1) % P.length; S.resetRound(g, pick, cpu); newRound(); scene = 'fight'; bannerT = 0;
      const a = g.f[0];
      cols.forEach((c, i) => {
        a.st = ST.IDLE; a.mv = MV.NONE; a.y = 0; a.vy = 0; a.vx = 0; a.blocking = false; a.x = 480; VS[0].lastX = 480; g.f[1].x = 2000;
        if (c[0] === 'walk') { a.vx = 210; VS[0].dist = c[1] * VIEW.WALK_CYCLE; }
        if (c[0] === 'jump') { a.y = 30; a.vy = 300; }
        if (c[0] === 'block') a.blocking = true;
        if (c[0] === 'hit') { a.st = ST.HITSTUN; a.stun = 10; }
        const mvMap = { light: MV.LIGHT, special: MV.SPECIAL, defence: MV.DEFENCE, super: MV.SUPER };
        if (mvMap[c[0]] !== undefined) { a.st = ST.MOVE; a.mv = mvMap[c[0]]; const md = S.moveData(a); a.mf = c[1] === 'w' ? md[0] : md[0] + Math.min(3, md[1]); }
        draw();
        camX = 480; camY = 0; const z = VIEW.ZOOM, sx0 = 480 - 50 * z, sy0 = VIEW.GROUND_SCREEN - 150 * z - (c[0] === 'jump' ? 30 * z : 0);
        sc.drawImage(cv, sx0, sy0, 100 * z, 170 * z, i * 100, 24 + r * 170, 100, 170);
      });
      sc.fillStyle = '#fff'; sc.fillText(P[p].name, 1490 - 90, 40 + r * 170);
    });
    document.body.appendChild(sheet);
  });
  await page.locator('#sheet').screenshot({ path: path.join(__dirname, '..', 'reports', 'b2', '..', 'm1', 'style-moveset-sheet.png') });
  await browser.close();
  console.log('shape cover: ' + res.cover.join(', '));
  for (const f of res.fails) console.log('FAIL ' + f);
  for (const e of errs) console.log('FAIL page error: ' + e);
  const slipOk = res.slip <= 1.5;
  if (!slipOk) console.log('FAIL planted foot slides ' + res.slip.toFixed(2) + ' px in one frame (limit 1.5)');
  const ok = !res.fails.length && !errs.length && slipOk && res.walkFrames > 60;
  console.log(`BLOCKOUT CHECK: ${ok ? 'PASS' : 'FAIL'} (${res.poses} poses, ${require("../sim.js").PAINTERS.length} painters x 4 moves, ${res.keyPoses} key poses in joint range, walk frames ${res.walkFrames}, max planted-foot slip ${res.slip.toFixed(2)} px/frame)`);
  process.exitCode = ok ? 0 : 1;
})();
