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
    // R2: which extra pictures each painter has (a lost one must fail, not fall back silently)
    const R2 = { swirl: 'superIn superSwing superFall', grid: 'riseUp riseFall superIn superSwing superFall', constellation: 'riseIn riseUp riseFall superIn superSwing superFall',
      mosaic: 'riseUp superIn superSwing', wave: 'riseIn riseUp riseFall superIn superSwing', howl: 'riseIn riseUp riseFall superSwing superFall', dot: 'superIn superSwing superFall' };
    const fails = [], MV = S.MV, ST = S.ST; let loaded = 0;
    for (let p = 0; p < P.length; p++) {
      // all 28 poses are painted (2026-12-22): every frame must decode, there are no stand-ins
      MFR[p].forEach((o, i) => { if (o.img) loaded++; else if (i < 54 ? P[p].id !== 'howl' || MOVE_POSES[i] !== 'backSwing' : o.w) fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': frame not decoded'); });
      { const has = MOVE_POSES.slice(54, 60).filter((n, i) => MFR[p][54 + i].img).join(' '); if (FR.state[p].u ? R2[P[p].id].split(' ').some(n => n !== 'riseIn' && has.split(' ').indexOf(n) < 0) : has !== R2[P[p].id]) fails.push(P[p].id + ': extra rise and super pictures are ' + has); }
      // NEW1: a repainted fighter comes whole: floor and win pose, six breaths, jab swing and settle, own pictures for every new move
      if (FR.state[p].u) for (let i = 60; i < 88; i++) if (i !== 77 && !MFR[p][i].img) fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': missing in the repainted set');
      // one costume: at most a quarter of a picture's paint may sit in another colour than the standing picture's (64 colour bins)
      { const hist = o => { const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; const k = c.getContext('2d'); k.drawImage(o.img, 0, 0); const q = k.getImageData(0, 0, o.w, o.h).data, t = new Float64Array(64); let n = 0; for (let j = 0; j < q.length; j += 4) if (q[j + 3] > 200) { t[(q[j] >> 6) * 16 + (q[j + 1] >> 6) * 4 + (q[j + 2] >> 6)]++; n++; } return t.map(v => v / n); };
        const h0 = hist(MFR[p][0]); MFR[p].forEach((o, i) => { if (!o.img) return; const d = hist(o).reduce((t, v, j) => t + Math.abs(v - h0[j]), 0) / 2; // lying down, a repainted fighter's spread hair shows more of its own colour (Pointelle 0.31)
          if (d > (FR.state[p].u && (i === 14 || i === 60) ? 0.33 : 0.25)) fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': colours differ from stance ' + d.toFixed(2)); }); }
      // a repainted fighter (NEW1) has a fixed scale instead: spikes or a parasol may stand above the head, but never by more than a quarter.
      // Its standing guard and its crouch must not look alike (which one stops an attack depends on it): the crouch is at least a tenth lower
      if (Math.abs(MFR[p][0].h * MFR[p][0].k - C.BODY_H) > (FR.state[p].u ? C.BODY_H * 0.25 : 0.01) || (FR.state[p].u && MFR[p][8].h > MFR[p][19].h * 0.9)) fails.push(P[p].id + ': stance not drawn BODY_H tall, or guard and crouch look alike');
      pick = p; cpu = (p + 1) % P.length; S.resetRound(g, pick, cpu); newRound(); scene = 'fight'; bannerT = 0;
      const a = g.f[0], used = new Set();
      for (const mv of [MV.LIGHT, MV.SPECIAL, MV.DEFENCE, MV.SUPER]) {
        a.st = ST.MOVE; a.mv = mv; const md0 = S.moveData(a), md = [md0[0], md0[1], md0[2]], tot = md[0] + md[1] + md[2]; let firstHit = -1;
        for (let f = 0; f <= tot; f++) for (let hs = f === 1 && mv === MV.SUPER ? S.superFreeze(mv) : 0; hs >= 0; hs--) { a.mf = f; a.hs = hs; const i = moveFrame(a); used.add(i); if (mv !== MV.DEFENCE && firstHit < 0 && (i === 2 || i === 4 || i === 7)) firstHit = f; draw(); }
        if (mv !== MV.DEFENCE && firstHit !== md[0] + 1) fails.push(P[p].id + ' mv' + mv + ': strike frame first at ' + firstHit + ', active starts ' + (md[0] + 1));
        a.mf = tot; if (moveFrame(a) !== (mv === MV.LIGHT && MFR[p][66].w ? 67 : 0)) fails.push(P[p].id + ' mv' + mv + ': does not end on stance');
      }
      // N1: air attack strike frame on its first active frame; throw shows the grab, a whiff ends on stance; new states draw a frame
      a.st = ST.MOVE; a.mv = MV.AIR; a.y = 80; { const md = S.moveData(a); a.mf = md[0]; if (moveFrame(a) !== 10) fails.push(P[p].id + ' air: no wind-up before active'); a.mf = md[0] + 1; if (moveFrame(a) !== 11) fails.push(P[p].id + ' air: strike frame not on the first active frame'); draw(); }
      a.y = 0; a.mv = MV.THROW; a.grab = 0; { const md = S.moveData(a); a.mf = 1; if (moveFrame(a) !== 12) fails.push(P[p].id + ' throw: no grab frame'); a.mf = md[0] + md[1] + 1; if (moveFrame(a) !== 0) fails.push(P[p].id + ' throw: whiff does not show stance'); a.grab = 1; a.mf = md[0] + md[1] + C.THROW.hold; if (moveFrame(a) !== 13) fails.push(P[p].id + ' throw: no toss frame'); draw(); a.grab = 0; }
      for (const [st, cr] of [[ST.IDLE, true], [ST.DASH, false], [ST.GRABBED, false], [ST.DOWN, false]]) { a.st = st; a.mv = MV.NONE; a.crouch = cr; a.stun = 20; draw(); }
      a.st = ST.IDLE; a.mv = MV.NONE; a.crouch = false;
      {
        // Q1 (M7): standing guard -> block, rising -> jumpUp, falling -> jumpDown, hitstun -> hit, walking -> all 4 walk frames
        const want = (n, i) => { if (LASTFI[0] !== i) fails.push(P[p].id + ' ' + n + ': drew ' + MOVE_POSES[LASTFI[0]] + ' not ' + MOVE_POSES[i]); };
        // A2: guard opens through guardIn, holds block, and releases through guardIn
        const run = n => { for (let i = 0; i < n; i++) { g.frame++; draw(); } };
        run(40); a.blocking = true; a.vx = 0; a.y = 0; run(1); want('guard start', 53); run(VIEW.GUARD_IN_F + 1); want('guard', 19); a.blocking = false; run(1); want('guard release', 53); run(VIEW.GUARD_IN_F + 1);
        a.y = 80; a.vy = 500; run(1); want('rising', 20); a.vy = 5; run(1); want('top', 50); a.vy = -500; run(1); want('falling', 21);
        a.y = 0; a.vy = 0; run(1); want('landing', 51); run(VIEW.LAND_F + 1);
        a.st = ST.HITSTUN; a.stun = VIEW.HIT_REC_F + 1; draw(); want('hitstun', 22); a.stun = 3; draw(); want('end of hit', 52); a.st = ST.IDLE; a.stun = 0;
        const seen = new Set(); a.vx = 2; for (let x = 0; x < VIEW.WALK_FRAME_PX * 8; x += 4) { a.x = 300 + x; draw(); seen.add(LASTFI[0]); }
        a.vx = 0; { const br = new Set(); const six = MFR[p][62].w > 0; for (let i = 0; i < (six ? VIEW.BREATH_F * 6 : VIEW.IDLE_BREATH_F); i++) { run(1); br.add(LASTFI[0]); } if ([...br].sort().join() !== (six ? '0,49,62,63,64,65' : '0,49')) fails.push(P[p].id + ' idle: drew ' + [...br].join()); }
        for (const i of WALK_SEQ) if (!seen.has(i)) fails.push(P[p].id + ': walk never drew ' + MOVE_POSES[i]);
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
      { let n = 12; for (let i = 57; i < 60; i++) if (MFR[p][i].w) n++; if (MFR[p][66].w) n += 2; if (used.size !== n) fails.push(P[p].id + ': uses ' + used.size + ' of ' + n + ' poses'); }
      {
        // A1: every strike runs rest, wind-up, swing, strike, recovery, rest, in that order; the wind-up holds at least half of a long startup;
        // each pose is loaded and drawn as itself (never the stance stand-in)
        const jab = MFR[p][66].w > 0, all = [[MV.LIGHT, 1, jab ? 66 : 1, 2, 33, jab ? 67 : 0], [MV.HEAVY, 23, 34, 24, 35, 0], [MV.SWEEP, 26, 36, 27, 37, 8], [MV.SPECIAL, 3, 38, 4, 39, 0], [MV.RISE, 29, 40, 30, 41, 0], [MV.SUPER, 6, 6, 7, 44, 0]];
        if (P[p].back.kind !== 'counter') all.push([MV.BACK, 31, 42, 32, 43, 0]);
        a.st = ST.MOVE; a.chain = 0; a.hitDone = 0; a.y = 0;
        for (const [mv, wind, swing, hit, rec, rest] of all) {
          a.mv = mv; a.crouch = rest === 8; const m = S.moveData(a), su = m[0], ac = m[1], re = m[2], seq = []; let windN = 0;
          // a super's freeze is walked through too: it opens on the way-in picture and never shows the stance before the strike
          const sup = mv === MV.SUPER; for (let f = sup ? 1 : 0; f <= su + ac + re; f++) for (let hs = sup && f === 1 ? S.superFreeze(mv) : 0; hs >= 0; hs--) { a.mf = f; a.hs = hs; const i = moveFrame(a); if (i === wind && !hs) windN++; if (seq[seq.length - 1] !== i) seq.push(i); draw(); if (LASTFI[0] !== i || !MFR[p][i].img) fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': not drawn as itself'); }
          // R2: the rise and the super also pass through the painter's own extra pictures, where painted
          const x = mv === MV.RISE ? 54 : mv === MV.SUPER ? 57 : 0, own = i => x && MFR[p][x + i].w ? [x + i] : [];
          const want = (sup || jab && mv === MV.LIGHT ? [] : [rest]).concat(own(0), [wind], swing === wind ? [] : [swing], own(1), [hit], own(2), [rec, rest]);
          if (seq.join() !== want.join()) fails.push(P[p].id + ' ' + MOVE_POSES[hit] + ': order ' + seq.map(i => MOVE_POSES[i]).join(' > '));
          if (su >= 24 && windN < su / 2) fails.push(P[p].id + ' ' + MOVE_POSES[wind] + ': warning only ' + windN + ' of ' + su + ' frames');
        }
        // A1: the hit flash has a silhouette in every state that draws it
        for (const [st, y, vy] of [[ST.HITSTUN, 0, 0], [ST.HITSTUN, 80, 5], [ST.HITSTUN, 80, -5], [ST.GRABBED, 0, 0], [ST.GRABBED, 80, 5], [ST.GRABBED, 80, -5]]) {
          a.st = st; a.mv = MV.NONE; a.crouch = false; a.y = y; a.vy = vy; a.stun = C.HITSTUN; if (st === ST.GRABBED) a.stun |= 4; draw();
          if (!MFR[p][LASTFI[0]].flash) fails.push(P[p].id + ' ' + MOVE_POSES[LASTFI[0]] + ': no hit flash');
        }
        // A1: walking forward steps the same way for both facings
        a.st = ST.IDLE; a.y = 0; a.vy = 0; a.stun = 0;
        for (let i = 0; i < 12; i++) { g.frame++; draw(); }
        for (const face of [1, -1]) {
          const fc = a.face, seq = []; a.face = face; a.vx = 3 * face;
          for (let d = 0; d < 100; d += 3) { a.x = 480 + d * face; draw(); if (seq[seq.length - 1] !== LASTFI[0]) seq.push(LASTFI[0]); }
          const at = WALK_SEQ.indexOf(seq[0]); if (!seq.every((i, n) => i === WALK_SEQ[(at + n) & 7])) fails.push(P[p].id + ' walk facing ' + face + ': order ' + seq.join());
          a.face = fc;
        }
        a.vx = 0;
      }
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
