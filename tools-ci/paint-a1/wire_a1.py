"""A1 smoother attacks (2026-12-23): swing, recovery and walk in-between frames. Drawing only: sim.js is not touched.
Usage: python3 wire_a1.py <game dir>   edits index.html and tools/frames-check.js; every anchor text must match exactly once.
Base: next/update3 with LOAD1 and the new supers. Order: tools/add_moves7.py --super2 --redo dot (with the make_moves_js.py of this change), this file, then python3 tools/split_moves.py in the game."""
import sys
G = sys.argv[1]
def edit(path, reps):
    s = open(path).read()
    for a, b in reps:
        assert s.count(a) == 1, (path, s.count(a), a[:80])
        s = s.replace(a, b)
    open(path, 'w').write(s)
edit(G + '/index.html', [
("""  // world px walked per painted walk frame (4 frames = one stride), so the painted feet keep pace with the ground
  WALK_FRAME_PX: 16,
""", """  // world px walked per painted walk frame (8 frames = one 100 px stride, the painted foot travel), so the planted foot stays put
  WALK_FRAME_PX: 12.5,
"""),
("""  FRAME_WIND_AT: 0.35, FRAME_HIT_HOLD: 0.5,
""", """  FRAME_WIND_AT: 0.35, FRAME_HIT_HOLD: 0.5,
  // A1: last startup frames that show the swing in-between (capped at that share of the startup, so quick chained hits keep their wind-up)
  FRAME_SWING_N: 3, FRAME_SWING_SHARE: 0.2,
  // A1: share of recovery at which the recovery pose ends and the rest pose returns
  FRAME_REC_TO: 0.88,
  // A2 (play feedback 2026-12-23 "a bit blocky, more frames"): idle breath period in frames (half of it on the second picture)
  IDLE_BREATH_F: 84,
  // A2: jump speed (px/s) under which the top-of-jump picture shows
  JUMP_TOP_V: 230,
  // A2: frames the landing, guard in/out and end-of-hit pictures show
  LAND_F: 5, GUARD_IN_F: 3, HIT_REC_F: 7,
"""),
("""  'washSoak', 'riseWind', 'riseHit', 'backWind', 'backHit'];
""", """  'washSoak', 'riseWind', 'riseHit', 'backWind', 'backHit',
  'lightRec', 'heavySwing', 'heavyRec', 'sweepSwing', 'sweepRec', 'specSwing', 'specRec', 'riseSwing', 'riseRec', 'backSwing', 'backRec', 'superRec',
  'walk4', 'walk5', 'walk6', 'walk7', 'idle1', 'jumpTop', 'land', 'hitRec', 'guardIn'];
// A1: painted walk order over one stride (the new halves sit between walk0-3)
const WALK_SEQ = [15, 45, 16, 46, 17, 47, 18, 48];
"""),
("""function moveFrame(a) {
  if (a.st !== S.ST.MOVE) return 0;
""", """// A1: one strike move on the sim's own frame data: rest -> wind-up -> swing (last startup frames) -> strike (first active frame) -> recovery -> rest
function strikeFrame(f, su, ac, re, rest, wind, swing, hit, rec) {
  if (f <= su) return f < su * VIEW.FRAME_WIND_AT ? rest : f > su - Math.min(VIEW.FRAME_SWING_N, Math.floor(su * VIEW.FRAME_SWING_SHARE)) ? swing : wind;
  return f <= su + ac + re * VIEW.FRAME_HIT_HOLD ? hit : f <= su + ac + re * VIEW.FRAME_REC_TO ? rec : rest;
}
function moveFrame(a) {
  if (a.st !== S.ST.MOVE) return 0;
"""),
("""  if (a.mv === MV.HEAVY) return f <= su ? (f < su * VIEW.FRAME_WIND_AT ? 0 : 23) : f <= su + ac + re * VIEW.FRAME_HIT_HOLD ? 24 : 0;
""", """  if (a.mv === MV.HEAVY) return strikeFrame(f, su, ac, re, 0, 23, 34, 24, 35);
"""),
("""  if (a.mv === MV.RISE) return f <= su ? (f < su * VIEW.FRAME_WIND_AT ? 0 : 29) : f <= su + ac + re * VIEW.FRAME_HIT_HOLD ? 30 : 0;
  if (a.mv === MV.BACK) { if (a.p.back.kind === 'counter') return a.hitDone ? 32 : f <= su + ac ? 31 : 0; return f <= su ? (f < su * VIEW.FRAME_WIND_AT ? 0 : 31) : f <= su + ac + re * VIEW.FRAME_HIT_HOLD ? 32 : 0; }
  if (a.mv === MV.SWEEP) return f <= su ? (f < su * VIEW.FRAME_WIND_AT ? 8 : 26) : f <= su + ac + re * VIEW.FRAME_HIT_HOLD ? 27 : 8;
  const w = a.mv === MV.LIGHT ? 1 : a.mv === MV.SPECIAL ? 3 : a.mv === MV.SUPER ? 6 : 5, h = a.mv === MV.DEFENCE ? 5 : w + 1;
  if (f <= su) return f < su * VIEW.FRAME_WIND_AT ? 0 : w;
  if (f <= su + ac + re * VIEW.FRAME_HIT_HOLD) return h;
  return 0;
""", """  if (a.mv === MV.RISE) return strikeFrame(f, su, ac, re, 0, 29, 40, 30, 41);
  if (a.mv === MV.BACK) {
    // the counter stance answers at once: held until it catches, then the strike; both end through the recovery pose
    if (a.p.back.kind === 'counter') return f <= su + ac && !a.hitDone ? 31 : a.hitDone && f <= su + ac + re * VIEW.FRAME_HIT_HOLD ? 32 : f <= su + ac + re * VIEW.FRAME_REC_TO ? 43 : 0;
    return strikeFrame(f, su, ac, re, 0, 31, 42, 32, 43);
  }
  if (a.mv === MV.SWEEP) return strikeFrame(f, su, ac, re, 8, 26, 36, 27, 37);
  if (a.mv === MV.LIGHT) return strikeFrame(f, su, ac, re, 0, 1, 1, 2, 33);
  if (a.mv === MV.SPECIAL) return strikeFrame(f, su, ac, re, 0, 3, 38, 4, 39);
  if (a.mv === MV.SUPER) return strikeFrame(f, su, ac, re, 0, 6, 6, 7, 44);
  return strikeFrame(f, su, ac, re, 0, 5, 5, 5, 0);
"""),
("""  let fi = guard ? (a.crouch ? 8 : 19) : air ? (a.vy > 0 ? 20 : 21) : a.st === S.ST.HITSTUN ? 22 : walk ? 15 + (Math.floor(Math.abs(a.x) / VIEW.WALK_FRAME_PX) & 3) : mfi;
""", """  easeStates(a, guard);
  let fi = guard ? (a.crouch ? 8 : a.st === S.ST.IDLE && EASE.guard[a.side] <= VIEW.GUARD_IN_F ? 53 : 19) : air ? (a.vy > VIEW.JUMP_TOP_V ? 20 : a.vy < -VIEW.JUMP_TOP_V ? 21 : 50)
    : a.st === S.ST.HITSTUN ? (a.stun <= VIEW.HIT_REC_F ? 52 : 22) : a.st === S.ST.IDLE && mfi === 0 && EASE.land[a.side] > 0 ? 51
    : walk ? WALK_SEQ[Math.floor(a.x * a.face / VIEW.WALK_FRAME_PX) & 7] : mfi === 0 && a.st === S.ST.IDLE ? (EASE.out[a.side] > 0 ? 53 : breath(a.side)) : mfi;
"""),
("""// Q1 test hook (read-only for checks): the MOVE_POSES index each side drew last
""", """// A2 view-only timers per side, counted in sim frames (so pause and hitstop hold them): land = landing frames left, guard = frames the
// standing guard has been up, out = guard-release frames left. The sim never reads them.
const EASE = { f: new Int32Array(2), air: new Uint8Array(2), land: new Float32Array(2), guard: new Float32Array(2), out: new Float32Array(2) };
function easeStates(a, guard) {
  const s = a.side, d = g.frame - EASE.f[s]; EASE.f[s] = g.frame;
  if (d < 0 || d > 30) { EASE.air[s] = 0; EASE.land[s] = 0; EASE.guard[s] = guard ? 99 : 0; EASE.out[s] = 0; return; }
  if (EASE.land[s] > 0) EASE.land[s] -= d;
  if (EASE.out[s] > 0) EASE.out[s] -= d;
  if (a.y > 0) { EASE.air[s] = 1; EASE.land[s] = 0; } else if (EASE.air[s]) { EASE.air[s] = 0; EASE.land[s] = VIEW.LAND_F; }
  if (guard) EASE.guard[s] += d; else { if (EASE.guard[s] > 0) EASE.out[s] = VIEW.GUARD_IN_F; EASE.guard[s] = 0; }
}
function breath(s) { return (g.frame + s * 31) % VIEW.IDLE_BREATH_F < VIEW.IDLE_BREATH_F / 2 ? 0 : 49; }
// Q1 test hook (read-only for checks): the MOVE_POSES index each side drew last
"""),
("""walk0-3 by distance walked
""", """walk0-7 by distance walked, in the direction the fighter faces
"""),
("""(walk && fi >= 15), k = mo.k;
""", """walk, k = mo.k;
"""),
])
F = G + '/tools/frames-check.js'
edit(F, [
("""if (o.img) loaded++; else fails""", """if (o.img) loaded++; else if (P[p].id !== 'howl' || MOVE_POSES[i] !== 'backSwing') fails"""),
("""      if (Math.abs(MFR[p][0].h * MFR[p][0].k - C.BODY_H) > 0.01)""", """      // one costume: at most a quarter of a picture's paint may sit in another colour than the standing picture's (64 colour bins)
      { const hist = o => { const q = o.img.getContext('2d').getImageData(0, 0, o.w, o.h).data, t = new Float64Array(64); let n = 0; for (let j = 0; j < q.length; j += 4) if (q[j + 3] > 200) { t[(q[j] >> 6) * 16 + (q[j + 1] >> 6) * 4 + (q[j + 2] >> 6)]++; n++; } return t.map(v => v / n); };
        const h0 = hist(MFR[p][0]); MFR[p].forEach((o, i) => { if (!o.img) return; const d = hist(o).reduce((t, v, j) => t + Math.abs(v - h0[j]), 0) / 2; if (d > 0.25) fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': colours differ from stance ' + d.toFixed(2)); }); }
      if (Math.abs(MFR[p][0].h * MFR[p][0].k - C.BODY_H) > 0.01)"""),
("""      if (used.size !== 8) fails.push(P[p].id + ': uses ' + used.size + ' of 8 poses');
""", """      if (used.size !== 12) fails.push(P[p].id + ': uses ' + used.size + ' of 12 poses');
      {
        // A1: every strike runs rest, wind-up, swing, strike, recovery, rest, in that order; the wind-up holds at least half of a long startup;
        // each pose is loaded and drawn as itself (never the stance stand-in)
        const all = [[MV.LIGHT, 1, 1, 2, 33, 0], [MV.HEAVY, 23, 34, 24, 35, 0], [MV.SWEEP, 26, 36, 27, 37, 8], [MV.SPECIAL, 3, 38, 4, 39, 0], [MV.RISE, 29, 40, 30, 41, 0], [MV.SUPER, 6, 6, 7, 44, 0]];
        if (P[p].back.kind !== 'counter') all.push([MV.BACK, 31, 42, 32, 43, 0]);
        a.st = ST.MOVE; a.chain = 0; a.hitDone = 0; a.y = 0;
        for (const [mv, wind, swing, hit, rec, rest] of all) {
          a.mv = mv; a.crouch = rest === 8; const m = S.moveData(a), su = m[0], ac = m[1], re = m[2], seq = []; let windN = 0;
          for (let f = 0; f <= su + ac + re; f++) { a.mf = f; const i = moveFrame(a); if (i === wind) windN++; if (seq[seq.length - 1] !== i) seq.push(i); draw(); if (LASTFI[0] !== i || !MFR[p][i].img) fails.push(P[p].id + ' ' + MOVE_POSES[i] + ': not drawn as itself'); }
          const want = [rest, wind].concat(swing === wind ? [] : [swing], [hit, rec, rest]);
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
"""),
("""a.blocking = true; a.vx = 0; a.y = 0; draw(); want('guard', 19); a.blocking = false;
""", """// A2: guard opens through guardIn, holds block, and releases through guardIn
        const run = n => { for (let i = 0; i < n; i++) { g.frame++; draw(); } };
        run(40); a.blocking = true; a.vx = 0; a.y = 0; run(1); want('guard start', 53); run(VIEW.GUARD_IN_F + 1); want('guard', 19); a.blocking = false; run(1); want('guard release', 53); run(VIEW.GUARD_IN_F + 1);
"""),
("""a.y = 80; a.vy = 5; draw(); want('rising', 20); a.vy = -5; draw(); want('falling', 21); a.y = 0; a.vy = 0;
""", """a.y = 80; a.vy = 500; run(1); want('rising', 20); a.vy = 5; run(1); want('top', 50); a.vy = -500; run(1); want('falling', 21);
        a.y = 0; a.vy = 0; run(1); want('landing', 51); run(VIEW.LAND_F + 1);
"""),
("""a.st = ST.HITSTUN; a.stun = 5; draw(); want('hitstun', 22); a.st = ST.IDLE; a.stun = 0;
""", """a.st = ST.HITSTUN; a.stun = VIEW.HIT_REC_F + 1; draw(); want('hitstun', 22); a.stun = 3; draw(); want('end of hit', 52); a.st = ST.IDLE; a.stun = 0;
"""),
("""a.vx = 0; draw(); want('stand', 0);
""", """a.vx = 0; { const br = new Set(); for (let i = 0; i < VIEW.IDLE_BREATH_F; i++) { run(1); br.add(LASTFI[0]); } if ([...br].sort().join() !== '0,49') fails.push(P[p].id + ' idle: drew ' + [...br].join()); }
"""),
("""for (let i = 15; i <= 18; i++) if (!seen.has(i))""", """for (const i of WALK_SEQ) if (!seen.has(i))"""),
])
edit(G + '/tools/static-check.js', [("const VIEW_HOT = ['drawFighter',", "const VIEW_HOT = ['strikeFrame', 'easeStates', 'breath', 'drawFighter',")])
print('wired A1')
