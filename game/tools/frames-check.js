// M2 frames check: every painted move frame decodes, every painter uses all 8 poses across its moves,
// the strike frame first shows on the first active frame, and the stance frame is drawn BODY_H tall. Prints PASS/FAIL lines only.
'use strict';
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('file://' + path.join(__dirname, '..', process.argv[2] || 'index.html'));
  await pg.waitForFunction(() => MFR.every(fr => fr.every(o => o.img || !o.w)), null, { timeout: 60000 }).catch(() => {});
  const r = await pg.evaluate(() => {
    const fails = [], MV = S.MV, ST = S.ST; let loaded = 0, fallback = 0;
    for (let p = 0; p < P.length; p++) {
      // N1: poses 8 on (crouch ... knockdown) may be unpainted for now; then their fallback frame must decode. A painted one must decode.
      MFR[p].forEach((o, i) => {
        if (o.img) loaded++;
        else if (i >= 8 && !o.w) { fallback++; if (!MFR[p][FRAME_FB[i]].img) fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': fallback frame not decoded'); }
        else fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': frame not decoded');
      });
      if (Math.abs(MFR[p][0].h * MFR[p][0].k - C.BODY_H) > 0.01) fails.push(P[p].id + ': stance not drawn BODY_H tall');
      pick = p; cpu = (p + 1) % P.length; S.resetRound(g, pick, cpu); newRound(); scene = 'fight'; bannerT = 0;
      const a = g.f[0], used = new Set();
      for (const mv of [MV.LIGHT, MV.SPECIAL, MV.DEFENCE, MV.SUPER]) {
        a.st = ST.MOVE; a.mv = mv; const md0 = S.moveData(a), md = [md0[0], md0[1], md0[2]], tot = md[0] + md[1] + md[2]; let firstHit = -1;
        for (let f = 0; f <= tot; f++) { a.mf = f; const i = moveFrame(a); used.add(i); if (mv !== MV.DEFENCE && firstHit < 0 && (i === 2 || i === 4 || i === 7)) firstHit = f; draw(); }
        if (mv !== MV.DEFENCE && firstHit !== md[0] + 1) fails.push(P[p].id + ' mv' + mv + ': strike frame first at ' + firstHit + ', active starts ' + (md[0] + 1));
        a.mf = tot; if (moveFrame(a) !== 0) fails.push(P[p].id + ' mv' + mv + ': does not end on stance');
      }
      // N1: air attack strike frame on its first active frame; throw shows the grab, a whiff ends on stance; new states draw a frame
      a.st = ST.MOVE; a.mv = MV.AIR; a.y = 80; { const md = S.moveData(a); a.mf = md[0]; if (moveFrame(a) !== 10) fails.push(P[p].id + ' air: no wind-up before active'); a.mf = md[0] + 1; if (moveFrame(a) !== 11) fails.push(P[p].id + ' air: strike frame not on the first active frame'); draw(); }
      a.y = 0; a.mv = MV.THROW; a.grab = 0; { const md = S.moveData(a); a.mf = 1; if (moveFrame(a) !== 12) fails.push(P[p].id + ' throw: no grab frame'); a.mf = md[0] + md[1] + 1; if (moveFrame(a) !== 0) fails.push(P[p].id + ' throw: whiff does not show stance'); a.grab = 1; a.mf = md[0] + md[1] + C.THROW.hold; if (moveFrame(a) !== 13) fails.push(P[p].id + ' throw: no toss frame'); draw(); a.grab = 0; }
      for (const [st, cr] of [[ST.IDLE, true], [ST.DASH, false], [ST.GRABBED, false], [ST.DOWN, false]]) { a.st = st; a.mv = MV.NONE; a.crouch = cr; a.stun = 20; draw(); }
      a.st = ST.IDLE; a.mv = MV.NONE; a.crouch = false;
      if (used.size !== 8) fails.push(P[p].id + ': uses ' + used.size + ' of 8 poses');
    }
    return { fails, loaded, fallback };
  });
  await b.close();
  for (const f of r.fails) console.log('FAIL ' + f);
  for (const e of errs) console.log('FAIL page error: ' + e);
  const ok = !r.fails.length && !errs.length;
  console.log(`FRAMES CHECK: ${ok ? 'PASS' : 'FAIL'} (${r.loaded} of 56 frames decoded, 7 painters x 4 moves; ${r.fallback} new-move poses not painted yet, stand-ins used)`);
  process.exitCode = ok ? 0 : 1;
})();
