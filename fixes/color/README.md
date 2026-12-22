# COLOR1 (leo 2026-12-22 "color is lacking"; card 04:31 UTC "Yes, do them all"). Ready to wire, not published.
Base: branch claude/project-thread-feynpg bae95a9 (FEEL1 on).
Order for the integrator:
1. python3 fixes/color/tools/wire_color.py game/index.html (after FEEL1; 14 edits, each must match once). VIEW.COLOR false = grey arenas and old effect colours.
   The HUD thread (hud.js) takes over the drawHud edits: use its wiring for those lines.
2. copy fixes/color/stages/* to game/stages/ (7 arenas x far/near x desktop/phone + _lum.json). The grey files stay as the fallback.
3. moves7_color.js replaces game/moves7.js. If moves7.js gets new frames first (heavy, low), regrade it instead:
   python3 -I fixes/color/tools/sprite_color.py game/moves7.js out.js swirl,grid,constellation,mosaic,wave,howl,dot
   Always from ungraded frames; never grade twice. Wail: chroma and darks untouched, brighter outline only (leo).
4. publish the 35 new stage files with index.html.
Results: gates/*.txt stage_check 7 of 7 fighters PASS on 7 of 7 arenas; static-check PASS (111); frames-check PASS (161 frames).
Jump peaks (tools/jump_check.py, not a gate): light-only edge read is lower against the bright skies (Pointelle 45-82, was 77-87);
light+hue read 88-100 on every arena (was 84-99).
Rule change: "fighter zone chroma < 8" dropped, luminance median 0.17 and the edge gate kept.
Not run: allchecks round, stage-perf, laptop real-GPU timing.
