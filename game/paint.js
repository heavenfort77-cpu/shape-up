// Shape Up PAINT1 (leo 2026-12-22: "each hit paints one new patch in the artist shape"; "slow and at different spot change to the winner color").
// The arena is kept as one combined picture per layer. A hit adds ONE patch at a new spot, in the attacker's own shape, palette and brushwork;
// a bigger hit paints a bigger patch, and once the arena is full the patches go over the other painter's. Read from the health values only:
// the sim is not touched and nothing is sent online. Per frame: at most STAMPS stamps, and the stage draws with the same calls as before.
(function (root) {
'use strict';
// ===================== PAINT CONFIG =====================
const PAINT_CONFIG = {
  // master switch (false = the arena keeps its own colours during the round)
  ON: true,
  // spots across and down the arena, and how far a spot sits off its cell centre (share of a cell)
  COLS: 8, ROWS: 4, JITTER: 0.25,
  // world y where the spots start: above it is only seen while jumping, so a patch there would be missed
  SPOT_Y0: 195,
  // largest patch in px on the desktop picture (phones use the stage's own scale), and the smallest as a share of it
  W: 640, H: 448, MIN: 0.36,
  // arena area painted by a hit that takes all the health (1 = exactly the arena; patches overlap, so more is needed to fill it)
  COVER: 1.7,
  // seconds a patch takes to spread, and in how many steps
  SPREAD_S: 1.5, GROW: 10,
  // spreading steps allowed per frame over all patches (the cost ceiling; one step = one of the two layers), and patches that can spread at once
  STAMPS: 1, POOL: 10,
  // sim frames between a hit and its paint (also hides online corrections)
  DELAY: 9,
  // one move = one patch: damage within this many sim frames of the last joins the same patch (dot rush, triangle volley)
  JOIN: 16,
  // brushwork strength above the fighters' heads, at head height and behind the fighters (lower so they stand out)
  BRUSH_SKY: 0.9, BRUSH_MID: 0.35, BRUSH_ZONE: 0.5,
  // thin outline round each shape, px at the prepared size, and its strength in the same three bands
  EDGE: 2.5, EDGE_SKY: 0.95, EDGE_MID: 0.7, EDGE_ZONE: 0.3,
  // how brushwork and outline mix in behind the fighters: dark stays dark there, so the fighters' light outlines keep standing out
  OP_ZONE: 'multiply', OPE_ZONE: 'overlay',
  // a patch lands within this many world px of the middle of the view (half the view is 264), so every hit is seen; the view stays inside CAM_MIN and CAM_MAX
  NEAR: 190, CAM_MIN: 264, CAM_MAX: 696,
  // the bands flow into each other over this many world px above MID_Y and ZONE_Y, in so many steps (a hard change cut every outline at a straight line)
  FADE: 30, FADE_N: 6,
  // world y of the straight line where each arena's near picture begins. The two pictures slide at different speeds, so a shape across that line was cut and
  // shifted there: paint thins out to nothing over SEAM_FADE world px on both sides of it, in SEAM_N steps
  SEAM: { swirl: 414, grid: 366, constellation: 372, mosaic: 400, wave: 380, howl: 402, dot: 372 }, SEAM_FADE: 26, SEAM_N: 10,
  // a spot stays at least this many world px above or below that line, so that a small patch is not lost in the fade; below only while it stays above SPOT_Y1
  SEAM_UP: 80, SEAM_DOWN: 52, SPOT_Y1: 446,
  // where the floor is too shallow for that, the lowest row of spots sits this many world px above the line with patches this much bigger, so they reach the floor too
  LOW_UP: 40, LOW_SIZE: 1.6,
  // world y where the middle band and the fighter zone start, and the arena's top and bottom
  MID_Y: 305, ZONE_Y: 335, Y0: 120, Y1: 480,
  // size of the prepared shape and brushwork pictures against the largest patch
  ART: 0.5,
};
// ===================== end PAINT CONFIG =====================
const K = PAINT_CONFIG, N = K.COLS * K.ROWS, M = K.POOL;
// spots in painting order (centre as a share of the layer) and who painted there last (-1 nobody), and how much bigger its patches are
const cxs = new Float32Array(N), cys = new Float32Array(N), own = new Int8Array(N), grow = new Float32Array(N).fill(1);
// patches still spreading: side, spot, steps left, seconds to the next step, which layer the step still owes (1 = near done, far next), size share, mirrored
const side = new Int8Array(M), spot = new Uint8Array(M), left = new Uint8Array(M), wait = new Float32Array(M), half = new Uint8Array(M), size = new Float32Array(M), mir = new Uint8Array(M);
// per attacker: the victim's health already painted, health last seen and since which sim frame, sim frame of the last paint, its patch, its damage
// (health is kept in full precision: rounded copies never equal a scaled damage value such as 87.6, and the paint would wait for ever)
const done = new Float64Array(2), seen = new Float64Array(2), since = new Int32Array(2), last = new Int32Array(2), cur = new Int8Array(2), dmg = new Float32Array(2);
const layer = [null, null], lctx = [null, null], ART = {};
let S = null, tmp = null, tctx = null, brushes = null, built = 0, next = 0, turn = 0, fresh = true, full0 = 0, stamps = 0, patches = 0, seam = 0;

// fixed random so every device paints the same shapes
let seed = 1; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

// new round, rematch, end of the loading rehearsal: the arena is clean again, with another order of spots
function reset(round) {
  for (let i = 0; i < N; i++) {
    const c = (i * 19 + (round | 0) * 7) % N, a = c * 2.4;
    cxs[i] = (c % K.COLS + 0.5 + Math.cos(a) * K.JITTER) / K.COLS; cys[i] = (K.SPOT_Y0 - K.Y0 + (((c / K.COLS) | 0) + 0.5 + Math.sin(a) * K.JITTER) / K.ROWS * (K.Y1 - K.SPOT_Y0)) / (K.Y1 - K.Y0);
  }
  own.fill(-1); left.fill(0); half.fill(0); built = 0; next = 0; turn = 0; fresh = true; patches = 0;
}

// ---------- each painter's shape (a strip of GROW steps, spreading the way that painter paints) and brushwork, made once on first use ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// painted by the processor: these one-time pictures would each make the graphics chip build drawing programs of their own first (laptop trace 2026-12-26)
const CPU_2D = { willReadFrequently: true };
function art(pid, fx) {
  if (ART[pid]) return ART[pid];
  return (ART[pid] = { brush: brush(pid, fx), mask: shape(pid), edge: null });
}
// the outline of every step, in the painter's brightest colour (Quadra: the black line)
function edge(m, pid, fx) {
  const c = canvas(m.width, m.height), k = c.getContext('2d', CPU_2D), lum = h => { const v = parseInt(h.slice(1), 16); return (v >> 16) * 0.3 + (v >> 8 & 255) * 0.59 + (v & 255) * 0.11; };
  let b = fx[1]; for (let i = 2; i < 4; i++) if (lum(fx[i]) > lum(b)) b = fx[i];
  // the rim just inside the shape = the shape minus itself moved a little to its four corners
  k.drawImage(m, 0, 0); k.globalCompositeOperation = 'destination-in'; for (let a = 0.7854; a < 6.28; a += 1.5708) k.drawImage(m, Math.cos(a) * K.EDGE * 1.3, Math.sin(a) * K.EDGE * 1.3);
  k.globalCompositeOperation = 'source-out'; k.drawImage(m, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = pid === 'grid' ? fx[0] : b; k.fillRect(0, 0, m.width, m.height);
  // many small pieces already show their shape: a half-strength line is enough
  if (pid === 'dot' || pid === 'mosaic') { k.globalCompositeOperation = 'destination-in'; k.fillStyle = 'rgba(0,0,0,0.45)'; k.fillRect(0, 0, m.width, m.height); }
  return c;
}
function shape(pid) {
  const w = Math.round(K.W * K.ART), h = Math.round(K.H * K.ART), G = K.GROW, m = canvas(w * G, h), k = m.getContext('2d', CPU_2D);
  k.fillStyle = k.strokeStyle = '#fff'; k.lineCap = k.lineJoin = 'round';
  for (let s = 0; s < G; s++) {
    const t = (s + 1) / G; seed = 7; const R = (a, z) => a + (z - a) * rnd();
    k.save(); k.beginPath(); k.rect(s * w, 0, w, h); k.clip(); k.translate(s * w + w / 2, h / 2); k.scale(w / 320, h / 224);
    if (pid === 'grid') {
      // Quadra: one plain upright rectangle, pulled out from the left with a straight edge
      k.fillRect(-150, -100, 300 * t, 200);
    } else if (pid === 'constellation') {
      // Vektor: three sharp triangles, one after another, each growing from its middle
      const T = [-62, 18, 104, 0.2, 78, -34, 84, 1.3, 66, 66, 56, 2.5];
      for (let i = 0; i < 3; i++) { const z = Math.min(1, t * 3 - i); if (z <= 0) continue; k.beginPath(); for (let q = 0; q < 3; q++) k.lineTo(T[i * 4] + Math.cos(T[i * 4 + 3] + q * 2.094) * T[i * 4 + 2] * z, T[i * 4 + 1] + Math.sin(T[i * 4 + 3] + q * 2.094) * T[i * 4 + 2] * z); k.fill(); }
    } else if (pid === 'mosaic') {
      // Gilda: square tiles laid one by one from the middle, with thin gaps
      for (let y = -4; y <= 4; y++) for (let x = -6; x <= 6; x++) { const r = Math.hypot(x / 6.4, y / 4.4) + rnd() * 0.22; if (r <= t * 1.02) k.fillRect(x * 23 - 10.5, y * 23 - 10.5, 21, 21); }
    } else if (pid === 'wave') {
      // Namiko: one great wave: the body swells up from the left, the crest hooks over, foam claws at the lip
      const n = 26, A = u => Math.PI * (1.08 + 1.02 * u), V = u => 1 - 0.86 * u * u; k.beginPath();
      // outer line up and over, then back along the hollow; the crest thins toward its tip, and the first foam ball sits on that tip and rounds it off
      for (let q = 0; q <= n; q++) { const u = q / n; k.lineTo(8 + Math.cos(A(u)) * (150 - 34 * u), 34 + Math.sin(A(u)) * (138 - 22 * u)); }
      for (let q = n; q >= 0; q--) { const u = q / n; k.lineTo(8 + Math.cos(A(u)) * ((150 - 34 * u) - 92 * V(u)), 34 + Math.sin(A(u)) * ((138 - 22 * u) - 70 * V(u))); }
      // the foot runs out to a thin tip and comes back in one round belly: a flat base with a straight side read as a cut-off picture (laptop test 2026-12-30)
      k.quadraticCurveTo(-20, 92, 152, 90); k.bezierCurveTo(36.4, 116, -166, 128, 8 + Math.cos(A(0)) * 150, 34 + Math.sin(A(0)) * 138); k.closePath(); k.fill();
      for (let i = 0; i < 9; i++) { const u = 1 - i * 0.052, m = i ? 1 : 0.5; k.beginPath(); k.arc(6 + Math.cos(A(u)) * (150 - 34 * u - 92 * V(u) * m), 38 + Math.sin(A(u)) * (138 - 22 * u - 70 * V(u) * m), 12 - i * 0.7, 0, 6.2832); k.fill(); }
      // it spreads as a round brush would paint it: from the root along the crest and along the foot at once, so both ends are round in every step
      if (t < 1) {
        k.globalCompositeOperation = 'destination-in'; k.beginPath(); const ball = (x, y, r) => { k.moveTo(x + r, y); k.arc(x, y, r, 0, 6.2832); };
        // a little wider than the wave behind the end, exactly as wide at the end; the foot's end runs out to a tip, like the finished foot
        for (let u = 0; u <= t; u += 0.01) ball(8 + Math.cos(A(u)) * (150 - 34 * u - 46 * V(u)), 34 + Math.sin(A(u)) * (138 - 22 * u - 35 * V(u)), (Math.abs(Math.cos(A(u))) * 11 + 35) * V(u) + 16 * Math.min(1, (t - u) * 5));
        const x0 = 8 + Math.cos(A(0)) * 58, y0 = 34 + Math.sin(A(0)) * 68, x1 = 8 + Math.cos(A(0)) * 150, y1 = 34 + Math.sin(A(0)) * 138;
        for (let u = 0; u <= t; u += 0.01) {
          const q = 1 - u, ax = q * q * x0 - 40 * q * u + 152 * u * u, ay = q * q * y0 + 184 * q * u + 90 * u * u, bx = q * q * q * x1 - 498 * q * q * u + 109.2 * q * u * u + 152 * u * u * u, by = q * q * q * y1 + 384 * q * q * u + 348 * q * u * u + 90 * u * u * u;
          ball((ax + bx) / 2, (ay + by) / 2, Math.hypot(ax - bx, ay - by) / 2 * Math.sqrt(1 - Math.pow(u / t, 3)) + 12 * Math.min(1, (1 - u / t) * 1.5));
        }
        k.fill();
      }
    } else if (pid === 'howl') {
      // Wail: a wavy band of long strokes running across
      k.lineWidth = 27; for (let j = -2; j <= 2; j++) { const x1 = -142 + 284 * Math.min(1, t * 1.25 - Math.abs(j) * 0.1); k.beginPath(); for (let x = -142 + Math.abs(j) * 12; x <= x1 - Math.abs(j) * 6; x += 6) k.lineTo(x, j * 23 + Math.sin(x / 33) * 32); k.stroke(); }
    } else if (pid === 'dot') {
      // Pointelle: a round cluster of single dots, tight in the middle and loose at the rim
      for (let i = 0; i < 430; i++) { const a = i * 2.39996, r = Math.sqrt(i / 430), z = R(5.2, 8.6) * (1.25 - r * 0.55); if (r + rnd() * 0.16 > t * 1.1) continue; k.beginPath(); k.arc(Math.cos(a) * r * 148, Math.sin(a) * r * 102, z, 0, 6.2832); k.fill(); }
    } else {
      // Nocturne: a swirl, one thick stroke winding outward
      k.lineWidth = 38; k.beginPath(); for (let a = 0; a <= t * 15; a += 0.1) k.lineTo(Math.cos(a) * a * 8.6, Math.sin(a) * a * 6); k.stroke();
    }
    k.restore();
  }
  return m;
}
function brush(pid, fx) {
  seed = 7; const w = K.W * K.ART, h = K.H * K.ART, b = canvas(w, h), c = b.getContext('2d', CPU_2D), R = (a, z) => a + (z - a) * rnd(), pick = () => fx[1 + ((rnd() * 3) | 0)];
  c.lineCap = 'round';
  if (pid === 'grid') {
    for (let y = 0; y < h; y += 54) for (let x = 0; x < w; x += 76) { c.fillStyle = rnd() < 0.4 ? '#f2f0e8' : pick(); c.fillRect(x, y, 76, 54); }
    c.fillStyle = fx[0]; for (let x = 0; x < w; x += 76) c.fillRect(x, 0, 7, h); for (let y = 0; y < h; y += 54) c.fillRect(0, y, w, 7);
  } else if (pid === 'constellation') {
    for (let i = 0; i < 34; i++) { const x = R(0, w), y = R(0, h), r = R(12, 38); c.fillStyle = c.strokeStyle = pick(); c.lineWidth = 4; c.beginPath(); if (i % 3 === 0) { c.arc(x, y, r * 0.7, 0, 6.2832); c.stroke(); } else if (i % 3 === 1) { c.moveTo(x + r, y); c.lineTo(x - r * 0.6, y - r); c.lineTo(x - r * 0.6, y + r); c.fill(); } else { c.moveTo(x - r * 2, y + r); c.lineTo(x + r * 2, y - r); c.stroke(); } }
  } else if (pid === 'mosaic') {
    for (let y = 0; y < h; y += 15) for (let x = -(y / 15 % 2) * 8; x < w; x += 17) { c.fillStyle = pick(); c.fillRect(x + 1, y + 1, 14, 12); }
    c.strokeStyle = fx[0]; c.lineWidth = 5; for (let i = 0; i < 5; i++) { const x = R(40, w - 40), y = R(40, h - 40); c.beginPath(); for (let t = 0; t < 40; t++) c.lineTo(x + Math.cos(t * 0.4) * t * 0.7, y + Math.sin(t * 0.4) * t * 0.7); c.stroke(); }
  } else if (pid === 'wave') {
    c.lineWidth = 6; for (let y = h + 20, j = 0; y > -30; y -= 26, j++) for (let x = (j % 2) * 34 - 34; x < w + 34; x += 68) { for (let r = 32; r > 6; r -= 11) { c.strokeStyle = fx[r > 30 ? 2 : r > 18 ? 3 : 1]; c.beginPath(); c.arc(x, y, r, 3.1416, 6.2832); c.stroke(); } }
  } else if (pid === 'howl') {
    c.lineWidth = 15; for (let y = -20, j = 0; y < h + 30; y += 15, j++) { c.strokeStyle = fx[1 + j % 3]; c.beginPath(); for (let x = -10; x <= w + 10; x += 10) c.lineTo(x, y + Math.sin(x / 38 + j * 0.25) * 16); c.stroke(); }
  } else if (pid === 'dot') {
    for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 10) { c.fillStyle = pick(); c.beginPath(); c.arc(x + R(-2, 2), y + R(-2, 2), 4.4, 0, 6.2832); c.fill(); }
  } else {
    // swirl: short thick dashes turning round two whorls
    c.lineWidth = 9; for (let i = 0; i < 230; i++) { const g = i & 1, x0 = w * (g ? 0.7 : 0.28), y0 = h * (g ? 0.62 : 0.4), r = R(8, w * 0.5), a = R(0, 6.2832); c.strokeStyle = pick(); c.beginPath(); c.arc(x0, y0, r, a, a + 34 / (r + 12)); c.stroke(); }
  }
  return b;
}

// STG = the page's stage state, fxOf(side) = that painter's [ink, colour 1, 2, 3]
function init(STG, fxOf) { S = STG; brushes = fxOf; reset(0); }
// spots too near the line move to the side they are on
function offSeam() {
  for (let i = 0; i < N; i++) {
    const y = K.Y0 + cys[i] * (K.Y1 - K.Y0), low = seam + K.SEAM_DOWN, deep = low <= K.SPOT_Y1, floor = !deep && y > seam + K.SEAM_FADE * 0.5;
    grow[i] = floor ? K.LOW_SIZE : 1;
    cys[i] = ((floor ? seam - K.LOW_UP : y > seam && deep ? Math.max(y, low) : Math.min(y, seam - K.SEAM_UP)) - K.Y0) / (K.Y1 - K.Y0);
  }
}
// building steps, one per call: the two combined layers, then each painter's brushwork. true when all are ready
function build() {
  if (built < 2) {
    if (!built) { seam = K.SEAM[S.id.split('_')[0]]; offSeam(); }
    const im = built ? S.near : S.far; let c = layer[built];
    if (!c) { c = layer[built] = canvas(im.width, im.height); lctx[built] = c.getContext('2d'); }
    if (c.width !== im.width || c.height !== im.height) { c.width = im.width; c.height = im.height; }
    const q = lctx[built]; q.globalCompositeOperation = 'copy'; q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-over';
    // as large as the largest patch on these layers (LOOK1: double-size layers)
    const m = Math.max(1, S.sc); if (!tmp) { tmp = canvas(K.W * m, K.H * m); tctx = tmp.getContext('2d'); } else if (tmp.width !== K.W * m) { tmp.width = K.W * m; tmp.height = K.H * m; }
  } else { const o = (built - 2) >> 1, id = S.pid[o], A = art(id, brushes(o)); if (built & 1 && !A.edge) A.edge = edge(A.mask, id, brushes(o)); }
  return ++built >= 6;
}
// one spreading step of patch i on one layer (L 1 = near, 0 = far): the clean layer, the painter's hue (light and dark kept), the brushwork, cut to the painter's shape
function stamp(i, L) {
  const o = side[i], sc = S.sc * size[i], w = Math.round(K.W * sc), h = Math.round(K.H * sc), A = ART[S.pid[o]], mw = A.mask.width / K.GROW, q = tctx, n = spot[i];
  // both layers are painted so that the shape lines up when the camera is in the middle
  const im = L ? S.near : S.far, f = S.winC[o * 2 + L], x = Math.round(im.width / 2 + (cxs[n] - 0.5) * S.near.width - w / 2), y = Math.round(cys[n] * im.height - h / 2), py = im.height / (K.Y1 - K.Y0);
  q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, h); q.drawImage(im, -x, -y);
  q.globalCompositeOperation = 'color'; q.drawImage(f, -x, -y, im.width, im.height);
  q.globalCompositeOperation = 'overlay';
  // the brushwork in three bands, quieter behind the fighters
  const y1 = (K.MID_Y - K.Y0) * py - y, y2 = (K.ZONE_Y - K.Y0) * py - y, fd = K.FADE * py;
  if (mir[i]) q.setTransform(-1, 0, 0, 1, w, 0);
  const bw = A.brush.width; bands(A.brush, 0, bw, y1, y2, fd, w, h, K.BRUSH_SKY, K.BRUSH_MID, K.BRUSH_ZONE, K.OP_ZONE);
  // the outline, mixed into the paint, then everything cut to the shape
  const ex = (K.GROW - 1 - left[i]) * mw; q.globalCompositeOperation = 'source-over'; bands(A.edge, ex, mw, y1, y2, fd, w, h, K.EDGE_SKY, K.EDGE_MID, K.EDGE_ZONE, K.OPE_ZONE);
  q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(A.mask, ex, 0, mw, A.mask.height, 0, 0, w, h);
  q.setTransform(1, 0, 0, 1, 0, 0);
  if (L) q.drawImage(im, -x, -y);
  // the clean arena comes back toward the line where the near picture begins
  const ys = (seam - K.Y0) * py - y, st = K.SEAM_FADE * py / K.SEAM_N; q.globalCompositeOperation = 'source-atop';
  for (let s = -K.SEAM_N; s < K.SEAM_N; s++) clean(im, x, y, ys + s * st, ys + (s + 1) * st, w, h, 1 - Math.abs(s + 0.5) / K.SEAM_N);
  lctx[L].drawImage(tmp, 0, 0, w, h, x, y, w, h);
  stamps++;
}
// the three bands: above y1 - fd, at y1 and from y2 down at full strength of their own, a slope of FADE_N steps in between; op = how the lowest one mixes in
function bands(b, bx, bw, y1, y2, fd, w, h, sky, mid, zone, op) {
  const n = K.FADE_N, a = y1 - fd, c = Math.max(y1, y2 - fd);
  band(b, bx, bw, 0, a, w, h, sky); for (let s = 0; s < n; s++) band(b, bx, bw, a + (y1 - a) * s / n, a + (y1 - a) * (s + 1) / n, w, h, sky + (mid - sky) * (s + 0.5) / n);
  band(b, bx, bw, y1, c, w, h, mid); for (let s = 0; s < n; s++) band(b, bx, bw, c + (y2 - c) * s / n, c + (y2 - c) * (s + 1) / n, w, h, mid * (1 - (s + 0.5) / n));
  tctx.globalCompositeOperation = op; for (let s = 0; s < n; s++) band(b, bx, bw, c + (y2 - c) * s / n, c + (y2 - c) * (s + 1) / n, w, h, zone * (s + 0.5) / n);
  band(b, bx, bw, y2, h, w, h, zone);
}
function band(b, bx, bw, y0, y1, w, h, a) { y0 = Math.min(h, Math.max(0, Math.round(y0))); y1 = Math.min(h, Math.max(0, Math.round(y1))); if (y1 - y0 < 1) return; tctx.globalAlpha = a; tctx.drawImage(b, bx, y0 / h * b.height, bw, (y1 - y0) / h * b.height, 0, y0, w, y1 - y0); }
function clean(im, x, y, y0, y1, w, h, a) { y0 = Math.min(h, Math.max(0, Math.round(y0))); y1 = Math.min(h, Math.max(0, Math.round(y1))); if (y1 - y0 < 1) return; tctx.globalAlpha = a; tctx.drawImage(im, x, y + y0, w, y1 - y0, 0, y0, w, y1 - y0); }
// size share of a patch for d = damage as a share of full health
function share(d) { return Math.min(1, Math.max(K.MIN, Math.sqrt(d * K.COVER * S.near.width * S.near.height / (K.W * K.H * S.sc * S.sc)))); }
// the next spot for this painter that is on screen (vx = middle of the view): one nobody painted, else one the other painter holds, else simply the next
function pickSpot(o, vx) {
  const c = vx / 960, r = K.NEAR / 960;
  for (let w = 0; w < 3; w++) for (let j = 0; j < N; j++) { const n = (turn + j) % N; if (Math.abs(cxs[n] - c) < r && (w === 2 || own[n] === (w ? 1 - o : -1))) { turn = (n + 1) % N; return n; } }
  const n = turn; turn = (turn + 1) % N; return n;
}
// spots under the patch now belong to its painter
function claim(i) {
  const z = size[i] * S.sc, rx = K.W * z / S.near.width * 0.36, ry = K.H * z / S.near.height * 0.36, n = spot[i];
  own[n] = side[i]; for (let j = 0; j < N; j++) if (Math.abs(cxs[j] - cxs[n]) < rx && Math.abs(cys[j] - cys[n]) < ry) own[j] = side[i];
}
function hit(o, d, f, vx) {
  // the same move is still landing: its patch gets bigger, no second patch
  if (f - last[o] <= K.JOIN && cur[o] >= 0 && left[cur[o]] > 0) { dmg[o] += d; size[cur[o]] = Math.min(1, share(dmg[o]) * grow[spot[cur[o]]]); claim(cur[o]); last[o] = f; return; }
  let i = 0; for (let j = 0; j < M; j++) { if (!left[j] && !half[j]) { i = j; break; } if (left[j] < left[i]) i = j; }
  // every slot busy (more hits than can spread): finish the most finished one now
  if (left[i] || half[i]) { left[i] = 0; half[i] = 0; stamp(i, 1); stamp(i, 0); }
  side[i] = o; left[i] = K.GROW; wait[i] = 0; dmg[o] = d; spot[i] = pickSpot(o, vx); size[i] = Math.min(1, share(d) * grow[spot[i]]); mir[i] = spot[i] & 1; cur[o] = i; last[o] = f; claim(i); patches++;
}
// once per drawn frame of a fight (not while paused). hp0, hp1 = health left, full = full health, f = sim frame, x0, x1 = where they stand. dt 0 = the loading card's rehearsal: no waiting
function step(dt, hp0, hp1, full, f, x0, x1) {
  if (!K.ON || !S || S.ready < 4 || S.winBuilt < 4) return;
  if (fresh) { fresh = false; full0 = full; done[0] = seen[0] = hp1; done[1] = seen[1] = hp0; since.fill(f); last.fill(-9999); cur.fill(-1); }
  if (built < 6) { build(); return; }
  for (let o = 0; o < 2; o++) {
    const v = o ? hp0 : hp1;
    if (v !== seen[o]) { seen[o] = v; since[o] = f; }
    // health back up (training refill): nothing to paint, count from here
    if (v > done[o]) done[o] = v;
    // a multi-hit move keeps its first patch waiting DELAY frames only from the first hit that is still there
    if (v < done[o] && (f - since[o] >= K.DELAY || f - last[o] <= K.JOIN || dt === 0)) { const d = (done[o] - v) / full; done[o] = v; hit(o, d, f, Math.min(K.CAM_MAX, Math.max(K.CAM_MIN, (x0 + x1) / 2))); }
  }
  const every = K.SPREAD_S / K.GROW; let n = K.STAMPS;
  for (let i = 0; i < M; i++) if (left[i] && wait[i] > 0) wait[i] -= dt || 1;
  // the far layer follows the near one a frame later, so no frame paints both
  for (let i = 0; i < M && n > 0; i++) if (half[i]) { half[i] = 0; stamp(i, 0); n--; }
  for (let j = 0; j < M && n > 0; j++) { const i = next; next = (next + 1) % M; if (!left[i] || wait[i] > 0) continue; left[i]--; wait[i] = every; half[i] = 1; stamp(i, 1); n--; }
}
// what the stage draws: the combined picture once it exists, else the plain layer
function far() { return K.ON && built > 1 ? layer[0] : S.far; }
function near() { return K.ON && built > 1 ? layer[1] : S.near; }
// graphics memory lost: build everything again; the arena starts clean and the next hits paint it
function lost() { for (const k in ART) delete ART[k]; reset(0); }

const API = { PAINT_CONFIG, init, reset, step, far, near, lost, own, left, size, side, spot, shape, seam: () => seam, stamps: () => stamps, patches: () => patches,
  // for the checks: health points of damage already turned into paint by attacker o
  spent: o => full0 - done[o], ready: () => built >= 6 };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PAINT = API;
})(this);
