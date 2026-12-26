// Shape Up VS1 (leo 2026-12-23: "currently it is a blue screen with word, the name is good but blue does not sell the theme nor the idea").
// The card before each fight: each half is that painter's own approved painting, facing the rival. The two canvases slam together along a
// slash of ink, and each painter's marks (swirls, blocks, waves, gold tiles, dots...) land on the rival's canvas, as hits do in the fight.
// It is also the loading card, so it is always opaque and cheap: everything is painted once when the fight is picked, a frame is a few drawImage.
// Pictures: game/vs/<id>_<hash>.webp, the select-card paintings at full size. Not there yet = the select card's small copy; neither = the painter's
// colours and marks, drawn in code.
(function (root) {
'use strict';
// ===================== VS CONFIG =====================
const VS_CONFIG = {
  // master switch (false = the old plain card)
  ON: true,
  // folder of the pictures
  DIR: 'vs/',
  // file per painter, written by fixes/vs/export_pictures.py (a hash of the content in the name, so an old copy is never shown)
  FILES: { swirl: 'swirl_7606a00e.webp', grid: 'grid_f368f87b.webp', wave: 'wave_b0f6eafa.webp', mosaic: 'mosaic_006cd574.webp', howl: 'howl_fe39f7f2.webp', dot: 'dot_aad24961.webp', constellation: 'constellation_a9680072.webp' },
  // screen px of the picture on each half, and how much of its outer side is cut off (brings the fighter to the middle of the half)
  PIC_W: 618, PIC_H: 541, CUT: { swirl: 92, grid: 60, wave: 88, mosaic: 36, howl: 88, dot: 50, constellation: 78 },
  // the slash leans: px it is off the middle at the top (right) and the bottom (left)
  LEAN: 40,
  // half width of the ink slash (px), its bristles, and the raw-canvas rim on both sides
  INK_W: 15, BRISTLES: 26, RIM_W: 7, INK: '#14110f', RIM: '#fff6dc',
  // marks each painter throws on the rival's side, how far they fly past the slash (px), and their size (px)
  MARKS: 15, REACH: [18, 104], MARK_R: [13, 34],
  // at face height (px from the top, and down to) marks stay this close to the slash, so no face is painted over
  FACE_Y: [40, 215], FACE_REACH: 34, FACE_R: 20,
  // VS letters: middle (px), height, slant, colours (top, bottom), ink outline width
  VS_X: 480, VS_Y: 338, VS_H: 136, VS_SLANT: -0.2, VS_TOP: '#fff3b0', VS_LOW: '#ffc21a', VS_LINE: 18,
  // name plates: baseline y, distance from the screen side, letter size, plate height
  NAME_Y: 500, NAME_X: 34, NAME_PX: 62, NAME_MAX_W: 330, PLATE_H: 74,
  FONT: '"Arial Black", "Segoe UI Black", Impact, system-ui, sans-serif',
  // seconds: canvases slide in, then the slash and marks land, then the letters settle; all still from the sum on (0.3 s)
  T_SLIDE: 0.13, T_CLASH: 0.09, T_LETTERS: 0.09,
  // px each canvas starts outside its place; letters start this much bigger
  SLIDE: 260, LETTERS_FROM: 1.7,
  // progress bar on a slow download: y, height, text size
  BAR_Y: 528, BAR_H: 12, BAR_PX: 22, BAR_COL: '#ffd84a',
  // KO1 super picture (leo 2026-12-26 "the VS picture sliding in", then "super should not take up such large space"): a small plate at the attacker's
  // own side of the screen, under the bars and above the fighters: width, height, top, lean of its inner end, rim (px)
  // SF6-GUIDE by super level 1, 2, 3: level 1 shows the name only, 2 and 3 the face too. CUT_H is also the row height of the three plates in one picture
  CUT_W: 372, CUT_WS: [262, 372, 372], CUT_H: 78, CUT_HS: [46, 78, 78], CUT_Y: 136, CUT_LEAN: 22, CUT_RIM: 3,
  // picture part: width, size of the painting in it, and the middle of the face per painter (px of the 640 x 560 painting)
  CUT_PIC: 138, CUT_Z: 0.5, FACE: { swirl: [425, 130], grid: [350, 110], wave: [425, 140], mosaic: [325, 120], howl: [390, 95], dot: [370, 105], constellation: [415, 105] },
  // NEW1: the repainted pictures (leo 2026-12-26 "Yes, use both", "Yes to both"): their own cut and face where they differ
  NEW_CUT: { dot: 12 }, NEW_FACE: { grid: [345, 115], mosaic: [330, 130], dot: [372, 120], constellation: [415, 110] },
  // move name: size, longest width, baseline from the plate's top, distance from its inner end; ink outline
  CUT_PX: 27, CUT_NAME_W: 186, CUT_NAME_Y: [32, 49, 49], CUT_NAME_X: 32, CUT_LINE: 6,
  // shares of the freeze it takes to slide in and out, by level (level 3 stays until the freeze ends)
  CUT_IN: [0.4, 0.3, 0.2], CUT_OUT: [0.25, 0.2, 0.06],
  // wait between two background downloads (ms), and between tries of one file
  NEXT_MS: 150, RETRY_MS: 2000, TRIES: 2,
};
// ===================== end VS CONFIG =====================
const K = VS_CONFIG, W = 960, H = 540;
// width of the slash layer (px), centred on the screen
const CLASH_W = 480;
let O = null, bands = null, half = null, clash = null, letters = null, flat = null, fcx = null, flatFor = '', used = '', started = false;
const PIC = [];

// fixed random, so a pairing always looks the same
let seed = 1; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
function R(lo, hi) { return lo + (hi - lo) * rnd(); }
// LOOK1: every picture here has root.LOOK.s times the pixels on a sharp screen; base() starts a painting in screen units
const X = root.LOOK ? root.LOOK.s : 1;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w * X; c.height = h * X; return c; }
function base(k) { k.setTransform(X, 0, 0, X, 0, 0); }
function seam(y) { return W / 2 + K.LEAN * (1 - 2 * y / H); }

// opts: { painters, fx(id) -> [ink, c1, c2, c3], own(id) -> file of the repainted picture or '', card(i) -> small picture or null, busy() -> not in a menu now, warm(im) -> queue its first draw, still() -> no movement wanted }
function init(o) {
  O = o; PIC.length = 0; for (let i = 0; i < o.painters.length; i++) PIC.push({ im: null, tries: 0 });
}
// the canvases and the letters, made once (in the menu, so the first fight does not wait for them)
function ensure() {
  if (half) return;
  half = [canvas(K.PIC_W, H), canvas(K.PIC_W, H)]; bands = [canvas(K.CUT_W, K.CUT_H * 3), canvas(K.CUT_W, K.CUT_H * 3)]; clash = canvas(CLASH_W, H); letters = drawLetters();
  // the finished card as one opaque picture: from the moment all is still, a frame is one drawImage
  flat = canvas(W, H); fcx = flat.getContext('2d', { alpha: false });
}
// called once all fighters are in (after FR.background): the pictures download, decode and get their first draw in the menus only,
// one at a time; one that arrives in a fight waits for the next menu, and the card keeps the small copy
function warm() {
  if (started || !O || !K.ON) return; started = true; ensure(); next();
}
function next() {
  let i = 0; while (i < PIC.length && (PIC[i].im || PIC[i].tries >= K.TRIES)) i++;
  if (i === PIC.length) return;
  if (O.busy()) { setTimeout(next, K.NEXT_MS * 4); return; }
  const p = PIC[i], im = new Image(); p.tries++;
  const ok = () => { p.im = im; O.warm(im); setTimeout(next, K.NEXT_MS); };
  const menu = () => { if (O.busy()) setTimeout(menu, K.NEXT_MS * 4); else im.decode().then(ok, ok); };
  im.onload = menu;
  im.onerror = () => setTimeout(next, K.RETRY_MS);
  im.src = O.own(O.painters[i].id) || K.DIR + K.FILES[O.painters[i].id];
}

// ---------- one mark in a painter's own shape, at 0,0, radius r; f = flight direction (1 right, -1 left) ----------
function mark(k, id, fx, r, f) {
  const c = fx[1 + ((rnd() * 3) | 0)], d = fx[1 + ((rnd() * 3) | 0)]; k.lineCap = k.lineJoin = 'round';
  if (id === 'grid') {
    // Quadra: flat blocks held by black bars
    const w = r * R(1.1, 2.1), h = r * R(0.8, 1.5); k.fillStyle = c; k.fillRect(-w / 2, -h / 2, w, h); k.strokeStyle = fx[0]; k.lineWidth = 6; k.lineJoin = 'miter'; k.strokeRect(-w / 2, -h / 2, w, h);
  } else if (id === 'constellation') {
    // Vektor: sharp triangles and ringed circles
    k.strokeStyle = fx[0]; k.lineWidth = 4;
    if (rnd() < 0.6) { const q = R(0, 6); k.fillStyle = c; k.beginPath(); for (let j = 0; j < 3; j++) k.lineTo(Math.cos(q + j * 2.094) * r * 1.1, Math.sin(q + j * 2.094) * r * 1.1); k.closePath(); k.fill(); k.stroke(); }
    else { k.fillStyle = c; k.beginPath(); k.arc(0, 0, r * 0.8, 0, 6.2832); k.fill(); k.stroke(); k.fillStyle = d; k.beginPath(); k.arc(0, 0, r * 0.4, 0, 6.2832); k.fill(); }
  } else if (id === 'mosaic') {
    // Gilda: a scatter of gold tiles, some with a spiral
    const n = 3, z = r * 0.62; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (rnd() < 0.3) continue; k.fillStyle = fx[0]; k.fillRect((x - 1.5) * z - 1.5, (y - 1.5) * z - 1.5, z, z); k.fillStyle = fx[1 + ((rnd() * 3) | 0)]; k.fillRect((x - 1.5) * z, (y - 1.5) * z, z - 3, z - 3); }
  } else if (id === 'wave') {
    // Namiko: a curling crest with foam claws, breaking the way it flies
    k.scale(f, 1); for (let j = 0; j < 2; j++) { k.strokeStyle = j ? fx[1] : fx[0]; k.lineWidth = j ? r * 0.5 : r * 0.5 + 7; k.beginPath(); k.moveTo(-r * 1.3, r * 0.9); k.bezierCurveTo(-r, -r * 0.6, r * 0.1, -r * 1.1, r * 0.9, -r * 0.2); k.stroke(); }
    k.fillStyle = '#fff'; for (let j = 0; j < 5; j++) { k.beginPath(); k.arc(r * (0.1 + j * 0.22), -r * (0.72 - j * j * 0.05), r * 0.17, 0, 6.2832); k.fill(); }
  } else if (id === 'howl') {
    // Wail: long wavering streaks
    for (let j = -1; j < 2; j++) { const y0 = j * r * 0.42, l = r * R(1.4, 2.2); for (let q = 0; q < 2; q++) { k.strokeStyle = q ? fx[1 + (j + 1)] : fx[0]; k.lineWidth = q ? r * 0.3 : r * 0.3 + 5; k.beginPath(); for (let x = -l; x <= l; x += 6) k.lineTo(x, y0 + Math.sin(x / 13 + j) * r * 0.22); k.stroke(); } }
  } else if (id === 'dot') {
    // Pointelle: a cloud of single dots
    for (let j = 0; j < 26; j++) { const q = j * 2.4, s = Math.sqrt(j / 26) * r * 1.35; k.fillStyle = fx[1 + ((rnd() * 3) | 0)]; k.strokeStyle = fx[0]; k.lineWidth = 1; k.beginPath(); k.arc(Math.cos(q) * s, Math.sin(q) * s, R(2.6, 4.8), 0, 6.2832); k.fill(); k.stroke(); }
  } else {
    // Nocturne: a thick swirl stroke
    for (let j = 0; j < 2; j++) { k.strokeStyle = j ? c : fx[0]; k.lineWidth = j ? r * 0.24 : r * 0.24 + 6; k.beginPath(); for (let q = 0.6; q < 11; q += 0.25) k.lineTo(Math.cos(q * f) * q * r * 0.1, Math.sin(q * f) * q * r * 0.1); k.stroke(); }
  }
}
// ---------- one painter's canvas, drawn as the left half; side 1 is mirrored, so the two always face each other ----------
function drawHalf(side, i) {
  const c = half[side], k = c.getContext('2d'), p = O.painters[i], fx = O.fx(p.id), im = PIC[i].im || O.card(i), cut = (O.own(p.id) && K.NEW_CUT[p.id]) || K.CUT[p.id] || 0;
  base(k); k.globalAlpha = 1; k.clearRect(0, 0, K.PIC_W, H); k.save();
  // local x = screen x for the left half; the right half is its mirror image
  if (side) { k.translate(K.PIC_W, 0); k.scale(-1, 1); }
  // both halves mirror to the same outline only if the slash leans the other way on the right
  const top = side ? W - seam(0) : seam(0), low = side ? W - seam(H) : seam(H);
  k.beginPath(); k.moveTo(0, 0); k.lineTo(top, 0); k.lineTo(low, H); k.lineTo(0, H); k.closePath(); k.clip();
  if (im && im.width) k.drawImage(im, -cut, 0, K.PIC_W, K.PIC_H);
  else {
    k.fillStyle = fx[0]; k.fillRect(0, 0, K.PIC_W, H); seed = 11 + i;
    for (let j = 0; j < 46; j++) { k.save(); k.translate(R(0, 540), R(0, H)); mark(k, p.id, fx, R(24, 60), 1); k.restore(); }
  }
  k.restore();
}
// the name on a brushed plate of ink, in its corner of the screen
function drawName(side, i) {
  const k = half[side].getContext('2d'), p = O.painters[i], fx = O.fx(p.id), x0 = side ? K.PIC_W : 0, f = side ? -1 : 1;
  k.save(); let px = K.NAME_PX; k.font = '900 ' + px + 'px ' + K.FONT; const w0 = k.measureText(p.name).width;
  if (w0 > K.NAME_MAX_W) { px = px * K.NAME_MAX_W / w0; k.font = '900 ' + px + 'px ' + K.FONT; }
  const w = Math.min(w0, K.NAME_MAX_W), y = K.NAME_Y - px * 0.36, len = K.NAME_X + w + 26; seed = 5 + i;
  k.lineCap = 'butt';
  for (let j = 0; j <= 16; j++) { const v = j / 16 - 0.5; k.strokeStyle = K.INK; k.lineWidth = K.PLATE_H / 14; k.beginPath(); k.moveTo(x0, y + v * K.PLATE_H); k.lineTo(x0 + f * (len + R(-6, 26) - Math.abs(v) * 22), y + v * K.PLATE_H - 5); k.stroke(); }
  k.strokeStyle = fx[1]; k.lineWidth = 6; k.beginPath(); k.moveTo(x0, y + K.PLATE_H * 0.4); k.lineTo(x0 + f * (len - 8), y + K.PLATE_H * 0.4 - 5); k.stroke();
  k.textAlign = side ? 'right' : 'left'; k.fillStyle = '#fff'; k.fillText(p.name, x0 + f * K.NAME_X, K.NAME_Y); k.restore();
}
// the slash: raw-canvas rim, ink, bristle streaks; then each painter's marks on the rival's side
function drawClash(i, j) {
  const k = clash.getContext('2d', CPU_2D), x0 = W / 2 - CLASH_W / 2; base(k); k.clearRect(0, 0, CLASH_W, H); k.save(); k.translate(-x0, 0); seed = 7 + i * 31 + j * 7;
  for (let s = 0; s < 2; s++) {
    const id = O.painters[s ? j : i].id, fx = O.fx(id), f = s ? -1 : 1;
    for (let n = 0; n < K.MARKS; n++) {
      const y = (n + R(0.2, 0.8)) / K.MARKS * H, u = rnd(), face = y > K.FACE_Y[0] && y < K.FACE_Y[1];
      const d = K.REACH[0] + ((face ? K.FACE_REACH : K.REACH[1]) - K.REACH[0]) * u * u, r = Math.min(face ? K.FACE_R : 99, K.MARK_R[1] - (K.MARK_R[1] - K.MARK_R[0]) * u);
      k.save(); k.translate(seam(y) + f * d, y); mark(k, id, fx, r * R(0.8, 1.1), f); k.restore();
    }
  }
  const edge = (w, rough, col) => { k.fillStyle = col; k.beginPath(); for (let y = -10; y <= H + 10; y += 9) k.lineTo(seam(y) - w - R(0, rough), y); for (let y = H + 10; y >= -10; y -= 9) k.lineTo(seam(y) + w + R(0, rough), y); k.closePath(); k.fill(); };
  edge(K.INK_W + K.RIM_W, 7, K.RIM); edge(K.INK_W, 5, K.INK);
  k.lineCap = 'round';
  for (let n = 0; n < K.BRISTLES; n++) { const o = R(-K.INK_W, K.INK_W), y = R(-60, H), l = R(40, 200); k.globalAlpha = R(0.12, 0.4); k.strokeStyle = K.RIM; k.lineWidth = R(0.8, 2); k.beginPath(); k.moveTo(seam(y) + o, y); k.lineTo(seam(y + l) + o, y + l); k.stroke(); }
  k.restore();
}
// HITCH1 (Windows traces 51385847528): these pictures are painted by the processor, not the graphics chip. Painted on the chip, their gradients
// and strokes made Edge build drawing programs first (113 to 323 ms, one frozen frame); painted here they need none, only one copy to the chip
const CPU_2D = { willReadFrequently: true };
// VS as four brush strokes with bristle cuts: ink body behind, gold paint in front
function drawLetters() {
  const h = K.VS_H, w = h * 2, c = canvas(w, h * 1.5), k = c.getContext('2d', CPU_2D), t = canvas(w, h * 1.5), q = t.getContext('2d', CPU_2D); seed = 3;
  const path = z => { z.beginPath(); z.moveTo(-0.72 * h, -0.5 * h); z.lineTo(-0.4 * h, 0.46 * h); z.lineTo(-0.06 * h, -0.5 * h); z.moveTo(0.62 * h, -0.34 * h); z.bezierCurveTo(0.44 * h, -0.56 * h, 0.1 * h, -0.5 * h, 0.13 * h, -0.24 * h); z.bezierCurveTo(0.17 * h, 0.04 * h, 0.6 * h, -0.04 * h, 0.56 * h, 0.24 * h); z.bezierCurveTo(0.52 * h, 0.52 * h, 0.16 * h, 0.5 * h, 0.02 * h, 0.3 * h); };
  for (const z of [k, q]) { base(z); z.translate(w / 2, h * 0.75); z.transform(1, 0, K.VS_SLANT, 1, 0, 0); z.lineJoin = 'miter'; z.lineCap = 'butt'; }
  k.strokeStyle = K.INK; k.lineWidth = h * 0.2 + K.VS_LINE; k.lineCap = 'square'; path(k); k.stroke();
  const g = q.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, K.VS_TOP); g.addColorStop(1, K.VS_LOW); q.strokeStyle = g; q.lineWidth = h * 0.2; path(q); q.stroke();
  // dry-brush cuts, darker gold, only inside the letters
  q.globalCompositeOperation = 'source-atop'; q.strokeStyle = '#e8860c'; for (let n = 0; n < 60; n++) { const x = R(-0.85, 0.75) * h, y = R(-0.55, 0.5) * h, l = R(0.06, 0.26) * h; q.globalAlpha = R(0.15, 0.4); q.lineWidth = R(1, 3); q.beginPath(); q.moveTo(x, y); q.lineTo(x + l * 0.35, y + l); q.stroke(); }
  k.setTransform(1, 0, 0, 1, 0, 0); k.drawImage(t, 0, 0); return c;
}
// a fight was picked: paint this pairing (left painter i, right painter j)
function begin(i, j) {
  if (!K.ON || !O) return; ensure();
  // a rematch with the same pictures keeps the finished card
  const key = i + '|' + j + '|' + srcOf(i) + srcOf(j); if (key === used) return; used = key;
  flatFor = ''; drawHalf(0, i); drawHalf(1, j); drawName(0, i); drawName(1, j); drawClash(i, j); drawBands(0, i); drawBands(1, j);
}
// KO1: the band that slides in while a super freezes the fight: ink, the painter's marks, his VS picture and the move's name. Side 1 is its mirror image
function drawBands(side, i) { const p = O.painters[i], c = bands[side]; c.width = c.width;  drawBand(side, i, 0, p.sup1.name); drawBand(side, i, 1, p.sup.name); drawBand(side, i, 2, p.sup3.name); }
function drawBand(side, i, lv, name) {
  const k = bands[side].getContext('2d', CPU_2D), p = O.painters[i], fx = O.fx(p.id), im = PIC[i].im || O.card(i), W = K.CUT_WS[lv], h = K.CUT_HS[lv], e = K.CUT_LEAN * h / K.CUT_H, r = K.CUT_RIM;
  base(k); k.globalAlpha = 1; k.save(); k.translate(0, lv * K.CUT_H); k.save(); if (side) { k.translate(W, 0); k.scale(-1, 1); }
  // the whole strip is cut slanted at its inner end; rim, then ink inside it
  const cut = m => { k.beginPath(); k.moveTo(0, m); k.lineTo(W - m, m); k.lineTo(W - e - m, h - m); k.lineTo(0, h - m); k.closePath(); };
  k.fillStyle = lv === 2 ? K.BAR_COL : K.RIM; cut(0); k.fill(); k.fillStyle = lv === 2 ? K.BAR_COL : fx[1]; cut(r * 0.5); k.fill(); k.fillStyle = K.INK; cut(r); k.fill(); cut(r); k.clip();
  // long brush streaks in the painter's colours, running the way it flies
  seed = 21 + i + lv * 7; k.lineCap = 'round';
  for (let j = 0; j < 16; j++) { const y = R(0, h), x = R(110, W); k.globalAlpha = R(0.25, 0.7); k.strokeStyle = fx[1 + (j % 3)]; k.lineWidth = R(1.5, 5); k.beginPath(); k.moveTo(x, y); k.lineTo(x + R(50, 170), y - 2); k.stroke(); }
  k.globalAlpha = 1;
  if (lv && im && im.width) {
    const z = im.width / 640, w = K.CUT_PIC, sw = w / K.CUT_Z, sh = h / K.CUT_Z, c = (O.own(p.id) && K.NEW_FACE[p.id]) || K.FACE[p.id]; k.save(); k.beginPath(); k.moveTo(0, 0); k.lineTo(w, 0); k.lineTo(w - e, h); k.lineTo(0, h); k.closePath(); k.clip();
    k.drawImage(im, (c[0] - sw / 2) * z, (c[1] - sh / 2) * z, sw * z, sh * z, 0, 0, w, h); k.restore();
    k.strokeStyle = K.RIM; k.lineWidth = r; k.beginPath(); k.moveTo(w, 0); k.lineTo(w - e, h); k.stroke();
  }
  k.restore();
  // the name is never mirrored
  const x = side ? K.CUT_NAME_X : W - K.CUT_NAME_X; let px = K.CUT_PX; k.font = px + 'px ' + root.LOOK.FONT; const w0 = k.measureText(name).width;
  if (w0 > K.CUT_NAME_W) { px = px * K.CUT_NAME_W / w0; k.font = px + 'px ' + root.LOOK.FONT; }
  k.textAlign = side ? 'left' : 'right'; k.lineJoin = 'round'; k.lineWidth = K.CUT_LINE; k.strokeStyle = K.INK; k.strokeText(name, x, K.CUT_NAME_Y[lv]); k.fillStyle = '#fff'; k.fillText(name, x, K.CUT_NAME_Y[lv]); k.restore();
}
// per frame while a super freezes the fight: u = share of the freeze gone, lv = super level 0, 1, 2
function cutIn(cx, side, u, lv) {
  if (!bands) return;
  const w = K.CUT_WS[lv], h = K.CUT_HS[lv], a = K.CUT_IN[lv], b = K.CUT_OUT[lv], s = O.still() ? 0 : u < a ? 1 - out(u / a) : u > 1 - b ? (u - 1 + b) / b : 0;
  cx.drawImage(bands[side], 0, lv * K.CUT_H * X, w * X, h * X, side ? W - w + w * s * s : -w * s * s, K.CUT_Y, w, h);
}
function srcOf(i) { const c = O.card(i); return PIC[i].im ? 'L' : c && c.width ? 'S' : 'C'; }
function out(t) { return t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) * (1 - t) * (1 - t); }
// per frame, covers the whole canvas; t = seconds since the card came up; bar = -1 or the share downloaded, text under it
function draw(cx, t, bar, text) {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  if (O.still() || t >= STILL) {
    if (flatFor !== used) { flatFor = used; base(fcx); scene(fcx, 9); }
    // two halves, never one opaque picture over the whole canvas (see draw() in index.html)
    cx.drawImage(flat, 0, 0, W / 2 * X, H * X, 0, 0, W / 2, H); cx.drawImage(flat, W / 2 * X, 0, W / 2 * X, H * X, W / 2, 0, W / 2, H);
  } else scene(cx, t);
  if (bar >= 0) {
    cx.fillStyle = K.INK; cx.fillRect(0, K.BAR_Y, W, K.BAR_H); cx.fillStyle = K.BAR_COL; cx.fillRect(0, K.BAR_Y + 3, W * bar, K.BAR_H - 3);
    cx.font = barFont; cx.textAlign = 'center'; cx.fillStyle = K.INK; cx.fillRect(W / 2 - 130, 8, 260, 36); cx.fillStyle = '#fff'; cx.fillText(text, W / 2, 34); cx.textAlign = 'left';
  }
}
// the two canvases, the slash and the letters at t seconds
function scene(cx, t) {
  const s = Math.round(K.SLIDE * (1 - out(t / K.T_SLIDE))), c = out((t - K.T_SLIDE) / K.T_CLASH), l = out((t - K.T_SLIDE - K.T_CLASH * 0.5) / K.T_LETTERS);
  // two fills, never one over the whole canvas (see draw() in index.html)
  cx.fillStyle = K.INK; cx.fillRect(0, 0, W / 2, H); cx.fillRect(W / 2, 0, W / 2, H);
  cx.drawImage(half[0], -s, 0, K.PIC_W, H); cx.drawImage(half[1], W - K.PIC_W + s, 0, K.PIC_W, H);
  // the slash is cut from the top down
  if (c > 0) { const y = Math.max(1, Math.round(H * c)); cx.drawImage(clash, 0, 0, CLASH_W * X, y * X, W / 2 - CLASH_W / 2, 0, CLASH_W, y); }
  if (l > 0) { const z = 1 + (K.LETTERS_FROM - 1) * (1 - l), w = letters.width / X * z, h = letters.height / X * z; cx.globalAlpha = l; cx.drawImage(letters, K.VS_X - w / 2, K.VS_Y - h / 2, w, h); cx.globalAlpha = 1; }
}
const STILL = K.T_SLIDE + K.T_CLASH + K.T_LETTERS;
const barFont = 'bold ' + K.BAR_PX + 'px system-ui';
root.ShapeVs = { VS_CONFIG, init, warm, begin, draw, cutIn, pics: PIC, used: () => used };
})(typeof globalThis !== 'undefined' ? globalThis : this);
