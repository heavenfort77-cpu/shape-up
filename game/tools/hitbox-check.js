// Hit area check: what hits is what the player sees. For every attack of every painter, light and heavy version, both facings, on every live frame:
// the area the sim tests against the solid paint and the attacker's picture. node tools/hitbox-check.js [game dir] [painter ids...] [-v]
// PASS needs: little paint outside the hit area, little hit area with neither paint nor limb, the same front edge, paint on every live frame and
// no solid paint without a live hit (a turning shot hangs and blinks first: that is its tell), no warning sketch after the strike, grabs only in front and up to the paint (or the hand), mirrored facings,
// and a shot that lands in the step it is made is drawn. Painters run side by side (JOBS). Units: game px. Painters' ids: swirl grid ...
'use strict';
const { chromium } = require('playwright'), path = require('path');
const LIM = {
  // px a point of paint may lie outside the hit area, or a point of the hit area away from paint and body, before it counts
  NEAR: 6,
  // most paint outside (share of the solid paint) and most empty hit area (share of the area)
  OUT: 0.12, EMPTY: 0.12,
  // most px between the front edge of the paint and of the hit area; for a throw without paint, between the hand and its reach
  FRONT: 9, HAND: 14,
  // most px the reach may differ between the two facings
  MIRROR: 2,
};
const JOBS = +process.env.JOBS || 4, args = process.argv.slice(2), V = args.includes('-v'), rest = args.filter(a => a !== '-v');
const isDir = rest[0] && require('fs').existsSync(path.join(rest[0], 'sim.js')), dir = path.resolve(isDir ? rest.shift() : path.join(__dirname, '..'));

// runs in the page
function audit(id, LIM) {
  window.requestAnimationFrame = () => 0;
  const ST = S.ST, MV = S.MV, C = S.CONFIG, W = 960, H = 400, GY = VIEW.GROUND_Y, FL = 380, TOP = GY - FL, no = S.makeInput(), out = [], N = LIM.NEAR, AX = 480;
  scene = 'fight'; bannerT = 0;
  // canvas: 1 px = 1 game px, the floor at y FL; returns alpha > 90 (the paint a player reads as solid)
  const mask = fn => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.clearRect(0, 0, W, 540); cx.setTransform(1, 0, 0, 1, 0, -TOP); fn(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; const d = cx.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0; return m; };
  // every point within N px of a set one (square brush, two passes)
  const grow = (m, n) => { const a = new Uint8Array(W * H), b = new Uint8Array(W * H); for (let y = 0; y < H; y++) { let l = -99; for (let x = 0; x < W + n; x++) { if (x < W && m[y * W + x]) l = x; if (x >= n && x - n < W && x - l <= 2 * n) a[y * W + x - n] = 1; } } for (let x = 0; x < W; x++) { let l = -99; for (let y = 0; y < H + n; y++) { if (y < H && a[y * W + x]) l = y; if (y >= n && y - n < H && y - l <= 2 * n) b[(y - n) * W + x] = 1; } } return b; };
  const cnt = m => { let n = 0; for (let i = 0; i < m.length; i++) n += m[i]; return n; };
  const front = (m, ax, f) => { const c = new Int32Array(W); for (let y = 0; y < FL; y++) for (let x = 0; x < W; x++) c[x] += m[y * W + x]; let b = -999; for (let x = 0; x < W; x++) if (c[x] >= 4) b = Math.max(b, (x + 0.5 - ax) * f); return Math.round(b); };
  // every case starts on its own frame number: the drawing remembers a shot by the frame it was made
  let clock = 0;
  const setup = (mv, hv, f) => {
    S.resetRound(g, pick, cpu); FEEL.reset(); g.frame = clock = (clock + 7) % 600; for (const p of g.proj) p.on = false;
    const a = g.f[0], b = g.f[1]; a.x = AX; b.x = AX + f * 60; a.face = f; b.face = -f; a.st = ST.MOVE; a.mv = mv; a.mf = 0; a.hv = hv; a.hitDone = 0; a.chain = 0; a.moveStart = g.frame; a.painted = a.supPainted = 0;
    a.crouch = mv === MV.LOW || mv === MV.SWEEP; a.multiLeft = S.isSpec(mv) ? S.specOf(a, mv).multi || 1 : 1;
    if (mv === MV.AIR) { a.y = 0.01; a.vy = C.JUMP_V; a.airT = 0; a.airUsed = true; a.landed = 0; a.airSu = C.AIR.tell; }
    return a;
  };
  const step = () => { S.step(g, no, no); g.f[0].hs = g.f[1].hs = 0; };
  // the sim's own tests, asked point by point: a rival of no size (old builds do not export them: the same formulas)
  const probe = { x: 0, y: 0, crouch: false };
  // edge: a shape is partly off the canvas (high in the air), so this frame can't be judged
  let edge = false;
  function live(a, su, ac, s) {
    const m = new Uint8Array(W * H), L = [];
    if (a.st === ST.MOVE && a.mf > su && a.mf <= su + ac && (!s || s.kind === 'melee') && a.mv !== MV.THROW) {
      const q = (S.hitBox || S.meleeBox)(a), r = Math.min(q[2], q[3]); L.push([q[0], q[1], q[4] ? r : q[2], q[4] ? r : q[3], q[4]]); if (q[5]) L.push([2 * a.x - q[0], q[1], q[2], q[3], q[4]]);
    }
    for (const p of g.proj) if (p.on && p.owner === 0 && p.fuse === 0 && p.hold === 0) {
      if (!S.projHits || p.shape === 'field') L.push(p.shape === 'field' ? [p.x, 8, p.size / 2, 8, 0] : p.shape === 'rect' ? [p.x, p.y + p.size / 2, p.size / 2, p.size / 2, 0] : p.shape === 'tri' ? [p.x, p.y, p.size / 2, p.size / 2, 1] : [p.x, p.y, p.size, p.size, 1]);
      else { const w = C.BODY_W, h = C.BODY_H; C.BODY_W = C.BODY_H = 0.001; const R = p.size * 1.6 + 20; for (let y = Math.max(0, Math.floor(p.y - R)); y < Math.min(FL, p.y + R); y++) for (let x = Math.max(0, Math.floor(p.x - R)); x < Math.min(W, p.x + R); x++) { probe.x = x + 0.5; probe.y = y + 0.5; if (S.projHits(p, probe, g.f[p.owner].p.fit)) m[(FL - 1 - y) * W + x] = 1; } C.BODY_W = w; C.BODY_H = h; L.n = 1; }
    }
    for (const q of L) for (let y = Math.max(0, Math.floor(q[1] - q[3])); y < Math.min(FL, q[1] + q[3]); y++) for (let x = Math.max(0, Math.floor(q[0] - q[2])); x < Math.min(W, q[0] + q[2]); x++) { const dx = x + 0.5 - q[0], dy = y + 0.5 - q[1]; if (q[4] ? dx * dx + dy * dy < q[2] * q[2] : Math.abs(dx) < q[2] && Math.abs(dy) < q[3]) m[(FL - 1 - y) * W + x] = 1; }
    edge = L.some(q => q[1] + q[3] > FL - 4 || q[0] - q[2] < 4 || q[0] + q[2] > W - 4); for (const p of g.proj) if (p.on && p.owner === 0 && p.y + p.size * 1.6 > FL - 4) edge = true;
    return L.length || L.n ? m : null;
  }
  // solid = the painted look, sketch = the warning look
  let solid = 0, sketch = 0; const own = {};
  for (const n of ['box', 'proj', 'defence']) { own[n] = FXART[n]; const k = n === 'box' ? 8 : 7; FXART[n] = function () { const r = own[n].apply(FXART, arguments); if (arguments[k]) solid++; else sketch++; return r; }; }
  const drawFx = () => { solid = sketch = 0; drawMove(g.f[0]); for (const p of g.proj) if (p.on && p.owner === 0) drawShot(p); };
  // farthest rival, standing (or in the air), that the real step grabs
  function grabReach(mv, hv, f, side, air) {
    let far = -1; for (let d = 30; d <= 200; d++) { const a = setup(mv, hv, f), b = g.f[1], md = S.moveData(a).slice(), hp = b.hp; a.mf = md[0]; b.x = AX + f * side * d; b.st = ST.IDLE; b.protect = 0; if (air) { b.y = 60; b.vy = 0; } S.step(g, no, no); if (b.hp < hp || b.st === ST.GRABBED) far = d; } return far;
  }
  const M = [MV.LIGHT, MV.HEAVY, MV.LOW, MV.SWEEP, MV.AIR, MV.THROW, MV.SPECIAL, MV.SPECIAL2, MV.RISE, MV.RISE2, MV.BACK, MV.BACK2, MV.SUPER1, MV.SUPER, MV.SUPER3];
  for (const mv of M) for (const hv of S.isSpec(mv) && !S.isSuper(mv) ? [0, 1] : [0]) {
    const faces = []; let name = '', kind = '';
    for (const f of [1, -1]) {
      const a = setup(mv, hv, f), s = S.isSpec(mv) ? S.specOf(a, mv) : null, md = S.moveData(a).slice(), su = md[0], ac = md[1], r = { out: 0, empty: 0, front: 0, noPaint: 0, noHit: 0, after: 0, live: 0, bad: [] }; name = s ? s.name : S.MOVE_NAMES[mv]; kind = s ? s.kind : 'normal';
      const free = !s ? mv === MV.THROW : ['grab', 'counter', 'step', 'paint'].includes(s.kind); let skipped = 0;
      if (!free) for (let n = 0; n < 200; n++) {
        const b = g.f[1]; b.st = ST.DOWN; b.stun = 999; b.x = AX + f * 200; step(); if (a.st !== ST.MOVE && !g.proj.some(p => p.on)) break;
        const h = live(a, su, ac, s); solid = sketch = 0;
        if (!h) { mask(drawFx); if (solid && !g.proj.some(p => p.on && p.hold > 0)) r.noHit++; if (sketch && a.st === ST.MOVE && a.mf > su + ac && !g.proj.some(p => p.on)) r.after++; continue; }
        // a set-down shot that does not move, or one far on its way, looks the same: every 8th frame
        r.live++; const p0 = g.proj.find(p => p.on); if (p0 && r.live > 2 && r.live % 8) continue;
        if (p0 && Math.abs(p0.x - AX) > 380) break; if (edge) { skipped++; if (skipped < 60) { r.live--; } continue; }
        const pm = mask(drawFx); if (!solid) { r.noPaint++; continue; }
        pm.fill(0, FL * W); const np = cnt(pm); if (cnt(h) < 60) continue; const bm = mask(() => { if (a.st === ST.MOVE) drawSprite(a, SPR[pick]); }), hg = grow(h, N), all = new Uint8Array(W * H); for (let i = 0; i < all.length; i++) all[i] = pm[i] | bm[i]; const pg = grow(all, N);
        let o = 0, e = 0, nh = 0; for (let i = 0; i < pm.length; i++) { if (pm[i] && !hg[i]) o++; if (h[i]) { nh++; if (!pg[i]) e++; } }
        const hf = front(h, a.x, f), fr = Math.abs(front(pm, a.x, f) - hf); r.edge = r.edge === undefined ? hf : r.edge; r.out = Math.max(r.out, np ? o / np : 1); r.empty = Math.max(r.empty, e / nh); r.front = Math.max(r.front, fr);
      } else if (mv === MV.THROW || s.kind === 'grab') {
        const air = !!(s && s.air); r.live = 1; const reach = grabReach(mv, hv, f, 1, air), back = grabReach(mv, hv, f, -1, air); const q = setup(mv, hv, f); q.mf = su + 1; g.f[1].x = AX + f * 200;
        const pm = mask(drawFx), painted = solid, bm = mask(() => drawSprite(q, SPR[pick])); if (reach < 0) r.bad.push('never grabs');
        // the near edge of the farthest rival it takes
        r.edge = reach; r.front = Math.abs(reach - C.BODY_W / 2 - front(painted ? pm : bm, q.x, f)); r.hand = !painted; if (back >= 0) r.bad.push('grabs a rival behind, up to ' + back);
        if (s && !painted) r.noPaint++;
      } else r.live = -1;
      // point blank: a shot that lands in the step it was made still has to be drawn
      if (s && s.kind === 'proj' && !s.onFoe && !s.fall) {
        const q = setup(mv, hv, f), b = g.f[1], hp = b.hp; b.st = ST.IDLE; b.x = AX + f * 60; let hit = 0, seen = false;
        for (let n = 0; n < 60 && hit < 3; n++) { b.x = AX + f * 60; S.step(g, no, no); q.hs && !(b.hp < hp) && (q.hs = b.hs = 0); if (b.hp < hp) hit++; solid = 0; drawFight(); seen = seen || solid > 0; } if (hit && !seen) r.bad.push('never drawn when it lands at point blank');
      }
      faces.push(r);
    }
    const [r, l] = faces, bad = [...r.bad], pc = v => Math.round(100 * v) + '%'; for (const k of l.bad) if (!bad.includes(k)) bad.push(k + ' (facing left)');
    const w = k => Math.max(r[k], l[k]);
    if (w('out') > LIM.OUT) bad.push(pc(w('out')) + ' of the paint lies outside the hit area');
    if (w('empty') > LIM.EMPTY) bad.push(pc(w('empty')) + ' of the hit area is empty');
    if (w('front') > (r.hand ? LIM.HAND : LIM.FRONT)) bad.push('front edges ' + w('front') + ' px apart');
    if (w('noPaint')) bad.push(w('noPaint') + ' live frames without paint'); if (w('noHit')) bad.push(w('noHit') + ' frames painted solid without a hit'); if (w('after')) bad.push('warning shown again for ' + w('after') + ' frames after the strike');
    if (r.edge !== undefined && !(Math.abs(r.edge - l.edge) <= LIM.MIRROR)) bad.push('the two facings differ');
    if (!r.live) bad.push('never live');
    out.push({ name: name + (hv ? ' (heavy)' : ''), kind, bad, m: r.live < 0 ? 'hits nobody by itself' : `outside ${pc(w('out'))} empty ${pc(w('empty'))} front ${w('front')}` });
  }
  Object.assign(FXART, own); return out;
}
(async () => {
  const web = await require(path.join(dir, 'tools/serve.js'))(path.join(dir, 'index.html'), dir), b = await chromium.launch(); let fail = 0, total = 0; const t0 = Date.now();
  const ids = rest.length ? rest : require(path.join(dir, 'sim.js')).PAINTERS.map(p => p.id), queue = ids.slice();
  await Promise.all(Array.from({ length: Math.min(JOBS, ids.length) }, async () => {
    while (queue.length) {
      const id = queue.shift(), pg = await b.newPage({ viewport: { width: 960, height: 540 } }), er = []; pg.on('pageerror', e => er.push(e.message));
      await pg.goto(web.url); await pg.waitForFunction(() => typeof FR === 'object' && typeof FXART === 'object');
      await pg.evaluate(id => { pick = P.findIndex(p => p.id === id); cpu = (pick + 1) % P.length; window.__in = 0; FXART.want(id, P[cpu].id, null); FR.want(pick, cpu).then(() => { window.__in = 1; }); }, id);
      await pg.waitForFunction(() => window.__in && FXART.ready() && !FR.busy(), null, { timeout: 60000 });
      const R = await pg.evaluate(`(${audit})(${JSON.stringify(id)}, ${JSON.stringify(LIM)})`); await pg.close();
      total += R.length; const bad = R.filter(r => r.bad.length); fail += bad.length + (er.length ? 1 : 0);
      console.log(`${bad.length || er.length ? 'FAIL' : 'PASS'} ${id}: ${R.length - bad.length} of ${R.length} attacks` + (er.length ? ' page error ' + er[0] : ''));
      for (const r of V ? R : bad) console.log(`  ${r.bad.length ? 'FAIL' : 'ok  '} ${id} ${r.name}: ${r.bad.join('; ') || r.m}${r.bad.length && V ? ' [' + r.m + ']' : ''}`);
    }
  }));
  console.log(`HITBOX CHECK: ${fail ? 'FAIL' : 'PASS'} (${total - fail} of ${total} attacks, ${ids.length} painters, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('HITBOX CHECK: FAIL', e); process.exit(1); });
