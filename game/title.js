// Shape Up: title logo (and, after leo approves the logo, the opening).
// Own file: index.html wires it in only when the coordinator says index.html is free.
// The logo is drawn ONCE into an offscreen canvas per size (buildLogo), then blitted with one drawImage per frame.
(function (root) {
  'use strict';

  // ===================== LOGO CONFIG =====================
  const LOGO_CONFIG = {
    // random seed for the brush texture, so the logo is identical every load
    SEED: 7,
    // half the distance between the two arm tops, as a share of V height
    ARM_SPREAD: 0.46,
    // left arm (thick stroke) width at the top and at the tip, as a share of V height
    LEFT_W_TOP: 0.30,
    LEFT_W_TIP: 0.12,
    // right arm (thin stroke) width at the top and at the tip
    RIGHT_W_TOP: 0.22,
    RIGHT_W_TIP: 0.09,
    // how ragged the bristle-cut top end of each arm is, as a share of V height
    BRISTLE_DEPTH: 0.07,
    // ink outline width in px at a 300 px V (scales with size)
    INK_W: 4,
    // ink and rim colours
    INK: '#120f0d',
    RIM: '#f3d98b',
    // the 7 styles as paint sections along the strokes, top to tip (ids match sim.js PAINTERS); 4 on the thick stroke, 3 on the thin one
    LEFT_STYLES: ['swirl', 'grid', 'constellation', 'mosaic'],
    RIGHT_STYLES: ['dot', 'howl', 'wave'],
    // where each section ends along the stroke (0 top, 1 tip); later sections are longer because the stroke narrows
    LEFT_CUTS: [0.2, 0.42, 0.68],
    RIGHT_CUTS: [0.27, 0.58],
    // slant of the cut between two sections (px along per px across)
    CUT_SLANT: 0.35,
    // pattern feature size as a share of V height
    PATTERN_UNIT: 0.045,
    // faint shapes behind the V (circle, square, triangle: the game's counter loop)
    BACK_SHAPES: true,
    BACK_SHAPE_COL: 'rgba(243,217,139,0.22)',
    // the spark where both strokes meet: one point, one winner
    SPARK_COL: '#fff6d8',
    SPARK_R: 0.10,
    // leo 2026-12-21: "without shape up below it, the V is my logo": no wordmark, the V fills the box
    // V height share of the box (room below for the spark glow)
    V_SHARE_ALONE: 0.85,
  };
  // player-facing strings
  const TEXT = {
    // opening story, one line per beat (tone written for this game: a gallery with one frame, seven rivals)
    // leo 2026-12-22: "follow the movie Highlander, there can only be one": rivals across the ages, the winner takes the loser's colour (our words, no film lines)
    OP_FRAME: 'Across the ages, one frame has waited.',
    OP_SEVEN: 'Seven styles. They always knew they would meet.',
    OP_TAKE: 'Each duel ends the same way: the winner takes the loser\'s colour.',
    // leo 2026-12-22: closing line in leo's exact words (opening narration only; not for the title, cover, store text or trailer headline)
    OP_LAST: 'In the end, there can only be one.',
    // title card after the opening
    GAME_TITLE: 'SHAPE UP',
    PRESS: 'Press Enter or tap',
    SKIP: 'Any key or tap: skip',
    // the press-to-begin card before the opening (unlocks sound)
    OP_TAP: 'Press Enter or tap to begin',
    // the same three on a phone held sideways (PHONE1); an upright phone has buttons under the picture
    TAP_BEGIN: 'Tap to begin', TAP_START: 'Tap to start', TAP_SKIP: 'Tap to skip',
    // fighter names if sim.js is not loaded (the game passes ShapeSim.PAINTERS)
    NAMES: { swirl: 'Nocturne', grid: 'Quadra', constellation: 'Vektor', mosaic: 'Gilda', wave: 'Namiko', howl: 'Wail', dot: 'Pointelle' },
  };
  // per-style palettes for the stripe patterns (colours from each art style; sim.js color/accent first)
  const PAL = {
    swirl: { base: '#24497d', a: '#6c9fd6', b: '#dddc8e', c: '#f2efc0' },
    grid: { base: '#f1ece0', a: '#14110f', b: '#e03128', c: '#f5d10e', d: '#2348a0' },
    constellation: { base: '#1d2232', a: '#e0592a', b: '#f2c230', c: '#3c8fc9', d: '#efe6d0' },
    mosaic: { base: '#c9962b', a: '#8a5c14', b: '#f4dc84', c: '#3b6e4a', d: '#14110f' },
    wave: { base: '#1f3f78', a: '#e9e4cc', b: '#11223f', c: '#5a86b8' },
    howl: { base: '#c3561e', a: '#e88d2b', b: '#7a2717', c: '#2b3a5c' },
    dot: { base: '#3d6a8e', a: '#e8d26a', b: '#e2785a', c: '#7fb069', d: '#9ec3e6' },
  };
  // ===================== end LOGO CONFIG =====================

  function rng(seed) {
    let s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  // HITCH1 (Windows traces 51385847528): these pictures are painted by the processor, not the graphics chip. Painted on the chip, their gradients
  // and strokes made Edge build drawing programs first (131 to 440 ms, one frozen frame); painted here they need none, only one copy to the chip
  const CPU_2D = { willReadFrequently: true };
  function makeCanvas(w, h) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  // --- style patterns, drawn in arm-local space into the box (x0, y0, w, h); u = feature size in px ---
  const PATTERN = {
    swirl(g, x0, y0, w, h, r, u) {
      const p = PAL.swirl;
      g.fillStyle = p.base; g.fillRect(x0, y0, w, h);
      g.lineCap = 'round';
      for (let y = y0; y < y0 + h + u; y += u * 1.1) for (let x = x0 - u * 0.5; x < x0 + w + u; x += u * 1.4) {
        const cx = x + (r() - 0.5) * u * 0.6, cy = y + (r() - 0.5) * u * 0.4;
        for (let t = 0; t < 3; t++) {
          g.strokeStyle = t === 2 ? p.c : (t ? p.b : p.a); g.lineWidth = Math.max(1, u * (0.22 - t * 0.05));
          g.beginPath(); g.arc(cx, cy, u * (0.62 - t * 0.2), r() * 6, r() * 6 + 4.4); g.stroke();
        }
      }
    },
    grid(g, x0, y0, w, h, r, u) {
      const p = PAL.grid, fills = [p.b, p.base, p.c, p.base, p.d, p.base, p.base];
      g.fillStyle = p.base; g.fillRect(x0, y0, w, h);
      const bar = Math.max(1.5, u * 0.22);
      let y = y0, i = 0;
      while (y < y0 + h) {
        const rh = u * (1 + r() * 1.6); let x = x0;
        while (x < x0 + w) {
          const rw = u * (1.2 + r() * 2);
          g.fillStyle = fills[(i++ * 3 + ((r() * 7) | 0)) % fills.length]; g.fillRect(x, y, rw, rh);
          g.fillStyle = p.a; g.fillRect(x + rw - bar, y, bar, rh);
          x += rw;
        }
        g.fillStyle = p.a; g.fillRect(x0, y + rh - bar, w, bar);
        y += rh;
      }
    },
    constellation(g, x0, y0, w, h, r, u) {
      const p = PAL.constellation, cols = [p.a, p.b, p.c, p.d];
      g.fillStyle = p.base; g.fillRect(x0, y0, w, h);
      g.strokeStyle = p.d; g.lineWidth = Math.max(1, u * 0.06);
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x0, y0 + r() * h); g.lineTo(x0 + w, y0 + r() * h); g.stroke(); }
      const n = Math.max(3, Math.round((w * h) / (u * u * 2.2)));
      for (let k = 0; k < n; k++) {
        const cx = x0 + r() * w, cy = y0 + r() * h, rr = u * (0.3 + r() * 0.6);
        if (r() < 0.6) {
          g.fillStyle = cols[(r() * 4) | 0]; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill();
          g.fillStyle = cols[(r() * 4) | 0]; g.beginPath(); g.arc(cx, cy, rr * 0.5, 0, 7); g.fill();
        } else {
          g.fillStyle = cols[(r() * 4) | 0]; g.beginPath();
          g.moveTo(cx, cy - rr); g.lineTo(cx + rr, cy + rr * 0.8); g.lineTo(cx - rr, cy + rr * 0.8); g.closePath(); g.fill();
        }
      }
    },
    mosaic(g, x0, y0, w, h, r, u) {
      const p = PAL.mosaic, t = u * 0.55;
      g.fillStyle = p.base; g.fillRect(x0, y0, w, h);
      for (let y = y0; y < y0 + h; y += t) for (let x = x0; x < x0 + w; x += t) {
        const q = r();
        g.fillStyle = q < 0.1 ? p.d : q < 0.2 ? p.c : q < 0.5 ? p.b : q < 0.7 ? p.a : p.base;
        g.fillRect(x + t * 0.1, y + t * 0.1, t * 0.8, t * 0.8);
      }
      g.strokeStyle = p.d; g.lineWidth = Math.max(1, u * 0.12);
      for (let k = 0; k < 2; k++) {
        const ex = x0 + w * (0.3 + k * 0.4), ey = y0 + h * (0.3 + k * 0.4);
        g.fillStyle = p.b; g.beginPath(); g.arc(ex, ey, u * 0.75, 0, 7); g.fill();
        g.beginPath();
        for (let a = 0; a < 13; a += 0.3) { const rr = u * 0.055 * a; g.lineTo(ex + Math.cos(a) * rr, ey + Math.sin(a) * rr); }
        g.stroke();
      }
    },
    wave(g, x0, y0, w, h, r, u) {
      const p = PAL.wave;
      g.fillStyle = p.base; g.fillRect(x0, y0, w, h);
      g.lineCap = 'round';
      for (let y = y0; y < y0 + h + u; y += u * 1.2) for (let x = x0 - u; x < x0 + w + u; x += u * 1.8) {
        const cx = x + ((y / u) % 2) * u * 0.9, R = u * 0.85;
        g.fillStyle = p.c; g.beginPath(); g.arc(cx, y, R, Math.PI, 0); g.fill();
        g.lineWidth = Math.max(1, u * 0.18);
        g.strokeStyle = p.a; g.beginPath(); g.arc(cx, y, R, Math.PI, Math.PI * 1.85); g.stroke();
        g.lineWidth = Math.max(1, u * 0.12);
        g.strokeStyle = p.b; g.beginPath(); g.arc(cx, y, R * 0.5, Math.PI, Math.PI * 1.8); g.stroke();
        g.fillStyle = p.a;
        for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(cx + R * (0.85 + k * 0.12), y - R * (0.55 - k * 0.22), u * 0.1, 0, 7); g.fill(); }
      }
    },
    howl(g, x0, y0, w, h, r, u) {
      const p = PAL.howl, cols = [p.a, p.b, p.base, p.c, p.a, p.base, p.b];
      g.fillStyle = p.base; g.fillRect(x0, y0, w, h);
      g.lineWidth = u * 0.55;
      let k = 0;
      for (let x = x0 - u; x < x0 + w + u; x += u * 0.55, k++) {
        g.strokeStyle = cols[k % cols.length]; g.beginPath();
        for (let y = y0 - u; y <= y0 + h + u; y += u * 0.3) g.lineTo(x + Math.sin((y - y0) / u * 0.9 + k * 0.5) * u * 0.45, y);
        g.stroke();
      }
    },
    dot(g, x0, y0, w, h, r, u) {
      const p = PAL.dot, cols = [p.a, p.b, p.c, p.d, p.a];
      g.fillStyle = p.base; g.fillRect(x0, y0, w, h);
      const d = Math.max(1, u * 0.13), n = (w * h) / (d * d * 4);
      for (let i = 0; i < n; i++) {
        g.fillStyle = cols[(r() * 5) | 0]; g.beginPath(); g.arc(x0 + r() * w, y0 + r() * h, d, 0, 7); g.fill();
      }
    },
  };

  // one arm: a tapered brush stroke from a ragged top end (at `top`) down to the shared tip
  function armPath(g, L, wTop, wTip, bristle, r, side) {
    g.beginPath();
    g.moveTo(-wTip / 2, L);
    g.lineTo(-wTop / 2, 0);
    const n = 9;
    for (let i = 1; i < n; i++) {
      const x = -wTop / 2 + (wTop * i) / n;
      const tilt = side * (x / wTop) * bristle * 1.2;
      g.lineTo(x, tilt - (i % 2 ? r() * bristle : r() * bristle * 0.3));
    }
    g.lineTo(wTop / 2, side * 0.6 * bristle);
    g.lineTo(wTip / 2, L);
    g.closePath();
  }

  function drawArm(g, cfg, s, ax, ay, tx, ty, wTop, wTip, side, styles, cuts, r) {
    const dx = tx - ax, dy = ty - ay, L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) - Math.PI / 2;
    const bristle = cfg.BRISTLE_DEPTH * s, ink = cfg.INK_W * (s / 300), u = cfg.PATTERN_UNIT * s, sl = cfg.CUT_SLANT * side;
    g.save(); g.translate(ax, ay); g.rotate(ang);
    // the same random draw for clip and outline: seed a fresh generator for the path
    const pathSeed = (r() * 1e9) | 0;
    // shadow under the arm
    g.save(); g.translate(ink * 1.2, ink * 1.6); armPath(g, L, wTop, wTip, bristle, rng(pathSeed), side);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill(); g.restore();
    // paint sections along the stroke, each filled with one style, split by slanted cuts
    g.save(); armPath(g, L, wTop, wTip, bristle, rng(pathSeed), side); g.clip();
    const n = styles.length, X = wTop;
    for (let i = 0; i < n; i++) {
      const ya = i ? cuts[i - 1] * L : -bristle * 3, yb = i < n - 1 ? cuts[i] * L : L + bristle;
      g.save(); g.beginPath();
      g.moveTo(-X, ya - sl * X); g.lineTo(X, ya + sl * X); g.lineTo(X, yb + sl * X); g.lineTo(-X, yb - sl * X); g.closePath(); g.clip();
      const top = Math.min(ya - Math.abs(sl) * X, ya), bot = yb + Math.abs(sl) * X;
      PATTERN[styles[i]](g, -X / 2 - u, top, X + 2 * u, bot - top, r, u);
      g.restore();
    }
    // ink seam and gold edge at each cut
    for (let i = 0; i < n - 1; i++) {
      const y = cuts[i] * L;
      g.beginPath(); g.moveTo(-X, y - sl * X); g.lineTo(X, y + sl * X);
      g.strokeStyle = cfg.INK; g.lineWidth = Math.max(1.5, ink * 0.9); g.stroke();
      g.strokeStyle = cfg.RIM; g.lineWidth = Math.max(1, ink * 0.25); g.stroke();
    }
    // light down one edge, shade down the other: a stroke with body
    const sh = g.createLinearGradient(-wTop / 2, 0, wTop / 2, 0);
    sh.addColorStop(0, 'rgba(255,248,220,0.22)'); sh.addColorStop(0.3, 'rgba(255,248,220,0)');
    sh.addColorStop(0.7, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = sh; g.fillRect(-wTop, -bristle * 3, wTop * 2, L + bristle * 4);
    g.restore();
    // ink outline, then a thin gold rim inside it
    armPath(g, L, wTop, wTip, bristle, rng(pathSeed), side);
    g.lineJoin = 'round'; g.strokeStyle = cfg.INK; g.lineWidth = ink; g.stroke();
    g.strokeStyle = cfg.RIM; g.lineWidth = Math.max(1, ink * 0.3); g.stroke();
    // loose bristle streaks past the top end
    g.strokeStyle = cfg.INK; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const x = -wTop / 2 + wTop * (0.15 + r() * 0.7);
      g.lineWidth = Math.max(1, ink * (0.4 + r() * 0.5));
      g.beginPath(); g.moveTo(x, -bristle * 0.3); g.lineTo(x + side * r() * bristle * 0.4, -bristle * (0.9 + r() * 1.1)); g.stroke();
    }
    g.restore();
  }

  function drawSpark(g, x, y, R, col) {
    const gl = g.createRadialGradient(x, y, 0, x, y, R * 1.6);
    gl.addColorStop(0, 'rgba(255,246,216,0.95)'); gl.addColorStop(0.3, 'rgba(243,217,139,0.45)'); gl.addColorStop(1, 'rgba(243,217,139,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, R * 1.6, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2, rr = i % 2 ? R * 0.18 : (i % 4 ? R * 0.55 : R);
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
  }

  // Build the logo once at a given box height (px). Returns a canvas; blit it with drawImage.
  function buildLogo(boxH, cfg) {
    cfg = cfg || LOGO_CONFIG;
    const s = Math.round(boxH * cfg.V_SHARE_ALONE), boxW = Math.round(s * 1.35);
    const c = makeCanvas(boxW, boxH), g = c.getContext('2d', CPU_2D), r = rng(cfg.SEED);
    const cx = boxW / 2, top = s * 0.1, tipY = s * 0.97;
    const lx = cx - s * cfg.ARM_SPREAD, rx = cx + s * cfg.ARM_SPREAD;
    if (cfg.BACK_SHAPES) {
      g.strokeStyle = cfg.BACK_SHAPE_COL; g.lineWidth = Math.max(1, s * 0.008);
      g.beginPath(); g.arc(cx, s * 0.48, s * 0.44, 0, 7); g.stroke();
      g.strokeRect(cx - s * 0.3, s * 0.18, s * 0.6, s * 0.6);
      g.beginPath(); g.moveTo(cx - s * 0.55, top * 0.6); g.lineTo(cx + s * 0.55, top * 0.6); g.lineTo(cx, s * 1.0); g.closePath(); g.stroke();
    }
    // thick stroke first, thin stroke over it: they cross at one point
    drawArm(g, cfg, s, lx, top, cx + s * 0.02, tipY, s * cfg.LEFT_W_TOP, s * cfg.LEFT_W_TIP, -1, cfg.LEFT_STYLES, cfg.LEFT_CUTS, r);
    drawArm(g, cfg, s, rx, top, cx - s * 0.02, tipY, s * cfg.RIGHT_W_TOP, s * cfg.RIGHT_W_TIP, 1, cfg.RIGHT_STYLES, cfg.RIGHT_CUTS, r);
    drawSpark(g, cx, tipY - s * 0.01, s * cfg.SPARK_R, cfg.SPARK_COL);
    return c;
  }


  // ===================== OPENING CONFIG =====================
  const OP = {
    // turn the opening off (the game then starts on the title card)
    ON: true,
    // a returning player starts on the title card (saved after the first full view or skip)
    SKIP_IF_SEEN: true,
    // localStorage key for that
    SEEN_KEY: 'shapeup.openingSeen',
    // beat start times in seconds: studio V, empty frame, seven styles, duels (winner takes colour), survivor enters the frame, frame glows, title card
    // 2026-12-22 retimed to the measured narrator takes (voice thread: 3.22 / 3.67 / 4.50 / 3.21 s; "one" ends 3.2 s into the last line)
    T_IDENT: 0, T_FRAME: 2.8, T_SEVEN: 6.2, T_TAKE: 10.1, T_TWO: 14.4, T_TITLE: 20.6,
    // seconds per duel: one stroke flies into the survivor and its colour joins it
    TAKE_EVERY: 0.6,
    // the stroke row that survives every duel (index into the 7 rows, middle row) and the order the others fall in
    TAKE_SEED: 3, TAKE_ORDER: [2, 4, 1, 5, 0, 6],
    // leo 2026-12-22: "the last stroke, carrying all 7 colours, cuts the frame, then SHAPE UP appears"
    // the cut: time (s), its angle (radians, up-right), how far back the survivor winds up (px), how long the slash takes (s)
    T_CUT: 18.2, CUT_ANG: -0.52, CUT_BACK: 440, CUT_TIME: 0.2,
    // the survivor draws back this much more (px) while it trembles through the last line
    CUT_DRAW: 45,
    // the two frame halves: how far they slide apart (px) and when they have faded (s)
    SPLIT_PX: 130, SPLIT_GONE: 19.9,
    // SHAPE UP shows through the gap from this time, fully in by SPLIT_GONE
    T_REVEAL: 18.8,
    // a first-time player sees a "press to begin" card first: browsers keep sound off until a key or tap, so the voice and music start on that press
    TAP_GATE: true,
    // sound cues fired through opts.onCue(name) when the opening clock passes each time (seconds); names are fixed strings
    CUES: [[0, 'MUSIC'], [2.9, 'OP_FRAME'], [6.3, 'OP_SEVEN'], [10.2, 'OP_TAKE'], [14.9, 'OP_LAST'], [18.2, 'CUT'], [20.6, 'TITLE']],
    // inputs are ignored for this long after the opening starts (so the key that opened the page does not skip)
    INPUT_GRACE: 0.3,
    // studio V size in px
    IDENT_H: 300,
    // empty frame size in px (outer) and its gilt colours
    FRAME_W: 300, FRAME_H: 200, FRAME_GOLD: '#c9962b', FRAME_LIGHT: '#f3d98b', FRAME_DARK: '#5c3d0c',
    // the seven style strokes: length, thickness, row spacing, first row y, time between strokes
    STROKE_L: 520, STROKE_W: 46, STROKE_GAP: 50, STROKE_Y0: 105, STROKE_EVERY: 0.35,
    // stroke tip width as a share of its thickness
    STROKE_TIP: 0.6,
    // title card palette chips: size of each style chip
    CHIP_L: 100, CHIP_W: 26,
    // background and text colours
    BG: '#0b0a0d', TEXT_COL: '#f4ecd8', NAME_COL: '#f3d98b', DIM_COL: '#8f8778',
    // fonts (fixed strings so nothing is built per frame)
    LINE_FONT: 'italic 26px Georgia, "Times New Roman", serif',
    BIG_FONT: 'italic bold 40px Georgia, "Times New Roman", serif',
    NAME_FONT: 'bold 15px system-ui, sans-serif',
    TITLE_FONT: '900 84px "Arial Black", Impact, system-ui, sans-serif',
    PROMPT_FONT: '18px system-ui, sans-serif',
    SKIP_FONT: '12px system-ui, sans-serif',
    // prompts on a phone held sideways, and the painters' names on an upright one
    PHONE_FONT: '600 28px system-ui, sans-serif', PHONE_NAME_FONT: 'bold 36px system-ui, sans-serif', SIDE_NAME_FONT: 'bold 20px system-ui, sans-serif',
    // narration line y in px
    LINE_Y: 470,
    // text fade in/out time in seconds
    FADE: 0.45,
  };
  // ===================== end OPENING CONFIG =====================

  // one horizontal brush stroke, built once (tip to the right); styles: one id, or a list painted in sections from base to tip
  function buildStroke(style, len, wid, seed, tip) {
    const styles = Array.isArray(style) ? style : [style];
    const pad = Math.ceil(wid * 0.6), c = makeCanvas(len + pad * 2, wid + pad * 2), g = c.getContext('2d', CPU_2D);
    const r = rng(seed), bristle = wid * 0.25, u = wid * 0.32, ink = Math.max(2, wid * 0.07);
    g.translate(pad, pad + wid / 2); g.rotate(-Math.PI / 2);
    const ps = (r() * 1e9) | 0;
    g.save(); g.translate(-ink, ink); armPath(g, len, wid, wid * tip, bristle, rng(ps), 1); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill(); g.restore();
    g.save(); armPath(g, len, wid, wid * tip, bristle, rng(ps), 1); g.clip();
    if (styles.length === 1) PATTERN[styles[0]](g, -wid / 2 - u, -bristle * 3, wid + 2 * u, len + bristle * 4, r, u);
    else {
      const n = styles.length, X = wid, sl = 0.5;
      for (let i = 0; i < n; i++) {
        const ya = i ? (len * i) / n : -bristle * 3, yb = i < n - 1 ? (len * (i + 1)) / n : len + bristle;
        g.save(); g.beginPath();
        g.moveTo(-X, ya - sl * X); g.lineTo(X, ya + sl * X); g.lineTo(X, yb + sl * X); g.lineTo(-X, yb - sl * X); g.closePath(); g.clip();
        PATTERN[styles[i]](g, -wid / 2 - u, ya - sl * X, wid + 2 * u, yb - ya + 2 * sl * X, r, u);
        g.restore();
      }
      for (let i = 1; i < n; i++) {
        const y = (len * i) / n;
        g.beginPath(); g.moveTo(-X, y - sl * X); g.lineTo(X, y + sl * X);
        g.strokeStyle = LOGO_CONFIG.INK; g.lineWidth = Math.max(1.5, ink * 0.8); g.stroke();
        g.strokeStyle = LOGO_CONFIG.RIM; g.lineWidth = 1; g.stroke();
      }
    }
    g.restore();
    armPath(g, len, wid, wid * tip, bristle, rng(ps), 1);
    g.lineJoin = 'round'; g.strokeStyle = LOGO_CONFIG.INK; g.lineWidth = ink; g.stroke();
    g.strokeStyle = LOGO_CONFIG.RIM; g.lineWidth = Math.max(1, ink * 0.3); g.stroke();
    return c;
  }

  // ===================== TITLE CARD CONFIG (leo 2026-12-23 "ok" to the stripe cover: the same design on the title card) =====================
  const CARD = {
    // on: the title card is the seven large stripes with SHAPE UP between them; off: the old title + small chips
    STRIPES: true,
    // stripe width and length (px); length runs past both edges so each stripe is cut by the frame
    SW: 50, SL: 1240,
    // height of the dark band that holds SHAPE UP and the prompt (px)
    BAND: 168,
    // stripes above the band (the rest go below)
    TOP: 3,
    // tilt of stripes, band and title (radians)
    TILT: -0.07,
    // sideways shift of alternate stripes (px), so the cut ends differ row to row
    OFF: 60,
    // largest title size and the width it must fit in (px)
    TITLE_PX: 112, TITLE_FIT: 760,
    // title and prompt offsets from the band centre, along the tilt (px)
    TITLE_DY: -16, PROMPT_DY: 52,
    // outline width of the title (px)
    TITLE_LINE: 14,
    // LOOK1 menu background: the same stripes over the whole height, this much bigger
    MENU_Z: 1.42,
    // stripe seeds start here (the cover uses 300 too, so card and cover match)
    SEED: 300,
  };
  // ===================== end TITLE CARD CONFIG =====================

  // the stripe title card, painted once when the opening is made (stripes, band, title; the prompt is drawn per frame)
  // LOOK1: painted with root.LOOK.s times the pixels on a sharp screen, strokes included
  function buildCard(W, H, order) {
    const X = root.LOOK ? root.LOOK.s : 1, c = makeCanvas(W * X, H * X), g = c.getContext('2d', CPU_2D); g.scale(X, X);
    g.fillStyle = OP.BG; g.fillRect(0, 0, W, H);
    // LOOK1 (leo 2026-12-26 "Carry the title's painted stripes ... through"): the menus' background, from the same strokes
    const m = makeCanvas(W * X, H * X), b = m.getContext('2d', CPU_2D); b.scale(X, X); b.fillStyle = OP.BG; b.fillRect(0, 0, W, H);
    const step = (H - CARD.BAND) / 7, top = step * CARD.TOP, cy = top + CARD.BAND / 2;
    for (let i = 0; i < 7; i++) {
      const s = buildStroke(order[i], CARD.SL * X, CARD.SW * X, CARD.SEED + i, OP.STROKE_TIP);
      const y = i < CARD.TOP ? step * (i + 0.5) : top + CARD.BAND + step * (i - CARD.TOP + 0.5);
      g.save(); g.translate(W / 2 + (i % 2 ? -1 : 1) * CARD.OFF, y); g.rotate(CARD.TILT); g.scale(i % 2 ? -1 : 1, 1);
      const w = s.width / X, h = s.height / X; g.drawImage(s, -w / 2, -h / 2, w, h); g.restore();
      b.save(); b.translate(W / 2 + (i % 2 ? -1 : 1) * CARD.OFF, H * (i + 0.5) / 7); b.rotate(CARD.TILT); b.scale(i % 2 ? -CARD.MENU_Z : CARD.MENU_Z, CARD.MENU_Z);
      b.drawImage(s, -w / 2, -h / 2, w, h); b.restore();
    }
    if (root.LOOK) root.LOOK.back = m;
    g.save(); g.translate(W / 2, cy); g.rotate(CARD.TILT);
    g.fillStyle = OP.BG; g.fillRect(-W, -CARD.BAND / 2 + 6, 2 * W, CARD.BAND - 12);
    let px = CARD.TITLE_PX; g.font = `900 ${px}px "Arial Black", Impact, system-ui, sans-serif`;
    while (px > 40 && g.measureText(TEXT.GAME_TITLE).width > CARD.TITLE_FIT) { px -= 2; g.font = `900 ${px}px "Arial Black", Impact, system-ui, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = CARD.TITLE_LINE; g.strokeStyle = LOGO_CONFIG.INK; g.strokeText(TEXT.GAME_TITLE, 0, CARD.TITLE_DY);
    g.fillStyle = OP.TEXT_COL; g.fillText(TEXT.GAME_TITLE, 0, CARD.TITLE_DY);
    g.restore();
    return { c, cy };
  }
  // the empty gilded frame and its glow, built once
  function buildFrame(fw, fh) {
    const W = fw || OP.FRAME_W, H = fh || OP.FRAME_H, pad = 60, c = makeCanvas(W + pad * 2, H + pad * 2), g = c.getContext('2d', CPU_2D);
    const gl = g.createRadialGradient(W / 2 + pad, H / 2 + pad, 10, W / 2 + pad, H / 2 + pad, W * 0.75);
    gl.addColorStop(0, 'rgba(243,217,139,0.35)'); gl.addColorStop(1, 'rgba(243,217,139,0)');
    const glow = makeCanvas(W + pad * 2, H + pad * 2), gg = glow.getContext('2d', CPU_2D);
    gg.fillStyle = gl; gg.fillRect(0, 0, W + pad * 2, H + pad * 2);
    g.translate(pad, pad);
    const b = 22;
    g.fillStyle = OP.FRAME_DARK; g.fillRect(0, 0, W, H);
    g.fillStyle = OP.FRAME_GOLD; g.fillRect(3, 3, W - 6, H - 6);
    g.strokeStyle = OP.FRAME_LIGHT; g.lineWidth = 2;
    for (let k = 0; k < 3; k++) g.strokeRect(6 + k * 6, 6 + k * 6, W - 12 - k * 12, H - 12 - k * 12);
    g.fillStyle = '#17141a'; g.fillRect(b, b, W - b * 2, H - b * 2);
    g.strokeStyle = OP.FRAME_DARK; g.lineWidth = 3; g.strokeRect(b, b, W - b * 2, H - b * 2);
    return { frame: c, glow, pad };
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function easeOut(x) { x = clamp01(x); return 1 - (1 - x) * (1 - x) * (1 - x); }
  // fade in at a, out at b
  function band(t, a, b, f) { return clamp01((t - a) / f) * clamp01((b - t) / f); }

  // The opening. Logic advances only in step(dt); draw(cx) only reads state.
  // PHONE1: on an upright phone the words stand under the picture (phone.js shows st.say); on any phone the prompts are bigger and name no key
  const up = () => !!root.PHONE && root.PHONE.up, small = () => !!root.PHONE && root.PHONE.small;
  function createOpening(opts) {
    opts = opts || {};
    const W = 960, H = 540;
    const order = LOGO_CONFIG.LEFT_STYLES.concat(LOGO_CONFIG.RIGHT_STYLES);
    const names = order.map(id => {
      const p = opts.painters && opts.painters.find(q => q.id === id);
      return p ? p.name : TEXT.NAMES[id];
    });
    const strokes = order.map((id, i) => buildStroke(id, OP.STROKE_L, OP.STROKE_W, 100 + i, OP.STROKE_TIP));
    const chips = order.map((id, i) => buildStroke(id, OP.CHIP_L, OP.CHIP_W, 200 + i, OP.STROKE_TIP));
    const card = CARD.STRIPES ? buildCard(W, H, order) : null;
    // the survivor after k duels: its own colour plus the k it has taken, built once (combo[0] matches its row's stroke)
    const seed = OP.TAKE_SEED, combo = [];
    for (let k = 0; k <= OP.TAKE_ORDER.length; k++) {
      const ids = [order[seed]]; for (let j = 0; j < k; j++) ids.push(order[OP.TAKE_ORDER[j]]);
      combo.push(buildStroke(ids, OP.STROKE_L, OP.STROKE_W, 100 + seed, OP.STROKE_TIP));
    }
    // the duel slot of each row (-1 = the survivor)
    const slot = order.map((_, i) => (i === seed ? -1 : OP.TAKE_ORDER.indexOf(i)));
    const logo = buildLogo(OP.IDENT_H), fr = buildFrame();
    const spark = makeCanvas(160, 160); drawSpark(spark.getContext('2d', CPU_2D), 80, 80, 48, LOGO_CONFIG.SPARK_COL);
    const st = { t: 0, gt: 0, atTitle: false, started: false, gated: false, cue: 0, revealed: false };
    const onCue = opts.onCue || null, onStart = opts.onStart || null, onSkip = opts.onSkip || null;

    function seen() { try { return localStorage.getItem(OP.SEEN_KEY) === '1'; } catch (e) { return false; } }
    function markSeen() { try { localStorage.setItem(OP.SEEN_KEY, '1'); } catch (e) { /* private mode: play again next time */ } }

    st.begin = function () {
      st.started = true;
      st.t = (!OP.ON || (OP.SKIP_IF_SEEN && seen())) ? OP.T_TITLE : 0;
      st.atTitle = st.t >= OP.T_TITLE;
      st.gated = OP.TAP_GATE && !st.atTitle;
      st.cue = 0; st.revealed = false;
      // the cues before the clock: past ones are not replayed for a returning player
      while (st.cue < OP.CUES.length && OP.CUES[st.cue][0] < st.t) st.cue++;
    };
    st.step = function (dt) {
      if (!st.started) return;
      if (st.gated) { st.gt += dt; return; }
      if (st.cue === 0 && st.t === 0 && onCue) { onCue(OP.CUES[0][1]); st.cue = 1; }
      st.t += dt;
      while (st.cue < OP.CUES.length && OP.CUES[st.cue][0] <= st.t) { if (onCue) onCue(OP.CUES[st.cue][1]); st.cue++; }
      if (!st.revealed && st.t >= OP.SPLIT_GONE && st.t < OP.T_TITLE + 0.5) st.revealed = true;
      if (!st.atTitle && st.t >= OP.T_TITLE) { st.atTitle = true; markSeen(); }
    };
    // returns 'begin' (press-to-begin card passed: unlock sound now), 'skip' (jumped to the title card),
    // 'start' (title card confirmed) or '' (ignored)
    st.input = function () {
      if (!st.started) return '';
      if (st.gated) { st.gated = false; if (onStart) onStart(); return 'begin'; }
      if (st.atTitle) return 'start';
      if (st.t < OP.INPUT_GRACE) return '';
      st.t = OP.T_TITLE; st.atTitle = true; markSeen();
      st.cue = OP.CUES.length;
      if (onSkip) onSkip();
      return 'skip';
    };

    // SHAPE UP, the seven palette chips and (on the card) the prompt
    function drawTitle(cx, a, t, prompt) {
      if (prompt && card) {
        cx.globalAlpha = a; cx.drawImage(card.c, 0, 0, W, H);
        cx.save(); cx.translate(W / 2, card.cy); cx.rotate(CARD.TILT); cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.globalAlpha = a * (0.55 + 0.45 * Math.sin(t * 3.2)); cx.font = small() ? OP.PHONE_FONT : OP.PROMPT_FONT; cx.fillStyle = OP.TEXT_COL;
        if (!up()) cx.fillText(small() ? TEXT.TAP_START : TEXT.PRESS, 0, CARD.PROMPT_DY); cx.restore();
        return;
      }
      cx.globalAlpha = a; cx.font = OP.TITLE_FONT; cx.textAlign = 'center';
      cx.lineJoin = 'round'; cx.lineWidth = 10; cx.strokeStyle = LOGO_CONFIG.INK;
      cx.strokeText(TEXT.GAME_TITLE, W / 2, 230); cx.fillStyle = OP.TEXT_COL; cx.fillText(TEXT.GAME_TITLE, W / 2, 230);
      for (let i = 0; i < chips.length; i++) {
        const ch = chips[i];
        cx.drawImage(ch, W / 2 - 3.5 * 112 + i * 112 + (112 - ch.width) / 2, 262);
      }
      if (!prompt || up()) return;
      cx.globalAlpha = a * (0.55 + 0.45 * Math.sin(t * 3.2)); cx.font = small() ? OP.PHONE_FONT : OP.PROMPT_FONT; cx.fillStyle = OP.TEXT_COL;
      cx.fillText(small() ? TEXT.TAP_START : TEXT.PRESS, W / 2, 400);
    }

    function line(cx, txt, a, b, font, y) {
      const al = band(st.t, a, b, OP.FADE);
      if (al <= 0) return;
      if (up()) { st.say = txt; return; }
      cx.globalAlpha = al; cx.font = font; cx.fillStyle = OP.TEXT_COL; cx.fillText(txt, W / 2, y);
    }

    st.draw = function (cx) {
      const t = st.t; st.say = '';
      cx.save();
      cx.fillStyle = OP.BG; cx.fillRect(0, 0, W, H);
      cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
      if (st.gated) {
        // press to begin: the studio V, dim, and the prompt
        cx.globalAlpha = 0.35; cx.drawImage(logo, W / 2 - logo.width / 2, H / 2 - logo.height / 2 - 40);
        cx.globalAlpha = 0.6 + 0.4 * Math.sin(st.gt * 3.2); cx.font = small() ? OP.PHONE_FONT : OP.PROMPT_FONT; cx.fillStyle = OP.TEXT_COL;
        if (!up()) cx.fillText(small() ? TEXT.TAP_BEGIN : TEXT.OP_TAP, W / 2, H - 90);
      } else if (t < OP.T_FRAME) {
        // studio V: fade in, spark flash, fade out
        const a = band(t, OP.T_IDENT, OP.T_FRAME - 0.1, 0.6);
        const sc = 0.92 + 0.08 * easeOut(t / 1.2);
        cx.globalAlpha = a;
        const lw = logo.width * sc, lh = logo.height * sc;
        cx.drawImage(logo, W / 2 - lw / 2, H / 2 - lh / 2 - 10, lw, lh);
        const fl = band(t, 0.9, 1.5, 0.3);
        if (fl > 0) {
          cx.globalAlpha = fl; const k = 0.8 + fl * 0.8, sw = 160 * k;
          cx.drawImage(spark, W / 2 - sw / 2, H / 2 - lh / 2 - 10 + lh * LOGO_CONFIG.V_SHARE_ALONE * 0.96 - sw / 2, sw, sw);
        }
      } else if (t < OP.T_TITLE) {
        // the empty frame: bright alone, dim while the rivals duel, bright again when one is left
        const fx = W / 2 - fr.frame.width / 2, fy = 190 - fr.frame.height / 2;
        let fa = clamp01((t - OP.T_FRAME) / 0.8);
        if (t > OP.T_SEVEN) fa *= 1 - 0.55 * clamp01((t - OP.T_SEVEN) / 0.6) * (1 - clamp01((t - OP.T_TWO) / 0.6));
        const glowA = t < OP.T_SEVEN ? clamp01((t - OP.T_FRAME - 0.8) / 0.6) * (0.6 + 0.25 * Math.sin(t * 4))
          : t > OP.T_TWO + 0.4 ? clamp01((t - OP.T_TWO - 0.4) / 0.6) * (0.75 + 0.25 * Math.sin(t * 4)) : 0;
        if (t >= OP.T_REVEAL) drawTitle(cx, clamp01((t - OP.T_REVEAL) / (OP.SPLIT_GONE - OP.T_REVEAL)), t, false);
        if (glowA > 0 && t < OP.T_CUT) { cx.globalAlpha = glowA; cx.drawImage(fr.glow, fx, fy); }
        if (t < OP.T_CUT) { cx.globalAlpha = fa; cx.drawImage(fr.frame, fx, fy); }
        else {
          // the cut splits the frame along the slash; the halves slide apart and fade, SHAPE UP shows through the gap
          const sp = easeOut((t - OP.T_CUT - 0.04) / 0.9) * OP.SPLIT_PX, fade = 1 - clamp01((t - OP.SPLIT_GONE + 0.8) / 0.8);
          const ux = Math.cos(OP.CUT_ANG), uy = Math.sin(OP.CUT_ANG), nx = -uy, ny = ux, L = 900;
          for (let h = -1; h <= 1; h += 2) {
            if (fade <= 0) break;
            cx.save(); cx.translate(h * nx * sp + h * ux * sp * 0.3, h * ny * sp + h * uy * sp * 0.3);
            cx.beginPath();
            cx.moveTo(W / 2 - ux * L, 190 - uy * L); cx.lineTo(W / 2 + ux * L, 190 + uy * L);
            cx.lineTo(W / 2 + ux * L + h * nx * L, 190 + uy * L + h * ny * L); cx.lineTo(W / 2 - ux * L + h * nx * L, 190 - uy * L + h * ny * L);
            cx.closePath(); cx.clip();
            cx.globalAlpha = fade; cx.drawImage(fr.frame, fx, fy); cx.restore();
          }
          // the bright line the slash leaves behind
          const sl = 1 - clamp01((t - OP.T_CUT - 0.1) / 0.7);
          if (sl > 0) {
            cx.globalAlpha = sl; cx.strokeStyle = LOGO_CONFIG.SPARK_COL; cx.lineWidth = 2 + 4 * sl; cx.lineCap = 'round';
            cx.beginPath(); cx.moveTo(W / 2 - ux * 230, 190 - uy * 230); cx.lineTo(W / 2 + ux * 230, 190 + uy * 230); cx.stroke();
          }
        }
        // seven strokes slash in from alternating sides; then duel after duel each one flies into the survivor
        if (t >= OP.T_SEVEN) {
          // survivor state: colours taken so far, and where it is
          let taken = 0;
          for (let j = 0; j < OP.TAKE_ORDER.length; j++) if (t >= OP.T_TAKE + (j + 0.8) * OP.TAKE_EVERY) taken = j + 1;
          const sv = combo[taken], svFromLeft = seed % 2 === 0, svRest = svFromLeft ? 60 : W - 60 - sv.width;
          const toMid = easeOut((t - OP.T_TAKE) / (OP.TAKE_EVERY * OP.TAKE_ORDER.length + 0.3));
          // after the duels: wind up below-left of the frame, aimed along the cut, tremble, then slash through
          const aim = easeOut((t - OP.T_TWO) / 0.8), cut = clamp01((t - OP.T_CUT) / OP.CUT_TIME);
          const dx = Math.cos(OP.CUT_ANG), dy = Math.sin(OP.CUT_ANG);
          const midX = svRest + sv.width / 2 + (W / 2 - svRest - sv.width / 2) * toMid, midY = OP.STROKE_Y0 + seed * OP.STROKE_GAP;
          const trem = t < OP.T_CUT ? Math.sin(t * 47) * 2 * aim : 0;
          const back = OP.CUT_BACK + OP.CUT_DRAW * easeOut((t - OP.T_TWO - 0.8) / (OP.T_CUT - OP.T_TWO - 0.8)) * (1 - cut);
          const go = cut * (back + 760);
          const svCx = midX + (W / 2 - dx * back - midX) * aim + dx * go + trem;
          const svCy = midY + (190 - dy * back - midY) * aim + dy * go;
          const svRot = aim * (OP.CUT_ANG + (seed % 2 === 0 ? 0 : Math.PI)), inF = t >= OP.T_TWO ? 1 : 0, sScale = 1;
          for (let i = 0; i < strokes.length; i++) {
            const t0 = OP.T_SEVEN + i * OP.STROKE_EVERY, k = easeOut((t - t0) / 0.3);
            if (k <= 0) continue;
            const fromLeft = i % 2 === 0, j = slot[i];
            const sc = j < 0 ? sv : strokes[i];
            const rest = fromLeft ? 60 : W - 60 - sc.width;
            let x = fromLeft ? rest - (1 - k) * (sc.width + 80) : rest + (1 - k) * (sc.width + 80);
            let y = OP.STROKE_Y0 + i * OP.STROKE_GAP - sc.height / 2, sw = sc.width, sh = sc.height, a = 1, nameA = 1;
            if (j < 0) {
              // the survivor: slides to the middle, then settles inside the frame
              if (t >= OP.T_TAKE) { sw = sc.width * sScale; sh = sc.height * sScale; x = svCx - sw / 2; y = svCy - sh / 2; }
              nameA = 1 - clamp01((t - OP.T_TAKE) / 0.4);
            } else {
              // a fallen rival: flies into the survivor, shrinking and fading as its colour joins it
              const ta = OP.T_TAKE + j * OP.TAKE_EVERY, p = clamp01((t - ta) / OP.TAKE_EVERY);
              if (p >= 1) continue;
              if (p > 0) {
                const e = p * p;
                sw = sc.width * (1 - 0.75 * e); sh = sc.height * (1 - 0.4 * e);
                x = x + sc.width / 2 + (svCx - x - sc.width / 2) * e - sw / 2;
                y = y + sc.height / 2 + (svCy - y - sc.height / 2) * e - sh / 2;
                a = 1 - e; nameA = 1 - clamp01(p * 3);
              }
            }
            cx.globalAlpha = a;
            if (j < 0 && cut >= 1) continue;
            if (j < 0 && inF > 0) {
              cx.save(); cx.translate(svCx, svCy); cx.rotate(svRot); if (!fromLeft) cx.scale(-1, 1);
              cx.drawImage(sc, -sw / 2, -sh / 2, sw, sh); cx.restore();
            } else if (fromLeft) cx.drawImage(sc, x, y, sw, sh);
            else { cx.save(); cx.translate(x + sw, y); cx.scale(-1, 1); cx.drawImage(sc, 0, 0, sw, sh); cx.restore(); }
            if (nameA > 0) {
              cx.globalAlpha = a * nameA; cx.font = up() ? OP.PHONE_NAME_FONT : small() ? OP.SIDE_NAME_FONT : OP.NAME_FONT; cx.fillStyle = OP.NAME_COL;
              cx.textAlign = fromLeft ? 'left' : 'right';
              cx.fillText(names[i], fromLeft ? x + sw + 8 : x - 8, y + sh / 2 + 5);
              cx.textAlign = 'center';
            }
          }
          // a flash on the survivor as each colour lands
          for (let j = 0; j < OP.TAKE_ORDER.length; j++) {
            const ta = OP.T_TAKE + j * OP.TAKE_EVERY, f = band(t, ta + OP.TAKE_EVERY * 0.7, ta + OP.TAKE_EVERY + 0.2, 0.1);
            if (f > 0) { const s2 = 90 + 40 * f; cx.globalAlpha = f; cx.drawImage(spark, svCx - s2 / 2, svCy - s2 / 2, s2, s2); }
          }
        }
        // impact flash where the slash crosses the frame
        { const f = band(t, OP.T_CUT + 0.06, OP.T_CUT + 0.5, 0.12), s2 = 260; if (f > 0) { cx.globalAlpha = f; cx.drawImage(spark, W / 2 - s2 / 2, 190 - s2 / 2, s2, s2); } }
        // each line shows from its narrator cue until the next line starts
        line(cx, TEXT.OP_FRAME, OP.CUES[1][0] - 0.2, OP.CUES[2][0] - 0.1, OP.LINE_FONT, OP.LINE_Y);
        line(cx, TEXT.OP_SEVEN, OP.CUES[2][0] - 0.1, OP.CUES[3][0] - 0.1, OP.LINE_FONT, OP.LINE_Y);
        line(cx, TEXT.OP_TAKE, OP.CUES[3][0] - 0.1, OP.CUES[4][0] - 0.1, OP.LINE_FONT, OP.LINE_Y);
        line(cx, TEXT.OP_LAST, OP.CUES[4][0] - 0.1, OP.T_REVEAL + 0.6, OP.BIG_FONT, OP.LINE_Y + 8);
        cx.globalAlpha = 0.8; cx.font = small() ? OP.PHONE_FONT : OP.SKIP_FONT; cx.fillStyle = OP.DIM_COL; cx.textAlign = 'right';
        if (!up()) cx.fillText(small() ? TEXT.TAP_SKIP : TEXT.SKIP, W - 16, H - 14);
      } else {
        // title card (already fully shown if the opening played through the cut; fades in after a skip)
        drawTitle(cx, st.revealed ? 1 : clamp01((t - OP.T_TITLE) / 0.5), t, true);
      }
      cx.restore();
    };
    return st;
  }

  // shared drawing kit for the winner's ending (ending.js); read-only helpers, nothing here runs per frame
  const KIT = { PATTERN, rng, makeCanvas, buildStroke, buildFrame, drawSpark, clamp01, easeOut, band };
  root.ShapeTitle = { LOGO_CONFIG, TEXT, PAL, OP, KIT, buildLogo, createOpening };
})(typeof window !== 'undefined' ? window : globalThis);
