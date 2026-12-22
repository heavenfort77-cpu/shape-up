# PAINT1: each hit paints the arena (leo 2026-12-22)
"the background slow and at different spot change to the winner color", "each hit paints one new patch in the artist shape". Any later update can switch it off with PAINT_CONFIG.ON.
- One hit = one patch, at a new spot near the fighter who was hit, in the attacker's shape, palette and brushwork: swirl, rectangle, triangles, gold tiles, wave curl, wavy band, dot cluster. It spreads over about 1.5 s. Bigger hit, bigger patch. Empty spots first, then over the other painter's.
- Cap: one move = one patch (damage within 16 sim frames of the last joins the same patch, so a dot rush or a triangle volley is one). At most 10 patches spread at once.
- Cost: one combined picture per layer replaces the plain one (same draw calls). At most ONE small stamp per frame, none once a patch is done. Memory: two pictures, 7.9 MB desktop, 2.9 MB phone, plus the painters' shapes.
- Reads only the two health values, fighter x and the sim frame. No sim change, nothing sent online. Health changes taken back within 9 frames (online corrections) leave no trace.
- Clean arena at every new round, rematch and after the loading rehearsal. Nothing while paused. Training refill paints nothing. Rebuilt after graphics memory loss.
## Wiring (last, after feel, b1, color, hud)
1. Copy game/paint.js, game/tools/paint-check.js, paint-perf.js, paint-perf.ps1.
2. `python3 fixes/paint/tools/wire_paint.py <gameDir>` (7 edits in index.html, each must match once).
3. static-check.js: add PAINT_HOT (2 lines, see game/tools/static-check.js on branch claude/project-thread-me241g).
4. allchecks: add `node tools/paint-check.js`. paint.js joins the published file list.
## Fixed 2026-12-22 (leo: "a few character who is not changing the background")
- Cause 1: health was kept in Float32Array, so after a scaled damage value (e.g. 87.6) the "has it settled" test never passed and that attacker stopped painting for the round. Removed by: Float64Array. Proof: paint-moves, rounds with unpainted damage 1 to 5 of 14 for every fighter before, 0 of 6 for all 7 after.
- Cause 2: some spots were outside the view, so the hit painted unseen. Removed by: spots only within the view (NEAR, SPOT_Y0). Proof: smallest visible change of a hit was 0.0% for 6 of 7 fighters before, 1.9% to 5.6% after.
## Checks (allchecks: add paint-check.js and paint-moves.js)
- paint-check PASS (desktop, phone), paint-moves PASS 7 of 7 fighters, static-check PASS 126.
- hud-check on half-painted arenas PASS (23 backgrounds), run before the two fixes.
- Fighter stand-out on 84 painted mixes, fixed version: see full3: 84 of 84.
- Laptop timing (Radeon 780M, 165 Hz), run by leo on dfa92f5, the version BEFORE the fixes: fps 165 off and on, p95 6.2 ms both, no long frames, but one ON run painted nothing, so NOT a pass.
- Laptop timing of the FIXED version 1ed0f6b (Radeon 780M, 165 Hz, 6 s settle + 20 s, 3 runs each, run by leo 14:39-14:42 local): PASS. fps 165.0 off and on, p95 6.2 ms both, median worst frame 6.6 off / 6.4 on, long frames 0, load 555 / 551 ms, all 3 ON runs painted (342, 482, 453 steps), draws per frame +1. At the screen's cap, so a small cost could be hidden; no phone timing. CLEARED for the shared update.
- Software GPU, fixed version, 1 run each: fps 59.8 off, 58.4 on, no frame over 34 ms.
