// Shape Up: fight simulation. Shared by index.html (play) and tools/botpanel.js (headless bots).
// Fixed 60 Hz logic steps. Units: px and frames. x = centre, y = feet height above ground (up is +).
(function (root) {
'use strict';

// ===================== CONFIG =====================
const CONFIG = {
  // logic steps per second (fixed step; drawing interpolates)
  HZ: 60,
  // arena width in px; fighters stay inside [WALL, ARENA_W - WALL]
  ARENA_W: 960,
  // wall margin in px
  WALL: 40,
  // max distance between fighters, px (the camera edge acts as a wall; 0 = off).
  // leo 2026-12-20: fighters drawn 200 px tall with a following camera; 420 = 960/(200/110) - body - margins
  MAX_SEP: 420,
  // round length in frames (60 s)
  ROUND_FRAMES: 3600,
  // starting hit points
  HP: 100,
  // walk speed px/s forward and back
  WALK: 210,
  // walk speed factor for painters whose special is melee (they must close the gap on zoners)
  MELEE_WALK: 1.2,
  // distance in px at which an incoming attack turns holding back into a standing guard
  GUARD_R: 420,
  // frames of recovery left after a melee special is blocked (safe on block)
  // leo 2026-12-20 (option A): 12 = melee specials are -2 on block, not +2
  SAFE_RECOVER: 12,
  // jump take-off speed px/s and gravity px/s^2 (air time about 0.7 s)
  JUMP_V: 700,
  GRAVITY: 2000,
  // hurtbox size in px (standing)
  BODY_W: 50,
  BODY_H: 110,
  // frames of stun when hit, and when a hit is blocked
  HITSTUN: 18,
  BLOCKSTUN: 10,
  // share of damage taken through a block (chip)
  CHIP: 0.25,
  // push-back speed px/s on hit and on block
  KNOCK: 260,
  // stage tiles for the Shape Up meter, tiles painted per hit and per blocked hit
  TILES: 32,
  PAINT_HIT: 3,
  PAINT_BLOCK: 1,
  // share of tiles a painter must own to unlock the super; share wiped back to neutral on use
  SUPER_SHARE: 0.5,
  SUPER_WIPE: 0.5,
  // min frames between specials (cooldown) so zoning is not endless
  SPECIAL_CD: 75,
  // shared light attack (a short poke in the painter's shape): startup, active, recovery frames, damage, reach px
  // owner decision 2026-12-20: light pokes are exempt from TELL_MIN; keep them weak (4 dmg), short (62 px) and always blockable
  LIGHT: { startup: 5, active: 3, recovery: 11, dmg: 4, reach: 62 },
  // tell floor in frames: specials and supers must give at least this long a warning (0.4 s)
  TELL_MIN: 24,
  // reflect reach in px and the speed factor of a reflected projectile (gives the attacker a fair warning)
  REFLECT_R: 140,
  REFLECT_SPEED: 0.5,
  // frames a reflected projectile hangs in place before flying back (its own tell)
  REFLECT_HOLD: 24,
  // damage factor taken through armour
  ARMOR: 0.65,
  // leo 2026-12-20 (option A): a lunging special rides through light pokes during its lunge; the poke still deals damage (on/off)
  LUNGE_ARMOR_LIGHT: true,
  // longest forward lunge of any special, px
  LUNGE_MAX: 220,
  // projectile pool size
  POOL: 32,
  // shape counter loop on projectile clash: key beats value
  BEATS: { circle: 'line', line: 'point', point: 'circle' },
};

// Painters: original characters inspired by art styles (owner decision 2026-12-20: inspired, not the real artists).
// leo 2026-12-20: roster locked at 7, Monolith (block) removed.
// Shape class drives clashes. special: the faction attack; defence: the faction defence.
// startup/active/recovery in frames; speed px/s; size px; dmg per hit.
// optional per special: cd = cooldown frames (default SPECIAL_CD); blockRecover = recovery frames left when a melee special is blocked (default SAFE_RECOVER)
const PAINTERS = [
  // K4 2026-12-20: speed 420 -> 480, dmg 10 -> 11 (39% after every special got the 0.4 s floor)
  { id: 'swirl', name: 'Nocturne', cls: 'circle', color: '#386c9f', accent: '#dddc8e',
    special: { kind: 'proj', shape: 'circle', startup: 16, recovery: 20, speed: 480, size: 22, dmg: 11, y: 60 },
    defence: { kind: 'reflect', startup: 4, active: 30, recovery: 16 } },
  // leo 2026-12-20 "Quadra spams K and wins": bar reach 380 -> 320 (380 covered the whole camera view), -4 on block (blockRecover 14 vs BLOCKSTUN 10), cooldown 85; dmg stays 10 (12 won 70% once the CPU counters blocked hits)
  { id: 'grid', name: 'Quadra', cls: 'line', color: '#e03128', accent: '#f5d10e',
    special: { kind: 'melee', shape: 'rect', startup: 24, active: 6, recovery: 24, reach: 320, h: 18, dmg: 10, y: 70, cd: 85, blockRecover: 14 },
    defence: { kind: 'wall', startup: 6, active: 60, recovery: 14 } },
  // leo 2026-12-20 "Vektor spams K and wins": startup 16 -> 20 and speed 560 -> 500 (41% of hits came under 0.4 s warning), cooldown 80; K4: the fan lands once (first triangle), so dmg per volley 12
  { id: 'constellation', name: 'Vektor', cls: 'point', color: '#a34928', accent: '#bf974d',
    special: { kind: 'proj', shape: 'tri', startup: 20, recovery: 22, speed: 500, size: 14, dmg: 12, y: 60, count: 3, spread: 120, cd: 80 },
    defence: { kind: 'reflect', startup: 4, active: 24, recovery: 18 } },
  // K4 2026-12-20: cooldown 110 (hold back + K beat the in-game CPU 38% at 90, 32 seeds)
  // leo 2026-12-21 (F2 card, "go on"): special dmg 13 -> 12 (Gilda 56% overall, 65 vs Namiko; run-F2-fairness-120seeds)
  { id: 'mosaic', name: 'Gilda', cls: 'block', color: '#c9962b', accent: '#3b6e4a',
    special: { kind: 'proj', shape: 'circle', startup: 20, recovery: 20, speed: 300, size: 30, dmg: 12, y: 60, cd: 110 },
    defence: { kind: 'armor', startup: 4, active: 40, recovery: 14 } },
  // leo 2026-12-20 (option A follow-up): the armoured lunge is a big commitment, so it is -5 when blocked (blockRecover 15: too short for a poke to punish, but the turn is lost); dmg 11 -> 10
  // leo 2026-12-21 (F2 card, "go on"): special dmg 10 -> 11 (Namiko 44% overall, 35 vs Quadra and Gilda)
  { id: 'wave', name: 'Namiko', cls: 'circle', color: '#1e2a43', accent: '#d9d4b3',
    special: { kind: 'melee', shape: 'circle', startup: 24, active: 8, recovery: 22, reach: 140, h: 120, dmg: 11, y: 120, lunge: 120, blockRecover: 15, cd: 110 },
    defence: { kind: 'wall', startup: 6, active: 50, recovery: 16 } },
  // K4 2026-12-20: cooldown 90, dmg 12 -> 11 (59% after the K4 fixes)
  { id: 'howl', name: 'Wail', cls: 'line', color: '#c3561e', accent: '#2e372e',
    special: { kind: 'proj', shape: 'rect', startup: 18, recovery: 18, speed: 360, size: 34, dmg: 11, y: 0, ground: true, cd: 90 },
    defence: { kind: 'wall', startup: 6, active: 50, recovery: 16 } },
  // leo 2026-12-20 (option A follow-up): dot rush -5 on block (blockRecover 15), cooldown 90
  { id: 'dot', name: 'Pointelle', cls: 'point', color: '#2d4f8a', accent: '#e8d26a',
    special: { kind: 'melee', shape: 'dots', startup: 24, active: 12, recovery: 20, reach: 150, h: 90, dmg: 2, y: 55, multi: 6, lunge: 100, cd: 110, blockRecover: 15 },
    defence: { kind: 'reflect', startup: 4, active: 28, recovery: 18 } },
];
// ===================== end CONFIG =====================

const DT = 1 / CONFIG.HZ;
const ST = { IDLE: 0, MOVE: 1, HITSTUN: 2, BLOCKSTUN: 3, KO: 4 };
const MV = { NONE: 0, LIGHT: 1, SPECIAL: 2, DEFENCE: 3, SUPER: 4 };
const MOVE_NAMES = ['none', 'light', 'special', 'defence', 'super'];

function makeFighter(side) {
  return { side, p: null, x: 0, y: 0, vx: 0, vy: 0, face: 1, hp: 0, st: ST.IDLE, stun: 0,
    mv: MV.NONE, mf: 0, hitDone: 0, multiLeft: 0, cd: 0, blocking: false, defOn: false,
    moveStart: 0, wins: 0 };
}

function makeGame() {
  const g = { f: [makeFighter(0), makeFighter(1)], frame: 0, over: false, winner: -1,
    tiles: new Int8Array(CONFIG.TILES), proj: [], log: null, inv: null, onHit: null };
  for (let i = 0; i < CONFIG.POOL; i++) g.proj.push({ on: false, owner: 0, x: 0, y: 0, vx: 0, vy: 0, size: 0, shape: 'circle', cls: 'circle', dmg: 0, born: 0, moveStart: 0, ground: false, mv: 0, hold: 0 });
  return g;
}

function resetRound(g, p0, p1) {
  const ps = [p0, p1];
  for (let i = 0; i < 2; i++) {
    const a = g.f[i];
    a.p = PAINTERS[ps[i]]; a.x = i ? CONFIG.ARENA_W * 0.7 : CONFIG.ARENA_W * 0.3; a.y = 0; a.vx = 0; a.vy = 0;
    a.face = i ? -1 : 1; a.hp = CONFIG.HP; a.st = ST.IDLE; a.stun = 0; a.mv = MV.NONE; a.mf = 0;
    a.hitDone = 0; a.multiLeft = 0; a.cd = 0; a.blocking = false; a.defOn = false; a.moveStart = 0;
  }
  for (let i = 0; i < g.proj.length; i++) g.proj[i].on = false;
  g.tiles.fill(-1); g.frame = 0; g.over = false; g.winner = -1;
}

// input object per fighter, reused every frame: {left,right,up,light,special,defence,super}
function makeInput() { return { left: false, right: false, up: false, light: false, special: false, defence: false, sup: false }; }

function shareOf(g, side) {
  let n = 0; for (let i = 0; i < CONFIG.TILES; i++) if (g.tiles[i] === side) n++;
  return n / CONFIG.TILES;
}

function paint(g, side, x, n) {
  const tw = CONFIG.ARENA_W / CONFIG.TILES;
  const c = Math.max(0, Math.min(CONFIG.TILES - 1, Math.floor(x / tw)));
  // paint the tile under the hit, then outward, skipping tiles already ours
  let done = 0;
  for (let r = 0; r < CONFIG.TILES && done < n; r++) {
    for (let s = -1; s <= 1 && done < n; s += 2) {
      const t = c + (r === 0 ? 0 : s * r);
      if (t < 0 || t >= CONFIG.TILES) continue;
      if (g.tiles[t] !== side) { g.tiles[t] = side; done++; }
      if (r === 0) break;
    }
  }
}

function actionable(a) { return a.st === ST.IDLE && a.y === 0; }

function startMove(g, a, mv) {
  a.st = ST.MOVE; a.mv = mv; a.mf = 0; a.hitDone = 0; a.moveStart = g.frame; a.vx = 0;
  a.multiLeft = mv === MV.SPECIAL || mv === MV.SUPER ? (a.p.special.multi || 1) : 1;
  if (mv === MV.SPECIAL || mv === MV.SUPER) a.cd = a.p.special.cd || CONFIG.SPECIAL_CD;
}

function moveData(a) {
  // returns [startup, active, recovery] for the current move
  const L = CONFIG.LIGHT, s = a.p.special, d = a.p.defence;
  if (a.mv === MV.LIGHT) return T3(L.startup, L.active, L.recovery);
  if (a.mv === MV.DEFENCE) return T3(d.startup, d.active, d.recovery);
  const sup = a.mv === MV.SUPER;
  // every special obeys the tell floor: a projectile fired point blank has no travel time to add warning
  const startup = sup ? Math.max(CONFIG.TELL_MIN, s.startup + 10) : Math.max(CONFIG.TELL_MIN, s.startup);
  const active = s.kind === 'proj' ? 1 : s.active;
  return T3(startup, active, s.recovery + (sup ? 10 : 0));
}
const _t3 = [0, 0, 0];
function T3(a, b, c) { _t3[0] = a; _t3[1] = b; _t3[2] = c; return _t3; }

function spawnProj(g, a, sup) {
  const s = a.p.special, n = s.count || 1;
  for (let k = 0; k < n; k++) {
    let pr = null;
    for (let i = 0; i < g.proj.length; i++) if (!g.proj[i].on) { pr = g.proj[i]; break; }
    if (!pr) return;
    const ang = n > 1 ? (k - (n - 1) / 2) * (s.spread || 0) / 400 : 0;
    pr.on = true; pr.owner = a.side; pr.x = a.x + a.face * 40; pr.y = s.y;
    pr.vx = a.face * s.speed; pr.vy = ang * s.speed; pr.size = s.size * (sup ? 1.6 : 1);
    pr.shape = s.shape; pr.cls = a.p.cls; pr.dmg = s.dmg * (sup ? 2 : 1); pr.born = g.frame;
    pr.moveStart = a.moveStart; pr.ground = !!s.ground; pr.mv = sup ? MV.SUPER : MV.SPECIAL; pr.hold = 0;
  }
}

// --- collision (simple shapes only) ---
function hurtOverlap(b, cx, cy, hw, hh) {
  // rect vs fighter hurtbox
  return Math.abs(cx - b.x) < hw + CONFIG.BODY_W / 2 && Math.abs(cy - (b.y + CONFIG.BODY_H / 2)) < hh + CONFIG.BODY_H / 2;
}
function hurtCircle(b, cx, cy, r) {
  const qx = Math.max(b.x - CONFIG.BODY_W / 2, Math.min(cx, b.x + CONFIG.BODY_W / 2));
  const qy = Math.max(b.y, Math.min(cy, b.y + CONFIG.BODY_H));
  const dx = cx - qx, dy = cy - qy; return dx * dx + dy * dy < r * r;
}
function projHits(pr, b) {
  // triangles use their inscribed circle (half the size): the drawn shape is never smaller than the hitbox
  if (pr.shape === 'rect') return hurtOverlap(b, pr.x, pr.y + pr.size / 2, pr.size / 2, pr.size / 2);
  return hurtCircle(b, pr.x, pr.y, pr.shape === 'tri' ? pr.size * 0.5 : pr.size);
}

// melee hitbox of the current active move, written into _box: [cx, cy, halfW, halfH, isCircle]
const _box = [0, 0, 0, 0, 0];
function meleeBox(a) {
  if (a.mv === MV.LIGHT) {
    const L = CONFIG.LIGHT;
    _box[0] = a.x + a.face * (CONFIG.BODY_W / 2 + L.reach / 2); _box[1] = a.y + 70; _box[2] = L.reach / 2; _box[3] = 14; _box[4] = 0;
    return _box;
  }
  const s = a.p.special, k = a.mv === MV.SUPER ? 1.6 : 1;
  _box[0] = a.x + a.face * (CONFIG.BODY_W / 2 + s.reach * k / 2); _box[1] = a.y + s.y; _box[2] = s.reach * k / 2; _box[3] = s.h * k / 2;
  _box[4] = s.shape === 'circle' ? 1 : 0;
  return _box;
}

function applyHit(g, att, def, dmg, mv, x, isProj, start) {
  // returns true if the hit connected (blocked or not)
  if (def.st === ST.KO) return false;
  const back = (att.x < def.x) ? 1 : -1;
  if (def.mv === MV.DEFENCE && def.st === ST.MOVE && def.defOn) {
    const k = def.p.defence.kind;
    if (isProj && (k === 'reflect' || k === 'wall')) return false;
    if (k === 'armor') {
      dmg *= CONFIG.ARMOR; logHit(g, att, def, mv, dmg, false, isProj, start); def.hp -= dmg; paint(g, att.side, x, 1);
      if (def.hp <= 0) { def.hp = 0; def.st = ST.KO; g.over = true; g.winner = att.side; }
      return true;
    }
  }
  if (CONFIG.LUNGE_ARMOR_LIGHT && mv === MV.LIGHT && def.st === ST.MOVE && (def.mv === MV.SPECIAL || def.mv === MV.SUPER) && def.p.special.lunge && def.mf <= moveData(def)[0]) {
    logHit(g, att, def, mv, dmg, false, isProj, start); def.hp -= dmg; paint(g, att.side, x, 1);
    if (def.hp <= 0) { def.hp = 0; def.st = ST.KO; g.over = true; g.winner = att.side; }
    return true;
  }
  const blocked = def.blocking;
  const d = blocked ? dmg * CONFIG.CHIP : dmg;
  def.hp -= d;
  logHit(g, att, def, mv, d, blocked, isProj, start);
  def.st = blocked ? ST.BLOCKSTUN : ST.HITSTUN; def.stun = blocked ? CONFIG.BLOCKSTUN : CONFIG.HITSTUN;
  def.mv = MV.NONE; def.vx = back * CONFIG.KNOCK * (blocked ? 0.6 : 1);
  if (blocked && !isProj && (mv === MV.SPECIAL || mv === MV.SUPER) && att.st === ST.MOVE) {
    // melee specials are safe on block: the attacker recovers in SAFE_RECOVER frames
    const md = moveData(att), end = md[0] + md[1] + md[2], keep = att.p.special.blockRecover || CONFIG.SAFE_RECOVER;
    if (end - att.mf > keep) att.mf = end - keep;
  }
  // a multi-stab move paints for a block once (its first stab), so blocked stab strings do not fill the super meter
  const extraStab = !isProj && att.multiLeft > 1 && att.hitDone > 0;
  paint(g, att.side, x, blocked ? (extraStab ? 0 : CONFIG.PAINT_BLOCK) : CONFIG.PAINT_HIT);
  if (def.hp <= 0) { def.hp = 0; def.st = ST.KO; g.over = true; g.winner = att.side; }
  return true;
}

function logHit(g, att, def, mv, dmg, blocked, isProj, start) {
  if (g.onHit) g.onHit(g, att, def, mv, dmg, blocked, isProj, start);
}

function stepFighter(g, a, b, inp) {
  if (a.cd > 0) a.cd--;
  // a fighter in blockstun keeps its guard: the rest of a blocked string is blocked too
  a.blocking = a.st === ST.BLOCKSTUN;
  if (a.st === ST.KO) return;
  if (a.st === ST.HITSTUN || a.st === ST.BLOCKSTUN) {
    a.vx *= 0.85; if (--a.stun <= 0) { a.st = ST.IDLE; a.vx = 0; }
  } else if (a.st === ST.MOVE) {
    const md = moveData(a), su = md[0], ac = md[1], re = md[2];
    a.mf++;
    const activeNow = a.mf > su && a.mf <= su + ac;
    if ((a.mv === MV.SPECIAL || a.mv === MV.SUPER) && a.p.special.lunge && a.mf <= su) a.x += a.face * Math.min(a.p.special.lunge, CONFIG.LUNGE_MAX) / su;
    if (a.mv === MV.DEFENCE) a.defOn = activeNow;
    else if (activeNow) {
      const s = a.p.special;
      if ((a.mv === MV.SPECIAL || a.mv === MV.SUPER) && s.kind === 'proj') {
        if (a.mf === su + 1) spawnProj(g, a, a.mv === MV.SUPER);
      } else if (a.hitDone < a.multiLeft && (a.mv === MV.LIGHT || a.mf - su - 1 >= a.hitDone * 2)) {
        const bx = meleeBox(a);
        if (a.mv !== MV.LIGHT) cutProj(g, a, bx);
        const hit = bx[4] ? hurtCircle(b, bx[0], bx[1], Math.min(bx[2], bx[3])) : hurtOverlap(b, bx[0], bx[1], bx[2], bx[3]);
        if (hit) {
          const dmg = a.mv === MV.LIGHT ? CONFIG.LIGHT.dmg : s.dmg * (a.mv === MV.SUPER ? 2 : 1);
          if (applyHit(g, a, b, dmg, a.mv, b.x, false, a.moveStart)) a.hitDone++;
          if (a.mv === MV.LIGHT) a.hitDone = a.multiLeft;
        }
      }
    }
    if (a.mf >= su + ac + re) { a.st = ST.IDLE; a.mv = MV.NONE; a.defOn = false; }
  } else if (a.y === 0) {
    // grounded and idle: face the opponent, read input
    a.face = b.x >= a.x ? 1 : -1;
    const back = a.face === 1 ? inp.left : inp.right, fwd = a.face === 1 ? inp.right : inp.left;
    if (inp.sup && shareOf(g, a.side) >= CONFIG.SUPER_SHARE) {
      startMove(g, a, MV.SUPER); wipe(g, a.side);
    } else if (inp.special && a.cd === 0) startMove(g, a, MV.SPECIAL);
    else if (inp.defence) startMove(g, a, MV.DEFENCE);
    else if (inp.light) startMove(g, a, MV.LIGHT);
    else if (inp.up) { a.vy = CONFIG.JUMP_V; a.vx = (fwd ? 1 : back ? -1 : 0) * a.face * CONFIG.WALK; a.y = 0.01; }
    else {
      // proximity block (genre convention): holding back while an attack is coming holds ground instead of walking away
      const guard = back && threatNear(g, a, b);
      a.vx = guard ? 0 : (fwd ? 1 : back ? -0.7 : 0) * a.face * CONFIG.WALK * (a.p.special.kind === 'melee' ? CONFIG.MELEE_WALK : 1);
      a.blocking = back;
    }
  }
  // physics
  if (a.y > 0 || a.vy > 0) { a.vy -= CONFIG.GRAVITY * DT; a.y += a.vy * DT; if (a.y <= 0) { a.y = 0; a.vy = 0; a.vx = 0; } }
  a.x += a.vx * DT;
  clampX(a);
}
function threatNear(g, a, b) {
  if (b.st === ST.MOVE && b.mv !== MV.DEFENCE && Math.abs(b.x - a.x) < CONFIG.GUARD_R) return true;
  for (let i = 0; i < g.proj.length; i++) {
    const p = g.proj[i];
    if (p.on && p.owner !== a.side && Math.abs(p.x - a.x) < CONFIG.GUARD_R && (p.x - a.x) * p.vx < 0) return true;
  }
  return false;
}
function clampX(a) {
  const lo = CONFIG.WALL, hi = CONFIG.ARENA_W - CONFIG.WALL;
  if (a.x < lo) a.x = lo; if (a.x > hi) a.x = hi;
}

function sepClamp(a, b, ax0, bx0) {
  // camera-edge wall: whoever moved outward this step is held back; if both or neither, the excess is split
  if (!CONFIG.MAX_SEP) return;
  const gap = b.x - a.x, ex = Math.abs(gap) - CONFIG.MAX_SEP;
  if (ex <= 0) return;
  const s = gap > 0 ? 1 : -1, aOut = (a.x - ax0) * -s > 0, bOut = (b.x - bx0) * s > 0;
  if (aOut && !bOut) a.x += s * ex;
  else if (bOut && !aOut) b.x -= s * ex;
  else { a.x += s * ex / 2; b.x -= s * ex / 2; }
  clampX(a); clampX(b);
}

function cutProj(g, a, bx) {
  // a melee special's hitbox removes enemy projectiles it overlaps, unless their shape beats this painter's shape
  for (let i = 0; i < g.proj.length; i++) {
    const p = g.proj[i];
    if (!p.on || p.owner === a.side) continue;
    if (Math.abs(p.x - bx[0]) < bx[2] + p.size && Math.abs(p.y - bx[1]) < bx[3] + p.size && CONFIG.BEATS[p.cls] !== a.p.cls) p.on = false;
  }
}

function wipe(g, side) {
  let n = Math.round(CONFIG.TILES * CONFIG.SUPER_WIPE);
  for (let i = 0; i < CONFIG.TILES && n > 0; i++) if (g.tiles[i] === side) { g.tiles[i] = -1; n--; }
}

function stepProj(g) {
  const P = g.proj;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; if (!p.on) continue;
    if (p.hold > 0) { p.hold--; continue; }
    p.x += p.vx * DT; p.y += p.vy * DT;
    if (p.x < 0 || p.x > CONFIG.ARENA_W || p.y < -20 || p.y > 400) { p.on = false; continue; }
    const def = g.f[1 - p.owner], att = g.f[p.owner];
    // defence: reflect sends it back as the defender's; wall stops it
    if (def.mv === MV.DEFENCE && def.defOn && p.y < def.y + CONFIG.BODY_H + 30) {
      const k = def.p.defence.kind, dx = Math.abs(p.x - def.x);
      if (k === 'reflect' && dx < CONFIG.REFLECT_R) { p.owner = def.side; p.vx = -p.vx * CONFIG.REFLECT_SPEED; p.vy = -p.vy; p.moveStart = g.frame; p.hold = CONFIG.REFLECT_HOLD; p.mv = MV.DEFENCE; continue; }
      if (k === 'wall' && dx < 90) { p.on = false; continue; }
    }
    if (projHits(p, def)) {
      applyHit(g, att, def, p.dmg, p.mv, p.x, true, p.moveStart); p.on = false;
      // a volley (several shots from one press) lands once: its other shots fade on the first contact, so a fan is coverage, not a 3-hit combo
      for (let j = 0; j < P.length; j++) { const q = P[j]; if (q.on && q.owner === p.owner && q.moveStart === p.moveStart && q.mv === p.mv) q.on = false; }
      continue;
    }
    // clashes with the other side's projectiles: shape loop decides
    for (let j = i + 1; j < P.length; j++) {
      const q = P[j]; if (!q.on || q.owner === p.owner) continue;
      if (Math.abs(p.x - q.x) < (p.size + q.size) * 0.8 && Math.abs(p.y - q.y) < (p.size + q.size) * 0.8) {
        if (CONFIG.BEATS[p.cls] === q.cls) q.on = false;
        else if (CONFIG.BEATS[q.cls] === p.cls) p.on = false;
        else { p.on = false; q.on = false; }
        if (!p.on) break;
      }
    }
  }
}

function step(g, in0, in1) {
  if (g.over) return;
  g.frame++;
  const ax0 = g.f[0].x, bx0 = g.f[1].x;
  stepFighter(g, g.f[0], g.f[1], in0);
  stepFighter(g, g.f[1], g.f[0], in1);
  stepProj(g);
  // push fighters apart (no body damage: only attacks hurt)
  const a = g.f[0], b = g.f[1], gap = b.x - a.x, minGap = CONFIG.BODY_W;
  if (Math.abs(gap) < minGap && Math.abs(a.y - b.y) < CONFIG.BODY_H) {
    const push = (minGap - Math.abs(gap)) / 2 * (gap >= 0 ? 1 : -1);
    a.x -= push; b.x += push;
    clampX(a); clampX(b);
  }
  sepClamp(a, b, ax0, bx0);
  if (g.inv) g.inv(g);
  if (!g.over && g.frame >= CONFIG.ROUND_FRAMES) { g.over = true; g.winner = a.hp > b.hp ? 0 : b.hp > a.hp ? 1 : -1; }
}

const API = { CONFIG, PAINTERS, ST, MV, MOVE_NAMES, makeGame, resetRound, makeInput, step, shareOf, meleeBox, moveData, DT };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShapeSim = API;
})(this);
