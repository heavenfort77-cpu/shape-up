// Shape Up: title logo (and, after leo approves the logo, the opening).
// Own file: index.html wires it in only when the coordinator says index.html is free.
// The logo is drawn ONCE into an offscreen canvas per size (buildLogo), then blitted with one drawImage per frame.
(function (root) {
  'use strict';

  // ===================== LOGO CONFIG =====================
  const LOGO_CONFIG = {
    // random seed for the brush texture, so the logo is identical every load
    SEED: 7,
    // logo box: V height as a share of the box height (the rest holds the wordmark)
    V_SHARE: 0.74,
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
    // leo 2026-12-21: "without shape up below it, the V is my logo": wordmark off, the V fills the box
    WORDMARK: false,
    // V height share of the box when the wordmark is off (room below for the spark glow)
    V_SHARE_ALONE: 0.85,
    // wordmark (player-facing text comes from TEXT below)
    WORD_COL: '#f4ecd8',
    WORD_FONT: '900 {px}px "Arial Black", Impact, system-ui, sans-serif',
    // wordmark height as a share of the box height
    WORD_SHARE: 0.15,
    // brush underline under the wordmark
    UNDERLINE_COL: '#c9962b',
  };
  // player-facing strings
  const TEXT = {
    LOGO_WORD: 'SHAPE UP',
    // opening story, one line per beat (tone written for this game: a gallery with one frame, seven rivals)
    OP_FRAME: 'At the end of the gallery hangs one empty frame.',
    OP_ONE: 'It holds the best painting in the world. Only one.',
    OP_SEVEN: 'Seven styles have come to claim it.',
    OP_TWO: 'There cannot be two bests.',
    OP_FIGHT: 'Paint over every rival. Shape up.',
    // title card after the opening
    GAME_TITLE: 'SHAPE UP',
    PRESS: 'Press Enter or tap',
    SKIP: 'Any key or tap: skip',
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
    const s = Math.round(boxH * (cfg.WORDMARK ? cfg.V_SHARE : cfg.V_SHARE_ALONE)), boxW = Math.round(s * 1.35);
    const c = makeCanvas(boxW, boxH), g = c.getContext('2d'), r = rng(cfg.SEED);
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
    if (!cfg.WORDMARK) return c;
    // wordmark
    const wh = Math.round(boxH * cfg.WORD_SHARE), wy = boxH - wh * 0.35;
    g.font = cfg.WORD_FONT.replace('{px}', String(wh)); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const ww = g.measureText(TEXT.LOGO_WORD).width;
    g.fillStyle = cfg.UNDERLINE_COL; g.beginPath();
    g.moveTo(cx - ww * 0.52, wy + wh * 0.12); g.quadraticCurveTo(cx, wy + wh * 0.02, cx + ww * 0.55, wy + wh * 0.08);
    g.lineTo(cx + ww * 0.5, wy + wh * 0.24); g.quadraticCurveTo(cx, wy + wh * 0.2, cx - ww * 0.5, wy + wh * 0.26); g.closePath(); g.fill();
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, wh * 0.14); g.strokeStyle = cfg.INK; g.strokeText(TEXT.LOGO_WORD, cx, wy);
    g.fillStyle = cfg.WORD_COL; g.fillText(TEXT.LOGO_WORD, cx, wy);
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
    // beat start times in seconds: studio V, empty frame, only one, seven styles, two bests, fight, title card
    T_IDENT: 0, T_FRAME: 2.8, T_ONE: 5.6, T_SEVEN: 8.2, T_TWO: 12.0, T_FIGHT: 14.6, T_TITLE: 17.0,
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
    // clash: how far each stroke shoves toward the centre (px) and how hard it shakes
    CLASH_PUSH: 190, CLASH_SHAKE: 4,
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
    // narration line y in px
    LINE_Y: 470,
    // text fade in/out time in seconds
    FADE: 0.45,
  };
  // ===================== end OPENING CONFIG =====================

  // one horizontal brush stroke in a style, built once (tip to the right)
  function buildStroke(style, len, wid, seed, tip) {
    const pad = Math.ceil(wid * 0.6), c = makeCanvas(len + pad * 2, wid + pad * 2), g = c.getContext('2d');
    const r = rng(seed), bristle = wid * 0.25, u = wid * 0.32, ink = Math.max(2, wid * 0.07);
    g.translate(pad, pad + wid / 2); g.rotate(-Math.PI / 2);
    const ps = (r() * 1e9) | 0;
    g.save(); g.translate(-ink, ink); armPath(g, len, wid, wid * tip, bristle, rng(ps), 1); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill(); g.restore();
    g.save(); armPath(g, len, wid, wid * tip, bristle, rng(ps), 1); g.clip();
    PATTERN[style](g, -wid / 2 - u, -bristle * 3, wid + 2 * u, len + bristle * 4, r, u);
    g.restore();
    armPath(g, len, wid, wid * tip, bristle, rng(ps), 1);
    g.lineJoin = 'round'; g.strokeStyle = LOGO_CONFIG.INK; g.lineWidth = ink; g.stroke();
    g.strokeStyle = LOGO_CONFIG.RIM; g.lineWidth = Math.max(1, ink * 0.3); g.stroke();
    return c;
  }

  // the empty gilded frame and its glow, built once
  function buildFrame() {
    const W = OP.FRAME_W, H = OP.FRAME_H, pad = 60, c = makeCanvas(W + pad * 2, H + pad * 2), g = c.getContext('2d');
    const gl = g.createRadialGradient(W / 2 + pad, H / 2 + pad, 10, W / 2 + pad, H / 2 + pad, W * 0.75);
    gl.addColorStop(0, 'rgba(243,217,139,0.35)'); gl.addColorStop(1, 'rgba(243,217,139,0)');
    const glow = makeCanvas(W + pad * 2, H + pad * 2), gg = glow.getContext('2d');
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
    const logo = buildLogo(OP.IDENT_H), fr = buildFrame();
    const spark = makeCanvas(160, 160); drawSpark(spark.getContext('2d'), 80, 80, 48, LOGO_CONFIG.SPARK_COL);
    const st = { t: 0, atTitle: false, started: false };

    function seen() { try { return localStorage.getItem(OP.SEEN_KEY) === '1'; } catch (e) { return false; } }
    function markSeen() { try { localStorage.setItem(OP.SEEN_KEY, '1'); } catch (e) { /* private mode: play again next time */ } }

    st.begin = function () {
      st.started = true;
      st.t = (!OP.ON || (OP.SKIP_IF_SEEN && seen())) ? OP.T_TITLE : 0;
      st.atTitle = st.t >= OP.T_TITLE;
    };
    st.step = function (dt) {
      if (!st.started) return;
      st.t += dt;
      if (!st.atTitle && st.t >= OP.T_TITLE) { st.atTitle = true; markSeen(); }
    };
    // returns 'skip' (jumped to the title card), 'start' (title card confirmed) or '' (ignored)
    st.input = function () {
      if (!st.started) return '';
      if (st.atTitle) return 'start';
      if (st.t < OP.INPUT_GRACE) return '';
      st.t = OP.T_TITLE; st.atTitle = true; markSeen();
      return 'skip';
    };

    function line(cx, txt, a, b, font, y) {
      const al = band(st.t, a, b, OP.FADE);
      if (al <= 0) return;
      cx.globalAlpha = al; cx.font = font; cx.fillStyle = OP.TEXT_COL; cx.fillText(txt, W / 2, y);
    }

    st.draw = function (cx) {
      const t = st.t;
      cx.save();
      cx.fillStyle = OP.BG; cx.fillRect(0, 0, W, H);
      cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
      if (t < OP.T_FRAME) {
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
        // the empty frame: bright alone, dim once the rivals arrive
        const fx = W / 2 - fr.frame.width / 2, fy = 190 - fr.frame.height / 2;
        let fa = clamp01((t - OP.T_FRAME) / 0.8);
        if (t > OP.T_SEVEN) fa *= 1 - 0.55 * clamp01((t - OP.T_SEVEN) / 0.6);
        const glowA = t < OP.T_SEVEN ? clamp01((t - OP.T_ONE) / 0.6) * (0.75 + 0.25 * Math.sin(t * 4)) : 0;
        if (glowA > 0) { cx.globalAlpha = glowA; cx.drawImage(fr.glow, fx, fy); }
        cx.globalAlpha = fa; cx.drawImage(fr.frame, fx, fy);
        if (t >= OP.T_ONE && t < OP.T_SEVEN) {
          const sw = 110; cx.globalAlpha = band(t, OP.T_ONE + 0.3, OP.T_SEVEN, 0.4);
          cx.drawImage(spark, W / 2 - sw / 2, 190 - sw / 2, sw, sw);
        }
        // seven strokes slash in from alternating sides, clash, then get painted over
        if (t >= OP.T_SEVEN) {
          for (let i = 0; i < strokes.length; i++) {
            const t0 = OP.T_SEVEN + i * OP.STROKE_EVERY, k = easeOut((t - t0) / 0.3);
            if (k <= 0) continue;
            const fromLeft = i % 2 === 0, sc = strokes[i], y = OP.STROKE_Y0 + i * OP.STROKE_GAP - sc.height / 2;
            const rest = fromLeft ? 60 : W - 60 - sc.width;
            let x = fromLeft ? rest - (1 - k) * (sc.width + 80) : rest + (1 - k) * (sc.width + 80);
            // clash: every stroke shoves toward the centre and shakes
            if (t > OP.T_TWO) {
              const c = easeOut((t - OP.T_TWO) / 0.35), sh = Math.sin(t * 60 + i * 2) * OP.CLASH_SHAKE * c;
              x += (fromLeft ? 1 : -1) * c * OP.CLASH_PUSH + sh;
            }
            let a = 1;
            if (t > OP.T_FIGHT) a = 1 - clamp01((t - OP.T_FIGHT - i * 0.12) / 0.5);
            if (a <= 0) continue;
            cx.globalAlpha = a;
            if (fromLeft) { cx.drawImage(sc, x, y); }
            else {
              cx.save(); cx.translate(x + sc.width, y); cx.scale(-1, 1); cx.drawImage(sc, 0, 0); cx.restore();
            }
            cx.font = OP.NAME_FONT; cx.fillStyle = OP.NAME_COL;
            cx.textAlign = fromLeft ? 'left' : 'right';
            cx.fillText(names[i], fromLeft ? x + sc.width + 8 : x - 8, y + sc.height / 2 + 5);
            cx.textAlign = 'center';
          }
        }
        if (t > OP.T_FIGHT) {
          const a = band(t, OP.T_FIGHT + 0.6, OP.T_TITLE + 1, 0.4), sw = 220;
          if (a > 0) { cx.globalAlpha = a; cx.drawImage(spark, W / 2 - sw / 2, 190 - sw / 2, sw, sw); }
        }
        line(cx, TEXT.OP_FRAME, OP.T_FRAME + 0.4, OP.T_ONE, OP.LINE_FONT, OP.LINE_Y);
        line(cx, TEXT.OP_ONE, OP.T_ONE + 0.2, OP.T_SEVEN, OP.LINE_FONT, OP.LINE_Y);
        line(cx, TEXT.OP_SEVEN, OP.T_SEVEN + 0.2, OP.T_TWO, OP.LINE_FONT, OP.LINE_Y);
        line(cx, TEXT.OP_TWO, OP.T_TWO + 0.4, OP.T_FIGHT, OP.BIG_FONT, OP.LINE_Y + 8);
        line(cx, TEXT.OP_FIGHT, OP.T_FIGHT + 0.4, OP.T_TITLE, OP.LINE_FONT, OP.LINE_Y);
        cx.globalAlpha = 0.8; cx.font = OP.SKIP_FONT; cx.fillStyle = OP.DIM_COL; cx.textAlign = 'right';
        cx.fillText(TEXT.SKIP, W - 16, H - 14);
      } else {
        // title card: game name, the seven strokes as a short palette row, prompt
        const a = clamp01((t - OP.T_TITLE) / 0.5);
        cx.globalAlpha = a; cx.font = OP.TITLE_FONT;
        cx.lineJoin = 'round'; cx.lineWidth = 10; cx.strokeStyle = LOGO_CONFIG.INK;
        cx.strokeText(TEXT.GAME_TITLE, W / 2, 230); cx.fillStyle = OP.TEXT_COL; cx.fillText(TEXT.GAME_TITLE, W / 2, 230);
        for (let i = 0; i < strokes.length; i++) {
          const ch = chips[i];
          cx.drawImage(ch, W / 2 - 3.5 * 112 + i * 112 + (112 - ch.width) / 2, 262);
        }
        cx.globalAlpha = a * (0.55 + 0.45 * Math.sin(t * 3.2)); cx.font = OP.PROMPT_FONT; cx.fillStyle = OP.TEXT_COL;
        cx.fillText(TEXT.PRESS, W / 2, 400);
      }
      cx.restore();
    };
    return st;
  }

  root.ShapeTitle = { LOGO_CONFIG, TEXT, PAL, OP, buildLogo, createOpening };
})(typeof window !== 'undefined' ? window : globalThis);
