// Shape Up game modes in the page: mode menu, arcade ladder (beat the other 6, be crowned best of the best),
// versus CPU and online 1v1 (rollback, WebRTC codes or the claude.ai room).
// Loaded before the page's main script; it reads the page's globals (g, S, P, B, keys, scene, ...) only inside functions.
'use strict';
(function (root) {
const MO = root.ShapeModes, NET = root.ShapeNet, CPU = root.ShapeCPU;

const AR_CONFIG = {
  // shared-keyboard 2P versus (leo 2026-12-21: "co op through IRT, not sharing a keyboard": off, online is the 2P mode)
  // mode menu entries in order (labels are the keys of TEXT.MODES); leo 2026-12-21: no shared-keyboard 2P (removed 2026-12-22)
  MODES: ['arcade', 'training', 'online', 'cpu'],
  // training: round length in frames (never ends on the clock: 24 h at 60 Hz) and the dummy's HP share below which it is refilled
  TRAIN_ROUND_FRAMES: 5184000,
  TRAIN_REFILL: 0.5,
  // tap buttons (x, y, w, h on the 960x540 canvas; 56+ px tall so a phone thumb hits them): arcade loss screen and ladder card
  BTN_END_RETRY: [240, 340, 220, 70], BTN_END_MENU: [500, 340, 220, 70], BTN_END_MENU_ONLY: [370, 340, 220, 70],
  // menu: the line that shows the chosen controls (tap or click it to change)
  BTN_CONTROLS: [690, 196, 230, 50],
  // EASY2: the CPU level button under it: a tap steps easy, normal, hard (phones had no way to change it); 62 high = 44 px on a 390 px phone
  BTN_DIFF: [690, 256, 230, 62],
  // EASY2 (leo 2026-12-23 picked Easy controls and met the Normal CPU): choosing Easy controls also sets the CPU to Easy (false = not linked)
  LINK_EASY: true,
  BTN_LADDER_FIGHT: [560, 448, 160, 56], BTN_LADDER_MENU: [740, 448, 160, 56],
  // leo 2026-12-22: the arcade winner gets the painted ending (ending.js), a lost arcade fight the generic defeat scene
  ENDING: true,
  // defeat scene: Retry and Menu buttons sit under the frame from the first frame (Retry is reachable at once)
  BTN_DEF_RETRY: [240, 452, 220, 70], BTN_DEF_MENU: [500, 452, 220, 70], BTN_DEF_MENU_ONLY: [370, 452, 220, 70],
  // PeerJS (short room codes), loaded only when online play opens
  PEER_LIB: 'lib/peerjs-1.5.4.min.js',
  // gamepad buttons (standard mapping), d-pad down crouch, d-pad up jump
  // B1 (leo 12-22, LP HP LK HK): X light punch, A light kick, Y heavy punch, B heavy kick (SF pad layout), LT = DEF (own defence), LB = throw (LP+LK); no special button (leo 12-22: motions only)
  PAD: { up: [12], lp: [2], lk: [0], hp: [3], hk: [1], df: [6], left: [14], right: [15], down: [13], throw: [4], ez: [5] },
  // gamepad stick dead zone
  PAD_DEAD: 0.5,
  // seconds between room hello messages while waiting for the other player
  ROOM_HELLO_S: 1,
  // menu colours: background, panel, text, dim text, highlight
  COL_BG: '#16182a', COL_PANEL: '#24273d', COL_TEXT: '#ffffff', COL_DIM: '#b9bacb', COL_HI: '#ffd84a',
  // LOOK1 (leo 2026-12-26): display font of the headings, menu rows, buttons and result; ink panel per screen: left, top, right, bottom (px)
  F_TITLE: '62px ' + root.LOOK.FONT, F_HEAD: '30px ' + root.LOOK.FONT, F_ROW: '20px ' + root.LOOK.FONT, F_BTN: '22px ' + root.LOOK.FONT, F_SMALL: '15px ' + root.LOOK.FONT, F_RESULT: '44px ' + root.LOOK.FONT,
  PANEL_MENU: [210, 34, 944, 526], PANEL_LADDER: [18, 18, 942, 534], RESULT_INK: '#0b0a0d', RESULT_LINE: 10,
  // W1 (leo 2026-12-21 "fix it", laptop trace 79/54/49 ms): a VS card before each fight; under it the stage layers, floor tiles,
  // winner-colour fields and the 'color' blend get their first draws, so none of them lands in a fight frame. Off = old start.
  // leo 2026-12-21 kept the VS card (decision card, 14:39)
  LOAD_CARD: true,
  // shortest time the VS card shows (s), so it reads as a card and not a flash
  LOAD_MIN_S: 0.5,
  // longest time it may show (s): a stage file that never loads starts the fight anyway (flat floor fallback)
  LOAD_CAP_S: 4,
  // LOAD1: a slow connection: from this many seconds on, the VS card shows a bar while the fighters' art arrives. The cap above counts from
  // the moment the art is in (or has failed for good), so a slow download never starts a fight without its painted fighters
  LOAD_BAR_S: 1, LOAD_BAR: [340, 420, 280, 8],
  // W2 (laptop trace 14:10: the post-banner freezes are the GPU process building a draw pipeline the first time a draw state is
  // used): under the VS card every draw state the fight uses is drawn once (2 px or off in the corner, covered by the card)
  WARM_ALPHAS: [1, 0.5],
  // transform kinds: 0 = axis aligned, other = rotated (radians), as fighters, effects and projectiles are drawn
  WARM_ROTS: [0, 0.3],
  // line widths and caps the fight strokes with (effects, hurtboxes, HUD frames)
  WARM_LINES: [[1, 'butt'], [3, 'round'], [7, 'round']],
  // every font the fight, HUD, banner, lessons and pause screen draw with (each gets its glyphs rasterised under the card)
  WARM_FONTS: ['58px ' + root.LOOK.FONT, '46px ' + root.LOOK.FONT, '44px ' + root.LOOK.FONT, '26px ' + root.LOOK.FONT, '22px ' + root.LOOK.FONT, '14px system-ui', 'bold 22px system-ui', 'bold 15px system-ui', 'bold 19px system-ui', 'bold 18px system-ui', 'bold 30px system-ui', '28px system-ui', '12px system-ui', '15px system-ui'],
  // draw-state warm items done per VS card frame (8 = the W2 laptop run; 1 brought the post-banner freezes back, W3 runs)
  WARM_PER_FRAME: 8,
  // of the items that draw a whole alphabet: this many per frame (8 made two frames of 49 to 73 ms on the laptop, 2026-12-26)
  WARM_TEXT_PER_FRAME: 2,
  // W4 dress rehearsal under the VS card (laptop W3: single-state warm-ups miss the GPU work, which depends on the frame's mix of draws):
  // two expert bots fight REH_FRAMES sim frames on the real match state, drawn with the real drawFight every REH_STEPS frames,
  // through each look a fight has (banner, open fight, supers, KO, winner colour fading in and out); then the state is restored exactly
  REH: true,
  REH_FRAMES: 432,
  REH_STEPS: 6,
  // rehearsal phases (sim frame from which each look starts): open fight, both supers ready, a KO, round-2 look with the winner colour, fade out
  REH_FIGHT: 60, REH_SUPER0: 120, REH_SUPER1: 186, REH_KO: 246, REH_WIN: 312, REH_WIN_FULL: 372, REH_FADE: 402,
  // KO1: seconds of the knockout view that one rehearsed step stands for (11 looks: hit, fall, floor, win pose, camera in and out)
  REH_KO_S: 0.026,
  // camera lift in pixels for every second rehearsed look with the winner's colour (not a whole number, so the stage edges fall between pixel rows)
  REH_LIFT: 0.4,
};
// every string shown to the player
const TEXT = {
  MODES: { arcade: 'Arcade', training: 'Training', cpu: 'Versus CPU', online: 'Online versus (2 players)' },
  MODE_HINT: { arcade: 'Beat the other six painters in a row. Only one style can be the best.', training: 'New here? Learn specials, the floor and the guard on a dummy.', cpu: 'One match against a CPU painter.', online: 'Two players, each on their own device: one hosts, the other types the 5-letter code.' },
  DIFF: 'CPU: ', DIFFS: { easy: 'Easy', normal: 'Normal', hard: 'Hard' }, DIFF_KEYS: 'Left/right: change', DIFF_TAP: 'Tap: change',
  CTL_EASY: 'Controls: Easy', CTL_CLASSIC: 'Controls: Classic', CTL_KEY: 'E: change   C: all moves', CTL_TAP: 'Tap: change',
  MENU_TITLE: 'SHAPE UP', MENU_SUB: 'Seven styles. One frame.', MENU_KEYS: 'Up/down choose, Enter starts',
  BTN_RETRY: 'Retry', BTN_MENU: 'Menu', BTN_FIGHT: 'Fight', LOAD_VS: 'VS', LOAD_ART: 'Loading the painters',
  LADDER_TITLE: 'Arcade: fight ', LADDER_OF: ' of ', LADDER_NEXT: 'Next rival', LADDER_KEYS: 'Enter: fight    Esc: menu',
  LADDER_STORY: ['Six rivals stand between you and the frame.', 'Beat each one and take their colour.', 'Only the last style standing hangs on the wall.'],
  LOST: ' wins this fight', RETRY: 'Enter: continue (retry this fight)    Esc: menu', OVER: 'Game over    Enter: menu',
  WIN_CPU: ' shapes up!', WIN_P: ' wins', AGAIN: 'Enter or tap: choose again', TAP_AGAIN: 'Tap: choose again', TAP_REMATCH: 'Tap: rematch',
  ONLINE_AGAIN: 'Enter: rematch    Esc: pick again', ONLINE_WAIT_AGAIN: 'Waiting for the other player...',
  TAG_CPU: ' (CPU)', TAG_DUMMY: ' (dummy)', TAG_YOU: ' (you)', TAG_RIVAL: ' (rival)',
  NET_WAIT_PICK: 'Waiting for the other painter...', NET_LOST: 'Connection lost. Enter: menu', NET_PING: 'ping ', NET_MS: ' ms',
  NET_DESYNC: 'Out of sync: the match is stopped. Enter: menu',
  L_HOST: 'Host a game', L_JOIN: 'Join a game', L_CODE_IS: 'Your room code:', L_CODE_TELL: 'Tell it to your friend. The fight starts when they join.',
  L_CODE_ASK: 'Room code from your friend:', L_JOIN_GO: 'Join', L_ADV: 'No code server? Use copy-paste codes', L_ADV_HOST: 'Make the first code', L_ADV_JOIN: 'I got a code from my friend', L_LOADING: 'Connecting to the code server...',
  L_BAD_CODE: 'No game with that code. Check the letters with your friend.', L_NO_SERVER: 'The code server cannot be reached. Try the copy-paste codes.', L_ROOM: 'Play inside claude.ai (room)', L_BACK: 'Back',
  L_HOST_1: '1. Send this code to your friend:', L_HOST_2: '2. Paste the code your friend sends back:', L_CONNECT: 'Connect',
  L_JOIN_1: '1. Paste the code your friend sent:', L_JOIN_2: '2. Send this code back to your friend:', L_MAKE: 'Make my code',
  L_COPY: 'Copy', L_COPIED: 'Copied', L_WORKING: 'Making a code (a few seconds)...', L_WAITING: 'Waiting for the connection...',
  L_ROOM_NAME: 'Room name (both players type the same):', L_ROOM_HOST: 'Host in this room', L_ROOM_JOIN: 'Join this room',
  L_NO_RTC: 'Inside claude.ai only the room works (direct connections are blocked). For room codes, play the itch.io build.',
  L_ROOM_DENIED: 'This page does not let you send moves. Ask the owner to share it with you as a contributor, or play the itch.io build.',
  L_ERR: 'Could not connect: ',
};

const A = {
  mode: 'cpu', menu: 0, m: null, L: null, seenRound: -1, prevKo: 0, cpu: null,
  pads: false,
  net: { link: null, sess: null, side: 0, myPick: -1, otherPick: -1, picked: false, again: [false, false], state: 'off', room: null, roomTried: false, helloT: 0, err: '' },
  endState: '', ui: null,
  // fight audio: whose music plays = the player's own fighter, in every mode (leo 2026-12-30; online each device plays its own player's), and whether both fighters' sounds are prepared
  musicId: '', prep: true,
};
// dash pattern of the P2 cursor (built once)
const DASH = [8, 6], NO_DASH = [];

// ---------- match ----------
function ensureMatch() { if (!A.m) { A.m = MO.makeMatch(S, g); MO.MODES_CONFIG.ROUNDS_TO_WIN = VIEW.ROUNDS_TO_WIN; wins = A.m.wins; } return A.m; }
// round length of a normal fight, kept to restore after training
const ROUND_F0 = root.ShapeSim.CONFIG.ROUND_FRAMES;
function startFight(p0, p1, stageOf) {
  const m = ensureMatch(); rehearseEnd();
  root.ShapeSim.CONFIG.ROUND_FRAMES = A.mode === 'training' ? AR_CONFIG.TRAIN_ROUND_FRAMES : ROUND_F0;
  pick = p0; cpu = p1;
  loadStage(P[stageOf].id, P[p0].id, P[p1].id);
  FR.want(p0, p1); root.FXART.want(P[p0].id, P[p1].id, warmPush); LW.artT = 0;
  // F2: both fighters' kits and scores are prepared under the VS card (the card's time cap still ends the wait)
  A.musicId = P[A.mode === 'online' && A.net.side === 1 ? p1 : p0].id; A.prep = false;
  // arcade only: the end-scene narrator (defeat D1, winner lines) loads with the first ladder fight, not on the first ending (a game over can come first)
  if (A.mode === 'arcade') au('preloadNarrator2');
  root.ShapeAudio.preparePainters([P[p0].id, P[p1].id]).then(() => { A.prep = true; }, () => { A.prep = true; });
  MO.matchStart(m, p0, p1); A.seenRound = -1; A.prevKo = 0; A.endState = '';
  acc = 0;
  if (AR_CONFIG.LOAD_CARD) { root.ShapeVs.begin(p0, p1); scene = 'load'; LW.t = 0; LW.img.fill(null); LW.win = 0; LW.ws = 0; RH.r = 0; RH.done = !AR_CONFIG.REH; } else scene = 'fight';
}
// W1 warm state: the stage images already given a first draw under the card (by object, so a reloaded tile counts again),
// the winner fields drawn with the 'color' blend this match, and counters the checks read (proof the warm-up ran)
// W2: the draw-state warm list, built once (closures made at load, none per frame); each item draws one state at the corner
const WARM_CH = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u25cf\u00b7';
const WS = [];
function warmTf(r) { if (r) cx.setTransform(Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 4, 4); else cx.setTransform(1, 0, 0, 1, 0, 0); }
function warmImg(kind) { if (kind === 'img') return STG.far && STG.far.complete && STG.far.naturalWidth ? STG.far : null; const fr = MFR[pick] && MFR[pick][0]; return fr && fr.img ? fr.img : STG.winC[0]; }
for (const al of AR_CONFIG.WARM_ALPHAS) for (const r of AR_CONFIG.WARM_ROTS) {
  const pre = () => { warmTf(r); cx.globalAlpha = al; cx.fillStyle = '#fff'; cx.strokeStyle = '#fff'; cx.setLineDash(NO_DASH); };
  WS.push(() => { pre(); cx.fillRect(0, 0, 2, 2); });
  WS.push(() => { pre(); cx.lineWidth = 2; cx.strokeRect(0, 0, 3, 3); });
  WS.push(() => { pre(); cx.beginPath(); cx.arc(2, 2, 2, 0, 6.3); cx.fill(); });
  for (const [w, cap] of AR_CONFIG.WARM_LINES) WS.push(() => { pre(); cx.lineWidth = w; cx.lineCap = cap; cx.beginPath(); cx.arc(3, 3, 2, 0, 4); cx.stroke(); });
  WS.push(() => { pre(); cx.lineWidth = 2; cx.lineCap = 'butt'; cx.setLineDash(DASH); cx.beginPath(); cx.moveTo(0, 1); cx.lineTo(9, 1); cx.stroke(); cx.setLineDash(NO_DASH); });
  for (const k of ['canvas', 'img']) WS.push(() => { const im = warmImg(k); if (!im) return; pre(); cx.drawImage(im, 0, 0, 2, 2); });
  WS.push(() => { const f = STG.winC[0]; if (!f) return; pre(); cx.globalCompositeOperation = 'color'; cx.drawImage(f, 0, 0, 2, 2); cx.globalCompositeOperation = 'source-over'; });
}
const WS_TEXT = WS.length;
for (const f of AR_CONFIG.WARM_FONTS) WS.push(() => { warmTf(0); cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.font = f; cx.fillText(WARM_CH, 0, 40); });
WS.push(() => { warmTf(0); cx.globalAlpha = 0.5; cx.fillStyle = '#fff'; cx.font = AR_CONFIG.WARM_FONTS[0]; cx.fillText(WARM_CH, 0, 40); });
// W4: rehearsal state (snapshot made once per page, reused; bots made once)
const RH = { L: null, snap: null, b0: null, b1: null, r: 0, done: false, ok: 0, bad: 0, drawn: 0, cam: [0, 0], vs: [0, 0, 0, 0], hit: null, sum: 0 };
const LW = { artT: 0, ws: 0, stateDrawn: 0, t: 0, ims: [null, null, null, null], img: [null, null, null, null], win: 0, drawn: 0, winDrawn: 0, capped: 0 };
// one frame of the VS card: one first draw (2x2 at the corner, covered by the card's next frame); true when all is warm
function loadStep(dt) {
  LW.t += dt;
  if (!VIEW.STAGE_ART) return warmStates();
  const ims = LW.ims; ims[0] = STG.far; ims[1] = STG.near; ims[2] = STG.tiles[0]; ims[3] = STG.tiles[1];
  cx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 4; i++) {
    const im = ims[i];
    if (LW.img[i] === im) continue;
    if (!im || !im.complete || !im.naturalWidth) return false;
    cx.drawImage(im, 0, 0, 2, 2, 0, 0, 2, 2); LW.img[i] = im; LW.drawn++; return false;
  }
  if (VIEW.STAGE_WIN_SWAP && STG.winReady >= 4) {
    if (STG.winBuilt < 4) { stageBuildStep(); return false; }
    if (LW.win < 4) {
      cx.globalCompositeOperation = 'color'; cx.drawImage(STG.winC[LW.win], 0, 0, 2, 2, 0, 0, 2, 2); cx.globalCompositeOperation = 'source-over';
      LW.win++; LW.winDrawn++; return false;
    }
  } else if (VIEW.STAGE_WIN_SWAP && !STG.winFail) return false;
  // (a winner picture that failed to load does not hold the card: the fight starts and the swap stays off; LOAD_CAP_S covers late ones)
  if (STG.cache) cx.drawImage(STG.cache, 0, 0, 2, 2);
  return warmStates();
}
// W2: the draw states, WARM_PER_FRAME a frame; state restored after (the card's draw sets its own); true when all are done
function warmStates() {
  if (FR.busy() || WARM.i !== WARM.n) return false;
  if (LW.ws >= WS.length) return rehearse();
  // a whole alphabet at double size takes 3 to 5 ms to draw and as long again to hand over, so those items come a few per frame
  for (let n = LW.ws < WS_TEXT ? AR_CONFIG.WARM_PER_FRAME : AR_CONFIG.WARM_TEXT_PER_FRAME; n > 0 && LW.ws < WS.length; n--) { WS[LW.ws++](); LW.stateDrawn++; if (LW.ws === WS_TEXT) break; }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.lineCap = 'butt'; cx.setLineDash(NO_DASH);
  return false;
}
// ADAPT: what versus matches have learned about the player (t = null until the first match)
const VT = { t: null };
// page asks to start a match from the select screen
function startMatch() {
  if (A.mode === 'arcade') { A.L = MO.makeLadder(P.length, pick, (Math.random() * 1e9) | 0, B.rng); toLadder(); return; }
  if (A.mode === 'online') { netPick(); return; }
  // training: a dummy, no CPU; dummy.js picks its painter (the next one until the player chooses) and what it does
  if (A.mode === 'training') { A.cpu = null; startFight(pick, root.ShapeDummy.rival(pick, P.length), pick); return; }
  const c = (pick + 1 + Math.floor(Math.random() * (P.length - 1))) % P.length;
  const lv = MO.cpuLevel();
  // ADAPT: versus matches keep learning while the page is open; a new CPU level starts over
  if (!VT.t || VT.t.diff !== MO.MODES_CONFIG.DIFFICULTY) VT.t = MO.makeTrack(); else VT.t.fight++;
  A.cpu = CPU.makeCpu(lv, Math.max(lv, MO.ladderLevels()[MO.ladderLevels().length - 1]), (Math.random() * 1e9) | 0, VT.t);
  startFight(pick, c, pick);
}
// the ladder screen: the next rival is known, so both fighters' art starts coming while the player reads
function toLadder() { scene = 'ladder'; FR.want(A.L.pick, MO.ladderOpponent(A.L)); }
function ladderFight() {
  const o = MO.ladderOpponent(A.L), lv = MO.ladderLevels();
  // the CPU of this fight, rubber-banded up to the difficulty's last-fight level at most
  // ADAPT: the run's first two rivals learn how the player plays, the rest use it (a retry keeps what was learned)
  if (A.L.track) A.L.track.fight = A.L.idx;
  A.cpu = CPU.makeCpu(MO.ladderLevel(A.L), lv[lv.length - 1], (Math.random() * 1e9) | 0, A.L.track);
  startFight(A.L.pick, o, o);
}

// one fixed step of the fight; called by the page's frame loop
function steps(dt) {
  if (scene === 'load') {
    const ok = loadStep(dt) && root.FXART.ready() && A.prep && endingPrep();
    // LOAD1: the cap counts from the moment the art is in (frames.js gives up on its own)
    if (FR.busy()) LW.artT = LW.t;
    if ((ok && LW.t >= AR_CONFIG.LOAD_MIN_S) || LW.t - LW.artT >= AR_CONFIG.LOAD_CAP_S) { if (!ok) { LW.capped++; rehearseEnd(); } scene = 'fight'; acc = 0; roundLook(); }
    return;
  }
  if (scene === 'champion' || scene === 'end') { endStep(dt); return; }
  acc += dt;
  while (acc >= S.DT && scene === 'fight') { acc -= S.DT; one(); }
}
// the ending and the defeat scene in fixed steps; begun on their first step (after the page's scene-change audio)
function endStep(dt) {
  const e = scene === 'champion' ? A.ending : A.defeat;
  if (!e) return;
  if (!e.started) { e.begin(); A.endAcc = 0; }
  A.endAcc += dt;
  while (A.endAcc >= S.DT) { A.endAcc -= S.DT; e.step(S.DT); }
}
// optional sound hooks: audio.js adds prepareEnding/startEnding/endingCue/skipEnding/startDefeat/skipDefeat later;
// until then the scenes run silent (leo 12-22: merge silent if the sound is not approved yet)
function au(name, a, b) { const f = root.ShapeAudio && root.ShapeAudio[name]; if (typeof f === 'function') f(a, b); }
// the last ladder fight's VS card also builds the winner's painting (~0.4 s on a software GPU, once per run);
// true when ready or not needed. A.ending is dropped if the run ends another way (toMenu, back)
function endingPrep() {
  if (!AR_CONFIG.ENDING || A.mode !== 'arcade' || A.L.idx !== A.L.order.length - 1) return true;
  const w = P[A.L.pick].id;
  if (A.ending && A.ending.winner === w) return true;
  A.ending = makeEnding(w);
  // the winner's ending track is arranged offline under the same card (a cut card is fine: startEnding joins late)
  au('prepareEnding', w, root.ShapeEnding.EN.NAME_BEAT);
  return false;
}
function makeEnding(w) {
  const F = root.ShapeAudio && root.ShapeAudio.FIGHT, rivals = A.L.order.map(i => P[i].id);
  return root.ShapeEnding.createEnding(w, { painters: P, rivals, bpm: F && F[w] ? F[w].bpm : 0,
    onStart: () => au('startEnding'), onCue: n => au('endingCue', n), onSkip: () => au('skipEnding') });
}
function one() {
  const m = A.m;
  if (m.round !== A.seenRound) {
    A.seenRound = m.round;
    if (A.cpu && (A.mode === 'cpu' || A.mode === 'arcade')) CPU.cpuRound(A.cpu, (Math.random() * 1e9) | 0);
    newRound();
  }
  if (A.mode === 'online') {
    const n = A.net, s = n.sess;
    if (!s) return;
    if (s.stats.lost) { A.endState = 'netlost'; scene = 'end'; return; }
    if (s.stats.desyncs) { A.endState = 'desync'; scene = 'end'; return; }
    readMe(inp[0]);
    s.tick(NET.packInput(inp[0]), performance.now());
  } else {
    if (A.mode === 'training') { readMe(inp[0]); root.ShapeDummy.tick(g, S, inp[1], inp[0]); }
    else { readMe(inp[0]); CPU.cpuInput(g, g.f[1], g.f[0], A.cpu, inp[1], m.wins[1], m.wins[0]); if (VIEW.TEACH_IN_PLAY && TEACH.calm(g.frame, m.round)) { const q = inp[1]; q.left = q.right = q.up = q.down = q.lp = q.hp = q.lk = q.hk = q.ez = q.df = false; } }
    // training dummy never goes down: refilled below TRAIN_REFILL of full HP, before the step so no single hit can KO it
    if (A.mode === 'training' && g.f[1].hp < S.CONFIG.HP * AR_CONFIG.TRAIN_REFILL) g.f[1].hp = S.CONFIG.HP;
    // TEACH1: the guard lesson strikes the player, so the player is refilled the same way
    if (A.mode === 'training' && g.f[0].hp < S.CONFIG.HP * AR_CONFIG.TRAIN_REFILL) g.f[0].hp = S.CONFIG.HP;
    MO.matchStep(m, inp[0], inp[1]);
  }
  bannerT = m.banner;
  if (m.ko > 0 && A.prevKo === 0 && m.lastRound >= 0) STG.win = m.lastRound;
  A.prevKo = m.ko;
  // the picture drawn after this step already belongs to the new round: its own words and camera (they used to come one frame late)
  if (m.round !== A.seenRound) roundLook();
  if (m.done) finish();
}
function finish() {
  const m = A.m, won = m.winner === 0;
  if (A.mode === 'arcade') {
    const r = MO.ladderResult(A.L, won);
    A.endState = r; scene = r === 'champion' ? 'champion' : 'end'; if (r === 'next') toLadder();
    if (!AR_CONFIG.ENDING) return;
    // built under the VS card; a run that reached the champion without that card (LOAD_CARD off) builds it here, counted
    if (r === 'champion' && !(A.ending && A.ending.winner === P[A.L.pick].id)) { A.ending = makeEnding(P[A.L.pick].id); A.endLate = (A.endLate || 0) + 1; }
    if (r === 'retry' || r === 'over') {
      const over = r === 'over';
      A.defeat = root.ShapeEnding.createDefeat(P[pick].id, P[cpu].id, { painters: P, gameOver: over,
        onStart: () => au('startDefeat', over), onCue: n => au('endingCue', n), onSkip: () => au('skipDefeat') });
    }
    return;
  }
  if (A.mode === 'online') { A.net.again[0] = A.net.again[1] = false; }
  A.endState = 'done'; scene = 'end';
}
function idle(i) { i.left = i.right = i.up = i.down = i.lp = i.lk = i.hp = i.hk = i.df = i.ez = false; }
// this device's player: keys or touch, the pad, and on Easy one kick per press of the light kick however long it is held (EASY3: it is also the key
// that picks the other special, sent again while the Easy button is down). Held together with LP it is a throw, as before
let lkN = 0;
function readMe(i) {
  readPlayer(i); padRead(0, i);
  if (!i.lk) lkN = 0; else if (++lkN > S.CONFIG.EASY_HOLD && CTLMODE.easy && !i.ez && !i.lp) i.lk = false;
}
// gamepads: pad n adds to player n's input (never clears keyboard input)
function padRead(n, i) {
  if (!A.pads) return;
  const ps = navigator.getGamepads ? navigator.getGamepads() : null, p = ps && ps[n];
  if (!p || !p.connected) return;
  const bt = p.buttons, ax = p.axes, D = AR_CONFIG.PAD, dz = AR_CONFIG.PAD_DEAD;
  if (ax[0] < -dz || pb(bt, D.left)) i.left = true;
  if (ax[0] > dz || pb(bt, D.right)) i.right = true;
  if (ax[1] < -dz || pb(bt, D.up)) i.up = true;
  if (pb(bt, D.lp)) i.lp = true;
  if (pb(bt, D.lk)) i.lk = true;
  if (pb(bt, D.hp)) i.hp = true;
  if (pb(bt, D.hk)) i.hk = true;
  if (pb(bt, D.df)) i.df = true;
  // EASY1: RB = the Easy button, only when Easy controls are chosen
  if (CTLMODE.easy && pb(bt, D.ez)) i.ez = true;
  // N1: stick or d-pad down = crouch; LB = throw (J+K together, as on the keyboard)
  if (ax[1] > dz || pb(bt, D.down)) i.down = true;
  if (pb(bt, D.throw)) { i.lp = true; i.lk = true; }
}
function pb(bt, list) { for (let k = 0; k < list.length; k++) { const b = bt[list[k]]; if (b && b.pressed) return true; } return false; }
addEventListener('gamepadconnected', () => { A.pads = true; });

// leave any fight or screen for the menu (touch pause overlay, Esc in training): the match is dropped, a new one starts fresh
function toMenu() {
  rehearseEnd();
  const m = A.m; if (m) { m.done = true; m.banner = 0; m.ko = 0; }
  A.cpu = null; A.endState = ''; acc = 0;
  root.ShapeSim.CONFIG.ROUND_FRAMES = ROUND_F0;
  back();
}
function back() { scene = 'menu'; A.ending = null; A.defeat = null; netClose(); }
// returns true when the key was used here (the page then ignores it)
function key(e) {
  const c = e.code;
  // W1: the VS card takes no input (no pause, no fight keys until the fight starts)
  if (scene === 'load') return true;
  if (scene === 'menu') {
    const n = MENU.length;
    if (c === 'ArrowDown' || c === 'KeyS') A.menu = (A.menu + 1) % n;
    else if (c === 'ArrowUp' || c === 'KeyW') A.menu = (A.menu + n - 1) % n;
    else if (c === 'Enter' || c === 'Space' || c === 'KeyJ') chooseMode(MENU[A.menu]);
    // EASY1 (leo 2026-12-22 "player choose"): the controls can be changed from the menu too
    else if (c === 'KeyE') chooseControls();
    // TEACH2: the pages of keys are no longer shown before the menu, so the menu opens them
    else if (c === 'KeyC') showMoves();
    else if (c === 'ArrowLeft' || c === 'KeyA') setDiff(-1);
    else if (c === 'ArrowRight' || c === 'KeyD') setDiff(1);
    return true;
  }
  if (scene === 'ladder') { if (c === 'Enter' || c === 'Space' || c === 'KeyJ') ladderFight(); else if (c === 'Escape') back(); return true; }
  if (scene === 'champion') {
    // before the hold any key skips to the finished painting; at the hold Enter/Space/J go back to the menu
    const e = A.ending;
    if (!e) { back(); return true; }
    if (e.held && c !== 'Enter' && c !== 'Space' && c !== 'KeyJ') return true;
    if (e.input() === 'done') back();
    return true;
  }
  if (scene === 'lobby') { if (c === 'Escape') back(); return true; }
  if (scene === 'select') {
    if (c === 'Escape') { back(); return true; }
    if (A.mode === 'online' && A.net.picked) return true;
    return false;
  }
  if (scene === 'end') {
    if (A.mode === 'arcade') {
      if (A.defeat && A.defeat.t < root.ShapeEnding.DF.INPUT_GRACE) return true;
      if (A.defeat && !A.defeat.rest && (c === 'Enter' || c === 'Space' || c === 'Escape')) A.defeat.input();
      if (A.endState === 'retry' && (c === 'Enter' || c === 'Space')) { A.defeat = null; ladderFight(); }
      else if (c === 'Escape' || ((c === 'Enter' || c === 'Space') && A.endState === 'over')) back();
      return true;
    }
    if (A.mode === 'online') {
      if (A.endState !== 'done') { if (c === 'Enter' || c === 'Escape') back(); return true; }
      if (c === 'Enter' || c === 'Space') { A.net.again[A.net.side] = true; A.net.link.sendCtl({ t: 'again' }); netMaybeGo(); }
      else if (c === 'Escape') { A.net.link.sendCtl({ t: 'repick' }); netRepick(); }
      return true;
    }
    if (c === 'Enter' || c === 'Space') { scene = 'select'; }
    else if (c === 'Escape') back();
    return true;
  }
  if (scene === 'fight') {
    // training: Esc and P pause like every fight (page pause panel; Q there goes to the menu through toMenu)
    // online cannot pause: the other player's game would wait
    if (A.mode === 'online' && (c === 'Escape' || c === 'KeyP')) return true;
  }
  return false;
}
// CPU difficulty (easy / normal / hard), changed with left/right on the menu and remembered on this device
const DIFFS = ['easy', 'normal', 'hard'];
// menu rows (built once)
const MENU = AR_CONFIG.MODES;
function setDiff(d) { saveDiff(DIFFS[Math.max(0, Math.min(DIFFS.length - 1, DIFFS.indexOf(MO.MODES_CONFIG.DIFFICULTY) + d))]); }
function nextDiff() { saveDiff(DIFFS[(DIFFS.indexOf(MO.MODES_CONFIG.DIFFICULTY) + 1) % DIFFS.length]); }
function saveDiff(v) {
  MO.MODES_CONFIG.DIFFICULTY = v;
  try { localStorage.setItem('shapeup.difficulty', v); } catch (e) { /* storage off */ }
}
// EASY2: a change of controls moves the CPU level once: to Easy with Easy controls, from Easy back to Normal with Classic. Hard is never
// touched, and a level the player sets afterwards stays. linked = the controls this was last done for ('easy', 'classic' or '')
let linked = '';
try { linked = localStorage.getItem('shapeup.difficulty.for') || ''; } catch (e) { /* storage off */ }
function linkDiff(now) {
  if (now === 'easy' ? MO.MODES_CONFIG.DIFFICULTY === 'normal' : linked === 'easy' && MO.MODES_CONFIG.DIFFICULTY === 'easy') saveDiff(now === 'easy' ? 'easy' : 'normal');
  linked = now;
  try { localStorage.setItem('shapeup.difficulty.for', now); } catch (e) { /* storage off */ }
}
try { const d = localStorage.getItem('shapeup.difficulty'); if (DIFFS.indexOf(d) >= 0) MO.MODES_CONFIG.DIFFICULTY = d; } catch (e) { /* storage off */ }
function chooseMode(md) {
  A.mode = md;
  if (md === 'online') { scene = 'lobby'; lobbyShow('start'); return; }
  scene = 'select';
}
// taps (canvas coordinates 960 x 540); returns true when used
function inBtn(r, x, y) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }
function button(r, label, hi) {
  const K = AR_CONFIG;
  cx.fillStyle = hi ? K.COL_HI : K.COL_PANEL; cx.fillRect(r[0], r[1], r[2], r[3]);
  cx.strokeStyle = K.COL_HI; cx.lineWidth = 2; cx.strokeRect(r[0], r[1], r[2], r[3]);
  cx.fillStyle = hi ? K.COL_BG : K.COL_TEXT; cx.font = K.F_BTN; cx.textAlign = 'center'; cx.fillText(label, r[0] + r[2] / 2, r[1] + r[3] / 2 + 8);
}
function tap(x, y) {
  if (scene === 'load') return true;
  if (scene === 'menu') {
    for (let i = 0; i < MENU.length; i++) { const y0 = 196 + i * 62; if (x > 300 && x < 660 && y > y0 && y < y0 + 50) { if (A.menu === i) chooseMode(MENU[i]); else A.menu = i; } }
    if (inBtn(AR_CONFIG.BTN_CONTROLS, x, y)) chooseControls();
    if (inBtn(AR_CONFIG.BTN_DIFF, x, y)) nextDiff();
    return true;
  }
  if (scene === 'ladder') { if (inBtn(AR_CONFIG.BTN_LADDER_MENU, x, y)) back(); else ladderFight(); return true; }
  if (scene === 'champion') { key({ code: 'Enter' }); return true; }
  // arcade loss: Retry or Menu buttons (a tap elsewhere does nothing, so a stray tap never starts a fight)
  if (scene === 'end' && A.mode === 'arcade') {
    const K = AR_CONFIG;
    const d = !!A.defeat, mo = d ? K.BTN_DEF_MENU_ONLY : K.BTN_END_MENU_ONLY, mn = d ? K.BTN_DEF_MENU : K.BTN_END_MENU, rt = d ? K.BTN_DEF_RETRY : K.BTN_END_RETRY;
    if (A.endState === 'over') { if (inBtn(mo, x, y)) back(); }
    else if (inBtn(mn, x, y)) back();
    else if (inBtn(rt, x, y)) key({ code: 'Enter' });
    return true;
  }
  if (scene === 'end') { key({ code: 'Enter' }); return true; }
  return false;
}

// ---------- drawing (scenes of this file) ----------
// returns true when this file drew the whole screen
function draw() {
  if (scene === 'menu') { drawMenu(); return true; }
  if (scene === 'ladder') { drawLadder(); return true; }
  if (scene === 'champion') { if (A.ending) A.ending.draw(cx); return true; }
  if (scene === 'end' && A.defeat) { drawDefeat(); return true; }
  if (scene === 'lobby') { root.LOOK.menu(cx, 170, 20, 790, 520); return true; }
  if (scene === 'load') { drawLoad(); return true; }
  return false;
}
// W4: one card frame of the rehearsal (REH_STEPS sim frames, muted, then one real fight draw, covered by the card); true when done
function rehearse() {
  if (RH.done) return true;
  const K = AR_CONFIG, m = A.m;
  if (RH.r === 0) {
    if (!RH.L) { RH.L = NET.makeSnapLayout(m); RH.snap = NET.makeSnap(RH.L); RH.b0 = B.makeBot(B.PROFILES.expert, B.rng(11)); RH.b1 = B.makeBot(B.PROFILES.expert, B.rng(23)); }
    NET.saveSnap(RH.L, m, RH.snap); RH.sum = NET.checksum(RH.L, m);
    RH.cam[0] = camX; RH.cam[1] = camY; RH.vs[0] = VS[0].dist; RH.vs[1] = VS[0].lastX; RH.vs[2] = VS[1].dist; RH.vs[3] = VS[1].lastX;
    RH.hit = g.onHit; g.onHit = null;
  }
  for (let n = 0; n < K.REH_STEPS && RH.r < K.REH_FRAMES; n++, RH.r++) {
    const r = RH.r;
    if (r === K.REH_SUPER0) g.tiles.fill(0); else if (r === K.REH_SUPER1) g.tiles.fill(1);
    if (r === K.REH_KO) g.f[1].hp = 1;
    if (r === K.REH_WIN) { m.wins[0] = 1; g.f[1].hp = S.CONFIG.HP; }
    B.botInput(g, g.f[0], g.f[1], RH.b0, inp[0]); B.botInput(g, g.f[1], g.f[0], RH.b1, inp[1]);
    SIM_STEP(g, inp[0], inp[1]);
  }
  const r = RH.r;
  bannerT = r < K.REH_FIGHT || (r >= K.REH_WIN && r < K.REH_FADE) ? 60 : 0;
  STG.win = r >= K.REH_WIN ? 0 : -1; STG.winA = r >= K.REH_FADE ? 0.5 : r >= K.REH_WIN_FULL ? 1 : r >= K.REH_WIN ? 0.5 : 0;
  // KO1: the knockout's own pictures (fall, floor, win pose, zoomed arena) get their first draw here too
  const F = root.FEEL.F, koLook = g.over && g.winner >= 0 && r >= K.REH_KO && r < K.REH_WIN;
  if (koLook) { if (!F.koSeen) root.FEEL.koBegin(g); root.FEEL.koView(g, F.koT + K.REH_KO_S * K.REH_STEPS, K.REH_KO_S * K.REH_STEPS); } else if (F.koSeen) root.FEEL.reset();
  camUpdate(VIEW.DT_MAX); if (VIEW.STAGE_ART && STG.cctx) stageTiles(0);
  // the winner's colour over a stage that sits between two pixel rows (camera lifted by a jump, or shaken by a hit) needs its own drawing program:
  // built in play it was one 36 to 49 ms frame about 1.6 s into a round (laptop trace 2026-12-24). Every second look with that colour is drawn that way here
  const lift = r >= K.REH_WIN && (r / K.REH_STEPS) & 1 ? K.REH_LIFT : 0; camY += lift;
  cx.setTransform(1, 0, 0, 1, 0, 0); drawFight(); RH.drawn++; camY -= lift;
  // KO1: both super pictures, whether or not a bot used its super
  if (VIEW.SUPER_CUTIN && r >= K.REH_SUPER0 && r < K.REH_KO) for (let lv = 0; lv < 3; lv++) { root.ShapeVs.cutIn(cx, 0, 0.5, lv); root.ShapeVs.cutIn(cx, 1, 0.5, lv); }
  if (r < K.REH_FRAMES) return false;
  rehearseEnd(); return true;
}
// ends the rehearsal, finished or cut short (card time cap, back to the menu, a new fight): a fight never starts from the rehearsal's own state
function rehearseEnd() {
  if (RH.done || RH.r === 0) return;
  const m = A.m;
  // restore: the match exactly as saved (checked by checksum), view state and the hit hook (SIM_STEP above skips the sound wrapper)
  NET.loadSnap(RH.L, m, RH.snap); if (NET.checksum(RH.L, m) === RH.sum) RH.ok++; else RH.bad++;
  camX = RH.cam[0]; camY = RH.cam[1]; VS[0].dist = RH.vs[0]; VS[0].lastX = RH.vs[1]; VS[1].dist = RH.vs[2]; VS[1].lastX = RH.vs[3];
  g.onHit = RH.hit; STG.win = -1; STG.winA = 0; bannerT = m.banner; stageResetTiles(); root.FEEL.reset();
  RH.done = true;
}
// W1 VS card: opaque, both painters' names in their colours (nothing of the fight is drawn behind it)
function drawLoad() {
  const K = AR_CONFIG;
  // VS1 (leo 2026-12-23): two paintings clash instead of words on blue; the bar shows on a slow download only
  if (root.ShapeVs.VS_CONFIG.ON) { root.ShapeVs.draw(cx, LW.t, LW.t >= K.LOAD_BAR_S && FR.busy() ? FR.progress() : -1, TEXT.LOAD_ART); return; }
  cx.fillStyle = K.COL_BG; cx.fillRect(0, 0, 480, 540); cx.fillRect(480, 0, 480, 540); cx.textAlign = 'center';
  cx.font = 'bold 48px system-ui'; cx.fillStyle = P[pick].color; cx.fillText(P[pick].name, 480, 210);
  cx.fillStyle = K.COL_HI; cx.font = 'bold 36px system-ui'; cx.fillText(TEXT.LOAD_VS, 480, 275);
  cx.font = 'bold 48px system-ui'; cx.fillStyle = P[cpu].color; cx.fillText(P[cpu].name, 480, 345);
  if (LW.t >= K.LOAD_BAR_S && FR.busy()) {
    const b = K.LOAD_BAR; cx.fillStyle = K.COL_PANEL; cx.fillRect(b[0], b[1], b[2], b[3]); cx.fillStyle = K.COL_HI; cx.fillRect(b[0], b[1], b[2] * FR.progress(), b[3]);
    cx.fillStyle = K.COL_DIM; cx.font = '15px system-ui'; cx.fillText(TEXT.LOAD_ART, 480, b[1] + 34);
  }
  cx.textAlign = 'left';
}
function drawMenu() {
  const K = AR_CONFIG, ctl = CTLMODE.easy ? 'easy' : 'classic';
  if (K.LINK_EASY && CTLMODE.known && linked !== ctl) linkDiff(ctl);
  const Q = K.PANEL_MENU; root.LOOK.menu(cx, Q[0], Q[1], Q[2], Q[3]);
  cx.textAlign = 'center'; cx.fillStyle = K.COL_TEXT; cx.font = K.F_TITLE; cx.fillText(TEXT.MENU_TITLE, 480, 118);
  cx.fillStyle = K.COL_DIM; cx.font = 'italic 20px system-ui'; cx.fillText(TEXT.MENU_SUB, 480, 160);
  for (let i = 0; i < MENU.length; i++) {
    const y0 = 196 + i * 62, on = i === A.menu;
    cx.fillStyle = on ? K.COL_HI : K.COL_PANEL; cx.fillRect(300, y0, 360, 50);
    cx.fillStyle = on ? K.COL_BG : K.COL_TEXT; cx.font = K.F_ROW; cx.fillText(TEXT.MODES[MENU[i]], 480, y0 + 32, 336);
  }
  cx.fillStyle = K.COL_DIM; cx.font = '15px system-ui'; cx.fillText(TEXT.MODE_HINT[MENU[A.menu]], 480, 488);
  cx.fillText(TEXT.MENU_KEYS, 480, 515);
  const B = K.BTN_CONTROLS; cx.fillStyle = K.COL_PANEL; cx.fillRect(B[0], B[1], B[2], B[3]); cx.strokeStyle = K.COL_HI; cx.lineWidth = 1; cx.strokeRect(B[0], B[1], B[2], B[3]);
  cx.fillStyle = K.COL_TEXT; cx.font = K.F_SMALL; cx.fillText(CTLMODE.easy ? TEXT.CTL_EASY : TEXT.CTL_CLASSIC, B[0] + B[2] / 2, B[1] + 21);
  cx.fillStyle = K.COL_DIM; cx.font = '13px system-ui'; cx.fillText(TOUCH ? TEXT.CTL_TAP : TEXT.CTL_KEY, B[0] + B[2] / 2, B[1] + 40);
  const D = K.BTN_DIFF; cx.fillStyle = K.COL_PANEL; cx.fillRect(D[0], D[1], D[2], D[3]); cx.strokeRect(D[0], D[1], D[2], D[3]);
  cx.fillStyle = K.COL_HI; cx.font = K.F_SMALL; cx.fillText(TEXT.DIFF + TEXT.DIFFS[MO.MODES_CONFIG.DIFFICULTY], D[0] + D[2] / 2, D[1] + 27);
  cx.fillStyle = K.COL_DIM; cx.font = '13px system-ui'; cx.fillText(TOUCH ? TEXT.DIFF_TAP : TEXT.DIFF_KEYS, D[0] + D[2] / 2, D[1] + 47); cx.textAlign = 'left';
}
function portrait(i, x, y, w, h, dim) {
  const im = CARD_IMG[i];
  cx.fillStyle = AR_CONFIG.COL_PANEL; cx.fillRect(x, y, w, h);
  if (im && im.complete && im.naturalWidth) cx.drawImage(im, x, y, w, h);
  else { cx.fillStyle = P[i].color; cx.fillRect(x + 8, y + 8, w - 16, h - 16); }
  if (dim) { cx.fillStyle = '#000b'; cx.fillRect(x, y, w, h); }
}
function drawLadder() {
  const K = AR_CONFIG, L = A.L;
  const Q = K.PANEL_LADDER; root.LOOK.menu(cx, Q[0], Q[1], Q[2], Q[3]);
  cx.textAlign = 'center'; cx.fillStyle = K.COL_TEXT; cx.font = K.F_HEAD;
  cx.fillText(TEXT.LADDER_TITLE + (L.idx + 1) + TEXT.LADDER_OF + L.order.length, 480, 64);
  cx.fillStyle = K.COL_DIM; cx.font = 'italic 17px system-ui';
  if (L.idx === 0) for (let i = 0; i < TEXT.LADDER_STORY.length; i++) cx.fillText(TEXT.LADDER_STORY[i], 480, 100 + i * 24);
  // the path: your painter on the left, the six rivals climbing to the right
  const n = L.order.length, w = 104, h = 92, gap = 18, x0 = 480 - (n * (w + gap) - gap) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (w + gap), y = 330 - i * 26;
    portrait(L.order[i], x, y, w, h, i < L.idx);
    if (i < L.idx) { cx.strokeStyle = K.COL_HI; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(x + 14, y + 14); cx.lineTo(x + w - 14, y + h - 14); cx.moveTo(x + w - 14, y + 14); cx.lineTo(x + 14, y + h - 14); cx.stroke(); }
    if (i === L.idx) { cx.strokeStyle = K.COL_HI; cx.lineWidth = 4; cx.strokeRect(x - 4, y - 4, w + 8, h + 8); }
    cx.fillStyle = i === L.idx ? K.COL_HI : K.COL_DIM; cx.font = (i === L.idx ? 'bold ' : '') + '14px system-ui'; cx.fillText(P[L.order[i]].name, x + w / 2, y + h + 20);
  }
  portrait(L.pick, 40, 430, 90, 80, false);
  cx.textAlign = 'left'; cx.fillStyle = K.COL_TEXT; cx.font = K.F_ROW; cx.fillText(P[L.pick].name, 142, 474);
  cx.textAlign = 'center'; cx.fillStyle = K.COL_TEXT; cx.font = K.F_ROW;
  cx.fillText(TEXT.LADDER_NEXT + ': ' + P[MO.ladderOpponent(L)].name, 730, 432);
  button(K.BTN_LADDER_FIGHT, TEXT.BTN_FIGHT, true); button(K.BTN_LADDER_MENU, TEXT.BTN_MENU, false);
  cx.fillStyle = K.COL_DIM; cx.font = '15px system-ui'; cx.textAlign = 'center'; cx.fillText(TEXT.LADDER_KEYS, 730, 528); cx.textAlign = 'left';
}
// the arcade loss: the defeat scene (ending.js) fills the screen, the key line and Retry/Menu buttons sit under it
function drawDefeat() {
  const K = AR_CONFIG;
  A.defeat.draw(cx);
  cx.fillStyle = K.COL_DIM; cx.font = '15px system-ui'; cx.textAlign = 'center';
  const ph = root.PHONE; if (!ph.small) cx.fillText(A.endState === 'over' ? TEXT.OVER : TEXT.RETRY, 480, 444);
  cx.textAlign = 'left';
  if (A.endState === 'over') button(K.BTN_DEF_MENU_ONLY, TEXT.BTN_MENU, true);
  else { button(K.BTN_DEF_RETRY, TEXT.BTN_RETRY, true); button(K.BTN_DEF_MENU, TEXT.BTN_MENU, false); }
}
// drawn over the select screen
function selectOverlay() {
  const K = AR_CONFIG;
  cx.textAlign = 'center'; cx.font = 'bold 18px system-ui';
  if (A.mode === 'online' && A.net.picked) { cx.fillStyle = K.COL_HI; cx.fillText(TEXT.NET_WAIT_PICK, 480, 520); }
  cx.textAlign = 'left';
}
// a phone has no keys: the same words without the key names
let nkIn = null, nkOut = '';
function noKeys(s) { if (s !== nkIn) { nkIn = s; nkOut = keyless(s); } return nkOut; }
function keyless(s) { return s === TEXT.AGAIN ? TEXT.TAP_AGAIN : s.replace(/\s*(Enter|Esc)( or tap)?:.*$/, '') || (A.mode === 'arcade' ? '' : TEXT.TAP_REMATCH); }
// end-of-match text for the page's end screen
function endText() {
  const m = A.m, K = AR_CONFIG;
  cx.fillStyle = '#000a'; cx.fillRect(0, 0, 960, 540); cx.textAlign = 'center';
  let t1 = '', t2 = '';
  if (A.endState === 'netlost') { t1 = ''; t2 = TEXT.NET_LOST; }
  else if (A.endState === 'desync') { t2 = TEXT.NET_DESYNC; }
  else if (A.mode === 'arcade') { t1 = P[cpu].name + TEXT.LOST; t2 = A.endState === 'over' ? TEXT.OVER : TEXT.RETRY; }
  else if (A.mode === 'online') {
    t1 = P[m.winner === 0 ? m.p0 : m.p1].name + TEXT.WIN_P;
    t2 = A.net.again[A.net.side] ? TEXT.ONLINE_WAIT_AGAIN : TEXT.ONLINE_AGAIN;
  } else { t1 = m.winner === 0 ? P[m.p0].name + TEXT.WIN_CPU : P[m.p1].name + TEXT.WIN_P; t2 = TEXT.AGAIN; }
  cx.font = K.F_RESULT; cx.lineJoin = 'round'; cx.lineWidth = K.RESULT_LINE; cx.strokeStyle = K.RESULT_INK; cx.strokeText(t1, 480, 250, 900); cx.fillStyle = K.COL_HI; cx.fillText(t1, 480, 250, 900); cx.lineJoin = 'miter';
  cx.fillStyle = K.COL_TEXT; cx.font = root.PHONE.small ? '28px system-ui' : '18px system-ui'; if (root.PHONE.small) t2 = noKeys(t2); cx.fillText(t2, 480, 300);
  if (A.mode === 'arcade' && !A.endState.startsWith('net') && A.endState !== 'desync') {
    if (A.endState === 'over') button(K.BTN_END_MENU_ONLY, TEXT.BTN_MENU, true);
    else { button(K.BTN_END_RETRY, TEXT.BTN_RETRY, true); button(K.BTN_END_MENU, TEXT.BTN_MENU, false); }
  }
  cx.textAlign = 'left';
}
// name tag in the HUD for fighter i
function tag(i) {
  if (A.mode === 'online') return (i === A.net.side) ? TEXT.TAG_YOU : TEXT.TAG_RIVAL;
  if (A.mode === 'training') return i ? TEXT.TAG_DUMMY : '';
  return i ? TEXT.TAG_CPU : '';
}
// small online status line in the fight
function netHud() {
  if (A.mode !== 'online' || !A.net.sess) return;
  cx.fillStyle = AR_CONFIG.COL_DIM; cx.font = '12px system-ui'; cx.textAlign = 'center';
  cx.fillText(TEXT.NET_PING + Math.round(A.net.sess.rttMs) + TEXT.NET_MS, 480, 72); cx.textAlign = 'left';
}

// ---------- online ----------
// In online play the local player always uses inp[0] keys; the session maps them onto its side.
function netStartLink(link, side) {
  const n = A.net; n.link = link; n.side = side; n.state = 'linked';
  link.onctl = o => netCtl(o);
  link.onclose = () => { if (n.sess) n.sess.stats.lost = true; else if (scene === 'select' || scene === 'lobby') { back(); } };
  link.onopen = null;
  n.myPick = -1; n.otherPick = -1; n.picked = false;
  lobbyHide(); pick = side === 0 ? 0 : 1; scene = 'select';
}
function netPick() { const n = A.net; if (n.picked) return; n.picked = true; n.myPick = pick; n.link.sendCtl({ t: 'pick', p: pick }); netMaybeGo(); }
function netRepick() { const n = A.net; n.sess = null; n.picked = false; if (n.myPick >= 0) pick = n.myPick; n.myPick = -1; n.otherPick = -1; scene = 'select'; }
function netCtl(o) {
  const n = A.net;
  if (!o || typeof o.t !== 'string') return;
  if (o.t === 'pick' && (o.p | 0) === o.p && o.p >= 0 && o.p < P.length) { n.otherPick = o.p; netMaybeGo(); }
  else if (o.t === 'go' && n.side === 1 && (o.p0 | 0) === o.p0 && (o.p1 | 0) === o.p1 && o.p0 >= 0 && o.p0 < P.length && o.p1 >= 0 && o.p1 < P.length) netGo(o.p0, o.p1);
  else if (o.t === 'again') { n.again[1 - n.side] = true; netMaybeGo(); }
  else if (o.t === 'repick') netRepick();
}
// the host decides when both have picked (or both asked for a rematch) and sends the start
function netMaybeGo() {
  const n = A.net;
  if (n.side !== 0) return;
  const rematch = scene === 'end' && n.again[0] && n.again[1];
  if (rematch || (scene === 'select' && n.picked && n.otherPick >= 0)) {
    const p0 = n.myPick, p1 = n.otherPick;
    n.link.sendCtl({ t: 'go', p0, p1 }); netGo(p0, p1);
  }
}
function netGo(p0, p1) {
  const n = A.net;
  n.again[0] = n.again[1] = false;
  startFight(p0, p1, p0);
  n.sess = NET.makeSession({ modes: MO, match: A.m, side: n.side, send: u8 => n.link.sendInput(u8) });
  n.link.oninput = u8 => { if (n.sess) n.sess.receive(u8, performance.now()); };
}
function netClose() { const n = A.net; if (n.link) { try { n.link.close(); } catch (e) { /* closed */ } } n.link = null; n.sess = null; n.state = 'off'; n.picked = false; lobbyHide(); }

// ---------- lobby panel (DOM, built once) ----------
function el(tag, txt, cls) { const e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; }
function lobbyBuild() {
  if (A.ui) return A.ui;
  const st = el('style');
  st.textContent = '#lobby{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#0009;z-index:5}' +
    '#lobby .box{background:' + AR_CONFIG.COL_PANEL + ';color:#fff;padding:20px;border-radius:12px;box-sizing:border-box;width:min(600px,92vw);max-height:92vh;overflow:auto;font:16px system-ui}' +
    '#lobby button{min-height:44px;margin:8px 6px 0 0;padding:6px 16px;border-radius:8px;border:2px solid ' + AR_CONFIG.COL_HI + ';background:#0004;color:#fff;font:16px system-ui;cursor:pointer}' +
    '#lobby textarea,#lobby input{width:100%;box-sizing:border-box;font:13px monospace;margin-top:6px;background:#111;color:#eee;border:1px solid #666;border-radius:6px;padding:8px}' +
    '#lobby textarea{height:88px}#lobby p{margin:12px 0 4px}#lobby .msg{color:' + AR_CONFIG.COL_HI + ';min-height:1.2em}';
  document.head.appendChild(st);
  const wrap = el('div'); wrap.id = 'lobby'; const box = el('div', '', 'box'); wrap.appendChild(box);
  document.body.appendChild(wrap);
  // keys typed in the lobby stay in the lobby
  wrap.addEventListener('keydown', e => { if (e.code !== 'Escape') e.stopPropagation(); });
  A.ui = { wrap, box };
  return A.ui;
}
function lobbyHide() { if (A.ui) A.ui.wrap.style.display = 'none'; }
function btn(box, label, fn) { const b = el('button', label); b.addEventListener('click', fn); box.appendChild(b); return b; }
function copyBtn(box, ta) { const b = btn(box, TEXT.L_COPY, () => { ta.select(); navigator.clipboard.writeText(ta.value).then(() => { b.textContent = TEXT.L_COPIED; }, () => { b.textContent = TEXT.L_COPY; }); }); return b; }
function lobbyShow(view) {
  const ui = lobbyBuild(), box = ui.box, hasRtc = typeof RTCPeerConnection !== 'undefined';
  box.textContent = ''; ui.wrap.style.display = 'flex';
  const msg = el('div', A.net.err, 'msg'); A.net.err = '';
  box.appendChild(el('h2', TEXT.MODES.online));
  if (view === 'start') {
    box.appendChild(el('p', TEXT.MODE_HINT.online));
    // inside claude.ai the page cannot reach the code server or make direct connections: only the room works there
    const inClaude = !!(root.claude && typeof root.claude.use === 'function');
    if (hasRtc && !inClaude) { btn(box, TEXT.L_HOST, () => lobbyShow('phost')); btn(box, TEXT.L_JOIN, () => lobbyShow('pjoin')); btn(box, TEXT.L_ADV, () => lobbyShow('adv')); }
    else box.appendChild(el('p', TEXT.L_NO_RTC));
    const rb = btn(box, TEXT.L_ROOM, () => lobbyShow('room')); rb.style.display = A.net.room ? '' : 'none';
    roomProbe(() => { rb.style.display = A.net.room ? '' : 'none'; });
    btn(box, TEXT.L_BACK, back);
  } else if (view === 'adv') {
    btn(box, TEXT.L_ADV_HOST, () => lobbyShow('host')); btn(box, TEXT.L_ADV_JOIN, () => lobbyShow('join')); btn(box, TEXT.L_BACK, () => lobbyShow('start'));
  } else if (view === 'phost') {
    box.appendChild(el('p', TEXT.L_CODE_IS)); const big = el('div', TEXT.L_LOADING); big.id = 'roomcode'; big.style.cssText = 'font:bold 44px monospace;letter-spacing:8px;margin:8px 0'; box.appendChild(big);
    box.appendChild(el('p', TEXT.L_CODE_TELL)); btn(box, TEXT.L_BACK, back);
    peerLib().then(Peer => {
      if (scene !== 'lobby') return;
      const code = NET.newRoomCode(Math.random), h = NET.makePeerHost(Peer, code);
      A.net.link = h.link; h.link.onopen = () => netStartLink(h.link, 0);
      h.ready.then(c => { big.textContent = c; }, () => { msg.textContent = TEXT.L_NO_SERVER; });
    }, () => { msg.textContent = TEXT.L_NO_SERVER; });
  } else if (view === 'pjoin') {
    box.appendChild(el('p', TEXT.L_CODE_ASK)); const inp2 = el('input'); inp2.id = 'joincode'; inp2.maxLength = 5; inp2.autocapitalize = 'characters'; inp2.style.cssText = 'font:bold 32px monospace;letter-spacing:6px;text-transform:uppercase'; box.appendChild(inp2);
    btn(box, TEXT.L_JOIN_GO, () => {
      msg.textContent = TEXT.L_LOADING;
      peerLib().then(Peer => {
        const j = NET.makePeerJoin(Peer, inp2.value);
        A.net.link = j.link; j.link.onopen = () => netStartLink(j.link, 1);
        j.link.onerror = e => { msg.textContent = e && e.type === 'peer-unavailable' ? TEXT.L_BAD_CODE : TEXT.L_NO_SERVER; };
        msg.textContent = TEXT.L_WAITING;
      }, () => { msg.textContent = TEXT.L_NO_SERVER; });
    });
    btn(box, TEXT.L_BACK, back);
  } else if (view === 'host') {
    let h;
    try { h = NET.makeRtcHost(); } catch (e) { A.net.err = TEXT.L_ERR + e.message; return lobbyShow('start'); }
    A.net.link = h.link; h.link.onopen = () => netStartLink(h.link, 0);
    box.appendChild(el('p', TEXT.L_HOST_1)); const ta = el('textarea'); ta.readOnly = true; ta.value = TEXT.L_WORKING; box.appendChild(ta); copyBtn(box, ta);
    box.appendChild(el('p', TEXT.L_HOST_2)); const tb = el('textarea'); box.appendChild(tb);
    btn(box, TEXT.L_CONNECT, () => { msg.textContent = TEXT.L_WAITING; h.accept(tb.value).catch(e => { msg.textContent = TEXT.L_ERR + e.message; }); });
    btn(box, TEXT.L_BACK, back);
    h.code.then(c => { ta.value = c; }, e => { msg.textContent = TEXT.L_ERR + e.message; });
  } else if (view === 'join') {
    box.appendChild(el('p', TEXT.L_JOIN_1)); const ta = el('textarea'); box.appendChild(ta);
    const out = el('textarea'); out.readOnly = true;
    btn(box, TEXT.L_MAKE, () => {
      let gst; try { gst = NET.makeRtcGuest(ta.value); } catch (e) { msg.textContent = TEXT.L_ERR + e.message; return; }
      A.net.link = gst.link; gst.link.onopen = () => netStartLink(gst.link, 1);
      out.value = TEXT.L_WORKING;
      gst.code.then(c => { out.value = c; msg.textContent = TEXT.L_WAITING; }, e => { msg.textContent = TEXT.L_ERR + e.message; });
    });
    box.appendChild(el('p', TEXT.L_JOIN_2)); box.appendChild(out); copyBtn(box, out);
    btn(box, TEXT.L_BACK, back);
  } else if (view === 'room') {
    box.appendChild(el('p', TEXT.L_ROOM_NAME)); const inp1 = el('input'); inp1.id = 'roomname'; inp1.value = 'shape-up'; box.appendChild(inp1);
    const go = side => {
      const name = String(inp1.value || '').slice(0, 40), me = side + ':' + Math.random().toString(36).slice(2);
      const link = NET.makeRoomLink(A.net.room, 'shape-up-' + name, me);
      A.net.link = link; msg.textContent = TEXT.L_WAITING;
      link.onerror = () => { clearInterval(A.net.helloT); msg.textContent = TEXT.L_ROOM_DENIED; };
      link.onopen = () => { clearInterval(A.net.helloT); netStartLink(link, side); };
      // the other side is known from its hello; hosts and guests both say hello until linked
      clearInterval(A.net.helloT);
      A.net.helloT = setInterval(() => link.sendCtl({ t: 'hello', side }), AR_CONFIG.ROOM_HELLO_S * 1000);
      link.sendCtl({ t: 'hello', side });
    };
    btn(box, TEXT.L_ROOM_HOST, () => go(0)); btn(box, TEXT.L_ROOM_JOIN, () => go(1)); btn(box, TEXT.L_BACK, back);
  }
  box.appendChild(msg);
}
// PeerJS library, loaded once on first use (no network until online play opens)
let peerP = null;
function peerLib() {
  if (root.Peer) return Promise.resolve(root.Peer);
  if (!peerP) peerP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = AR_CONFIG.PEER_LIB; sc.onload = () => root.Peer ? res(root.Peer) : rej(new Error('no Peer')); sc.onerror = () => { peerP = null; rej(new Error('peer lib')); }; document.head.appendChild(sc); });
  return peerP;
}
// the claude.ai room channel exists only inside an artifact that declares it
function roomProbe(done) {
  const n = A.net;
  if (n.roomTried) { done(); return; }
  n.roomTried = true;
  const c = root.claude;
  if (!c || typeof c.use !== 'function') { done(); return; }
  c.use('room').then(r => { n.room = r || null; done(); }, () => done());
}

// read-only test hooks: menu rows and the highlighted row's mode
A.menuRows = () => MENU.slice();
A.menuMode = () => MENU[A.menu];
root.ShapeArcade = { AR_CONFIG, TEXT, A, LW, RH, chooseMode, nextDiff, startMatch, toMenu, steps, key, tap, draw, selectOverlay, endText, tag, netHud, get match() { return ensureMatch(); } };
})(typeof window !== 'undefined' ? window : globalThis);
