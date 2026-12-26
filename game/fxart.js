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
    // the foam strip at the foot (last file in each list, FH px high, its top FY px down the picture), the shot's full size and height over the floor in game units, smallest size that counts as the Great Wave
    WAVE: { FILES: ['wave_super0_bb33960e.webp', 'wave_super1_d9263a65.webp', 'wave_super2_6effa8ab.webp', 'wave_super3_7308b3fc.webp', 'wave_superfoot_0856457d.webp'], SMALL: ['wave_super0s_34717e73.webp', 'wave_super1s_dc4843d6.webp', 'wave_super2s_6980a4af.webp', 'wave_super3s_bfb9e90b.webp', 'wave_superfoots_0492f28f.webp'], W: 1024, H: 832, U: 6.03, OX: 488, OY: 776, FY: 672, FH: 160, SIZE: 65, Y: 70, MIN: 50 },
  };
  const CF = FXART_CONFIG, W = CF.WAVE;
  // pictures in hand; wave[k] is set only once it is decoded
  const wave = [null, null, null, null, null], LOOP = 4; let waveOn = false, waveN = 0, half = 1;
  function load(name, k, warm, again) {
    const im = new Image();
    im.onload = () => { const ok = () => { if (!waveOn) return; wave[k] = im; waveN++; if (warm) warm(im); }; im.decode().then(ok, ok); };
    im.onerror = () => { if (again) load(name, k, warm, false); else waveOn = false; };
    im.src = CF.DIR + name;
  }
  // called when a fight is picked: loads the two painters' pictures, lets go of the others'
  function want(a, b, warm) {
    const need = a === 'wave' || b === 'wave';
    if (need && !waveOn) {
      waveOn = true; waveN = 0; const small = innerWidth < CF.SMALL_BELOW, L = small ? W.SMALL : W.FILES; half = small ? 0.5 : 1;
      if (L.length < wave.length) { waveOn = false; return; }
      for (let k = 0; k < L.length; k++) load(L[k], k, warm, true);
    } else if (!need && waveOn) { waveOn = false; waveN = 0; wave.fill(null); }
  }
  const ready = () => !waveOn || waveN === wave.length;
  // the wave runs along the floor. flying = whole picture; wind-up = the crest climbs out of the floor behind its foam as size grows to full
  function greatWave(cx, x, y, s, f, on, t) {
    const im = wave[Math.floor(t / CF.HOLD) % LOOP], up = on ? 1 : Math.min(1, s / W.SIZE), k = 1 / W.U, floor = y + W.Y, w = W.W * k;
    cx.scale(f, 1); const x0 = f * x - W.OX * k;
    if (up >= 1) cx.drawImage(im, x0, floor - W.OY * k, w, W.H * k);
    else {
      const h = W.OY * up;
      cx.drawImage(im, 0, 0, W.W * half, h * half, x0, floor - h * k, w, h * k);
      cx.drawImage(wave[LOOP], x0, floor - (W.OY - W.FY) * k, w, W.FH * k);
    }
    cx.scale(f, 1); return true;
  }
  function proj(cx, id, shape, x, y, s, f, on, t) {
    if (!CF.ON || id !== 'wave' || shape !== 'circle' || waveN < wave.length || (on && s < W.MIN)) return false;
    return greatWave(cx, x, y, s, f, on, t);
  }
  // the other painters and Namiko's other attacks follow after leo's OK on the sample
  const box = () => false, defence = () => false;
  // mv = the sim move number (MV) of the shape about to be drawn, set by index.html before each call
  root.FXART = { mv: 0, FXART_CONFIG, want, ready, proj, box, defence };
})(typeof window !== 'undefined' ? window : globalThis);
