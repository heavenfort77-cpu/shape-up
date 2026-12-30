// Shape Up: the winner's ending (after the Arcade ladder) and the defeat scene (every lost Arcade fight).
// Counterpart of the opening (title.js): the same gilded frame and style strokes, from ShapeTitle.KIT.
// Everything is built once in create*(); per frame = drawImage, one arc/rect clip per growing region, fillText.
// Logic advances only in step(dt); draw(cx) only reads state. Hooks: onStart, onCue(name), onSkip.
(function (root) {
  'use strict';

  // ===================== ENDING CONFIG =====================
  const EN = {
    // leo 2026-12-22 "have each loser colour in the shape of the winner fill canvas": no figure; the whole canvas is one
    // painting drawn in the winner's art shape, and each beaten rival's COLOURS (never its pattern) fill one part of it.
    // frame (outer px) and centre: wide, as big as the screen allows with the name below
    FRAME_W: 904, FRAME_H: 436, FRAME_CX: 480, FRAME_CY: 228,
    // painting inside the frame (px), inset by the frame border
    PAINT_INSET: 22,
    // leo 2026-12-22: the ending plays the winner's own fight music, so its beats are counted in that track's beats (4/4,
    // beat 0 = the music's first downbeat at the start). Beat of: winner's bloom, first rival (then one every 2 beats), the name (on a bar line)
    W_BEAT: 4, RIVAL_BEAT: 6, RIVAL_STEP: 4, NAME_BEAT: 36,
    // the prompt shows this many beats after the name (2 bars); tempo if the game passes none
    HOLD_BEATS: 8, BPM_DEFAULT: 144,
    // narrator cue beats, from the interim clip lengths (voice thread 12-22 11:38: speech e_over 2.40 s, e_hand 3.68 s,
    // e_left 4.87 s) with a breath of >= 0.3 s at the fastest track (152 bpm); final numbers follow with the re-recorded names
    E1_BEAT: 2, E2_BEAT: 10, E3_BEAT: 21,
    // frame fade-in (s)
    T_FRAME: 0,
    // painting inside the frame (px) is inset by the frame border: PAINT_INSET above
    // each style's 3 main colours (dark, mid, light), from its art; a rival lends only these to the winner's painting
    COLS: {
      swirl: ['#1d3c6e', '#4f86c6', '#f1dc72'], grid: ['#2348a0', '#e03128', '#f5d10e'], constellation: ['#3c8fc9', '#e0592a', '#f2c230'],
      mosaic: ['#7a5212', '#c9962b', '#f4dc84'], wave: ['#1f3f78', '#5a86b8', '#e9e4cc'], howl: ['#7a2717', '#c3561e', '#f0a040'],
      dot: ['#3f7f6a', '#e2785a', '#e8d26a'],
    },
    // brush: stroke spacing (px grid the strokes start on), length steps x step px along the flow, width range (px)
    BRUSH_GAP: 5, BRUSH_STEPS: 6, BRUSH_STEP: 4, BRUSH_W0: 3.5, BRUSH_W1: 6,
    // width (px) of the darker paint ridge under each stroke
    BRUSH_EDGE: 1.6,
    // Nocturne's canvas: the six great swirls (fractions of the canvas: x, y, radius by height), in the order the rivals
    // fell; the last rival beaten gets the largest, the focal swirl. Between them flows the winner's own night sky.
    SWIRLS: [[0.07, 0.8, 0.15], [0.93, 0.76, 0.17], [0.63, 0.8, 0.19], [0.17, 0.27, 0.22], [0.8, 0.3, 0.27], [0.4, 0.46, 0.36]],
    // Nocturne's own night sky: stroke colours and how often each is used (dark, mid, light blue, pale streak, star yellow)
    SKY: ['#1b3566', '#3f6fae', '#6d9bd3', '#a9c8ea', '#f1dc72'], SKY_W: [0.3, 0.38, 0.2, 0.09, 0.03],
    // in a rival's swirl, every other ring is the winner's own blue, so the swirls melt into the sky (0..1 share of blue)
    SWIRL_SKY_MIX: 0.45,
    // ---- the other six canvases (fractions of the painting; rival index = order beaten, 5 = last = the biggest) ----
    // Quadra: blocks [x0, y0, x1, y1, who]: who 0..5 = rival, -1 cream, -2 winner red/blue, -3 winner red, -4 winner yellow
    GRID_CELLS: [[0, 0, 0.22, 0.42, 2], [0, 0.42, 0.22, 0.74, -1], [0, 0.74, 0.22, 1, -3], [0.22, 0, 0.58, 0.62, 5], [0.22, 0.62, 0.4, 1, -1], [0.4, 0.62, 0.58, 1, 1],
      [0.58, 0, 0.78, 0.3, -4], [0.58, 0.3, 0.78, 0.78, 3], [0.58, 0.78, 0.78, 1, -1], [0.78, 0, 1, 0.5, 4], [0.78, 0.5, 1, 0.72, 0], [0.78, 0.72, 1, 1, -2]],
    // Quadra's black bars (px)
    GRID_BAR: 10,
    // Vektor: shapes [kind c/t/s, x, y, size by height, angle]
    KAND_SHAPES: [['t', 0.53, 0.2, 0.14, 0.3], ['c', 0.07, 0.22, 0.13], ['s', 0.56, 0.76, 0.14, 0.25], ['c', 0.88, 0.72, 0.2], ['t', 0.76, 0.38, 0.3, -0.2], ['c', 0.3, 0.5, 0.4]],
    // Vektor's own lines [x0, y0, x1, y1, colour, width] and arcs [x, y, r, a0, a1, colour, width]
    KAND_LINES: [[0.02, 0.9, 0.62, 0.04, '#14110f', 3], [0.45, 0.98, 0.98, 0.1, '#14110f', 2], [0.1, 0.06, 0.95, 0.55, '#efe6d0', 1.5], [0.62, 0.55, 0.99, 0.95, '#14110f', 4]],
    KAND_ARCS: [[0.56, 0.5, 0.55, 3.6, 5.2, '#e0592a', 3], [0.15, 0.85, 0.25, 4.0, 6.0, '#f2c230', 2.5]],
    // Gilda: panels [kind r/e, x0, y0, x1, y1] and gold spirals [x, y, radius by height]
    GILDA_PANELS: [['e', 0.62, 0.66, 0.74, 0.94], ['e', 0.84, 0.6, 0.97, 0.94], ['e', 0.05, 0.58, 0.22, 0.94], ['e', 0.06, 0.08, 0.24, 0.5], ['r', 0.71, 0.08, 0.85, 0.56], ['e', 0.3, 0.06, 0.58, 0.96]],
    GILDA_SPIRALS: [[0.63, 0.28, 0.09], [0.93, 0.25, 0.08], [0.27, 0.92, 0.05], [0.79, 0.62, 0.06], [0.26, 0.52, 0.05], [0.61, 0.52, 0.06], [0.95, 0.5, 0.04], [0.45, 0.02, 0.0], [0.03, 0.53, 0.035], [0.78, 0.94, 0.04]],
    // Namiko: swells back to front [base y, amplitude, wavelength px, phase] (rivals 0..4; from SWELL_FRONT on they stand in front
    // of the great wave); the great wave's back curve [c1x, c1y, c2x, c2y, crest x, crest y] (rival 5); far mountain [x, top y, height]
    // the one great wave in unit space (u right, v down: 0 crest top, 1 waterline): start point then bezier segments
    // [c1u, c1v, c2u, c2v, u, v]: broad back, crest, lip over to its tip, hook under, the hollow, the falling front face
    WAVE_PATH: [[-0.6, 1.0], [0.1, 0.95, 0.4, 0.1, 0.62, 0.0], [0.76, -0.07, 0.9, 0.06, 0.93, 0.24], [0.95, 0.36, 0.86, 0.42, 0.8, 0.34],
      [0.76, 0.3, 0.73, 0.4, 0.75, 0.52], [0.78, 0.72, 0.92, 0.9, 1.05, 1.0]],
    // wave height as a share of its width; the curl centre [u, v, radius] the strokes turn round
    WAVE_H: 0.56, WAVE_CURL: [0.72, 0.2, 0.3],
    // copies back to front, rival 0 (first beaten, smallest) .. 5 (last beaten, biggest): [left x, waterline y, width] by canvas
    WAVE_COPIES: [[0.84, 0.48, 0.15], [0.74, 0.6, 0.19], [0.82, 0.8, 0.22], [0.64, 0.75, 0.25], [0.5, 0.97, 0.34], [-0.04, 1.06, 0.72]],
    // foam curls per copy along the crest and lip; near-sea top (share of height)
    WAVE_FOAM: 22, SEA_Y: 0.9,
    FUJI: [0.6, 0.5, 0.16],
    // Wail: bands top to bottom [who, thickness]: who 0..5 = rival, -1 = the winner's sky, -2 = the dark fjord
    HOWL_BANDS: [[-1, 1.0], [0, 0.55], [-1, 0.9], [2, 0.7], [-1, 0.8], [4, 0.95], [-1, 0.7], [5, 1.3], [-1, 0.7], [3, 0.8], [-1, 0.6], [1, 0.6], [-2, 1.8]],
    // Pointelle: soft areas [x, y, half-width, half-height]
    DOT_AREAS: [[0.89, 0.82, 0.08, 0.13], [0.4, 0.84, 0.09, 0.13], [0.12, 0.76, 0.1, 0.16], [0.86, 0.28, 0.11, 0.2], [0.24, 0.32, 0.14, 0.22], [0.6, 0.52, 0.2, 0.3]],
    // how far past its radius a swirl's colour reaches, blending into the sky (fraction of radius)
    SWIRL_BLEND: 0.28,
    // a rival's stroke flies in for this long before its colour blooms; a bloom takes this long (s)
    FLY: 0.45, BLOOM: 0.7,
    // inputs ignored this long after the scene starts (the key that won the fight must not skip it)
    INPUT_GRACE: 0.4,
    // flying rival strokes: length and thickness (px)
    CHIP_L: 240, CHIP_W: 34,
    // colours and fonts (fixed strings)
    BG: '#0b0a0d', TEXT_COL: '#f4ecd8', GOLD: '#f3d98b', DIM: '#8f8778', INK: '#120f0d',
    LINE_FONT: 'italic 24px Georgia, "Times New Roman", serif',
    NAME_FONT: 'italic bold 40px Georgia, "Times New Roman", serif',
    SUB_FONT: 'bold 16px system-ui, sans-serif', PHONE_FONT: '600 22px system-ui, sans-serif', PHONE_NAME_FONT: 'bold 34px system-ui, sans-serif',
    PROMPT_FONT: '16px system-ui, sans-serif',
    // text under the frame: centre x, wrap width, narration y (block centre), line step, name / sub / prompt y
    TEXT_CX: 480, TEXT_W: 880, LINE_CY: 486, LINE_STEP: 28, NAME_Y: 490, SUB_Y: 512, PROMPT_Y: 532,
    // text fade (s)
    FADE: 0.4,
    // leo 12-22: winner paintings he approved ("this is good" Nocturne, "ok" the five others, "ok" Namiko v4 at 20:10). Any entry false =
    // a placeholder: tools/ending-check.js FAILS while any entry is false, so it cannot ship by accident
    APPROVED: { swirl: true, grid: true, constellation: true, mosaic: true, wave: true, howl: true, dot: true },
  };
  const DF = {
    // defeat: frame size and centre, beat times (s): drain start, drain end, rest (empty frame, options can show)
    FRAME_W: 300, FRAME_H: 200, FRAME_CX: 400, FRAME_CY: 210,
    T_DRAIN: 0.4, T_DRAINED: 2.2, T_REST: 2.4,
    // game over: the narrator line and a slightly longer scene
    T_REST_OVER: 3.8,
    CUES: [[0, 'DEFEAT']], CUES_OVER: [[0, 'GAMEOVER'], [0.6, 'D1']],
    INPUT_GRACE: 0.25,
    // the player's colour flows out as a stroke to the rival's side
    CHIP_L: 300, CHIP_W: 40, RIVAL_X: 760,
  };
  // every player-facing string
  const END_TEXT = {
    E1: 'The last duel is over.',
    E2: 'Every colour on the wall now answers to one hand.',
    E3: 'Across all the ages, one style is left. Its name is...',
    BEST: 'BEST OF THE BEST',
    PROMPT: 'Enter or tap: back to the menu',
    SKIP: 'Any key or tap: skip',
    TAP_MENU: 'Tap: back to the menu', TAP_SKIP: 'Tap to skip',
    DEF_LINE: '{rival} takes your colour.',
    D1: 'Your colour fades. The frame still waits.',
  };
  // ===================== end ENDING CONFIG =====================

  function kit() { return root.ShapeTitle && root.ShapeTitle.KIT; }

  // ---- painting in the winner's art shape ----
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, j) { return 'rgb(' + Math.round(Math.min(255, Math.max(0, c[0] + j))) + ',' + Math.round(Math.min(255, Math.max(0, c[1] + j))) + ',' + Math.round(Math.min(255, Math.max(0, c[2] + j))) + ')'; }
  // one brush stroke along a flow field: steps x step px, curving with the field
  function stroke(g, x, y, field, steps, step, w, col, hi, edge) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x, y);
    let px = x, py = y;
    for (let k = 0; k < steps; k++) { const a = field(px, py); px += Math.cos(a) * step; py += Math.sin(a) * step; g.lineTo(px, py); }
    // a darker rim under the stroke, like the ridge of thick paint
    if (edge) { g.lineWidth = w + EN.BRUSH_EDGE; g.strokeStyle = edge; g.globalAlpha = 0.55; g.stroke(); g.globalAlpha = 1; }
    g.lineWidth = w; g.strokeStyle = col; g.stroke();
    if (hi) { g.lineWidth = w * 0.35; g.strokeStyle = hi; g.globalAlpha = 0.45; g.stroke(); g.globalAlpha = 1; }
  }

  // Nocturne: a night sky of flowing strokes; each rival's colours paint one great swirl (with a star at its heart)
  function paintSwirl(winner, rivals, PW, PH, r) {
    const K = kit(), wc = EN.COLS[winner].map(hexRgb), sky = EN.SKY.map(hexRgb);
    const sw = EN.SWIRLS.map((q, i) => ({ x: q[0] * PW, y: q[1] * PH, R: q[2] * PH, c: EN.COLS[rivals[i]].map(hexRgb), spin: i % 2 ? -1 : 1 }));
    // flow: a gentle wind with long waves, bent into a vortex around each swirl
    const field = (x, y) => {
      let vx = 1, vy = 0.22 * Math.sin(x / 95 + y / 60);
      for (let i = 0; i < sw.length; i++) {
        const q = sw[i], dx = x - q.x, dy = y - q.y, d2 = dx * dx + dy * dy, R2 = q.R * q.R * 1.7;
        const f = Math.exp(-d2 / R2) * 3.2, d = Math.sqrt(d2) + 1e-3;
        vx += (-dy / d * q.spin - dx / d * 0.18) * f; vy += (dx / d * q.spin - dy / d * 0.18) * f;
      }
      return Math.atan2(vy, vx);
    };
    const layers = [], org = [];
    for (let i = 0; i <= sw.length; i++) layers.push(K.makeCanvas(PW, PH));
    const g0 = layers[0].getContext('2d'); g0.fillStyle = css(wc[0], -18); g0.fillRect(0, 0, PW, PH);
    // strokes on a jittered grid, shuffled so they overlap like paint
    const pts = [];
    for (let y = -4; y < PH + 4; y += EN.BRUSH_GAP) for (let x = -6; x < PW + 6; x += EN.BRUSH_GAP) pts.push([x + (r() - 0.5) * EN.BRUSH_GAP, y + (r() - 0.5) * EN.BRUSH_GAP]);
    for (let k = pts.length - 1; k > 0; k--) { const j = (r() * (k + 1)) | 0, t = pts[k]; pts[k] = pts[j]; pts[j] = t; }
    for (const [x, y] of pts) {
      // which swirl owns this spot (blending at the edge by chance, so regions melt into the sky)
      let own = -1, best = 0;
      for (let i = 0; i < sw.length; i++) {
        const q = sw[i], d = Math.hypot(x - q.x, y - q.y) / q.R, p = d < 1 ? 1 : Math.max(0, 1 - (d - 1) / EN.SWIRL_BLEND);
        if (p > 0 && r() < p && p >= best) { best = p; own = i; }
      }
      const w = EN.BRUSH_W0 + r() * (EN.BRUSH_W1 - EN.BRUSH_W0), j = (r() - 0.5) * 26;
      let col, hi;
      if (own < 0) {
        // the winner's sky, picked by weight from its own colours
        let t = r(), k = 0; while (k < sky.length - 1 && t > EN.SKY_W[k]) { t -= EN.SKY_W[k]; k++; }
        col = mix(sky[k], sky[Math.min(sky.length - 1, k + 1)], r() * 0.25);
        hi = css(mix(col, [255, 255, 255], 0.25), 0);
        stroke(g0, x, y, field, EN.BRUSH_STEPS, EN.BRUSH_STEP, w, css(col, j), hi, css(col, j - 55));
      } else {
        // a rival's swirl: dark outside, light toward the heart, in rings
        const q = sw[own], d = Math.hypot(x - q.x, y - q.y) / q.R, ring = 0.5 + 0.5 * Math.sin(d * 12 + q.spin * Math.atan2(y - q.y, x - q.x));
        col = d > 0.6 ? mix(q.c[0], q.c[1], ring * 0.7) : d > 0.3 ? mix(q.c[1], q.c[2], ring * 0.5) : mix(q.c[2], q.c[1], ring * 0.3);
        // the dark rings are the winner's blue: rival colour and night sky braid together
        if (ring < EN.SWIRL_SKY_MIX) col = mix(col, sky[d > 0.6 ? 0 : 1], 0.75);
        hi = css(mix(col, q.c[2], 0.5), 0);
        stroke(layers[own + 1].getContext('2d'), x, y, field, EN.BRUSH_STEPS + 1, EN.BRUSH_STEP, w, css(col, j), hi, css(col, j - 55));
      }
    }
    // each swirl's heart: a spiral line and a star in the rival's light colour, with a halo ring
    for (let i = 0; i < sw.length; i++) {
      const q = sw[i], g = layers[i + 1].getContext('2d');
      g.lineCap = 'round';
      for (let a = 0; a < 3; a++) {
        g.beginPath();
        for (let k = 0; k <= 60; k++) { const t = k / 60, ang = q.spin * (t * 6.2 + a * 2.1), rr = q.R * (0.12 + 0.72 * t); const x = q.x + Math.cos(ang) * rr, y = q.y + Math.sin(ang) * rr * 0.92; k ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.strokeStyle = css(mix(q.c[2], q.c[1], a * 0.3), 0); g.lineWidth = 3 - a * 0.7; g.globalAlpha = 0.55; g.stroke();
      }
      g.globalAlpha = 1;
      const sr = Math.max(7, q.R * 0.13);
      g.fillStyle = css(q.c[2], 10); g.beginPath(); g.arc(q.x, q.y, sr, 0, Math.PI * 2); g.fill();
      g.strokeStyle = css(q.c[1], 0); g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, sr * 1.7, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = css(q.c[2], -20); g.lineWidth = 2; g.globalAlpha = 0.6; g.beginPath(); g.arc(q.x, q.y, sr * 2.4, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      org.push([q.x, q.y]);
    }
    return { layers, org: [[PW * 0.5, PH * 0.5]].concat(org) };
  }

  // ---- the other six art shapes: shared helpers ----
  // tone: dark -> mid -> light along t (0..1) of a style's 3 colours
  function tone(c, t) { return t < 0.5 ? mix(c[0], c[1], t * 2) : mix(c[1], c[2], (t - 0.5) * 2); }
  // a straight-ish stroke at angle a
  function line(g, x, y, a, len, w, col, edge) {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey);
    if (edge) { g.lineWidth = w + EN.BRUSH_EDGE; g.strokeStyle = edge; g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1; }
    g.lineWidth = w; g.strokeStyle = col; g.stroke();
  }
  // a little square tile (mosaic), slightly turned, with darker grout
  function tile(g, x, y, s, a, col, grout) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = grout; g.fillRect(-s / 2 - 0.8, -s / 2 - 0.8, s + 1.6, s + 1.6);
    g.fillStyle = col; g.fillRect(-s / 2, -s / 2, s, s); g.restore();
  }
  function dot(g, x, y, rad, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); }
  // the engine: points on a jittered grid, shuffled; spec.own(x, y) gives the rival (0..5) or -1 (the winner's own),
  // spec.paint(g, x, y, own) lays one mark; spec.over(layers, top) adds the shapes' finishing lines
  function paintArt(spec, PW, PH, r) {
    const K = kit(), layers = [];
    for (let i = 0; i <= 6; i++) layers.push(K.makeCanvas(PW, PH));
    const top = K.makeCanvas(PW, PH), g0 = layers[0].getContext('2d');
    spec.base(g0);
    const pts = [], gap = spec.gap, jit = spec.jitter === undefined ? gap : spec.jitter;
    for (let y = -4; y < PH + 4; y += gap) for (let x = -6; x < PW + 6; x += gap) pts.push([x + (r() - 0.5) * jit, y + (r() - 0.5) * jit]);
    if (spec.shuffle !== false) for (let k = pts.length - 1; k > 0; k--) { const j = (r() * (k + 1)) | 0, t = pts[k]; pts[k] = pts[j]; pts[j] = t; }
    const gs = layers.map(c => c.getContext('2d'));
    // a flat underpaint per shape, so no ground shows between strokes
    if (spec.pre) spec.pre(gs);
    for (const [x, y] of pts) { const o = spec.own(x, y); spec.paint(gs[o + 1], x, y, o); }
    if (spec.over) spec.over(gs, top.getContext('2d'));
    return { layers, top, org: [[PW * 0.5, PH * 0.5]].concat(spec.org) };
  }

  // Quadra: a balanced grid of blocks behind thick black bars; each rival's colours paint one block
  function paintGrid(winner, rivals, PW, PH, r) {
    const wc = EN.COLS[winner].map(hexRgb), cream = hexRgb('#f1ece0'), rc = rivals.map(id => EN.COLS[id].map(hexRgb));
    const C = EN.GRID_CELLS.map(q => ({ x0: q[0] * PW, y0: q[1] * PH, x1: q[2] * PW, y1: q[3] * PH, who: q[4] }));
    const bar = EN.GRID_BAR;
    const cellAt = (x, y) => { x = Math.min(PW - 0.5, Math.max(0, x)); y = Math.min(PH - 0.5, Math.max(0, y)); for (const c of C) if (x >= c.x0 && x < c.x1 && y >= c.y0 && y < c.y1) return c; return C[0]; };
    return paintArt({
      gap: 5, base: g => { g.fillStyle = css(cream, 0); g.fillRect(0, 0, PW, PH); },
      own: (x, y) => { const c = cellAt(x, y); return c.who >= 0 && x > c.x0 + bar / 2 && x < c.x1 - bar / 2 && y > c.y0 + bar / 2 && y < c.y1 - bar / 2 ? c.who : -1; },
      paint: (g, x, y, o) => {
        const c = cellAt(x, y), vert = (c.y1 - c.y0) > (c.x1 - c.x0), a = (vert ? Math.PI / 2 : 0) + (r() - 0.5) * 0.06;
        let col;
        if (o >= 0) col = tone(rc[o], 0.3 + r() * 0.45);
        else col = c.who === -2 ? tone(wc, 0.25 + r() * 0.5) : c.who === -3 ? mix(wc[1], cream, r() * 0.15) : c.who === -4 ? tone(wc, 0.75 + r() * 0.25) : mix(cream, [255, 255, 255], r() * 0.5);
        // keep the stroke inside its block (the bars are thin)
        const j = (r() - 0.5) * 16, len = 14 + r() * 14;
        const sx = vert ? x : Math.min(x, c.x1 - len - 3), sy = vert ? Math.min(y, c.y1 - len - 3) : y;
        line(g, Math.max(c.x0 + 2, sx), Math.max(c.y0 + 2, sy), a, len, 4 + r() * 3, css(col, j), css(col, j - 30));
      },
      pre: gs => {
        for (const c of C) {
          const col = c.who >= 0 ? tone(rc[c.who], 0.5) : c.who === -2 ? tone(wc, 0.5) : c.who === -3 ? wc[1] : c.who === -4 ? wc[2] : cream;
          const g = gs[c.who >= 0 ? c.who + 1 : 0]; g.fillStyle = css(col, 0); g.fillRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
        }
      },
      over: (gs, t) => {
        t.strokeStyle = '#14110f'; t.lineWidth = bar; t.lineJoin = 'miter';
        for (const c of C) t.strokeRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
        t.lineWidth = 1.5; t.strokeStyle = '#3a332c'; t.globalAlpha = 0.5;
        for (const c of C) t.strokeRect(c.x0 + 2, c.y0 + 2, c.x1 - c.x0 - 4, c.y1 - c.y0 - 4);
        t.globalAlpha = 1;
      },
      org: [0, 1, 2, 3, 4, 5].map(i => { const c = C.find(q => q.who === i); return [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2]; }),
    }, PW, PH, r);
  }

  // Vektor: circles, triangles and a checkered square float on a dark ground, crossed by lines and arcs
  function paintConstellation(winner, rivals, PW, PH, r) {
    const wc = EN.COLS[winner].map(hexRgb), ground = hexRgb('#1d2232'), rc = rivals.map(id => EN.COLS[id].map(hexRgb));
    const S = EN.KAND_SHAPES.map(q => ({ k: q[0], x: q[1] * PW, y: q[2] * PH, s: q[3] * PH, a: q[4] || 0 }));
    const inside = (q, x, y) => {
      const dx = x - q.x, dy = y - q.y;
      if (q.k === 'c') return Math.hypot(dx, dy) < q.s;
      const ca = Math.cos(-q.a), sa = Math.sin(-q.a), u = dx * ca - dy * sa, v = dx * sa + dy * ca;
      if (q.k === 's') return Math.abs(u) < q.s && Math.abs(v) < q.s;
      return v < q.s * 0.8 && v > -q.s && Math.abs(u) < (v + q.s) * 0.62;
    };
    const spath = (g, q) => {
      g.beginPath();
      if (q.k === 'c') { g.arc(q.x, q.y, q.s, 0, Math.PI * 2); return; }
      const pts = q.k === 's' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[0, -1], [0.62 * 1.8, 0.8], [-0.62 * 1.8, 0.8]];
      for (let k = 0; k < pts.length; k++) { const u = pts[k][0] * q.s, v = pts[k][1] * q.s, x = q.x + u * Math.cos(q.a) - v * Math.sin(q.a), y = q.y + u * Math.sin(q.a) + v * Math.cos(q.a); k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath();
    };
    return paintArt({
      gap: 5, base: g => { g.fillStyle = css(ground, 0); g.fillRect(0, 0, PW, PH); },
      own: (x, y) => { for (let i = 0; i < S.length; i++) if (inside(S[i], x, y)) return i; return -1; },
      pre: gs => { for (let i = 0; i < S.length; i++) { spath(gs[i + 1], S[i]); gs[i + 1].fillStyle = css(tone(rc[i], 0.5), 0); gs[i + 1].fill(); } },
      paint: (g, x, y, o) => {
        const j = (r() - 0.5) * 18;
        if (o < 0) {
          const t = r(), col = t < 0.8 ? mix(ground, hexRgb('#2c3550'), r()) : t < 0.95 ? mix(ground, wc[0], 0.5) : mix(hexRgb('#efe6d0'), ground, 0.6);
          line(g, x, y, -0.5 + 0.3 * Math.sin(x / 140 + y / 90), 10 + r() * 8, 3.5 + r() * 2, css(col, j), css(col, j - 25)); return;
        }
        const q = S[o], c = rc[o], dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy) / q.s;
        let col, a;
        if (q.k === 'c') { const ring = Math.floor(d * 5); col = ring === 0 ? tone(c, 0.92) : tone(c, ring % 2 ? 0.2 + r() * 0.1 : 0.6 + r() * 0.15); a = Math.atan2(dy, dx) + Math.PI / 2; }
        else if (q.k === 's') { const ca = Math.cos(-q.a), sa = Math.sin(-q.a), u = (dx * ca - dy * sa) / q.s, v = (dx * sa + dy * ca) / q.s; const ch = (Math.floor((u + 1) * 1.5) + Math.floor((v + 1) * 1.5)) % 2; col = tone(c, ch ? 0.85 : 0.3); a = q.a; }
        else { const v = (dy + q.s) / (1.8 * q.s); col = tone(c, 0.2 + v * 0.75); a = q.a; }
        line(g, x, y, a + (r() - 0.5) * 0.2, 8 + r() * 6, 3.5 + r() * 2, css(col, j), css(col, j - 35));
      },
      over: (gs, t) => {
        // clean geometric edges: each shape's strokes are cut to the shape, smaller shapes in front cut the ones behind
        for (let i = 0; i < S.length; i++) {
          const g = gs[i + 1]; g.globalCompositeOperation = 'destination-in'; spath(g, S[i]); g.fillStyle = '#fff'; g.fill();
          g.globalCompositeOperation = 'destination-out'; for (let f = 0; f < i; f++) { spath(g, S[f]); g.fill(); } g.globalCompositeOperation = 'source-over';
          spath(g, S[i]); g.strokeStyle = css(rc[i][0], -30); g.lineWidth = 1.5; g.stroke();
        }
        t.lineCap = 'round';
        for (const L of EN.KAND_LINES) { t.strokeStyle = L[4]; t.lineWidth = L[5]; t.beginPath(); t.moveTo(L[0] * PW, L[1] * PH); t.lineTo(L[2] * PW, L[3] * PH); t.stroke(); }
        for (const A of EN.KAND_ARCS) { t.strokeStyle = A[5]; t.lineWidth = A[6]; t.beginPath(); t.arc(A[0] * PW, A[1] * PH, A[2] * PH, A[3], A[4]); t.stroke(); }
        for (const q of S) { if (q.k !== 'c') continue; t.strokeStyle = '#14110f'; t.lineWidth = 2; t.globalAlpha = 0.6; t.beginPath(); t.arc(q.x, q.y, q.s, 0, Math.PI * 2); t.stroke(); t.globalAlpha = 1; }
      },
      org: S.map(q => [q.x, q.y]),
    }, PW, PH, r);
  }

  // Gilda: a ground of gold tiles and spirals; each rival's colours fill one ornamented panel framed in gold
  function paintMosaic(winner, rivals, PW, PH, r) {
    const wc = EN.COLS[winner].map(hexRgb), rc = rivals.map(id => EN.COLS[id].map(hexRgb));
    const P = EN.GILDA_PANELS.map(q => ({ k: q[0], x0: q[1] * PW, y0: q[2] * PH, x1: q[3] * PW, y1: q[4] * PH }));
    const inP = (q, x, y) => {
      if (q.k === 'r') return x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1;
      const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, rx = (q.x1 - q.x0) / 2, ry = (q.y1 - q.y0) / 2;
      return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
    };
    const path = (g, q) => { g.beginPath(); if (q.k === 'r') g.rect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); else g.ellipse((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.x1 - q.x0) / 2, (q.y1 - q.y0) / 2, 0, 0, Math.PI * 2); };
    return paintArt({
      gap: 7, jitter: 1.2, shuffle: false, base: g => { g.fillStyle = css(wc[0], 0); g.fillRect(0, 0, PW, PH); },
      own: (x, y) => { for (let i = 0; i < P.length; i++) if (inP(P[i], x, y)) return i; return -1; },
      paint: (g, x, y, o) => {
        const a = (r() - 0.5) * 0.25, j = (r() - 0.5) * 20;
        let col;
        if (o < 0) col = r() < 0.08 ? mix(wc[2], [255, 255, 255], 0.3) : tone(wc, 0.45 + r() * 0.45);
        else {
          const q = P[o], c = rc[o], cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2;
          if (q.k === 'e') { const d = Math.hypot((x - cx) / (q.x1 - q.x0), (y - cy) / (q.y1 - q.y0)) * 2, ring = Math.floor(d * 6); col = ring === 0 ? tone(c, 0.95) : tone(c, ring % 2 ? 0.25 : 0.7) ; if (ring % 3 === 2) col = mix(col, wc[2], 0.5); }
          else { const ch = (Math.floor(x / 28) + Math.floor(y / 28)) % 2; col = tone(c, ch ? 0.7 + r() * 0.1 : 0.45 + r() * 0.1); if (r() < 0.12) col = mix(col, wc[2], 0.6); }
        }
        tile(g, x, y, 5.6, a, css(col, j), css(col, -60));
      },
      over: (gs, t) => {
        for (const q of P) { path(t, q); t.strokeStyle = css(wc[2], 0); t.lineWidth = 4; t.stroke(); t.strokeStyle = css(wc[0], -20); t.lineWidth = 1.5; t.stroke(); }
        t.lineCap = 'round';
        for (const sp of EN.GILDA_SPIRALS) {
          const x0 = sp[0] * PW, y0 = sp[1] * PH, R = sp[2] * PH;
          t.beginPath(); for (let k = 0; k <= 50; k++) { const tt = k / 50, ang = tt * 9.5, rr = R * tt; const x = x0 + Math.cos(ang) * rr, y = y0 + Math.sin(ang) * rr; k ? t.lineTo(x, y) : t.moveTo(x, y); }
          t.strokeStyle = css(wc[0], -30); t.lineWidth = 3.5; t.stroke(); t.strokeStyle = css(wc[2], 0); t.lineWidth = 1.6; t.stroke();
        }
      },
      org: P.map(q => [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2]),
    }, PW, PH, r);
  }

  // Namiko: one sea. Long swells cross the full width back to front, each in one rival's colours fading into Namiko's
  // blue in its trough, with contour lines and a foam edge; one great wave (the last rival beaten) rises from the left edge
  // with a broad sloping back and a curling lip of thick foam; a calm pale sky and the far mountain to the right.
  function paintWave(winner, rivals, PW, PH, r) {
    // one great wave drawn well, repeated at smaller scales behind it (leo 12-22: "stack scale down version on it and repeat");
    // each copy wears one beaten rival's colours, the biggest (front) the last rival beaten; sky, far mountain and sea are Namiko's
    const K = kit(), wc = EN.COLS[winner].map(hexRgb), rc = rivals.map(id => EN.COLS[id].map(hexRgb));
    const C = EN.WAVE_COPIES.map(q => ({ x: q[0] * PW, b: q[1] * PH, w: q[2] * PW, h: q[2] * PW * EN.WAVE_H }));
    // unit wave: u right, v down (0 = crest top, 1 = waterline); the back starts far left of the box
    const P = EN.WAVE_PATH;
    const wpath = (g, c, grow) => {
      const X = u => c.x + u * c.w, Y = v => c.b - (1 - v) * c.h - (grow || 0);
      // its foot runs back down to the near sea on the left as a long low swell (no edges in the open), then the back rises
      const sy = PH * EN.SEA_Y + 8, fx = X(P[0][0]) - (sy - c.b) * 2.5;
      g.beginPath(); g.moveTo(-10, sy); g.lineTo(fx, sy); g.bezierCurveTo(fx + (X(P[0][0]) - fx) * 0.5, sy, X(P[0][0]) - c.w * 0.1, Y(P[0][1]), X(P[0][0]), Y(P[0][1]));
      for (let i = 1; i < P.length; i++) { const q = P[i]; g.bezierCurveTo(X(q[0]), Y(q[1]), X(q[2]), Y(q[3]), X(q[4]), Y(q[5])); }
      // below its waterline the copy runs on as a swell to the right, down into the near sea
      g.bezierCurveTo(X(1.2), c.b + c.h * 0.06, X(1.5), c.b + c.h * 0.1, X(2.2), c.b + c.h * 0.12); g.lineTo(X(2.2), PH + 40); g.lineTo(-10, PH + 40); g.closePath();
    };
    // foam scallops along the outer crest: from high on the back over the top to the lip tip [x, y, radius]
    const foam = c => {
      const X = u => c.x + u * c.w, Y = v => c.b - (1 - v) * c.h, out = [], n = EN.WAVE_FOAM;
      for (let i = 0; i < n; i++) {
        const tt = i / (n - 1), first = tt < 0.3, st = first ? 0.8 + (tt / 0.3) * 0.2 : (tt - 0.3) / 0.7 * 0.92, s0 = first ? P[0] : P[1], seg = first ? P[1] : P[2];
        const p0 = s0.length === 2 ? s0 : [s0[4], s0[5]], m = 1 - st, bz = (a0, a1, a2, a3) => m * m * m * a0 + 3 * m * m * st * a1 + 3 * m * st * st * a2 + st * st * st * a3;
        out.push([X(bz(p0[0], seg[0], seg[2], seg[4])), Y(bz(p0[1], seg[1], seg[3], seg[5])), Math.max(2, c.h * (0.042 - tt * 0.022))]);
      }
      return out;
    };
    const seaY = x => PH * EN.SEA_Y + PH * 0.012 * Math.sin(x / 38) + PH * 0.008 * Math.sin(x / 15 + 1.3);
    // ownership, front to back: Namiko's near sea, then copies 5..0 (biggest in front), else sky (-1)
    const masks = C.map(c => { const m = K.makeCanvas(PW, PH), q = m.getContext('2d'); q.fillStyle = '#fff'; wpath(q, c); q.fill(); return q.getImageData(0, 0, PW, PH).data; });
    const own = new Int8Array(PW * PH).fill(-1);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (y > seaY(x)) continue;
      for (let k = 5; k >= 0; k--) if (masks[k][(y * PW + x) * 4 + 3] > 127) { own[y * PW + x] = k; break; }
    }
    const ownAt = (x, y) => { const xi = Math.min(PW - 1, Math.max(0, x | 0)), yi = Math.min(PH - 1, Math.max(0, y | 0)); return own[yi * PW + xi]; };
    const CU = EN.WAVE_CURL, M = EN.FUJI, mx = M[0] * PW, my = M[1] * PH, mh = M[2] * PH;
    return paintArt({
      gap: 4, base: g => { g.fillStyle = css(wc[2], 0); g.fillRect(0, 0, PW, PH); },
      own: ownAt,
      pre: gs => { for (let k = 0; k < 6; k++) { gs[k + 1].fillStyle = css(mix(tone(rc[k], 0.35), wc[0], 0.35), 0); gs[k + 1].fillRect(0, 0, PW, PH); } },
      paint: (g, x, y, o) => {
        const j = (r() - 0.5) * 12;
        if (o < 0) {
          if (y > seaY(x)) { const col = mix(wc[0], wc[1], 0.25 + r() * 0.35); line(g, x - 6, y, (r() - 0.5) * 0.1, 14 + r() * 8, 3 + r() * 1.5, css(col, j), css(col, j - 25)); return; }
          const inM = y > my && y < my + mh && Math.abs(x - mx) < (y - my) * 1.7;
          const col = inM ? ((y - my) < mh * 0.3 ? mix(wc[2], [255, 255, 255], 0.5) : mix(wc[1], wc[2], 0.15 + r() * 0.2)) : y < PH * 0.08 ? mix(hexRgb('#c4c0b0'), wc[2], r() * 0.5) : mix(wc[2], hexRgb('#e6d7ad'), r() * 0.5);
          line(g, x, y, (r() - 0.5) * 0.08, 12 + r() * 10, 3.5 + r() * 2, css(col, j), css(col, j - 20)); return;
        }
        // inside copy o: strokes run up the broad back and turn round the curl into the lip, light toward the crest
        const c = C[o], u = (x - c.x) / c.w, v = 1 - (c.b - y) / c.h;
        const du = u - CU[0], dv = (v - CU[1]) * EN.WAVE_H, dist = Math.hypot(du, dv);
        const wCurl = Math.max(0, Math.min(1, (CU[2] - dist) / (CU[2] * 0.5))) * (v < CU[1] + 0.25 ? 1 : 0);
        const aBack = -1.15 + 0.35 * (1 - v), aCurl = Math.atan2(du, -dv);
        const a = wCurl > 0 ? aBack + (((aCurl - aBack + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * wCurl : aBack;
        const hgt = Math.max(0, Math.min(1, 1 - v)), band = 0.5 + 0.5 * Math.sin((u * 2.2 + v * 1.4) * 9);
        let col = tone(rc[o], 0.18 + hgt * 0.62 + band * 0.14 + (r() - 0.5) * 0.08);
        if (hgt < 0.4) col = mix(col, wc[0], (0.4 - hgt) * 1.3);
        const s = Math.max(0.55, c.w / (PW * 0.6));
        line(g, x, y, a, (12 + r() * 8) * s, (2.6 + r() * 1.6) * s, css(col, j), css(col, j - 35));
      },
      over: (gs, t) => {
        for (let k = 0; k < 6; k++) {
          const c = C[k], g = gs[k + 1], s = c.w / PW, X = u => c.x + u * c.w, Y = v => c.b - (1 - v) * c.h;
          g.save(); wpath(g, c); g.clip(); g.lineCap = 'round';
          // contour lines along the back, inside the wave
          for (let i = 1; i <= 4; i++) {
            const o = i * 0.085; g.beginPath(); g.moveTo(X(P[0][0]), Y(P[0][1] + o * 0.2));
            g.bezierCurveTo(X(P[1][0] + o * 0.3), Y(P[1][1] + o * 0.2), X(P[1][2] + o * 0.2), Y(P[1][3] + o * 1.3), X(P[1][4] - o * 0.25), Y(P[1][5] + o * 1.5));
            g.strokeStyle = css(mix(rc[k][0], wc[0], 0.4), -15); g.lineWidth = Math.max(1, 2.4 * s); g.globalAlpha = 0.55; g.stroke(); g.globalAlpha = 1;
          }
          // a thick white foam mass riding the crest from the back's top over the lip
          g.beginPath(); g.moveTo(X(P[1][4] - 0.28), Y(0.16));
          g.bezierCurveTo(X(P[1][4] - 0.15), Y(0.0), X(P[2][0]), Y(P[2][1]), X(P[2][4]), Y(P[2][5]));
          g.bezierCurveTo(X(P[3][0]), Y(P[3][1]), X(P[3][2]), Y(P[3][3]), X(P[3][4]), Y(P[3][5]));
          g.strokeStyle = css(wc[2], 10); g.lineWidth = Math.max(4, 0.09 * c.h * 2); g.stroke();
          g.restore();
          // the cream outline, as on her card
          g.lineJoin = 'round'; wpath(g, c); g.strokeStyle = css(wc[2], 6); g.lineWidth = Math.max(1.5, 5 * s); g.stroke();
          // the foam breaks into small scalloped curls along the crest up to the lip tip (never round the hook): one way, smaller to the tip
          for (const f of foam(c)) { g.fillStyle = css(wc[2], 14); g.beginPath(); g.arc(f[0], f[1], f[2], 0, Math.PI * 2); g.fill(); }
        }
        // the far mountain, crisp as on her card: blue cone, cream snow cap with a soft jagged edge, a few ridge lines
        const g0 = gs[0], hw = mh * 1.7;
        g0.beginPath(); g0.moveTo(mx - hw, my + mh); g0.lineTo(mx - mh * 0.16, my); g0.lineTo(mx + mh * 0.16, my); g0.lineTo(mx + hw, my + mh); g0.closePath();
        g0.fillStyle = css(mix(wc[1], wc[2], 0.15), 0); g0.fill();
        g0.save(); g0.clip(); g0.fillStyle = css(mix(wc[2], [255, 255, 255], 0.4), 0); g0.beginPath(); g0.moveTo(mx - hw, my - 2);
        for (let i = 0; i <= 8; i++) { const x = mx - mh * 0.62 + i * mh * 0.155; g0.lineTo(x, my + mh * (i % 2 ? 0.36 : 0.26)); }
        g0.lineTo(mx + hw, my - 2); g0.closePath(); g0.fill();
        g0.strokeStyle = css(wc[0], 0); g0.lineWidth = 1.2; g0.globalAlpha = 0.5;
        for (let i = -2; i <= 2; i++) { g0.beginPath(); g0.moveTo(mx + i * mh * 0.2, my + mh * 0.42); g0.lineTo(mx + i * mh * 0.7, my + mh); g0.stroke(); }
        g0.restore(); g0.globalAlpha = 1;
        // Namiko's near sea: cream wave lines like the bottom of her card
        g0.lineCap = 'round';
        for (let i = 0; i < 3; i++) { g0.beginPath(); for (let x = 0; x <= PW; x += 3) { const y = seaY(x) + 6 + i * 13 + 4 * Math.sin(x / 11 + i * 2); x ? g0.lineTo(x, y) : g0.moveTo(x, y); } g0.strokeStyle = css(wc[2], 8); g0.lineWidth = 2.2; g0.stroke(); }
        // clean edges: each rival layer keeps only what it owns, plus its own outline and foam curls where nothing stands in front
        for (let k = 0; k < 6; k++) {
          const m = K.makeCanvas(PW, PH), q = m.getContext('2d'), id = q.createImageData(PW, PH), d = id.data;
          for (let p = 0; p < own.length; p++) if (own[p] === k) d[p * 4 + 3] = 255;
          q.putImageData(id, 0, 0);
          q.lineJoin = 'round'; q.strokeStyle = '#fff'; q.lineWidth = Math.max(2, 5 * C[k].w / PW) + 1; wpath(q, C[k]); q.stroke();
          q.fillStyle = '#fff'; for (const f of foam(C[k])) { q.beginPath(); q.arc(f[0], f[1], f[2] + 0.5, 0, Math.PI * 2); q.fill(); }
          const fr = q.createImageData(PW, PH), e = fr.data;
          for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const o = own[y * PW + x]; if (o > k || y > seaY(x)) e[(y * PW + x) * 4 + 3] = 255; }
          const fm = K.makeCanvas(PW, PH); fm.getContext('2d').putImageData(fr, 0, 0);
          q.globalCompositeOperation = 'destination-out'; q.drawImage(fm, 0, 0); q.globalCompositeOperation = 'source-over';
          gs[k + 1].globalCompositeOperation = 'destination-in'; gs[k + 1].drawImage(m, 0, 0); gs[k + 1].globalCompositeOperation = 'source-over';
        }
      },
      org: C.map(c => [c.x + c.w * 0.45, c.b - c.h * 0.45]),
    }, PW, PH, r);
  }


  // Wail: long bending bands of a burning sky over a dark fjord; each rival's colours run along one band
  function paintHowl(winner, rivals, PW, PH, r) {
    const wc = EN.COLS[winner].map(hexRgb), rc = rivals.map(id => EN.COLS[id].map(hexRgb)), fj = [hexRgb('#141c33'), hexRgb('#2b3a5c'), hexRgb('#4a5f8a')];
    const B = EN.HOWL_BANDS, tot = B.reduce((a, b) => a + b[1], 0), edge = [0];
    for (const b of B) edge.push(edge[edge.length - 1] + b[1] / tot * PH);
    const bend = (k, x) => (k > 0 && k < B.length ? 16 * Math.sin(x / 120 + k * 0.7) + 26 * Math.sin(x / 300 + k * 0.3) * (k / B.length) : 0);
    const bandAt = (x, y) => { for (let k = 0; k < B.length; k++) if (y < edge[k + 1] + bend(k + 1, x)) return k; return B.length - 1; };
    return paintArt({
      gap: 5, base: g => { g.fillStyle = css(wc[1], 0); g.fillRect(0, 0, PW, PH); },
      own: (x, y) => { const k = bandAt(x, y + (r() - 0.5) * 10); return B[k][0] >= 0 ? B[k][0] : -1; },
      paint: (g, x, y, o) => {
        const k = bandAt(x, y), j = (r() - 0.5) * 16, d = (bend(k, x + 4) + bend(k + 1, x + 4) - bend(k, x - 4) - bend(k + 1, x - 4)) / 16;
        let col, a = Math.atan(d);
        if (o >= 0) col = tone(rc[o], 0.3 + 0.3 * Math.sin(x / 80 + k) + r() * 0.35);
        else if (B[k][0] === -2) { col = tone(fj, r() * 0.8); a = Math.atan2(Math.sin(x / 60) * 0.8, 1) + Math.sin(y / 30) * 0.6; }
        else col = tone(wc, 0.35 + r() * 0.6);
        stroke(g, x, y, () => a, 7, 4, 3.5 + r() * 2.5, css(col, j), null, css(col, j - 40));
      },
      org: [0, 1, 2, 3, 4, 5].map(i => { const k = B.findIndex(b => b[0] === i); return [PW * (0.2 + 0.12 * i), (edge[k] + edge[k + 1]) / 2]; }),
    }, PW, PH, r);
  }

  // Pointelle: a field of dots; each rival's colours gather into one soft area, read by the eye as a colour
  function paintDot(winner, rivals, PW, PH, r) {
    const wc = EN.COLS[winner].map(hexRgb), rc = rivals.map(id => EN.COLS[id].map(hexRgb));
    const skyC = ['#9ec3e6', '#e8d26a', '#cfe0ee', '#f1e9c6'].map(hexRgb), landC = ['#3d6a8e', '#7fb069', '#5f9a58', '#9ec3e6'].map(hexRgb);
    const A = EN.DOT_AREAS.map(q => ({ x: q[0] * PW, y: q[1] * PH, rx: q[2] * PW, ry: q[3] * PH }));
    return paintArt({
      gap: 4.2, base: g => { g.fillStyle = '#e9e2c8'; g.fillRect(0, 0, PW, PH); },
      own: (x, y) => {
        let best = -1, bp = 0;
        for (let i = 0; i < A.length; i++) { const q = A[i], d2 = ((x - q.x) / q.rx) ** 2 + ((y - q.y) / q.ry) ** 2, p = Math.exp(-d2 * d2 * 0.7); if (p > bp) { bp = p; best = i; } }
        return r() < bp * 0.97 ? best : -1;
      },
      paint: (g, x, y, o) => {
        const rad = 2.1 + r() * 1.3, j = (r() - 0.5) * 22;
        let col;
        if (o < 0) { const L = y < PH * (0.5 + 0.06 * Math.sin(x / 150)) ? skyC : landC; col = L[(r() * L.length) | 0]; }
        else { const t = r(); col = t < 0.1 ? wc[(r() * 3) | 0] : tone(rc[o], t < 0.35 ? 0.15 : t < 0.7 ? 0.5 : 0.95); }
        dot(g, x, y, rad, css(col, j));
      },
      org: A.map(q => [q.x, q.y]),
    }, PW, PH, r);
  }

  const ART = { swirl: paintSwirl, grid: paintGrid, constellation: paintConstellation, mosaic: paintMosaic, wave: paintWave, howl: paintHowl, dot: paintDot };

  // the painting, built once: layer 0 = the winner's own canvas (whole frame), layers 1..6 = each rival's colours in its
  // part of the winner's art shape, in the order they fell. Returns layers, bloom origins and each layer's share of the canvas.
  function buildPainting(winner, rivals, PW, PH) {
    const K = kit(), r = K.rng(31), art = ART[winner];
    if (!art) throw new Error('ShapeEnding: no canvas painter for ' + winner);
    const pt = art(winner, rivals, PW, PH, r);
    // reach: how far each bloom must grow to cover the canvas from its origin
    pt.reach = pt.org.map(o => Math.hypot(Math.max(o[0], PW - o[0]), Math.max(o[1], PH - o[1])));
    // share of the canvas each rival's colour shows on, and the winner's own share (not under any rival)
    const N = (PW * PH) >> 2, taken = new Uint8Array(N);
    pt.cover = pt.layers.map((c, i) => {
      if (!i) return 0;
      const d = c.getContext('2d').getImageData(0, 0, PW, PH).data; let n = 0;
      for (let k = 3, q = 0; k < d.length; k += 16, q++) if (d[k] > 127) { n++; taken[q] = 1; }
      return n / N;
    });
    let free = 0; for (let q = 0; q < N; q++) if (!taken[q]) free++;
    pt.cover[0] = free / N;
    return pt;
  }

  // word-wrap a line into the text column once (no per-frame work); returns an array of lines
  function wrap(K, txt, font, maxW) {
    const g = K.makeCanvas(4, 4).getContext('2d'); g.font = font;
    const out = []; let cur = '';
    for (const w of txt.split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && g.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; }
    if (cur) out.push(cur); return out;
  }

  function fill(s, map) { return s.replace(/\{(\w+)\}/g, (m, k) => (map[k] !== undefined ? map[k] : m)); }

  function cueRunner(list, onCue) {
    return { i: 0, list, fire(t) { while (this.i < this.list.length && this.list[this.i][0] <= t) { if (onCue) onCue(this.list[this.i][1]); this.i++; } }, end() { this.i = this.list.length; } };
  }

  // ---------------- winner's ending ----------------
  // winnerId: sim painter id; opts: { painters (ShapeSim.PAINTERS), rivals (ids in the order they were beaten), onStart, onCue, onSkip }
  // PHONE1: on an upright phone the words stand under the picture (phone.js shows st.say)
  const up = () => !!root.PHONE && root.PHONE.up, small = () => !!root.PHONE && root.PHONE.small;
  function createEnding(winnerId, opts) {
    opts = opts || {};
    const K = kit(), W = 960, H = 540;
    const ids = (opts.painters || []).map(p => p.id);
    const all = ids.length ? ids : ['swirl', 'grid', 'constellation', 'mosaic', 'wave', 'howl', 'dot'];
    const rivals = (opts.rivals && opts.rivals.length === 6) ? opts.rivals.slice() : all.filter(id => id !== winnerId);
    const nameOf = id => { const p = (opts.painters || []).find(q => q.id === id); return p ? p.name : id; };
    const winName = nameOf(winnerId);
    const L = EN;
    const PW = L.FRAME_W - EN.PAINT_INSET * 2, PH = L.FRAME_H - EN.PAINT_INSET * 2;
    const pt = buildPainting(winnerId, rivals, PW, PH);
    const fr = K.buildFrame(L.FRAME_W, L.FRAME_H);
    const TX = { E1: wrap(K, END_TEXT.E1, EN.LINE_FONT, EN.TEXT_W), E2: wrap(K, END_TEXT.E2, EN.LINE_FONT, EN.TEXT_W), E3: wrap(K, END_TEXT.E3, EN.LINE_FONT, EN.TEXT_W), PROMPT: wrap(K, END_TEXT.PROMPT, EN.PROMPT_FONT, EN.TEXT_W) };
    const chips = rivals.map((id, i) => K.buildStroke(id, EN.CHIP_L, EN.CHIP_W, 300 + i, 0.6));
    const spark = K.makeCanvas(160, 160); K.drawSpark(spark.getContext('2d'), 80, 80, 48, root.ShapeTitle.LOGO_CONFIG.SPARK_COL);
    const fx = L.FRAME_CX - fr.frame.width / 2, fy = L.FRAME_CY - fr.frame.height / 2;
    const px = L.FRAME_CX - PW / 2, py = L.FRAME_CY - PH / 2;
    // all times from the winner's track tempo (opts.bpm = FIGHT[id].bpm in audio.js)
    const B = 60 / (opts.bpm || EN.BPM_DEFAULT);
    const rivalT = []; for (let i = 0; i < 6; i++) rivalT.push((EN.RIVAL_BEAT + i * EN.RIVAL_STEP) * B);
    const T = { PAINT: EN.W_BEAT * B, DONE: (EN.RIVAL_BEAT + 6 * EN.RIVAL_STEP) * B, NAME: EN.NAME_BEAT * B, PROMPT: (EN.NAME_BEAT + EN.HOLD_BEATS) * B };
    const cueList = [[0, 'ENDING'], [EN.E1_BEAT * B, 'E1'], [EN.E2_BEAT * B, 'E2'], [EN.E3_BEAT * B, 'E3'], [T.NAME, 'NAME'], [T.PROMPT, 'HOLD']];
    const st = { t: 0, started: false, held: false, winner: winnerId, name: winName, rivalT, T, cues: cueList, beat: B, cover: pt.cover, rivals, frame: [fx, fy, fr.frame.width, fr.frame.height] };
    const cues = cueRunner(cueList, opts.onCue || null);

    st.begin = function () { st.started = true; st.t = 0; st.held = false; cues.i = 0; if (opts.onStart) opts.onStart(); cues.fire(0); };
    st.step = function (dt) {
      if (!st.started) return;
      st.t += dt; cues.fire(st.t);
      if (!st.held && st.t >= T.PROMPT) st.held = true;
    };
    // 'skip' (jumped to the finished painting), 'done' (player continues: back to the menu), '' (ignored)
    st.input = function () {
      if (!st.started || st.t < EN.INPUT_GRACE) return '';
      if (st.held) return 'done';
      st.t = T.PROMPT; st.held = true; cues.end(); if (opts.onSkip) opts.onSkip();
      return 'skip';
    };

    // a wrapped narration block, centred in the text column
    function line(cx, ls, a, b, font, cy) {
      const al = K.band(st.t, a, b, EN.FADE); if (al <= 0) return;
      if (up()) { st.say = ls === TX.E1 ? END_TEXT.E1 : ls === TX.E2 ? END_TEXT.E2 : END_TEXT.E3; return; }
      cx.globalAlpha = al; cx.font = font; cx.fillStyle = EN.TEXT_COL;
      const y0 = cy - (ls.length - 1) * EN.LINE_STEP / 2;
      for (let k = 0; k < ls.length; k++) cx.fillText(ls[k], EN.TEXT_CX, y0 + k * EN.LINE_STEP);
    }

    st.draw = function (cx) {
      const t = st.t; st.say = '';
      cx.save();
      cx.fillStyle = EN.BG; cx.fillRect(0, 0, W, H);
      cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
      // glow once the painting is complete
      const glowA = K.clamp01((t - T.DONE) / 0.8) * (0.7 + 0.3 * Math.sin(t * 3));
      if (glowA > 0) { cx.globalAlpha = glowA; cx.drawImage(fr.glow, fx, fy); }
      cx.globalAlpha = K.clamp01((t - EN.T_FRAME) / 0.8);
      cx.drawImage(fr.frame, fx, fy);
      // painting: the winner's canvas, then each rival's colours bloom from their place
      for (let i = 0; i < pt.layers.length; i++) {
        const tb = i ? rivalT[i - 1] : T.PAINT, p = K.easeOut((t - tb) / EN.BLOOM);
        if (p <= 0) continue;
        cx.globalAlpha = 1;
        if (p >= 1) { cx.drawImage(pt.layers[i], px, py); continue; }
        cx.save(); cx.beginPath(); cx.rect(px, py, PW, PH); cx.clip();
        cx.beginPath(); cx.arc(px + pt.org[i][0], py + pt.org[i][1], 10 + p * pt.reach[i], 0, Math.PI * 2); cx.clip();
        cx.drawImage(pt.layers[i], px, py); cx.restore();
      }
      // the winner's finishing marks over everything (Quadra's bars, Vektor's lines, Gilda's gold, Namiko's foam)
      if (pt.top) {
        const p = K.easeOut((t - T.PAINT) / EN.BLOOM);
        if (p >= 1) { cx.globalAlpha = 1; cx.drawImage(pt.top, px, py); }
        else if (p > 0) { cx.save(); cx.beginPath(); cx.rect(px, py, PW, PH); cx.clip(); cx.beginPath(); cx.arc(px + pt.org[0][0], py + pt.org[0][1], 10 + p * pt.reach[0], 0, Math.PI * 2); cx.clip(); cx.globalAlpha = 1; cx.drawImage(pt.top, px, py); cx.restore(); }
      }
      // a beaten rival's stroke flies into the frame just before its colour blooms
      for (let i = 0; i < chips.length; i++) {
        const tb = rivalT[i], f = K.clamp01((t - tb + EN.FLY) / EN.FLY);
        if (f <= 0 || f >= 1) continue;
        const ch = chips[i], e = f * f, fromLeft = i % 2 === 0;
        const sx = fromLeft ? -ch.width : W, sy = 90 + (i % 3) * 140;
        const ox = px + pt.org[i + 1][0], oy = py + pt.org[i + 1][1];
        const s = 1 - 0.7 * e, w = ch.width * s, h = ch.height * s;
        const x = sx + (ox - sx) * e, y = sy + (oy - sy) * e;
        cx.globalAlpha = 1 - 0.4 * e;
        if (fromLeft) cx.drawImage(ch, x - w / 2, y - h / 2, w, h);
        else { cx.save(); cx.translate(x + w / 2, y - h / 2); cx.scale(-1, 1); cx.drawImage(ch, 0, 0, w, h); cx.restore(); }
      }
      // a flash on the frame when the painting completes, and when the name lands
      const f1 = K.band(t, T.DONE - 0.1, T.DONE + 0.5, 0.15), f2 = K.band(t, T.NAME, T.NAME + 0.6, 0.15);
      if (f1 > 0) { const s2 = 240; cx.globalAlpha = f1; cx.drawImage(spark, L.FRAME_CX - s2 / 2, L.FRAME_CY - s2 / 2, s2, s2); }
      if (f2 > 0) { const s2 = 200; cx.globalAlpha = f2; cx.drawImage(spark, L.FRAME_CX + PW / 2 - s2 / 2, L.FRAME_CY - PH / 2 - s2 / 2, s2, s2); }
      // narration, then the name
      line(cx, TX.E1, cueList[1][0] - 0.1, cueList[2][0] - 0.1, EN.LINE_FONT, EN.LINE_CY);
      line(cx, TX.E2, cueList[2][0] - 0.1, cueList[3][0] - 0.1, EN.LINE_FONT, EN.LINE_CY);
      line(cx, TX.E3, cueList[3][0] - 0.1, T.NAME + 0.1, EN.LINE_FONT, EN.LINE_CY);
      const na = K.clamp01((t - T.NAME) / 0.35);
      if (na > 0) {
        cx.globalAlpha = na; cx.font = EN.NAME_FONT; cx.lineJoin = 'round'; cx.lineWidth = 6; cx.strokeStyle = EN.INK;
        cx.strokeText(winName, EN.TEXT_CX, EN.NAME_Y); cx.fillStyle = EN.GOLD; cx.fillText(winName, EN.TEXT_CX, EN.NAME_Y);
        cx.font = EN.SUB_FONT; cx.fillStyle = EN.TEXT_COL; if (up()) st.say = END_TEXT.BEST; else cx.fillText(END_TEXT.BEST, EN.TEXT_CX, EN.SUB_Y);
      }
      if (up()) { /* the button under the picture says it */ } else if (st.held) {
        cx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 3.2); cx.font = small() ? EN.PHONE_FONT : EN.PROMPT_FONT; cx.fillStyle = EN.DIM; if (small()) { cx.textAlign = 'right'; cx.fillText(END_TEXT.TAP_MENU, W - 16, H - 14); } else for (let k = 0; k < TX.PROMPT.length; k++) cx.fillText(TX.PROMPT[k], EN.TEXT_CX, EN.PROMPT_Y + k * 22);
      } else {
        cx.globalAlpha = 0.8; cx.font = small() ? EN.PHONE_FONT : EN.PROMPT_FONT; cx.fillStyle = EN.DIM; cx.textAlign = 'right'; cx.fillText(small() ? END_TEXT.TAP_SKIP : END_TEXT.SKIP, W - 16, H - 14);
      }
      cx.restore();
    };
    return st;
  }

  // ---------------- defeat ----------------
  // the player's colour drains out of the frame and flows to the rival; the frame is left empty and waiting.
  // opts: { painters, gameOver (final loss: narrator line), onStart, onCue, onSkip }
  function createDefeat(playerId, rivalId, opts) {
    opts = opts || {};
    const K = kit(), PAL = root.ShapeTitle.PAL, W = 960, H = 540;
    const nameOf = id => { const p = (opts.painters || []).find(q => q.id === id); return p ? p.name : id; };
    const PW = DF.FRAME_W - 44, PH = DF.FRAME_H - 44;
    const fr = K.buildFrame(DF.FRAME_W, DF.FRAME_H);
    const paint = K.makeCanvas(PW, PH), g = paint.getContext('2d');
    g.fillStyle = PAL[playerId].base; g.fillRect(0, 0, PW, PH); K.PATTERN[playerId](g, -10, -10, PW + 20, PH + 20, K.rng(53), 12);
    const mine = K.buildStroke(playerId, DF.CHIP_L, DF.CHIP_W, 400, 0.6), theirs = K.buildStroke(rivalId, DF.CHIP_L, DF.CHIP_W, 401, 0.6);
    const fx = DF.FRAME_CX - fr.frame.width / 2, fy = DF.FRAME_CY - fr.frame.height / 2, px = DF.FRAME_CX - PW / 2, py = DF.FRAME_CY - PH / 2;
    const over = !!opts.gameOver, tRest = over ? DF.T_REST_OVER : DF.T_REST;
    const rivalName = nameOf(rivalId), lineTxt = fill(END_TEXT.DEF_LINE, { rival: rivalName });
    const st = { t: 0, started: false, rest: false };
    const cues = cueRunner(over ? DF.CUES_OVER : DF.CUES, opts.onCue || null);
    st.begin = function () { st.started = true; st.t = 0; st.rest = false; cues.i = 0; if (opts.onStart) opts.onStart(); cues.fire(0); };
    st.step = function (dt) { if (!st.started) return; st.t += dt; cues.fire(st.t); if (!st.rest && st.t >= tRest) st.rest = true; };
    // 'skip' (straight to the empty frame; Retry and Menu can show), 'done' (at rest: the caller handles Retry/Menu), ''
    st.input = function () {
      if (!st.started || st.t < DF.INPUT_GRACE) return '';
      if (st.rest) return 'done';
      st.t = tRest; st.rest = true; cues.end(); if (opts.onSkip) opts.onSkip();
      return 'skip';
    };
    st.draw = function (cx) {
      const t = st.t;
      cx.save();
      cx.fillStyle = '#0b0a0d'; cx.fillRect(0, 0, W, H);
      cx.textAlign = 'center';
      cx.globalAlpha = 1; cx.drawImage(fr.frame, fx, fy);
      // the painting drains from left to right toward the rival
      const d = K.easeOut((t - DF.T_DRAIN) / (DF.T_DRAINED - DF.T_DRAIN));
      if (d < 1) { cx.save(); cx.beginPath(); cx.rect(px + PW * d, py, PW * (1 - d), PH); cx.clip(); cx.drawImage(paint, px, py); cx.restore(); }
      // the rival waits at the right; the player's colour flows out to it as a stroke and joins it
      const ra = K.clamp01(t / 0.3);
      cx.globalAlpha = ra; cx.drawImage(theirs, DF.RIVAL_X - theirs.width * 0.45, DF.FRAME_CY - theirs.height * 0.45, theirs.width * 0.9, theirs.height * 0.9);
      cx.font = up() ? EN.PHONE_NAME_FONT : small() ? EN.PHONE_FONT : EN.SUB_FONT; cx.fillStyle = EN.GOLD; cx.fillText(rivalName, DF.RIVAL_X, DF.FRAME_CY + (up() ? 68 : 50));
      const f = K.clamp01((t - DF.T_DRAIN) / (DF.T_DRAINED - DF.T_DRAIN + 0.2));
      if (f > 0 && f < 1) {
        const e = f * f, x = px + PW + (DF.RIVAL_X - px - PW) * e, s = 0.7 - 0.4 * e;
        cx.globalAlpha = 1 - e; cx.drawImage(mine, x - mine.width * s / 2, DF.FRAME_CY - mine.height * s / 2, mine.width * s, mine.height * s);
      }
      cx.globalAlpha = K.band(t, 0.5, 99, 0.4); cx.font = EN.LINE_FONT; cx.fillStyle = EN.TEXT_COL;
      st.say = over ? END_TEXT.D1 : lineTxt; if (!up()) cx.fillText(st.say, W / 2, 410);
      cx.restore();
    };
    return st;
  }

  root.ShapeEnding = { EN, DF, END_TEXT, createEnding, createDefeat };
})(typeof window !== 'undefined' ? window : globalThis);
