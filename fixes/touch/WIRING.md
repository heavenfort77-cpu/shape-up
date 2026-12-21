# Touch pad fix (FP1 M2, M6, m8): wiring for the integrator

Files (md5 first 8): touchpad.js b7700c0a, wire.py f11d3b0a, touch-check.js 193c8010, run-touch.sh 085a510f.
Made against game/index.html 3bcacdeb. Proof: GitHub run 50778210093 (branch claude/project-thread-se102k), "TOUCH CHECKS: 11 of 11 PASS"; log in ci-out runs/50778210093/touch.txt.

1. Copy touchpad.js to game/touchpad.js.
2. index.html, three edits (wire.py applies them and refuses unless each matches once: python3 wire.py game/index.html game/index.html):
   a. after `<script src="controls.js"></script>` add `<script src="touchpad.js"></script>`
   b. `function releaseAll() { for (const k in keys) keys[k] = false; }` -> add ` TP.release();` before the closing brace
   c. replace the 5-line `for (const b of document.querySelectorAll('#touch button')) { ... }` loop with:
      // FP1 M2/M6/m8: touchpad.js lays the buttons out to fit portrait and landscape and follows sliding fingers (8-way d-pad)
      const TP = ShapeTouch.attach(document.getElementById('touch'), keys, audioUnlock);
   The old #touch CSS lines can stay (touchpad.js styles win by specificity); labels and data-k are unchanged, so the controls card and lessons read the same names.
3. Add to the full check list: `bash fixes/touch/run-touch.sh game` (or copy touch-check.js to tools/ and run `node tools/touch-check.js . build/shape-up.html`).

What changed for the player: d-pad is a cross on the left (8 ways: diagonals between arrows), action buttons are a 3x2 block on the right laid out like the keys (THROW I over J K L), 52 px each, in portrait and landscape. Fits a 360 px wide phone.
