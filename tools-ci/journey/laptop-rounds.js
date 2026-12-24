// Laptop run for the slow frame at a round start: the real build against copies with one thing taken away, order rotated, then traced runs of the real build.
// Usage (repository root, playwright on NODE_PATH, charger in, laptop left alone): node tools-ci/journey/laptop-rounds.js <game folder> <result file>
// env QUICK=1: one untraced and one traced run only, to see that it works. A run can be stopped at any time; what is done stays in the file.
'use strict';
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const G = process.argv[2], OUT = process.argv[3], V = ['full', 'nopaint', 'notiles', 'nosound', 'nobanner'];
const go = (v, trace, secs) => { const o = spawnSync(process.execPath, ['--max-old-space-size=8000', path.join(__dirname, 'trace.js'), G, 'nolimit'], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 300000,
    env: { ...process.env, CHANNEL: process.env.CHANNEL || 'msedge', HEADED: '1', TRACE: trace ? '1' : '0', ROUNDS: String(secs), RF: '1200', LIMIT: '11', VARIANT: v } });
  const t = `=== ${new Date().toISOString()} ${v}${trace ? ' traced' : ''}\n${o.stdout}${o.status ? 'FAIL exit ' + o.status + ' ' + String(o.stderr).slice(0, 600) + '\n' : ''}`; fs.appendFileSync(OUT, t); console.log(t.split('\n').filter(l => /^(===|ROUNDS|FAIL)/.test(l)).join('\n')); };
if (process.env.QUICK) { go('full', false, 45); go('full', true, 25); }
else { for (let r = 0; r < 3; r++) for (let i = 0; i < V.length; i++) go(V[(i + r * 2) % V.length], false, 85); for (let r = 0; r < 2; r++) go('full', true, 45); }
console.log('DONE ' + OUT);
