// Shape Up first-fight teacher (TEACH2, leo 2026-12-30, from a player: "wall of text", "didn't know what LP or HP meant", "one small strip across the middle").
// One hint at a time, one or two moves each, in the player's first real fights: big keys, plain names, ticked when the move is really done.
// A page element over (or, on an upright phone, under) the picture, so its letters keep a readable size on every screen. Written on change only.
// index.html calls label() with the keys, place() on resize, step() per frame, calm() per fight tick, reads nothing else.
(function (root) {
'use strict';
// ===================== TEACH CONFIG =====================
const TEACH_CFG = {
  // letter size of a move's name: share of the picture's width, smallest and largest (css px)
  SIZE: 0.026, MIN_PX: 20, MAX_PX: 34,
  // top edge of the card over the picture, as a share of its height (just under the health bars)
  TOP: 0.185,
  // room needed under the picture to put the card there instead (css px, on top of the touch buttons), and the gap above it
  UNDER_PX: 84, UNDER_GAP: 10,
  // less room than this (px): the card is set tighter
  FLAT_PX: 150,
  // see-through while a jumping fighter is behind the card (0 to 1): fighter higher than this (world px) and nearer to the middle than this (share of the picture)
  THIN: 0.35, THIN_Y: 40, THIN_X: 0.3,
  // seconds the ticked card stays before the next one; seconds the last card stays
  NEXT_S: 1.1, LAST_S: 5,
  // walking toward the rival counts after this many world px
  WALK_PX: 40,
  // the rival stands still and open until the first card is ticked and gone, at most this many ticks of round 1 (60 = 1 s)
  CALM_F: 720,
  // localStorage key: how many cards this player has finished
  STORE: 'shapeup.teach.v1',
  // colours: card, edge, name, quiet line, done, keycap, keycap while held
  BG: 'rgba(11,10,13,0.88)', EDGE: '#f3d98b', TEXT: '#ffffff', DIM: '#d9d0bd', OK: '#8fe08a', CAP: '#2a2530', HELD: '#f3d98b', HELD_TEXT: '#0b0a0d',
};
// every player-facing string. {sp} {rise} {back} = this painter's own move names, {need} {have} = tiles
const TEACH_TEXT = {
  WALK: 'Walk', LP: 'Light Punch', HP: 'Heavy Punch', LK: 'Light Kick', HK: 'Heavy Kick', BLOCK: 'Block (hold)', GUARD: 'Guard', SUPER: 'Super',
  S_PUNCH: 'Walk up to your rival and land a punch', S_HEAVY: 'Slower, but it hits harder', S_KICK: 'One is fast, one is strong',
  S_BLOCK: 'Hold away from your rival as they attack', S_SPECIAL: 'Your special move', S_ROLL: 'Hold {d}, add {f}, let go of {d}, then press {p}', S_ROLL_TOUCH: 'Slide your thumb down, then toward your rival, then tap {p}',
  S_MORE: 'Add a direction for two more', S_GUARD: 'Press just before a hit: no damage, and you steal floor', S_SUPER: 'You own enough floor for your super',
  S_FLOOR: 'Your hits paint the floor. Super needs {need} tiles, you own {have}', NICE: 'Nice!',
  LAST: 'You know the basics', S_LAST: 'Every move: pause, then {card}', S_LAST_TOUCH: 'Every move: the ? button',
};
// the cards in order. it = the moves on it: [action to press, direction with it ('' none), name]
const CARDS = {
  punch: { sub: 'S_PUNCH', it: [['fw', '', 'WALK'], ['lp', '', 'LP']] }, heavy: { sub: 'S_HEAVY', it: [['hp', '', 'HP']] },
  kick: { sub: 'S_KICK', it: [['lk', '', 'LK'], ['hk', '', 'HK']] }, block: { sub: 'S_BLOCK', it: [['bk', '', 'BLOCK']] },
  special: { sub: 'S_SPECIAL', it: [['ez', '', 'sp']] }, more: { sub: 'S_MORE', it: [['ez', 'down', 'rise'], ['ez', 'bk', 'back']] }, roll: { sub: 'S_ROLL', it: [['roll', '', 'sp']] },
  guard: { sub: 'S_GUARD', it: [['df', '', 'GUARD']] }, super: { sub: 'S_SUPER', it: [['ezs', '', 'SUPER']] }, last: { sub: 'S_LAST', it: [] },
};
const ORDER = { easy: ['punch', 'heavy', 'kick', 'block', 'special', 'more', 'guard', 'super'], classic: ['punch', 'heavy', 'kick', 'block', 'roll', 'guard'] };
// ===================== end TEACH CONFIG =====================
const Q = TEACH_CFG, T = TEACH_TEXT;
let el = null, sub = null, count = null, rows = [], touch = false, key = null, order = ORDER.easy, painter = null, need = 8;
// at = card shown, got = its moves done (bits), t = time left of a finished card, sig = what is drawn, shown, writes = page writes so far (for the check)
let at = 0, got = 0, t = 0, sig = '', shown = false, writes = 0, btns = 0, lastBtn = 0, x0 = -1, size = 24, flat = false, wide = 9999, inPic = true, thin = false, loaded = false, side = 0, glow = [];
const BTN = ['lp', 'hp', 'lk', 'hk'];
function mk(tag, cls, up) { const e = document.createElement(tag); e.className = cls; up.appendChild(e); return e; }
function build() {
  const st = document.createElement('style');
  st.textContent = `#teach{position:fixed;left:50%;transform:translateX(-50%);visibility:hidden;box-sizing:border-box;max-width:96vw;padding:.45em .9em .5em;background:${Q.BG};border:2px solid ${Q.EDGE};border-radius:.5em;color:${Q.TEXT};font:bold 24px system-ui,sans-serif;text-align:center;pointer-events:none;z-index:4;white-space:nowrap}` +
    `#teach.thin{opacity:${Q.THIN}}#teach.under{width:94vw;padding:.3em .5em}#teach.under .tr{flex-direction:column;align-items:center;gap:.45em}#teach.under .ts{font-size:max(12.5px,.68em)}#teach.flat{font-size:15px!important}#teach.under.flat{padding:.2em .5em}#teach.under.flat .tr{gap:.15em}` +
    '#teach.on{visibility:visible}#teach .tr{display:flex;justify-content:center;gap:1.4em}#teach .ti{display:flex;align-items:center;gap:.35em}#teach .ti.off,#teach kbd.off{display:none}' +
    `#teach kbd{font:inherit;min-width:1.7em;box-sizing:border-box;padding:.12em .4em;border:2px solid ${Q.EDGE};border-radius:.3em;background:${Q.CAP}}#teach kbd.held{background:${Q.HELD};color:${Q.HELD_TEXT}}` +
    `#teach .ok{color:${Q.OK}}#teach .ok kbd{border-color:${Q.OK}}#teach .ts{margin-top:.3em;font-size:.68em;font-weight:600;color:${Q.DIM};white-space:normal}#teach.done{border-color:${Q.OK}}#teach.done .ts{color:${Q.OK}}` +
    '#touch button.teach-glow{border-color:#f3d98b!important;box-shadow:0 0 0 3px #f3d98b,0 0 16px 4px #f3d98b99}';
  document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'teach'; el.setAttribute('aria-live', 'polite');
  const r = mk('div', 'tr', el); for (let i = 0; i < 2; i++) { const d = mk('div', 'ti off', r), caps = []; for (let k = 0; k < 4; k++) caps.push(mk('kbd', 'off', d)); rows.push({ d, caps, name: mk('span', '', d) }); }
  sub = mk('div', 'ts', el); document.body.appendChild(el);
}
function load() { loaded = true; try { at = Math.max(0, parseInt(localStorage.getItem(Q.STORE), 10) || 0); } catch (e) { at = 0; } }
function save() { try { localStorage.setItem(Q.STORE, String(at)); } catch (e) { return; } }
// k(action) = the player's key or button name, p = painter, easy = Easy controls, tiles = what the small super costs
function label(isTouch, k, p, easy, tiles) {
  if (!el) build(); if (!loaded) load();
  touch = isTouch; key = k; painter = p; need = tiles; const o = easy ? ORDER.easy : ORDER.classic;
  if (o !== order) { order = o; got = 0; } sig = '';
}
// where the picture is on the page (css px): the card sits under the health bars, or below the picture when an upright phone leaves room
// room = the widest the card may be (css px), so it stays clear of the ? button
function place(left, top, w, h, padTop, room) {
  if (!el) build();
  const px = Math.max(Q.MIN_PX, Math.min(Q.MAX_PX, w * Q.SIZE)), under = padTop - (top + h) > Q.UNDER_PX;
  size = px; wide = under ? 9999 : room; sig = ''; el.style.fontSize = px + 'px'; el.style.top = (under ? top + h + Q.UNDER_GAP : top + h * Q.TOP) + 'px'; el.classList.toggle('under', under); flat = under && padTop - (top + h) < Q.FLAT_PX; el.classList.toggle('flat', flat); inPic = !under; writes++;
}
function dir(a) { return a === 'fw' ? (side ? 'left' : 'right') : a === 'bk' ? (side ? 'right' : 'left') : a; }
function name(n) { return n === 'sp' ? painter.special.name : n === 'rise' ? painter.rise.name : n === 'back' ? painter.back.name : T[n]; }
function light(on) { for (const b of glow) b.classList.remove('teach-glow'); glow.length = 0; if (!on || !touch) return; for (const k of on) { const b = document.querySelector('#touch button[data-k="' + k + '"]'); if (b) { b.classList.add('teach-glow'); glow.push(b); } } }
function capsOf(it) {
  if (it[0] === 'roll') { const s = side ? 'left' : 'right'; return ['down', s, painter.special.btn === 'k' ? 'lk' : 'lp']; }
  if (it[0] === 'ezs' && !touch) return ['ez', 'hp'];
  return it[1] ? [dir(it[1]), it[0]] : [dir(it[0])];
}
function write(id, held, have) {
  writes++; const c = CARDS[id], fin = got === (1 << c.it.length) - 1, press = [];
  for (let i = 0; i < 2; i++) {
    const r = rows[i], it = c.it[i]; r.d.className = 'ti' + (it ? got >> i & 1 ? ' ok' : '' : ' off'); if (!it) continue;
    const ks = capsOf(it); for (let k = 0; k < 4; k++) { const a = ks[k]; r.caps[k].className = a ? held[a] ? 'held' : '' : 'off'; if (a) { r.caps[k].textContent = key(a); if (!(got >> i & 1)) press.push(a); } }
    // a phone button already carries the move's name: it is not said twice
    const nm = name(it[2]), dup = ks.length === 1 && key(ks[0]) === nm; r.name.textContent = (got >> i & 1 ? '\u2713' + (dup ? '' : ' ') : '') + (dup ? '' : nm);
  }
  if (id === 'last') { rows[0].d.className = 'ti ok'; for (const k of rows[0].caps) k.className = 'off'; rows[0].name.textContent = '\u2713 ' + T.LAST; }
  const s = id === 'last' ? (touch ? T.S_LAST_TOUCH : T.S_LAST) : id === 'super' && have < need ? T.S_FLOOR : id === 'roll' && touch ? T.S_ROLL_TOUCH : T[c.sub];
  sub.textContent = fin && id !== 'last' ? T.NICE : s.replace('{need}', need).replace('{have}', have).replace('{card}', 'C').replace(/\{([dfp])\}/g, (m, x) => key(x === 'd' ? 'down' : x === 'f' ? dir('fw') : painter.special.btn === 'k' ? 'lk' : 'lp'));
  el.classList.toggle('done', fin); light(fin ? null : press);
  // a card with long names is drawn smaller rather than run under a button (measured only when it is written)
  el.style.fontSize = size + 'px'; const w = el.offsetWidth; if (w > wide) el.style.fontSize = size * wide / w + 'px';
}
function show(on) { if (on === shown) return; shown = on; writes++; el.classList.toggle('on', on); if (!on) light(null); else sig = ''; }
function current() { return at < order.length ? order[at] : at === order.length ? 'last' : ''; }
// a fighter jumping behind the card: sx(f) = its place across the picture, 0 to 1
function cover(a, b, sx) {
  const on = inPic && shown && ((a.y > Q.THIN_Y && Math.abs(sx(a) - 0.5) < Q.THIN_X) || (b.y > Q.THIN_Y && Math.abs(sx(b) - 0.5) < Q.THIN_X));
  if (on !== thin) { thin = on; writes++; el.classList.toggle('thin', on); }
}
// one drawn frame. on = a real fight is running with nothing over it; k = held keys
function step(dt, on, g, S, k) {
  const id = current(); if (!on || !id) { if (el) show(false); x0 = -1; return; }
  const a = g.f[0], c = CARDS[id], ST = S.ST, MV = S.MV; side = a.face === 1 ? 0 : 1;
  // the button that started the move: a light punch and a light kick are the same move to the rules
  const now = (k.lp ? 1 : 0) | (k.hp ? 2 : 0) | (k.lk ? 4 : 0) | (k.hk ? 8 : 0), fresh = now & ~btns; btns = now; if (fresh) lastBtn = fresh;
  const mv = a.st === ST.MOVE ? a.mv : 0, hit = mv && a.hitDone > 0; let have = 0;
  if (id === 'super') for (let i = 0; i < g.tiles.length; i++) if (g.tiles[i] === 0) have++;
  if (t > 0) { t -= dt; if (t <= 0) { at++; got = 0; x0 = -1; save(); show(false); return; } }
  else if (id === 'last') t = Q.LAST_S;
  else {
    for (let i = 0; i < c.it.length; i++) {
      const w = c.it[i][0], n = BTN.indexOf(w); let ok = false;
      if (w === 'fw') { if (x0 < 0) x0 = a.x; ok = (a.x - x0) * a.face >= Q.WALK_PX; if ((a.x - x0) * a.face < 0) x0 = a.x; }
      else if (n >= 0) ok = hit && !S.isSpec(mv) && (lastBtn >> n & 1) === 1 && (id !== 'punch' || g.f[1].st === ST.HITSTUN);
      else if (w === 'bk') ok = a.st === ST.BLOCKSTUN;
      else if (w === 'roll') ok = mv === MV.SPECIAL || mv === MV.SPECIAL2;
      else if (w === 'df') ok = mv === MV.DEFENCE;
      else if (w === 'ezs') ok = mv > 0 && S.isSuper(mv);
      else ok = mv === (c.it[i][1] === 'down' ? MV.RISE : c.it[i][1] ? MV.BACK : MV.SPECIAL);
      if (ok) got |= 1 << i;
    }
    if (got === (1 << c.it.length) - 1) t = Q.NEXT_S;
  }
  // drawn again only when something on the card changed
  let e = at * 64 + got * 16 + side; for (let i = 0; i < c.it.length; i++) { const ks = c.it[i]; e = e * 8 + (k[dir(ks[0])] ? 1 : 0) + (ks[1] && k[dir(ks[1])] ? 2 : 0) + (ks[0] === 'roll' ? (k.down ? 1 : 0) + (k[dir('fw')] ? 2 : 0) + (now ? 4 : 0) : 0) + (ks[0] === 'ezs' && k.ez ? 2 : 0); }
  e = e * 40 + have; show(true);
  if (e !== sig) { sig = e; write(id, k, have); }
}
// true while the rival should stand still: the first card (a blocked punch does not tick it), until it is gone
function calm(frame, round) { return at === 0 && round <= 1 && frame < Q.CALM_F; }
root.TEACH = { TEACH_CFG, TEACH_TEXT, CARDS, ORDER, label, place, step, cover, calm, get quiet() { return at < order.length - 1; }, jump(n) { at = n; got = 0; t = 0; sig = ''; }, reset() { at = 0; got = 0; t = 0; x0 = -1; sig = ''; }, get id() { return current(); }, get got() { return got; }, get shown() { return shown; }, get writes() { return writes; } };
})(window);
