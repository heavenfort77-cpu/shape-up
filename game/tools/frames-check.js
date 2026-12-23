// M2 frames check: every painted move frame decodes, every painter uses all 8 poses across its moves,
// the strike frame first shows on the first active frame, and the stance frame is drawn BODY_H tall. Prints PASS/FAIL lines only.
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  const src = path.join(__dirname, '..', process.argv[2] || 'index.html'); let page = src;
  let r;
  const web = await require('./serve.js')(page); await pg.goto(web.url);
  await pg.waitForFunction(() => typeof FR === 'object'); await pg.evaluate(() => FR.all());
  await pg.waitForFunction(() => MFR.every(fr => fr.every(o => o.img || !o.w)), null, { timeout: 60000 }).catch(() => {});
  r = await pg.evaluate(() => {
    const fails = [], MV = S.MV, ST = S.ST; let loaded = 0;
    for (let p = 0; p < P.length; p++) {
      // all 28 poses are painted (2026-12-22): every frame must decode, there are no stand-ins
      MFR[p].forEach((o, i) => { if (o.img) loaded++; else fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': frame not decoded'); });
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
      {
        // Q1 (M7): standing guard -> block, rising -> jumpUp, falling -> jumpDown, hitstun -> hit, walking -> all 4 walk frames
        const want = (n, i) => { if (LASTFI[0] !== i) fails.push(P[p].id + ' ' + n + ': drew ' + MOVE_POSES[LASTFI[0]] + ' not ' + MOVE_POSES[i]); };
        a.blocking = true; a.vx = 0; a.y = 0; draw(); want('guard', 19); a.blocking = false;
        a.y = 80; a.vy = 5; draw(); want('rising', 20); a.vy = -5; draw(); want('falling', 21); a.y = 0; a.vy = 0;
        a.st = ST.HITSTUN; a.stun = 5; draw(); want('hitstun', 22); a.st = ST.IDLE; a.stun = 0;
        const seen = new Set(); a.vx = 2; for (let x = 0; x < VIEW.WALK_FRAME_PX * 8; x += 4) { a.x = 300 + x; draw(); seen.add(LASTFI[0]); }
        a.vx = 0; draw(); want('stand', 0);
        for (let i = 15; i <= 18; i++) if (!seen.has(i)) fails.push(P[p].id + ': walk never drew ' + MOVE_POSES[i]);
      }
      {
        // M8: a downed fighter draws the painted knockdown frame as painted (lying on the floor): no KO tilt, no stance tilt
        const rot = cx.rotate.bind(cx), seen = []; cx.rotate = r => { seen.push(r); rot(r); }; const full = -a.face * VIEW.SPRITE_KO_TILT * DEG;
        a.st = ST.DOWN; a.mv = MV.NONE; a.y = 0; a.crouch = false;
        const tilt = a.face * POSE[0][PZ_LEAN] * VIEW.SPRITE_TILT * DEG;
        for (const stun of [30, 0]) {
          a.stun = stun; seen.length = 0; draw();
          if (LASTFI[0] !== 14) fails.push(P[p].id + ' knockdown: drew ' + MOVE_POSES[LASTFI[0]]);
          else if (seen.some(r => Math.abs(r - full) < 1e-6 || (tilt !== 0 && Math.abs(r - tilt) < 1e-9))) fails.push(P[p].id + ' knockdown stun ' + stun + ': frame rotated ' + seen.map(r => r.toFixed(3)).join(','));
        }
        cx.rotate = rot; a.st = ST.IDLE; a.stun = 0;
      }
      if (MOVE_POSES.length > 23) {
        // B1: heavy (23 wind, 24 strike), low poke (crouch 8, 25 strike), sweep (26 wind, 27 strike): the strike frame appears on the
        // first active frame, the move ends on stance (heavy) or crouch (low, sweep), and a painted frame is drawn as itself
        for (const [mv, wind, hit, end] of [[MV.HEAVY, 23, 24, 0], [MV.LOW, 8, 25, 8], [MV.SWEEP, 26, 27, 8]]) {
          a.st = ST.MOVE; a.mv = mv; a.chain = 0; a.crouch = mv !== MV.HEAVY; a.y = 0;
          const md = S.moveData(a), tot = md[0] + md[1] + md[2]; let firstHit = -1, sawWind = false;
          for (let f = 0; f <= tot; f++) {
            a.mf = f; const i = moveFrame(a); if (i === wind) sawWind = true; if (firstHit < 0 && i === hit) firstHit = f;
            draw(); if (i === hit && MFR[p][hit].img && LASTFI[0] !== hit) fails.push(P[p].id + ' ' + MOVE_POSES[hit] + ': drew ' + MOVE_POSES[LASTFI[0]]);
          }
          if (firstHit !== md[0] + 1) fails.push(P[p].id + ' ' + MOVE_POSES[hit] + ': strike frame first at ' + firstHit + ', active starts ' + (md[0] + 1));
          if (!sawWind) fails.push(P[p].id + ' ' + MOVE_POSES[hit] + ': no wind-up frame ' + MOVE_POSES[wind]);
          if (moveFrame(a) !== end) fails.push(P[p].id + ' ' + MOVE_POSES[hit] + ': ends on ' + MOVE_POSES[moveFrame(a)]);
        }
        a.st = ST.IDLE; a.mv = MV.NONE; a.crouch = false; a.mf = 0;
      }
      if (used.size !== 8) fails.push(P[p].id + ': uses ' + used.size + ' of 8 poses');
    }
    return { fails, loaded, poses: MOVE_POSES.length };
  });
  await b.close(); web.close();
  for (const f of r.fails) console.log('FAIL ' + f);
  for (const e of errs) console.log('FAIL page error: ' + e);
  const ok = !r.fails.length && !errs.length;
  console.log(`FRAMES CHECK: ${ok ? 'PASS' : 'FAIL'} (${r.loaded} frames decoded, 7 painters x ${r.poses} poses, no stand-ins)`);
  process.exitCode = ok ? 0 : 1;
})();
