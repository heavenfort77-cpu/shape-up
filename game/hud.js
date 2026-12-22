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
let strip = null, q = null, prompt = '', dirty = 0;
// what each side shows now: health, trail (x10), tiles owned, pulse phase, wins, local player
const N = 6, shown = [new Int32Array(N).fill(-1), new Int32Array(N).fill(-1)], want = new Int32Array(N);
const label = ['', ''], ids = ['', ''], trail = new Float64Array(2), hold = new Int32Array(2), lastHp = new Float64Array(2);
let lastFrame = 0, clock = -2, clockNet = false;

// how to do the super right now, e.g. 'PRESS I' or 'TAP SP'; the controls code calls this at load and after every rebind. '' = just READY
function setPrompt(t) { if (t === prompt) return; prompt = t; shown[0][0] = shown[1][0] = -1; }
function init(touch) {
  if (touch) Object.assign(Hc, HUD_PHONE);
  if (strip) return;
  strip = document.createElement('canvas'); strip.width = Hc.W; strip.height = Hc.H; q = strip.getContext('2d');
}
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
function redrawSide(i, a, s, need) {
  dirty++;
  const d = i ? -1 : 1, x0 = i ? Hc.W - Hc.SIDE : Hc.SIDE, pc = Hc.POWER[a.p.id], c1 = pc[0], c2 = pc[1];
  q.clearRect(i ? 480 + Hc.CLOCK_W / 2 - 34 : 0, 0, 480 - Hc.CLOCK_W / 2 + 34, Hc.H);
  // health
  frame(x0, Hc.HP_Y, Hc.HP_W, Hc.HP_H, d);
  const hk = s[0] / C.HP;
  paintBar(x0, Hc.HP_Y, Hc.HP_W, Hc.HP_H, d, s[1] / 10 / C.HP, Hc.TRAIL, false);
  paintBar(x0, Hc.HP_Y, Hc.HP_W, Hc.HP_H, d, hk, hk <= Hc.LOW_AT ? Hc.HP_LOW : Hc.HP, true);
  // power bar: the painter's own colour, one mark per quarter
  const ready = s[2] >= need;
  frame(x0, Hc.GA_Y, Hc.GA_W, Hc.GA_H, d);
  paintBar(x0, Hc.GA_Y, Hc.GA_W, Hc.GA_H, d, s[2] / need, ready ? (s[3] ? Hc.PULSE : c2) : c1, !ready);
  q.textBaseline = 'middle';
  if (ready) {
    q.font = Hc.F_READY; q.fillStyle = Hc.TEXT_ON; q.textAlign = 'center';
    q.fillText(s[5] && prompt ? Hc.READY + Hc.SEP + prompt : Hc.READY, x0 + d * Hc.GA_W / 2, Hc.GA_Y + Hc.GA_H / 2 + 1, Hc.GA_W - 12);
  } else { q.fillStyle = Hc.SLAB; for (let k = 1; k < 4; k++) q.fillRect(x0 + d * Hc.GA_W * k / 4 - 1, Hc.GA_Y, 2, Hc.GA_H); }
  // bottom row: painter name on the outside, power bar name beside its bar, round pips under the health bar's inner end
  q.font = Hc.F_NAME; q.textAlign = i ? 'right' : 'left';
  const t = a.p.name + label[i], tw = q.measureText(t).width;
  q.globalAlpha = 1; slab(i ? x0 - tw - 8 : x0 - 4, Hc.NAME_Y, tw + 12, Hc.NAME_H);
  q.fillStyle = Hc.TEXT; q.fillText(t, x0 + d * 2, Hc.NAME_Y + Hc.NAME_H / 2 + 1);
  q.font = Hc.F_GAUGE;
  const gw = q.measureText(Hc.GAUGE_NAME).width, gx = x0 + d * (Hc.GA_W + 18);
  slab(i ? gx - gw - 6 : gx - 2, Hc.GA_Y - 3, gw + 8, Hc.GA_H + 6);
  q.fillStyle = ready ? c2 : Hc.TEXT; q.fillText(Hc.GAUGE_NAME, gx + d * 2, Hc.GA_Y + Hc.GA_H / 2 + 1);
  for (let k = 0; k < VIEW.ROUNDS_TO_WIN; k++) {
    const px = x0 + d * (Hc.HP_W - 8 - k * (Hc.PIP_R * 2 + 9)), py = Hc.NAME_Y + Hc.NAME_H / 2;
    q.fillStyle = Hc.RING; q.beginPath(); q.arc(px, py, Hc.PIP_R + 3, 0, 6.2832); q.fill();
    q.fillStyle = Hc.SLAB; q.beginPath(); q.arc(px, py, Hc.PIP_R + 1.5, 0, 6.2832); q.fill();
    if (k < s[4]) { q.fillStyle = Hc.PIP; q.beginPath(); q.arc(px, py, Hc.PIP_R - 0.5, 0, 6.2832); q.fill(); }
  }
}
function redrawClock(sec, net) {
  dirty++;
  const x = 480 - Hc.CLOCK_W / 2 + 13, w = Hc.CLOCK_W - 26;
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
  want[0] = Math.ceil(a.hp); want[1] = Math.round(trail[i] * 10); want[2] = Math.min(n, need); want[3] = n >= need ? pulse : 0; want[4] = wins[i];
  want[5] = ShapeArcade.A.mode === 'online' ? (i === ShapeArcade.A.net.side ? 1 : 0) : i ? 0 : 1;
  let ch = label[i] !== tg || ids[i] !== a.p.id;
  for (let k = 0; k < N; k++) if (s[k] !== want[k]) { s[k] = want[k]; ch = true; }
  if (ch) { label[i] = tg; ids[i] = a.p.id; redrawSide(i, a, s, need); }
}
function draw() {
  let frames = g.frame - lastFrame; lastFrame = g.frame;
  if (frames < 0 || frames > 30) frames = 0;
  const pulse = Math.floor(g.frame / Hc.PULSE_F) & 1;
  syncSide(0, frames, pulse); syncSide(1, frames, pulse);
  // no round clock in Training (the dummy fight never times out)
  const mode = ShapeArcade.A.mode, sec = mode === 'training' ? -1 : Math.ceil((C.ROUND_FRAMES - g.frame) / C.HZ), net = mode === 'online';
  if (sec !== clock || net !== clockNet) { clock = sec; clockNet = net; redrawClock(sec, net); }
  cx.drawImage(strip, 0, 0);
}
// redraws: read-only counter for the check (parts redrawn so far)
root.HUD = { HUD_CFG, init, setPrompt, get prompt() { return prompt; }, draw, get redraws() { return dirty; }, get trail() { return trail; } };
})(window);
