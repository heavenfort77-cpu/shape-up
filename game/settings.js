// Shape Up COMFORT (leo 2026-12-23 "do all"): volume sliders, screen shake switch, colour-blind help, and the menu / pause gamepad reader.
// View and sound only: nothing here is read by sim.js, bot.js, cpu.js or net.js, and nothing is sent online.
// index.html calls COMFORT.frame() once per frame, COMFORT.mark(owner) when it draws a floor tile and COMFORT.tileArt(...) when a match loads.
(function (root) {
'use strict';
// ===================== COMFORT CONFIG =====================
const CFG = {
  // localStorage key of the saved settings (this device only)
  STORE: 'shapeup.comfort.v1',
  // values on a first visit: the game looks and sounds as it did before this file (volumes in percent)
  DEFAULTS: { mus: 100, fx: 100, shake: true, cb: false },
  // volume step for keys and gamepad (percent)
  STEP: 10,
  // key that opens the settings on the menu and on the pause screen (in a fight the key keeps its fight action)
  KEY: 'KeyO',
  // the Settings button on the 960x540 canvas [x, y, w, h]: on the menu under the CPU level, on the pause screen under the choices
  BTN_MENU: [690, 326, 230, 62], BTN_PAUSE: [365, 418, 230, 62],
  // smallest touch target (real px)
  MIN_PX: 44,
  // panel colours: page shade, panel, text, dim text, highlight, dark text on the highlight
  SHADE: '#000c', PANEL: '#24273d', TEXT: '#ffffff', DIM: '#c3c6da', HI: '#ffd84a', ON_HI: '#16182a',
  // pause screen: y of the gamepad line (dummy.js has a line at 306)
  PAUSE_PAD_Y: 350,
  // gamepad: stick dead zone and the buttons of the menus (standard mapping): A ok, B back, X moves or controls, Y settings, Back leaves the fight, Start pauses
  PAD_DEAD: 0.5, PAD: { ok: 0, back: 1, moves: 2, set: 3, quit: 8, start: 9, up: 12, down: 13, left: 14, right: 15 },
  // colour-blind marks on a floor tile (px): height of your plain edge, height of the rival's striped edge, stripe step, dark line under both
  MARK_MINE: 7, MARK_RIVAL: 13, MARK_STEP: 14, MARK_LINE: 2,
  MARK_LIGHT: '#ffffff', MARK_DARK: '#0b0d1c',
  // default look when both floors look alike (leo 2026-12-23, card: "Yes, use the new floor"): Nocturne and Namiko share one navy, so in that
  // match Namiko's tiles are blue waves on print paper; two players with the same painter: the rival's tiles get the striped edge
  CLASH_ON: true,
  // the pair, and who changes: [painter, against, tile art]
  CLASH: ['wave', 'swirl', 'tiles_wave_paper'],
};
// every string shown to the player
const TXT = {
  OPEN: 'Settings', TITLE: 'Settings', MUS: 'Music volume', FX: 'Effects and voices volume', SHAKE: 'Screen shake', CB: 'Colour-blind help',
  SHAKE_NOTE: 'Off: the picture holds still on a hit, with no zoom or flash.',
  CB_NOTE: 'Marks who owns the floor by pattern as well as colour:', MINE: 'yours: plain edge', RIVAL: "rival's: stripes",
  ON: 'On', OFF: 'Off', CLOSE: 'Done', PCT: '%', MUTED: 'muted (M)',
  KEYS: 'Up / Down: choose    Left / Right: change    Esc: done', SAVED: 'Saved on this device.', UNSAVED: 'This browser could not save it: it lasts until you leave.',
  PAUSE_PAD: 'Gamepad   Start: resume   Y: settings   X: moves   Back: menu',
};
// ===================== end CONFIG =====================
const V = Object.assign({}, CFG.DEFAULTS);
const st = { open: false, fromPause: false, shown: -1, stored: true, ui: null, btn: null, pad: 0, padOn: false, marks: [null, null], feel: null };
const pct = (v, d) => typeof v === 'number' && v >= 0 && v <= 100 ? Math.round(v) : d;
(function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(CFG.STORE) || 'null'); } catch (e) { s = null; }
  if (!s || typeof s !== 'object') return;
  V.mus = pct(s.mus, V.mus); V.fx = pct(s.fx, V.fx);
  if (typeof s.shake === 'boolean') V.shake = s.shake;
  if (typeof s.cb === 'boolean') V.cb = s.cb;
})();
function save() { try { localStorage.setItem(CFG.STORE, JSON.stringify(V)); st.stored = true; } catch (e) { st.stored = false; } }

// ---------- what each setting does ----------
function applyVolume(ch) { root.ShapeAudio.setVolume(V.mus / 100, V.fx / 100, ch); }
function applyShake() {
  const F = root.FEEL.FEEL_CONFIG;
  if (!st.feel) st.feel = { SHAKE_ON: F.SHAKE_ON, JOLT_ON: F.JOLT_ON, KO_ZOOM: F.KO_ZOOM, SUP_ZOOM: F.SUP_ZOOM, KO_FLASH: F.KO_FLASH };
  F.SHAKE_ON = V.shake && st.feel.SHAKE_ON; F.JOLT_ON = V.shake && st.feel.JOLT_ON;
  F.KO_ZOOM = V.shake ? st.feel.KO_ZOOM : 1; F.SUP_ZOOM = V.shake ? st.feel.SUP_ZOOM : 1; F.KO_FLASH = V.shake ? st.feel.KO_FLASH : 0;
}
function applyMarks() { if (STG.cctx) stageRebake(); root.HUD.refresh(); }
// the side this device plays
function me() { const A = root.ShapeArcade.A; return A.mode === 'online' ? A.net.side : 0; }
function same() { return CFG.CLASH_ON && g.f[0].p.id === g.f[1].p.id; }
// is side i drawn with stripes (its tiles and its power bar)
function striped(i) { return i !== me() && (V.cb || same()); }
// the mark laid over a tile of owner o, or null
function mark(o) { return striped(o) ? markArt(0) : V.cb ? markArt(1) : null; }
function markArt(k) {
  if (st.marks[k]) return st.marks[k];
  const w = VIEW.TILE_PX_W, c = document.createElement('canvas'), q = c.getContext('2d'), h = k ? CFG.MARK_MINE : CFG.MARK_RIVAL, s = CFG.MARK_STEP;
  c.width = w; c.height = VIEW.TILE_PX_H;
  q.fillStyle = CFG.MARK_LIGHT; q.fillRect(0, 0, w, h);
  q.fillStyle = CFG.MARK_DARK; q.fillRect(0, h, w, CFG.MARK_LINE);
  // the stripe step divides the tile width, so stripes run on from tile to tile
  if (!k) for (let x = -s * 2; x < w + s; x += s) { q.beginPath(); q.moveTo(x, h); q.lineTo(x + h, 0); q.lineTo(x + h + s / 2, 0); q.lineTo(x + s / 2, h); q.closePath(); q.fill(); }
  return st.marks[k] = c;
}
// does painter id change its look against painter other
function clash(id, other) { return CFG.CLASH_ON && id === CFG.CLASH[0] && other === CFG.CLASH[1]; }
// floor tile picture of painter id in a match against other
function tileArt(id, other) { return clash(id, other) ? CFG.CLASH[2] : 'tiles_' + id; }

// ---------- the panel (page elements, built once on first use, so touch targets keep their real size on every screen) ----------
function el(tag, txt, cls) { const e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; }
function style() {
  const C = CFG, m = C.MIN_PX, s = el('style');
  s.textContent = '#cfOpen{position:fixed;display:none;z-index:4;box-sizing:border-box;min-width:88px;min-height:' + m + 'px;padding:0 6px;border:1px solid ' + C.HI + ';background:' + C.PANEL + ';color:' + C.TEXT + ';font:14px ' + root.LOOK.FONT + ';cursor:pointer;touch-action:manipulation}' +
    '#cfWrap{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:' + C.SHADE + ';z-index:6}' +
    '#cfBox{box-sizing:border-box;width:min(520px,94vw);max-height:96vh;overflow:auto;padding:12px 18px;border:2px solid ' + C.HI + ';border-radius:12px;background:' + C.PANEL + ';color:' + C.TEXT + ';font:16px system-ui;touch-action:pan-y}' +
    '#cfBox h2{margin:0 0 4px;font-size:22px}#cfBox .row{display:flex;align-items:center;gap:12px;min-height:' + m + 'px;padding:0 8px;border-radius:8px}' +
    '#cfBox .row:focus-within{outline:2px solid ' + C.HI + '}#cfBox label,#cfBox .name{flex:1 1 45%}#cfBox .val{width:84px;text-align:right}' +
    '#cfBox input{flex:1 1 45%;min-width:110px;height:' + m + 'px;margin:0;accent-color:' + C.HI + ';outline:none;touch-action:none}' +
    '#cfBox button{min-width:84px;min-height:' + m + 'px;border:2px solid ' + C.HI + ';border-radius:8px;background:none;color:' + C.TEXT + ';font:15px ' + root.LOOK.FONT + ';cursor:pointer;outline:none}' +
    '#cfBox button.on,#cfBox button.done{background:' + C.HI + ';color:' + C.ON_HI + '}#cfBox button.done{width:100%;margin-top:8px;position:sticky;bottom:0}#cfBox button.done:focus{outline:3px solid ' + C.TEXT + '}' +
    '#cfBox p{margin:0 8px 6px;color:' + C.DIM + ';font-size:14px}#cfBox .legend{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 8px 6px;font-size:14px}#cfBox .legend canvas{height:24px;vertical-align:middle;margin-right:6px}';
  return s;
}
function slider(id, name, ch) {
  const r = el('div', '', 'row'), l = el('label', name), i = el('input'), v = el('span', '', 'val');
  i.type = 'range'; i.min = 0; i.max = 100; i.step = CFG.STEP; i.id = id; l.htmlFor = id;
  i.addEventListener('input', () => setTo(ch, +i.value));
  r.append(l, i, v); return { r, i, v, ch };
}
function toggle(id, name, ch) {
  const r = el('div', '', 'row'), l = el('span', name, 'name'), i = el('button');
  l.id = id + 'L'; i.id = id; i.type = 'button'; i.setAttribute('role', 'switch'); i.setAttribute('aria-labelledby', l.id);
  i.addEventListener('click', () => setTo(ch, !V[ch])); r.append(l, i); return { r, i, v: i, ch };
}
function legend() {
  const d = el('div', '', 'legend');
  for (let k = 1; k >= 0; k--) {
    const s = el('span'), c = el('canvas'), m = markArt(k); c.width = m.width * 2; c.height = 26; const q = c.getContext('2d');
    q.fillStyle = '#1f3468'; q.fillRect(0, 0, c.width, c.height); q.drawImage(m, 0, 0); q.drawImage(m, m.width, 0);
    s.append(c, k ? TXT.MINE : TXT.RIVAL); d.append(s);
  }
  return d;
}
function build() {
  const w = el('div'), b = el('div'), h = el('h2', TXT.TITLE), rows = [slider('cfMus', TXT.MUS, 'mus'), slider('cfFx', TXT.FX, 'fx'), toggle('cfShake', TXT.SHAKE, 'shake'), toggle('cfCb', TXT.CB, 'cb')];
  const done = el('button', TXT.CLOSE, 'done'), note = el('p');
  w.id = 'cfWrap'; b.id = 'cfBox'; h.id = 'cfTitle'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-labelledby', 'cfTitle');
  done.type = 'button'; done.addEventListener('click', close); note.setAttribute('aria-live', 'polite');
  b.append(h, rows[0].r, rows[1].r, rows[2].r, el('p', TXT.SHAKE_NOTE), rows[3].r, el('p', TXT.CB_NOTE), legend());
  if (!TOUCH) b.append(el('p', TXT.KEYS));
  b.append(note, done); w.append(b); document.body.append(w);
  st.ui = { w, b, rows, note, list: rows.map(r => r.i).concat(done) };
}
function sync() {
  const m = root.ShapeAudio.muted();
  for (const r of st.ui.rows) {
    const v = V[r.ch];
    if (typeof v === 'number') { r.i.value = v; r.v.textContent = v && m[r.ch] ? TXT.MUTED : v + TXT.PCT; }
    else { r.i.textContent = v ? TXT.ON : TXT.OFF; r.i.classList.toggle('on', v); r.i.setAttribute('aria-checked', String(v)); }
  }
  st.ui.note.textContent = st.stored ? TXT.SAVED : TXT.UNSAVED;
}
// one setting changes: use it, save it, show it
function setTo(ch, v) {
  if (v === V[ch] && typeof v === 'boolean') return;
  V[ch] = v;
  if (ch === 'mus' || ch === 'fx') { applyVolume(ch); root.ShapeAudio.preview(ch); }
  else if (ch === 'shake') applyShake(); else applyMarks();
  save(); if (st.ui) sync();
}
// the Training dummy menu (dummy.js) also pauses the page: while it is up it gets the arrows and OK, and nothing here opens
function dummyUp() { return !!root.ShapeDummy && root.ShapeDummy.open === true; }
function canOpen() { return !st.open && !cardOpen && !dummyUp() && (scene === 'menu' || (paused && scene === 'fight')); }
function open() {
  if (!canOpen()) return;
  if (!st.ui) build();
  st.open = true; st.fromPause = paused; releaseAll(); sync(); st.ui.w.style.display = 'flex'; st.ui.b.scrollTop = 0; st.ui.list[0].focus({ preventScroll: true });
  // coming back to the tab unpauses the page (index.html); with the panel up over a paused fight it must stay paused. Added now, so it runs after the page's own
  document.addEventListener('visibilitychange', keepPaused);
}
function keepPaused() { if (st.open && st.fromPause && !document.hidden) { paused = true; root.ShapeAudio.pause(true); } }
function close() {
  if (!st.open) return;
  st.open = false; st.ui.w.style.display = 'none'; document.removeEventListener('visibilitychange', keepPaused);
  if (document.activeElement) document.activeElement.blur();
  root.focus();
}
function onKey(e) {
  if (!st.open) {
    if (e.code !== CFG.KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !canOpen()) return;
    e.preventDefault(); e.stopImmediatePropagation(); audioUnlock(); open(); return;
  }
  // the panel is up: no key reaches the game behind it
  e.stopImmediatePropagation();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const L = st.ui.list, c = e.code; let n = L.indexOf(document.activeElement); if (n < 0) n = 0;
  const r = st.ui.rows[n], num = r && typeof V[r.ch] === 'number';
  e.preventDefault();
  // Tab goes round the panel: past its last line it would leave the game's frame, and the keys with it
  if (c === 'ArrowUp' || c === 'KeyW' || (c === 'Tab' && e.shiftKey)) L[(n + L.length - 1) % L.length].focus();
  else if (c === 'ArrowDown' || c === 'KeyS' || c === 'Tab') L[(n + 1) % L.length].focus();
  else if (c === 'ArrowLeft' || c === 'KeyA' || c === 'ArrowRight' || c === 'KeyD') {
    const d = c === 'ArrowLeft' || c === 'KeyA' ? -1 : 1;
    if (num) setTo(r.ch, Math.max(0, Math.min(100, V[r.ch] + d * CFG.STEP))); else if (r) setTo(r.ch, d > 0);
  }
  else if (e.repeat) return;
  else if (c === 'Enter' || c === 'Space') { if (!r) close(); else if (!num) setTo(r.ch, !V[r.ch]); }
  else if (c === 'Escape' || c === CFG.KEY) close();
  else if (c === 'KeyM') { root.ShapeAudio.cycleMode(); sync(); }
}

// ---------- the Settings button: shown on the menu and the pause screen, moved only when the place or the window changes ----------
function place() {
  const w = scene === 'menu' ? CFG.BTN_MENU : CFG.BTN_PAUSE, r = cv.getBoundingClientRect(), k = r.width / 960, s = st.btn.style;
  const bw = Math.max(88, w[2] * k), bh = Math.max(CFG.MIN_PX, w[3] * k);
  s.left = Math.max(4, Math.min(innerWidth - bw - 4, r.left + (w[0] + w[2] / 2) * k - bw / 2)) + 'px'; s.top = r.top + w[1] * k + 'px'; s.width = bw + 'px'; s.height = bh + 'px'; s.fontSize = Math.max(15, 17 * k) + 'px';
}
function makeButton() {
  const b = st.btn = el('button', TXT.OPEN + (TOUCH ? '' : ' (' + root.ShapeControls.keyName(CFG.KEY) + ')'));
  b.id = 'cfOpen'; b.type = 'button'; b.tabIndex = -1;
  b.addEventListener('click', () => { audioUnlock(); open(); });
  document.body.append(b); addEventListener('resize', () => { if (st.shown > 0) place(); });
}
// once per drawn frame: writes to the page only when something changed
function frame() {
  const want = !canOpen() || root.PHONE.up || (root.PHONE.small && scene === 'menu') ? 0 : scene === 'menu' ? 1 : 2;
  if (want !== st.shown) { st.shown = want; if (want) place(); st.btn.style.display = want ? 'block' : 'none'; }
  if (st.padOn) padStep();
}

// ---------- gamepad on the menus: a press becomes the key the page already knows ----------
function padStep() {
  const ps = navigator.getGamepads(), D = CFG.PAD, z = CFG.PAD_DEAD; let p = null, now = 0;
  for (let i = 0; i < ps.length && !p; i++) if (ps[i] && ps[i].connected) p = ps[i];
  if (!p) return;
  for (let i = 0; i < p.buttons.length && i < 16; i++) if (p.buttons[i].pressed) now |= 1 << i;
  if (p.axes[1] < -z) now |= 1 << D.up; if (p.axes[1] > z) now |= 1 << D.down; if (p.axes[0] < -z) now |= 1 << D.left; if (p.axes[0] > z) now |= 1 << D.right;
  const hit = now & ~st.pad; st.pad = now;
  if (hit) padPress(hit, D);
}
function padPress(hit, D) {
  const was = b => (hit >> b) & 1, live = scene === 'fight' && !paused && !cardOpen && !st.open;
  // in a running fight the pad belongs to the fighter: only Start is read here
  if (live) { if (was(D.start)) send('Escape'); return; }
  if (paused && !cardOpen && !st.open && !dummyUp()) { if (was(D.start)) send('Escape'); else if (was(D.set)) send(CFG.KEY); else if (was(D.moves)) send('KeyC'); else if (was(D.quit)) send('KeyQ'); return; }
  if (was(D.up)) send('ArrowUp'); else if (was(D.down)) send('ArrowDown'); else if (was(D.left)) send('ArrowLeft'); else if (was(D.right)) send('ArrowRight');
  else if (was(D.ok) || was(D.start)) send('Enter'); else if (was(D.back)) send('Escape');
  else if (scene === 'menu' && was(D.set)) send(CFG.KEY); else if (scene === 'menu' && was(D.moves)) send('KeyE');
}
function send(code) { for (const t of ['keydown', 'keyup']) root.dispatchEvent(new KeyboardEvent(t, { code, cancelable: true })); }
addEventListener('gamepadconnected', () => { st.padOn = true; });
// before every other key handler of the page
addEventListener('keydown', onKey, true);

// called once by index.html when the page's own objects exist
function init() { document.head.append(style()); applyVolume(); applyShake(); makeButton(); }
// pause screen: the gamepad line, once a gamepad is in use
function drawPause(cx) { if (!st.padOn) return; cx.textAlign = 'center'; cx.fillStyle = '#fff'; cx.font = '18px system-ui'; cx.fillText(TXT.PAUSE_PAD, 480, CFG.PAUSE_PAD_Y); cx.textAlign = 'left'; }
root.COMFORT = { CFG, TXT, V, init, frame, open, close, setTo, mark, striped, clash, tileArt, drawPause, get isOpen() { return st.open; } };
})(window);
