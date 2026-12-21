#!/bin/bash
# Pause QA (FP1 B1, B2, M3): touch-pause-check on the P1 build plus mutants, key-pause-check on the M3 draft plus mutants.
# KILL lines must FAIL (the check catches the bug); PROBE lines show whether the check sees a gap (PASS = gap not caught).
cd "$(dirname "$0")/.."
set -e
mkdir -p build
python3 tools/build_single.py >/dev/null
# QA the exact live build (artifact 1797848607-b1ba) as the base
cp reports/fp1/build/index.html build/shape-up.html
rm -rf /tmp/g3 && mkdir /tmp/g3 && cp -r . /tmp/g3/ && cp fixes-m3/index.html fixes-m3/arcade.js /tmp/g3/ && mkdir -p /tmp/g3/build && python3 /tmp/g3/tools/build_single.py >/dev/null && cp /tmp/g3/build/shape-up.html build/m3.html
node - <<'JS'
const fs = require('fs');
const mk = (src, name, a, b) => { const s = fs.readFileSync('build/' + src, 'utf8'); if (s.split(a).length !== 2) { console.log('MUTANT NOT APPLIED ' + name); process.exitCode = 1; return; } fs.writeFileSync('build/mut-' + name + '.html', s.replace(a, b)); };
mk('shape-up.html', 'resume', "if (inBox(VIEW.PAUSE_RESUME_BOX, x, y)) { paused = false; SA.pause(false); }", "if (false) { }");
mk('shape-up.html', 'menu', "else if (inBox(VIEW.PAUSE_MENU_BOX, x, y)) { paused = false; SA.pause(false); ShapeArcade.toMenu(); }", "else if (false) { }");
mk('shape-up.html', 'helpnopause', "onHelp: () => { if (scene === 'fight') { paused = true; SA.pause(true); }", "onHelp: () => { if (false) { }");
mk('shape-up.html', 'menukeepspaused', "else if (inBox(VIEW.PAUSE_MENU_BOX, x, y)) { paused = false; SA.pause(false); ShapeArcade.toMenu(); }", "else if (inBox(VIEW.PAUSE_MENU_BOX, x, y)) { ShapeArcade.toMenu(); }");
mk('shape-up.html', 'alltouchold', "LESSON_ALL_TOUCH: 'All moves learned! To leave: ?, then Menu'", "LESSON_ALL_TOUCH: 'All moves learned! press ? for the menu'");
mk('shape-up.html', 'probe-keytext', "  if (!TOUCH) { cx.font = '28px system-ui';", "  if (true) { cx.font = '28px system-ui';");
mk('shape-up.html', 'probe-tinyzones', "PAUSE_RESUME_BOX: [250, 290, 210, 110], PAUSE_MENU_BOX: [500, 290, 210, 110]", "PAUSE_RESUME_BOX: [250, 290, 30, 30], PAUSE_MENU_BOX: [500, 290, 30, 30]");
mk('m3.html', 'noq', "if (paused && e.code === 'KeyQ' && scene === 'fight')", "if (false)");
mk('m3.html', 'escnopause', "  if (e.code === 'Escape' || e.code === 'KeyP') { paused = !paused; SA.pause(paused); }", "  if (e.code === 'KeyP') { paused = !paused; SA.pause(paused); }");
JS
set +e
BAD=0
r() { node tools/$2 $3 > /tmp/pq.txt 2>&1; c=$?; v=$( [ $c = 0 ] && echo PASS || echo FAIL ); if [ $1 = KILL ] && [ $v = PASS ]; then BAD=1; fi; if [ $1 != KILL ] && [ $1 != PROBE ] && [ $v = FAIL ]; then BAD=1; fi
  echo "$1 $2 $3: $v  $(tail -1 /tmp/pq.txt)"; grep '^FAIL' /tmp/pq.txt | head -4 | sed 's/^/    /'; }
echo "== base"; r BASE touch-pause-check.js build/shape-up.html; r KILL key-pause-check.js build/shape-up.html; r M3 key-pause-check.js build/m3.html; r M3 touch-pause-check.js build/m3.html
echo "== kill (must FAIL)"; for m in resume menu helpnopause menukeepspaused alltouchold; do r KILL touch-pause-check.js build/mut-$m.html; done
for m in noq escnopause; do r KILL key-pause-check.js build/mut-$m.html; done
echo "== probe (PASS = check blind to it)"; for m in probe-keytext probe-tinyzones; do r PROBE touch-pause-check.js build/mut-$m.html; done
echo "== gaps add-on (base must PASS, probes must FAIL)"; r BASE touch-pause-gaps.js build/shape-up.html; for m in probe-keytext probe-tinyzones; do r KILL touch-pause-gaps.js build/mut-$m.html; done
true; echo "PAUSE QA: $([ $BAD = 0 ] && echo PASS || echo FAIL)"; exit $BAD
