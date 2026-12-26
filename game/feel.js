// Shape Up FEEL1 (2026-12-21, leo: "the fight feel lackluster", "it does not feel like a fighting game").
// View-only hit feedback: screen shake, a pooled paint splash in the attacker's art style, a jolt on the frozen defender,
// and a KO punch-in. Never feeds the sim (rollback stays exact). Fed by the sim's onHit hook (muted during rollback re-sims).
(function (root) {
'use strict';

// ===================== CONFIG =====================
const FEEL_CONFIG = {
  // master switch for all view effects below (off = the game draws as before)
  ON: true,
  // screen shake on/off
  SHAKE_ON: true,
  // screen shake peak in screen px per hit kind (blocked hits use block)
  SHAKE: { light: 3, special: 7, super: 12, air: 5, throw: 9, block: 2, multi: 2, wash: 3, ko: 16, heavy: 6, low: 2, sweep: 6 },
  // screen shake fade per second (exponential; higher = shorter)
  SHAKE_FADE: 14,
  // paint splash on/off
  SPLASH_ON: true,
  // splash pool size (fixed; the oldest piece is reused when full)
  POOL: 120,
  // splash pieces per hit kind
  BITS: { light: 7, special: 14, super: 24, air: 9, throw: 14, block: 4, multi: 4, wash: 8, ko: 34, heavy: 16, low: 6, sweep: 12 },
  // B1 (leo's recordings 12-22): size factor of the heavy and sweep burst (heavy about as tall as the fighter)
  BIG_HEAVY: 1.45,
  // low poke: a small flat splat ring at the foe's feet instead of a burst; its speed factor
  LOW_FLAT: 0.45,
  // the foe wears the paint: a mark of the attacker's colour stays on the body after a heavy, sweep, special or super (recordings keep it 3 s+)
  MARK_ON: true,
  // mark life in s, the last part fading; mark size in world px
  MARK_LIFE: 3.5, MARK_FADE: 1, MARK_SIZE: 13,
  // splash speed px/s (world) at its fastest, and gravity px/s^2
  SPEED: 340, GRAV: 700,
  // splash life in seconds (shortest, longest)
  LIFE_MIN: 0.28, LIFE_MAX: 0.6,
  // splash piece size in world px (smallest, largest); scaled up for strong hits
  SIZE_MIN: 3, SIZE_MAX: 9,
  // defender jolt during the sim's hitstop: px each way, flipped every 2 frames
  JOLT_ON: true,
  JOLT: 3,
  // KO: punch-in zoom factor on top of the camera, ease in seconds, and the white flash alpha and length in seconds
  KO_ON: true,
  KO_ZOOM: 1.14, KO_EASE: 0.35,
  KO_FLASH: 0.45, KO_FLASH_T: 0.12,
  // SF6-GUIDE (leo 2026-12-26 "refer to street figher"): a level 3 super leans the camera in on its painter: zoom, frames in, frames out after the freeze
  SUP_ZOOM: 1.16, SUP_IN: 9, SUP_OUT: 16,
  // KO1 (leo 2026-12-26): seconds the killing hit stands still, seconds the loser then takes to fall, share of the fall that still shows the hit pose
  KO_HOLD: 0.2, KO_FALL: 0.5, KO_HIT_TO: 0.36,
  // KO1: the loser flies this far away from the winner and this high (world px), and comes to rest at least this far from the arena's edge, so the body lies inside it
  KO_FLY: 70, KO_HOP: 26, KO_EDGE: 95,
  // KO1: a winner closer than this to where the loser comes to rest hops back that far while the loser falls (world px), and the hop's height
  KO_CLEAR: 128, KO_STEP: 16,
  // KO1: seconds after the KO when the winner's pose starts; when the camera opens again so both are seen, and how long that takes
  KO_WIN_AT: 0.95, KO_OUT_AT: 1.0, KO_OUT: 0.45,
  // KO1: world px kept free on each side of the loser, so the whole body stays in the picture
  KO_ROOM: 95,
  // KO1: fall speed of a winner who was in the air (world px/s)
  KO_LAND: 520,
  // hit flash (leo 2026-12-26 "Cut it to 2 or 3 frames"): seconds the victim is white, and the shortest time between two flashes in one combo
  FLASH_S: 0.05, FLASH_GAP: 0.13,
  // shadows (leo 2026-12-26 "Add one soft shadow each"): width and height on the floor (world px), width of a lying body, darkness, and the height at which it is down to SHADOW_MIN of its size
  SHADOW_ON: true, SHADOW_W: 96, SHADOW_H: 20, SHADOW_LYING: 1.5, SHADOW_A: 0.75, SHADOW_AIR: 170, SHADOW_MIN: 0.45, SHADOW_COL: '8,8,18',
  // splash colours per painter: bright picks from each artist's own palette (leo: effects brighter than the muted stages)
  PAL: {
    swirl: ['#ffe14d', '#fff6b8', '#4f8fff', '#9fd3ff', '#f7b733'],
    grid: ['#e8241c', '#ffd400', '#1f4fd8', '#ffffff', '#111111'],
    constellation: ['#ff5a2a', '#ffc93c', '#2e86de', '#1b1b1b', '#e84393'],
    mosaic: ['#ffd700', '#ffb627', '#fff1b8', '#3fa36b', '#e8e1c0'],
    wave: ['#2f6fd6', '#ffffff', '#cfe6ff', '#1a3d8f', '#f1ead0'],
    howl: ['#ff7a1a', '#ff3d1f', '#ffc24a', '#3d6bd6', '#ffe7a8'],
    dot: ['#ffd84a', '#ff6f61', '#4aa8ff', '#7ee07a', '#ffffff'],
  },
  // splash shape per painter: spiral strokes, grid bars, shards, gold tiles, wave curls, wavy bands, dots
  KIND: { swirl: 0, grid: 1, constellation: 2, mosaic: 3, wave: 4, howl: 5, dot: 6 },
};
// ===================== end CONFIG =====================

const K = FEEL_CONFIG;
const PIECES = [];
for (let i = 0; i < K.POOL; i++) PIECES.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1, s: 4, rot: 0, vr: 0, col: '#fff', kind: 0 });
// hit-kind names in sim MV order (0 none, 1 light, 2 special, 3 defence, 4 super, 5 air, 6 throw, 7 heavy, 8 low, 9 sweep, 10-14 rising, third and second specials, 15 and 16 the other supers)
const MVK = ['special', 'light', 'special', 'special', 'super', 'air', 'throw', 'heavy', 'low', 'sweep', 'special', 'special', 'special', 'special', 'special', 'super', 'super'];
// one paint mark per fighter (index = the side that wears it); fixed, never allocated in play
const MARKS = [0, 1].map(() => ({ on: false, t: 0, col: '#fff', kind: 0, dx: 0, oy: 62, rot: 0 }));
const F = { shake: 0, sx: 0, sy: 0, next: 0, koT: 0, koSeen: false, zoom: 1, flash: 0, S: null, g: null,
  // KO1 view of a knockout (the sim has stopped): where each side is drawn, which way the loser falls, share of the fall done, share of the camera's way back, room round the loser
  kx: [0, 0], ky: [0, 0], koX0: 0, koX1: 0, koY0: 0, koW0: 0, koW1: 0, koFace: 1, koFall: 0, koOut: 0, koRoom: K.KO_ROOM,
  // level 3 super: share of the camera's way in, and whose it is (-1 = both, or none yet)
  sup: 0, supI: -1, supT: 0,
  // seconds of white left per side, and until the next flash may start
  fl: [0, 0], flGap: [0, 0] };
let seed = 12345;
// cheap view-only random (no allocation; never used by the sim)
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

function kindOf(mv, blocked, multi, wash) {
  if (wash) return 'wash';
  if (blocked) return 'block';
  if (multi) return 'multi';
  return MVK[mv] || 'special';
}
function addShake(k) { const v = K.SHAKE[k]; if (K.SHAKE_ON && v > F.shake) F.shake = v; }
function burst(id, x, y, dir, k) {
  if (!K.SPLASH_ON) return;
  const flat = k === 'low';
  const n = K.BITS[k], pal = K.PAL[id] || K.PAL.swirl, kind = K.KIND[id] || 0, big = k === 'super' || k === 'ko' ? 1.6 : k === 'heavy' || k === 'sweep' ? K.BIG_HEAVY : k === 'special' || k === 'throw' ? 1.25 : 1;
  for (let i = 0; i < n; i++) {
    const p = PIECES[F.next]; F.next = (F.next + 1) % K.POOL;
    const a = flat ? rnd() * 6.283 : (rnd() - 0.5) * 2.4, sp = K.SPEED * (0.35 + 0.65 * rnd()) * (flat ? K.LOW_FLAT : big);
    p.on = true; p.x = x; p.y = y; p.vx = Math.cos(a) * sp * (flat ? 1 : dir); p.vy = flat ? 0 : Math.sin(a) * sp - 120;
    p.t = 0; p.life = K.LIFE_MIN + (K.LIFE_MAX - K.LIFE_MIN) * rnd(); p.s = (K.SIZE_MIN + (K.SIZE_MAX - K.SIZE_MIN) * rnd()) * big;
    p.rot = rnd() * 6.283; p.vr = (rnd() - 0.5) * 12; p.col = pal[i % pal.length]; p.kind = kind;
  }
}
// sim onHit hook: (g, att, def, mv, dmg, blocked, isProj, start). y is world height above the ground (sim units).
function onHit(g, att, def, mv, dmg, blocked, isProj, start) {
  if (!K.ON) return;
  // B2 Wash Guard: the defender's own paint takes the hit, so the splash is in the defender's colours
  const wash = def.st === F.S.ST.MOVE && def.mv === F.S.MV.DEFENCE && def.defOn;
  const k = kindOf(mv, blocked, !isProj && att.multiLeft > 1 && mv !== F.S.MV.LIGHT, wash);
  addShake(k);
  if (k !== 'wash' && k !== 'block' && F.flGap[def.side] <= 0) { F.fl[def.side] = K.FLASH_S; F.flGap[def.side] = K.FLASH_GAP; }
  const dir = att.x < def.x ? 1 : -1, low = k === 'low' || k === 'sweep';
  burst(k === 'wash' ? def.p.id : att.p.id, def.x - dir * 18, def.y + (low ? 6 : 62), dir, k);
  if (K.MARK_ON && (k === 'heavy' || k === 'sweep' || k === 'special' || k === 'super')) {
    const m = MARKS[def.side], pal = K.PAL[att.p.id] || K.PAL.swirl;
    m.on = true; m.t = 0; m.col = pal[0]; m.kind = K.KIND[att.p.id] || 0; m.dx = -dir * 10; m.oy = low ? 22 : 62; m.rot = rnd() * 6.283;
  }
}
function attach(g, S) {
  F.S = S; F.g = g; if (typeof document !== 'undefined') softPicture();
  const prev = g.onHit;
  g.onHit = prev ? function (a, b, c, d, e, f, h, i) { prev(a, b, c, d, e, f, h, i); onHit(a, b, c, d, e, f, h, i); } : onHit;
}
// new round or new match: clear everything this module owns
function reset() {
  for (let i = 0; i < K.POOL; i++) PIECES[i].on = false;
  MARKS[0].on = false; MARKS[1].on = false;
  F.shake = 0; F.sx = 0; F.sy = 0; F.koT = 0; F.koSeen = false; F.koFall = 0; F.koOut = 0; F.zoom = 1; F.flash = 0;
  F.sup = 0; F.supT = 0; F.supI = -1; F.fl[0] = F.fl[1] = 0; F.flGap[0] = F.flGap[1] = 0;
}
function smooth(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }
// the camera's way in and out of a level 3 super
function superView(g, dt) {
  const S = F.S, a = g && S.superStop(g.f[0]) > 0 && g.f[0].mv === S.MV.SUPER3, b = g && S.superStop(g.f[1]) > 0 && g.f[1].mv === S.MV.SUPER3;
  if (a || b) F.supI = a && b ? -1 : a ? 0 : 1;
  F.supT = a || b ? Math.min(1, F.supT + dt * 60 / K.SUP_IN) : Math.max(0, F.supT - dt * 60 / K.SUP_OUT);
  F.sup = smooth(F.supT); F.zoom = 1 + (K.SUP_ZOOM - 1) * F.sup;
}
// KO1: a knockout was seen; from here on both fighters are drawn from kx, ky (the sim stands still)
function koBegin(g) {
  const w = g.f[g.winner], l = g.f[1 - g.winner], dir = w.x < l.x || (w.x === l.x && w.face > 0) ? 1 : -1, wide = F.S.CONFIG.ARENA_W;
  F.koSeen = true; F.koT = 0; F.koFall = 0; F.koOut = 0; F.koFace = -dir;
  for (let i = 0; i < 2; i++) { F.kx[i] = g.f[i].x; F.ky[i] = g.f[i].y; }
  F.koX0 = l.x; F.koY0 = l.y; F.koX1 = Math.max(K.KO_EDGE, Math.min(wide - K.KO_EDGE, l.x + dir * K.KO_FLY));
  F.koW0 = w.x; F.koW1 = l.st === F.S.ST.KO && (F.koX1 - w.x) * dir < K.KO_CLEAR ? Math.max(30, Math.min(wide - 30, F.koX1 - dir * K.KO_CLEAR)) : w.x;
}
// KO1: the picture t seconds after the knockout (dt = time since the last one, for a winner who still has to land)
function koView(g, t, dt) {
  const li = 1 - g.winner, z = t / K.KO_EASE; F.koT = t;
  F.koOut = smooth((t - K.KO_OUT_AT) / K.KO_OUT);
  F.zoom = 1 + (K.KO_ZOOM - 1) * (z < 1 ? z * (2 - z) : 1) * (1 - F.koOut);
  if (t < K.KO_HOLD) return;
  if (F.ky[g.winner] > 0) F.ky[g.winner] = Math.max(0, F.ky[g.winner] - K.KO_LAND * dt);
  // a round lost on time has no fall: the loser just stands there
  if (g.f[li].st !== F.S.ST.KO) return;
  const u = Math.min(1, (t - K.KO_HOLD) / K.KO_FALL); F.koFall = u;
  if (F.koW1 !== F.koW0) { const w = g.winner; F.kx[w] = F.koW0 + (F.koW1 - F.koW0) * u * (2 - u); F.ky[w] = Math.max(F.ky[w], 4 * K.KO_STEP * u * (1 - u)); }
  // off the wall (towards the winner) the way back is quick, so the falling body never hangs outside the arena
  const v = 1 - u, way = (F.koX1 - F.koX0) * F.koFace > 0 ? 1 - v * v * v * v : u * (2 - u);
  F.kx[li] = F.koX0 + (F.koX1 - F.koX0) * way; F.ky[li] = Math.max(0, F.koY0 * (1 - u * u) + 4 * K.KO_HOP * u * (1 - u));
}
// once per drawn frame while the fight scene runs (not while paused)
function step(dt) {
  if (!K.ON) { F.sx = 0; F.sy = 0; F.zoom = 1; return; }
  const g = F.g;
  if (g && g.over && g.winner >= 0 && !F.koSeen && K.KO_ON) {
    koBegin(g); F.flash = K.KO_FLASH_T; addShake('ko');
    const w = g.f[g.winner], l = g.f[1 - g.winner];
    burst(w.p.id, l.x, l.y + 62, w.x < l.x ? 1 : -1, 'ko');
  }
  if (g && !g.over && F.koSeen) F.koSeen = false;
  if (F.koSeen) koView(g, F.koT + dt, dt); else superView(g, dt);
  for (let i = 0; i < 2; i++) { if (F.fl[i] > 0) F.fl[i] -= dt; if (F.flGap[i] > 0) F.flGap[i] -= dt; }
  if (F.flash > 0) F.flash -= dt;
  F.shake *= Math.exp(-K.SHAKE_FADE * dt); if (F.shake < 0.3) F.shake = 0;
  F.sx = F.shake ? (rnd() * 2 - 1) * F.shake : 0; F.sy = F.shake ? (rnd() * 2 - 1) * F.shake * 0.6 : 0;
  for (let i = 0; i < K.POOL; i++) {
    const p = PIECES[i]; if (!p.on) continue;
    p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
    p.vy += K.GRAV * dt; p.x += p.vx * dt; p.y -= p.vy * dt; p.rot += p.vr * dt;
    if (p.y < 0) { p.y = 0; p.vx *= 0.5; p.vy = 0; }
  }
  for (let i = 0; i < 2; i++) { const m = MARKS[i]; if (m.on) { m.t += dt; if (m.t >= K.MARK_LIFE) m.on = false; } }
}
// sprite offset for a fighter frozen by the sim's hitstop (only the one that got hit shakes)
function jolt(a) {
  if (!K.ON || !K.JOLT_ON || !a.hs || (a.st !== F.S.ST.HITSTUN && a.st !== F.S.ST.BLOCKSTUN && a.st !== F.S.ST.DOWN)) return 0;
  return (a.hs & 2) ? K.JOLT : -K.JOLT;
}
// one soft shadow on the floor (world space, before the fighters): smaller and paler the higher the fighter is, wider under a lying one
let soft = null;
function softPicture() {
  // painted once at load, by the processor (HITCH1: a gradient on the graphics chip costs a drawing program)
  soft = document.createElement('canvas'); soft.width = 128; soft.height = 32; const q = soft.getContext('2d', { willReadFrequently: true });
  q.scale(1, 0.25); const r = q.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(' + K.SHADOW_COL + ',1)'); r.addColorStop(0.55, 'rgba(' + K.SHADOW_COL + ',0.6)'); r.addColorStop(1, 'rgba(' + K.SHADOW_COL + ',0)');
  q.fillStyle = r; q.fillRect(0, 0, 128, 128);
}
function shadow(cx, x, y, ground, lying) {
  if (!K.ON || !K.SHADOW_ON || !soft) return;
  const u = Math.max(K.SHADOW_MIN, 1 - (1 - K.SHADOW_MIN) * y / K.SHADOW_AIR), w = K.SHADOW_W * u * (lying ? K.SHADOW_LYING : 1), h = K.SHADOW_H * u;
  cx.globalAlpha = K.SHADOW_A * u; cx.drawImage(soft, x - w / 2, ground - h * 0.45, w, h); cx.globalAlpha = 1;
}
// draw the splash in world space (call inside the fight transform). gy(y) maps sim height to world y.
function draw(cx, gy) {
  if (!K.ON) return;
  for (let i = 0; i < K.POOL; i++) {
    const p = PIECES[i]; if (!p.on) continue;
    const u = p.t / p.life, s = p.s * (1 - 0.5 * u), x = p.x, y = gy(p.y);
    cx.globalAlpha = 1 - u * u; cx.fillStyle = p.col; cx.strokeStyle = p.col;
    cx.save(); cx.translate(x, y); cx.rotate(p.rot);
    cx.beginPath();
    switch (p.kind) {
      case 0: cx.lineWidth = s * 0.5; cx.arc(0, 0, s * 1.3, 0, 4.2); cx.stroke(); break;
      case 1: cx.fillRect(-s * 1.6, -s * 0.35, s * 3.2, s * 0.7); break;
      case 2: cx.moveTo(s * 1.5, 0); cx.lineTo(-s * 0.7, -s * 0.8); cx.lineTo(-s * 0.7, s * 0.8); cx.closePath(); cx.fill(); break;
      case 3: cx.fillRect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4); break;
      case 4: cx.lineWidth = s * 0.45; cx.arc(s * 0.6, 0, s * 1.2, 1.6, 4.8); cx.stroke(); break;
      case 5: cx.lineWidth = s * 0.45; cx.moveTo(-s * 1.6, 0); cx.quadraticCurveTo(-s * 0.8, -s, 0, 0); cx.quadraticCurveTo(s * 0.8, s, s * 1.6, 0); cx.stroke(); break;
      default: cx.arc(0, 0, s * 0.6, 0, 6.283); cx.fill();
    }
    cx.restore();
  }
  // paint marks worn by the fighters (drawn over the sprites)
  const g = F.g;
  for (let i = 0; g && i < 2; i++) {
    // the mark sits on a standing body: a fallen loser wears none
    const m = MARKS[i]; if (!m.on || (F.koSeen && F.koFall > 0 && i !== g.winner)) continue;
    const a = g.f[i], mx = F.koSeen ? F.kx[i] : a.x, my = F.koSeen ? F.ky[i] : a.y, left = K.MARK_LIFE - m.t, s = K.MARK_SIZE;
    cx.globalAlpha = 0.85 * (left < K.MARK_FADE ? left / K.MARK_FADE : 1); cx.fillStyle = m.col; cx.strokeStyle = m.col;
    cx.save(); cx.translate(mx + m.dx, gy(my + m.oy)); cx.rotate(m.rot); cx.beginPath();
    switch (m.kind) {
      case 0: case 4: cx.lineWidth = s * 0.35; cx.arc(0, 0, s, 0, 4.4); cx.stroke(); break;
      case 1: cx.fillRect(-s, -s * 0.45, s * 2, s * 0.9); break;
      case 2: cx.moveTo(s * 1.1, 0); cx.lineTo(-s * 0.6, -s * 0.7); cx.lineTo(-s * 0.6, s * 0.7); cx.closePath(); cx.fill(); break;
      case 3: cx.fillRect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4); break;
      case 5: cx.lineWidth = s * 0.35; cx.moveTo(-s * 1.2, 0); cx.quadraticCurveTo(0, -s * 0.8, s * 1.2, 0); cx.stroke(); break;
      default: for (let d = 0; d < 5; d++) { cx.moveTo(s * 0.8 * Math.cos(d * 1.26) + s * 0.3, s * 0.8 * Math.sin(d * 1.26)); cx.arc(s * 0.8 * Math.cos(d * 1.26), s * 0.8 * Math.sin(d * 1.26), s * 0.3, 0, 6.283); } cx.fill();
    }
    cx.restore();
  }
  cx.globalAlpha = 1;
}
// KO white flash over the whole screen (call in screen space)
function drawFlash(cx) {
  if (!K.ON || F.flash <= 0) return;
  cx.globalAlpha = K.KO_FLASH * F.flash / K.KO_FLASH_T; cx.fillStyle = '#fff'; cx.fillRect(0, 0, 960, 540); cx.globalAlpha = 1;
}
function liveCount() { let n = 0; for (let i = 0; i < K.POOL; i++) if (PIECES[i].on) n++; return n; }

const API = { FEEL_CONFIG, F, MARKS, attach, reset, step, jolt, shadow, koBegin, koView, superView, draw, drawFlash, onHit, liveCount };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.FEEL = API;
})(this);
