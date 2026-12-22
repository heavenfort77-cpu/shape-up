// Static check: per-frame functions must not allocate or look things up by name. Prints PASS/FAIL lines only.
'use strict';
const SIM_SRC = require('fs').readFileSync(require('path').join(__dirname, '..', 'sim.js'), 'utf8');
const HOT = ['normalDmg', 'scaleOf', 'stopOf', 'knockOf', 'hitstop', 'packBuf', 'withBuf', 'step', 'stepFighter', 'stepProj', 'applyHit', 'paint', 'cutProj', 'threatNear', 'clampX', 'moveData', 'meleeBox', 'spawnProj', 'shareOf', 'startMove', 'wipe', 'projHits', 'hurtOverlap', 'hurtCircle', 'logHit', 'sepClamp', 'bodyH', 'stepDash', 'canGrab', 'stepThrow', 'breakThrow', 'stepAir', 'comboScale', 'readMotion', 'motionF'];
const BAD = [[/\bnew\s+\w/, 'new object'], [/[=:,]\s*\[(?!\s*$)|\(\s*\[|\[\s*\.\.\./, 'array literal'], [/[=(,]\s*\{\s*[\w'"]+\s*:/, 'object literal'], [/\.(map|filter|reduce|forEach|sort|slice|concat|splice)\(/, 'array chain'], [/querySelector|getElementById|getElementsBy/, 'name lookup'], [/\.push\(/, 'push']];
// per-frame drawing functions in the view (batch 2 adds the blockout puppet)
const VIEW_SRC = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const VIEW_HOT = ['drawFighter', 'drawPuppet', 'posePuppet', 'poseMove', 'blend', 'poseCopy', 'limb', 'ease', 'walkLeg', 'camUpdate', 'drawSelect', 'drawSprite', 'easeM', 'blendM', 'spiral', 'band', 'fxBox', 'fxProj', 'fxDefence', 'drawFight', 'drawStage', 'stageTiles', 'stageBake', 'stageBuildStep', 'drawWin', 'winField', 'winLut', 'moveFrame', 'sceneAudio', 'warmStep', 'frameIndex', 'lessonStep', 'lessonDraw', 'lessonDone', 'drawPause', 'inBox'];
// V1 2026-12-21: modes, rollback netcode and the arcade/online screens (per frame or per packet)
const rd = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
const MODES_HOT = ['matchStep', 'matchNewRound'];
const NET_HOT = ['packInput', 'unpackInput', 'saveSnap', 'loadSnap', 'mix', 'checksum', 'u32', 'u16', 'simFrame', 'saveFrame', 'tick', 'send', 'receive'];
const CPU_HOT = ['cpuInput', 'cpuIntent'];
// B1: bots and CPU turn their choices into button actions every frame
const BOT_HOT = ['botInput', 'toAct'];
// FEEL1 2026-12-21: view hit feedback (per frame: step, jolt, draw, drawFlash; per hit: onHit, burst, addShake, kindOf, rnd)
const FEEL_HOT = ['step', 'jolt', 'draw', 'drawFlash', 'onHit', 'burst', 'addShake', 'kindOf', 'rnd'];
// PAINT1: the arena's paint patches (per frame: step, stamp; per hit: hit, pickSpot, claim)
const PAINT_HOT = ['stamp', 'band', 'share', 'pickSpot', 'claim', 'hit', 'step', 'far', 'near'];
const ARC_HOT = ['steps', 'one', 'readMap', 'padRead', 'pb', 'draw', 'drawMenu', 'portrait', 'drawLadder', 'drawChampion', 'selectOverlay', 'endText', 'tag', 'netHud', 'loadStep', 'warmStates', 'rehearse', 'drawLoad'];
let fails = 0;
for (const [src, list] of [[SIM_SRC, HOT], [VIEW_SRC, VIEW_HOT], [rd('modes.js'), MODES_HOT], [rd('net.js'), NET_HOT], [rd('arcade.js'), ARC_HOT], [rd('cpu.js'), CPU_HOT], [rd('bot.js'), BOT_HOT], [rd('feel.js'), FEEL_HOT], [rd('paint.js'), PAINT_HOT]]) for (const name of list) {
  const m = src.match(new RegExp('function ' + name + '\\s*\\([^)]*\\)\\s*\\{'));
  if (!m) { console.log(`FAIL ${name}: not found`); fails++; continue; }
  let i = m.index + m[0].length, depth = 1; const start = i;
  while (depth && i < src.length) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; i++; }
  const body = src.slice(start, i - 1).split('\n');
  body.forEach((line, k) => { if (/^\s*\/\//.test(line)) return; for (const [re, why] of BAD) if (re.test(line)) { console.log(`FAIL ${name}: ${why}: ${line.trim()}`); fails++; } });
}
console.log(fails ? `STATIC CHECK: FAIL ${fails}` : `STATIC CHECK: PASS (${HOT.length + VIEW_HOT.length + MODES_HOT.length + NET_HOT.length + ARC_HOT.length + CPU_HOT.length + BOT_HOT.length + FEEL_HOT.length + PAINT_HOT.length} per-frame functions)`);
process.exitCode = fails ? 1 : 0;
