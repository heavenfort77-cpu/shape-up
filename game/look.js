// Shape Up LOOK1 (leo 2026-12-26 "Draw at screen size", "Carry the title's painted stripes and a display font through").
// Loaded before every other file: how many real pixels the game draws with, the display font, and the striped menu background.
// Every file keeps drawing in 960 x 540 units; the page's own setTransform is scaled once, here.
(function (root) {
'use strict';
// ===================== LOOK CONFIG =====================
const LOOK_CONFIG = {
  // draw at the shown screen size (false = always 960 x 540, stretched, as before)
  SHARP: true,
  // largest drawing size in px, and the most device pixels per CSS px that are used (owner's rule: 1.25)
  MAX_W: 1920, MAX_DPR: 1.25,
  // a gain under this factor is not worth more pixels
  MIN_GAIN: 1.1,
  // slow machine: a fight whose frames stay over SLOW_MS for SLOW_S seconds goes back to 960 x 540 at the next pause in play, until the page is left
  SLOW_MS: 20, SLOW_S: 3,
  // display font of headings, menu rows, banners and results (Dela Gothic One, SIL OFL 1.1, inlined in index.html; see CREDITS.md)
  FONT: '"Shape Display", "Arial Black", Impact, system-ui, sans-serif',
  // painted stripes behind the menus (false = the plain colour)
  STRIPES: true,
  // ink panel over the stripes that carries the text: fill, rim colour, rim width, slant (px over its height)
  PANEL: 'rgba(11,10,13,0.93)', RIM: '#f3d98b', RIM_W: 3, SLANT: 26,
};
// ===================== end LOOK CONFIG =====================
const K = LOOK_CONFIG;
// checks run at 960 x 540 (the locked tier); a check of the sharp picture sets window.SHARP_TEST first
const locked = !!(root.navigator && root.navigator.webdriver) && !root.SHARP_TEST;
const coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
// k = drawing px per unit now; s = 2 when this device may draw sharp (pictures made once at load use it), else 1; tries of the slow test
const L = { k: 1, s: 1, slow: false, slowT: 0, back: null, FONT: K.FONT };
function wanted() {
  if (!K.SHARP || locked || coarse || L.slow) return 1;
  const css = Math.min(root.innerWidth, root.innerHeight * 16 / 9), k = Math.min(css * Math.min(root.devicePixelRatio || 1, K.MAX_DPR), K.MAX_W) / 960;
  return k < K.MIN_GAIN ? 1 : k;
}
L.s = wanted() > 1 ? 2 : 1;
// page canvas: called on load and on every resize; the size is written on a change only (writing it clears the picture)
let cv = null, raw = null;
function fit(canvas, cx) {
  if (!cv) {
    cv = canvas; raw = cx.setTransform.bind(cx);
    cx.setTransform = function (a, b, c, d, e, f) { const k = L.k; raw(a * k, b * k, c * k, d * k, e * k, f * k); };
  }
  const w = Math.round(960 * wanted()); if (w === cv.width) return false;
  cv.width = w; cv.height = Math.round(w * 9 / 16); L.k = w / 960; cx.setTransform(1, 0, 0, 1, 0, 0); return true;
}
// once per running fight frame with the raw frame time in seconds: true once when the machine is too slow for the sharp picture
function tooSlow(dt) {
  if (L.k === 1 || L.slow || dt > 0.25) return false;
  if (dt * 1000 > K.SLOW_MS) L.slowT += dt; else L.slowT = Math.max(0, L.slowT - dt * 2);
  if (L.slowT < K.SLOW_S) return false;
  L.slow = true; return true;
}
// a canvas of w x h units with s times the pixels, its context already scaled; draw it with drawImage(c, x, y, w, h)
function hd(w, h, opt) { const c = document.createElement('canvas'); c.width = w * L.s; c.height = h * L.s; const g = c.getContext('2d', opt); g.scale(L.s, L.s); return g; }
// menu background: the stripes (two halves, never one opaque picture over the whole canvas: see draw() in index.html), then the ink panel x0..x1, y0..y1
function menu(cx, x0, y0, x1, y1) {
  const b = L.back;
  if (!b || !K.STRIPES) { cx.fillStyle = '#0b0a0d'; cx.fillRect(0, 0, 480, 540); cx.fillRect(480, 0, 480, 540); return; }
  const w = b.width / 2, h = b.height; cx.drawImage(b, 0, 0, w, h, 0, 0, 480, 540); cx.drawImage(b, w, 0, w, h, 480, 0, 480, 540);
  panel(cx, x0, y0, x1, y1);
}
function panel(cx, x0, y0, x1, y1) {
  const s = K.SLANT; cx.fillStyle = K.PANEL; cx.strokeStyle = K.RIM; cx.lineWidth = K.RIM_W;
  cx.beginPath(); cx.moveTo(x0 + s, y0); cx.lineTo(x1, y0); cx.lineTo(x1 - s, y1); cx.lineTo(x0, y1); cx.closePath(); cx.fill(); cx.stroke();
}
// the font is inlined, but a browser reads it only when asked; text drawn before that uses the next font in the list
if (root.document && document.fonts && document.fonts.load) document.fonts.load('40px "Shape Display"').catch(() => {});
root.LOOK = Object.assign(L, { LOOK_CONFIG, wanted, fit, tooSlow, hd, menu, panel });
})(typeof globalThis !== 'undefined' ? globalThis : this);
