// FXART: attack shapes painted in Pigment Studio (leo 2026-12-26). Pictures are made ahead (fixes/fx-art/tools), loaded when a fight is picked,
// and only drawn with drawImage. Each call returns true when it drew, false when the picture is not there (the flat shape in index.html then draws).
(function (root) {
  'use strict';
  const FXART_CONFIG = {
    // master switch
    ON: true,
    // game frames each painted picture stays on screen
    HOLD: 7,
    // phones (small sprites) use the half-size pictures below this window width in px
    SMALL_BELOW: 900,
    // folder of the pictures
    DIR: 'fx/',
    // Great Wave: pictures in the loop, files (desktop, phone), picture size, px per game unit, foot centre x and floor y in the picture (desktop px),
    // the foam strip at the foot (last file in each list, FH px high, its top FY px down the picture), the size it was painted for, the shot's full size and height over the floor in game units (same as sim.js sup.size and sup.y: change both together; leo 2026-12-26: supers take less space)
    WAVE: { FILES: ['wave_super0_bb33960e.webp', 'wave_super1_d9263a65.webp', 'wave_super2_6effa8ab.webp', 'wave_super3_7308b3fc.webp', 'wave_superfoot_0856457d.webp'], SMALL: ['wave_super0s_34717e73.webp', 'wave_super1s_dc4843d6.webp', 'wave_super2s_6980a4af.webp', 'wave_super3s_bfb9e90b.webp', 'wave_superfoots_0492f28f.webp'], W: 1024, H: 832, U: 2.8, OX: 488, OY: 776, FY: 672, FH: 160, PAINTED: 140, SIZE: 65, Y: 70 },
    // the painted warning is a sketch in thin lines: how solid it is drawn
    TELL_ALPHA: 0.95,
    // turns per game frame (radians) of the round pictures; the others stand still
    SPIN: { swirl_disc: 0.2, swirl_ring: 0.12, constellation_ring: 0.09, constellation_orb: 0.05 },
    // walls in front of the fighter: middle of the wall in front of the body, width, height as a share of the defence radius
    WALL: { grid: [56, 44, 1.5], wave: [44, 66, 1.6], howl: [36, 60, 1.4] },
    // Gilda's tile screen: [width, height] behind her body on her defence, and in front of her on a grab
    SCREEN: [92, 122], GRAB: [56, 110],
    // sim move number of the defence (S.MV.DEFENCE)
    DEFENCE: 3,
    // new moves with their own picture: painter -> sim move number -> picture name
    MOVES: { swirl: {}, grid: {}, constellation: {}, mosaic: {}, wave: {}, howl: {}, dot: {} },
    // sheets per painter: [desktop files, phone files] (written by tools/finish_attacks.py)
    // SHEETS
    SHEETS: {},
    // every picture: painted for a hit shape of w x h game units; p = painted 1, painted 2, warning: sheet, x, y, w, h in the sheet (desktop px), then left, top, width, height in game units from the middle (same tool)
    // PIC
    PIC: {},
  };
  const CF = FXART_CONFIG, W = CF.WAVE, P = CF.PIC, LOOP = 4;
  // one slot per painter: pictures in hand (sheets first, then the Great Wave's), how many are decoded, how many are needed, 1 or 0.5 for the phone files
  const ART = { swirl: slot(), grid: slot(), constellation: slot(), mosaic: slot(), wave: slot(), howl: slot(), dot: slot() }, IDS = Object.keys(ART);
  function slot() { return { on: false, im: [], n: 0, need: 0, half: 1, super0: 0 }; }
  function load(A, name, k, warm, again) {
    const im = new Image(), L = A.im;
    im.onload = () => { const ok = () => { if (A.im !== L) return; L[k] = im; A.n++; if (warm) warm(im); }; im.decode().then(ok, ok); };
    im.onerror = () => { if (A.im !== L) return; if (again) load(A, name, k, warm, false); else { A.on = false; A.need = 0; } };
    im.src = CF.DIR + name;
  }
  // called when a fight is picked: loads the two painters' pictures, lets go of the others'
  function want(a, b, warm) {
    const small = innerWidth < CF.SMALL_BELOW ? 1 : 0;
    for (const id of IDS) {
      const A = ART[id], need = CF.ON && (id === a || id === b), S = CF.SHEETS[id];
      if (need && !A.on && S) {
        const L = S[small].concat(id === 'wave' ? (small ? W.SMALL : W.FILES) : []);
        A.on = true; A.im = []; A.n = 0; A.need = L.length; A.half = small ? 0.5 : 1; A.super0 = S[small].length;
        for (let k = 0; k < L.length; k++) load(A, L[k], k, warm, true);
      } else if (!need && A.im.length + A.need) { A.on = false; A.im = []; A.n = 0; A.need = 0; }
    }
  }
  const has = A => A !== undefined && A.need > 0 && A.n === A.need;
  function ready() { for (let i = 0; i < IDS.length; i++) { const A = ART[IDS[i]]; if (A.on && A.n < A.need) return false; } return true; }
  // the wave runs along the floor. flying = whole picture; wind-up = the crest climbs out of the floor behind its foam as size grows to full
  function greatWave(cx, x, y, s, f, on, t) {
    const A = ART.wave, half = A.half, im = A.im[A.super0 + Math.floor(t / CF.HOLD) % LOOP], up = on ? 1 : Math.min(1, s / W.SIZE), k = W.SIZE / (W.PAINTED * W.U), floor = y + W.Y, w = W.W * k;
    cx.scale(f, 1); const x0 = f * x - W.OX * k;
    if (up >= 1) cx.drawImage(im, x0, floor - W.OY * k, w, W.H * k);
    else {
      const h = W.OY * up;
      cx.drawImage(im, 0, 0, W.W * half, h * half, x0, floor - h * k, w, h * k);
      cx.drawImage(A.im[A.super0 + LOOP], x0, floor - (W.OY - W.FY) * k, w, W.FH * k);
    }
    cx.scale(f, 1); return true;
  }
  // one picture over a hit shape: middle (x, y), size w x h, facing f; on = painted, else the warning sketch; spin = turned by this angle
  function put(cx, A, e, x, y, w, h, f, on, t, spin, solid) {
    const p = e.p[on ? Math.floor(t / CF.HOLD) & 1 : 2], q = A.half, sx = w / e.w * f, sy = h / e.h, al = cx.globalAlpha;
    cx.globalAlpha = on ? solid : CF.TELL_ALPHA;
    cx.translate(x, y); if (spin) cx.rotate(spin); cx.scale(sx, sy);
    cx.drawImage(A.im[p[0]], p[1] * q, p[2] * q, p[3] * q, p[4] * q, p[5], p[6], p[7], p[8]);
    cx.scale(1 / sx, 1 / sy); if (spin) cx.rotate(-spin); cx.translate(-x, -y);
    cx.globalAlpha = al; return true;
  }
  const disc = (cx, A, e, rate, x, y, r, f, on, t) => put(cx, A, e, x, y, 2 * r, 2 * r, f, on, t, rate * t * f, 1);
  const flat = (cx, A, e, x, y, hw, hh, f, on, t) => put(cx, A, e, x, y, 2 * hw, 2 * hh, f, on, t, 0, 1);
  // melee: the same middle and half sizes as the hit shape; circ = round hit shape
  function box(cx, id, x, y, hw, hh, circ, f, on, t) {
    const A = ART[id]; if (!has(A)) return false;
    const own = CF.MOVES[id][FXART.mv]; if (own) return named(cx, id, own, x, y, circ ? Math.min(hw, hh) : hw, circ ? Math.min(hw, hh) : hh, f, on, t);
    const r = Math.min(hw, hh), S = CF.SPIN, a = hw / hh;
    switch (id) {
      case 'swirl': return circ ? disc(cx, A, P.swirl_disc, S.swirl_disc, x, y, r, f, on, t) : flat(cx, A, P.swirl_strip, x, y, hw, hh, f, on, t);
      case 'grid': return flat(cx, A, a > 6 ? P.grid_bar : a > 1.6 ? P.grid_strip : a > 0.6 ? P.grid_square : P.grid_tall, x, y, hw, hh, f, on, t);
      case 'constellation': return circ ? disc(cx, A, P.constellation_orb, S.constellation_orb, x, y, r, f, on, t) : flat(cx, A, P.constellation_strip, x, y, hw, hh, f, on, t);
      case 'mosaic': return flat(cx, A, a > 1.6 ? P.mosaic_strip : a > 0.75 ? P.mosaic_block : P.mosaic_tall, x, y, hw, hh, f, on, t);
      case 'wave': return circ ? disc(cx, A, P.wave_curl, 0, x, y, r, f, on, t) : flat(cx, A, P.wave_strip, x, y, hw, hh, f, on, t);
      case 'howl': return flat(cx, A, a > 1.7 ? P.howl_strip : P.howl_storm, x, y, hw, hh, f, on, t);
      default: return circ ? disc(cx, A, P.dot_dome, 0, x, y, r, f, on, t) : flat(cx, A, a > 5 ? P.dot_field : a > 1.9 ? P.dot_strip : P.dot_cloud, x, y, hw, hh, f, on, t);
    }
  }
  // shots in flight and their warnings, size s as the sim uses it
  function proj(cx, id, shape, x, y, s, f, on, t) {
    const A = ART[id]; if (!has(A) || s <= 0) return false;
    const own = CF.MOVES[id][FXART.mv], sq = shape === 'rect' ? s / 2 : s; if (own) return named(cx, id, own, x, shape === 'rect' ? y - sq : shape === 'field' ? y - 8 : y, sq, shape === 'field' ? 8 : sq, f, on, t);
    const S = CF.SPIN;
    switch (id) {
      case 'swirl': return disc(cx, A, P.swirl_disc, S.swirl_disc, x, y, s, f, on, t);
      case 'grid': return flat(cx, A, P.grid_square, x, y - s / 2, s / 2, s / 2, f, on, t);
      case 'constellation': return shape === 'tri' ? flat(cx, A, P.constellation_tri, x, y, s, s, f, on, t) : disc(cx, A, P.constellation_orb, S.constellation_orb, x, y, s, f, on, t);
      case 'mosaic': return disc(cx, A, P.mosaic_disc, 0, x, y, s, f, on, t);
      case 'wave': return shape === 'circle' && (!on || s > W.SIZE * 0.6) && greatWave(cx, x, y, s, f, on, t);
      case 'howl': return flat(cx, A, P.howl_ripple, x, y - s / 2, s / 2, s / 2, f, on, t);
      default: return shape === 'field' && flat(cx, A, P.dot_field, x, y - 8, s, 8, f, on, t);
    }
  }
  // set-down shots with a fuse (Orbit Mine, Convergence, Composition): on = the fuse has run out
  function mine(cx, id, shape, x, y, s, on, t) { return (id === 'constellation' || id === 'grid') && proj(cx, id, shape, x, y, s, 1, on, t); }
  // defence, grab and counter: middle (x, y), radius r
  function defence(cx, id, kind, x, y, r, f, on, t) {
    const A = ART[id]; if (!has(A) || r <= 0) return false;
    // a set-down shot comes through here too: it is drawn as its own hit shape, never as the defence
    const guard = !FXART.mv || FXART.mv === CF.DEFENCE, own = CF.MOVES[id][FXART.mv];
    if (own) return named(cx, id, own, x, id === 'grid' ? y - r / 2 : y, id === 'grid' ? r / 2 : r, id === 'grid' ? r / 2 : r, f, on, t);
    if (!guard && (id === 'grid' || id === 'constellation')) return proj(cx, id, id === 'grid' ? 'rect' : 'circle', x, y, r, f, on, t);
    const S = CF.SPIN, w = CF.WALL[id];
    switch (id) {
      case 'swirl': return disc(cx, A, P.swirl_ring, S.swirl_ring, x, y, r, f, on, t);
      case 'constellation': return disc(cx, A, P.constellation_ring, S.constellation_ring, x, y, r, f, on, t);
      case 'dot': return disc(cx, A, P.dot_ring, 0, x, y, r, f, on, t);
      case 'mosaic': return guard ? put(cx, A, P.mosaic_tall, x, y - 6, CF.SCREEN[0], CF.SCREEN[1], f, on, t, 0, 1) : put(cx, A, P.mosaic_tall, x, y, CF.GRAB[0], CF.GRAB[1], f, on, t, 0, 1);
      case 'grid': return flat(cx, A, P.grid_wall, x + f * w[0], y, w[1] / 2, w[2] * r / 2, f, on, t);
      case 'wave': return flat(cx, A, P.wave_wall, x + f * w[0], y, w[1] / 2, w[2] * r / 2, f, on, t);
      default: return flat(cx, A, P.howl_wall, x + f * w[0], y, w[1] / 2, w[2] * r / 2, f, on, t);
    }
  }
  // new moves name their own picture (sim move field art: 'swirl_name'): drawn over the hit shape with middle (x, y) and half sizes hw, hh
  function named(cx, id, name, x, y, hw, hh, f, on, t) {
    const A = ART[id], e = P[name]; if (!has(A) || !e || hw <= 0) return false;
    return put(cx, A, e, x, y, 2 * hw, 2 * hh, f, on, t, (CF.SPIN[name] || 0) * t * f, 1);
  }
  // mv: the sim move being drawn, set by index.html before each draw call (0 = not told)
  const FXART = { FXART_CONFIG, want, ready, proj, box, mine, defence, named, mv: 0 };
  root.FXART = FXART;
})(typeof window !== 'undefined' ? window : globalThis);
