// The picture files only the old art table uses: fighters that have repainted pictures never ask for them (index.html: ART puts FRAME_META.n over FRAME_META.f).
// They stay in the repo for the switch VIEW.FIGHTER_ART = 'old' and are left out of the zip and the playable.
// Usage: node old-art.js <repo clone> [all]    prints one path a line, relative to game/. "all" = exit 1 unless all seven are repainted
'use strict';
const fs = require('fs'), path = require('path'), G = path.resolve(process.argv[2] || '.', 'game'), rd = f => fs.readFileSync(path.join(G, f), 'utf8');
const stop = t => { console.error('FAIL old-art: ' + t); process.exit(1); };
if (!/FIGHTER_ART: 'new'/.test(rd('index.html'))) stop("the build draws the old art (VIEW.FIGHTER_ART is not 'new')");
const s = rd('frames-meta.js'), M = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)), N = M.n || {}, V = {};
for (const m of /FILES: \{([^}]*)\}/.exec(rd('vscard.js'))[1].matchAll(/(\w+): '([^']+)'/g)) V[m[1]] = 'vs/' + m[2];
const srcs = e => ['120', '200', '400'].filter(z => e[z]).map(z => e[z].src), keep = new Set([M.spare]), old = [], left = M.ids.filter(id => !N[id]);
if (left.length && process.argv[3] === 'all') stop('not repainted yet: ' + left.join(', '));
for (const id of M.ids) {
  const n = N[id]; if (!n) { for (const f of srcs(M.f[id]).concat(M.cards[id], V[id])) keep.add(f); continue; }
  if (!n.card || !n.vs || srcs(n).length !== 3) stop(id + ': the repainted set is not complete, its old files are still needed');
  for (const f of srcs(n).concat(n.card, n.vs)) keep.add(f);
  old.push(...srcs(M.f[id]), M.cards[id], V[id]);
}
for (const f of old) { if (keep.has(f)) stop(f + ' is used by both tables'); if (!f || !fs.existsSync(path.join(G, f))) stop(f + ': not in the repo'); }
for (const f of keep) if (!fs.existsSync(path.join(G, f))) stop(f + ': needed, not in the repo');
console.log(old.join('\n'));
