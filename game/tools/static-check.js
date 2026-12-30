// Static check: per-frame functions must not allocate or look things up by name. Prints PASS/FAIL lines only.
'use strict';
const SIM_SRC = require('fs').readFileSync(require('path').join(__dirname, '..', 'sim.js'), 'utf8');
const HOT = ['easyK', 'easyMove', 'readEasy', 'unpaired', 'windingUp', 'normalDmg', 'scaleOf', 'stopOf', 'knockOf', 'hitstop', 'packBuf', 'withBuf', 'step', 'stepFighter', 'stepProj', 'applyHit', 'paint', 'cutProj', 'threatNear', 'clampX', 'moveData', 'meleeBox', 'spawnProj', 'shareOf', 'startMove', 'wipe', 'projHits', 'hurtOverlap', 'hurtCircle', 'logHit', 'sepClamp', 'bodyH', 'stepDash', 'canGrab', 'stepThrow', 'breakThrow', 'stepAir', 'comboScale', 'readMotion', 'motionF', 'washHit', 'washTiles', 'owned', 'specOf', 'isSpec', 'seqStep', 'commandGrab'];
const BAD = [[/\bnew\s+\w/, 'new object'], [/[=:,]\s*\[(?!\s*$)|\(\s*\[|\[\s*\.\.\./, 'array literal'], [/[=(,]\s*\{\s*[\w'"]+\s*:/, 'object literal'], [/\.(map|filter|reduce|forEach|sort|slice|concat|splice)\(/, 'array chain'], [/querySelector|getElementById|getElementsBy/, 'name lookup'], [/\.push\(/, 'push']];
// per-frame drawing functions in the view (batch 2 adds the blockout puppet)
const VIEW_SRC = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const VIEW_HOT = ['strikeFrame', 'bigFrame', 'easeStates', 'breath', 'drawFighter', 'posePuppet', 'poseMove', 'blend', 'poseCopy', 'ease', 'walkLeg', 'camUpdate', 'drawSelect', 'drawSprite', 'easeM', 'blendM', 'spiral', 'band', 'fxBox', 'fxProj', 'fxDefence', 'drawFight', 'drawStage', 'stageTiles', 'stageBake', 'stageBuildStep', 'drawWin', 'moveFrame', 'sceneAudio', 'warmStep', 'frameIndex', 'lessonStep', 'lessonDraw', 'lessonDone', 'drawPause', 'inBox', 'superDark', 'ownFrame', 'superIn', 'superLevel', 'moveBehind', 'koFrame'];
// V1 2026-12-21: modes, rollback netcode and the arcade/online screens (per frame or per packet)
const rd = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
const MODES_HOT = ['matchStep', 'matchNewRound'];
const NET_HOT = ['packInput', 'unpackInput', 'saveSnap', 'loadSnap', 'mix', 'checksum', 'u32', 'u16', 'simFrame', 'saveFrame', 'tick', 'send', 'receive'];
const CPU_HOT = ['cpuInput', 'cpuIntent', 'rest', 'watch', 'mix', 'trackOpen'];
// B1: bots and CPU turn their choices into button actions every frame
const BOT_HOT = ['botInput', 'toAct'];
// HUD1: hud.js, all of it (a part redraws many frames in a row while damage drains)
// COMFORT: settings.js per frame and per tile (the button moves and pad presses are events)
const COMFORT_HOT = ['frame', 'canOpen', 'dummyUp', 'padStep', 'mark', 'striped', 'same', 'me', 'clash', 'drawPause'];
const HUD_HOT = ['stripes', 'draw', 'syncSide', 'redrawSide', 'redrawClock', 'bar', 'frame', 'paintBar', 'slab'];
const PAINT_HOT = ['stamp', 'band', 'share', 'pickSpot', 'claim', 'hit', 'step', 'far', 'near'];
// FEEL1 2026-12-21: view hit feedback (per frame: step, jolt, draw, drawFlash; per hit: onHit, burst, addShake, kindOf, rnd)
const FEEL_HOT = ['step', 'jolt', 'draw', 'drawFlash', 'onHit', 'burst', 'addShake', 'kindOf', 'rnd', 'shadow', 'koView', 'superView', 'koBegin', 'smooth'];
// VS1: vscard.js per frame
const VS_HOT = ['draw', 'scene', 'out', 'cutIn'];
const LOOK_HOT = ['wanted', 'tooSlow', 'menu', 'panel'], FXART_HOT = ['proj', 'greatWave', 'box', 'defence', 'mine', 'named', 'shown', 'leaf', 'put', 'disc', 'flat', 'has'];
const ARC_HOT = ['steps', 'one', 'readMe', 'padRead', 'pb', 'draw', 'drawMenu', 'portrait', 'drawLadder', 'drawDefeat', 'endStep', 'au', 'selectOverlay', 'endText', 'tag', 'netHud', 'loadStep', 'warmStates', 'rehearse', 'drawLoad'];
// TEACH1: coach.js (step and draw per frame, redraw on every key change)
// TEACH2: teach.js (step, cover and calm run per frame; the card itself is written only when its text changes)
const TEACH_HOT = ['step', 'cover', 'calm', 'show', 'dir', 'current'];
// PHONE1: the phone's page screens: frame compares numbers, a page is written only on a change
const PHONE_HOT = ['frame'];
const COACH_HOT = ['put', 'settle', 'marks', 'box', 'headLine', 'footLine', 'wrap', 'step', 'coachMiss', 'draw', 'redraw', 'redrawEasy', 'key1', 'mine', 'give', 'sync', 'tick', 'view', 'add', 'drawTags', 'redrawFloor', 'redrawGuard', 'drawGuard'];
// Training dummy: dummy.js (tick per sim step; frame and draw per frame; the menu's own code runs on a press only)
const DUMMY_HOT = ['idle', 'rnd', 'pickMove', 'tick', 'hop', 'guard', 'strike', 'press', 'fillBar', 'training', 'frame', 'draw', 'drawPause'];
// LOAD1: frames.js, asked every frame of the VS card
const FRAMES_HOT = ['busy', 'progress'];
let fails = 0;
for (const [src, list] of [[SIM_SRC, HOT], [VIEW_SRC, VIEW_HOT], [rd('modes.js'), MODES_HOT], [rd('net.js'), NET_HOT], [rd('arcade.js'), ARC_HOT], [rd('vscard.js'), VS_HOT], [rd('look.js'), LOOK_HOT], [rd('fxart.js'), FXART_HOT], [rd('cpu.js'), CPU_HOT], [rd('bot.js'), BOT_HOT], [rd('feel.js'), FEEL_HOT], [rd('hud.js'), HUD_HOT], [rd('settings.js'), COMFORT_HOT], [rd('coach.js'), COACH_HOT], [rd('teach.js'), TEACH_HOT], [rd('phone.js'), PHONE_HOT], [rd('dummy.js'), DUMMY_HOT], [rd('paint.js'), PAINT_HOT], [rd('frames.js'), FRAMES_HOT]]) for (const name of list) {
  const m = src.match(new RegExp('function ' + name + '\\s*\\([^)]*\\)\\s*\\{'));
  if (!m) { console.log(`FAIL ${name}: not found`); fails++; continue; }
  let i = m.index + m[0].length, depth = 1; const start = i;
  while (depth && i < src.length) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; i++; }
  const body = src.slice(start, i - 1).split('\n');
  body.forEach((line, k) => { if (/^\s*\/\//.test(line)) return; for (const [re, why] of BAD) if (re.test(line)) { console.log(`FAIL ${name}: ${why}: ${line.trim()}`); fails++; } });
}
// HITCH1: a gradient painted on the graphics chip makes Edge build a drawing program first (131 to 440 ms, one frozen frame),
// so a function that makes a gradient paints on a canvas opened with CPU_2D
{ const CPU_ONLY = { 'title.js': 7, 'vscard.js': 6, 'paint.js': 3, 'frames.js': 1 };
  for (const f in CPU_ONLY) { const n = rd(f).split("getContext('2d', CPU_2D)").length - 1; if (n !== CPU_ONLY[f] || ((f === 'title.js' || f === 'vscard.js') && /getContext\('2d'\)/.test(rd(f)))) { console.log(`FAIL ${f}: ${n} canvases painted by the processor, expected ${CPU_ONLY[f]}`); fails++; } }
  for (const f of ['index.html', 'arcade.js', 'controls.js', 'hud.js', 'coach.js', 'teach.js', 'phone.js', 'paint.js', 'frames.js', 'settings.js', 'ending.js', 'dummy.js', 'look.js', 'fxart.js']) { let t = ''; try { t = rd(f); } catch (e) { continue; } if (/create(Linear|Radial|Conic)Gradient/.test(t)) { console.log(`FAIL ${f}: gradient on a canvas the graphics chip paints`); fails++; } } }
console.log(fails ? `STATIC CHECK: FAIL ${fails}` : `STATIC CHECK: PASS (${HOT.length + VIEW_HOT.length + MODES_HOT.length + NET_HOT.length + ARC_HOT.length + CPU_HOT.length + BOT_HOT.length + FEEL_HOT.length + HUD_HOT.length + PAINT_HOT.length + FRAMES_HOT.length} per-frame functions)`);
process.exitCode = fails ? 1 : 0;
