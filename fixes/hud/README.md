# HUD1 (2026-12-22, leo: "health and power bar check contrast ... show in all background", power bar with its own name)
Name: Masterstroke (leo 2026-12-22). Ready to wire in the shared round; not published yet.
- Cause: old frames and fills used each painter's own colours, so they matched some arenas; fills were as low as 1.0:1 on the empty bar.
- Fix: game/hud.js, one design. Dark slab with a light ring round every piece, so one of the two always contrasts (4.2:1 or more on any colour).
- Order: feel wire.py, wire_b1.py, wire_color.py, then `python3 fixes/hud/wire_hud.py <gameDir>` (hud.js must be in gameDir; 11 edits in index.html and controls.js).
- Name: GAUGE_NAME in hud.js, before wiring; the controls card text follows it.
- Also moves the touch '?' button below the bars (it covered the right-hand one).
- Checks to add: tools/hud-check.js <gameDir> [out] [phone]. Changed on purpose: static-check.js (+8 functions), controls-audit.js (READY rule instead of white bar).
- Run on FEEL1 + COLOR1 + HUD1: hud-check PASS (23 backgrounds, desktop and phone), static 119, controls-audit 120/120, flow 22/22, lessons 6, key pause 26/26, touch pause 50/50.
- Not run: with wire_b1, title, net, stage-perf and long-frame jobs, real-GPU timing (shared round).
- Ready prompt: HUD.setPrompt(text), called at load and after every rebind by the controls code; '' shows plain READY. Until the new controls land, wire_hud.py passes the current super key.
