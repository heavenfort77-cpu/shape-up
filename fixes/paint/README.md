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
## Checks (see branch for the tools)
- paint-check PASS desktop and phone; static-check PASS 126. hud-check on half-painted arenas PASS (23 backgrounds).
- Fighter stand-out on 84 painted mixes (7 arenas x 6 opponents x half and lost fight): 83 of 84 at EDGE_ZONE 0.4; then 0.3, and the 8 hardest mixes re-run (the failing one included): 8 of 8.
- Cost, software GPU only (paint-perf, 1 run each, 12 s): fps 59.7 off, 58.9 on; frames over 34 ms 0 and 0. Laptop real-GPU run: see below when done.
