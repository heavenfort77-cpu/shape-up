// Shape Up on a phone (PHONE1, leo 2026-12-30: no first screen that is tiny or hard to read). Own file; index.html calls PHONE.resize() and PHONE.frame().
// The game is played sideways (leo 2026-12-30, "why upright. it make no sense"): an upright phone shows one card that asks to turn it, and the game waits behind it.
// The game draws every screen on one 960 x 540 picture. On a phone that picture is small, so the screens that are read (menu, painter select, ladder,
// move list) become page screens here with text and buttons of a phone's size, in the same colours, font, stripes and paintings.
// The page is written only when what it shows has changed.
(function (root) {
'use strict';
// ===================== PHONE CONFIG =====================
const PHONE_CFG = {
  // off = the old small screens
  ON: true,
  // a touch screen counts as a phone when the picture is drawn smaller than this share of 960 x 540
  SMALL_AT: 0.85,
  // text size of the page screens
  FONT: 'min(2.5vw,4.6vh)',
  // the turn card: text size, how long the drawn phone takes for one turn (s)
  TURN_FONT: 'min(6vw,3.4vh)', TURN_S: 2.6,
  // colours: ink, panel, text, quiet text, highlight, edge
  INK: '#0b0a0d', PANEL: '#17141aee', TEXT: '#f4ecd8', DIM: '#b9bacb', HI: '#ffd84a', EDGE: '#c9962b', CAP: '#2a2530',
};
const PHONE_TEXT = {
  SETTINGS: 'Settings', MOVES: 'All moves', BACK: 'Back', FIGHT: 'Fight', MENU: 'Menu',
  TURN: 'Turn your phone sideways', TURN_WAIT: 'The game waits for you.', TURN_NET: 'Your online fight is still going.', TURN_LOCK: 'Nothing happens? Switch off the rotation lock of your phone.', TURN_TAP: 'Or tap here to turn it',
  YOU: 'You: ', NEXT: 'Next', DONE: 'Beaten', OR: 'or', HOLD: 'hold', CHANGE: 'Use ', EASY: 'Easy', CLASSIC: 'Classic', HOWTO: 'How to fight', MORE: 'More moves',
};
// ===================== end PHONE CONFIG =====================
const Q = PHONE_CFG, T = PHONE_TEXT;
const pads = document.getElementById('touch');
let page = null, turn = null, turnSub = null, back = null, up = false, wait = false, small = false, sig = -1, off = -1, booted = false, writes = 0;
const el = (tag, c, parent, text) => { const e = document.createElement(tag); if (c) e.className = c; if (text) e.textContent = text; if (parent) parent.appendChild(e); return e; };
// a screen that changes while the finger is still down puts a new button under it, and the browser then clicks that one: only a tap that began on the button counts
let downOn = null; addEventListener('pointerdown', e => { downOn = e.target; }, true);
const mine = e => !e.detail || e.currentTarget.contains(downOn);
const on = (e, f) => { e.addEventListener('click', v => { if (!mine(v)) return; root.audioUnlock(); f(); }); return e; };
function build() {
  const s = el('style');
  s.textContent = `#ph{display:none;position:fixed;box-sizing:border-box;color:${Q.TEXT};font:600 ${Q.FONT} system-ui,sans-serif;text-align:center}` +
    `#ph{inset:0;z-index:5;background:${Q.INK};flex-direction:column;gap:.7em;padding:max(.8em,env(safe-area-inset-top)) max(1em,env(safe-area-inset-right)) max(.8em,env(safe-area-inset-bottom)) max(1em,env(safe-area-inset-left));touch-action:none}#ph.on{display:flex}` +
    '#ph>canvas{position:absolute;left:0;top:0;width:100%;height:100%;z-index:-1;margin:0;background:none}' +
    `#ph button{font:inherit;color:inherit;background:${Q.PANEL};border:2px solid ${Q.EDGE};border-radius:.6em;min-height:44px;min-width:0;padding:.3em .5em;margin:0;touch-action:inherit}#ph .d{font:1.15em "Shape Display",system-ui,sans-serif}` +
    `#ph button.hi{background:${Q.HI};color:${Q.INK};border-color:${Q.HI}}#ph .q{display:block;font-weight:400;font-size:max(12px,.86em);color:${Q.DIM};margin-top:.25em}#ph button.hi .q{color:${Q.INK}}` +
    `#ph h1{font:1.7em "Shape Display",system-ui,sans-serif;margin:0}#ph h2{font:1.45em "Shape Display",system-ui,sans-serif;margin:0}#ph .box{background:${Q.PANEL};border:2px solid ${Q.EDGE};border-radius:.6em;padding:.5em .7em}` +
    // menu
    '#ph .modes{flex:1;display:grid;gap:.7em;grid-auto-rows:1fr;grid-template-columns:1fr 1fr;min-height:0}#ph .more{display:grid;grid-template-columns:repeat(4,1fr);gap:.6em}#ph .modes .q{font-size:max(12px,.8em)}' +
    // painter select
    '#ph .cards{flex:1;min-height:0;display:grid;gap:.5em;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(2,minmax(0,1fr))}' +
    `#ph .card{position:relative;padding:0;overflow:hidden;background-size:cover;background-position:50% 20%;border-width:3px;border-color:#0000}#ph .card.pick{border-color:#fff}#ph .card .n{position:absolute;left:0;right:0;bottom:0;padding:.2em .3em .3em;background:#0b0a0dcc;text-align:left}#ph .card .q{color:${Q.TEXT};margin:0;font-size:max(12px,.8em)}` +
    '#ph .act{display:grid;gap:.5em;grid-template-rows:3fr 2fr}' +
    // ladder
    `#ph .path{flex:1;min-height:0;display:grid;gap:.4em;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}#ph .step{display:flex;flex-direction:column;align-items:center;gap:.2em;overflow:hidden;background:${Q.PANEL};border:2px solid #0000;border-radius:.5em;padding-bottom:.3em}#ph .step i{flex:1;width:100%;background-size:cover;background-position:50% 20%}#ph .step.now{border-color:${Q.HI};color:${Q.HI}}#ph .step.out{opacity:.45}#ph .step .q{margin:0}#ph .step .d{font-size:max(12px,.92em)}` +
    '#ph .two{display:grid;grid-template-columns:2fr 1fr;gap:.6em}#ph .two button{min-height:3.2em}' +
    // move list
    `#ph .list{flex:1;min-height:0;overflow-y:auto;touch-action:pan-y;text-align:left;-webkit-overflow-scrolling:touch}#ph .list h3{font:1.15em "Shape Display",system-ui,sans-serif;color:${Q.HI};margin:.9em 0 .4em}#ph .list h3:first-child{margin-top:0}#ph .row:first-child,#ph h3+.row{border-top-color:#0000}#ph .two.even{grid-template-columns:1fr 1fr}#ph .row{padding:.55em 0;border-top:1px solid #fff2}#ph .row b{color:${Q.HI}}#ph .row p{margin:.25em 0 0;font-weight:400}#ph .ks{display:flex;flex-wrap:wrap;align-items:center;gap:.3em;margin-top:.25em}#ph kbd{font:inherit;font-size:max(12px,.92em);padding:.12em .45em;border:2px solid ${Q.HI};border-radius:.35em;background:${Q.CAP}}` +
    // the turn card: a phone drawn upright that turns onto its side, over everything else
    `#turn{display:none;position:fixed;inset:0;z-index:99;flex-direction:column;align-items:center;justify-content:center;gap:1em;padding:1.2em;box-sizing:border-box;background:${Q.INK};color:${Q.TEXT};font:600 ${Q.TURN_FONT} system-ui,sans-serif;text-align:center;touch-action:none}#turn.on{display:flex}#turn h2{font:1.6em/1.25 "Shape Display",system-ui,sans-serif;margin:0;text-wrap:balance}#turn p{margin:0}#turn .q{font-weight:400;font-size:max(14px,.8em);color:${Q.DIM};text-wrap:balance}` +
    `#turn i{position:relative;width:5em;height:9em;margin:1em 2em 1.5em;box-sizing:border-box;border:.4em solid ${Q.HI};border-radius:.9em;background:${Q.PANEL};transform:rotate(-90deg);animation:turn ${Q.TURN_S}s ease-in-out infinite}#turn i:after{content:"";position:absolute;left:50%;bottom:.35em;width:1.4em;height:.25em;margin-left:-.7em;border-radius:.2em;background:${Q.HI}}@keyframes turn{0%,20%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}@media(prefers-reduced-motion:reduce){#turn i{animation:none}}` +
    `#turn button{font:inherit;color:${Q.INK};background:${Q.HI};border:0;border-radius:.6em;min-height:48px;padding:.6em 1.2em}` +
    `body.ph{background:${Q.INK}}body.ph #lobby{z-index:6}` +
    'body.phoff #touch,body.phend #helpbtn{visibility:hidden!important}';
  document.head.appendChild(s); page = el('div'); page.id = 'ph'; turn = el('div'); turn.id = 'turn'; turn.setAttribute('role', 'alert');
  el('i', '', turn); el('h2', '', turn, T.TURN); turnSub = el('p', '', turn);
  // Android turns the game itself, but only after a tap and in full screen; an iPhone cannot, so it gets no button
  const html = document.documentElement, so = screen.orientation;
  if (document.fullscreenEnabled && html.requestFullscreen && so && so.lock) {
    const b = el('button', '', turn, T.TURN_TAP);
    b.addEventListener('click', () => { html.requestFullscreen().then(() => so.lock('landscape').catch(() => { b.remove(); return document.exitFullscreen(); })).catch(() => b.remove()); });
  }
  el('p', 'q', turn, T.TURN_LOCK); document.body.append(page, turn);
}
// the stripes of the menus, filling the whole screen
function stripes() {
  const b = root.LOOK.back; if (!back) back = document.createElement('canvas');
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), k = Math.min(devicePixelRatio || 1, 2); back.width = w * k; back.height = h * k;
  if (!b) return back;
  const c = back.getContext('2d'), z = Math.max(w * k / b.width, h * k / b.height); c.drawImage(b, (w * k - b.width * z) / 2, (h * k - b.height * z) / 2, b.width * z, b.height * z); c.fillStyle = '#0b0a0d99'; c.fillRect(0, 0, back.width, back.height);
  return back;
}
const two = (box, a, fa, b, fb, c) => { const r = el('div', c || 'two', box); on(el('button', 'd hi', r, a), fa); on(el('button', 'd', r, b), fb); };
const key = code => root.ShapeArcade.key({ code });
const art = (e, i) => { e.style.backgroundImage = `url("${CARD_IMG[i].currentSrc || CARD_IMG[i].src}")`; e.style.backgroundColor = P[i].color; };
const PAGES = {
  // the online panel is a page part of its own (arcade.js); it only gets the stripes behind it
  lobby() {},
  menu(box) {
    const A = root.ShapeArcade, X = A.TEXT; el('h1', '', box, X.MENU_TITLE); const m = el('div', 'modes', box);
    for (const k of A.AR_CONFIG.MODES) { const b = el('button', k === 'arcade' ? 'hi' : '', m); el('span', 'd', b, X.MODES[k]); el('span', 'q', b, X.MODE_HINT[k]); on(b, () => A.chooseMode(k)); }
    const r = el('div', 'more', box), b1 = el('button', '', r, CTLMODE.easy ? X.CTL_EASY : X.CTL_CLASSIC), b2 = el('button', '', r, X.DIFF + X.DIFFS[ShapeModes.MODES_CONFIG.DIFFICULTY]);
    on(b1, chooseControls); on(b2, A.nextDiff); on(el('button', '', r, T.MOVES), showMoves); on(el('button', '', r, T.SETTINGS), COMFORT.open);
  },
  select(box) {
    const A = root.ShapeArcade, wait = A.A.mode === 'online' && A.A.net.picked; el('h2', '', box, wait ? A.TEXT.NET_WAIT_PICK : VIEW.SELECT_TITLE); const m = el('div', 'cards', box);
    for (let i = 0; i < P.length; i++) { const b = el('button', i === pick ? 'card pick' : 'card', m), n = el('div', 'n', b); art(b, i); el('span', 'd', n, P[i].name); el('span', 'q', n, P[i].special.name); on(b, () => { if (wait) return; if (i === pick) startMatch(); else { pick = i; SA.play(0, SA.EV.UI_MOVE, 0); } }); }
    const c = el('div', 'act', m); on(el('button', 'd hi', c, T.FIGHT), () => { if (!wait) startMatch(); }); on(el('button', 'd', c, T.MENU), () => key('Escape'));
  },
  ladder(box) {
    const A = root.ShapeArcade, X = A.TEXT, L = A.A.L; el('h2', '', box, X.LADDER_TITLE + (L.idx + 1) + X.LADDER_OF + L.order.length);
    if (L.idx === 0) el('div', 'box', box, X.LADDER_STORY[0]); el('div', '', box, T.YOU + P[L.pick].name); const m = el('div', 'path', box);
    L.order.forEach((p, i) => { const s = el('div', 'step' + (i === L.idx ? ' now' : i < L.idx ? ' out' : ''), m); art(el('i', '', s), p); const n = el('div', '', s); el('span', 'd', n, P[p].name); if (i <= L.idx) el('span', 'q', n, i < L.idx ? T.DONE : T.NEXT); });
    two(box, T.FIGHT, () => key('Enter'), T.MENU, () => key('Escape'));
  },
  list(box) {
    const D = CTL.phoneRows(), l = el('div', 'list box', null), caps = (up2, ks, sep) => { const k = el('div', 'ks', up2); let plus = null; ks.forEach((c, i) => { if (c === '~') el('span', 'q', k, T.OR).style.margin = 0; else if (c === '+') { plus = el('span', 'ks', k, '+'); plus.style.margin = 0; plus.style.flexWrap = 'nowrap'; } else { if (i && sep) el('span', '', k, sep); el('kbd', '', plus || k, c); plus = null; } }); };
    el('h2', '', box, D.who || T.HOWTO); box.appendChild(l);
    for (const p of D.parts) { if (p.head) el('h3', '', l, p.head); for (const r of p.rows) { const e = el('div', 'row', l); if (r.name) el('b', '', e, r.name); caps(e, r.keys, r.sep); if (r.text) el('p', '', e, r.text); } }
    two(box, T.BACK, () => cardKey('Escape'), T.CHANGE + (CTLMODE.easy ? T.CLASSIC : T.EASY), () => cardKey('KeyE'), 'two even');
  },
};
function show(id) {
  page.textContent = ''; page.className = id ? 'on' : ''; document.body.classList.toggle('phpage', !!id); writes++;
  if (id) { page.appendChild(stripes()); PAGES[id](page); }
}
// up = the phone is upright: the card is on and the game waits (an online fight cannot wait: the rival plays on)
function resize() {
  if (!Q.ON || !TOUCH) return;
  if (!page) build();
  const u = innerHeight > innerWidth, A = root.ShapeArcade, net = !!A && A.A.mode === 'online'; sig = -1;
  small = Math.min(innerWidth / 960, innerHeight / 540) < Q.SMALL_AT; document.body.classList.toggle('ph', small);
  if (u !== up) {
    up = u; wait = u && !net; turn.className = u ? 'on' : ''; if (u) turnSub.textContent = net ? T.TURN_NET : T.TURN_WAIT;
    if (booted) { releaseAll(); root.ShapeAudio.pause(wait || paused); }
  }
  booted = true;
}
const PAGE_OF = { menu: 1, select: 2, ladder: 3, lobby: 5 }, PAGE_ID = ['', 'menu', 'select', 'ladder', 'list', 'lobby'];
// every drawn frame: numbers only, a page is written when they change
function frame() {
  if (!small) return page && page.className ? clear() : undefined;
  const A = root.ShapeArcade.A, p = cardOpen ? (CTL.page === 4 ? 0 : 4) : PAGE_OF[scene] | 0;
  const v = p && p + 8 * (CTLMODE.easy ? 1 : 0) + 16 * (p === 2 ? pick : p === 3 ? A.L.idx : p === 4 ? CTL.page : 0) + 512 * (p === 1 ? 'enh'.indexOf(ShapeModes.MODES_CONFIG.DIFFICULTY[0]) : A.mode === 'online' && A.net.picked ? 1 : 0);
  if (v !== sig) { sig = v; show(PAGE_ID[p]); }
  const o = scene === 'fight' ? paused || cardOpen ? 1 : 0 : 2;
  if (o !== off) { off = o; document.body.classList.toggle('phoff', o > 0); document.body.classList.toggle('phend', o > 1); }
}
function clear() { show(''); sig = off = -1; document.body.classList.remove('phoff', 'phend'); }
root.PHONE = { PHONE_CFG, PHONE_TEXT, mine, resize, frame, get small() { return small; }, get up() { return up; }, get wait() { return wait; }, get writes() { return writes; } };
})(window);
