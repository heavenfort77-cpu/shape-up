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
    // the foam strip at the foot (last file in each list, FH px high, its top FY px down the picture), the sim size at which a picture px is 1 / U game units (120.6 draws the wave 116 units tall at size 56), the shot's full size and height over the floor in game units (same as sim.js sup.size and sup.y: change both together; leo 2026-12-26: supers take less space)
    WAVE: { FILES: ['wave_super0_bb33960e.webp', 'wave_super1_d9263a65.webp', 'wave_super2_6effa8ab.webp', 'wave_super3_7308b3fc.webp', 'wave_superfoot_0856457d.webp'], SMALL: ['wave_super0s_34717e73.webp', 'wave_super1s_dc4843d6.webp', 'wave_super2s_6980a4af.webp', 'wave_super3s_bfb9e90b.webp', 'wave_superfoots_0492f28f.webp'], W: 1024, H: 832, U: 2.8, OX: 488, OY: 776, FY: 672, FH: 160, PAINTED: 120.6, SIZE: 56, Y: 56 },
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
    SHEETS: {'swirl':[['swirl_sheet0_7cafe779.webp'],['swirl_sheet0s_fd6be044.webp']],'grid':[['grid_sheet0_ac8014b6.webp'],['grid_sheet0s_3f7e0bf9.webp']],'constellation':[['constellation_sheet0_413cca6f.webp'],['constellation_sheet0s_08aa4610.webp']],'mosaic':[['mosaic_sheet0_be760505.webp'],['mosaic_sheet0s_c8b075f3.webp']],'wave':[['wave_sheet0_8ef6dc67.webp'],['wave_sheet0s_b478ccd3.webp']],'howl':[['howl_sheet0_057cf38a.webp'],['howl_sheet0s_5ade3f95.webp']],'dot':[['dot_sheet0_31982ed3.webp'],['dot_sheet0s_b654bf9d.webp']]},
    // every picture: painted for a hit shape of w x h game units; p = painted 1, painted 2, warning: sheet, x, y, w, h in the sheet (desktop px), then left, top, width, height in game units from the middle (same tool)
    // PIC
    PIC: {'swirl_strip':{'w':78,'h':28,'p':[[0,292,709,288,109,-38.88,-15.25,79.12,30.0],[0,0,709,288,111,-38.88,-15.38,79.25,30.38],[0,584,709,158,55,-35.75,-12.38,72.38,25.12]]},'swirl_disc':{'w':60,'h':60,'p':[[0,477,460,224,220,-30.75,-31.0,61.5,60.38],[0,249,460,224,221,-30.88,-31.5,61.62,60.75],[0,705,460,135,135,-30.88,-30.75,61.75,61.62]]},'swirl_ring':{'w':120,'h':120,'p':[[0,458,0,456,454,-62.67,-62.5,125.17,124.83],[0,0,0,454,456,-62.33,-62.5,124.83,125.17],[0,0,460,245,245,-56.17,-56.0,112.17,112.17]]},'grid_strip':{'w':78,'h':28,'p':[[0,0,859,225,86,-40.75,-15.5,81.38,31.25],[0,229,859,225,86,-40.75,-15.5,81.38,31.25],[0,377,949,132,49,-40.12,-14.75,80.0,29.62]]},'grid_bar':{'w':132,'h':18,'p':[[0,458,859,373,58,-67.57,-10.43,135.14,21.14],[0,0,949,373,58,-67.57,-10.43,135.14,21.14],[0,513,949,221,32,-66.86,-9.71,133.57,19.43]]},'grid_square':{'w':100,'h':100,'p':[[0,0,567,288,288,-52.17,-52.0,104.33,104.33],[0,292,567,288,288,-52.17,-52.0,104.33,104.33],[0,665,567,170,169,-51.17,-51.0,102.5,102.0]]},'grid_tall':{'w':60,'h':200,'p':[[0,0,0,177,563,-32.17,-101.96,64.13,204.13],[0,181,0,177,563,-32.17,-101.96,64.13,204.13],[0,362,0,103,334,-31.09,-100.87,62.17,201.96]]},'grid_wall':{'w':44,'h':110,'p':[[0,469,0,133,315,-24.14,-56.86,48.14,114.0],[0,606,0,133,315,-24.14,-56.86,48.14,114.0],[0,584,567,77,185,-23.29,-56.0,46.57,112.0]]},'constellation_strip':{'w':78,'h':28,'p':[[0,698,720,309,114,-49.62,-18.5,100.25,37.0],[0,0,890,309,114,-49.62,-18.5,100.25,37.0],[0,464,890,161,54,-47.5,-14.62,87.12,29.25]]},'constellation_tri':{'w':54,'h':54,'p':[[0,198,720,246,149,-52.12,-24.12,79.75,48.25],[0,448,720,246,149,-52.12,-24.12,79.75,48.25],[0,313,890,147,90,-51.62,-24.38,79.5,48.75]]},'constellation_orb':{'w':90,'h':90,'p':[[0,0,418,330,298,-53.57,-51.0,107.14,96.71],[0,334,418,330,297,-53.57,-50.71,107.14,96.43],[0,0,720,194,166,-52.57,-44.86,105.14,89.71]]},'constellation_ring':{'w':120,'h':120,'p':[[0,0,0,469,414,-77.64,-67.27,152.36,134.55],[0,473,0,469,414,-77.64,-67.27,152.36,134.55],[0,668,418,280,249,-77.82,-67.45,151.64,134.91]]},'mosaic_strip':{'w':78,'h':28,'p':[[0,0,705,289,106,-39.5,-14.5,79.38,29.0],[0,293,705,289,106,-39.5,-14.5,79.38,29.0],[0,586,705,174,65,-39.88,-14.88,79.75,29.75]]},'mosaic_disc':{'w':60,'h':60,'p':[[0,691,0,223,220,-30.11,-30.11,61.22,60.33],[0,0,481,222,220,-30.11,-30.11,61.11,60.33],[0,640,481,135,135,-30.78,-30.78,61.67,61.67]]},'mosaic_block':{'w':54,'h':54,'p':[[0,226,481,203,200,-27.56,-27.44,55.67,54.89],[0,433,481,203,200,-27.56,-27.44,55.67,54.89],[0,779,481,122,122,-27.89,-27.89,55.78,55.78]]},'mosaic_tall':{'w':70,'h':130,'p':[[0,0,0,261,477,-35.5,-65.5,71.83,131.0],[0,265,0,261,477,-35.5,-65.5,71.83,131.0],[0,530,0,157,288,-35.83,-65.83,71.67,131.67]]},'wave_strip':{'w':80,'h':28,'p':[[0,672,441,323,132,-39.88,-17.75,88.75,36.25],[0,0,818,321,127,-39.88,-17.75,88.25,35.0],[0,325,818,163,49,-34.75,-11.62,74.5,22.38]]},'wave_curl':{'w':90,'h':90,'p':[[0,0,441,359,373,-45.43,-53.43,98.57,102.57],[0,548,0,357,375,-45.43,-53.43,98.14,103.14],[0,491,441,177,172,-39.86,-41.0,80.86,78.57]]},'wave_wall':{'w':60,'h':110,'p':[[0,273,0,271,434,-34.92,-63.23,74.46,119.23],[0,0,0,269,437,-34.92,-64.15,73.85,120.15],[0,363,441,124,242,-28.92,-54.92,56.92,110.77]]},'howl_strip':{'w':78,'h':28,'p':[[0,136,748,240,110,-38.12,-16.75,78.0,35.62],[0,517,748,241,109,-38.38,-16.62,78.25,35.38],[0,837,748,147,49,-39.75,-13.75,79.5,26.38]]},'howl_ripple':{'w':40,'h':40,'p':[[0,774,433,126,132,-21.0,-21.92,40.75,42.75],[0,0,748,132,127,-20.92,-20.25,42.83,41.08],[0,762,748,71,74,-20.75,-20.08,38.5,39.83]]},'howl_storm':{'w':160,'h':135,'p':[[0,503,0,508,421,-82.4,-66.0,165.0,136.8],[0,0,0,499,429,-83.6,-69.6,162.0,139.4],[0,478,433,292,243,-79.0,-63.6,158.2,131.6]]},'howl_wall':{'w':64,'h':100,'p':[[0,0,433,235,311,-38.0,-50.29,76.14,100.86],[0,239,433,235,310,-38.0,-50.43,76.14,100.71],[0,380,748,133,110,-35.86,-36.86,71.71,59.71]]},'dot_strip':{'w':78,'h':28,'p':[[0,0,844,209,84,-40.12,-16.25,80.5,32.5],[0,793,621,208,85,-40.12,-16.25,79.88,32.75],[0,535,844,115,47,-36.75,-16.12,73.75,30.25]]},'dot_cloud':{'w':146,'h':110,'p':[[0,398,323,394,288,-76.0,-54.73,151.45,110.91],[0,0,323,394,294,-75.64,-54.55,151.45,113.09],[0,421,621,234,160,-74.36,-49.64,150.0,102.36]]},'dot_field':{'w':120,'h':18,'p':[[0,654,844,317,46,-60.86,-8.71,121.86,17.57],[0,213,844,318,50,-61.14,-8.71,122.43,19.29],[0,0,932,182,18,-57.86,-5.29,116.71,11.86]]},'dot_dome':{'w':80,'h':80,'p':[[0,796,323,224,220,-43.0,-42.12,86.0,84.5],[0,0,621,221,219,-42.62,-42.12,84.88,84.25],[0,659,621,130,132,-41.5,-42.62,83.38,84.38]]},'dot_ring':{'w':120,'h':120,'p':[[0,326,0,322,318,-61.5,-62.0,123.67,122.17],[0,0,0,322,319,-61.83,-62.5,123.67,122.83],[0,225,621,192,175,-61.67,-55.5,122.83,112.0]]}},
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
  function has(A) { return A !== undefined && A.need > 0 && A.n === A.need; }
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
  function disc(cx, A, e, rate, x, y, r, f, on, t) { return put(cx, A, e, x, y, 2 * r, 2 * r, f, on, t, rate * t * f, 1); }
  function flat(cx, A, e, x, y, hw, hh, f, on, t) { return put(cx, A, e, x, y, 2 * hw, 2 * hh, f, on, t, 0, 1); }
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
