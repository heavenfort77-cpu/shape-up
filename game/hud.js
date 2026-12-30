// Shape Up fight HUD (HUD1, leo 2026-12-22 "health and power bar check contrast ... show in all background"). Own file; index.html calls HUD.draw().
// One design for every arena: each piece sits on a dark slab with a light ring round it, so one of the two always contrasts with the picture behind.
// The bars are kept in one offscreen strip. A part is redrawn only when a value it shows changes; every frame is one drawImage.
(function (root) {
'use strict';
// ===================== HUD CONFIG =====================
const HUD_CFG = {
  // name of the power bar shown to the player (leo picked it 2026-12-22)
  GAUGE_NAME: 'MASTERSTROKE',
  // word on the bar when the super can be used; the local player also sees the prompt given to HUD.setPrompt after it
  READY: 'READY', SEP: ': ',
  // MORE1 three supers: mark on the bar once the small super is paid for, and the word when the biggest is (the bar is full at the middle one)
  LV1: '1', READY3: 'READY 3',
  // height of the dark line that runs along a full bar towards the biggest super (px)
  LV3_H: 2,
  // strip size on the 960x540 canvas (px); must stay above VIEW.HEAD_TOP (86)
  W: 960, H: 86,
  // slab behind everything, ring round the slab, empty part of a bar
  SLAB: '#0b0d1c', RING: '#fbf6e6', TRACK: '#1b1e30',
  // ring thickness and dark lip between ring and bar (px)
  RING_W: 2, LIP: 3,
  // health bar: distance from the screen side, top, width, height, slant (px)
  SIDE: 20, HP_Y: 12, HP_W: 416, HP_H: 20, SLANT: 8,
  // power bar: top, width, height (px)
  GA_Y: 43, GA_W: 292, GA_H: 14,
  // health colours: normal, low, and the share of health where it turns low (Street Fighter 6 and Guilty Gear Strive change at 25-30%)
  HP: '#8fe04a', HP_LOW: '#ff5a3c', LOW_AT: 0.25,
  // power bar colours per painter: [filling, full]; same hues as their attacks (color1 COLOR_FX), lifted where a hue was under 4:1 on the empty bar
  POWER: {
    swirl: ['#4d93ff', '#ffd84a'], grid: ['#ff4a3d', '#ffd800'], constellation: ['#ff6f42', '#ffc93c'], mosaic: ['#f2b21a', '#fff1b8'],
    wave: ['#63b4f0', '#d8f0ff'], howl: ['#ff7a2e', '#ffc24a'], dot: ['#ff7d70', '#ffd84a'],
  },
  // COMFORT: with colour-blind help on, health is blue and turns orange (green and red look alike to many players)
  HP_CB: '#8fd8ff', HP_LOW_CB: '#ff9a1f',
  // COMFORT: stripes over the rival's power bar, the same mark as on the rival's tiles: colour, step (px)
  STRIPE: '#0b0d1c', STRIPE_STEP: 14,
  // COMFORT: Namiko's power bar against Nocturne (settings.js CLASH_ON): print paper instead of a second blue
  POWER_CLASH: ['#efe3bd', '#d8f0ff'],
  // damage just taken: colour, frames it holds before it drains, health points drained per frame
  TRAIL: '#ffffff', TRAIL_HOLD: 28, TRAIL_RATE: 0.8,
  // frames per half of the ready pulse (24 = 1.25 pulses a second, under the 3 a second flash limit)
  PULSE_F: 24, PULSE: '#ffffff',
  // text colours: normal, on a full power bar
  TEXT: '#ffffff', TEXT_ON: '#0b0d1c',
  // fonts: name, power bar name, ready word, clock
  F_NAME: 'bold 16px system-ui', F_GAUGE: 'bold 13px system-ui', F_READY: 'bold 13px system-ui', F_CLOCK: 'bold 30px system-ui',
  // name row top and height, clock slab width and height, round pip radius (px)
  NAME_Y: 64, NAME_H: 20, CLOCK_W: 72, CLOCK_H: 42, PIP_R: 6,
  // won-round pip
  PIP: '#ffd23c',
};
// phone (touch) sizes: thicker power bar and bigger words, same strip height
const HUD_PHONE = {
  HP_Y: 8, HP_H: 21, GA_Y: 39, GA_H: 19, GA_W: 244, NAME_Y: 65, NAME_H: 19,
  F_NAME: 'bold 18px system-ui', F_GAUGE: 'bold 18px system-ui', F_READY: 'bold 18px system-ui',
};
const Hc = HUD_CFG;
// brush-stroke end of a bar: how far each bristle row runs past or short of the edge (px)
const BRISTLE = new Int8Array([0, 3, 1, 4, 2, 5, 1, 3]);
// PHONE1: bare = an upright phone, where these words would be 7 px high: phone.js writes them under the picture instead
let bareOn = false; const namesNow = ['', ''], wordsNow = ['', ''];
function bare(b) { if (b !== bareOn) { bareOn = b; refresh(); } }
let strip = null, q = null, prompt = '', promptL = '', prompt3 = '', prompt3L = '', dirty = 0;
// what each side shows now: health, trail (x10), tiles owned, pulse phase, wins, local player
const N = 6, shown = [new Int32Array(N).fill(-1), new Int32Array(N).fill(-1)], want = new Int32Array(N);
const label = ['', ''], ids = ['', ''], pows = [null, null], trail = new Float64Array(2), hold = new Int32Array(2), lastHp = new Float64Array(2);
let lastFrame = 0, clock = -2, clockNet = false;

// how to do the super right now, e.g. 'PRESS I' or 'TAP SP'; the controls code calls this at load and after every rebind. '' = just READY
// the arrows in it are for a rival on the right; promptL is the same line for a rival on the left
const FLIP = { '\u2192': '\u2190', '\u2190': '\u2192', '\u2198': '\u2199', '\u2199': '\u2198' };
// t3 = the same for the biggest super
const flip = t => t.replace(/[\u2190\u2192\u2198\u2199]/g, c => FLIP[c]);
// tL, t3L = both with the rival on the left, when turning the arrows round is not enough (Easy names a key)
function setPrompt(t, t3, tL, t3L) { t3 = t3 || t; tL = tL || flip(t); t3L = t3L || flip(t3); if (t === prompt && t3 === prompt3 && tL === promptL && t3L === prompt3L) return; prompt = t; promptL = tL; prompt3 = t3; prompt3L = t3L; refresh(); }
// draw both sides again at the next frame (a setting or the prompt changed)
function refresh() { shown[0][0] = shown[1][0] = -1; }
function init(touch) {
  if (touch) Object.assign(Hc, HUD_PHONE);
  if (strip) return;
  strip = document.createElement('canvas'); q = strip.getContext('2d'); size();
}
// LOOK1: the strip has as many pixels as it covers on the sharp canvas; a new size starts empty, so everything is drawn again
function size() { const k = root.LOOK.k; strip.width = Math.round(Hc.W * k); strip.height = Math.round(Hc.H * k); q.setTransform(k, 0, 0, k, 0, 0); refresh(); clock = -2; }
function sharp() { if (strip) size(); }
// slanted bar shape: x0 = outer end, w = length, d = +1 left side, -1 right side (mirrored); g = grow on every side
function bar(x0, y, w, h, d, g) {
  const s = Hc.SLANT * h / Hc.HP_H;
  q.beginPath(); q.moveTo(x0 - d * g, y - g); q.lineTo(x0 + d * (w + g + s), y - g); q.lineTo(x0 + d * (w + g), y + h + g); q.lineTo(x0 - d * g, y + h + g); q.closePath();
}
function frame(x0, y, w, h, d) {
  q.fillStyle = Hc.RING; bar(x0, y, w, h, d, Hc.LIP + Hc.RING_W); q.fill();
  q.fillStyle = Hc.SLAB; bar(x0, y, w, h, d, Hc.LIP); q.fill();
  q.fillStyle = Hc.TRACK; bar(x0, y, w, h, d, 0); q.fill();
}
// paint from the outer end up to share k, with a bristled brush end while the bar is not full
function paintBar(x0, y, w, h, d, k, col, sheen) {
  if (k <= 0) return;
  q.save(); bar(x0, y, w, h, d, 0); q.clip(); q.fillStyle = col;
  if (k >= 1) q.fillRect(d > 0 ? x0 : x0 - w - Hc.SLANT, y, w + Hc.SLANT, h);
  else { const n = BRISTLE.length, r = h / n; for (let i = 0; i < n; i++) { const l = Math.max(2, w * k - BRISTLE[i]); q.fillRect(d > 0 ? x0 : x0 - l, y + i * r, l, r + 0.6); } }
  if (sheen) { q.globalAlpha = 0.35; q.fillStyle = '#fff'; const l = Math.max(0, w * Math.min(1, k) - 6); q.fillRect(d > 0 ? x0 : x0 - l, y + 2, l, 2); }
  q.restore();
}
function slab(x, y, w, h) {
  q.fillStyle = Hc.RING; q.fillRect(x - Hc.RING_W, y - Hc.RING_W, w + 2 * Hc.RING_W, h + 2 * Hc.RING_W); q.fillStyle = Hc.SLAB; q.fillRect(x, y, w, h);
}
// diagonal stripes over the filled share k of a bar
function stripes(x0, y, w, h, d, k) {
  if (k <= 0) return;
  const l = Math.max(2, w * k), x1 = d > 0 ? x0 : x0 - l, s = Hc.STRIPE_STEP;
  q.save(); q.beginPath(); q.rect(x1, y, l, h); q.clip(); q.fillStyle = Hc.STRIPE;
  for (let x = x1 - h; x < x1 + l; x += s) { q.beginPath(); q.moveTo(x, y + h); q.lineTo(x + h, y); q.lineTo(x + h + s * 0.4, y); q.lineTo(x + s * 0.4, y + h); q.closePath(); q.fill(); }
  q.restore();
}
// half the width of the clock's area, ring and gap included (px); the sides end where it starts
const CLOCK_HALF = Hc.CLOCK_W / 2 - 13 + 4;
function redrawSide(i, a, s, need) {
  dirty++;
  const d = i ? -1 : 1, x0 = i ? Hc.W - Hc.SIDE : Hc.SIDE, cb = COMFORT.V.cb, pc = pows[i], c1 = pc[0], c2 = pc[1];
  // up to the clock's own area, never into it: this used to wipe the clock down to a sliver until the next second
  const half = 480 - CLOCK_HALF; q.clearRect(i ? Hc.W - half : 0, 0, half, Hc.H);
  // health
  frame(x0, Hc.HP_Y, Hc.HP_W, Hc.HP_H, d);
  const hk = s[0] / C.HP;
  paintBar(x0, Hc.HP_Y, Hc.HP_W, Hc.HP_H, d, s[1] / 10 / C.HP, Hc.TRAIL, false);
  paintBar(x0, Hc.HP_Y, Hc.HP_W, Hc.HP_H, d, hk, hk <= Hc.LOW_AT ? (cb ? Hc.HP_LOW_CB : Hc.HP_LOW) : cb ? Hc.HP_CB : Hc.HP, true);
  // power bar: the painter's own colour, one mark per quarter
  const ready = s[2] >= need, top = C.SUPER3_SHARE * C.TILES, lv3 = s[2] >= top, lv1 = !ready && s[2] >= C.SUPER1_SHARE * C.TILES;
  frame(x0, Hc.GA_Y, Hc.GA_W, Hc.GA_H, d);
  paintBar(x0, Hc.GA_Y, Hc.GA_W, Hc.GA_H, d, Math.min(1, s[2] / need), ready ? (s[3] ? Hc.PULSE : c2) : c1, !ready);
  if (COMFORT.striped(i) && !ready) stripes(x0, Hc.GA_Y, Hc.GA_W, Hc.GA_H, d, s[2] / need);
  // the bar is full at the middle super; from there a dark line grows along its foot until the biggest one is paid for
  if (ready && !lv3 && s[2] > need) { const l = Hc.GA_W * (s[2] - need) / (top - need); q.fillStyle = Hc.SLAB; q.fillRect(d > 0 ? x0 : x0 - l, Hc.GA_Y + Hc.GA_H - Hc.LV3_H, l, Hc.LV3_H); }
  q.textBaseline = 'middle';
  const w0 = lv3 ? Hc.READY3 : Hc.READY;
  wordsNow[i] = ready ? s[5] && prompt ? w0 + Hc.SEP + (s[5] === 2 ? (lv3 ? prompt3L : promptL) : lv3 ? prompt3 : prompt) : w0 : ''; namesNow[i] = a.p.name + label[i];
  if (lv1 && !bareOn) { q.font = Hc.F_READY; q.fillStyle = Hc.TEXT_ON; q.textAlign = 'center'; q.fillText(Hc.LV1, x0 + d * Hc.GA_W * 0.375, Hc.GA_Y + Hc.GA_H / 2 + 1); }
  if (ready) {
    q.font = Hc.F_READY; q.fillStyle = Hc.TEXT_ON; q.textAlign = 'center';
    if (!bareOn) q.fillText(wordsNow[i], x0 + d * Hc.GA_W / 2, Hc.GA_Y + Hc.GA_H / 2 + 1, Hc.GA_W - 12);
  } else { q.fillStyle = Hc.SLAB; for (let k = 1; k < 4; k++) q.fillRect(x0 + d * Hc.GA_W * k / 4 - 1, Hc.GA_Y, 2, Hc.GA_H); }
  // bottom row: painter name on the outside, power bar name beside its bar, round pips under the health bar's inner end
  q.font = Hc.F_NAME; q.textAlign = i ? 'right' : 'left';
  const t = namesNow[i], tw = q.measureText(t).width;
  q.globalAlpha = 1; if (!bareOn) slab(i ? x0 - tw - 8 : x0 - 4, Hc.NAME_Y, tw + 12, Hc.NAME_H);
  q.fillStyle = Hc.TEXT; if (!bareOn) q.fillText(t, x0 + d * 2, Hc.NAME_Y + Hc.NAME_H / 2 + 1);
  q.font = Hc.F_GAUGE;
  // a wide system font is squeezed so the label ends before the clock's area (it used to run into it)
  const gx = x0 + d * (Hc.GA_W + 18), gw = Math.min(q.measureText(Hc.GAUGE_NAME).width, half - 8 - Hc.SIDE - Hc.GA_W - 18);
  if (!bareOn) slab(i ? gx - gw - 6 : gx - 2, Hc.GA_Y - 3, gw + 8, Hc.GA_H + 6);
  q.fillStyle = ready ? c2 : Hc.TEXT; if (!bareOn) q.fillText(Hc.GAUGE_NAME, gx + d * 2, Hc.GA_Y + Hc.GA_H / 2 + 1, gw);
  for (let k = 0; k < VIEW.ROUNDS_TO_WIN; k++) {
    const px = x0 + d * (Hc.HP_W - 8 - k * (Hc.PIP_R * 2 + 9)), py = Hc.NAME_Y + Hc.NAME_H / 2;
    q.fillStyle = Hc.RING; q.beginPath(); q.arc(px, py, Hc.PIP_R + 3, 0, 6.2832); q.fill();
    q.fillStyle = Hc.SLAB; q.beginPath(); q.arc(px, py, Hc.PIP_R + 1.5, 0, 6.2832); q.fill();
    if (k < s[4]) { q.fillStyle = Hc.PIP; q.beginPath(); q.arc(px, py, Hc.PIP_R - 0.5, 0, 6.2832); q.fill(); }
  }
}
function redrawClock(sec, net) {
  dirty++;
  const x = 480 - CLOCK_HALF + 4, w = 2 * CLOCK_HALF - 8;
  q.clearRect(x - 4, 0, w + 8, Hc.H);
  if (sec >= 0) {
    slab(x, 4, w, Hc.CLOCK_H - 6);
    q.fillStyle = Hc.TEXT; q.font = Hc.F_CLOCK; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(String(sec), 480, 4 + (Hc.CLOCK_H - 6) / 2 + 2);
  }
  // online: slab under the small ping line that arcade.js draws at y 72
  if (net) slab(x, 60, w, 18);
}
function syncSide(i, frames, pulse) {
  const a = g.f[i], s = shown[i], tg = ShapeArcade.tag(i), need = C.SUPER_SHARE * C.TILES;
  // trail: a hit starts the hold, then the pale part drains down to the real health; healing or a new round snaps it
  if (a.hp < lastHp[i]) hold[i] = Hc.TRAIL_HOLD;
  lastHp[i] = a.hp;
  if (a.hp >= trail[i]) trail[i] = a.hp;
  else if (hold[i] > 0) hold[i] -= frames;
  else trail[i] = Math.max(a.hp, trail[i] - Hc.TRAIL_RATE * frames);
  let n = 0; for (let t = 0; t < C.TILES; t++) if (g.tiles[t] === i) n++;
  want[0] = Math.ceil(a.hp); want[1] = Math.round(trail[i] * 10); want[2] = Math.min(n, C.SUPER3_SHARE * C.TILES); want[3] = n >= need ? pulse : 0; want[4] = wins[i];
  // 1 = the local player, 2 = the local player with the rival on the left (the prompt's arrows turn round)
  want[5] = i !== (ShapeArcade.A.mode === 'online' ? ShapeArcade.A.net.side : 0) ? 0 : a.face < 0 ? 2 : 1;
  const pw = COMFORT.clash(a.p.id, g.f[1 - i].p.id) ? Hc.POWER_CLASH : Hc.POWER[a.p.id];
  let ch = label[i] !== tg || ids[i] !== a.p.id || pows[i] !== pw;
  for (let k = 0; k < N; k++) if (s[k] !== want[k]) { s[k] = want[k]; ch = true; }
  if (ch) { label[i] = tg; ids[i] = a.p.id; pows[i] = pw; redrawSide(i, a, s, need); }
}
function draw() {
  let frames = g.frame - lastFrame; lastFrame = g.frame;
  if (frames < 0 || frames > 30) frames = 0;
  const pulse = Math.floor(g.frame / Hc.PULSE_F) & 1;
  syncSide(0, frames, pulse); syncSide(1, frames, pulse);
  // no round clock in Training (the dummy fight never times out)
  const mode = ShapeArcade.A.mode, sec = mode === 'training' ? -1 : Math.ceil((C.ROUND_FRAMES - g.frame) / C.HZ), net = mode === 'online';
  if (sec !== clock || net !== clockNet) { clock = sec; clockNet = net; redrawClock(sec, net); }
  cx.drawImage(strip, 0, 0, Hc.W, Hc.H);
}
// redraws: read-only counter for the check (parts redrawn so far)
root.HUD = { HUD_CFG, bare, names: namesNow, words: wordsNow, init, sharp, setPrompt, refresh, get prompt() { return prompt; }, get promptL() { return promptL; }, get prompt3() { return prompt3; }, draw, get redraws() { return dirty; }, get trail() { return trail; } };
})(window);
