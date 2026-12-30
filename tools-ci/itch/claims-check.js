// Every number and feature the store text and devlog state (release/itch/next-update/*.md), read from the build itself.
// Usage: node claims-check.js <repo clone at the build's commit>. A FAIL means: change the text or wait for the build, never the check.
'use strict';
const fs = require('fs'), path = require('path'), G = path.resolve(process.argv[2] || '.', 'game');
const S = require(G + '/sim.js'), C = S.CONFIG, P = S.PAINTERS, rd = f => fs.readFileSync(path.join(G, f), 'utf8'), html = rd('index.html'); let bad = 0;
const ok = (v, t) => { if (!v) bad++; console.log((v ? 'PASS ' : 'FAIL ') + t); };
const M = JSON.parse((s => s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))(rd('frames-meta.js')));
const SP = ['special', 'special2', 'rise', 'rise2', 'back', 'back2'], SU = ['sup1', 'sup', 'sup3'];
ok(P.length === 7 && P.map(p => p.name).join() === 'Nocturne,Quadra,Vektor,Gilda,Namiko,Wail,Pointelle', 'seven painters, names as in the text');
ok(P.every(p => SP.concat(SU).every(k => p[k] && p[k].name)) && new Set(P.flatMap(p => SP.concat(SU).map(k => p[k].name))).size === 63, 'six specials and three supers per painter, 63 different names');
ok(C.MORE_MOVES === true, 'the new moves are switched on');
ok(SP.every((k, i) => i % 2 || P.every(p => (p[k].btn || 'p') !== (p[SP[i + 1]].btn || 'p'))), 'each roll gives one special on a punch and another on a kick');
ok(P.every(p => (p.sup1.btn || 'p') !== (p.sup.btn || 'p')), 'small and middle super share a roll, on punch and kick');
ok([C.SUPER1_SHARE, C.SUPER_SHARE, C.SUPER3_SHARE].map(v => v * C.TILES).join() === '8,16,24' && C.TILES === 32, 'supers need 8, 16 and 24 of the 32 floor tiles');
// all nine moves on Easy: the build's own check plays every key pair of the text for all seven, both sides, and tries each super one tile short
const e9 = fs.existsSync(G + '/tools/easy9-check.js') ? require('child_process').spawnSync('node', [G + '/tools/easy9-check.js'], { encoding: 'utf8' }) : { status: 1, stdout: 'no easy9-check' };
ok(e9.status === 0 && /PASS/.test(e9.stdout), 'all nine moves on Easy with O, O + J, O + I and a direction; O alone spends no tiles (' + e9.stdout.trim().split('\n').pop() + ')');
ok(['lp">Light Punch', 'hp">Heavy Punch', 'lk">Light Kick', 'hk">Heavy Kick', 'df">Guard', 'throw">Throw', 'ez">Special', 'ez2">Special 2', 'ezs">Super'].every(t => html.includes('data-k="' + t + '</button>')), 'phone buttons carry the plain names in the text');
ok(/TEACH_IN_PLAY: true/.test(html) && fs.existsSync(G + '/teach.js') && !/hintStep|hintDraw/.test(html + rd('controls.js')), 'new players learn one or two moves at a time in the fight; the key strip is gone');
ok(/LESSON_ORDER: \{ easy: \['punch',.*classic: \['punch',/.test(html), 'Training starts with the punches');
ok(/TELL_TILES: 'Needs \{n\} tiles/.test(html), 'the screen says how many tiles a super needs');
ok(C.EASY_DMG === 0.8, 'Easy specials and supers do 20% less damage');
ok(C.SUPER_FREEZE > 0 && /SUPER_DARK: 0\.[1-9]/.test(html) && /SUPER_CUTIN: true/.test(html), 'a super stops the fight, darkens the arena and shows its name');
ok(/SHARP: true/.test(rd('look.js')) && /MAX_W: 1920/.test(rd('look.js')), 'sharp picture up to 1920 pixels wide');
ok(/STAGE_2X: true/.test(html) && P.every(p => fs.existsSync(`${G}/stages/${p.id}_c_far_2x.webp`)), 'double-size arenas for all seven');
ok(/ON: true/.test(rd('fxart.js')) && P.every(p => fs.readdirSync(G + '/fx').some(f => f.startsWith(p.id + '_sheet'))), 'painted attacks for all seven');
ok(P.every(p => JSON.parse(rd(`audio-voices-${p.id}-2.json`)).s.length === 5), 'five new shouts per painter, 35 in all');
ok(/KO_FRAMES: 120/.test(rd('modes.js')), 'two seconds of knockout before the next round');
ok(/Tab: 1/.test(html) && html.includes("AWAY_TEXT: 'Click the game to use your keys'"), 'Tab stays in the game, a line tells when the keyboard is outside');
const rep = P.filter(p => M.n && M.n[p.id]), at = k => rep.filter(p => { const t = M.n[p.id][200].t, i = M.poses.indexOf(k); return t.some((v, j) => j % 5 === 0 && v === i); }).length;
ok(rep.length === 7 && /FIGHTER_ART: 'new'/.test(html), `all seven fighters repainted (in this build: ${rep.map(p => p.name).join(', ') || 'none'})`);
ok(at('koFloor') === 7 && at('win') === 7, `floor and win picture for all seven (${at('koFloor')} and ${at('win')} of 7)`);
// 2026-12-30: the numbers and names of the text that had no line here yet
const N = rd('net.js'), K = rd('controls.js'), AU = rd('audio.js'), PH = fs.existsSync(G + '/phone.js') ? rd('phone.js') : '', MO = require(G + '/modes.js');
ok(/for \(let i = 0; i < 5; i\+\+\) c \+= A\[/.test(N), 'online room codes have 5 letters');
ok(new Set(MO.makeLadder(7, 0, 1, s => () => 0.5).order).size === 6, 'arcade: the other six painters, each once');
ok(/<canvas id="c" width="960" height="540"/.test(html), 'game picture 960 x 540, as the page size in the text');
ok(["KeyA: 'left'", "KeyD: 'right'", "KeyW: 'up'", "Space: 'up'", "KeyS: 'down'", "KeyU: 'lp'", "KeyI: 'hp'", "KeyJ: 'lk'", "KeyK: 'hk'", "KeyL: 'df'", "KeyO: 'ez'"].every(k => K.includes(k)), 'keyboard: the keys of the text are the game\'s own');
ok(C.ATTACK_W === 132, 'no attack wider than a quarter of the 528 px screen');
ok(PH.includes("TURN: 'Turn your phone sideways'"), 'phones: sideways only, an upright phone is asked to turn');
ok(fs.existsSync(G + '/audio-kit-swirl.mp3') && /Moonlight/.test(rd('CREDITS.md')) && /Salamander/.test(rd('CREDITS.md')), 'Nocturne has his Beethoven music, credited');
console.log(bad ? `RESULT FAIL ${bad}` : 'RESULT PASS'); process.exit(bad ? 1 : 0);
