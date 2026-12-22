# COLOR1 (2026-12-22, leo: "color is lacking"). SAMPLE, waiting on leo's yes. Not wired, not published.
Base: branch claude/project-thread-feynpg bae95a9 (FEEL1 on). Originals untouched.
- Cause (tools/measure.py, 7 matchups x 6 frames): 6.5% of the screen has Lab chroma > 25; the arena fills about 88%.
- stages/swirl_c_*: Nocturne arena, same composition, full-colour palette (tools/stage_color.py). gate.txt: stage_check 7 of 7 PASS.
- moves7_color.js: Nocturne and Quadra frames regraded (tools/sprite_color.py); the other 5 painters byte-identical. Replaces moves7.js.
- tools/wire_color.py <index.html>: 13 edits, VIEW.COLOR switch (stage files, attack palettes, tell opacity, health bars, name plate). The switch does not cover moves7_color.js (file swap).
- Rule change: the old "fighter zone chroma < 8" goes to about 25-28; the luminance rule (median 0.17) and the edge gate stay.
- Attack palettes per painter: COLOR_FX in tools/wire_color.py [ink, 1, 2, 3].
- Not run: allchecks round, stage-perf, real-GPU timing (after approval, in the shared round).
