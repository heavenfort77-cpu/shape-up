// Laptop run, old build against new build, for the slow frame about 1.6 s into a round: 3 untraced fights each (order swapped every time), then 2 traced each.
// Usage (repository root, playwright on NODE_PATH, charger in, laptop left alone): node tools-ci/journey/laptop-compare.js <old game folder> <new game folder> <result file>
// env QUICK=1: one short traced fight of the new build only, to see that it works. A run can be stopped at any time; what is done stays in the file.
'use strict';
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const [, , OLD, NEW, OUT] = process.argv, B = [['old', OLD], ['new', NEW]];
const go = ([name, dir], trace, secs) => {
  const o = spawnSync(process.execPath, ['--max-old-space-size=8000', path.join(__dirname, 'trace.js'), dir, 'nolimit'], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 300000,
    env: { ...process.env, CHANNEL: process.env.CHANNEL || 'msedge', HEADED: process.env.HEADED || '1', TRACE: trace ? '1' : '0', LEAN: '1', ROUNDS: String(secs), RF: '1200', LIMIT: '11', VARIANT: 'full' } });
  const t = `=== ${new Date().toISOString()} ${name}${trace ? ' traced' : ''}\n${o.stdout}${o.status !== 0 ? 'FAIL exit ' + o.status + ' ' + String(o.stderr).slice(0, 600) + '\n' : ''}`; fs.appendFileSync(OUT, t); console.log(t.slice(0, 1500));
};
if (process.env.QUICK) go(B[1], true, 25);
else { for (let r = 0; r < 3; r++) for (let i = 0; i < 2; i++) go(B[(i + r) % 2], false, 85); for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) go(B[(i + r) % 2], true, 45); }
console.log('DONE ' + OUT);
