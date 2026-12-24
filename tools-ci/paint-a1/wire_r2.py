"""R2 (2026-12-24, leo "only solve the weak spot"): in-betweens for the rising attack and the super. Drawing only, sim.js is not touched.
Base: next/update5 (A1 in). Order: add_moves7.py --r2, this file, then python3 tools/split_moves.py. Usage: python3 wire_r2.py <game dir>"""
import sys
G = sys.argv[1]
def edit(path, reps):
    s = open(path).read()
    for a, b in reps:
        assert s.count(a) == 1, (path, s.count(a), a[:80]); s = s.replace(a, b)
    open(path, 'w').write(s)
edit(G + '/index.html', [
("""  FRAME_REC_TO: 0.88,
""", """  FRAME_REC_TO: 0.88,
  // R2 rising attack and super only (leo 2026-12-24): frames the way into the wind-up shows before it (the wind-up itself starts as before),
  // last startup frames of the rise that show the second swing picture, share of recovery at which the way out of the strike ends
  FRAME_IN_N: 4, FRAME_UP_N: 2, FRAME_FALL_TO: 0.64,
"""),
("""'land', 'hitRec', 'guardIn'];
""", """'land', 'hitRec', 'guardIn',
  'riseIn', 'riseUp', 'riseFall', 'superIn', 'superSwing', 'superFall'];
"""),
("""function moveFrame(a) {
  if (a.st !== S.ST.MOVE) return 0;
""", """// R2: the extra in-betweens of the rising attack (54-56) and the super (57-59); not every painter needs each one, so a missing one keeps the picture beside it
function bigFrame(fr, i, f, su, ac, re, into, up, upN, fall) {
  const w = su * VIEW.FRAME_WIND_AT, e = su + ac + re * VIEW.FRAME_HIT_HOLD;
  const j = f < w && f >= w - VIEW.FRAME_IN_N ? into : f <= su && f > su - upN ? up : f > e && f <= su + ac + re * VIEW.FRAME_FALL_TO ? fall : i;
  return fr[j].w ? j : i;
}
function moveFrame(a) {
  if (a.st !== S.ST.MOVE) return 0;
"""),
("""  if (a.mv === MV.RISE) return strikeFrame(f, su, ac, re, 0, 29, 40, 30, 41);
""", """  const fr = MFR[a.side ? cpu : pick];
  if (a.mv === MV.RISE) return bigFrame(fr, strikeFrame(f, su, ac, re, 0, 29, 40, 30, 41), f, su, ac, re, 54, 55, VIEW.FRAME_UP_N, 56);
"""),
("""  if (a.mv === MV.SUPER) return strikeFrame(f, su, ac, re, 0, 6, 6, 7, 44);
""", """  if (a.mv === MV.SUPER) return bigFrame(fr, strikeFrame(f, su, ac, re, 0, 6, 6, 7, 44), f, su, ac, re, 57, 58, VIEW.FRAME_SWING_N, 59);
"""),
])
edit(G + '/tools/frames-check.js', [
("""else if (P[p].id !== 'howl' || MOVE_POSES[i] !== 'backSwing') fails""", """else if (i < 54 ? P[p].id !== 'howl' || MOVE_POSES[i] !== 'backSwing' : o.w) fails"""),
("""const want = [rest, wind].concat(swing === wind ? [] : [swing], [hit, rec, rest]);
""", """// R2: the rise and the super also pass through the painter's own extra pictures, where painted
          const x = mv === MV.RISE ? 54 : mv === MV.SUPER ? 57 : 0, own = i => x && MFR[p][x + i].w ? [x + i] : [];
          const want = [rest].concat(own(0), [wind], swing === wind ? [] : [swing], own(1), [hit], own(2), [rec, rest]);
"""),
("""  r = await pg.evaluate(() => {
    const fails = [],""", """  r = await pg.evaluate(() => {
    // R2: which extra pictures each painter has (a lost one must fail, not fall back silently)
    const R2 = { swirl: 'superIn superSwing superFall', grid: 'riseUp riseFall superIn superSwing superFall', constellation: 'riseIn riseUp riseFall superIn superSwing superFall',
      mosaic: 'riseUp superIn superSwing', wave: 'riseIn riseUp riseFall superIn superSwing', howl: 'riseIn riseUp riseFall superSwing superFall', dot: 'superIn superSwing superFall' };
    const fails = [],"""),
("""      if (used.size !== 12) fails.push(P[p].id + ': uses ' + used.size + ' of 12 poses');
""", """      { let n = 12; for (let i = 57; i < 60; i++) if (MFR[p][i].w) n++; if (used.size !== n) fails.push(P[p].id + ': uses ' + used.size + ' of ' + n + ' poses'); }
"""),
("""      // one costume: at most a quarter""", """      { const has = MOVE_POSES.slice(54).filter((n, i) => MFR[p][54 + i].img).join(' '); if (has !== R2[P[p].id]) fails.push(P[p].id + ': extra rise and super pictures are ' + has); }
      // one costume: at most a quarter"""),
])
edit(G + '/tools/static-check.js', [("['strikeFrame',", "['strikeFrame', 'bigFrame',")])
print('wired R2')
