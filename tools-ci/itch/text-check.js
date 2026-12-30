// The texts beside a zip may name no other build than that zip. Usage: node text-check.js <hand-over folder>; exit 1 = refused.
'use strict';
const fs = require('fs'), path = require('path'), D = process.argv[2], zips = fs.readdirSync(D).filter(f => f.endsWith('.zip')); let bad = 0;
const ok = (v, t) => { if (!v) bad++; console.log((v ? 'PASS ' : 'FAIL ') + t); };
const id = zips.length === 1 && (/^shape-up-itch-([0-9a-f]{7})\.zip$/.exec(zips[0]) || [])[1]; ok(id, 'one zip, named after its build: ' + zips);
for (const f of fs.readdirSync(D).filter(f => /\.(md|txt)$/.test(f))) {
  const s = fs.readFileSync(path.join(D, f), 'utf8'), seen = (s.match(/\b[0-9a-f]{7,40}\b/g) || []).filter(w => /\d/.test(w)), other = seen.filter(w => !w.startsWith(id)), z = (s.match(/[\w-]+\.zip/g) || []).filter(n => n !== zips[0]);
  ok(!other.length && !z.length && !/\{[A-Z]+\}/.test(s), `${f}: names no other build or zip${other.concat(z).length ? ' (found ' + other.concat(z) + ')' : ''}`);
}
ok(/Upload shape-up-itch-/.test(fs.readFileSync(D + '/itch-page.md', 'utf8')), 'itch-page.md says which zip to upload');
if (bad) console.log('REFUSED'); process.exit(bad ? 1 : 0);
