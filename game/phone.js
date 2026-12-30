// Shape Up on a phone (PHONE1, leo 2026-12-30: no first screen that is tiny or hard to read). Own file; index.html calls PHONE.resize() and PHONE.frame().
// The game draws every screen on one 960 x 540 picture. On a phone that picture is small, so the screens that are read (menu, painter select, ladder,
// move list) become page screens here with text and buttons of a phone's size, in the same colours, font, stripes and paintings.
// On an upright phone the fight keeps its picture and gets the words of the bars, and the pause and end buttons, below it.
// The page is written only when what it shows has changed.
(function (root) {
'use strict';
// ===================== PHONE CONFIG =====================
const PHONE_CFG = {
  // off = the old small screens
  ON: true,
  // a touch screen counts as a phone when it is upright, or when the picture is drawn smaller than this share of 960 x 540
  SMALL_AT: 0.85,
  // text size of the page screens: upright, sideways
  FONT_UP: 'min(4.8vw,2.5vh)', FONT_SIDE: 'min(2.5vw,4.6vh)',
  // height of the line with both names under the picture (px); a super that is ready takes the place of the name
  NAMES_H: 30,
  // how much bigger words drawn inside the fight get on an upright phone
  WORDS: 1.65,
  // colours: ink, panel, text, quiet text, highlight, edge
  INK: '#0b0a0d', PANEL: '#17141aee', TEXT: '#f4ecd8', DIM: '#b9bacb', HI: '#ffd84a', EDGE: '#c9962b', CAP: '#2a2530',
};
const PHONE_TEXT = {
  BEGIN: 'Tap to begin', SKIP: 'Tap to skip', START: 'Tap to start', SETTINGS: 'Settings', MOVES: 'All moves', BACK: 'Back', FIGHT: 'Fight', MENU: 'Menu', AGAIN: 'Fight again', PICK: 'Pick again', REMATCH: 'Rematch', ON: 'Tap to continue', RETRY: 'Retry', RESUME: 'Resume',
  YOU: 'You: ', NEXT: 'Next', DONE: 'Beaten', OR: 'or', HOLD: 'hold', CHANGE: 'Use ', EASY: 'Easy', CLASSIC: 'Classic', HOWTO: 'How to fight', MORE: 'More moves',
};
// ===================== end PHONE CONFIG =====================
const Q = PHONE_CFG, T = PHONE_TEXT;
const pads = document.getElementById('touch');
let page = null, bar = null, names = null, back = null, side = [], say = null, said = '', off = -1, up = false, small = false, sig = -1, barSig = -1, cls = '', nm = ['', ''], st = ['', ''], shownNames = false, writes = 0;
const el = (tag, c, parent, text) => { const e = document.createElement(tag); if (c) e.className = c; if (text) e.textContent = text; if (parent) parent.appendChild(e); return e; };
// a screen that changes while the finger is still down puts a new button under it, and the browser then clicks that one: only a tap that began on the button counts
let downOn = null; addEventListener('pointerdown', e => { downOn = e.target; }, true);
const mine = e => !e.detail || e.currentTarget.contains(downOn);
const on = (e, f) => { e.addEventListener('click', v => { if (!mine(v)) return; root.audioUnlock(); f(); }); return e; };
function build() {
  const s = el('style');
  s.textContent = `#ph,#phb,#phn{display:none;position:fixed;box-sizing:border-box;color:${Q.TEXT};font:600 ${Q.FONT_UP} system-ui,sans-serif;text-align:center}@media(orientation:landscape){#ph{font-size:${Q.FONT_SIDE}}}` +
    `#ph{inset:0;z-index:5;background:${Q.INK};flex-direction:column;gap:.7em;padding:max(.8em,env(safe-area-inset-top)) max(1em,env(safe-area-inset-right)) max(.8em,env(safe-area-inset-bottom)) max(1em,env(safe-area-inset-left));touch-action:none}#ph.on,#phb.on,#phn.on{display:flex}` +
    '#ph>canvas{position:absolute;left:0;top:0;width:100%;height:100%;z-index:-1;margin:0;background:none}' +
    `#ph button,#phb button{font:inherit;color:inherit;background:${Q.PANEL};border:2px solid ${Q.EDGE};border-radius:.6em;min-height:44px;min-width:0;padding:.3em .5em;margin:0;touch-action:inherit}#ph .d,#phb .d{font:1.15em "Shape Display",system-ui,sans-serif}` +
    `#ph button.hi,#phb button.hi{background:${Q.HI};color:${Q.INK};border-color:${Q.HI}}#ph .q{display:block;font-weight:400;font-size:max(12px,.86em);color:${Q.DIM};margin-top:.25em}#ph button.hi .q{color:${Q.INK}}` +
    `#ph h1{font:2.5em "Shape Display",system-ui,sans-serif;margin:.1em 0 0}#ph h2{font:1.45em "Shape Display",system-ui,sans-serif;margin:0}#ph .box{background:${Q.PANEL};border:2px solid ${Q.EDGE};border-radius:.6em;padding:.5em .7em}` +
    // menu
    '#ph .modes{flex:1;display:grid;gap:.7em;grid-auto-rows:1fr;min-height:0}#ph .more{display:grid;grid-template-columns:1fr 1fr;gap:.6em}@media(orientation:landscape){#ph .modes{grid-template-columns:1fr 1fr}#ph .more{grid-template-columns:repeat(4,1fr)}#ph h1{font-size:1.7em;margin:0}#ph .modes .q{font-size:max(12px,.8em)}}' +
    // painter select
    '#ph .cards{flex:1;min-height:0;display:grid;gap:.5em;grid-template-columns:1fr 1fr;grid-template-rows:repeat(4,minmax(0,1fr))}@media(orientation:landscape){#ph .cards{grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(2,minmax(0,1fr))}}' +
    `#ph .card{position:relative;padding:0;overflow:hidden;background-size:cover;background-position:50% 20%;border-width:3px;border-color:#0000}#ph .card.pick{border-color:#fff}#ph .card .n{position:absolute;left:0;right:0;bottom:0;padding:.2em .3em .3em;background:#0b0a0dcc;text-align:left}#ph .card .q{color:${Q.TEXT};margin:0;font-size:max(12px,.8em)}` +
    '#ph .act{display:grid;gap:.5em;grid-template-rows:3fr 2fr}' +
    // ladder
    `#ph .path{flex:1;min-height:0;display:grid;gap:.4em;grid-auto-rows:minmax(0,1fr)}#ph .step{display:flex;align-items:center;gap:.7em;overflow:hidden;background:${Q.PANEL};border:2px solid #0000;border-radius:.5em;text-align:left}#ph .step i{align-self:stretch;flex:0 0 34%;background-size:cover;background-position:50% 20%}#ph .step.now{border-color:${Q.HI};color:${Q.HI}}#ph .step.out{opacity:.45}#ph .step .q{margin:0}` +
    '#ph .two{display:grid;grid-template-columns:2fr 1fr;gap:.6em}#ph .two button{min-height:3.2em}@media(orientation:landscape){#ph .path{grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);grid-auto-rows:auto}#ph .step{flex-direction:column;gap:.2em;text-align:center;padding-bottom:.3em}#ph .step i{flex:1;width:100%}}' +
    // move list
    `#ph .list{flex:1;min-height:0;overflow-y:auto;touch-action:pan-y;text-align:left;-webkit-overflow-scrolling:touch}#ph .list h3{font:1.15em "Shape Display",system-ui,sans-serif;color:${Q.HI};margin:.9em 0 .4em}#ph .list h3:first-child{margin-top:0}#ph .row:first-child,#ph h3+.row{border-top-color:#0000}#ph .two.even{grid-template-columns:1fr 1fr}#ph .row{padding:.55em 0;border-top:1px solid #fff2}#ph .row b{color:${Q.HI}}#ph .row p{margin:.25em 0 0;font-weight:400}#ph .ks{display:flex;flex-wrap:wrap;align-items:center;gap:.3em;margin-top:.25em}#ph kbd{font:inherit;font-size:max(12px,.92em);padding:.12em .45em;border:2px solid ${Q.HI};border-radius:.35em;background:${Q.CAP}}` +
    // under the picture
    '#phb{left:0;right:0;z-index:5;flex-wrap:wrap;justify-content:center;gap:.8em;padding:0 1em}#phb p{flex:0 0 100%;margin:0;min-height:3.9em;font:italic 1.25em/1.3 Georgia,"Times New Roman",serif;text-wrap:balance}#phb p:empty{min-height:0}#phb.ask p:empty{min-height:3.9em}#phb button{flex:1 0 40%;min-height:3.2em}#phb.ask{bottom:0;align-content:flex-start}#phb.ask button{border:0;background:none;font-size:1.25em}' +
    `#phn{left:0;right:0;height:${Q.NAMES_H}px;z-index:3;justify-content:space-between;align-items:center;gap:.6em;padding:0 .6em;font-size:15px;pointer-events:none;white-space:nowrap}#phn span span{color:${Q.HI}}` +
    `body.ph{background:${Q.INK}}` +
    'body.phask #c{position:relative;top:calc(50vh - 28.125vw - 5vh)}body.phoff #touch,body.phend #helpbtn{visibility:hidden!important}body.phbar #teach{visibility:hidden!important}';
  document.head.appendChild(s); say = el('p');
  page = el('div'); page.id = 'ph'; bar = el('div'); bar.id = 'phb'; names = el('div'); names.id = 'phn';
  // the opening and the ending go on with a tap anywhere, not only on the words
  bar.addEventListener('click', e => { if ((e.target !== bar && e.target !== say) || !mine(e)) return; root.audioUnlock(); if (scene === 'opening') tapOpening(); else if (scene === 'champion') key('Enter'); });
  for (let i = 0; i < 2; i++) { const o = el('span', '', names), a = document.createTextNode(''), b = el('span'); if (i) o.append(b, a); else o.append(a, b); side.push({ a, b }); }
  document.body.append(names, page, bar);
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
    if (L.idx === 0) el('div', 'box', box, up ? X.LADDER_STORY.join(' ') : X.LADDER_STORY[0]); el('div', '', box, T.YOU + P[L.pick].name); const m = el('div', 'path', box);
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
const BARS = {
  opening(box) { on(el('button', 'd', box, OPN.gated ? T.BEGIN : OPN.atTitle ? T.START : T.SKIP), tapOpening); },
  pause(box) { on(el('button', 'd hi', box, T.RESUME), () => { paused = false; SA.pause(false); }); on(el('button', 'd', box, T.MENU), () => { paused = false; SA.pause(false); root.ShapeArcade.toMenu(); }); on(el('button', 'd', box, T.SETTINGS), COMFORT.open); },
  ending(box) { on(el('button', 'd', box, root.ShapeArcade.A.ending.held ? T.ON : T.SKIP), () => key('Enter')); },
  end(box) {
    const A = root.ShapeArcade.A, s = A.endState;
    if (s === 'over' || s === 'netlost' || s === 'desync') { on(el('button', 'd hi', box, T.MENU), () => key(s === 'over' ? 'Escape' : 'Enter')); return; }
    on(el('button', 'd hi', box, A.mode === 'arcade' ? T.RETRY : A.mode === 'online' ? T.REMATCH : T.AGAIN), () => { if (!key('Enter')) scene = 'select'; }); on(el('button', 'd', box, A.mode === 'online' ? T.PICK : T.MENU), () => key('Escape'));
  },
};
function show(id) {
  page.textContent = ''; page.className = id ? 'on' : ''; document.body.classList.toggle('phpage', !!id); writes++;
  if (id) { page.appendChild(stripes()); PAGES[id](page); }
}
function showBar(id) {
  bar.textContent = ''; bar.className = id ? ASK[id] ? 'on ask' : 'on' : ''; document.body.classList.toggle('phbar', !!id && !ASK[id]); writes++;
  if (id) { bar.appendChild(say); BARS[id](bar); const r = cv.getBoundingClientRect(); bar.style.top = ASK[id] ? 0 : r.bottom + Q.NAMES_H + 6 + 'px'; bar.style.paddingTop = ASK[id] ? r.bottom + 24 + 'px' : 0; }
}
function resize() {
  if (!Q.ON || !TOUCH) return;
  if (!page) build();
  up = innerHeight > innerWidth; small = up || Math.min(innerWidth / 960, innerHeight / 540) < Q.SMALL_AT; sig = barSig = -1;
  document.body.classList.toggle('ph', small); HUD.bare(up); COACH.words(up ? Q.WORDS : 1);
}
const PAGE_OF = { menu: 1, select: 2, ladder: 3 }, PAGE_ID = ['', 'menu', 'select', 'ladder', 'list'], BAR_ID = ['', 'opening', 'pause', 'end', 'ending'], ASK = { opening: 1, ending: 1 }, END = { '': 0, retry: 1, over: 2, done: 3, netlost: 4, desync: 5 };
// every drawn frame: numbers only, a page is written when they change
function frame() {
  if (page) COACH.settle();
  if (!small) return page && (page.className || bar.className || shownNames) ? clear() : undefined;
  const A = root.ShapeArcade.A, p = cardOpen ? (CTL.page === 4 ? 0 : 4) : PAGE_OF[scene] | 0;
  const v = p && p + 8 * (CTLMODE.easy ? 1 : 0) + 16 * (p === 2 ? pick : p === 3 ? A.L.idx : p === 4 ? CTL.page : 0) + 512 * (p === 1 ? 'enh'.indexOf(ShapeModes.MODES_CONFIG.DIFFICULTY[0]) : A.mode === 'online' && A.net.picked ? 1 : 0);
  if (v !== sig) { sig = v; show(PAGE_ID[p]); }
  const ask = scene === 'opening' || scene === 'load' || scene === 'champion', o = scene === 'fight' ? paused || cardOpen ? 1 : 0 : 2;
  if (o !== off) { off = o; document.body.classList.toggle('phoff', o > 0); document.body.classList.toggle('phend', o > 1); }
  const b = !up || cardOpen ? 0 : scene === 'opening' ? 1 : paused && scene === 'fight' ? 2 : scene === 'end' ? 3 : scene === 'champion' && A.ending ? 4 : 0, w = b && b + 4 * (b === 1 ? (OPN.gated ? 1 : OPN.atTitle ? 2 : 0) : b === 3 ? END[A.endState] | 0 : b === 4 && A.ending.held ? 1 : 0) + (ask ? 64 : 0);
  if (up && ask !== (cls === 'ask')) { cls = ask ? 'ask' : ''; document.body.classList.toggle('phask', ask); barSig = -1; if (!ask) teachPlace(); }
  if (w !== barSig) { barSig = w; showBar(BAR_ID[b]); }
  const y = (b === 1 ? OPN.say : b === 4 ? A.ending.say : b === 3 ? A.defeat ? A.defeat.say : A.say : '') || '';
  if (y !== said) say.textContent = said = y;
  const n = up && !cardOpen && !paused && scene === 'fight';
  if (n !== shownNames) { shownNames = n; names.className = n ? 'on' : ''; names.style.top = cv.getBoundingClientRect().bottom + 'px'; }
  if (n) for (let i = 0; i < 2; i++) { const a = HUD.words[i] ? '' : HUD.names[i]; if (a !== nm[i]) side[i].a.data = nm[i] = a; if (HUD.words[i] !== st[i]) side[i].b.textContent = st[i] = HUD.words[i]; }
}
function clear() { show(''); showBar(''); names.className = ''; shownNames = false; sig = barSig = off = -1; document.body.classList.remove('phoff', 'phend'); if (cls) { cls = ''; document.body.classList.remove('phask'); } }
// the Training lesson's card under the picture
function coach() { const b = cv.getBoundingClientRect(), y = b.bottom + Q.NAMES_H, t = pads.getBoundingClientRect(); COACH.place(up, 8, y, innerWidth - 16, (t.height ? t.top : innerHeight) - y); }
root.PHONE = { PHONE_CFG, PHONE_TEXT, mine, coach, resize, frame, get small() { return small; }, get up() { return up; }, get below() { return up ? Q.NAMES_H : 0; }, get writes() { return writes; } };
})(window);
